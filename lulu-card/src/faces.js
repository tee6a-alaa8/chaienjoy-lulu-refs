// بصمة الوجه: نظام خاص بالمحل، ما إله أي علاقة بقفل الموبايل. كل شخص يسجّل وجهه بحسابه من الكاميرا الأمامية،
// والسيرفر يحفظ قياسات الوجه (أرقام مشفّرة، بدون أي صورة)، ويعرف منو واقف قدام موبايل المحل.
// التسجيل: مسحتين دائريتين من مكانين مختلفين، وبعدها تجربة دخول حقيقية تأكّد البصمة وتعطيها درجة قوة.
// الدخول: نظرة ولفّة لجهة عشوائية. إذا ما تأكدنا، نشوف مرة ثانية وثالثة والكاميرا مفتوحة، ونجمع الأدلة سوا.
// الأمان: موبايلات المحل المسموحة بس، ولفّة وجه حتى ما تنفع صورة، وموديلين يتفقون، وعدد محاولات محدود، والرمز يبقى شغّال.
import crypto from 'node:crypto';
import fs from 'node:fs';
import { getDb, nowIso } from './db.js';
import { hmac, accountOf, pinStamp, readCookie, cookieOpts } from './auth.js';
import { getStaff, touchLogin } from './staff.js';
import { embed, warm, MAX_SHOT } from './face-engine.js';

export class FaceError extends Error {
  constructor(code, message, status = 400) { super(message); this.code = code; this.status = status; }
}
/**
 * حدود التشابه (معدل الموديلين، 1 = نفس الصورة). lead = شكد لازم يسبق أقرب وجه ثاني.
 * قسناها على وجوه خيالية بظروف المحل (موبايل واطي، بعيد، ظلمة، اهتزاز، يوم ثاني): 1,302 محاولة لناس مختلفين ما دخل منهم أحد،
 * و95% من أصحاب الوجوه يدخلون من أول نظرة، والباقي من الثانية أو الثالثة. النظام القديم كان يدخّل 6% من نفس الغرباء.
 */
export const RULE = { clear: 0.62, lead: 0.08, again: 0.55, leadAgain: 0.12, owner: 0.03, steady: 0.7, same: 0.48, teach: 0.52, leadTeach: 0.1 };
export const FRONT = 3, SIDES = [4, 8], LOOKS = 3; // كل نظرة 3 صور من قدام ولفّة، والمسحة الدائرية 3 صور و4 إلى 8 جهات
const SCANS = 2, MORE = 3, BASE = 4, LEARN = 8;
const N = 128, dot = (a, b, o = 0) => { let s = 0; for (let i = o; i < o + N; i++) s += a[i] * b[i]; return s; };
const far = (a, b) => { let s = 0; for (let i = N; i < 2 * N; i++) s += (a[i] - b[i]) ** 2; return Math.sqrt(s); };
/** تشابه وجهين: نص من كل موديل */
export const alike = (a, b) => .5 * dot(a, b) + .5 * (1 - far(a, b));
const mean = (vs) => { const out = new Float32Array(2 * N); for (const v of vs) for (let i = 0; i < 2 * N; i++) out[i] += v[i] / vs.length; let n = 0; for (let i = 0; i < N; i++) n += out[i] ** 2; n = Math.sqrt(n) || 1; for (let i = 0; i < N; i++) out[i] /= n; return out; };
// قياسات 8 وجوه خيالية (مرسومة بالذكاء الاصطناعي، مو ناس حقيقيين): الغريب يطلع قريب منها مثل ما هو قريب من الكادر، وصاحب الوجه لا
const cut = (raw, width) => { const all = new Float32Array(Uint8Array.from(raw).buffer); return Array.from({ length: Math.floor(all.length / width) }, (_, i) => all.subarray(i * width, i * width + width)); };
let others = cut(fs.readFileSync(new URL('../vendor/face/others.bin', import.meta.url)), 2 * N);
export const useOthers = (v) => { const had = others; others = v; return had; }; // للفحوصات بس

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
function unlock(account, data, width) {
  const b = Buffer.from(data), d = crypto.createDecipheriv('aes-256-gcm', key(), b.subarray(0, 12)); d.setAAD(Buffer.from(account)); d.setAuthTag(b.subarray(12, 28));
  return cut(Buffer.concat([d.update(b.subarray(28)), d.final()]), width);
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
    // base = كم مسحة أساسية بالبداية، والباقي تعلمناه من الدخول. فارغ = بصمة قديمة من الموديل الأول بس، وتبقى تشتغل لحد ما يجددها
    try { out.push({ account: row.account, who, base: row.base, vectors: unlock(row.account, row.data, row.base ? 2 * N : N) }); } catch { /* مفتاح السيرفر تغيّر: يسجّل من جديد */ }
  }
  return out;
}
export const canEnroll = (user) => user.role === 'owner' || Boolean(user.id);
export function faceOf(user) {
  const a = accountOf(user.role, user.id), r = getDb().prepare('SELECT * FROM staff_faces WHERE account = ?').get(a);
  return r && eq(r.stamp, pinStamp(user.role, user.id)) ? { at: r.created_at, usedAt: r.last_used_at || null, power: r.base ? r.power || 1 : 0, scans: r.base || 1, old: !r.base } : null;
}
export const hasFace = (staffId) => { const m = getStaff(staffId); return Boolean(m && faceOf(m)); };
export const forget = (account) => getDb().prepare('DELETE FROM staff_faces WHERE account = ?').run(account).changes > 0;
/** شنو يطلع بشاشة الدخول: هذا موبايل محل؟ أكو أحد مسجّل وجهه؟ */
export const status = (req, soon) => { const here = Boolean(phoneOf(req)), any = here && live().length > 0; if (any && soon) warm(); return { here, any }; };

