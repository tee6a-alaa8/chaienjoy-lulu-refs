// المواسم بالسيرفر: يقرر شنو يوصل للزبائن اليوم (الجمعة، رمضان، المناسبات، الامتحانات) ومتى.
// الجمل والقواعد بملف src/shared/occasions.js (نفسها بالنسخة التجريبية). هنا بس القاعدة والإرسال.
// تهنئة وحدة باليوم لكل زبون: المناسبة أول، بعدها رمضان، بعدها الجمعة. والرسائل ما تروح واتساب.
import { getDb, getSettings, setSetting, nowIso, sentCount } from './db.js';
import { sendToCard, reached } from './loyalty.js';
import { notifyStaff } from './push.js';
import { refreshAllWallets } from './automations.js';
import { inBatches } from './notify.js';
import { localParts } from './time.js';
import { renderText, textContext, ramadanDay, ymdPlus } from './shared/program.js';
import * as O from './shared/occasions.js';

async function sendAll(cards, kind, textFor, logBody, ttl) {
  if (!cards.length) return { audience: 0, delivered: 0 };
  const db = getDb(); const settings = getSettings();
  const mid = Number(db.prepare('INSERT INTO messages (kind, body, segment, audience, at) VALUES (?, ?, ?, ?, ?)').run(kind, logBody, 'auto', cards.length, nowIso()).lastInsertRowid);
  let delivered = 0;
  await inBatches(cards, async (card) => {
    const text = textFor(card, sentCount(card.id, kind)); if (!text) return;
    if (reached(await sendToCard(card, kind, renderText(text, textContext(card, settings)), { setOffer: false, messageId: mid, whatsapp: false, ttl }))) delivered++;
  });
  db.prepare('UPDATE messages SET delivered = ? WHERE id = ?').run(delivered, mid);
  return { audience: cards.length, delivered };
}

// force: زر «تشغيل هسه» بلوحة المالك
export async function runSeasonal({ force = false, now = new Date() } = {}) {
  const s = getSettings(); const out = {}; const plan = O.planSeason(s, { lp: localParts(now), now: now.getTime(), force });
  syncNear(s, localParts(now).ymd);
  for (const [k, v] of Object.entries(plan.put)) setSetting(k, v);
  for (const x of plan.sends) {
    const cards = getDb().prepare('SELECT * FROM cards WHERE paused_at IS NULL').all().filter(x.to);
    out[x.name] = { ...(x.key ? { key: x.key } : {}), ...(x.step ? { step: x.step } : {}), ...await sendAll(cards, x.kind, x.text, x.log, x.ttl) };
  }
  if (plan.nudge.length) out.owner = await notifyStaff(['owner'], { title: '🗓️ مناسبة تنتظر موافقتكم', body: O.reminderText(plan.nudge), tag: 'season', kind: 'season', url: '/admin#seasons' });
  return out;
}
// جملة القرب بالمحافظ تتبدل أول رمضان (أو بعد الموافقة عليه)، وترجع بعده
function syncNear(s, ymd) {
  const season = ramadanDay(s, ymd) ? 'ramadan' : '';
  if (season !== (s.near_season || '')) { setSetting('near_season', season); refreshAllWallets().catch((e) => console.warn('[near season]', e.message)); }
}

// منو وصلته تهنئة أو دعاء اليوم؟ حتى ما نزعجه بتذكير ثاني بنفس اليوم
export function greetedToday(ymd) {
  const since = new Date(`${ymd}T00:00:00+03:00`).toISOString(); const until = new Date(`${ymdPlus(ymd, 1)}T00:00:00+03:00`).toISOString();
  return new Set(getDb().prepare(`SELECT DISTINCT card_id id FROM card_messages WHERE kind IN (${O.GREETINGS.map(() => '?').join(',')}) AND at >= ? AND at < ?`).all(...O.GREETINGS, since, until).map((r) => r.id));
}

// ---------- لوحة المالك ----------
export const seasons = () => O.seasonsAdmin(getSettings(), localParts().ymd);
export function saveOccasion(key, patch) { setSetting('occasions', O.applyOccasion(getSettings(), key, patch, localParts().ymd)); return seasons(); }
export function addOccasion(body) { const id = `own${Date.now().toString(36)}`; setSetting('occasions_own', O.addOwnOccasion(getSettings(), body, id)); if (body?.date || body?.texts_m || body?.texts_f) saveOccasion(id, { date: body.date || undefined, texts_m: body.texts_m, texts_f: body.texts_f }); return { ...seasons(), added: id }; }
export function removeOccasion(id) {
  const s = getSettings(); if (!(s.occasions_own || []).some((x) => x.id === id)) throw new O.SeasonError('ما لگينا هاي المناسبة', 'not_found');
  const rest = { ...s.occasions }; delete rest[id]; setSetting('occasions', rest); setSetting('occasions_own', s.occasions_own.filter((x) => x.id !== id)); return seasons();
}
const put = (patch) => { for (const [k, v] of Object.entries(patch)) setSetting(k, v); };
export function saveRamadan(body) { put(O.ramadanPatch(getSettings(), body, localParts().ymd)); syncNear(getSettings(), localParts().ymd); return seasons(); }
export function saveExam(body) { put(O.examPatch(getSettings(), body, localParts().ymd)); return seasons(); }
export async function testSend(body) {
  const text = O.testMessage(getSettings(), body || {}, localParts().ymd);
  const devices = await notifyStaff(['owner'], { title: '🧪 تجربة إلكم بس', body: text, tag: 'season-test', kind: 'season', url: '/admin#seasons' });
  return { text, devices };
}
