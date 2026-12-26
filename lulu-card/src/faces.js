// بصمة الوجه: نظام خاص بالمحل، ما إله أي علاقة بقفل الموبايل. كل شخص يسجّل وجهه بحسابه من الكاميرا الأمامية،
// والسيرفر يحفظ قياسات الوجه (أرقام مشفّرة، بدون أي صورة)، ويعرف منو واقف قدام موبايل المحل.
// ثلاث طبقات أمان: موبايلات المحل المسموحة بس، ولفّة وجه لجهة عشوائية حتى ما تنفع صورة، وعدد محاولات محدود.
import crypto from 'node:crypto';
import { getDb, nowIso } from './db.js';
import { hmac, accountOf, pinStamp, readCookie, cookieOpts } from './auth.js';
import { getStaff, touchLogin } from './staff.js';
import { embed, warm, SHOT } from './face-engine.js';

export class FaceError extends Error {
  constructor(code, message, status = 400) { super(message); this.code = code; this.status = status; }
}
/**
 * حدود التشابه (1 = نفس الصورة). قسناها من الكاميرا نفسها وبنفس خلفية المحل للكل، وهذا أصعب وضع:
 * 1,262 محاولة لناس مختلفين، أعلى تشابه 0.51. ونفس الشخص بصورة من يوم ثاني: النص فوق 0.68.
 */
export const RULE = { enter: 0.55, owner: 0.6, lead: 0.08, steady: 0.6, same: 0.45, learn: 0.6 };
export const FRONT = 3, EACH = 2, ANGLES = ['right', 'left', 'up', 'down']; // التسجيل بخمس زوايا: 3 صور من قدام، و2 لكل جهة
const FIXED = FRONT + ANGLES.length * EACH, LEARN = 6; // وبعدها يتعلم من آخر 6 مرات دخل بيها (لحية، نظارة، ضوء)
const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
const unit = (v) => { const n = Math.hypot(...v) || 1; return Float32Array.from(v, (x) => x / n); };
const mean = (vs) => unit(vs[0].map((_, i) => vs.reduce((s, v) => s + v[i], 0)));

// ---------- موبايلات المحل: المالك أو المسؤول يسمح لها مرة وحدة، ويقدر يشيلها بأي وقت ----------
const PHONE = 'lc_shop', YEAR = 400 * 86400000, MAX_PHONES = 5;
const mark = (id) => hmac(`shop-phone:${id}`).toString('base64url');
const eq = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
export function phoneName(ua = '') {
  if (/iPad/.test(ua)) return 'آيباد'; if (/iPhone/.test(ua)) return 'آيفون';
  if (/Android/.test(ua)) { const m = /Android [\d.]+; ([^;)]{2,24}?)(?: Build|[;)])/.exec(ua)?.[1]; return m && m !== 'K' ? m.replace(/[^\w +-]/g, '').trim() || 'موبايل أندرويد' : /Mobile/.test(ua) ? 'موبايل أندرويد' : 'تابلت أندرويد'; }
  if (/Macintosh/.test(ua)) return 'ماك'; return /Windows/.test(ua) ? 'كمبيوتر ويندوز' : 'جهاز';
}
export function phoneOf(req) {
  const [id, sig] = (readCookie(req, PHONE) || '').split('.');
  return id && sig && eq(sig, mark(id)) ? getDb().prepare('SELECT * FROM shop_phones WHERE id = ?').get(id) || null : null;
}
const keep = (res, id) => res.cookie(PHONE, `${id}.${mark(id)}`, cookieOpts(YEAR, 'strict'));
export function allowPhone(req, res, by) {
  const had = phoneOf(req); if (had) return had; const db = getDb();
  if (db.prepare('SELECT COUNT(*) n FROM shop_phones').get().n >= MAX_PHONES) throw new FaceError('too_many', `وصلتوا لحد ${MAX_PHONES} موبايلات. شيلوا واحد قديم أول`, 409);
  const id = crypto.randomBytes(12).toString('base64url');
  db.prepare('INSERT INTO shop_phones (id, name, added_by, created_at) VALUES (?, ?, ?, ?)').run(id, phoneName(req.get('user-agent')), by, nowIso()); keep(res, id);
  return db.prepare('SELECT * FROM shop_phones WHERE id = ?').get(id);
}
export const phones = (here) => getDb().prepare('SELECT * FROM shop_phones ORDER BY created_at').all().map((p) => ({ id: p.id, name: p.name, by: p.added_by, at: p.created_at, usedAt: p.last_used_at || null, here: p.id === here }));
export const dropPhone = (id) => getDb().prepare('DELETE FROM shop_phones WHERE id = ?').run(String(id)).changes > 0;