// ---------- كل محاولة: طلب جديد ينتهي بعد دقيقتين من آخر خطوة، ومربوط بهذا الموبايل، وكل خطوة تنرسل مرة وحدة ----------
const flows = new Map(), fails = new Map(), missedFace = new Map(), TRIES = 5, REST = 10 * 60000, LIFE = 120000, TEACH = 90000;
const pick = (a) => a[crypto.randomInt(a.length)], other = { right: 'left', left: 'right' }, turn = () => pick(['right', 'left']);
function open(kind, phone, account, steps, more = {}) {
  const now = Date.now(); for (const [k, f] of flows) if (f.exp < now) flows.delete(k); if (flows.size > 500) flows.clear();
  const flow = crypto.randomBytes(18).toString('base64url'); flows.set(flow, { kind, phone: phone.id, account, steps, exp: now + LIFE, ...more }); warm();
  return { flow, steps };
}
/** ياخذ الطلب من القائمة حتى محد يستعمله مرتين. keep يرجّعه إذا باقي خطوة */
function take(req, kind, flow) {
  const f = flows.get(flow); flows.delete(flow); const phone = phoneOf(req);
  if (!f || f.kind !== kind || f.exp < Date.now() || f.phone !== phone?.id) throw new FaceError('expired', 'طوّلت المحاولة. جرّب مرة ثانية', 409);
  return { f, phone, keep: (steps) => { f.steps = steps; f.exp = Date.now() + LIFE; flows.set(flow, f); return { again: true, steps }; } };
}
function phoneHere(req) { const p = phoneOf(req); if (!p) throw new FaceError('phone', 'هذا الموبايل بعده ما مسموح ببصمة الوجه. ادخل برمزك', 403); return p; }
const resting = (id) => { const f = fails.get(id); if (f && f.until < Date.now()) fails.delete(id); return f?.n >= TRIES && f.until > Date.now(); };
const missed = (id) => { const f = fails.get(id) || { n: 0 }; fails.set(id, { n: f.n + 1, until: Date.now() + REST }); };
/** رمز صحيح على هذا الموبايل يرجّع المحاولات */
export const rested = (req) => { const p = phoneOf(req); if (p) fails.delete(p.id); };

