// نوع الموبايل والمتصفح: حتى كل زبون يشوف الخطوات اللي تخص موبايله هو
import { isIOS, isStandalone } from './common.js';

const UA = navigator.userAgent;
export const android = /Android/i.test(UA);
// متصفح جوّه تطبيق ثاني (الانستا، فيسبوك، سناب، تيك توك): ما بيه إشعارات ولا «إضافة للشاشة»
export const inApp = /Instagram|FBAN|FBAV|FB_IAB|FBIOS|Snapchat|musical_ly|TikTok|BytedanceWebview|Line\/|; wv\)/i.test(UA);
export const browser = /SamsungBrowser/i.test(UA) ? 'samsung' : /Firefox|FxiOS/i.test(UA) ? 'firefox' : /EdgA|EdgiOS/i.test(UA) ? 'edge' : /OPR\/|OPT\//i.test(UA) ? 'opera' : /CriOS/i.test(UA) ? 'ios-chrome' : isIOS() ? 'safari' : 'chrome';
export const outName = () => (isIOS() ? 'Safari' : 'Chrome');

// يطلع من متصفح الانستا لمتصفح الموبايل بضغطة. الأندرويد: رابط يفتح Chrome مباشرة. الآيفون: رابط يفتح Safari (iOS 17 وفوگ)
export function outsideUrl(url = location.href) {
  const u = new URL(url, location.href); const rest = `${u.host}${u.pathname}${u.search}`;
  return isIOS() ? `x-safari-${u.href}` : `intent://${rest}#Intent;scheme=${u.protocol.replace(':', '')};package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(u.href)};end`;
}
export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* المتصفح القديم */ }
  const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch { /* ما سمح */ } t.remove(); return ok;
}
// تطبيق مثبت على الأندرويد: الأذونات من «معلومات التطبيق»، مو من قفل الرابط
export const installedAndroid = () => android && isStandalone();
