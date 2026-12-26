// دخول الكاشير وصاحب المحل بالرمز (PIN) + كوكي موقّع.
import crypto from 'node:crypto';
import { config } from './config.js';
import { secretSetting, randomToken, getSetting } from './db.js';
import { getStaff, verifyStaffPin, verifyStaffPinFor, touchLogin } from './staff.js';

const COOKIE = 'lc_session';
const ROLES = { cashier: 1, manager: 2, owner: 3 };
const SESSION_DAYS = { cashier: 1, manager: 1, owner: 1 };

const sixDigits = () => String(crypto.randomInt(0, 1000000)).padStart(6, '0');

export function pins() {
  return {
    cashier: config.staffPin || secretSetting('staff_pin', sixDigits),
    owner: config.ownerPin || secretSetting('owner_pin', sixDigits),
  };
}

const secret = () => config.sessionSecret || secretSetting('session_secret', () => randomToken(32));
export const hmac = (s) => crypto.createHmac('sha256', secret()).update(s).digest();
const sign = (s) => hmac(s).toString('base64url');
// توقيع قصير لروابط عامة (مثل صورة الكارت اللي يسحبها Google Wallet) بدون ما نكشف سر الكارت
export const shortSig = (s) => sign(`img:${s}`).slice(0, 22);

function safeEqual(a, b) {
  const x = Buffer.from(String(a)); const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

// الدخول بالرمز: صاحب المحل، أو موظف برمزه الخاص، أو (إذا بعده مفعّل) رمز الكاشير المشترك القديم
export function loginWithPin(pin) {
  const p = pins();
  const given = String(pin ?? '').trim();
  if (safeEqual(given, p.owner)) return { role: 'owner', id: 0, name: 'صاحب المحل' };
  const member = verifyStaffPin(given);
  if (member) { touchLogin(member.id); return { role: member.role, id: member.id, name: member.name }; }
  if (getSetting('legacy_cashier_enabled') !== false && safeEqual(given, p.cashier)) return { role: 'cashier', id: 0, name: 'كاشير' };
  return null;
}
// رموز محجوزة (حتى ما يختار موظف رمز يساوي رمز صاحب المحل أو الرمز المشترك)
export const reservedPins = () => { const p = pins(); return [p.owner, p.cashier]; };

// الحساب، وختم رمزه الحالي: إذا تغيّر الرمز يتغير الختم، فتنتهي كل جلساته وبصماته القديمة بنفس اللحظة
export const accountOf = (role, id) => (role === 'owner' ? 'owner' : Number(id) ? `s${Number(id)}` : 'shared');
export function pinStamp(role, id) {
  const p = pins(); return sign(`pin:${accountOf(role, id)}:${role === 'owner' ? p.owner : Number(id) ? getStaff(id)?.pin_hash || '' : p.cashier}`).slice(0, 16);
}
// رمز هذا الشخص بالذات (قبل الخطوات الحساسة)
export function pinMatches(user, pin) {
  return user.role === 'owner' ? safeEqual(pin, pins().owner) : user.id ? Boolean(verifyStaffPinFor(user.id, pin)) : safeEqual(pin, pins().cashier);
}
export const cookieOpts = (ms, sameSite = 'lax') => ({ httpOnly: true, sameSite, secure: config.baseUrl.startsWith('https://'), path: '/', expires: new Date(Date.now() + ms) });
// «كتب رمزه هسه»: 5 دقايق يقدر يربط بيها وجهه أو بصمته بدون ما يعيد الرمز
const FRESH = 'lc_fresh', FRESH_MS = 5 * 60000;
export function setFresh(res, user) { const v = `${accountOf(user.role, user.id)}.${Date.now() + FRESH_MS}`; res.cookie(FRESH, `${v}.${sign(`fresh:${v}`)}`, cookieOpts(FRESH_MS, 'strict')); }
export function isFresh(req, user) {
  const [acc, exp, sig] = (readCookie(req, FRESH) || '').split('.');
  return Boolean(sig) && safeEqual(sig, sign(`fresh:${acc}.${exp}`)) && Number(exp) > Date.now() && acc === accountOf(user.role, user.id);
}

export function setSession(res, who) {
  const user = typeof who === 'string' ? { role: who, id: 0 } : who;
  const ms = SESSION_DAYS[user.role] * 86400000;
  const value = `${user.role}.${Number(user.id) || 0}.${Date.now() + ms}.${pinStamp(user.role, user.id)}`;
  res.cookie(COOKIE, `${value}.${sign(value)}`, cookieOpts(ms));
}

export function clearSession(res) { res.clearCookie(COOKIE, { path: '/' }); res.clearCookie(FRESH, { path: '/' }); }

export function readCookie(req, name) {
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}

// المستخدم الحالي من الكوكي: { role, id, name }. الموظف المعطّل أو المحذوف جلسته تنتهي فوراً
export function sessionUser(req) {
  const v = readCookie(req, COOKIE);
  if (!v) return null;
  const parts = v.split('.'), sig = parts.pop(), [role, id, exp, stamp] = parts;
  if (!ROLES[role] || !sig || parts.length < 3 || !safeEqual(sig, sign(parts.join('.'))) || Number(exp) < Date.now()) return null;
  const sid = Number(id) || 0;
  if (stamp !== undefined && !safeEqual(stamp, pinStamp(role, sid))) return null; // الجلسات اللي قبل هذا التحديث بدون ختم، وتنتهي وحدها خلال يوم
  if (role === 'owner') return { role, id: 0, name: 'صاحب المحل' };
  if (!sid) return { role, id: 0, name: 'كاشير' };
  const m = getStaff(sid);
  if (!m || !m.active || m.role !== role) return null;
  return { role, id: m.id, name: m.name };
}
export const sessionRole = (req) => sessionUser(req)?.role || null;

export function requireRole(min) {
  return (req, res, next) => {
    const user = sessionUser(req);
    if (!user || ROLES[user.role] < ROLES[min]) return res.status(401).json({ error: 'auth', message: 'لازم تسجل دخول' });
    req.role = user.role;
    req.user = user;
    next();
  };
}

// حد بسيط للمحاولات (حماية من التخمين والسبام)
export function rateLimit({ windowMs, max, key = (req) => req.ip }) {
  const hits = new Map();
  return (req, res, next) => {
    const k = key(req); const now = Date.now();
    const h = hits.get(k);
    if (!h || h.reset < now) hits.set(k, { n: 1, reset: now + windowMs });
    else if (++h.n > max) return res.status(429).json({ error: 'too_many', message: 'محاولات كثيرة، جرّب بعد شوية' });
    if (hits.size > 5000) for (const [kk, v] of hits) if (v.reset < now) hits.delete(kk);
    next();
  };
}

// محاولات الرمز الغلط فقط (الدخول الصحيح ما ينحسب)
const failures = new Map();
const FAIL_WINDOW = 15 * 60000;
const FAIL_MAX = 8;
export function loginBlocked(ip) {
  const f = failures.get(ip);
  return Boolean(f && f.reset > Date.now() && f.n >= FAIL_MAX);
}
export function recordLoginFailure(ip) {
  const now = Date.now(); const f = failures.get(ip);
  if (!f || f.reset < now) failures.set(ip, { n: 1, reset: now + FAIL_WINDOW }); else f.n++;
  if (failures.size > 5000) for (const [k, v] of failures) if (v.reset < now) failures.delete(k);
}
export const clearLoginFailures = (ip) => failures.delete(ip);
