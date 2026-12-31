// دوري لولو (السيرفر): التخزين بـ SQLite والإشعارات. القواعد بـ shared/league.js والمحرك بـ shared/league-core.js
import { getDb, getSettings, setSetting, nowIso } from './db.js';
import { config } from './config.js';
import { localParts } from './time.js';
import { ymdPlus, defaultChar } from './shared/program.js';
import { weekStart } from './shared/kitchen.js';
import { firstSaturday } from './shared/league.js';
import { createLeague } from './shared/league-core.js';
import { LoyaltyError, avatarOf, getCardById, sendToCard } from './loyalty.js';

const one = (sql, ...a) => getDb().prepare(sql).get(...a) || null;
const all = (sql, ...a) => getDb().prepare(sql).all(...a);
const run = (sql, ...a) => getDb().prepare(sql).run(...a);
const later = (p) => Promise.resolve(p).catch((e) => console.warn('[league]', e.message));
// بغداد +3 طول السنة: حساب مباشر أسرع من Intl لأن الصفحة تنطلب كل 8 ثواني
const fast = config.timeZone === 'Asia/Baghdad';
const parts = (iso) => { if (!fast) { const p = localParts(new Date(iso)); return { ymd: p.ymd, hour: p.hour }; } const d = new Date(Date.parse(iso) + 10800000).toISOString(); return { ymd: d.slice(0, 10), hour: Number(d.slice(11, 13)) }; };
const lo = (ymd) => `${ymdPlus(ymd, -1)}T00:00:00.000Z`; const hi = (ymd) => `${ymdPlus(ymd, 2)}T00:00:00.000Z`; // يوم احتياط لفرق التوقيت، والتصفية بالضبط تحت
const idsIn = (ids, col) => (ids ? [` AND ${col} IN (${ids.map(() => '?').join(',') || "''"})`, ids] : ['', []]);
const dayStart = (ymd) => new Date(`${ymd}T00:00:00+03:00`).toISOString();

