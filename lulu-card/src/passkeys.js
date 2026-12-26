// الدخول بالوجه أو البصمة (Passkeys / WebAuthn). الوجه والبصمة يبقون داخل موبايل الشخص وما يوصلون للسيرفر أبداً:
// الموبايل يولّد مفتاح خاص يحفظه عنده، ويعطينا المفتاح العام بس. وكل مفتاح مربوط بحساب شخص واحد (staff_id، و0 = المالك).
// المفتاح ينلغي وحده إذا تغيّر رمز صاحبه، ويوقف إذا انوقف حسابه.
import crypto from 'node:crypto';
import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse } from '@simplewebauthn/server';
import { config } from './config.js';
import { getDb, nowIso } from './db.js';
import { getStaff, touchLogin } from './staff.js';
import { accountOf, pinStamp, hmac } from './auth.js';

export const MAX_DEVICES = 6;
export class PasskeyError extends Error {
  constructor(code, message, status = 400) { super(message); this.code = code; this.status = status; }
}

/** البصمات تشتغل على الدومين الرسمي بس (المفتاح ينربط بعنوان الموقع). null = الصفحة مفتوحة من الرابط القديم */
export function siteFor(req) {
  const u = new URL(config.baseUrl);
  return u.host === String(req.headers.host || '').toLowerCase() ? { id: u.hostname, origin: u.origin } : null;
}
const need = (req) => {
  const s = siteFor(req); if (!s) throw new PasskeyError('address', `الدخول بالوجه أو البصمة يشتغل من ${new URL(config.baseUrl).host} بس`, 409);
  return s;
};

// ---------- تحدّي لمرة وحدة: ينتهي بعد 5 دقايق، ومربوط بهذا المتصفح (كوكي) ----------
const TTL = 5 * 60000; const flows = new Map();
export function openFlow(kind, challenge, account = '') {
  const now = Date.now(); for (const [k, f] of flows) if (f.exp < now || flows.size > 2000) flows.delete(k);
  const id = crypto.randomBytes(18).toString('base64url'); flows.set(id, { kind, challenge, account, exp: now + TTL }); return id;
}
function takeFlow(id, kind, account = '') {
  const f = flows.get(id); flows.delete(id);
  if (!f || f.kind !== kind || f.account !== account || f.exp < Date.now()) throw new PasskeyError('expired', 'خلص وقت المحاولة. جرّب مرة ثانية', 409);
  return f.challenge;
}

// ---------- الأجهزة ----------
const rows = (id) => getDb().prepare('SELECT * FROM staff_passkeys WHERE staff_id = ? ORDER BY created_at DESC').all(id);
const roleOf = (id) => (id ? getStaff(id)?.role : 'owner');
const live = (r) => r.stamp === pinStamp(roleOf(r.staff_id), r.staff_id);
const view = (r) => ({ id: r.id, device: r.device, at: r.created_at, usedAt: r.last_used_at, synced: Boolean(r.synced) });
export const devicesOf = (user) => rows(user.id).filter(live).map(view);
/** الرمز المشترك القديم ما بيه اسم شخص، فما تنربط بيه بصمة */
export const canEnroll = (user) => user.role === 'owner' || user.id > 0;
export const deviceCount = (id) => rows(id).filter(live).length;
export function removeDevice(user, id) { return getDb().prepare('DELETE FROM staff_passkeys WHERE id = ? AND staff_id = ?').run(String(id), user.id).changes > 0; }
export function removeAll(staffId) { return Number(getDb().prepare('DELETE FROM staff_passkeys WHERE staff_id = ?').run(Number(staffId)).changes); }

export function deviceName(ua = '', touch = false) {
  if (/iPhone/.test(ua)) return 'آيفون';
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && touch)) return 'آيباد';
  if (/Android/.test(ua)) return /Mobile/.test(ua) ? 'موبايل أندرويد' : 'تابلت أندرويد';
  if (/Macintosh/.test(ua)) return 'ماك'; if (/Windows/.test(ua)) return 'كمبيوتر ويندوز';
  return 'جهاز';
}

const handleOf = (user) => hmac(`passkey-user:${accountOf(user.role, user.id)}`); // رقم ثابت للحساب بدون أي معلومة شخصية
const parse = (s) => { try { return JSON.parse(s) || undefined; } catch { return undefined; } };