/** الصور توصل ورا بعض: أول بايت عددها، وبعدها حجم كل صورة (4 بايت)، وبعدها الصور نفسها */
function split(body, least, most = least) {
  const bad = () => new FaceError('bad_shots', 'الصور ما وصلت كاملة. جرّب مرة ثانية'), n = Buffer.isBuffer(body) ? body[0] : 0; if (!(n >= least && n <= most) || body.length < 1 + 4 * n) throw bad();
  const out = []; let at = 1 + 4 * n; for (let i = 0; i < n; i++) { const size = body.readUInt32LE(1 + 4 * i); if (size < 100 || size > MAX_SHOT || at + size > body.length) throw bad(); out.push(body.subarray(at, at += size)); }
  if (at !== body.length) throw bad(); return out;
}
/** قياسات نظرة وحدة: لازم كل الصور لنفس الشخص، حتى ما ينفع وجه بالبداية وغيره باللفّة */
async function read(body, least, most) {
  const all = await embed(split(body, least, most)).catch((e) => { if (e instanceof FaceError) throw e; if (/bad_shot|jpeg|JPEG|SOI|marker/.test(e.message)) throw new FaceError('bad_shots', 'الصور ما وصلت كاملة. جرّب مرة ثانية'); throw e; });
  const front = mean(all.slice(0, FRONT)), ok = all.every((v, i) => alike(v, front) >= (i < FRONT ? RULE.steady : RULE.same)); return { front, all, ok };
}
const oldFace = (x) => !x.base;
/** تشابه وجه ويا حساب: نص لأقرب مسحة أو دخول سابق، ونص لمعدل المسحات الأساسية */
function near(v, x) {
  if (oldFace(x)) { const s = x.vectors.map((t) => dot(v, t)).sort((a, b) => b - a); return (s[0] + s[1]) / 2 - .06; } // بصمة قديمة: موديل واحد، وحدّها أشد
  return .5 * Math.max(...x.vectors.map((t) => alike(v, t))) + .5 * alike(v, mean(x.vectors.slice(0, x.base)));
}
/** أقرب حساب، وشكد سابق كل الوجوه الباقية: الكادر والوجوه الخيالية */
function best(v, among = live()) {
  const rank = among.map((x) => ({ ...x, s: near(v, x) })).sort((a, b) => b.s - a.s), top = rank[0]; if (!top) return null;
  const rest = [...rank.slice(1).map((x) => x.s), ...others.map((o) => (oldFace(top) ? dot(v, o) - .06 : alike(v, o)))]; return { ...top, lead: top.s - Math.max(-1, ...rest) };
}
const more = (x) => (x.who.role === 'owner' ? RULE.owner : 0); // حساب المالك يحتاج تشابه أعلى
const clear = (x) => x.s >= RULE.clear + more(x) && x.lead >= RULE.lead;
const enough = (x) => clear(x) || (x.s >= RULE.again + more(x) && x.lead >= RULE.leadAgain);
const save = (x, vectors) => getDb().prepare('UPDATE staff_faces SET data = ?, last_used_at = ? WHERE account = ?').run(lock(x.account, vectors), nowIso(), x.account);
/** يضيف وجه اليوم للقياسات (لحية، نظارة، ضوء جديد). المسحات الأساسية ما تتغير، ونحتفظ بآخر 8 */
const learned = (x, v) => (oldFace(x) || x.vectors.some((t) => alike(v, t) > .93) ? x.vectors : [...x.vectors.slice(0, x.base), ...[...x.vectors.slice(x.base), v].slice(-LEARN)]);

// ---------- الدخول ----------
export function startEnter(req) {
  const phone = phoneHere(req);
  if (resting(phone.id)) throw new FaceError('resting', 'محاولات كثيرة ما نعرفها. ادخل برمزك، وبعدها ترجع بصمة الوجه', 429);
  if (!live().length) throw new FaceError('none', 'محد مسجّل وجهه بعد. ادخل برمزك', 409);
  return open('enter', phone, null, [turn()], { looks: [], n: 0 });
}
/** يرجّع { who } إذا عرفناه، أو { again, steps } إذا نحتاج نظرة ثانية والكاميرا مفتوحة */
export async function finishEnter(req, res, flow, body) {
  const { f, phone, keep: next } = take(req, 'enter', flow), look = await read(body, FRONT + 1), n = ++f.n;
  if (look.ok) { if (f.looks.length && alike(look.front, mean(f.looks)) < RULE.same) f.looks = []; f.looks.push(look.front); } // إذا وقف شخص ثاني، نبدي من عنده
  const face = f.looks.length ? mean(f.looks) : null, x = look.ok ? best(face) : null;
  if (!x || !(f.looks.length > 1 ? enough(x) : clear(x))) {
    if (n < LOOKS) return next([other[f.steps[0]]]);
    missed(phone.id); if (face) missedFace.set(phone.id, { v: face, at: Date.now() });
    if (x && x.s >= RULE.again + more(x)) throw new FaceError('unsure', 'ما تأكدنا منو. ادخل برمزك هالمرة', 401);
    throw new FaceError('unknown', 'ما عرفنا هذا الوجه. ادخل برمزك هالمرة', 401);
  }
  // نتعلم من الدخول الواضح بس، وإذا يشبه المسحات الأساسية نفسها، حتى ما تنحرف البصمة ويا الوقت لوجه ثاني
  save(x, !oldFace(x) && clear(x) && near(face, { ...x, vectors: x.vectors.slice(0, x.base) }) >= RULE.clear ? learned(x, face) : x.vectors);
  fails.delete(phone.id); missedFace.delete(phone.id); getDb().prepare('UPDATE shop_phones SET last_used_at = ? WHERE id = ?').run(nowIso(), phone.id); keep(res, phone.id);
  if (x.who.id) touchLogin(x.who.id);
  return { who: x.who };
}
/** ما عرفنا وجهه، وكتب رمزه الصحيح على نفس الموبايل خلال دقيقة ونص: نتعلم شكله بهذا الضوء، حتى المرة الجاية يدخل */
export function teach(req, user) {
  const phone = phoneOf(req), m = phone && missedFace.get(phone.id); if (!m) return false; missedFace.delete(phone.id);
  if (Date.now() - m.at > TEACH) return false; const x = best(m.v);
  if (!x || oldFace(x) || x.account !== accountOf(user.role, user.id) || x.s < RULE.teach || x.lead < RULE.leadTeach) return false;
  save(x, learned(x, m.v)); return true;
}

