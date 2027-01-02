// يراقب إذن الإشعارات والموقع بهذا الموبايل: إذا الزبون طفّاهم من الإعدادات نگول للسيرفر، والكارت ينام لحد ما يرجعهم.
// ما نحكم إلا على جهاز وافق من قبل (علامته محفوظة هنا)، وما نحكم من Safari العادي لأن أذوناته غير أذونات الأيقونة.
import { api, isIOS, isStandalone, notifyState, geoState } from './common.js';
import { notifyTurnedOff, locationTurnedOff } from '/shared/wake.js';

const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* تصفح خاص */ } };
export const pushOn = (token, endpoint) => { set(`lulu_push_${token}`, '1'); if (endpoint) set(`lulu_push_ep_${token}`, endpoint); };
export const geoOn = (token) => set(`lulu_geo_${token}`, '1');

// يرجع الكارت الجديد إذا تغير شي، أو null
export async function reportOff(token, card) {
  if (!card || card.isStaff || card.requirePerms === false || (isIOS() && !isStandalone())) return null;
  const [n, l] = await Promise.all([notifyState(), geoState()]); let fresh = null; const t = encodeURIComponent(token);
  const off = async (kind, body = {}) => { try { fresh = (await api(`/card/${t}/perm/off`, { method: 'POST', body: { kind, ...body } })).card; } catch { /* نحاول بالمرة الجاية */ } };
  // مشترك من قبل وعنوان جهازه مو محفوظ: نحفظه هسة، حتى إذا طفّاها بعدين نعرف يا جهاز
  if (n === 'granted' && get(`lulu_push_${token}`) && !get(`lulu_push_ep_${token}`)) { try { const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription(); if (s) pushOn(token, s.endpoint); } catch { /* المتصفح ما يدعم */ } }
  if (card.perms.notify && notifyTurnedOff(get(`lulu_push_${token}`), n)) { await off('notify', { endpoint: get(`lulu_push_ep_${token}`) }); if (fresh) { set(`lulu_push_${token}`, null); set(`lulu_push_ep_${token}`, null); } }
  if (card.perms.location && locationTurnedOff(get(`lulu_geo_${token}`), l)) await off('location');
  else if (l === 'granted' && card.perms.location) geoOn(token);
  return fresh;
}
