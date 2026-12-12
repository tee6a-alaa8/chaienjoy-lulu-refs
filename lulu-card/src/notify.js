// يوصّل الرسالة للزبون بكل القنوات المتوفرة: إشعار ويب + تحديث كارت Apple Wallet.
import { sendWebPush } from './push.js';
import { pushPassUpdate } from './wallet/apns.js';

export async function deliver(card, payload, { web = true } = {}) {
  const [w, a] = await Promise.all([
    web ? sendWebPush(card.id, { ...payload, url: `/card.html?t=${card.token}` }).catch(() => 0) : 0,
    pushPassUpdate(card.id).catch(() => 0),
  ]);
  return { web: w, apple: a };
}
