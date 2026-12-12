// واجهة البرمجة (API): الزبون، الكاشير، وصاحب المحل.
import express from 'express';
import QRCode from 'qrcode';
import { config, BRAND, appleConfigured, googleConfigured } from '../config.js';
import { getSettings, setSetting, DEFAULT_SETTINGS } from '../db.js';
import * as L from '../loyalty.js';
import * as P from '../photos.js';
import { refreshWallets } from '../notify.js';
import { vapidKeys, saveSubscription, removeSubscription } from '../push.js';
import { runAutomations } from '../automations.js';
import { DEFAULT_TIERS, nearbyPhrase, renderText, textContext, genderize } from '../shared/program.js';
import {
  requireRole, roleForPin, setSession, clearSession, sessionRole, rateLimit, loginBlocked, recordLoginFailure, clearLoginFailures,
} from '../auth.js';

export const api = express.Router();
const small = express.json({ limit: '20kb' });
const withPhoto = express.json({ limit: '2.5mb' }); // صورة الكارت (JPEG مصغّرة من المتصفح)

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function brandInfo(settings = getSettings()) {
  return {
    ...BRAND,
    mapsUrl: settings.maps_url || 'https://maps.app.goo.gl/xkquB5N1zC4NjrH79',
    programName: settings.program_name,
    perReward: Number(settings.stamps_per_reward),
    rewardName: genderize(settings.reward_name, 'm'), // قبل ما نعرف الجنس (صفحة التسجيل)
    rewardTemplate: settings.reward_name,
    referralEnabled: Boolean(settings.referral_enabled),
    characters: L.CHARACTERS,
    stylize: P.stylizeAvailable(),
  };
}

function cardOr404(req, res) {
  const card = L.getCardByToken(req.params.token);
  if (!card) res.status(404).json({ error: 'not_found', message: 'الكارت مو موجود' });
  return card;
}

const sendJpeg = (res, buf) => (buf ? res.type('image/jpeg').set('Cache-Control', 'private, max-age=31536000, immutable').send(buf) : res.sendStatus(404));

// ================= الزبون =================
api.get('/brand', (req, res) => res.json(brandInfo()));

// أول مرة يمسح QR: الاسم، رقم الواتساب، الجنس، الشخصية أو الصورة، ويوم الميلاد (اختياري)
api.post('/join', rateLimit({ windowMs: 3600000, max: 30 }), withPhoto, (req, res) => {
  const { name, birthday, phone, gender, avatar, ref, consent, photo } = req.body || {};
  if (photo) P.normalizeUpload(photo, gender); // نتأكد إن الصورة سليمة قبل ما نسوي الكارت
  let card = L.createCard({ name, birthday, phone, gender, avatar, ref, consent });
  if (photo) card = P.savePhoto(card, photo);
  res.status(201).json({ token: card.token, code: card.code });
});

api.get('/card/:token', (req, res) => {
  const card = cardOr404(req, res); if (!card) return;
  const settings = getSettings();
  res.json({
    card: L.publicCard(card, settings),
    brand: brandInfo(settings),
    channels: { apple: appleConfigured(), google: googleConfigured(), vapidPublicKey: vapidKeys().publicKey },
    nearby: renderText(nearbyPhrase(settings), textContext(card, settings)),
    joinUrl: `${config.baseUrl}/`,
  });
});

api.patch('/card/:token', small, wrap(async (req, res) => {
  const card = cardOr404(req, res); if (!card) return;
  const { name, birthday, phone, gender, avatar } = req.body || {};
  const updated = L.updateProfile(card, { name, birthday, phone, gender, avatar });
  if (avatar !== undefined || name !== undefined || gender !== undefined) refreshWallets(updated).catch(() => {});
  res.json({ card: L.publicCard(updated) });
}));

api.delete('/card/:token', (req, res) => {
  const card = cardOr404(req, res); if (!card) return;
  P.deletePhotos(card);
  L.deleteCard(card);
  res.json({ ok: true });
});

// الصورة الشخصية: رفع، حذف، تحويل للطابع الصيني، وعرض
api.post('/card/:token/photo', rateLimit({ windowMs: 3600000, max: 20 }), withPhoto, wrap(async (req, res) => {
  const card = cardOr404(req, res); if (!card) return;
  const updated = P.savePhoto(card, req.body?.photo);
  refreshWallets(updated).catch(() => {});
  res.json({ card: L.publicCard(updated) });
}));

api.delete('/card/:token/photo', wrap(async (req, res) => {
  const card = cardOr404(req, res); if (!card) return;
  const updated = P.deletePhotos(card);
  refreshWallets(updated).catch(() => {});
  res.json({ card: L.publicCard(updated) });
}));

api.post('/card/:token/photo/stylize', rateLimit({ windowMs: 3600000, max: 6 }), wrap(async (req, res) => {
  const card = cardOr404(req, res); if (!card) return;
  const updated = await P.stylizePhoto(card);
  refreshWallets(updated).catch(() => {});
  res.json({ card: L.publicCard(updated) });
}));

