// دخول الكاشير وصاحب المحل بالرمز (PIN) + كوكي موقّع.
import crypto from 'node:crypto';
import { config } from './config.js';
import { secretSetting, randomToken } from './db.js';

const COOKIE = 'lc_session';
const ROLES = { cashier: 1, owner: 2 };
const SESSION_DAYS = { cashier: 1, owner: 1 };

const sixDigits = () => String(crypto.randomInt(0, 1000000)).padStart(6, '0');

export function pins() {
  return {
    cashier: config.staffPin || secretSetting('staff_pin', sixDigits),
    owner: config.ownerPin || secretSetting('owner_pin', sixDigits),
  };
}

const secret = () => config.sessionSecret || secretSetting('session_secret', () => randomToken(32));
const sign = (s) => crypto.createHmac('sha256', secret()).update(s).digest('base64url');
// توقيع قصير لروابط عامة (مثل صورة الكارت اللي يسحبها Google Wallet) بدون ما نكشف سر الكارت
export const shortSig = (s) => sign(`img:${s}`).slice(0, 22);

function safeEqual(a, b) {
  const x = Buffer.from(String(a)); const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

export function roleForPin(pin) {
  const p = pins();
  if (safeEqual(pin, p.owner)) return 'owner';
  if (safeEqual(pin, p.cashier)) return 'cashier';
  return null;
}

export function setSession(res, role) {
  const exp = Date.now() + SESSION_DAYS[role] * 86400000;
  const value = `${role}.${exp}`;
  res.cookie(COOKIE, `${value}.${sign(value)}`, {
    httpOnly: true, sameSite: 'lax', secure: config.baseUrl.startsWith('https://'), path: '/', expires: new Date(exp),
  });
}

export function clearSession(res) { res.clearCookie(COOKIE, { path: '/' }); }

function readCookie(req, name) {
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}

export function sessionRole(req) {
  const v = readCookie(req, COOKIE);
  if (!v) return null;
  const [role, exp, sig] = v.split('.');
  if (!ROLES[role] || !sig || !safeEqual(sig, sign(`${role}.${exp}`)) || Number(exp) < Date.now()) return null;
  return role;
}

export function requireRole(min) {
  return (req, res, next) => {
    const role = sessionRole(req);
    if (!role || ROLES[role] < ROLES[min]) return res.status(401).json({ error: 'auth', message: 'لازم تسجل دخول' });
    req.role = role;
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
