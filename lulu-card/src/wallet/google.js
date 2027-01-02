// Google Wallet (أندرويد): كارت ولاء (loyaltyObject) يتحدث كل ما يتغير الكارت، ورسائل تطلع كإشعار.
// يحتاج: حساب Issuer من Google Pay & Wallet Console + Service Account بمفتاح JSON (نستخدم private_key بس).
// ملاحظة: توفر Google Wallet بالعراق مو مضمون؛ كارت الويب يبقى البديل لكل الأندرويد.
import crypto from 'node:crypto';
import { config, BRAND, googleConfigured } from '../config.js';
import { getDb, getSettings, nowIso, activeGiftCupRows } from '../db.js';
import { shortSig } from '../auth.js';
import { tierInfo, progressLine, tierLine, rewardName, pointsInfo, MAKER, giftCupView } from '../shared/program.js';
import { localParts } from '../time.js';
import { FACE_VERSION } from './face.js';
import { cardUrl, siteUrls } from '../home.js';
import { LACQUER } from '../shared/art.js';

const API = 'https://walletobjects.googleapis.com/walletobjects/v1';
const SCOPE = 'https://www.googleapis.com/auth/wallet_object.issuer';
let onSaved = () => {}; export const whenSaved = (fn) => { onSaved = fn; }; // شنو نسوي لما Google تأكد إن الكارت انحفظ (النقاط تنضاف من server.js)
let transport = null; // للاختبارات: async ({ method, url, body }) => { status, json }
let cachedToken = null;

export function setGoogleTransportForTests(fn) { transport = fn; cachedToken = null; }
export function resetGoogleToken() { cachedToken = null; }

const b64url = (v) => Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url');

export function signJwt(payload) {
  const head = b64url({ alg: 'RS256', typ: 'JWT' });
  const body = b64url(payload);
  const sig = crypto.createSign('RSA-SHA256').update(`${head}.${body}`).sign(config.google.privateKey).toString('base64url');
  return `${head}.${body}.${sig}`;
}

export const classId = () => `${config.google.issuerId}.${config.google.classSuffix}`;
export const objectId = (card) => `${config.google.issuerId}.card_${card.id.replace(/-/g, '_')}`;
export const heroUrl = (card) => `${config.baseUrl}/wallet/img/${card.id}/${shortSig(card.id)}/hero.png?v=${card.updated_ms}&f=${FACE_VERSION}`;

// كل الحقول هنا لازم تكون بتعريف Google الرسمي (REST v1: LoyaltyClass و LoyaltyObject)، وإلا يرفض الطلب كله. test/wallet.test.js يفحصها.
const image = (file, label) => ({ sourceUri: { uri: `${config.baseUrl}/icons/${file}?f=${FACE_VERSION}` }, contentDescription: { defaultValue: { language: 'ar', value: label } } });
export function loyaltyClass(settings = getSettings()) {
  return {
    id: classId(),
    issuerName: BRAND.name,
    programName: settings.program_name,
    programLogo: image('wallet-logo.png', BRAND.name), // دائرة: بالقائمة والإشعارات
    wideProgramLogo: image('wallet-wide.png', BRAND.name), // الشعار الكامل فوك البطاقة
    hexBackgroundColor: LACQUER.deep,
    reviewStatus: 'UNDER_REVIEW',
    multipleDevicesAndHoldersAllowedStatus: 'ONE_USER_ALL_DEVICES',
    homepageUri: { uri: BRAND.menuUrl, description: 'المنيو والطلب أونلاين' },
  };
}

// أكواب الهدية ويا آخر يوم إلها
function giftCupsLine(card, f) {
  const today = localParts().ymd;
  const cups = activeGiftCupRows(card.id, today).map((r) => giftCupView(r, today, card.gender)).filter(Boolean);
  return cups.length ? `🎁 ${f ? 'أكواب هديتچ' : 'أكواب هديتك'}: ${cups.map((c) => `${c.label} صالح لحد ${c.untilLabel}، ${c.left}`).join('، ')}` : '';
}

