// أيقونة الكارت على شاشة الموبايل: زر واحد وقت التسجيل.
// الأندرويد: الموبايل نفسه يسأل «تثبيت؟» والزبون يوافق. الآيفون: Apple ما تسمح بزر، فنوريه 3 حركات بالصور.
import { esc, gx, isIOS, isStandalone, toast } from './common.js';
import { android, inApp } from './device.js';

const KEY = 'lulu_icon';
let ask = null; let changed = () => {};
const opened = () => isStandalone() && !globalThis.LULU_API_IMG; // بالنسخة التجريبية المتصفح يتصرف كأنه أيقونة
export const iconDone = () => { try { return opened() || localStorage.getItem(KEY) === '1'; } catch { return opened(); } };
export const iconOffer = () => (android || isIOS() || Boolean(ask)) && !iconDone();
export const canInstall = () => Boolean(ask);

function done(gender) {
  try { localStorage.setItem(KEY, '1'); } catch { /* تصفح خاص */ }
  ask = null; toast(gx(gender)('صارت أيقونة كارتك على شاشتك ✓', 'صارت أيقونة كارتچ على شاشتچ ✓'), 'ok'); changed();
}
export function watchIcon(onChange, gender) {
  changed = onChange;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ask = e; changed(); });
  window.addEventListener('appinstalled', () => { if (!iconDone()) done(gender()); });
}

const S = 'fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"';
const P = {
  share: `<svg viewBox="0 0 24 24" ${S} aria-hidden="true"><path d="M12 15V3.4M8.2 7 12 3.2 15.8 7M7 10.6H6a1.6 1.6 0 0 0-1.6 1.6v7A1.6 1.6 0 0 0 6 20.8h12a1.6 1.6 0 0 0 1.6-1.6v-7a1.6 1.6 0 0 0-1.6-1.6h-1"/></svg>`,
  dots: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>`,
  plus: `<svg viewBox="0 0 24 24" ${S} aria-hidden="true"><rect x="3.6" y="3.6" width="16.8" height="16.8" rx="4.4"/><path d="M12 8.2v7.6M8.2 12h7.6"/></svg>`,
  ok: `<svg viewBox="0 0 24 24" ${S} aria-hidden="true"><path d="m5 12.6 4.6 4.6L19.4 7.4"/></svg>`,
};
export function iconSteps(gender) {
  const g = gx(gender); const press = g('اضغط', 'اضغطي'); const pick = g('اختار', 'اختاري');
  return isIOS() ? [
    ['share', `${press} زر المشاركة`, 'تحت الشاشة، أو من ≡ داخل شريط العنوان'],
    ['plus', `${pick} «إضافة إلى الشاشة الرئيسية»`, 'إذا ما طلعت، من «عرض المزيد»'],
    ['ok', `${press} «إضافة»`, g('وتلگى الأيقونة على شاشتك', 'وتلگين الأيقونة على شاشتچ')],
  ] : [
    ['dots', `${press} ⋮ بأعلى المتصفح`, ''],
    ['plus', `${pick} «إضافة إلى الشاشة الرئيسية»`, 'أو «تثبيت التطبيق»'],
    ['ok', `${press} «تثبيت»`, g('وتلگى الأيقونة على شاشتك', 'وتلگين الأيقونة على شاشتچ')],
  ];
}
// يرجع صح إذا الزبون گال «ضفتها»
function guide(gender, unlock) {
  if (document.querySelector('dialog.icg')) return Promise.resolve(false);
  const g = gx(gender); const d = document.createElement('dialog'); d.className = 'icg'; d.setAttribute('aria-labelledby', 'icgT');
  d.innerHTML = `<div class="scr" aria-hidden="true">${'<i></i>'.repeat(5)}<b><img src="icons/icon-192.png" alt="" width="64" height="64"><small>كارت الوفاء</small></b>${'<i></i>'.repeat(2)}</div>
    <h2 id="icgT" tabindex="-1" autofocus>${g('كارتك أيقونة على شاشتك', 'كارتچ أيقونة على شاشتچ')}</h2>
    ${inApp ? `<p class="warn">${g('افتح', 'افتحي')} الرابط بـ ${isIOS() ? 'Safari' : 'Chrome'} أول، حتى تطلع هاي الخيارات</p>` : `<p>${unlock ? g('ضيفها، وافتح كارتك منها، وهناك ينفتح كودك', 'ضيفيها، وافتحي كارتچ منها، وهناك ينفتح كودچ') : '3 حركات بس، ويفتح مثل أي تطبيق'}</p>`}
    <ol>${iconSteps(gender).map(([k, t, s]) => `<li><span>${P[k]}</span><div><b>${esc(t)}</b>${s ? `<small>${esc(s)}</small>` : ''}</div></li>`).join('')}</ol>
    <button type="button" class="btn gold block" value="ok">${g('ضفتها ✓', 'ضفتها ✓')}</button><button type="button" class="later" value="later">بعدين</button>`;
  document.body.append(d);
  let ok = false;
  d.addEventListener('click', (e) => { const v = e.target === d ? 'later' : e.target.closest('button')?.value; if (!v) return; ok = v === 'ok'; d.close(); if (ok && !iconDone()) done(gender); });
  d.showModal();
  return new Promise((res) => d.addEventListener('close', () => { d.remove(); res(ok); }));
}
// ضغطة الزبون: الأندرويد يطلعله سؤال الموبايل، والباقي يشوف الحركات
export async function addIcon(gender, { unlock = false, steps = false } = {}) {
  if (steps) return guide(gender, unlock);
  // سؤال «تثبيت؟» ممكن يتأخر لحظة بعد فتح الصفحة
  for (let i = 0; !ask && android && !inApp && i < 12; i++) await new Promise((r) => setTimeout(r, 100));
  if (!ask) return guide(gender, unlock);
  const e = ask; ask = null;
  try { await e.prompt(); const r = await e.userChoice; if (r?.outcome === 'accepted') { if (!iconDone()) done(gender); return true; } changed(); return false; } catch { return guide(gender, unlock); }
}