export async function enrollOptions(req, user) {
  const site = need(req);
  if (!canEnroll(user)) throw new PasskeyError('shared', 'هذا الرمز مشترك. اطلب من المالك رمز باسمك، وبعدها تقدر تربط وجهك أو بصمتك', 403);
  const mine = rows(user.id).filter(live);
  if (mine.length >= MAX_DEVICES) throw new PasskeyError('too_many', `وصلت لحد ${MAX_DEVICES} أجهزة. شيل جهاز قديم أول`, 409);
  const options = await generateRegistrationOptions({
    rpName: 'CHA i ENJOY', rpID: site.id, userName: user.name, userDisplayName: `${user.name}، CHA i ENJOY`, userID: new Uint8Array(handleOf(user)), attestationType: 'none',
    excludeCredentials: mine.map((r) => ({ id: r.id, transports: parse(r.transports) })),
    authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'required', userVerification: 'required' }, timeout: TTL,
  });
  return { options, flow: openFlow('enroll', options.challenge, accountOf(user.role, user.id)) };
}

export async function enroll(req, user, flow, body) {
  const site = need(req); const expectedChallenge = takeFlow(flow, 'enroll', accountOf(user.role, user.id)); let v;
  try { v = await verifyRegistrationResponse({ response: body.response, expectedChallenge, expectedOrigin: site.origin, expectedRPID: site.id, requireUserVerification: true }); } catch { v = null; }
  if (!v?.verified) throw new PasskeyError('bad_passkey', 'ما قدرنا نتأكد من الجهاز. جرّب مرة ثانية');
  const { credential: c, credentialBackedUp } = v.registrationInfo;
  const done = getDb().prepare(`INSERT OR IGNORE INTO staff_passkeys (id, staff_id, public_key, counter, transports, device, synced, stamp, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(c.id, user.id, Buffer.from(c.publicKey).toString('base64url'), c.counter, JSON.stringify(c.transports || []), deviceName(req.get('user-agent'), Boolean(body.touch)), credentialBackedUp ? 1 : 0, pinStamp(user.role, user.id), nowIso());
  if (!done.changes) throw new PasskeyError('taken', 'هذا الجهاز مربوط من قبل');
  return { ...view(getDb().prepare('SELECT * FROM staff_passkeys WHERE id = ?').get(c.id)) };
}

export async function loginOptions(req) {
  const options = await generateAuthenticationOptions({ rpID: need(req).id, userVerification: 'required', timeout: TTL });
  return { options, flow: openFlow('login', options.challenge) };
}

/** يرجّع الشخص صاحب المفتاح، أو يرمي خطأ. ما نثق بأي اسم يجي من المتصفح: المفتاح هو اللي يحدد الشخص */
export async function login(req, flow, response) {
  const site = need(req); const expectedChallenge = takeFlow(flow, 'login');
  const row = getDb().prepare('SELECT * FROM staff_passkeys WHERE id = ?').get(String(response?.id || ''));
  if (!row) throw new PasskeyError('unknown', 'هذا الجهاز مو مربوط بعد أو انشال. ادخل برمزك، وفعّله من جديد', 401);
  const m = row.staff_id ? getStaff(row.staff_id) : { id: 0, role: 'owner', name: 'صاحب المحل', active: 1 };
  if (!m?.active) throw new PasskeyError('stopped', 'هذا الحساب موقوف. راجع المالك', 401);
  if (!live(row)) throw new PasskeyError('unknown', 'رمزك تغيّر. ادخل بالرمز الجديد، وفعّل الوجه أو البصمة من جديد', 401);
  const user = { role: m.role, id: m.id, name: m.name }; let v;
  try {
    v = await verifyAuthenticationResponse({
      response, expectedChallenge, expectedOrigin: site.origin, expectedRPID: site.id, requireUserVerification: true,
      credential: { id: row.id, publicKey: new Uint8Array(Buffer.from(row.public_key, 'base64url')), counter: row.counter, transports: parse(row.transports) },
    });
  } catch { v = null; }
  const h = response.response?.userHandle;
  if (!v?.verified || (h && !Buffer.from(h, 'base64url').equals(handleOf(user)))) throw new PasskeyError('bad_passkey', 'ما قدرنا نتأكد منك. جرّب مرة ثانية أو ادخل برمزك', 401);
  getDb().prepare('UPDATE staff_passkeys SET counter = ?, synced = ?, last_used_at = ? WHERE id = ?').run(v.authenticationInfo.newCounter, v.authenticationInfo.credentialBackedUp ? 1 : 0, nowIso(), row.id);
  if (user.id) touchLogin(user.id);
  return user;
}
