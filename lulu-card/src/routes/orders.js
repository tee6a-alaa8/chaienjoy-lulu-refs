// واجهة الطلبات: الزبون يرسل ويتابع، والكاشير يوافق ويحدد التوصيل. مركّبة على /api
import express from 'express';
import QRCode from 'qrcode';
import * as Q from '../orders.js';
import { config } from '../config.js';
import { requireRole, rateLimit } from '../auth.js';
import { saveOrderSubscription, vapidKeys } from '../push.js';
import { alarmLinks, alarmReset, alarmTest } from '../alarm.js';

export const orders = express.Router();
const small = express.json({ limit: '24kb' });
const run = (fn) => (req, res) => {
  try { const r = fn(req, res); if (!res.headersSent) res.set('Cache-Control', 'no-store').json(r); } catch (e) {
    if (e instanceof Q.OrderError) return res.status(e.status).json({ error: e.code, message: e.message, ...e.extra });
    throw e;
  }
};

// ---------- الزبون ----------
orders.get('/orders/config', run(() => ({ open: Q.settings().open, off: Q.offKeys(), vapid: Q.ordersReady ? vapidKeys().publicKey : null })));
// كل طاولات المحل تطلع من نفس الواي فاي، فالحد لكل جهاز شبكة وسيع شوية
orders.post('/orders', rateLimit({ windowMs: 600000, max: 40 }), small, run((req, res) => { const r = Q.createOrder(req.body); res.status(r.again ? 200 : 201); return { order: Q.customerOrder(r.order.token) }; }));
orders.get('/orders/:token', run((req) => ({ order: Q.customerOrder(req.params.token) })));
orders.post('/orders/:token/cancel', small, run((req) => ({ order: Q.customerCancel(req.params.token) })));
orders.post('/orders/:token/answer', rateLimit({ windowMs: 600000, max: 60 }), small, run((req) => ({ order: Q.customerAnswer(req.params.token, req.body) })));
orders.post('/orders/:token/push', rateLimit({ windowMs: 600000, max: 40 }), small, run((req, res) => {
  const id = Q.orderIdByToken(req.params.token); if (!id) throw new Q.OrderError('not_found', 'الطلب مو موجود', 404);
  if (!saveOrderSubscription(id, req.body?.subscription)) throw new Q.OrderError('bad_subscription', 'الاشتراك مو صالح');
  res.status(201); return { ok: true };
}));

// ---------- الكاشير وصاحب المحل ----------
const staff = requireRole('cashier');
orders.get('/staff/orders', staff, run((req) => Q.board(req.user)));
orders.get('/staff/orders/count', staff, run(() => ({ count: Q.ordersReady ? Q.newCount() : 0, ready: Q.ordersReady, list: Q.ordersReady ? Q.newOnes() : [] })));
orders.get('/staff/orders/summary', requireRole('manager'), run(() => Q.summary()));
orders.put('/staff/orders/settings', requireRole('manager'), small, run((req) => {
  if ('giftBy' in (req.body || {}) && req.role !== 'owner') throw new Q.OrderError('owner_only', 'هذا الإعداد لصاحب المحل بس', 403);
  if ('transfer' in (req.body || {}) && req.role !== 'owner') throw new Q.OrderError('owner_only', 'حساب التحويل يكتبه صاحب المحل بس', 403);
  return { settings: Q.setOrderSettings(req.body, req.user) };
}));
// الأصناف: غير متوفر مؤقتاً، وترجع من نفس المكان. الكاشير والمالك
orders.put('/staff/orders/stock', staff, small, run((req) => ({ stock: Q.setStock(req.body, req.user) })));
// منبّه الموبايل الصامت (قبل /:id حتى ما ينحسب رقم طلب)
orders.get('/staff/orders/alarm', staff, run(() => alarmLinks()));
orders.post('/staff/orders/alarm/test', staff, rateLimit({ windowMs: 600000, max: 20 }), run(() => alarmTest()));
orders.post('/staff/orders/alarm/reset', requireRole('owner'), run(() => alarmReset()));
orders.post('/staff/orders/hush', staff, small, run((req) => Q.hush(req.body?.id)));
orders.post('/staff/orders/:id', staff, small, run((req) => ({ order: Q.staffAct(req.params.id, String(req.body?.action || ''), req.body?.data, req.user) })));

// QR كل طاولة: دائماً على عنوان هذا السيرفر، فيبقى صحيح إذا تغيّر الرابط
orders.get('/qr/table/:n.svg', (req, res, next) => {
  const n = Number(req.params.n); if (!Q.TABLES.includes(n)) return res.sendStatus(404);
  QRCode.toString(`${config.baseUrl}/menu/#table-${n}`, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#1b100a', light: '#0000' } }).then((s) => res.type('image/svg+xml').send(s)).catch(next);
});
