// واجهة البرمجة (API): الزبون، الكاشير، وصاحب المحل.
import express from 'express';
import QRCode from 'qrcode';
import { config, BRAND, appleConfigured } from '../config.js';
import { getSettings, setSetting, DEFAULT_SETTINGS } from '../db.js';
import * as L from '../loyalty.js';
import { vapidKeys, saveSubscription, removeSubscription } from '../push.js';
import { runAutomations } from '../automations.js';
import {
  requireRole, roleForPin, setSession, clearSession, sessionRole, rateLimit, loginBlocked, recordLoginFailure, clearLoginFailures,
} from '../auth.js';

export const api = express.Router();
api.use(express.json({ limit: '20kb' }));

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function brandInfo(settings = getSettings()) {
  return {
    ...BRAND,
    mapsUrl: settings.maps_url || 'https://www.google.com/maps/search/?api=1&query=CHA+i+ENJOY+%D8%A7%D9%84%D9%85%D9%88%D8%B5%D9%84',
    programName: settings.program_name,
    perReward: Number(settings.stamps_per_reward),
    rewardName: settings.reward_name,
    referralEnabled: Boolean(settings.referral_enabled),
  };
}

function cardOr404(req, res) {
  const card = L.getCardByToken(req.params.token);
  if (!card) res.status(404).json({ error: 'not_found', message: 'الكارت مو موجود' });
  return card;
}

// ================= الزبون =================
api.get('/brand', (req, res) => res.json(brandInfo()));

api.post('/join', rateLimit({ windowMs: 3600000, max: 30 }), (req, res) => {
  const { name, birthday, phone, ref } = req.body || {};
  const card = L.createCard({ name, birthday, phone, ref });
  res.status(201).json({ token: card.token, code: card.code });
});

api.get('/card/:token', (req, res) => {
  const card = cardOr404(req, res); if (!card) return;
  const settings = getSettings();
  res.json({
    card: L.publicCard(card, settings),
    brand: brandInfo(settings),
    channels: { apple: appleConfigured(), vapidPublicKey: vapidKeys().publicKey },
    joinUrl: `${config.baseUrl}/`,
  });
});

api.patch('/card/:token', (req, res) => {
  const card = cardOr404(req, res); if (!card) return;
  const { name, birthday, phone } = req.body || {};
  const updated = L.updateProfile(card, { name, birthday, phone });
  res.json({ card: L.publicCard(updated) });
});

api.delete('/card/:token', (req, res) => {
  const card = cardOr404(req, res); if (!card) return;
  L.deleteCard(card);
  res.json({ ok: true });
});