export function loyaltyObject(card, settings = getSettings()) {
  const per = Number(settings.stamps_per_reward);
  const t = tierInfo(card.cards_done, card.stamps, per, settings, card.gender);
  const f = card.gender === 'f';
  return {
    id: objectId(card),
    classId: classId(),
    state: 'ACTIVE',
    accountId: card.code,
    accountName: card.name || (f ? 'صديقة لولو' : 'صديق لولو'),
    loyaltyPoints: { label: 'الأختام', balance: { string: `${card.stamps} من ${per}` } },
    secondaryLoyaltyPoints: { label: 'أكواب مجانية', balance: { int: card.rewards } },
    barcode: { type: 'QR_CODE', value: card.code, alternateText: card.code },
    heroImage: { sourceUri: { uri: heroUrl(card) }, contentDescription: { defaultValue: { language: 'ar', value: `كارت الوفاء: ${t.name}، ${card.stamps} من ${per} أختام، وأكواب مجانية: ${card.rewards}` } } },
    // قواعد Google: فقرتين نص و4 روابط بالكثير، حتى البطاقة تبقى مرتبة. آخر خبر يوصل كرسالة (addMessage)، والمنيو بـ homepageUri
    textModulesData: [
      { id: 'progress', header: 'الكوب المجاني', body: [
        progressLine({ stamps: card.stamps, per, rewards: card.rewards, gender: card.gender, reward: rewardName(settings, card.gender) }),
        settings.points_enabled ? `⭐ ${pointsInfo({ points: card.points, gender: card.gender, settings }).line}` : '', giftCupsLine(card, f)].filter(Boolean).join('\n') },
      { id: 'tier', header: `${f ? 'رتبتچ' : 'رتبتك'}: ${t.emoji} ${t.name}`, body: [tierLine(t, card.gender), t.perks.join(' • ')].filter(Boolean).join('\n') },
    ],
    linksModuleData: {
      uris: [
        { id: 'card', uri: cardUrl(card), description: f ? 'افتحي كارتچ' : 'افتح كارتك' },
        { id: 'wa', uri: `https://wa.me/${BRAND.whatsapp.replace(/\D/g, '')}`, description: `واتساب CHA i ENJOY · ${BRAND.phone}` },
        settings.review_url ? { id: 'review', uri: settings.review_url, description: f ? 'قيّمينا على Google ⭐' : 'قيّمنا على Google ⭐' } : { id: 'tel', uri: `tel:${BRAND.phoneIntl}`, description: BRAND.phone },
        { id: 'maker', uri: MAKER.url, description: `تصميم وتطوير: ${MAKER.name}` },
      ],
    },
    // موقع المحل: Google Wallet يطلّع إشعار «قريب» لما الزبون يوكف يم المحل شوية (Google يحدد المسافة).
    // الحقل القديم locations ما بقى يشتغل، والجديد هو merchantLocations.
    ...(settings.nearby_enabled && Number.isFinite(parseFloat(settings.latitude)) && Number.isFinite(parseFloat(settings.longitude)) ? {
      merchantLocations: [{ latitude: parseFloat(settings.latitude), longitude: parseFloat(settings.longitude) }],
    } : {}),
  };
}

// شكل البطاقة العام (اللون والشعار والاسم) ينحفظ عند Google بالكلاس، فأي تغيير بيه لازم نرسله. نرسله بس لما يختلف عن آخر مرة
const classPrint = () => crypto.createHash('sha256').update(JSON.stringify(loyaltyClass())).digest('hex').slice(0, 24);
export async function syncClass({ missing = false } = {}) {
  const db = getDb(); const print = classPrint();
  if (!missing && db.prepare("SELECT value FROM wallet_secrets WHERE key = 'google_class'").get()?.value === print) return { status: 200, json: null, same: true };
  let r = missing ? { status: 404 } : await request('PATCH', `${API}/loyaltyClass/${encodeURIComponent(classId())}`, loyaltyClass()); let created = false;
  if (r.status === 404) { r = await request('POST', `${API}/loyaltyClass`, loyaltyClass()); created = r.status < 300; }
  if (r.status >= 200 && r.status < 300) {
    db.prepare("INSERT INTO wallet_secrets (key, value, updated_at) VALUES ('google_class', ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at").run(print, nowIso());
  }
  return { ...r, created };
}

