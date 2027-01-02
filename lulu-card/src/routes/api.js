// واجهة البرمجة (API): الزبون، الكاشير، وصاحب المحل.
import * as C from '../customers.js';
import { siteOf, homeOf, oldHomeFor, siteId, cardPath, menuFor } from '../home.js';
import { newBackupLink, useBackupLink, sendBackup, backupName } from '../backup.js';
import express from 'express';
import QRCode from 'qrcode';
import { config, BRAND, appleConfigured, googleConfigured } from '../config.js';
import * as WA from '../whatsapp.js';
import { renderCardImage, VARIANTS } from '../cardimage.js';
import { getSettings, setSetting, DEFAULT_SETTINGS, getDb } from '../db.js';
import * as L from '../loyalty.js';
import * as G from '../kitchen.js';
import { shilla } from '../shilla.js';
import { league } from '../league.js';
import * as P from '../photos.js';
import { refreshWallets } from '../notify.js';
import { googleSaved, checkSaved, viewUrl } from '../wallet/google.js';
import { appleSaved } from '../wallet/apns.js';
import { heroPng } from '../wallet/face.js';
import { vapidKeys, saveSubscription, removeSubscription, saveStaffSubscription, removeStaffSubscription, notifyStaff } from '../push.js';
import * as ST from '../staff.js';
import * as FC from '../faces.js';
import { drinkByKey } from '../shared/kitchen.js';
import { WHATS_NEW } from '../release.js';
import { VERSION } from '../version.js';
import * as WS from '../wallet/setup.js';
import { runAutomations, refreshAllWallets } from '../automations.js';
import * as SE from '../occasions.js';
import { SeasonError } from '../shared/occasions.js';
import { DEFAULT_TIERS, STATUSES, nearbyPhrase, nearRadius, renderText, textContext, genderize, MAKER, POINT_RULES, dayLabel } from '../shared/program.js';
import {
  requireRole, loginWithPin, reservedPins, setSession, setFresh, clearSession, sessionUser, rateLimit, loginBlocked, recordLoginFailure, clearLoginFailures, accountOf,
} from '../auth.js';

export const api = express.Router();
const small = express.json({ limit: '20kb' });
const withPhoto = express.json({ limit: '2.5mb' }); // صورة الكارت (JPEG مصغّرة من المتصفح)

// إشعار فوري (ويا صوت) لصاحب المحل، وللكاشير ومسؤول المحل إذا الرسالة مو خاصة. ما نوقف الطلب عليه
function tellOwner(title, body, { audience = 'all', tag = 'staff-msg', url } = {}) {
  const roles = audience === 'owner' ? ['owner'] : ['owner', 'manager', 'cashier'];
  notifyStaff(roles, { title, body, tag, kind: 'feedback', url: url || (audience === 'owner' ? '/admin' : '/staff') }).catch((e) => console.warn('[notify-staff]', e.message));
}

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
    reviewUrl: settings.review_url || null,
    shop: settings.latitude && settings.longitude ? { lat: Number(settings.latitude), lng: Number(settings.longitude), radius: nearRadius(settings) } : null,
    pointsEnabled: Boolean(settings.points_enabled),
    unlockPoints: settings.points_enabled ? ['welcome', 'notify', 'location'].reduce((n, k) => n + (Number(settings.points_values?.[k]) || 0), 0) : 0,
    maker: MAKER,
  };
}

function cardOr404(req, res) {
  const card = L.getCardByToken(req.params.token);
  if (!card) res.status(404).json({ error: 'not_found', message: 'الكارت مو موجود' });
  return card;
}

const sendJpeg = (res, buf) => (buf ? res.type('image/jpeg').set('Cache-Control', 'private, max-age=31536000, immutable').send(buf) : res.sendStatus(404));

