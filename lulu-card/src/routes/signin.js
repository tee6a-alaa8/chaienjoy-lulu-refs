// بصمة الوجه لحسابات الكادر: الدخول، والتسجيل، وموبايلات المحل المسموحة. مركّبة على /api
import express from 'express';
import * as FC from '../faces.js';
import { MAX_SHOT } from '../face-engine.js';
import { audit } from '../loyalty.js';
import { requireRole, setSession, isFresh, setFresh, pinMatches, loginWithPin, accountOf, readCookie, cookieOpts, rateLimit, loginBlocked, recordLoginFailure, clearLoginFailures } from '../auth.js';
import { getStaff } from '../staff.js';

export const signin = express.Router();
const small = express.json({ limit: '4kb' });
const shots = express.raw({ type: 'application/octet-stream', limit: MAX_SHOT * 12 });
const often = rateLimit({ windowMs: 600000, max: 120 }); // كل أجهزة المحل على نفس الشبكة
const FLOW = { enter: 'lc_face_in', enroll: 'lc_face_new' };
const run = (fn) => async (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  try { res.json(await fn(req, res)); } catch (e) { if (e instanceof FC.FaceError) res.status(e.status).json({ error: e.code, message: e.message }); else next(e); }
};
const begin = (res, kind, { flow, steps }) => { res.cookie(FLOW[kind], flow, cookieOpts(120000, 'strict')); return { steps }; };
const take = (req, res, kind) => { const f = readCookie(req, FLOW[kind]); res.clearCookie(FLOW[kind], { path: '/' }); return f || ''; };
/** باقي خطوة: نفس الطلب يكمل، والكاميرا تبقى مفتوحة */
const more = (res, kind, flow, r) => { begin(res, kind, { flow, steps: r.steps }); return r; };
const staff = requireRole('cashier'), boss = requireRole('manager'), owner = requireRole('owner');
function checkPin(req, pin, right) {
  if (loginBlocked(req.ip)) throw new FC.FaceError('too_many', 'محاولات غلط كثيرة، جرّب بعد ربع ساعة', 429);
  const who = right(String(pin ?? '').trim()); if (!who) { recordLoginFailure(req.ip); throw new FC.FaceError('bad_pin', 'الرمز غلط', 403); }
  clearLoginFailures(req.ip); return who;
}

// ---------- الدخول ببصمة الوجه ----------
signin.post('/staff/face/start', often, run((req, res) => begin(res, 'enter', FC.startEnter(req))));
signin.post('/staff/face', often, shots, run(async (req, res) => {
  const flow = take(req, res, 'enter'), r = await FC.finishEnter(req, res, flow, req.body); if (r.again) return more(res, 'enter', flow, r);
  const who = r.who; setSession(res, who); return { role: who.role, id: who.id, name: who.name };
}));

// ---------- حسابي ----------
const mine = (req, phone = FC.phoneOf(req)) => ({
  can: FC.canEnroll(req.user), fresh: isFresh(req, req.user), face: FC.faceOf(req.user), here: Boolean(phone),
  phones: req.user.role === 'cashier' ? null : FC.phones(phone?.id),
});
signin.get('/staff/face/mine', staff, run((req) => mine(req)));
// قبل التسجيل لازم رمز نفس الشخص، حتى محد يسجّل وجهه بحساب غيره إذا لقى الشاشة مفتوحة
signin.post('/staff/face/confirm', staff, small, run((req, res) => { checkPin(req, req.body?.pin, (p) => pinMatches(req.user, p)); setFresh(res, req.user); return { ok: true }; }));
signin.post('/staff/face/new/start', staff, often, small, run((req, res) => {
  if (!isFresh(req, req.user)) throw new FC.FaceError('need_pin', 'اكتب رمزك أول', 403);
  return begin(res, 'enroll', FC.startEnroll(req, req.user, req.body?.add === true));
}));
signin.post('/staff/face/new', staff, often, shots, run(async (req, res) => {
  if (!isFresh(req, req.user)) throw new FC.FaceError('need_pin', 'اكتب رمزك أول', 403);
  const flow = take(req, res, 'enroll'), r = await FC.finishEnroll(req, req.user, flow, req.body); if (r.again) { setFresh(res, req.user); return more(res, 'enroll', flow, r); }
  audit(req.user.name, 'face_on', null, ''); res.status(201); return mine(req);
}));
signin.delete('/staff/face/mine', staff, run((req) => { if (FC.forget(accountOf(req.user.role, req.user.id))) audit(req.user.name, 'face_off', null, ''); return mine(req); }));

// ---------- موبايلات المحل: يسمح لها المالك أو المسؤول برمزه، مرة وحدة لكل موبايل ----------
signin.post('/staff/face/phone', staff, small, run((req, res) => {
  const me = req.user, by = me.role !== 'cashier' && isFresh(req, me) ? me
    : checkPin(req, req.body?.pin, (p) => { const who = loginWithPin(p); return who && who.role !== 'cashier' ? who : null; });
  const phone = FC.allowPhone(req, res, by.name); audit(by.name, 'phone_on', null, phone.name); return mine(req, phone);
}));
signin.delete('/staff/face/phones/:id', boss, run((req) => { if (FC.dropPhone(req.params.id)) audit(req.user.name, 'phone_off', null, ''); return mine(req); }));

// ---------- المالك: يحذف بصمة موظف ----------
signin.delete('/admin/staff/:id/face', owner, run((req) => {
  const m = getStaff(req.params.id); if (!m) throw new FC.FaceError('not_found', 'الموظف مو موجود', 404);
  const removed = FC.forget(accountOf(m.role, m.id)); if (removed) audit(req.user.name, 'face_off', null, m.name); return { removed };
}));
