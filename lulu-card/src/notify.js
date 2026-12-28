// يوصّل الرسالة للزبون بكل القنوات المتوفرة: إشعار ويب + تحديث كارت Apple Wallet + Google Wallet.
import { sendWebPush } from './push.js';
import { pushPassUpdate } from './wallet/apns.js';
import { pushGoogleUpdate } from './wallet/google.js';

export async function deliver(card, payload, { web = true, ttl } = {}) {
  const [w, a, g] = await Promise.all([
    web ? sendWebPush(card.id, { ...payload, url: payload.url || `/card.html?t=${card.token}` }, { ttl }).catch(() => 0) : 0,
    pushPassUpdate(card.id).catch(() => 0),
    pushGoogleUpdate(card, web ? payload.body : null).catch(() => 0),
  ]);
  return { web: w, apple: a, google: g };
}

// تحديث صامت للمحافظ (بدون إشعار): مثلاً لما تتبدل عبارة القرب أو صورة الكارت
export async function refreshWallets(card) {
  const [a, g] = await Promise.all([pushPassUpdate(card.id).catch(() => 0), pushGoogleUpdate(card).catch(() => 0)]);
  return { apple: a, google: g };
}