// رابط "إضافة إلى Google Wallet". Google تگول الحد الآمن للـ JWT بالرابط 1800 حرف، وكارتنا كامل بالعربي يطلع فوق 4700.
// لهذا السيرفر يسوي الكارت عند Google أول (API)، والرابط يحمل رقمه بس.
export const SAFE_JWT = 1800;
const link = (payload) => `https://pay.google.com/gp/v/save/${signJwt({
  iss: config.google.serviceAccountEmail, aud: 'google', typ: 'savetowallet', iat: Math.floor(Date.now() / 1000), origins: siteUrls(), payload,
})}`;

// آخر محاولة حفظ (تطلع لصاحب المحل بتبويب المحافظ)
function noteSave(r) {
  getDb().prepare("INSERT INTO wallet_secrets (key, value, updated_at) VALUES ('google_last_save', ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at")
    .run(JSON.stringify(r), nowIso());
}
export function googleSaves() {
  const db = getDb(); const one = (sql) => db.prepare(sql).get().n; let last = null;
  try { const row = db.prepare("SELECT value, updated_at FROM wallet_secrets WHERE key = 'google_last_save'").get(); if (row) last = { ...JSON.parse(row.value), at: row.updated_at }; } catch { /* نتجاهل */ }
  return { tried: one('SELECT COUNT(*) n FROM google_objects'), saved: one('SELECT COUNT(*) n FROM google_objects WHERE saved_at IS NOT NULL'), last };
}
export const googleSaved = (cardId) => Boolean(getDb().prepare('SELECT 1 FROM google_objects WHERE card_id = ? AND saved_at IS NOT NULL').get(cardId));

// رابط «عرض في Google Wallet» للي كارته محفوظ: https://developers.google.com/wallet/retail/loyalty-cards/use-cases/link-to-loyalty-card
export const viewUrl = (card) => `https://pay.google.com/gp/v/object/${objectId(card)}`;

// Google تگول hasUsers = الكارت موجود بمحفظة واحد على الأقل. هذا الدليل الوحيد إنه انحفظ صدگ
function noteUsers(cardId, json) {
  if (json?.hasUsers === true) { getDb().prepare('UPDATE google_objects SET saved_at = COALESCE(saved_at, ?) WHERE card_id = ?').run(nowIso(), cardId); onSaved(cardId); }
  else if (json?.hasUsers === false) getDb().prepare('UPDATE google_objects SET saved_at = NULL WHERE card_id = ?').run(cardId);
}

// ينشئ الكارت عند Google، وإذا موجود يحدّثه. وإذا الكلاس ناقص يسويه ويعيد
async function putObject(card) {
  const obj = loyaltyObject(card); const one = `${API}/loyaltyObject/${encodeURIComponent(obj.id)}`;
  let r = await request('POST', `${API}/loyaltyObject`, obj);
  if (r.status === 404 || (r.status === 400 && /class/i.test(JSON.stringify(r.json)))) {
    const c = await request('POST', `${API}/loyaltyClass`, loyaltyClass());
    if (c.status < 300 || c.status === 409) r = await request('POST', `${API}/loyaltyObject`, obj);
  }
  return r.status === 409 ? request('PATCH', one, obj) : r;
}

export async function saveUrl(card) {
  getDb().prepare('INSERT INTO google_objects (card_id, created_at) VALUES (?, ?) ON CONFLICT(card_id) DO NOTHING').run(card.id, nowIso());
  let r;
  try { r = await putObject(card); } catch (e) { r = { status: 0, json: { error: { message: String(e.message || e) } } }; }
  if (r.status >= 200 && r.status < 300) {
    noteSave({ ok: true }); noteUsers(card.id, r.json);
    return link({ loyaltyObjects: [{ id: objectId(card), classId: classId() }] });
  }
  const detail = String(r.json?.error?.message || '').slice(0, 200);
  noteSave({ ok: false, status: r.status, detail }); console.warn('[google] save', r.status, detail);
  return link({ loyaltyClasses: [loyaltyClass()], loyaltyObjects: [loyaltyObject(card)] }); // الطريقة القديمة أحسن من لا شي
}

