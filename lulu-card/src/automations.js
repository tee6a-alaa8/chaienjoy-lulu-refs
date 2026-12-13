// الرسائل التلقائية (مرة باليوم بساعة الإرسال، بتوقيت بغداد):
//  🎂 يوم الميلاد (+ كوب هدية)   🥺 "اشتقنالك" للي غاب   🎯 "قربت" للي باقيله كوبين أو أقل
//  👑 كوب كل شهر لأعلى رتبة       🏮 تبديل عبارة القرب من المحل (تحديث صامت للمحافظ)
// كل رسالة تتخصص لكل زبون: اسمه، كم باقيله، وصيغة الكلام (مؤنث للبنات ومذكر للولد).
import { config } from './config.js';
import { getDb, getSettings, setSetting, nowIso } from './db.js';
import { sendToCard, reached } from './loyalty.js';
import { refreshWallets } from './notify.js';
import { birthdayKeysFor, daysAgoIso, localParts } from './time.js';
import { renderText, textContext, tierInfo } from './shared/program.js';

async function sendMany(cards, kind, template, prepare) {
  if (!cards.length) return { audience: 0, delivered: 0 };
  const db = getDb();
  const settings = getSettings();
  const mid = Number(db.prepare('INSERT INTO messages (kind, body, segment, audience, at) VALUES (?, ?, ?, ?, ?)')
    .run(kind, template, 'auto', cards.length, nowIso()).lastInsertRowid);
  let delivered = 0;
  for (const card of cards) {
    if (prepare) prepare(card);
    const fresh = db.prepare('SELECT * FROM cards WHERE id = ?').get(card.id);
    const r = await sendToCard(fresh, kind, renderText(template, textContext(fresh, settings)), { setOffer: true, messageId: mid });
    if (reached(r)) delivered++;
  }
  db.prepare('UPDATE messages SET delivered = ? WHERE id = ?').run(delivered, mid);
  return { audience: cards.length, delivered };
}

const giftOne = (db, cardId, why) => {
  db.prepare('UPDATE cards SET rewards = rewards + 1, updated_ms = ? WHERE id = ?').run(Date.now(), cardId);
  db.prepare("INSERT INTO events (card_id, type, amount, staff, at) VALUES (?, 'bonus', 1, ?, ?)").run(cardId, why, nowIso());
};

export async function runAutomations({ force = false, now = new Date() } = {}) {
  const s = getSettings();
  const lp = localParts(now);
  if (!force && (lp.hour < Number(s.send_hour) || s.last_auto_run === lp.ymd)) return { skipped: true };
  setSetting('last_auto_run', lp.ymd);
  const db = getDb();
  const per = Number(s.stamps_per_reward);
  const empty = { audience: 0, delivered: 0 };
  const result = { skipped: false, date: lp.ymd, birthday: empty, winback: empty, nudge: empty, monthly: empty, nearby: { rotated: false, refreshed: 0 } };
  const done = new Set();

  // 🎂 يوم الميلاد
  if (s.birthday_enabled) {
    const keys = birthdayKeysFor(now);
    const cards = db.prepare(
      `SELECT * FROM cards c WHERE birthday IN (${keys.map(() => '?').join(',')})
       AND NOT EXISTS (SELECT 1 FROM card_messages m WHERE m.card_id = c.id AND m.kind = 'birthday' AND m.at >= ?)`,
    ).all(...keys, daysAgoIso(300, now.getTime()));
    result.birthday = await sendMany(cards, 'birthday', s.birthday_text, (card) => {
      done.add(card.id);
      if (s.birthday_gift) giftOne(db, card.id, 'birthday');
    });
  }

  // 👑 أول الشهر: كوب مجاني لأعلى رتبة
  const monthKey = lp.ymd.slice(0, 7);
  if (s.emperor_monthly && s.last_month_run !== monthKey) {
    setSetting('last_month_run', monthKey);
    const top = db.prepare('SELECT * FROM cards').all()
      .filter((c) => tierInfo(c.cards_done, c.stamps, per, s, c.gender).next === null);
    result.monthly = await sendMany(top, 'monthly',
      '👑 {name}، [هدية الإمبراطور|هدية الإمبراطورة] لهذا الشهر وصلت: {reward} صار [بكارتك|بكارتچ]. شكراً [لأنك|لأنچ] من أوفى زبائن CHA i ENJOY',
      (card) => { done.add(card.id); giftOne(db, card.id, 'monthly'); });
  }

  // 🥺 اشتقنالك: غاب أكثر من winback_days (مرة وحدة لكل غيبة)
  if (s.winback_enabled) {
    const days = Math.max(3, Number(s.winback_days) || 14);
    const cards = db.prepare(
      `SELECT * FROM cards c WHERE COALESCE(c.last_visit_at, c.created_at) <= ?
       AND NOT EXISTS (SELECT 1 FROM card_messages m WHERE m.card_id = c.id AND m.kind = 'winback'
                       AND m.at >= COALESCE(c.last_visit_at, c.created_at))`,
    ).all(daysAgoIso(days, now.getTime())).filter((c) => !done.has(c.id));
    cards.forEach((c) => done.add(c.id));
    result.winback = await sendMany(cards, 'winback', s.winback_text);
  }

  // 🎯 قربت: باقيله كوبين أو أقل وما زارنا من nudge_days (مرة وحدة لكل زيارة)
  if (s.nudge_enabled) {
    const days = Math.max(2, Number(s.nudge_days) || 5);
    const cards = db.prepare(
      `SELECT * FROM cards c WHERE c.stamps > 0 AND c.stamps >= ? AND c.last_visit_at <= ?
       AND NOT EXISTS (SELECT 1 FROM card_messages m WHERE m.card_id = c.id AND m.kind = 'nudge' AND m.at >= c.last_visit_at)`,
    ).all(per - 2, daysAgoIso(days, now.getTime())).filter((c) => !done.has(c.id));
    result.nudge = await sendMany(cards, 'nudge', s.nudge_text);
  }

  // 🏮 عبارة القرب تتبدل (قائمة للولد وقائمة للبنات، كل nearby_rotate_days يوم): نحدّث كروت المحافظ بصمت حتى توصل العبارة الجديدة
  const idx = Math.floor(now.getTime() / 86400000 / Math.max(1, Number(s.nearby_rotate_days) || 3));
  if (s.nearby_enabled && idx !== Number(s.nearby_phrase_index)) {
    setSetting('nearby_phrase_index', idx);
    result.nearby.rotated = true;
    const ids = db.prepare('SELECT DISTINCT card_id id FROM apple_regs UNION SELECT card_id id FROM google_objects').all();
    for (const { id } of ids) {
      db.prepare('UPDATE cards SET updated_ms = ? WHERE id = ?').run(Date.now(), id);
      const card = db.prepare('SELECT * FROM cards WHERE id = ?').get(id);
      if (!card) continue;
      const r = await refreshWallets(card);
      if (r.apple || r.google) result.nearby.refreshed++;
    }
  }
  return result;
}

export function startScheduler() {
  if (!config.automationsEnabled) return;
  const tick = () => runAutomations().then((r) => { if (!r.skipped) console.log('[auto]', JSON.stringify(r)); })
    .catch((e) => console.error('[auto] failed', e));
  setTimeout(tick, 5000).unref();
  setInterval(tick, 10 * 60 * 1000).unref();
}