api.get('/card/:token/qr.svg', wrap(async (req, res) => {
  const card = cardOr404(req, res); if (!card) return;
  const svg = await QRCode.toString(card.code, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#4A2A17', light: '#FFFFFF' } });
  res.type('image/svg+xml').set('Cache-Control', 'private, max-age=86400').send(svg);
}));

// ملف التطبيق لكل كارت: حتى لما ينضاف للشاشة الرئيسية يفتح نفس الكارت
api.get('/card/:token/manifest.webmanifest', (req, res) => {
  const card = cardOr404(req, res); if (!card) return;
  const s = getSettings();
  res.type('application/manifest+json').json({
    name: `${s.program_name} – CHA i ENJOY`,
    short_name: s.program_name,
    start_url: `/card.html?t=${encodeURIComponent(card.token)}`,
    scope: '/',
    display: 'standalone',
    background_color: '#FFF8EE',
    theme_color: '#A4471B',
    lang: 'ar',
    dir: 'rtl',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  });
});

api.post('/card/:token/push', (req, res) => {
  const card = cardOr404(req, res); if (!card) return;
  if (!saveSubscription(card.id, req.body?.subscription)) return res.status(400).json({ error: 'bad_subscription' });
  res.status(201).json({ ok: true });
});

api.delete('/card/:token/push', (req, res) => {
  const card = cardOr404(req, res); if (!card) return;
  removeSubscription(card.id, req.body?.endpoint);
  res.json({ ok: true });
});

// QR الانضمام (للبوستر على الكاونتر)
api.get('/qr/join.svg', wrap(async (req, res) => {
  const svg = await QRCode.toString(`${config.baseUrl}/`, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#4A2A17', light: '#FFFFFF' } });
  res.type('image/svg+xml').send(svg);
}));

// ================= الكاشير =================
api.post('/staff/login', (req, res) => {
  if (loginBlocked(req.ip)) return res.status(429).json({ error: 'too_many', message: 'محاولات غلط كثيرة، جرّب بعد ربع ساعة' });
  const role = roleForPin(String(req.body?.pin || '').trim());
  if (!role) { recordLoginFailure(req.ip); return res.status(401).json({ error: 'bad_pin', message: 'الرمز غلط' }); }
  clearLoginFailures(req.ip);
  setSession(res, role);
  res.json({ role });
});

api.post('/staff/logout', (req, res) => { clearSession(res); res.json({ ok: true }); });
api.get('/staff/me', (req, res) => res.json({ role: sessionRole(req) }));

const staffCardOr404 = (req, res) => {
  const card = L.getCardByCode(req.params.code);
  if (!card) res.status(404).json({ error: 'not_found', message: 'ما لكينا كارت بهذا الكود' });
  return card;
};

api.get('/staff/card/:code', requireRole('cashier'), (req, res) => {
  const card = staffCardOr404(req, res); if (!card) return;
  res.json({ card: L.staffCard(card) });
});

api.post('/staff/card/:code/stamp', requireRole('cashier'), wrap(async (req, res) => {
  const card = staffCardOr404(req, res); if (!card) return;
  const r = await L.addStamps(card, { count: req.body?.count ?? 1, staff: req.role, force: Boolean(req.body?.force) });
  res.json({ card: L.staffCard(r.card), earned: r.earned, referral: r.referral });
}));

api.post('/staff/card/:code/redeem', requireRole('cashier'), wrap(async (req, res) => {
  const card = staffCardOr404(req, res); if (!card) return;
  const r = await L.redeem(card, { staff: req.role });
  res.json({ card: L.staffCard(r.card) });
}));

// ================= صاحب المحل =================
const owner = requireRole('owner');

api.get('/admin/stats', owner, (req, res) => res.json({
  stats: L.stats(),
  segments: { all: L.segmentCount('all'), active: L.segmentCount('active'), inactive: L.segmentCount('inactive'), rewards: L.segmentCount('rewards') },
  channels: { apple: appleConfigured(), webPush: true, https: config.baseUrl.startsWith('https://') },
  baseUrl: config.baseUrl,
}));

api.get('/admin/customers', owner, (req, res) => res.json({ customers: L.listCustomers({ q: req.query.q || '', limit: req.query.limit }) }));
api.get('/admin/messages', owner, (req, res) => res.json({ messages: L.listMessages(40) }));

api.post('/admin/broadcast', owner, wrap(async (req, res) => {
  const r = await L.broadcast(req.body?.text, req.body?.segment || 'all');
  res.json(r);
}));

api.post('/admin/card/:code/gift', owner, wrap(async (req, res) => {
  const card = staffCardOr404(req, res); if (!card) return;
  const r = await L.giftReward(card, { staff: 'owner', note: req.body?.note });
  res.json({ card: L.staffCard(r.card) });
}));

const EDITABLE = {
  program_name: 'text', reward_name: 'text', stamps_per_reward: 'int:3:12',
  birthday_enabled: 'bool', birthday_gift: 'bool', birthday_text: 'text',
  winback_enabled: 'bool', winback_days: 'int:3:90', winback_text: 'text',
  nearby_enabled: 'bool', nearby_text: 'text', latitude: 'coord:-90:90', longitude: 'coord:-180:180',
  referral_enabled: 'bool', send_hour: 'int:0:23', maps_url: 'url',
};

function publicSettings() {
  const s = getSettings();
  return Object.fromEntries(Object.keys(EDITABLE).map((k) => [k, s[k]]));
}

api.get('/admin/settings', owner, (req, res) => res.json({ settings: publicSettings(), defaults: Object.fromEntries(Object.keys(EDITABLE).map((k) => [k, DEFAULT_SETTINGS[k]])) }));

api.put('/admin/settings', owner, (req, res) => {
  const body = req.body || {};
  const errors = [];
  for (const [key, rule] of Object.entries(EDITABLE)) {
    if (!(key in body)) continue;
    const v = body[key];
    const [type, a, b] = rule.split(':');
    if (type === 'bool') setSetting(key, Boolean(v));
    else if (type === 'int') {
      const n = Math.trunc(Number(v));
      if (Number.isFinite(n) && n >= Number(a) && n <= Number(b)) setSetting(key, n); else errors.push(key);
    } else if (type === 'coord') {
      if (v === '' || v == null) { setSetting(key, ''); continue; }
      const n = Number(v);
      if (Number.isFinite(n) && n >= Number(a) && n <= Number(b)) setSetting(key, String(n)); else errors.push(key);
    } else if (type === 'url') {
      const t = String(v || '').trim();
      if (!t || /^https:\/\/[^\s]+$/.test(t)) setSetting(key, t); else errors.push(key);
    } else {
      const t = String(v || '').replace(/\s+/g, ' ').trim().slice(0, 160);
      if (t) setSetting(key, t); else errors.push(key);
    }
  }
  if (errors.length) return res.status(400).json({ error: 'invalid', fields: errors, message: 'بعض القيم مو صحيحة', settings: publicSettings() });
  res.json({ settings: publicSettings() });
});

api.post('/admin/automations/run', owner, wrap(async (req, res) => res.json(await runAutomations({ force: true }))));

api.get('/admin/export.csv', owner, (req, res) => {
  const rows = L.listCustomers({ all: true });
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const head = ['الكود', 'الاسم', 'الميلاد', 'الهاتف', 'الأختام', 'مجاني', 'الزيارات', 'آخر زيارة', 'تاريخ الانضمام'];
  const lines = rows.map((c) => [c.code, c.name, c.birthday, c.phone, c.stamps, c.rewards, c.visits, c.lastVisitAt, c.createdAt].map(esc).join(','));
  res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="lulu-card-customers.csv"' });
  res.send('﻿' + [head.map(esc).join(','), ...lines].join('\n'));
});

// أخطاء منطق الكارت ترجع برسالة عربية واضحة
api.use((err, req, res, next) => {
  if (err instanceof L.LoyaltyError) return res.status(err.status).json({ error: err.code, message: err.message, seconds: err.seconds });
  next(err);
});