// ---------- القياسات: مشفّرة بمفتاح السيرفر، ومربوطة بصاحبها (ما ينفع تنقلها لحساب ثاني) ----------
const key = () => hmac('face-measures-v1');
function lock(account, vectors) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key(), iv); c.setAAD(Buffer.from(account));
  const body = Buffer.concat([c.update(Buffer.concat(vectors.map((v) => Buffer.from(Float32Array.from(v).buffer)))), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]);
}
function unlock(account, data) {
  const b = Buffer.from(data), d = crypto.createDecipheriv('aes-256-gcm', key(), b.subarray(0, 12)); d.setAAD(Buffer.from(account)); d.setAuthTag(b.subarray(12, 28));
  const raw = Uint8Array.from(Buffer.concat([d.update(b.subarray(28)), d.final()])), all = new Float32Array(raw.buffer);
  return Array.from({ length: all.length / 128 }, (_, i) => all.subarray(i * 128, i * 128 + 128));
}
const ownerOf = (account) => {
  if (account === 'owner') return { role: 'owner', id: 0, name: 'صاحب المحل' };
  const m = getStaff(Number(account.slice(1))); return m?.active ? { role: m.role, id: m.id, name: m.name } : null;
};
/** وجوه شغّالة بس: صاحبها فعّال، ورمزه ما تغيّر من سجّلها */
function live() {
  const out = [];
  for (const row of getDb().prepare('SELECT * FROM staff_faces').all()) {
    const who = ownerOf(row.account); if (!who || !eq(row.stamp, pinStamp(who.role, who.id))) continue;
    try { out.push({ account: row.account, who, vectors: unlock(row.account, row.data) }); } catch { /* مفتاح السيرفر تغيّر: يسجّل من جديد */ }
  }
  return out;
}
export const canEnroll = (user) => user.role === 'owner' || Boolean(user.id);
export function faceOf(user) {
  const a = accountOf(user.role, user.id), r = getDb().prepare('SELECT * FROM staff_faces WHERE account = ?').get(a);
  return r && eq(r.stamp, pinStamp(user.role, user.id)) ? { at: r.created_at, usedAt: r.last_used_at || null } : null;
}
export const hasFace = (staffId) => { const m = getStaff(staffId); return Boolean(m && faceOf(m)); };
export const forget = (account) => getDb().prepare('DELETE FROM staff_faces WHERE account = ?').run(account).changes > 0;
/** شنو يطلع بشاشة الدخول: هذا موبايل محل؟ أكو أحد مسجّل وجهه؟ */
export const status = (req) => { const here = Boolean(phoneOf(req)); return { here, any: here && live().length > 0 }; };

// ---------- كل محاولة: طلب جديد لمرة وحدة، ينتهي بعد دقيقتين، ومربوط بهذا الموبايل ----------
const flows = new Map(), fails = new Map(), TRIES = 5, REST = 10 * 60000;
const pick = (a) => a[crypto.randomInt(a.length)];
function open(kind, phone, account, steps) {
  const now = Date.now(); for (const [k, f] of flows) if (f.exp < now) flows.delete(k); if (flows.size > 500) flows.clear();
  const flow = crypto.randomBytes(18).toString('base64url'); flows.set(flow, { kind, phone: phone.id, account, steps, exp: now + 120000 }); warm();
  return { flow, steps };
}
function take(req, kind, flow) {
  const f = flows.get(flow); flows.delete(flow); const phone = phoneOf(req);
  if (!f || f.kind !== kind || f.exp < Date.now() || f.phone !== phone?.id) throw new FaceError('expired', 'طوّلت المحاولة. جرّب مرة ثانية', 409);
  return { ...f, phone };
}
function phoneHere(req) { const p = phoneOf(req); if (!p) throw new FaceError('phone', 'هذا الموبايل بعده ما مسموح ببصمة الوجه. ادخل برمزك', 403); return p; }
const resting = (id) => { const f = fails.get(id); if (f && f.until < Date.now()) fails.delete(id); return f?.n >= TRIES && f.until > Date.now(); };
const missed = (id) => { const f = fails.get(id) || { n: 0 }; fails.set(id, { n: f.n + 1, until: Date.now() + REST }); };
/** رمز صحيح على هذا الموبايل يرجّع المحاولات */
export const rested = (req) => { const p = phoneOf(req); if (p) fails.delete(p.id); };