api.get('/card/:token/photo/:kind.jpg', (req, res) => {
  const card = cardOr404(req, res); if (!card) return;
  sendJpeg(res, P.readPhoto(card, req.params.kind === 'styled' ? 'styled' : 'photo'));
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
    background_color: '#6E1710',
    theme_color: '#6E1710',
    lang: 'ar',
    dir: 'rtl',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  });
});

api.post('/card/:token/push', small, (req, res) => {
  const card = cardOr404(req, res); if (!card) return;
  if (!saveSubscription(card.id, req.body?.subscription)) return res.status(400).json({ error: 'bad_subscription' });
  res.status(201).json({ ok: true });
});

api.delete('/card/:token/push', small, (req, res) => {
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
api.post('/staff/login', small, (req, res) => {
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

// زبون نسى موبايله أو مسح الكارت: الكاشير يدوره برقم الواتساب
api.get('/staff/lookup', requireRole('cashier'), (req, res) => {
  const card = L.getCardByPhone(req.query.phone);
  if (!card) return res.status(404).json({ error: 'not_found', message: 'ما لكينا كارت بهذا الرقم' });
  res.json({ card: L.staffCard(card) });
});

api.get('/staff/card/:code/photo.jpg', requireRole('cashier'), (req, res) => {
  const card = staffCardOr404(req, res); if (!card) return;
  const av = L.avatarOf(card);
  sendJpeg(res, av.kind === 'char' ? null : P.readPhoto(card, av.kind));
});

// رابط واتساب جاهز بيه رابط كارت الزبون (الكاشير يرسله)
api.get('/staff/card/:code/whatsapp', requireRole('cashier'), (req, res) => {
  const card = staffCardOr404(req, res); if (!card) return;
  if (!card.phone) return res.status(400).json({ error: 'no_phone', message: 'هذا الكارت ما بيه رقم واتساب' });
  res.json({ link: L.cardLinkMessage(card, config.baseUrl) });
});

api.post('/staff/card/:code/stamp', requireRole('cashier'), small, wrap(async (req, res) => {
  const card = staffCardOr404(req, res); if (!card) return;
  const r = await L.addStamps(card, { count: req.body?.count ?? 1, staff: req.role, force: Boolean(req.body?.force) });
  res.json({ card: L.staffCard(r.card), earned: r.earned, rankUp: r.rankUp ? { key: r.rankUp.key, name: r.rankUp.name, emoji: r.rankUp.emoji, gift: Boolean(r.rankUp.gift) } : null, referral: r.referral });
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
  segments: L.segmentCounts(),
  segmentNames: L.SEGMENTS,
  channels: { apple: appleConfigured(), google: googleConfigured(), webPush: true, https: config.baseUrl.startsWith('https://'), stylize: P.stylizeAvailable() },
  baseUrl: config.baseUrl,
}));

api.get('/admin/customers', owner, (req, res) => res.json({
  customers: L.listCustomers({ q: req.query.q || '', limit: req.query.limit, segment: req.query.segment || 'all', sort: req.query.sort || 'recent' }),
}));
api.get('/admin/leaderboard', owner, (req, res) => res.json({ leaderboard: L.leaderboard({ period: req.query.period === 'month' ? 'month' : 'all', limit: req.query.limit || 20 }) }));
api.get('/admin/messages', owner, (req, res) => res.json({ messages: L.listMessages(40) }));

api.post('/admin/broadcast', owner, small, wrap(async (req, res) => {
  const r = await L.broadcast(req.body?.text, req.body?.segment || 'all');
  res.json(r);
}));

api.post('/admin/whatsapp', owner, small, (req, res) => {
  res.json({ list: L.whatsappList(req.body?.segment || 'all', req.body?.text || '') });
});

api.post('/admin/draw', owner, small, wrap(async (req, res) => {
  const { segment, winners, gift, title, note } = req.body || {};
  res.json(await L.runDraw({ segment, winners, gift: Boolean(gift), title, note }));
}));
api.get('/admin/draws', owner, (req, res) => res.json({ draws: L.listDraws(10) }));

api.post('/admin/card/:code/gift', owner, small, wrap(async (req, res) => {
  const card = staffCardOr404(req, res); if (!card) return;
  const r = await L.giftReward(card, { staff: 'owner', note: req.body?.note });
  res.json({ card: L.staffCard(r.card) });
}));

const EDITABLE = {
  program_name: 'text', reward_name: 'text', stamps_per_reward: 'int:3:12',
  birthday_enabled: 'bool', birthday_gift: 'bool', birthday_text: 'text',
  winback_enabled: 'bool', winback_days: 'int:3:90', winback_text: 'text',
  nudge_enabled: 'bool', nudge_days: 'int:2:30', nudge_text: 'text',
  nearby_enabled: 'bool', nearby_phrases: 'lines', nearby_rotate_days: 'int:1:30',
  latitude: 'coord:-90:90', longitude: 'coord:-180:180',
  referral_enabled: 'bool', rankup_gift: 'bool', emperor_monthly: 'bool', leaderboard_public: 'bool',
  tiers: 'tiers', ai_daily_limit: 'int:0:1000', send_hour: 'int:0:23', maps_url: 'url',
};

function publicSettings() {
  const s = getSettings();
  return Object.fromEntries(Object.keys(EDITABLE).map((k) => [k, k === 'tiers' ? (s.tiers || DEFAULT_TIERS) : s[k]]));
}

const cleanLine = (v, max = 200) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

function validTiers(v) {
  if (!Array.isArray(v) || v.length !== DEFAULT_TIERS.length) return null;
  const out = v.map((t, i) => ({
    m: cleanLine(t?.m, 30) || DEFAULT_TIERS[i].m,
    f: cleanLine(t?.f, 30) || DEFAULT_TIERS[i].f,
    min: i === 0 ? 0 : Math.trunc(Number(t?.min)),
    perks: (Array.isArray(t?.perks) ? t.perks : []).map((p) => cleanLine(p, 80)).filter(Boolean).slice(0, 4),
  }));
  for (let i = 1; i < out.length; i++) if (!(out[i].min > out[i - 1].min && out[i].min <= 500)) return null;
  return out;
}

api.get('/admin/settings', owner, (req, res) => res.json({
  settings: publicSettings(),
  defaults: Object.fromEntries(Object.keys(EDITABLE).map((k) => [k, k === 'tiers' ? DEFAULT_TIERS : DEFAULT_SETTINGS[k]])),
}));

api.put('/admin/settings', owner, small, (req, res) => {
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
    } else if (type === 'lines') {
      const list = (Array.isArray(v) ? v : String(v || '').split('\n')).map((l) => cleanLine(l, 160)).filter(Boolean).slice(0, 12);
      if (list.length) setSetting(key, list); else errors.push(key);
    } else if (type === 'tiers') {
      if (v === null) { setSetting(key, null); continue; }
      const t = validTiers(v);
      if (t) setSetting(key, t); else errors.push(key);
    } else {
      const t = cleanLine(v, 200);
      if (t) setSetting(key, t); else errors.push(key);
    }
  }
  if (errors.length) return res.status(400).json({ error: 'invalid', fields: errors, message: 'بعض القيم مو صحيحة', settings: publicSettings() });
  res.json({ settings: publicSettings() });
});

// معاينة نص رسالة بالصيغتين (للولد وللبنت) قبل الإرسال
api.post('/admin/preview', owner, small, (req, res) => {
  const s = getSettings();
  const text = cleanLine(req.body?.text, 300);
  const sample = (gender, name) => renderText(text, textContext({ name, gender, stamps: Number(s.stamps_per_reward) - 3, cards_done: 1 }, s));
  res.json({ m: sample('m', 'علي'), f: sample('f', 'سارة') });
});

api.post('/admin/automations/run', owner, wrap(async (req, res) => res.json(await runAutomations({ force: true }))));

api.get('/admin/export.csv', owner, (req, res) => {
  const rows = L.listCustomers({ all: true, segment: req.query.segment || 'all', sort: 'top' });
  // نمنع تنفيذ المعادلات بالإكسل (= + - @ ببداية الخلية)
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""').replace(/^[=+\-@]/, "'$&")}"`;
  const head = ['الكود', 'الاسم', 'الجنس', 'واتساب', 'الرتبة', 'الحالة', 'كروت مكتملة', 'مجموع الأكواب', 'الأختام الحالية', 'مجاني', 'الزيارات', 'زيارات آخر 30 يوم', 'آخر زيارة', 'الميلاد', 'تاريخ الانضمام'];
  const lines = rows.map((c) => [c.code, c.name, c.gender === 'f' ? 'أنثى' : c.gender === 'm' ? 'ذكر' : '', c.phoneIntl, c.tier, c.status, c.cardsDone, c.totalStamps,
    c.stamps, c.rewards, c.visits, c.visits30, c.lastVisitAt, c.birthday, c.createdAt].map(esc).join(','));
  res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="cha-i-enjoy-loyalty.csv"' });
  res.send('﻿' + [head.map(esc).join(','), ...lines].join('\n'));
});

// أخطاء منطق الكارت ترجع برسالة عربية واضحة
api.use((err, req, res, next) => {
  if (err instanceof L.LoyaltyError) return res.status(err.status).json({ error: err.code, message: err.message, seconds: err.seconds });
  if (err?.type === 'entity.too.large') return res.status(413).json({ error: 'too_big', message: 'الصورة كبيرة، نحتاج صورة أصغر 📷' });
  next(err);
});
