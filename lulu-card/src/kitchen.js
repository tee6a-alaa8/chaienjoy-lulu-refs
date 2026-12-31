// مطبخ لولو (السيرفر): التخزين بـ SQLite. القواعد بـ shared/kitchen.js، والمحرك بـ shared/kitchen-core.js
import crypto from 'node:crypto';
import { getDb, getSettings, nowIso } from './db.js';
import { localParts } from './time.js';
import { createKitchen } from './shared/kitchen-core.js';
import { ymdPlus, giftValidLine } from './shared/program.js';
import { customerError, getCardById, logEvent, sendToCard, addGiftCup } from './loyalty.js';
import { shilla } from './shilla.js';
import { league } from './league.js';
import { championText } from './shared/league.js';

const all = (sql, ...a) => getDb().prepare(sql).all(...a);
const run = (sql, ...a) => getDb().prepare(sql).run(...a);
const utc = (ymd) => `${ymdPlus(ymd, -1)}T00:00:00.000Z`; // يوم احتياط لفرق التوقيت

export const kitchen = createKitchen({
  lp: (d) => localParts(d), settings: () => getSettings(), card: (id) => getCardById(id), id: () => crypto.randomBytes(12).toString('base64url'),
  error: (card, code, msg, status) => customerError(card.gender, code, msg, status),
  rounds: (id) => all('SELECT * FROM play_rounds WHERE card_id = ? ORDER BY id', id),
  round: (pub, id) => getDb().prepare('SELECT * FROM play_rounds WHERE id_pub = ? AND card_id = ?').get(pub, id) || null,
  addRound: (r) => run('INSERT INTO play_rounds (id_pub, card_id, drink, ymd, started_at, level, duel) VALUES (?, ?, ?, ?, ?, ?, ?)', r.id_pub, r.card_id, r.drink, r.ymd, nowIso(), r.level, r.duel ?? null),
  saveRound: (row, x) => run('UPDATE play_rounds SET done_at = ?, ms = ?, score = ?, stars = ? WHERE id = ?', nowIso(), x.ms, x.score, x.stars, row.id),
  saveResult: (row, json) => run('UPDATE play_rounds SET result = ? WHERE id = ?', json, row.id),
  points: (id) => all('SELECT * FROM play_points WHERE card_id = ? ORDER BY ymd', id),
  putPoints: (p) => run('INSERT INTO play_points (card_id, ymd, points, until) VALUES (?, ?, ?, ?) ON CONFLICT(card_id, ymd) DO UPDATE SET points = excluded.points', p.card_id, p.ymd, p.points, p.until),
  takePoints: (row) => run('UPDATE play_points SET taken_at = ? WHERE id = ?', nowIso(), row.id),
  stickers: (id) => all('SELECT drink, n, first_at FROM play_stickers WHERE card_id = ? ORDER BY first_at', id),
  addSticker: (id, drink) => {
    const had = getDb().prepare('SELECT 1 FROM play_stickers WHERE card_id = ? AND drink = ?').get(id, drink);
    run('INSERT INTO play_stickers (card_id, drink, n, first_at, last_at) VALUES (?, ?, 1, ?, ?) ON CONFLICT(card_id, drink) DO UPDATE SET n = n + 1, last_at = excluded.last_at', id, drink, nowIso(), nowIso());
    return !had;
  },
  missions: (id) => getDb().prepare('SELECT COUNT(*) n FROM play_missions WHERE card_id = ?').get(id).n,
  addMission: (id, week, key) => run('INSERT OR IGNORE INTO play_missions (card_id, week, key, at) VALUES (?, ?, ?, ?)', id, week, key, nowIso()).changes > 0,
  champions: () => all('SELECT * FROM play_champions ORDER BY week DESC'),
  addChampion: (x) => run('INSERT INTO play_champions (week, card_id, score, at) VALUES (?, ?, ?, ?)', x.week, x.card_id, x.score, nowIso()),
  // حسابات الموظفين ما تدخل بالمسابقة حتى تبقى عادلة
  weekRows: (from, to) => all(
    `SELECT r.card_id, r.ymd, r.score best, r.ms, MIN(r.done_at) at FROM play_rounds r JOIN cards c ON c.id = r.card_id
     WHERE r.done_at IS NOT NULL AND r.duel IS NULL AND r.ymd >= ? AND r.ymd <= ? AND c.is_staff = 0
       AND r.score = (SELECT MAX(x.score) FROM play_rounds x WHERE x.card_id = r.card_id AND x.ymd = r.ymd AND x.done_at IS NOT NULL AND x.duel IS NULL)
     GROUP BY r.card_id, r.ymd`, from, to),
  visitDays: (id, from) => all("SELECT at FROM events WHERE card_id = ? AND type = 'stamp' AND at >= ?", id, utc(from)).map((r) => localParts(new Date(r.at)).ymd).filter((y) => y >= from),
  setLook: (id, json) => run('UPDATE cards SET look = ?, updated_ms = ? WHERE id = ?', json, Date.now(), id),
  extra: (id) => all('SELECT * FROM shilla_points WHERE card_id = ? ORDER BY ymd', id), duels: (id) => shilla.duelTurns(id), afterRound: (id, r) => shilla.onRound(id, r),
  leagueMark: (id) => league.mark(id), leagueAfter: (id, before) => league.onStars(id, before),
  allRounds: (since) => all('SELECT card_id, drink, ymd, done_at FROM play_rounds WHERE ymd >= ?', since),
  allPoints: (since) => all('SELECT * FROM play_points WHERE ymd >= ?', since),
  visitCounts: (since) => all("SELECT c.id, COUNT(e.id) n FROM cards c LEFT JOIN events e ON e.card_id = c.id AND e.type = 'stamp' AND e.at >= ? WHERE c.is_staff = 0 GROUP BY c.id", utc(since)),
});

export const kitchenState = kitchen.state;
export const weekView = kitchen.weekView;
export const startRound = kitchen.start;
export const finishRound = kitchen.finish;
export const setLook = kitchen.setLook;
export const carePets = kitchen.carePets;
export const kitchenStats = kitchen.stats;
export const weekRows = kitchen.weekRows;

export { championText };
// يتوج يوم السبت عن الأسبوع اللي خلص: كوب مجاني واحد وإشعار
export async function crownChampion({ now = new Date() } = {}) {
  const won = kitchen.pickChampion(now);
  if (!won) return null;
  const card = getCardById(won.cardId); const g = league.cfg(); const today = localParts(now).ymd;
  // من أول أسبوع بالدوري: كوب البطل ينصرف ويا مشروب مدفوع. الأسابيع اللي قبله على الوعد القديم
  if (g.withPurchase && g.from && won.week >= g.from) {
    const until = ymdPlus(today, g.cupDays - 1); league.givePrize({ card_id: won.cardId, source: 'champion', kind: 'cup', amount: 1, day: today, until });
    await sendToCard(card, 'champion', championText(card, won.score, giftValidLine(until), true), { setOffer: true });
    return won;
  }
  const until = addGiftCup(won.cardId, 'champion', { today });
  logEvent(won.cardId, 'bonus', 1, 'champion');
  await sendToCard(card, 'champion', championText(card, won.score, giftValidLine(until)), { setOffer: true });
  return won;
}