function split(body, count) {
  if (!Buffer.isBuffer(body) || body.length !== SHOT * count) throw new FaceError('bad_shots', 'الصور ما وصلت كاملة. جرّب مرة ثانية');
  return body;
}
/** لازم كل الصور لنفس الشخص: ما ينفع وجه بالبداية وغيره بالحركات */
function onePerson(front, rest) {
  const mid = mean(front);
  if (front.some((v) => dot(v, mid) < RULE.steady) || rest.some((v) => dot(v, mid) < RULE.same)) throw new FaceError('moved', 'خلّي وجهك وحده بالإطار لحد ما نكمل', 422);
  return mid;
}
/** تشابه وجه ويا المسجّل: معدل أقرب صورتين، حتى ما تأثر صورة وحدة */
const near = (v, vectors) => { const s = vectors.map((t) => dot(v, t)).sort((a, b) => b - a); return (s[0] + s[1]) / 2; };
const score = (front, vectors) => front.reduce((s, v) => s + near(v, vectors), 0) / front.length;
const save = (account, vectors) => getDb().prepare('UPDATE staff_faces SET data = ?, last_used_at = ? WHERE account = ?').run(lock(account, vectors), nowIso(), account);

// ---------- الدخول ----------
export function startEnter(req) {
  const phone = phoneHere(req);
  if (resting(phone.id)) throw new FaceError('resting', 'محاولات كثيرة ما نعرفها. ادخل برمزك، وبعدها ترجع بصمة الوجه', 429);
  if (!live().length) throw new FaceError('none', 'محد مسجّل وجهه بعد. ادخل برمزك', 409);
  return open('enter', phone, null, [pick(['right', 'left'])]);
}
export async function finishEnter(req, res, flow, body) {
  const f = take(req, 'enter', flow), all = await embed(split(body, FRONT + f.steps.length)), front = all.slice(0, FRONT);
  const mid = onePerson(front, all.slice(FRONT)), rank = live().map((x) => ({ ...x, s: score(front, x.vectors) })).sort((a, b) => b.s - a.s), [best, next] = rank;
  if (!best || best.s < (best.who.role === 'owner' ? RULE.owner : RULE.enter)) { missed(f.phone.id); throw new FaceError('unknown', 'ما عرفنا هذا الوجه. قرّب وخلّي الضوء قدامك، أو ادخل برمزك', 401); }
  if (next && best.s - next.s < RULE.lead) { missed(f.phone.id); throw new FaceError('unsure', 'ما تأكدنا منو. ادخل برمزك هالمرة', 401); }
  // نتعلم من هذا الدخول بس إذا يشبه صور التسجيل نفسها بوضوح، حتى ما تنحرف البصمة ويا الوقت لوجه ثاني
  const first = best.vectors.slice(0, FIXED), later = best.vectors.slice(FIXED);
  save(best.account, score([mid], first) >= RULE.learn ? [...first, ...[...later, mid].slice(-LEARN)] : best.vectors);
  fails.delete(f.phone.id); getDb().prepare('UPDATE shop_phones SET last_used_at = ? WHERE id = ?').run(nowIso(), f.phone.id); keep(res, f.phone.id);
  if (best.who.id) touchLogin(best.who.id);
  return best.who;
}

// ---------- التسجيل: قدام، يمين، يسار، فوق، جوّه ----------
export function startEnroll(req, user) {
  if (!canEnroll(user)) throw new FaceError('shared', 'هذا الرمز مشترك وما بيه اسم شخص. اطلب من المالك رمز باسمك', 403);
  return open('new', phoneHere(req), accountOf(user.role, user.id), ANGLES);
}
export async function finishEnroll(req, user, flow, body) {
  const f = take(req, 'new', flow), account = accountOf(user.role, user.id);
  if (f.account !== account) throw new FaceError('expired', 'طوّلت المحاولة. جرّب مرة ثانية', 409);
  const all = await embed(split(body, FIXED)), front = all.slice(0, FRONT);
  onePerson(front, all.slice(FRONT));
  const twin = live().find((x) => x.account !== account && score(front, x.vectors) >= RULE.enter);
  if (twin) throw new FaceError('taken', 'هذا الوجه مسجّل بحساب ثاني. كل شخص يسجّل وجهه بحسابه هو', 409);
  getDb().prepare('INSERT INTO staff_faces (account, data, stamp, created_at) VALUES (?, ?, ?, ?) ON CONFLICT(account) DO UPDATE SET data = excluded.data, stamp = excluded.stamp, created_at = excluded.created_at, last_used_at = NULL')
    .run(account, lock(account, all), pinStamp(user.role, user.id), nowIso());
  return faceOf(user);
}
