// إشعارات الويب (Web Push) لكارت الويب: تشتغل بالأندرويد (Chrome) وبالآيفون إذا انضاف الكارت للشاشة الرئيسية (iOS 16.4+).
import * as webpush from 'web-push';
import { config } from './config.js';
import { getDb, secretSetting, nowIso } from './db.js';

let keys = null;
let transport = null; // للاختبارات فقط

export function vapidKeys() {
  if (keys) return keys;
  keys = config.vapid.publicKey && config.vapid.privateKey
    ? { publicKey: config.vapid.publicKey, privateKey: config.vapid.privateKey }
    : secretSetting('vapid_keys', () => webpush.generateVAPIDKeys());
  webpush.setVapidDetails(config.vapid.subject, keys.publicKey, keys.privateKey);
  return keys;
}

export function resetPushForTests(fn = null) { keys = null; transport = fn; }

export function saveSubscription(cardId, sub) {
  if (!sub || typeof sub.endpoint !== 'string' || !/^https:\/\//.test(sub.endpoint) || !sub.keys?.p256dh || !sub.keys?.auth) {
    return false;
  }
  const clean = { endpoint: sub.endpoint, expirationTime: sub.expirationTime ?? null, keys: { p256dh: String(sub.keys.p256dh), auth: String(sub.keys.auth) } };
  getDb().prepare(`INSERT INTO push_subs (endpoint, card_id, sub_json, created_at) VALUES (?, ?, ?, ?)
                   ON CONFLICT(endpoint) DO UPDATE SET card_id = excluded.card_id, sub_json = excluded.sub_json`)
    .run(clean.endpoint, cardId, JSON.stringify(clean), nowIso());
  return true;
}

export function removeSubscription(cardId, endpoint) {
  getDb().prepare('DELETE FROM push_subs WHERE card_id = ? AND endpoint = ?').run(cardId, String(endpoint || ''));
}

// إشعار الزبون يوصل فوراً حتى والموبايل بالجيب (urgency: high). وإذا خدمة الإشعارات تعبانة بهاللحظة (429 أو 5xx أو انقطاع) نجرب مرة ثانية
const wait = (ms) => new Promise((ok) => { setTimeout(ok, ms).unref?.(); });
const gone = (err) => err?.statusCode === 404 || err?.statusCode === 410;
const weak = (err) => !err?.statusCode || err.statusCode === 429 || err.statusCode >= 500;
async function sendOnce(send, sub, data) {
  try { return await send(sub, data); } catch (err) {
    if (gone(err) || !weak(err)) throw err;
    await wait(transport ? 1 : 2500);
    return send(sub, data);
  }
}
// ما بقى ولا جهاز يستلم: الزبون طفى الإشعارات (أو مسح الأيقونة). الكارت ينام لحد ما يرجع يفعّلها، وإذا الإذن بعده موجود يرجع وحده أول ما يفتح الكارت
function markNotifyOff(cardId) {
  getDb().prepare(`UPDATE cards SET notify_off = ?, updated_ms = ? WHERE id = ? AND notify_ok IS NOT NULL AND notify_ok NOT LIKE 'na:%' AND notify_off IS NULL
                   AND NOT EXISTS (SELECT 1 FROM push_subs WHERE card_id = cards.id)`).run(nowIso(), Date.now(), cardId);
}

export async function sendWebPush(cardId, payload, { ttl = 86400 } = {}) {
  const subs = getDb().prepare('SELECT endpoint, sub_json FROM push_subs WHERE card_id = ?').all(cardId);
  if (!subs.length) return 0;
  vapidKeys();
  const send = transport || ((sub, data) => webpush.sendNotification(sub, data, { TTL: ttl, urgency: 'high' }));
  // كل الأجهزة سوية: جهاز بطيء أو نته مقطوع ما يأخّر التنبيه على الباقين
  const done = await Promise.all(subs.map(async (s) => {
    try { await sendOnce(send, JSON.parse(s.sub_json), JSON.stringify({ ...payload, sound: true })); return 1; } catch (err) {
      if (err?.statusCode === 404 || err?.statusCode === 410) getDb().prepare('DELETE FROM staff_push WHERE endpoint = ?').run(s.endpoint);
      else console.warn('[push] staff failed', err?.statusCode || err?.message);
      return 0;
    }
  }));
  const ok = done.reduce((n, x) => n + x, 0);
  return ok;
}