export const league = createLeague({
  lp: (d) => localParts(d), settings: () => getSettings(), card: (id) => getCardById(id), fail: (code, msg, status) => new LoyaltyError(code, msg, status),
  face: (c) => { const a = avatarOf(c); return { char: a.kind === 'char' ? a.key : defaultChar(c.gender), stage: a.stage || 0 }; }, // الصورة الشخصية ما تطلع لغيره أبداً
  // النجوم من سجل الأختام (شراء بس، والتصحيح ينطرح) ومن جولات المطبخ
  stampRows: (ids, from, to) => { const [q, a] = idsIn(ids, 'e.card_id'); return all(`SELECT e.card_id, e.amount n, e.at FROM events e JOIN cards c ON c.id = e.card_id WHERE e.type IN ('stamp','fix_stamp') AND c.is_staff = 0 AND e.at >= ? AND e.at < ?${q}`, lo(from), hi(to), ...a).map((r) => ({ ...r, ...parts(r.at) })).filter((r) => r.ymd >= from && r.ymd <= to); },
  roundRows: (ids, from, to) => {
    const [q, a] = idsIn(ids, 'r.card_id'); const best = new Map();
    for (const r of all(`SELECT r.card_id, r.ymd, r.stars, r.done_at at FROM play_rounds r JOIN cards c ON c.id = r.card_id WHERE r.done_at IS NOT NULL AND r.duel IS NULL AND r.stars > 0 AND c.is_staff = 0 AND r.ymd >= ? AND r.ymd <= ?${q} ORDER BY r.id`, from, to, ...a)) { const k = `${r.card_id}|${r.ymd}`; const x = best.get(k); if (!x || r.stars > x.stars) best.set(k, r); }
    return [...best.values()];
  },
  visitCount: (id, from) => one("SELECT COUNT(*) n FROM events WHERE card_id = ? AND type = 'stamp' AND at >= ?", id, dayStart(from)).n,
  lastBuy: (id) => one("SELECT amount n, at FROM events WHERE card_id = ? AND type = 'stamp' ORDER BY id DESC LIMIT 1", id),
  // المجاميع والأعضاء والنتائج
  groups: (week) => (week ? all('SELECT * FROM league_groups WHERE week = ? ORDER BY grp', week) : all('SELECT * FROM league_groups ORDER BY week, grp')),
  addGroup: (x) => run('INSERT INTO league_groups (week, grp, level, band, prizes) VALUES (?, ?, ?, ?, ?)', x.week, x.grp, x.level, x.band, x.prizes),
  closeGroup: (x) => run('UPDATE league_groups SET closed_at = ? WHERE id = ?', nowIso(), x.id),
  member: (week, id) => one('SELECT * FROM league_members WHERE week = ? AND card_id = ?', week, id), members: (week, grp) => all('SELECT * FROM league_members WHERE week = ? AND grp = ? ORDER BY id', week, grp),
  addMember: (m) => run('INSERT OR IGNORE INTO league_members (week, grp, level, card_id, joined_at) VALUES (?, ?, ?, ?, ?)', m.week, m.grp, m.level, m.card_id, nowIso()),
  results: (id) => all('SELECT * FROM league_results WHERE card_id = ? ORDER BY week DESC', id), weekResults: (week, grp) => (grp ? all('SELECT * FROM league_results WHERE week = ? AND grp = ?', week, grp) : all('SELECT * FROM league_results WHERE week = ? ORDER BY grp, pos', week)),
  addResult: (r) => run('INSERT OR IGNORE INTO league_results (week, card_id, grp, level, pos, n, stars, move, next, prize_id, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', r.week, r.card_id, r.grp, r.level, r.pos, r.n, r.stars, r.move, r.next, r.prize_id, nowIso()),
  seenResults: (id) => run('UPDATE league_results SET seen_at = ? WHERE card_id = ? AND seen_at IS NULL', nowIso(), id), tellResult: (r) => run('UPDATE league_results SET told_at = ? WHERE id = ?', nowIso(), r.id),
  months: () => all('SELECT * FROM league_months ORDER BY month DESC'), addMonth: (x) => run('INSERT OR IGNORE INTO league_months (month, card_id, stars, prize_id, at) VALUES (?, ?, ?, ?, ?)', x.month, x.card_id, x.stars, x.prize_id, nowIso()), tellMonth: (x) => run('UPDATE league_months SET told_at = ? WHERE month = ?', nowIso(), x.month),
  // الجوائز وختم البداية
  prizes: (id) => (id ? all('SELECT * FROM prizes WHERE card_id = ? ORDER BY until, id', id) : all('SELECT * FROM prizes ORDER BY id')),
  addPrize: (p) => Number(run('INSERT INTO prizes (card_id, source, kind, amount, day, until, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', p.card_id, p.source, p.kind, p.amount, p.day, p.until, nowIso()).lastInsertRowid),
  usePrize: (p, by) => run('UPDATE prizes SET used_at = ?, staff = ?, staff_id = ?, order_no = ?, cups = ? WHERE id = ? AND used_at IS NULL', nowIso(), by.staff ?? null, by.staffId ?? null, by.orderNo ?? null, by.cups || 0, p.id),
  starts: () => all('SELECT * FROM start_stamps'), addStart: (x) => run('INSERT OR IGNORE INTO start_stamps (card_id, until, sent_at) VALUES (?, ?, ?)', x.card_id, x.until, nowIso()), useStart: (x, y) => run('UPDATE start_stamps SET used_at = ?, cups = ? WHERE card_id = ?', nowIso(), y.cups || 0, x.card_id),
  allCards: () => all('SELECT * FROM cards ORDER BY created_at'), setCard: (id, x) => { for (const [k, v] of Object.entries(x)) if (['league_nick', 'league_hide', 'league_mute'].includes(k)) run(`UPDATE cards SET ${k} = ?, updated_ms = ? WHERE id = ?`, v, Date.now(), id); },
  // الإشعارات
  reachable: (c) => Boolean(one('SELECT 1 x FROM push_subs WHERE card_id = ? LIMIT 1', c.id)),
  sent: (id) => { const day = localParts().ymd; const n = (at) => one("SELECT COUNT(*) n FROM card_messages WHERE card_id = ? AND kind = 'league' AND at >= ?", id, at).n; return { today: n(dayStart(day)), week: n(dayStart(weekStart(day))), all: n('') }; },
  once: (key) => { if (getSettings().league_once === key) return false; setSetting('league_once', key); return true; },
  notify: (c, body, { kind = 'league' } = {}) => later(sendToCard(c, kind, body, { setOffer: false, whatsapp: false, url: kind === 'league' ? `/league.html?t=${c.token}` : undefined })),
});

// أول تشغيل: الدوري يبدي السبت الجاي، حتى الأسبوع الماشي يكمل بالقواعد اللي بدأ بيها
export function ensureLeagueStart(now = new Date()) { if (!getSettings().league_from) setSetting('league_from', firstSaturday(localParts(now).ymd)); return getSettings().league_from; }
