// يوصّل الرسالة للزبون بكل القنوات المتوفرة: إشعار ويب + تحديث كارت Apple Wallet + Google Wallet.
import { getSettings } from './db.js';
import { sendWebPush } from './push.js';
import { pushPassUpdate } from './wallet/apns.js';
import { pushGoogleUpdate } from './wallet/google.js';
import { dressPush } from './shared/push-look.js';

// رسالة للكل: كل 10 زبائن سوية، حتى توصل بثواني مو دقايق
export async function inBatches(list, fn, size = 10) {
  for (let i = 0; i < list.length; i += size) await Promise.all(list.slice(i, i + size).map(fn));
}

export async function deliver(card, payload, { web = true, ttl } = {}) {
  const look = dressPush(payload.kind, card, payload.title); const to = payload.url || `/card.html?t=${card.token}`;
  // الضغطة على الإشعار تفتح الكارت ويا نفس الشخصية ونفس الرسالة (k الموضوع، h الشخصية)
  const url = look.host && /^\/(c\/|card)/.test(to) ? `${to}${to.includes('?') ? '&' : '?'}n=1&k=${payload.kind}&h=${look.host}` : to;
  const [w, a, g] = await Promise.all([
    web ? sendWebPush(card.id, { ...payload, ...look, title: look.title || getSettings().program_name, url }, { ttl }).catch(() => 0) : 0,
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
