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

export async function sendWebPush(cardId, payload) {
  const subs = getDb().prepare('SELECT endpoint, sub_json FROM push_subs WHERE card_id = ?').all(cardId);
  if (!subs.length) return 0;
  vapidKeys();
  const send = transport || ((sub, data) => webpush.sendNotification(sub, data, { TTL: 86400, urgency: 'normal' }));
  let ok = 0;
  for (const s of subs) {
    try {
      await send(JSON.parse(s.sub_json), JSON.stringify(payload));
      ok++;
    } catch (err) {
      // الاشتراك انتهى (الزبون مسح الإذن أو غيّر المتصفح)
      if (err?.statusCode === 404 || err?.statusCode === 410) {
        getDb().prepare('DELETE FROM push_subs WHERE endpoint = ?').run(s.endpoint);
      } else {
        console.warn('[push] failed', err?.statusCode || err?.message);
      }
    }
  }
  return ok;
}
