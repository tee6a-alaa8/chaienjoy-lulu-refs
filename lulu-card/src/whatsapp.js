// واتساب المحل (WhatsApp Business Cloud API من Meta): الرسائل تطلع من رقم CHA i ENJOY نفسه (07775997700)،
// وكل رسالة وياها صورة بطاقة الزبون (شخصيته، رتبته، أختامه) وبشكل مختلف كل مرة.
//
// • برّا نافذة الـ 24 ساعة: قالب تسويقي معتمد من Meta (صورة + {{1}} الاسم + {{2}} الرسالة + زر "افتح الكارت").
// • داخل النافذة (الزبون راسلنا خلال آخر 24 ساعة): رسالة صورة عادية ويا النص (بدون قالب).
// • "إيقاف" يوقف الرسائل، و"تشغيل" يرجعها. حالة كل رسالة (وصلت، انقرت، فشلت) تنحفظ من الـ Webhook.
import { cardUrl } from './home.js';
import crypto from 'node:crypto';
import { config, whatsappConfigured } from './config.js';
import { getDb, getSettings, getSetting, setSetting, nowIso } from './db.js';
import { renderCardImage, VARIANTS } from './cardimage.js';
import { firstName, normalizePhone, genderize, defaultChar } from './shared/program.js';

// قالب Meta (WHATSAPP_TEMPLATE): رأس صورة، والنص: «أهلاً {{1}} 💛 ⏎ {{2}} ⏎ مع محبة عائلة CHA i ENJOY 🏮»، وزر رابط /c/{{1}}
// أنواع الرسائل التسويقية: ما تنرسل لنفس الزبون أكثر من مرة كل wa_min_days يوم
const MARKETING = new Set(['broadcast', 'winback', 'nudge']);
// شنو يروح واتساب تلقائياً
const AUTO = new Set(['birthday', 'winback', 'nudge', 'monthly', 'gift_lastday']);
const MILESTONE = new Set(['reward', 'rankup', 'gift']);

export function waWanted(kind, settings = getSettings(), { broadcast = false } = {}) {
  if (!settings.wa_enabled) return false;
  if (kind === 'broadcast') return broadcast;
  if (kind === 'welcome') return Boolean(settings.wa_welcome);
  if (AUTO.has(kind)) return Boolean(settings.wa_auto);
  if (MILESTONE.has(kind)) return Boolean(settings.wa_milestones);
  return false;
}