// ---------- التسجيل: مسحتين دائريتين، وبعدها تجربة دخول. add = مسحة زيادة تقوّي بصمة موجودة ----------
export function startEnroll(req, user, add = false) {
  if (!canEnroll(user)) throw new FaceError('shared', 'هذا الرمز مشترك وما بيه اسم شخص. اطلب من المالك رمز باسمك', 403);
  const phone = phoneHere(req), account = accountOf(user.role, user.id), had = add ? live().find((x) => x.account === account && x.base) : null;
  return open('new', phone, account, ['circle'], { had: had || null, rounds: [], need: had ? 1 : SCANS });
}
/** يرجّع { again, steps } إذا باقي مسحة أو التجربة، أو { face } إذا انحفظت البصمة */
export async function finishEnroll(req, user, flow, body) {
  const { f, keep: next } = take(req, 'new', flow), account = accountOf(user.role, user.id), db = getDb();
  if (f.account !== account) throw new FaceError('expired', 'طوّلت المحاولة. جرّب مرة ثانية', 409);
  const base = () => [...(f.had?.vectors.slice(0, f.had.base) ?? []), ...f.rounds], testing = f.steps[0] !== 'circle';
  const look = testing ? await read(body, FRONT + 1) : await read(body, FRONT + SIDES[0], FRONT + SIDES[1]);
  if (!look.ok || (base().length && alike(look.front, mean(base())) < RULE.same)) throw new FaceError('moved', 'خلّي وجهك وحده قدام الكاميرا لحد ما نكمل', 422);
  if (!testing) { f.rounds.push(mean(look.all)); return next(f.rounds.length < f.need ? ['circle'] : [turn()]); }
  // تجربة الدخول: نفس قياس الدخول الحقيقي ويا المسحات الجديدة
  const all = base().slice(-BASE), s = near(look.front, { base: all.length, vectors: all });
  if (s < RULE.clear + .02 && f.rounds.length < MORE) { f.need = f.rounds.length + 1; return next(['circle']); } // ضعيفة: مسحة زيادة
  if (s < RULE.again) throw new FaceError('weak', 'ما طلعت البصمة واضحة. جرّب بمكان ضوءه قدام وجهك', 422);
  const twin = best(look.front, live().filter((x) => x.account !== account)); if (twin && twin.s >= RULE.again + .03 && twin.s > s - .1) throw new FaceError('taken', 'هذا الوجه مسجّل بحساب ثاني. كل شخص يسجّل وجهه بحسابه هو', 409);
  const x = { base: all.length, vectors: [...all, ...(f.had?.vectors.slice(f.had.base) ?? [])] }, power = s < RULE.clear + .02 ? 1 : all.length > 2 ? 3 : 2; // مسحتين واضحات = قوية، وثالثة من مكان ثاني = قوية جداً
  db.prepare('INSERT INTO staff_faces (account, data, stamp, created_at, base, power) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(account) DO UPDATE SET data = excluded.data, stamp = excluded.stamp, created_at = excluded.created_at, base = excluded.base, power = excluded.power, last_used_at = NULL')
    .run(account, lock(account, learned(x, look.front)), pinStamp(user.role, user.id), nowIso(), all.length, power);
  return { face: faceOf(user) };
}