// ================= الزبون =================
const brandFor = (req, settings) => { const b = brandInfo(settings); return { ...b, menuUrl: menuFor(req, b.menuUrl) }; };
api.get('/brand', (req, res) => res.json({ ...brandFor(req), oldHome: oldHomeFor(req) }));
// الرابط القديم يسأل الدومين الجديد: إنت نفس السيرفر؟ (public/js/move.js)
api.get('/site', (req, res) => res.set({ 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' }).json({ id: siteId() }));
// رقم الإصدار ووقت نزوله (بأسفل كل صفحة، والصفحة المفتوحة تعرف منه إذا نزلت نسخة جديدة)
api.get('/version', (req, res) => res.set('Cache-Control', 'no-store').json({ ...VERSION, whatsNew: { version: WHATS_NEW.version, since: WHATS_NEW.since, title: WHATS_NEW.title, items: WHATS_NEW.items } }));

// أول مرة يمسح QR: الاسم، رقم الواتساب، الجنس، الشخصية أو الصورة، ويوم الميلاد (اختياري)
api.post('/join', rateLimit({ windowMs: 3600000, max: 30 }), withPhoto, wrap(async (req, res) => {
  const { name, birthday, phone, gender, avatar, ref, consent, photo, location, occupation, instagram, shilla: invite } = req.body || {};
  if (photo) P.normalizeUpload(photo, gender); // نتأكد إن الصورة سليمة قبل ما نسوي الكارت
  let card = L.createCard({ name, birthday, phone, gender, avatar, ref, consent, occupation, instagram });
  getDb().prepare('UPDATE cards SET home = ? WHERE id = ?').run(siteOf(req), card.id); card = L.getCardById(card.id);
  if (photo) card = P.savePhoto(card, photo);
  // وافق على الموقع بالتسجيل والموبايل سمح: نثبتها (ونقاطها) من أول لحظة
  if (location === true) card = (await L.grantPermission(card, 'location')).card;
  // جا من دعوة شلّة: يدخلها مباشرة. إذا الشلّة كملت أو الرمز انتهى، الكارت يبقى ويشوف السبب بصفحة الشلّة
  let joined = false; if (invite) { try { shilla.join(card, invite); joined = true; } catch { /* الكارت انحسب */ } }
  // رسالة الترحيب على واتساب المحل (بالخلفية حتى يفتح الكارت بسرعة)
  L.sendWelcome(card).catch((e) => console.warn('[welcome]', e.message));
  res.status(201).json({ token: card.token, code: card.code, shilla: joined });
}));

api.get('/card/:token', (req, res) => {
  const card = cardOr404(req, res); if (!card) return;
  const settings = getSettings();
  res.json({
    card: L.publicCard(card, settings),
    brand: brandFor(req, settings),
    channels: { apple: appleConfigured(), google: googleConfigured(), googleSaved: googleSaved(card.id), googleView: googleSaved(card.id) ? viewUrl(card) : null, appleSaved: appleSaved(card.id), vapidPublicKey: vapidKeys().publicKey, whatsapp: WA.waReady() },
    nearby: settings.nearby_enabled ? renderText(nearbyPhrase(settings, Date.now(), card.gender), textContext(card, settings)) : '',
    joinUrl: `${homeOf(card)}/`,
  });
});

// رجع من صفحة Google: هل الكارت صار بمحفظته صدگ؟
api.post('/card/:token/google-check', wrap(async (req, res) => {
  const card = cardOr404(req, res); if (!card) return;
  res.json({ saved: googleConfigured() ? await checkSaved(card).catch(() => false) : false });
}));

api.patch('/card/:token', small, wrap(async (req, res) => {
  const card = cardOr404(req, res); if (!card) return;
  const { name, birthday, phone, gender, avatar, occupation, instagram } = req.body || {};
  // الاسم ما يتغير مباشرة: يصير طلب ينتظر موافقة صاحب المحل
  if (name !== undefined) L.requestNameChange(card, name);
  const updated = L.updateProfile(L.getCardById(card.id), { birthday, phone, gender, avatar, occupation, instagram });
  if (avatar !== undefined || gender !== undefined) refreshWallets(updated).catch(() => {});
  res.json({ card: L.publicCard(updated) });
}));

// تصحيح الاسم: الزبون يطلب، والاسم يتغير بعد موافقة صاحب المحل
api.post('/card/:token/name', small, (req, res) => {
  const card = cardOr404(req, res); if (!card) return;
  const updated = L.requestNameChange(card, req.body?.name);
  tellOwner('✏️ طلب تصحيح اسم', `${card.name} يريد يغيّر اسمه إلى: ${String(req.body?.name || '').slice(0, 40)}`, { audience: 'owner', tag: 'name-req' });
  res.status(201).json({ card: L.publicCard(updated) });
});
// رأي أو طلب من الزبون: للكاشير وصاحب المحل (all) أو لصاحب المحل بس (owner)
// ---- مطبخ لولو ----
api.get('/card/:token/kitchen', (req, res) => {
  const card = cardOr404(req, res); if (!card) return;
  res.json(G.kitchenState(card));
});
api.post('/card/:token/kitchen/start', rateLimit({ windowMs: 600000, max: 40 }), small, wrap(async (req, res) => {
  const card = cardOr404(req, res); if (!card) return;
  res.status(201).json(G.startRound(card, req.body?.drink, { duel: req.body?.duel }));
}));
api.post('/card/:token/kitchen/finish', rateLimit({ windowMs: 600000, max: 80 }), small, wrap(async (req, res) => {
  const card = cardOr404(req, res); if (!card) return;
  res.json(G.finishRound(card, { round: req.body?.round, log: req.body?.log, ms: req.body?.ms }));
}));
// ---- شلّة لولو ----
// بطاقة الدعوة قبل الدخول: الاسم والشخصيات بس
api.get('/shilla/:code', rateLimit({ windowMs: 600000, max: 60 }), (req, res) => {
  const s = shilla.preview(req.params.code);
  if (!s) return res.status(404).json({ error: 'bad_code', message: 'رمز الدعوة مو صحيح أو انتهى' });
  res.set('Cache-Control', 'no-store').json(s);
});
api.get('/card/:token/shilla', (req, res) => {
  const card = cardOr404(req, res); if (!card) return;
  res.set('Cache-Control', 'no-store').json(shilla.view(card));
});
api.post('/card/:token/shilla/:act', rateLimit({ windowMs: 600000, max: 200 }), small, wrap(async (req, res) => {
  const card = cardOr404(req, res); if (!card) return;
  res.json(shilla.act(card, req.params.act, req.body));
}));
// دوري لولو: الصفحة، واختيارات الزبون (لقب، إخفاء، إيقاف الإشعارات)، و«شفت النتيجة»
api.get('/card/:token/league', (req, res) => {
  const card = cardOr404(req, res); if (!card) return;
  res.set('Cache-Control', 'no-store').json({ ...league.view(card), menu: BRAND.menuUrl, kitchen: G.weekView(card), shillas: shilla.weekTop(card) });
});
api.post('/card/:token/league/:act', rateLimit({ windowMs: 600000, max: 60 }), small, wrap(async (req, res) => {
  const card = cardOr404(req, res); if (!card) return;
  if (req.params.act === 'seen') return res.json(league.seen(card));
  if (req.params.act === 'prefs') return res.json(league.prefs(card, req.body || {}));
  return res.status(404).json({ error: 'not_found', message: 'ما لگينا هذا الأمر' });
}));
api.put('/card/:token/look', rateLimit({ windowMs: 600000, max: 120 }), small, wrap(async (req, res) => {
  const card = cardOr404(req, res); if (!card) return;
  res.json({ card: L.publicCard(G.setLook(card, req.body)) });
}));
api.post('/card/:token/pets', rateLimit({ windowMs: 600000, max: 60 }), small, wrap(async (req, res) => {
  const card = cardOr404(req, res); if (!card) return;
  res.json({ card: L.publicCard(G.carePets(card)) });
}));

api.post('/card/:token/feedback', rateLimit({ windowMs: 3600000, max: 20 }), small, (req, res) => {
  const card = cardOr404(req, res); if (!card) return;
  const b = req.body || {};
  const updated = L.sendFeedback(card, { kind: b.kind, audience: b.audience, body: b.body });
  tellOwner(b.kind === 'request' ? '📝 طلب جديد من زبون' : '💬 رأي جديد من زبون', `${card.name}: ${String(b.body || '').slice(0, 90)}`, { audience: b.audience, tag: 'feedback' });
  res.status(201).json({ card: L.publicCard(updated) });
});

// رضا الزبون كل فترة: تقييم + شنو عجبه + شنو يقترح. يوصل لصاحب المحل فقط
api.post('/card/:token/survey', rateLimit({ windowMs: 3600000, max: 10 }), small, (req, res) => {
  const card = cardOr404(req, res); if (!card) return;
  const b = req.body || {};
  const r = L.submitSurvey(card, { rating: b.rating, liked: b.liked, suggestion: b.suggestion });
  tellOwner(`⭐ تقييم ${Math.trunc(Number(b.rating))}/5 من زبون`, `${card.name}${b.suggestion ? `: ${String(b.suggestion).slice(0, 80)}` : ''}`, { audience: 'owner', tag: 'survey' });
  res.status(201).json({ card: L.publicCard(r.card) });
});
// الزبون يطفي تهاني الجمعة ورمضان والأعياد، أو يرجعها
api.post('/card/:token/greetings', small, (req, res) => {
  const card = cardOr404(req, res); if (!card) return;
  getDb().prepare('UPDATE cards SET greet_off = ? WHERE id = ?').run(req.body?.on === false ? 1 : 0, card.id);
  res.json({ card: L.publicCard(L.getCardById(card.id)) });
});
api.post('/card/:token/survey/skip', (req, res) => {
  const card = cardOr404(req, res); if (!card) return;
  res.json({ card: L.publicCard(L.skipSurvey(card)) });
});
api.delete('/card/:token/name', (req, res) => {
  const card = cardOr404(req, res); if (!card) return;
  res.json({ card: L.publicCard(L.cancelNameRequest(card)) });
});

api.delete('/card/:token', (req, res) => {
  const card = cardOr404(req, res); if (!card) return;
  P.deletePhotos(card);
  L.deleteCard(card);
  res.json({ ok: true });
});

// الأذونات: الزبون وافق على الإشعارات أو الموقع (نقاط هدية أول مرة)
api.post('/card/:token/perm', small, wrap(async (req, res) => {
  const card = cardOr404(req, res); if (!card) return;
  const r = await L.grantPermission(card, String(req.body?.kind || ''));
  res.json({ card: L.publicCard(r.card), award: r.award ? { key: r.award.key, points: r.award.points, stamps: r.award.stamps } : null, welcome: r.welcome ? r.welcome.points : 0 });
}));

// الزبون طفى الإشعارات أو الموقع من موبايله: الكارت ينام لحد ما يرجعها (صفحة الكارت هي اللي تعرف)
api.post('/card/:token/perm/off', small, (req, res) => {
  const card = cardOr404(req, res); if (!card) return;
  res.json({ card: L.publicCard(L.permissionOff(card, String(req.body?.kind || ''), { endpoint: req.body?.endpoint })) });
});

// رجع من Google وأكد إنه نشر التقييم: النقاط تنضاف فوراً، والمحل يراجع بعدين
api.post('/card/:token/review/done', rateLimit({ windowMs: 3600000, max: 20 }), small, wrap(async (req, res) => {
  const card = cardOr404(req, res); if (!card) return;
  const r = await L.claimReview(card, req.body?.name);
  tellOwner('✍️ تقييم جديد على Google', `${card.name}: اسمه هناك «${r.googleName}». تأكدوا منه من القائمة`, { audience: 'all', tag: 'review-claim' });
  res.status(201).json({ card: L.publicCard(r.card), points: r.award.points, stamps: r.award.stamps });
}));
// داس على "قيّمنا على Google" (نسجل الضغطة بس)
api.post('/card/:token/review', (req, res) => {
  const card = cardOr404(req, res); if (!card) return;
  L.markReviewClick(card);
  res.json({ ok: true, url: getSettings().review_url || null });
});

// صورة بطاقة الزبون (نفس اللي تنرسل بالواتساب): يحفظها أو يشاركها
api.get('/card/:token/share.jpg', rateLimit({ windowMs: 600000, max: 30 }), (req, res) => {
  const card = cardOr404(req, res); if (!card) return;
  const v = Math.abs(Math.trunc(Number(req.query.v) || 0)) % VARIANTS.length;
  res.type('image/jpeg').set('Cache-Control', 'private, no-store').send(renderCardImage(card, { kind: 'broadcast', variant: v, headline: 'كارت الوفاء مالتي' }));
});

// وجه بطاقة المحفظة (نفس اللي ينضاف لـ Google Wallet)، لشاشة «ضيف كارتك للمحفظة»
api.get('/card/:token/wallet.png', rateLimit({ windowMs: 600000, max: 60 }), (req, res) => {
  const card = cardOr404(req, res); if (!card) return;
  res.type('image/png').set('Cache-Control', 'private, max-age=600').send(heroPng(card, getSettings(), Number(req.query.w) === 640 ? 640 : undefined));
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
    start_url: `${cardPath(req)}?t=${encodeURIComponent(card.token)}`,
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

// انتقل للدومين الجديد: رسائله هم تصير عليه، إلا إذا عنده إشعارات شغالة من الرابط القديم (موبايل ثاني أو أيقونة)
api.post('/card/:token/home', (req, res) => {
  const card = cardOr404(req, res); if (!card) return;
  if (!getDb().prepare('SELECT 1 FROM push_subs WHERE card_id = ? LIMIT 1').get(card.id)) getDb().prepare('UPDATE cards SET home = ? WHERE id = ?').run(siteOf(req), card.id);
  res.status(204).end();
});

api.post('/card/:token/push', small, wrap(async (req, res) => {
  const card = cardOr404(req, res); if (!card) return;
  if (!saveSubscription(card.id, req.body?.subscription)) return res.status(400).json({ error: 'bad_subscription' });
  getDb().prepare('UPDATE cards SET home = ? WHERE id = ?').run(siteOf(req), card.id); // إشعاراته من هذا الرابط، فرسائله هم عليه
  const r = await L.grantPermission(card, 'notify');
  res.status(201).json({ ok: true, award: r.award ? { key: r.award.key, points: r.award.points, stamps: r.award.stamps } : null });
}));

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
  const who = loginWithPin(String(req.body?.pin || '').trim());
  if (!who) { recordLoginFailure(req.ip); return res.status(401).json({ error: 'bad_pin', message: 'الرمز غلط' }); }
  clearLoginFailures(req.ip); FC.rested(req);
  setSession(res, who); setFresh(res, who); const taught = FC.teach(req, who); // ما عرفنا وجهه قبل شوية؟ نتعلمه من رمزه
  res.json({ role: who.role, id: who.id, name: who.name, ...(taught && { taught }) });
});

api.post('/staff/logout', (req, res) => { clearSession(res); res.json({ ok: true }); });
api.get('/staff/me', (req, res) => {
  const u = sessionUser(req);
  const settings = getSettings();
  res.json({
    role: u?.role || null, id: u?.id || 0, name: u?.name || null,
    orderRequired: settings.require_order_no !== false,
    team: u ? ST.teamNames() : [],
    vapidPublicKey: u ? vapidKeys().publicKey : null,
    face: FC.status(req, !u), // بصمة الوجه على موبايلات المحل المسموحة
    version: VERSION.version,
  });
});
// تبديل الموظف: يختار اسمه ويكتب رمزه الخاص (حتى كل ختم ينسجل باسم اللي سواه)
api.post('/staff/switch', small, (req, res) => {
  if (!sessionUser(req)) return res.status(401).json({ error: 'auth', message: 'لازم تسجل دخول' });
  if (loginBlocked(req.ip)) return res.status(429).json({ error: 'too_many', message: 'محاولات غلط كثيرة، جرّب بعد ربع ساعة' });
  const m = ST.verifyStaffPinFor(req.body?.id, String(req.body?.pin || '').trim());
  if (!m) { recordLoginFailure(req.ip); return res.status(401).json({ error: 'bad_pin', message: 'الرمز غلط' }); }
  clearLoginFailures(req.ip);
  ST.touchLogin(m.id); FC.rested(req);
  setSession(res, { role: m.role, id: m.id }); setFresh(res, m);
  res.json({ role: m.role, id: m.id, name: m.name });
});
// أجهزة الكاشير والمالك تشترك بإشعارات الرسائل الجديدة (صوت + اهتزاز)
api.post('/staff/push', requireRole('cashier'), small, (req, res) => {
  const ok = saveStaffSubscription({ role: req.role, staffId: req.user.id }, req.body?.subscription || req.body);
  res.status(ok ? 201 : 400).json(ok ? { ok: true } : { error: 'bad_subscription', message: 'الاشتراك مو صالح' });
});
api.delete('/staff/push', requireRole('cashier'), small, (req, res) => { removeStaffSubscription(req.body?.endpoint); res.json({ ok: true }); });
// عدد الرسائل الجديدة (للصوت داخل الصفحة)
api.get('/staff/feedback-count', requireRole('cashier'), (req, res) => res.json({ count: L.feedbackCount(req.role === 'owner' ? 'owner' : 'cashier') }));

// منو سوّى العملية (الموظف) ورقم الطلب من الوصل. الكاشير لازم يكتب رقم الطلب
const actorOf = (req) => ({ id: req.user?.id || 0, orderNo: req.body?.orderNo, strict: true });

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
  res.json({ link: L.cardLinkMessage(card) });
});

api.post('/staff/card/:code/stamp', requireRole('cashier'), small, wrap(async (req, res) => {
  const card = staffCardOr404(req, res); if (!card) return;
  const r = await L.withActor(actorOf(req), () => L.addStamps(card, { count: req.body?.count ?? 1, staff: req.role, force: Boolean(req.body?.force), drink: req.body?.drink || null }));
  res.json({
    card: L.staffCard(r.card), earned: r.earned, referral: r.referral, points: r.points || [], sticker: r.sticker || null,
    rankUp: r.rankUp ? { key: r.rankUp.key, name: r.rankUp.name, emoji: r.rankUp.emoji, index: r.rankUp.index, gift: Boolean(r.rankUp.gift) } : null,
  });
}));

// هدية نقاط: الكاشير لحد 100 نقطة (الهدايا الجاهزة)، وصاحب المحل لحد 1000
api.post('/staff/card/:code/points', requireRole('cashier'), small, wrap(async (req, res) => {
  const card = staffCardOr404(req, res); if (!card) return;
  const n = Math.trunc(Number(req.body?.points));
  if (req.role !== 'owner' && n > 100) return res.status(403).json({ error: 'too_many_points', message: 'الكاشير يگدر يهدي لحد 100 نقطة. أكثر من هيج من لوحة صاحب المحل' });
  const r = await L.giftPoints(card, { points: n, reason: req.body?.reason, staff: req.role });
  res.json({ card: L.staffCard(r.card), stamps: r.stamps, earned: r.earned });
}));

// تقييمات Google اللي أكدها الزبائن وتحتاج نظرة: موجود، لو ما لگيناه (تنسحب النقاط)
api.get('/staff/review-claims', requireRole('cashier'), (req, res) => res.json({ items: L.reviewClaims() }));
api.post('/staff/review-claims/:id', requireRole('cashier'), small, wrap(async (req, res) => {
  const r = await L.decideReviewClaim(req.params.id, req.body?.found === true, req.role);
  res.json({ removed: r.removed, items: L.reviewClaims() });
}));

// الزبون ورّى الكاشير تقييمه على Google: نقاط التقييم (مرة وحدة)
api.post('/staff/card/:code/review', requireRole('cashier'), small, wrap(async (req, res) => {
  const card = staffCardOr404(req, res); if (!card) return;
  const r = await L.reviewPoints(card);
  res.json({ card: L.staffCard(r.card), points: r.award.points, stamps: r.award.stamps, earned: r.award.earned });
}));

// صورة بطاقة الزبون للواتساب اليدوي (الكاشير يحفظها ويرسلها من واتساب المحل)
api.get('/staff/card/:code/wa-image.jpg', requireRole('cashier'), (req, res) => {
  const card = staffCardOr404(req, res); if (!card) return;
  const kind = ['reward', 'rankup', 'birthday', 'winback', 'nudge', 'gift', 'broadcast'].includes(req.query.kind) ? req.query.kind : 'broadcast';
  const v = Number.isFinite(Number(req.query.v)) ? Number(req.query.v) : (card.wa_count || 0);
  res.type('image/jpeg').set({ 'Cache-Control': 'private, no-store', 'Content-Disposition': `inline; filename="card-${card.code}.jpg"` })
    .send(renderCardImage(card, { kind, variant: v }));
});

api.post('/staff/card/:code/birthday-gift', requireRole('cashier'), small, wrap(async (req, res) => {
  const card = staffCardOr404(req, res); if (!card) return;
  const r = await L.withActor(actorOf(req), () => L.useBirthdayGift(card, { staff: req.role }));
  res.json({ card: L.staffCard(r.card), gift: r.gift });
}));

api.post('/staff/card/:code/prize/:id', requireRole('cashier'), small, wrap(async (req, res) => {
  const card = staffCardOr404(req, res); if (!card) return;
  const r = await L.withActor(actorOf(req), () => L.usePrize(card, req.params.id, { staff: req.role }));
  res.json({ card: L.staffCard(r.card), prize: r.prize });
}));

api.post('/staff/card/:code/redeem', requireRole('cashier'), small, wrap(async (req, res) => {
  const card = staffCardOr404(req, res); if (!card) return;
  const r = await L.withActor(actorOf(req), () => L.redeem(card, { staff: req.role }));
  res.json({ card: L.staffCard(r.card), giftCup: r.giftCup });
}));

// كوب الموظف: خصم على كوب واحد باليوم، برقم الوصل والتاريخ تلقائي
api.post('/staff/card/:code/staff-cup', requireRole('cashier'), small, wrap(async (req, res) => {
  const card = staffCardOr404(req, res); if (!card) return;
  const r = L.withActor(actorOf(req), () => L.useStaffCup(card, { staff: req.role }));
  res.json({ card: L.staffCard(r.card), discount: r.discount, receipt: r.receipt, at: r.at });
}));
// ستوري على الانستا: نقاط إضافية (الكاشير أو صاحب المحل بعد ما يشوف الستوري)
api.post('/staff/card/:code/story', requireRole('cashier'), small, wrap(async (req, res) => {
  const card = staffCardOr404(req, res); if (!card) return;
  const r = await L.withActor({ id: req.user.id }, () => L.storyPoints(card, { staff: req.user.name }));
  res.json({ card: L.staffCard(r.card), earned: r.earned });
}));

// ================= صاحب المحل =================
const owner = requireRole('owner');
api.get('/admin/kitchen', owner, (req, res) => res.json(G.kitchenStats()));
api.get('/admin/league', owner, (req, res) => res.json(league.admin()));
api.post('/admin/start-stamp', owner, small, wrap(async (req, res) => { const r = league.sendStart(); res.json({ ...r, league: league.admin() }); }));
api.get('/admin/shillas', owner, (req, res) => res.json(shilla.admin()));
api.delete('/admin/shillas/:id', owner, (req, res) => (shilla.adminDelete(req.params.id) ? res.json(shilla.admin()) : res.status(404).json({ error: 'not_found', message: 'الشلّة مو موجودة' })));
api.post('/admin/shillas/reports/:id/done', owner, (req, res) => { shilla.adminReportDone(req.params.id); res.json(shilla.admin()); });

api.get('/admin/stats', owner, (req, res) => res.json({
  stats: L.stats(),
  segments: L.segmentCounts(),
  segmentNames: L.SEGMENTS,
  channels: { apple: appleConfigured(), google: googleConfigured(), webPush: true, vapidPublicKey: vapidKeys().publicKey, https: config.baseUrl.startsWith('https://'), stylize: P.stylizeAvailable(), whatsapp: WA.waReady() },
  whatsapp: WA.waStats(),
  baseUrl: config.baseUrl,
}));

api.get('/admin/customers', owner, (req, res) => res.json({
  customers: L.listCustomers({ q: req.query.q || '', limit: req.query.limit, segment: req.query.segment || 'all', sort: req.query.sort || 'recent' }),
}));
api.get('/admin/leaderboard', owner, (req, res) => res.json({ leaderboard: L.leaderboard({ period: req.query.period === 'month' ? 'month' : 'all', limit: req.query.limit || 20 }) }));
api.get('/admin/messages', owner, (req, res) => res.json({ messages: L.listMessages(40) }));

const genderOf = (g) => (g === 'f' || g === 'm' ? g : null);
api.post('/admin/broadcast', owner, small, wrap(async (req, res) => {
  const r = await L.broadcast(req.body?.text, req.body?.segment || 'all', 'broadcast', { whatsapp: Boolean(req.body?.whatsapp), gender: genderOf(req.body?.gender) });
  res.json(r);
}));

api.post('/admin/whatsapp', owner, small, (req, res) => {
  res.json({ list: L.whatsappList(req.body?.segment || 'all', req.body?.text || '', genderOf(req.body?.gender)) });
});

// واتساب المجموعات: كل صنف (بنات/شباب) ويا جمل اليوم، وأرقامهم كملف جهات اتصال لقائمة البث
api.get('/admin/wa-groups', owner, (req, res) => res.json({ groups: L.waGroups() }));
api.get('/admin/wa-groups/:segment/:gender/contacts', owner, (req, res) => {
  res.set('Cache-Control', 'private, no-store').json({ phones: L.groupPhones(req.params.segment, req.params.gender), vcf: L.groupVcf(req.params.segment, req.params.gender) });
});
api.post('/admin/wa-groups/:segment/:gender/sent', owner, small, (req, res) => res.json(L.logGroupSend(req.params.segment, req.params.gender, req.body?.text)));

api.post('/admin/draw', owner, small, wrap(async (req, res) => {
  const { segment, winners, gift, title, note } = req.body || {};
  res.json(await L.runDraw({ segment, winners, gift: Boolean(gift), title, note }));
}));
api.get('/admin/draws', owner, (req, res) => res.json({ draws: L.listDraws(10) }));
api.get('/admin/whatsapp/log', owner, (req, res) => res.json({ log: WA.listWaMessages(req.query.limit || 40), stats: WA.waStats() }));

// فحص ربط واتساب المحل: حالة الرقم والقالب عند Meta، وآخر إشعار وصل منها
api.get('/admin/whatsapp/check', owner, wrap(async (req, res) => res.json(await WA.checkConnection())));
// رسالة تجربة لرقم واحد (رقم صاحب المحل)
api.post('/admin/whatsapp/test', owner, small, wrap(async (req, res) => {
  if (!WA.waReady()) return res.status(400).json({ error: 'wa_not_configured', message: 'واتساب المحل مو مربوط بعد: لازم مفاتيح Meta بالسيرفر أول' });
  const r = await WA.sendTest({ phone: req.body?.phone, gender: req.body?.gender });
  if (r.reason === 'bad_phone') return res.status(400).json({ error: 'bad_phone', message: 'اكتب رقم واتساب عراقي صحيح، مثل 0777 599 7700' });
  res.json(r);
}));

// رسالة واتساب لزبون واحد من رقم المحل (ويا صورة بطاقته)
api.post('/admin/card/:code/whatsapp', owner, small, wrap(async (req, res) => {
  const card = staffCardOr404(req, res); if (!card) return;
  const text = cleanLine(req.body?.text, 600);
  if (!text) return res.status(400).json({ error: 'empty', message: 'اكتب الرسالة أول' });
  if (!WA.waReady()) return res.status(400).json({ error: 'wa_not_configured', message: 'واتساب المحل مو مربوط بعد (شوف README). استخدم زر واتساب اليدوي.' });
  const body = renderText(text, textContext(card, getSettings()));
  const r = await WA.sendWhatsApp(card, { kind: 'broadcast', body, force: true });
  res.json(r);
}));

api.get('/admin/name-requests', owner, (req, res) => res.json({ requests: L.nameRequests() }));

// آراء وطلبات الزبائن: الكاشير يشوف اللي للكاشير، وصاحب المحل يشوف الكل ويكدر يرد
api.get('/staff/feedback', requireRole('cashier'), (req, res) => {
  const status = ['new', 'done', 'all'].includes(req.query.status) ? req.query.status : 'new';
  res.set('Cache-Control', 'private, no-store').json({ items: L.feedbackList({ role: req.role, status }), count: L.feedbackCount(req.role), role: req.role });
});
api.post('/staff/feedback/:id', requireRole('cashier'), small, wrap(async (req, res) => {
  const item = await L.closeFeedback(req.params.id, { role: req.role, reply: req.body?.reply });
  res.json({ item, count: L.feedbackCount(req.role) });
}));
api.post('/admin/name-requests/:id', owner, small, wrap(async (req, res) => {
  const r = await L.decideNameRequest(req.params.id, { approve: req.body?.approve === true, staff: 'owner' });
  res.json({ approved: r.approved, card: L.staffCard(r.card), requests: L.nameRequests() });
}));

api.post('/admin/card/:code/points', owner, small, wrap(async (req, res) => {
  const card = staffCardOr404(req, res); if (!card) return;
  const r = await L.giftPoints(card, { points: req.body?.points, reason: req.body?.reason, staff: 'owner' });
  res.json({ card: L.staffCard(r.card), stamps: r.stamps, earned: r.earned });
}));

api.post('/admin/card/:code/gift', owner, small, wrap(async (req, res) => {
  const card = staffCardOr404(req, res); if (!card) return;
  const r = await L.giftReward(card, { staff: 'owner', note: req.body?.note });
  res.json({ card: L.staffCard(r.card), until: r.until, untilLabel: dayLabel(r.until) });
}));

const EDITABLE = {
  program_name: 'text', reward_name: 'text', stamps_per_reward: 'int:3:12',
  birthday_enabled: 'bool', birthday_texts_m: 'lines', birthday_texts_f: 'lines',
  birthday_gift_type: 'enum:none,cup,discount,custom', birthday_discount: 'int:5:100', birthday_gift_text: 'text', birthday_gift_days: 'int:1:30',
  winback_enabled: 'bool', winback_days: 'int:3:90', winback_texts_m: 'lines', winback_texts_f: 'lines',
  wake_enabled: 'bool', wallet_nudge_enabled: 'bool', nudge_enabled: 'bool', nudge_days: 'int:2:30', nudge_texts_m: 'lines', nudge_texts_f: 'lines',
  nearby_enabled: 'bool', nearby_phrases_m: 'lines', nearby_phrases_f: 'lines', nearby_rotate_days: 'int:1:30', nearby_radius_m: 'int:20:500',
  latitude: 'coord:-90:90', longitude: 'coord:-180:180',
  referral_enabled: 'bool', rankup_gift: 'bool', emperor_monthly: 'bool', leaderboard_public: 'bool',
  gift_days_rankup: 'int:1:90', gift_days_monthly: 'int:1:90', gift_days_owner: 'int:1:90', gift_days_draw: 'int:1:90', gift_lastday_enabled: 'bool',
  tiers: 'tiers', ai_daily_limit: 'int:0:1000', send_hour: 'int:0:23', maps_url: 'url',
  points_enabled: 'bool', points_per_stamp: 'int:20:1000', points_values: 'pointsmap', points_presets: 'presets',
  quiet_from: 'int:0:23', quiet_to: 'int:0:23', streak_visits: 'int:2:10', streak_days: 'int:2:30',
  review_url: 'url', wa_enabled: 'bool', wa_auto: 'bool', wa_milestones: 'bool', wa_min_days: 'int:0:30',
  wa_welcome: 'bool', welcome_text: 'longtext',
  require_order_no: 'bool', require_perms: 'bool', legacy_cashier_enabled: 'bool', staff_cup_per_day: 'int:1:5', staff_cup_discount: 'int:5:100',
  survey_enabled: 'bool', survey_every_days: 'int:7:180', friday_enabled: 'bool', friday_texts_m: 'lines', friday_texts_f: 'lines',
  friday_hour: 'int:6:22', friday_dua: 'bool', friday_duas_m: 'lines', friday_duas_f: 'lines', pride_enabled: 'bool', pride_days: 'int:7:90', pride_texts_m: 'lines', pride_texts_f: 'lines',
  announce_updates: 'bool',
  league_enabled: 'bool', league_prizes: 'bool', league_points_2: 'int:0:100', league_points_3: 'int:0:100', league_prize_days: 'int:1:30', league_quiet_double: 'bool', league_push: 'bool', league_month: 'bool',
  prize_with_purchase: 'bool', prize_cap: 'int:0:10000000', cost_cup: 'int:0:100000', cost_addon: 'int:0:100000', price_cup: 'int:0:1000000',
  shilla_enabled: 'bool', shilla_cup_points: 'int:0:50', shilla_meet_points: 'int:0:50', shilla_meet_need: 'int:2:6', game_enabled: 'bool', game_tries: 'int:1:10', game_points: 'starpoints', game_month_cap: 'int:0:500', game_pending_days: 'int:1:30', game_drink: 'drink', game_champion: 'bool', gift_days_champion: 'int:1:90',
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

// ---- حسابات الموظفين (مسؤول المحل + حتى 7 أشخاص، لكل واحد رمز خاص) ----
const staffErr = (res, e) => (e instanceof ST.StaffError ? res.status(e.status || 400).json({ error: e.code, message: e.message }) : null);
const team = () => ST.listStaff().map((m) => ({ ...m, face: FC.hasFace(m.id) }));
api.get('/admin/staff', owner, (req, res) => res.json({ staff: team(), phones: FC.phones(FC.phoneOf(req)?.id), max: ST.MAX_STAFF, legacyCashier: getSettings().legacy_cashier_enabled !== false }));
api.post('/admin/staff', owner, small, (req, res) => {
  try { res.status(201).json({ member: ST.createStaff({ name: req.body?.name, role: req.body?.role }), staff: ST.listStaff() }); } catch (e) { if (!staffErr(res, e)) throw e; }
});
api.patch('/admin/staff/:id', owner, small, (req, res) => {
  try {
    const member = ST.updateStaff(req.params.id, { name: req.body?.name, role: req.body?.role, active: req.body?.active });
    if (!member.active) FC.forget(accountOf(member.role, member.id)); // انوقف الحساب: ما نحتفظ بقياسات وجهه
    res.json({ member, staff: ST.listStaff() });
  } catch (e) { if (!staffErr(res, e)) throw e; }
});
// الرمز ينعرض مرة وحدة بس (بعدها نخزن بصمته)
api.post('/admin/staff/:id/pin', owner, small, (req, res) => {
  try {
    const done = ST.setStaffPin(req.params.id, req.body?.pin ? String(req.body.pin).trim() : null, { reserved: reservedPins() });
    res.json({ pin: done.pin, member: { id: done.id, name: done.name, role: done.role }, staff: ST.listStaff() });
  } catch (e) { if (!staffErr(res, e)) throw e; }
});
api.post('/admin/staff/pins/generate', owner, (req, res) => {
  try { res.json({ pins: ST.generateAllPins({ reserved: reservedPins() }), staff: ST.listStaff() }); } catch (e) { if (!staffErr(res, e)) throw e; }
});

// ---- مراجعة الأختام والأكواب المجاني ----
api.get('/admin/review', owner, (req, res) => res.json({
  list: L.reviewList({ type: req.query.type, staffId: req.query.staff, from: req.query.from, to: req.query.to, q: req.query.q, limit: req.query.limit }),
  team: L.teamSummary(), audit: L.auditList(40), surveys: L.surveyStats(), staffCustomers: L.staffCustomers(),
}));
// مسؤول المحل: يراجع الموظفين (قراءة فقط)
api.get('/staff/team-review', requireRole('manager'), (req, res) => res.json({
  list: L.reviewList({ type: req.query.type, staffId: req.query.staff, from: req.query.from, to: req.query.to, q: req.query.q, limit: 100, core: true }),
  team: L.teamSummary(),
}));

// ---- تعديل حساب زبون (مخالفة، خطأ بالاسم، موظف) ----
const adminCard = (req, res) => {
  const card = L.getCardByCode(req.params.code);
  if (!card) res.status(404).json({ error: 'not_found', message: 'ما لكينا كارت بهذا الكود' });
  return card;
};
// ملف الزبون: كل معلوماته ورابط كارته والسجل (للمالك بس)
const customerView = (card) => ({ card: L.staffCard(card), ...C.customerFile(card) });
api.get('/admin/card/:code', owner, (req, res) => {
  const card = adminCard(req, res); if (!card) return;
  res.set('Cache-Control', 'private, no-store').json(customerView(card));
});
// نسخ الرابط أو إرساله ينكتب بالسجل، والكود QR حتى الزبون يمسحه بموبايله من شاشة المالك
api.post('/admin/card/:code/link', owner, small, (req, res) => { const card = adminCard(req, res); if (!card) return; C.logLink(card, req.body?.how); res.status(204).end(); });
api.get('/admin/card/:code/link.svg', owner, wrap(async (req, res) => {
  const card = adminCard(req, res); if (!card) return;
  res.type('image/svg+xml').set('Cache-Control', 'private, no-store').send(await QRCode.toString(C.cardLink(card), { type: 'svg', margin: 2, errorCorrectionLevel: 'M', color: { dark: '#4A2A17', light: '#FFFFFF' } }));
}));
api.post('/admin/card/:code/fix', owner, small, wrap(async (req, res) => {
  const card = adminCard(req, res); if (!card) return;
  const r = await C.fixCard(card, req.body || {}); refreshWallets(r.card).catch(() => {}); res.json({ taken: r.taken, ...customerView(r.card) });
}));
api.post('/admin/card/:code/pause', owner, small, (req, res) => {
  const card = adminCard(req, res); if (!card) return;
  res.json(customerView(C.pauseCard(card, req.body?.on === true, req.body?.why)));
});
api.get('/admin/card/:code/photo.jpg', owner, (req, res) => {
  const card = adminCard(req, res); if (!card) return;
  const kind = req.query.kind === 'styled' ? 'styled' : 'photo';
  const buf = P.readPhoto(card, kind);
  if (!buf) return res.sendStatus(404);
  res.type('image/jpeg').set('Cache-Control', 'private, no-store').send(buf);
});
api.patch('/admin/card/:code', owner, small, (req, res) => {
  const card = adminCard(req, res); if (!card) return;
  let c = C.editCustomer(card, req.body || {});
  if (req.body?.permsFree !== undefined) c = C.waivePerms(c, req.body.permsFree);
  refreshWallets(c).catch(() => {});
  res.json(customerView(c));
});
api.delete('/admin/card/:code/photo', owner, (req, res) => {
  const card = adminCard(req, res); if (!card) return;
  P.deletePhotos(card);
  L.audit('owner', 'photo_removed', card, card.name);
  res.json({ card: L.staffCard(L.getCardById(card.id)) });
});
api.delete('/admin/card/:code', owner, small, (req, res) => {
  const card = adminCard(req, res); if (!card) return;
  if (String(req.body?.confirm || '').toUpperCase() !== card.code) return res.status(400).json({ error: 'confirm', message: 'اكتب كود الكارت للتأكيد' });
  P.deletePhotos(card);
  L.adminDeleteCard(card, { reason: req.body?.reason });
  res.json({ ok: true });
});
api.post('/admin/card/:code/stamps', owner, small, wrap(async (req, res) => {
  const card = adminCard(req, res); if (!card) return;
  const r = await L.ownerGiftStamps(card, { count: req.body?.count, note: req.body?.note });
  res.json({ card: L.staffCard(r.card), earned: r.earned });
}));
api.post('/admin/card/:code/notify', owner, small, wrap(async (req, res) => {
  const card = adminCard(req, res); if (!card) return;
  const r = await L.notifyOne(card, req.body?.text, { whatsapp: Boolean(req.body?.whatsapp) });
  res.json({ delivered: L.reached(r.result), web: Boolean(r.result.web), apple: Boolean(r.result.apple), google: Boolean(r.result.google), whatsapp: r.result.whatsapp || null });
}));
api.post('/admin/card/:code/story', owner, small, wrap(async (req, res) => {
  const card = adminCard(req, res); if (!card) return;
  const r = await L.storyPoints(card, { staff: 'owner' });
  res.json({ card: L.staffCard(r.card), earned: r.earned, points: r.points });
}));

api.get('/admin/settings', owner, (req, res) => res.json({
  settings: publicSettings(),
  defaults: Object.fromEntries(Object.keys(EDITABLE).map((k) => [k, k === 'tiers' ? DEFAULT_TIERS : DEFAULT_SETTINGS[k]])),
}));

// الإعدادات اللي تنكتب داخل كارت المحفظة نفسه: إذا تغيرت نحدّث الكروت هسه، مو بعد كم يوم
const WALLET_KEYS = ['latitude', 'longitude', 'nearby_enabled', 'nearby_radius_m', 'nearby_phrases_m', 'nearby_phrases_f'];
const settingsBody = express.json({ limit: '200kb' }); // قوائم الجمل طويلة
api.put('/admin/settings', owner, settingsBody, (req, res) => {
  const body = req.body || {};
  const errors = [];
  const walletBefore = JSON.stringify(WALLET_KEYS.map((k) => getSettings()[k]));
  for (const [key, rule] of Object.entries(EDITABLE)) {
    if (!(key in body)) continue;
    const v = body[key];
    const [type, a, b] = rule.split(':');
    if (type === 'bool') setSetting(key, Boolean(v));
    else if (type === 'enum') {
      if (a.split(',').includes(v)) setSetting(key, v); else errors.push(key);
    } else if (type === 'int') {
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
      const list = (Array.isArray(v) ? v : String(v || '').split('\n')).map((l) => cleanLine(l, 220)).filter(Boolean).slice(0, 40);
      if (list.length) setSetting(key, list); else errors.push(key);
    } else if (type === 'starpoints') {
      // نقاط النجمة والنجمتين والثلاث: من 0 لـ 20، وما تنقص كل ما زادت النجوم
      const list = (Array.isArray(v) ? v : []).map((x) => Math.trunc(Number(x)));
      if (list.length === 3 && list.every((n, i) => n >= 0 && n <= 20 && (i === 0 || n >= list[i - 1]))) setSetting(key, list); else errors.push(key);
    } else if (type === 'drink') {
      if (!v || drinkByKey(v)) setSetting(key, v || ''); else errors.push(key);
    } else if (type === 'date') {
      if (!v || (/^\d{4}-\d{2}-\d{2}$/.test(String(v)) && !Number.isNaN(Date.parse(v)))) setSetting(key, v || ''); else errors.push(key);
    } else if (type === 'pointsmap') {
      // قيمة كل طريقة لجمع النقاط (0 = مطفية)
      const keys = POINT_RULES.filter((r) => r.key !== 'gift').map((r) => r.key);
      const out = {}; let ok = v && typeof v === 'object';
      for (const k of keys) {
        const n = Math.trunc(Number(v?.[k] ?? 0));
        if (Number.isFinite(n) && n >= 0 && n <= 1000) out[k] = n; else ok = false;
      }
      if (ok) setSetting(key, out); else errors.push(key);
    } else if (type === 'presets') {
      const list = (Array.isArray(v) ? v : []).map((p) => ({ label: cleanLine(p?.label, 40), points: Math.trunc(Number(p?.points)) }))
        .filter((p) => p.label && p.points >= 1 && p.points <= 1000).slice(0, 6);
      if (Array.isArray(v)) setSetting(key, list); else errors.push(key);
    } else if (type === 'tiers') {
      if (v === null) { setSetting(key, null); continue; }
      const t = validTiers(v);
      if (t) setSetting(key, t); else errors.push(key);
    } else {
      const t = cleanLine(v, type === 'longtext' ? 500 : 200);
      if (t) setSetting(key, t); else errors.push(key);
    }
  }
  if (errors.length) return res.status(400).json({ error: 'invalid', fields: errors, message: 'بعض القيم مو صحيحة', settings: publicSettings() });
  const walletChanged = JSON.stringify(WALLET_KEYS.map((k) => getSettings()[k])) !== walletBefore;
  if (walletChanged) refreshAllWallets().catch((e) => console.warn('[wallet refresh]', e.message));
  res.json({ settings: publicSettings(), walletRefresh: walletChanged });
});

// ================= المواسم: الجمعة، رمضان، المناسبات، الامتحانات =================
// ماكو تهنئة موسم توصل للزبائن إلا بعد ما صاحب المحل يحدد التاريخ ويوافق
const seasonRoute = (fn) => wrap(async (req, res) => {
  try { res.json(await fn(req)); } catch (e) {
    if (e instanceof SeasonError) return res.status(e.code === 'not_found' ? 404 : 400).json({ error: e.code, message: e.message });
    throw e;
  }
});
api.get('/admin/seasons', owner, seasonRoute(() => SE.seasons()));
api.put('/admin/seasons/ramadan', owner, settingsBody, seasonRoute((req) => SE.saveRamadan(req.body || {})));
api.put('/admin/seasons/exam', owner, settingsBody, seasonRoute((req) => SE.saveExam(req.body || {})));
api.put('/admin/seasons/occasion/:key', owner, small, seasonRoute((req) => SE.saveOccasion(req.params.key, req.body || {})));
api.post('/admin/seasons/own', owner, small, seasonRoute((req) => SE.addOccasion(req.body || {})));
api.delete('/admin/seasons/own/:id', owner, seasonRoute((req) => SE.removeOccasion(req.params.id)));
api.post('/admin/seasons/test', owner, small, seasonRoute((req) => SE.testSend(req.body || {})));

// ================= تفعيل المحافظ (Apple Wallet و Google Wallet) =================
// الملفات توصل base64 داخل JSON. المفاتيح الخاصة ما ترجع بأي رد.
const walletBody = express.json({ limit: '200kb' });
const fileOf = (v) => (typeof v === 'string' && v ? Buffer.from(v.replace(/^data:[^,]*,/, ''), 'base64') : null);
const setupRoute = (fn) => wrap(async (req, res) => {
  try {
    res.set('Cache-Control', 'no-store').json(await fn(req));
  } catch (e) {
    if (e instanceof WS.SetupError) return res.status(e.status).json({ error: e.code, message: e.message });
    throw e;
  }
});
api.get('/admin/wallet', owner, setupRoute(() => WS.walletStatus()));
api.post('/admin/wallet/apple/csr', owner, small, setupRoute((req) => ({
  csr: WS.appleCsr({ fresh: req.body?.fresh === true }), filename: 'CHAiENJOY.certSigningRequest', status: WS.walletStatus(),
})));
api.post('/admin/wallet/apple/cert', owner, walletBody, setupRoute((req) => WS.installAppleCert({
  file: fileOf(req.body?.file), password: typeof req.body?.password === 'string' ? req.body.password : '', wwdrFile: fileOf(req.body?.wwdr),
})));
api.delete('/admin/wallet/apple', owner, setupRoute(() => WS.removeApple()));
api.post('/admin/wallet/google', owner, walletBody, setupRoute((req) => WS.installGoogle({ issuerId: req.body?.issuerId, keyJson: req.body?.keyJson })));
api.post('/admin/wallet/google/test', owner, setupRoute(() => WS.retestGoogle()));
api.delete('/admin/wallet/google', owner, setupRoute(() => WS.removeGoogle()));

// معاينة نص رسالة بالصيغتين (للولد وللبنت) قبل الإرسال
api.post('/admin/preview', owner, small, (req, res) => {
  const text = cleanLine(req.body?.text, 500);
  res.json({ m: L.sampleText(text, 'm'), f: L.sampleText(text, 'f') });
});
api.get('/admin/ideas', owner, (req, res) => res.json({ topics: L.messageIdeas() }));

api.post('/admin/automations/run', owner, wrap(async (req, res) => res.json(await runAutomations({ force: true }))));

function customersCsv(segment = 'all') {
  const rows = L.listCustomers({ all: true, segment, sort: 'top' });
  // نمنع تنفيذ المعادلات بالإكسل (= + - @ ببداية الخلية)
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""').replace(/^[=+\-@]/, "'$&")}"`;
  const settings = getSettings();
  const tierName = (c) => { const t = (settings.tiers || DEFAULT_TIERS)[c.tierIndex] || DEFAULT_TIERS[c.tierIndex]; return t ? (c.gender === 'f' ? t.f : t.m) : c.tier; };
  const statusName = (k) => (STATUSES[k] ? STATUSES[k].label : k);
  const head = ['الكود', 'الاسم', 'الجنس', 'واتساب', 'الرتبة', 'الحالة', 'كروت مكتملة', 'مجموع الأكواب', 'الأختام الحالية', 'مجاني', 'النقاط الحالية', 'مجموع النقاط',
    'الزيارات', 'زيارات آخر 30 يوم', 'آخر زيارة', 'الميلاد', 'سنة الميلاد', 'العمر', 'تاريخ الانضمام', 'الإشعارات', 'الموقع', 'ضغط تقييم Google', 'أوقف الواتساب'];
  const yes = (b) => (b ? 'نعم' : '');
  const lines = rows.map((c) => [c.code, c.name, c.gender === 'f' ? 'أنثى' : c.gender === 'm' ? 'ذكر' : '', c.phoneIntl, tierName(c), statusName(c.status), c.cardsDone, c.totalStamps,
    c.stamps, c.rewards, c.points, c.totalPoints, c.visits, c.visits30, c.lastVisitAt, c.birthday, c.birthYear, c.age, c.createdAt, yes(c.push), yes(c.location), yes(c.review), yes(c.waOptOut)].map(esc).join(','));
  return '\uFEFF' + [head.map(esc).join(','), ...lines].join('\n');
}
api.get('/admin/export.csv', owner, (req, res) => {
  res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="cha-i-enjoy-loyalty.csv"' });
  res.send(customersCsv(req.query.segment || 'all'));
});

// نسخة احتياطية كاملة: لازم رمز صاحب المحل مرة ثانية، لأن بيها كل البيانات. الرابط يشتغل مرة وحدة
api.post('/admin/backup', owner, small, (req, res) => {
  if (loginBlocked(req.ip)) return res.status(429).json({ error: 'too_many', message: 'محاولات كثيرة، جرّب بعد شوية' });
  if (loginWithPin(req.body?.pin)?.role !== 'owner') { recordLoginFailure(req.ip); return res.status(403).json({ error: 'bad_pin', message: 'الرمز مو صحيح. اكتب رمز المالك' }); }
  res.json({ url: `/api/admin/backup/${newBackupLink()}` });
});
api.get('/admin/backup/:key', owner, wrap(async (req, res) => {
  if (!useBackupLink(req.params.key)) return res.status(410).type('text/plain; charset=utf-8').send('الرابط خلص وقته. ارجع للوحة واضغط «نسخة احتياطية» مرة ثانية');
  res.set({ 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="${backupName()}"`, 'Cache-Control': 'no-store' });
  try { await sendBackup(res, customersCsv()); res.end(); } catch (e) { console.warn('[backup]', e.message); if (res.headersSent) res.destroy(); else throw e; }
}));

// أخطاء منطق الكارت ترجع برسالة عربية واضحة
api.use((err, req, res, next) => {
  if (err instanceof L.LoyaltyError) return res.status(err.status).json({ error: err.code, message: err.message, seconds: err.seconds });
  if (err?.type === 'entity.too.large') return res.status(413).json({ error: 'too_big', message: 'الصورة كبيرة، نحتاج صورة أصغر 📷' });
  next(err);
});