// ---------- إشعارات الموظفين وصاحب المحل (رسائل الزبائن الجديدة) ----------
// نخزن اشتراك الجهاز مع دوره: owner | manager | cashier. الرسالة الخاصة بصاحب المحل ما توصل غير لأجهزته.
export function saveStaffSubscription({ role, staffId = 0 }, sub) {
  if (!sub || typeof sub.endpoint !== 'string' || !/^https:\/\//.test(sub.endpoint) || !sub.keys?.p256dh || !sub.keys?.auth) return false;
  const clean = { endpoint: sub.endpoint, expirationTime: sub.expirationTime ?? null, keys: { p256dh: String(sub.keys.p256dh), auth: String(sub.keys.auth) } };
  getDb().prepare(`INSERT INTO staff_push (endpoint, role, staff_id, sub_json, created_at) VALUES (?, ?, ?, ?, ?)
                   ON CONFLICT(endpoint) DO UPDATE SET role = excluded.role, staff_id = excluded.staff_id, sub_json = excluded.sub_json`)
    .run(clean.endpoint, role, Number(staffId) || 0, JSON.stringify(clean), nowIso());
  return true;
}
export function removeStaffSubscription(endpoint) {
  getDb().prepare('DELETE FROM staff_push WHERE endpoint = ?').run(String(endpoint || ''));
}
export const staffPushCount = () => getDb().prepare('SELECT COUNT(*) n FROM staff_push').get().n;

// roles: الأدوار اللي توصلها الرسالة. يرجّع كم جهاز وصله الإشعار
export async function notifyStaff(roles, payload) {
  const list = [...roles];
  if (!list.length) return 0;
  const subs = getDb().prepare(`SELECT endpoint, sub_json FROM staff_push WHERE role IN (${list.map(() => '?').join(',')})`).all(...list);
  if (!subs.length) return 0;
  vapidKeys();
  const send = transport || ((sub, data) => webpush.sendNotification(sub, data, { TTL: 86400, urgency: 'high' }));
  let ok = 0;
  for (const s of subs) {
    try {
      await sendOnce(send, JSON.parse(s.sub_json), JSON.stringify({ ...payload, sound: true }));
      ok++;
    } catch (err) {
      if (err?.statusCode === 404 || err?.statusCode === 410) getDb().prepare('DELETE FROM staff_push WHERE endpoint = ?').run(s.endpoint);
      else console.warn('[push] staff failed', err?.statusCode || err?.message);
    }
  }
  return ok;
}

// ---------- زبون المنيو (حتى بدون كارت وفاء): إشعار لطلب واحد بس ----------
export function saveOrderSubscription(orderId, sub) {
  if (!sub || typeof sub.endpoint !== 'string' || !/^https:\/\//.test(sub.endpoint) || !sub.keys?.p256dh || !sub.keys?.auth) return false;
  const clean = { endpoint: sub.endpoint, expirationTime: sub.expirationTime ?? null, keys: { p256dh: String(sub.keys.p256dh), auth: String(sub.keys.auth) } };
  getDb().prepare('INSERT OR REPLACE INTO order_subs (endpoint, order_id, sub_json) VALUES (?, ?, ?)').run(clean.endpoint, orderId, JSON.stringify(clean));
  return true;
}
export async function pushOrder(orderId, payload) {
  const subs = getDb().prepare('SELECT endpoint, sub_json FROM order_subs WHERE order_id = ?').all(orderId);
  if (!subs.length) return 0;
  vapidKeys();
  const send = transport || ((sub, data) => webpush.sendNotification(sub, data, { TTL: 3600, urgency: 'high' }));
  let ok = 0;
  for (const s of subs) {
    try { await sendOnce(send, JSON.parse(s.sub_json), JSON.stringify(payload)); ok++; } catch (err) {
      if (err?.statusCode === 404 || err?.statusCode === 410) getDb().prepare('DELETE FROM order_subs WHERE endpoint = ?').run(s.endpoint);
      else console.warn('[push] order failed', err?.statusCode || err?.message);
    }
  }
  return ok;
}
