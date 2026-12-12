// الرسائل التلقائية: يوم الميلاد، و"اشتقنالك" للي غاب. تشتغل مرة باليوم بساعة الإرسال (بتوقيت بغداد).
import { config } from './config.js';
import { getDb, getSettings, setSetting, nowIso } from './db.js';
import { sendToCard } from './loyalty.js';
import { birthdayKeysFor, daysAgoIso, localParts } from './time.js';

async function sendMany(cards, kind, body, prepare) {
  if (!cards.length) return { audience: 0, delivered: 0 };
  const db = getDb();
  const mid = Number(db.prepare('INSERT INTO messages (kind, body, segment, audience, at) VALUES (?, ?, ?, ?, ?)')
    .run(kind, body, 'auto', cards.length, nowIso()).lastInsertRowid);
  let delivered = 0;
  for (const card of cards) {
    if (prepare) prepare(card);
    const r = await sendToCard(card, kind, body, { setOffer: true, messageId: mid });
    if (r.web || r.apple) delivered++;
  }
  db.prepare('UPDATE messages SET delivered = ? WHERE id = ?').run(delivered, mid);
  return { audience: cards.length, delivered };
}

export async function runAutomations({ force = false, now = new Date() } = {}) {
  const s = getSettings();
  const lp = localParts(now);
  if (!force && (lp.hour < Number(s.send_hour) || s.last_auto_run === lp.ymd)) return { skipped: true };
  setSetting('last_auto_run', lp.ymd);
  const db = getDb();
  const result = { skipped: false, date: lp.ymd, birthday: { audience: 0, delivered: 0 }, winback: { audience: 0, delivered: 0 } };
  const done = new Set();

  if (s.birthday_enabled) {
    const keys = birthdayKeysFor(now);
    const cards = db.prepare(
      `SELECT * FROM cards c WHERE birthday IN (${keys.map(() => '?').join(',')})
       AND NOT EXISTS (SELECT 1 FROM card_messages m WHERE m.card_id = c.id AND m.kind = 'birthday' AND m.at >= ?)`,
    ).all(...keys, daysAgoIso(300, now.getTime()));
    result.birthday = await sendMany(cards, 'birthday', s.birthday_text, (card) => {
      done.add(card.id);
      if (s.birthday_gift) {
        db.prepare('UPDATE cards SET rewards = rewards + 1, updated_ms = ? WHERE id = ?').run(Date.now(), card.id);
        db.prepare("INSERT INTO events (card_id, type, amount, staff, at) VALUES (?, 'bonus', 1, 'birthday', ?)").run(card.id, nowIso());
      }
    });
  }

  if (s.winback_enabled) {
    const days = Math.max(3, Number(s.winback_days) || 14);
    const cards = db.prepare(
      `SELECT * FROM cards c WHERE COALESCE(c.last_visit_at, c.created_at) <= ?
       AND NOT EXISTS (SELECT 1 FROM card_messages m WHERE m.card_id = c.id AND m.kind = 'winback'
                       AND m.at >= COALESCE(c.last_visit_at, c.created_at))`,
    ).all(daysAgoIso(days, now.getTime())).filter((c) => !done.has(c.id));
    result.winback = await sendMany(cards, 'winback', s.winback_text);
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
