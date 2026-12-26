// ربط الوجه أو البصمة بحساب الموظف أو المالك، والدخول بيهم. مركّبة على /api
import express from 'express';
import * as PK from '../passkeys.js';
import { audit } from '../loyalty.js';
import { requireRole, setSession, isFresh, setFresh, pinMatches, readCookie, cookieOpts, rateLimit, loginBlocked, recordLoginFailure, clearLoginFailures } from '../auth.js';
import { getStaff } from '../staff.js';

export const signin = express.Router();
const small = express.json({ limit: '20kb' });
const often = rateLimit({ windowMs: 600000, max: 120 }); // كل أجهزة المحل على نفس الشبكة
const FLOW = { login: 'lc_pk_in', enroll: 'lc_pk_new' };
const run = (fn) => async (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  try { res.json(await fn(req, res)); } catch (e) { if (e instanceof PK.PasskeyError) res.status(e.status).json({ error: e.code, message: e.message }); else next(e); }
};
const start = (res, kind, { options, flow }) => { res.cookie(FLOW[kind], flow, cookieOpts(5 * 60000, 'strict')); return { options }; };
const take = (req, res, kind) => { const f = readCookie(req, FLOW[kind]); res.clearCookie(FLOW[kind], { path: '/' }); return f || ''; };
const staff = requireRole('cashier');

// ---------- الدخول ----------
signin.post('/staff/passkey/start', often, run(async (req, res) => start(res, 'login', await PK.loginOptions(req))));
signin.post('/staff/passkey', often, small, run(async (req, res) => {
  const who = await PK.login(req, take(req, res, 'login'), req.body?.response);
  setSession(res, who); return { role: who.role, id: who.id, name: who.name };
}));

// ---------- أجهزتي: كل شخص يشوف ويغيّر أجهزته هو بس ----------
const mine = (req) => ({ devices: PK.devicesOf(req.user), can: PK.canEnroll(req.user), fresh: isFresh(req, req.user), max: PK.MAX_DEVICES });
signin.get('/staff/passkeys', staff, run((req) => mine(req)));
// قبل ما ينربط جهاز جديد لازم رمز نفس الشخص (حتى محد يربط بصمته بحساب غيره إذا لقى الشاشة مفتوحة)
signin.post('/staff/passkeys/confirm', staff, small, run((req, res) => {
  if (loginBlocked(req.ip)) throw new PK.PasskeyError('too_many', 'محاولات غلط كثيرة، جرّب بعد ربع ساعة', 429);
  if (!pinMatches(req.user, String(req.body?.pin || '').trim())) { recordLoginFailure(req.ip); throw new PK.PasskeyError('bad_pin', 'الرمز غلط', 403); }
  clearLoginFailures(req.ip); setFresh(res, req.user); return { ok: true };
}));
const fresh = (req) => { if (!isFresh(req, req.user)) throw new PK.PasskeyError('need_pin', 'اكتب رمزك أول', 403); };
signin.post('/staff/passkeys/start', staff, often, run(async (req, res) => { fresh(req); return start(res, 'enroll', await PK.enrollOptions(req, req.user)); }));
signin.post('/staff/passkeys', staff, small, run(async (req, res) => {
  fresh(req); const device = await PK.enroll(req, req.user, take(req, res, 'enroll'), req.body || {});
  audit(req.user.name, 'passkey_on', null, device.device); res.status(201); return { device, ...mine(req) };
}));
signin.delete('/staff/passkeys/:id', staff, run((req) => {
  if (PK.removeDevice(req.user, req.params.id)) audit(req.user.name, 'passkey_off', null, '');
  return mine(req);
}));

// ---------- المالك: يشيل كل أجهزة موظف (ضاع موبايله مثلاً) ----------
signin.delete('/admin/staff/:id/passkeys', requireRole('owner'), run((req) => {
  const m = getStaff(req.params.id); if (!m) throw new PK.PasskeyError('not_found', 'الموظف مو موجود', 404);
  const n = PK.removeAll(m.id); if (n) audit(req.user.name, 'passkey_off', null, m.name); return { removed: n };
}));