// بعد ما يرجع الزبون من Google: نتأكد إن الكارت صار بمحفظته
export async function checkSaved(card) {
  if (!getDb().prepare('SELECT 1 FROM google_objects WHERE card_id = ?').get(card.id)) return false;
  const r = await request('GET', `${API}/loyaltyObject/${encodeURIComponent(objectId(card))}`);
  if (r.status === 200) noteUsers(card.id, r.json);
  return googleSaved(card.id);
}

async function request(method, url, body) {
  if (transport) return transport({ method, url, body });
  const res = await fetch(url, {
    method,
    headers: { Authorization: `Bearer ${await accessToken()}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(8000),
  });
  return { status: res.status, json: await res.json().catch(() => null) };
}

async function accessToken() {
  if (cachedToken && cachedToken.exp > Date.now() + 60000) return cachedToken.value;
  const now = Math.floor(Date.now() / 1000);
  const assertion = signJwt({ iss: config.google.serviceAccountEmail, scope: SCOPE, aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 });
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`google token ${res.status}${j.error ? `: ${j.error}${j.error_description ? ` (${j.error_description})` : ''}` : ''}`);
  cachedToken = { value: j.access_token, exp: Date.now() + j.expires_in * 1000 };
  return cachedToken.value;
}

// فحص الاتصال ويا Google: ناخذ توكن، ونتأكد إن كلاس الكارت موجود (وإذا مو موجود نسويه).
// هيچ نعرف إن المفتاح صحيح، وإن الـ Service Account مضاف بحساب الـ Issuer.
export async function checkGoogleAccess() {
  const fail = (r) => {
    const msg = r.json?.error?.message ? String(r.json.error.message).slice(0, 200) : '';
    if (r.status === 401) return { ok: false, code: 'auth', status: r.status, detail: msg };
    if (r.status === 403) return { ok: false, code: 'permission', status: r.status, detail: msg };
    if (r.status === 404) return { ok: false, code: 'issuer', status: r.status, detail: msg };
    return { ok: false, code: 'http', status: r.status, detail: msg };
  };
  try {
    const g = await request('GET', `${API}/loyaltyClass/${encodeURIComponent(classId())}`);
    if (g.status !== 200 && g.status !== 404) return fail(g);
    const c = await syncClass({ missing: g.status === 404 });
    return c.status < 300 ? { ok: true, created: Boolean(c.created) } : fail(c);
  } catch (e) {
    return { ok: false, code: 'token', detail: String(e.message || e).slice(0, 200) };
  }
}

// يحدّث كارت Google، وإذا أكو نص رسالة يطلع إشعار (Google يسمح بـ 3 إشعارات باليوم لكل كارت)
export async function pushGoogleUpdate(card, message = null) {
  if (!transport && !googleConfigured()) return 0;
  const db = getDb();
  if (!db.prepare('SELECT 1 FROM google_objects WHERE card_id = ?').get(card.id)) return 0;
  const id = encodeURIComponent(objectId(card));
  const r = await request('PATCH', `${API}/loyaltyObject/${id}`, loyaltyObject(card));
  if (r.status === 404) return 0; // ضغط الزر والكارت ما انسوى عند Google
  if (r.status >= 300) { console.warn('[google]', r.status, JSON.stringify(r.json).slice(0, 300)); return 0; }
  noteUsers(card.id, r.json);
  if (!googleSaved(card.id)) return 0; // الكارت عند Google بس مو بمحفظة أحد: ما نحسبه «وصل»
  if (message) {
    await request('POST', `${API}/loyaltyObject/${id}/addMessage`, {
      message: { id: `m${Date.now()}`, header: getSettings().program_name, body: message, messageType: 'TEXT_AND_NOTIFY' },
    });
  }
  return 1;
}