// ---------- النقل (fetch إلى Graph API). الاختبارات تبدله ----------
async function graphTransport({ path, json, form, method }) {
  const url = `https://graph.facebook.com/${config.whatsapp.apiVersion}/${path}`;
  const m = method || (json || form ? 'POST' : 'GET');
  const res = await fetch(url, {
    method: m,
    headers: { Authorization: `Bearer ${config.whatsapp.token}`, ...(json ? { 'Content-Type': 'application/json' } : {}) },
    body: m === 'GET' ? undefined : json ? JSON.stringify(json) : form,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = new Error(data?.error?.message || `WhatsApp HTTP ${res.status}`);
    e.code = data?.error?.code; e.status = res.status;
    throw e;
  }
  return data;
}
let transport = graphTransport;
let forceConfigured = false;
export function setWhatsAppTransportForTests(fn) { transport = fn || graphTransport; forceConfigured = Boolean(fn); }
export const waReady = () => forceConfigured || whatsappConfigured();

// نص متغيرات القالب: Meta ما تقبل سطور جديدة أو أكثر من 4 مسافات
const templateText = (s, max = 900) => String(s ?? '').replace(/[\r\n\t]+/g, ' ').replace(/ {2,}/g, ' ').trim().slice(0, max) || '-';
const toWa = (phone) => (normalizePhone(phone) || '').replace(/^\+/, '');
const within = (iso, hours) => Boolean(iso) && Date.now() - Date.parse(iso) < hours * 3600000;

async function uploadImage(jpegBuf) {
  const form = new FormData();
  form.append('messaging_product', 'whatsapp');
  form.append('type', 'image/jpeg');
  form.append('file', new Blob([jpegBuf], { type: 'image/jpeg' }), 'card.jpg');
  const r = await transport({ path: `${config.whatsapp.phoneNumberId}/media`, form });
  return r.id;
}

function logWa(cardId, { kind, body, variant = 0, mode = null, waId = null, status, error = null }) {
  return Number(getDb().prepare(`INSERT INTO wa_messages (card_id, kind, body, variant, mode, wa_id, status, error, at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(cardId, kind, body, variant, mode, waId, status, error, nowIso()).lastInsertRowid);
}

// يرسل رسالة واتساب لزبون واحد ويا صورة بطاقته. يرجع { status: sent | skipped | failed, reason?, id? }
export async function sendWhatsApp(card, { kind = 'broadcast', body, force = false, baseUrl = config.baseUrl } = {}) {
  const settings = getSettings();
  if (!waReady()) return { status: 'skipped', reason: 'not_configured' };
  if (!settings.wa_enabled && !force) return { status: 'skipped', reason: 'off' };
  if (!card.phone) return { status: 'skipped', reason: 'no_phone' };
  if (card.wa_opt_out) return { status: 'skipped', reason: 'opt_out' };
  const minDays = Math.max(0, Number(settings.wa_min_days) || 0);
  if (!force && MARKETING.has(kind) && minDays && within(card.wa_last_at, minDays * 24)) {
    logWa(card.id, { kind, body, status: 'skipped', error: 'too_soon' });
    return { status: 'skipped', reason: 'too_soon' };
  }
  const variant = (card.wa_count || 0) % VARIANTS.length;
  const session = within(card.wa_inbound_at, 23.5);
  try {
    const r = await deliver(card, { kind, body, variant, settings, baseUrl, session });
    const id = logWa(card.id, { kind, body, variant, mode: r.mode, waId: r.waId, status: 'sent' });
    getDb().prepare(`UPDATE cards SET wa_count = wa_count + 1${MARKETING.has(kind) ? ', wa_last_at = ?' : ''} WHERE id = ?`)
      .run(...(MARKETING.has(kind) ? [nowIso(), card.id] : [card.id]));
    return { status: 'sent', id, waId: r.waId, variant, mode: r.mode };
  } catch (e) {
    logWa(card.id, { kind, body, variant, mode: session ? 'session' : 'template', status: 'failed', error: String(e.message || e).slice(0, 300) });
    return { status: 'failed', reason: e.message };
  }
}

// يرسم صورة البطاقة ويرفعها ويرسل الرسالة: صورة عادية داخل نافذة الـ 24 ساعة، وإلا القالب المعتمد
async function deliver(card, { kind, body, variant = 0, settings = getSettings(), baseUrl = config.baseUrl, session = false }) {
  const text = templateText(body);
  const link = card.id ? cardUrl(card) : `${baseUrl}/c/${card.token}`;
  const first = firstName(card.name) || (card.gender === 'f' ? 'صديقتنا' : 'صديقنا');
  const image = renderCardImage(card, { kind, variant, settings });
  const mediaId = await uploadImage(image);
  const to = toWa(card.phone);
  const json = session
    ? { messaging_product: 'whatsapp', to, type: 'image', image: { id: mediaId, caption: `أهلاً ${first} 💛\n\n${text}\n\n${genderize('[كارتك|كارتچ]', card.gender)}: ${link}` } }
    : {
      messaging_product: 'whatsapp', to, type: 'template',
      template: {
        name: config.whatsapp.template,
        language: { code: config.whatsapp.templateLang },
        components: [
          { type: 'header', parameters: [{ type: 'image', image: { id: mediaId } }] },
          { type: 'body', parameters: [{ type: 'text', text: templateText(first, 60) }, { type: 'text', text }] },
          { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: card.token }] },
        ],
      },
    };
  const r = await transport({ path: `${config.whatsapp.phoneNumberId}/messages`, json });
  return { waId: r?.messages?.[0]?.id || null, mode: session ? 'session' : 'template' };
}

// ---------- فحص الربط (لوحة صاحب المحل) ----------
const NUMBER_FIELDS = 'display_phone_number,verified_name,quality_rating,code_verification_status,platform_type,is_on_biz_app,whatsapp_business_manager_messaging_limit';
const BASIC_FIELDS = 'display_phone_number,verified_name,quality_rating';
export const LIMIT_COUNT = { TIER_50: 50, TIER_250: 250, TIER_1K: 1000, TIER_2K: 2000, TIER_10K: 10000, TIER_100K: 100000, TIER_UNLIMITED: null };
const getNode = (id, fields) => transport({ path: `${id}?fields=${fields}`, method: 'GET' });

// يسأل Meta عن حالة الرقم والقالب، ويرجع كل شي تحتاجه شاشة الفحص
export async function checkConnection() {
  const w = config.whatsapp;
  const last = getDb().prepare("SELECT kind, status, error, at FROM wa_messages WHERE mode != 'inbound' OR mode IS NULL ORDER BY id DESC LIMIT 1").get() || null;
  const out = {
    configured: waReady(),
    keys: { token: Boolean(w.token), phoneNumberId: Boolean(w.phoneNumberId), wabaId: Boolean(w.wabaId), verifyToken: Boolean(w.verifyToken), appSecret: Boolean(w.appSecret) },
    template: { name: w.template, language: w.templateLang, status: null, category: null, error: null },
    number: null, numberError: null,
    webhook: { verifiedAt: getSetting('wa_webhook_verified_at') || null, lastAt: getSetting('wa_webhook_last')?.at || null },
    lastMessage: last,
    apiVersion: w.apiVersion,
    checkedAt: nowIso(),
  };
  if (!out.configured) return out;
  try {
    let n;
    try { n = await getNode(w.phoneNumberId, NUMBER_FIELDS); } catch (e) {
      if (e.code !== 100) throw e; // حقل ما يعرفه هذا الحساب: نرجع للأساسيات
      n = await getNode(w.phoneNumberId, BASIC_FIELDS);
    }
    let nameStatus = null;
    try { nameStatus = (await getNode(w.phoneNumberId, 'name_status')).name_status || null; } catch { /* حقل تجريبي عند Meta */ }
    const limit = n.whatsapp_business_manager_messaging_limit || null;
    out.number = {
      display: n.display_phone_number || null, verifiedName: n.verified_name || null, nameStatus,
      quality: n.quality_rating || null, platform: n.platform_type || null,
      onBizApp: typeof n.is_on_biz_app === 'boolean' ? n.is_on_biz_app : null,
      codeVerification: n.code_verification_status || null,
      limit, limitCount: limit && limit in LIMIT_COUNT ? LIMIT_COUNT[limit] : undefined,
    };
  } catch (e) { out.numberError = String(e.message || e).slice(0, 300); }
  if (w.wabaId) {
    try {
      const r = await transport({ path: `${w.wabaId}/message_templates?name=${encodeURIComponent(w.template)}&fields=name,status,language,category`, method: 'GET' });
      const list = (r?.data || []).filter((t) => t.name === w.template);
      const t = list.find((x) => x.language === w.templateLang) || list[0];
      if (t) Object.assign(out.template, { status: t.status, category: t.category || null, language: t.language || w.templateLang });
      else out.template.status = 'MISSING';
    } catch (e) { out.template.error = String(e.message || e).slice(0, 300); }
  }
  return out;
}

// رسالة تجربة لرقم واحد (رقم صاحب المحل مثلاً). إذا الرقم مسجل بكارت، تنرسل بكارته وتنحفظ بالسجل
export async function sendTest({ phone, gender = 'm', baseUrl = config.baseUrl } = {}) {
  if (!waReady()) return { status: 'skipped', reason: 'not_configured' };
  const p = normalizePhone(phone);
  if (!p) return { status: 'skipped', reason: 'bad_phone' };
  const card = getDb().prepare('SELECT * FROM cards WHERE phone = ?').get(p);
  const g = card ? card.gender : gender === 'f' ? 'f' : 'm';
  const body = genderize('رسالة تجربة من كارت الوفاء ✅ إذا [وصلتك|وصلتچ] هذي الرسالة، يعني واتساب المحل مربوط صح', g);
  if (card) return { ...(await sendWhatsApp(card, { kind: 'test', body, force: true, baseUrl })), card: card.code };
  const sample = { id: 0, name: g === 'f' ? 'صديقتنا' : 'صديقنا', gender: g, phone: p, token: 'test', stamps: 3, cards_done: 1, avatar: `char:${defaultChar(g)}` };
  try {
    const r = await deliver(sample, { kind: 'test', body, baseUrl });
    return { status: 'sent', waId: r.waId, mode: r.mode, card: null };
  } catch (e) { return { status: 'failed', reason: e.message }; }
}

// ---------- الـ Webhook (من Meta) ----------
export function verifyWebhook(query) {
  const token = config.whatsapp.verifyToken;
  if (token && query['hub.mode'] === 'subscribe' && query['hub.verify_token'] === token) {
    setSetting('wa_webhook_verified_at', nowIso());
    return String(query['hub.challenge'] ?? '');
  }
  return null;
}

// يتأكد إن الطلب من Meta: X-Hub-Signature-256 = sha256=HMAC(app secret, الجسم كما هو)
export function validSignature(rawBody, header) {
  const secret = config.whatsapp.appSecret;
  if (!secret) return false;
  const expected = `sha256=${crypto.createHmac('sha256', secret).update(rawBody).digest('hex')}`;
  const got = String(header || '');
  return got.length === expected.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(expected));
}

const STOP = /^(إيقاف|ايقاف|توقف|وقف|stop|unsubscribe)$/i;
const START = /^(تشغيل|شغل|start|subscribe)$/i;
const STATUS_RANK = { sent: 1, delivered: 2, read: 3, failed: 4 };

// يعالج إشعارات Meta: رسائل الزبائن (إيقاف/تشغيل) وحالات الرسائل
export async function handleWebhook(payload) {
  const db = getDb();
  const out = { messages: 0, statuses: 0, optOut: 0, optIn: 0 };
  for (const entry of payload?.entry || []) {
    for (const change of entry?.changes || []) {
      const v = change?.value || {};
      for (const m of v.messages || []) {
        out.messages++;
        const phone = normalizePhone(`+${m.from}`);
        const card = phone ? db.prepare('SELECT * FROM cards WHERE phone = ?').get(phone) : null;
        if (!card) continue;
        const text = String(m.text?.body || m.button?.text || m.interactive?.button_reply?.title || '').trim();
        db.prepare('UPDATE cards SET wa_inbound_at = ? WHERE id = ?').run(nowIso(), card.id);
        logWa(card.id, { kind: 'inbound', body: text.slice(0, 500) || `[${m.type}]`, mode: 'inbound', waId: m.id, status: 'received' });
        const reply = async (body) => transport({ path: `${config.whatsapp.phoneNumberId}/messages`, json: { messaging_product: 'whatsapp', to: m.from, type: 'text', text: { body } } }).catch(() => null);
        if (STOP.test(text)) {
          db.prepare('UPDATE cards SET wa_opt_out = 1 WHERE id = ?').run(card.id);
          out.optOut++;
          if (waReady()) await reply(genderize('تم 💛 ما راح نرسل[ك|چ] رسائل بعد. وإذا [ردت|رديتي] ترجع[|ين] توصل[ك|چ] عروضنا، [ارسل|ارسلي] كلمة: تشغيل', card.gender));
        } else if (START.test(text)) {
          db.prepare('UPDATE cards SET wa_opt_out = 0 WHERE id = ?').run(card.id);
          out.optIn++;
          if (waReady()) await reply(genderize('هلا بي[ك|چ] من جديد 💛 رجعت توصل[ك|چ] أخبار وعروض كارت الوفاء من CHA i ENJOY', card.gender));
        }
      }
      for (const st of v.statuses || []) {
        out.statuses++;
        const row = db.prepare('SELECT id, status FROM wa_messages WHERE wa_id = ?').get(st.id);
        if (!row || (STATUS_RANK[st.status] || 0) < (STATUS_RANK[row.status] || 0)) continue;
        const err = st.errors?.[0] ? `${st.errors[0].code || ''} ${st.errors[0].title || st.errors[0].message || ''}`.trim() : null;
        db.prepare('UPDATE wa_messages SET status = ?, error = COALESCE(?, error), status_at = ? WHERE id = ?').run(st.status, err, nowIso(), row.id);
      }
    }
  }
  setSetting('wa_webhook_last', { at: nowIso(), ...out }); // حتى شاشة الفحص تعرف إن إشعارات Meta توصل
  return out;
}

// آخر رسائل الواتساب (للوحة التحكم)
export function listWaMessages(limit = 40) {
  return getDb().prepare(`SELECT w.id, w.kind, w.body, w.variant, w.mode, w.status, w.error, w.at, c.code, c.name, c.phone, c.gender
    FROM wa_messages w JOIN cards c ON c.id = w.card_id ORDER BY w.id DESC LIMIT ?`).all(Math.min(Math.max(Number(limit) || 40, 1), 200));
}

export function waStats() {
  const db = getDb();
  const since = new Date(Date.now() - 30 * 86400000).toISOString();
  const rows = db.prepare('SELECT status, COUNT(*) n FROM wa_messages WHERE at >= ? GROUP BY status').all(since);
  return {
    configured: waReady(),
    last30: Object.fromEntries(rows.map((r) => [r.status, r.n])),
    optOut: db.prepare('SELECT COUNT(*) n FROM cards WHERE wa_opt_out = 1').get().n,
  };
}
