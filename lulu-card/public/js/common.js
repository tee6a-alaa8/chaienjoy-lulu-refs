// أدوات مشتركة لكل الصفحات
import { patternDataUrl, cloudPatternDataUrl, sealCupSvg, moonRingSvg, BRAND_ICONS } from './art.js';
import { charImgPath, MAKER } from '/shared/program.js';

document.documentElement.style.setProperty('--pattern', patternDataUrl('#FFF8EE', 0.07));
document.documentElement.style.setProperty('--clouds', cloudPatternDataUrl('#E9B44C', 0.2));

export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export class ApiError extends Error {
  constructor(status, body) { super(body?.message || 'صار خطأ، جرّب مرة ثانية'); this.status = status; this.body = body || {}; }
}

export async function api(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body ? { 'content-type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
      credentials: 'same-origin',
    });
  } catch {
    throw new ApiError(0, { error: 'offline', message: 'ماكو إنترنت، تأكد من الاتصال وجرّب مرة ثانية' });
  }
  const data = res.headers.get('content-type')?.includes('json') ? await res.json() : null;
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}

let toastTimer;
export function toast(msg, kind = '') {
  let el = $('#toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; el.setAttribute('role', 'status'); }
  // إذا أكو حوار مفتوح، التنبيه يطلع فوقه (مو وراه)
  const host = document.querySelector('dialog[open]') || document.body;
  if (el.parentNode !== host) host.append(el);
  el.className = `toast ${kind}`;
  el.textContent = msg;
  requestAnimationFrame(() => el.classList.add('show'));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
}

// تواريخ بالعربي العراقي وبأرقام لاتينية (مثل منشورات الحساب)
const dateFmt = new Intl.DateTimeFormat('ar-IQ-u-nu-latn', { day: 'numeric', month: 'long', timeZone: 'Asia/Baghdad' });
const dateTimeFmt = new Intl.DateTimeFormat('ar-IQ-u-nu-latn', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Baghdad' });
export const fmtDate = (iso) => (iso ? dateFmt.format(new Date(iso)) : '');
export const fmtDateTime = (iso) => (iso ? dateTimeFmt.format(new Date(iso)) : '');

const rtf = new Intl.RelativeTimeFormat('ar-u-nu-latn', { numeric: 'auto' });
export function relTime(iso) {
  if (!iso) return 'ولا مرة';
  const s = Math.min(0, (Date.parse(iso) - Date.now()) / 1000);
  const a = Math.abs(s);
  if (a < 60) return 'هسه';
  if (a < 3600) return rtf.format(Math.round(s / 60), 'minute');
  if (a < 86400) return rtf.format(Math.round(s / 3600), 'hour');
  if (a < 86400 * 30) return rtf.format(Math.round(s / 86400), 'day');
  return fmtDate(iso);
}

// العدد ويا المعدود: 1 زبون، 2 زبونين، 3-10 زبائن، 11+ زبون
export function plural(n, [one, two, few, many]) {
  if (n === 1) return `${one} واحد`;
  if (n === 2) return two;
  if (n >= 3 && n <= 10) return `${n} ${few}`;
  return `${n} ${many}`;
}
export const customersN = (n) => plural(n, ['زبون', 'زبونين', 'زبائن', 'زبون']);
export const visitsN = (n) => (n === 0 ? 'ولا زيارة' : plural(n, ['زيارة', 'زيارتين', 'زيارات', 'زيارة']));

export const MONTHS = ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'];
export function fmtBirthday(md) {
  if (!md) return '';
  const [m, d] = md.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]}`;
}

export const isIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

// تأكيد بسيط بحوار مخصص
export function confirmDialog(title, text, { ok = 'إي، أكيد', cancel = 'لا' } = {}) {
  return new Promise((resolve) => {
    const d = document.createElement('dialog');
    d.innerHTML = `<h2>${esc(title)}</h2><p class="muted">${esc(text)}</p>
      <div class="row" style="margin-top:14px"><button class="btn" value="ok">${esc(ok)}</button><button class="btn ghost" value="no">${esc(cancel)}</button></div>`;
    document.body.append(d);
    d.addEventListener('click', (e) => { const v = e.target.closest('button')?.value; if (v) { d.close(v); } });
    d.addEventListener('close', () => { resolve(d.returnValue === 'ok'); d.remove(); });
    d.showModal();
  });
}

export function confetti(container = document.body) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const colors = ['#FFC46B', '#F07A8C', '#FFF8EE', '#A4471B'];
  const layer = document.createElement('div');
  layer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:60;overflow:hidden';
  for (let i = 0; i < 70; i++) {
    const p = document.createElement('i');
    const x = Math.random() * 100; const d = 1.6 + Math.random() * 1.4; const r = Math.random() * 360;
    p.style.cssText = `position:absolute;top:-12px;left:${x}%;width:8px;height:12px;border-radius:2px;background:${colors[i % 4]};transform:rotate(${r}deg);animation:fall ${d}s ${Math.random() * 0.5}s ease-in forwards`;
    layer.append(p);
  }
  if (!document.getElementById('fallkf')) {
    const st = document.createElement('style'); st.id = 'fallkf';
    st.textContent = '@keyframes fall{to{transform:translateY(105vh) rotate(720deg);opacity:.9}}';
    document.head.append(st);
  }
  container.append(layer);
  setTimeout(() => layer.remove(), 3500);
}

// ===================== النسخة الثانية =====================
// صيغة الكلام حسب الزبون: g('تعال', 'تعالي')
export const gx = (gender) => (m, f) => (gender === 'f' ? f : m);

// صور تجي من السيرفر (QR والصور الشخصية). النسخة التجريبية تبدلها بصور تنولد بالمتصفح
export const apiImg = (path) => (globalThis.LULU_API_IMG ? globalThis.LULU_API_IMG(path) : path);
// الشخصية بطورها (0 = البداية … 4 = الإمبراطور/الإمبراطورة)
export const charImg = (key, stage = 0) => charImgPath(key, stage);

// مصدر صورة الكارت: شخصية من عائلة لولو أو صورة الزبون (أو صورته بالطابع الصيني)
export function avatarSrc(avatar, token) {
  if (!avatar || avatar.kind === 'char') return charImg(avatar?.key || 'lulu', avatar?.stage || 0);
  if (!token) return charImg('lulu');
  return apiImg(`/api/card/${encodeURIComponent(token)}/photo/${avatar.kind === 'styled' ? 'styled' : 'photo'}.jpg?v=${avatar.v || ''}`);
}

// الصورة داخل البوابة القمرية الذهبية
export function moonHtml(src, { size = 96, alt = '' } = {}) {
  return `<div class="moon" style="width:${size}px"><div class="face"><img src="${esc(src)}" alt="${esc(alt)}" width="${size}" height="${size}"></div>${moonRingSvg(size)}</div>`;
}

// الأختام: per كوب (تتعبى من اليمين)، وبعدها الكوب المجاني بعمود لوحده
// كل ختم عليه رمز من رموز CHA i ENJOY، والكوب الجاي يتعبى بالنقاط (fill من 0 إلى 1)
export function sealsHtml(stamps, per, rewards = 0, { pop = -1, fill = 0 } = {}) {
  const cols = per <= 6 ? per : Math.ceil(per / 2);
  let cups = '';
  for (let i = 0; i < per; i++) {
    const state = i < stamps ? 'full' : i === stamps ? 'next' : 'empty';
    const label = i < stamps ? `ختم ${i + 1}` : i === stamps && fill > 0 ? `الختم ${i + 1}: النقاط معبّية ${Math.round(fill * 100)}٪ منه` : `مكان ختم ${i + 1}`;
    cups += `<div class="cup${i === pop ? ' pop' : ''}" role="img" aria-label="${label}">${sealCupSvg(state, 40, { icon: BRAND_ICONS[i % 4], fill: state === 'next' ? fill : 0 })}</div>`;
  }
  const ready = rewards > 0;
  return `<div class="seals"><div class="grid" style="--cols:${cols}">${cups}</div>
    <div class="gift" role="img" aria-label="${ready ? 'الكوب المجاني جاهز' : `بعد ${per} أختام: كوب مجاني`}"><div class="cup">${sealCupSvg(ready ? 'ready' : 'gift', 42)}</div>
    <small>${ready ? 'جاهز 🎉' : 'الكوب<br>المجاني'}</small></div></div>`;
}

// تصغير صورة من الموبايل: مربعة من النص، JPEG، حتى ترتفع بسرعة
export async function resizeImage(file, size = 640) {
  if (!file || !/^image\//.test(file.type)) throw new Error('اختار صورة (JPEG أو PNG)');
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('ما گدرنا نقرا الصورة')); i.src = url; });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    if (side < 96) throw new Error('الصورة صغيرة كلش');
    const c = document.createElement('canvas'); c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#FFF8EE'; ctx.fillRect(0, 0, size, size);
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2.6, side, side, 0, 0, size, size);
    return c.toDataURL('image/jpeg', 0.86);
  } finally { URL.revokeObjectURL(url); }
}

export const isAndroid = () => /Android/i.test(navigator.userAgent);

// كارت واحد، كارتين، 3 كروت، 11 كارت
export const cardsWord = (n) => (n === 1 ? 'كارت واحد' : n === 2 ? 'كارتين' : n >= 3 && n <= 10 ? `${n} كروت` : `${n} كارت`);

// توقيع المصمم بأسفل كل صفحة
export const makerHtml = () => `<a class="maker" href="${esc(MAKER.url)}" target="_blank" rel="noopener" aria-label="تصميم وتطوير ${esc(MAKER.name)} على إنستغرام">
  <span>تصميم وتطوير</span> <b class="latin">${esc(MAKER.name)}</b> <span class="handle num">@${esc(MAKER.handle)}</span></a>`;
export function mountMaker(sel = 'footer.site') {
  const f = document.querySelector(sel);
  if (f && !f.querySelector('.maker')) f.insertAdjacentHTML('beforeend', `<div class="maker-row">${makerHtml()}</div>`);
}

// المسافة بالمتر بين نقطتين (حتى نعرف إذا الزبون قريب من المحل)
export function distanceM(a, b) {
  const R = 6371000; const rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat); const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// ===================== الإشعارات والموقع =====================
export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

// يطلب إذن الإشعارات (ويدعم Safari القديم اللي يرجع الجواب بـ callback). إذا رفض قبل، المتصفح يرجع denied بدون ما يسأل
export function askNotify() {
  if (!('Notification' in window)) return Promise.resolve('unsupported');
  if (Notification.permission === 'granted') return Promise.resolve('granted');
  return new Promise((res) => {
    try { const r = Notification.requestPermission(res); if (r?.then) r.then(res, () => res(Notification.permission)); } catch { res(Notification.permission); }
  });
}
// حالة إذن الإشعارات بدون ما نسأل (granted | denied | default | unsupported)
export async function notifyState() {
  if (!('Notification' in window)) return 'unsupported';
  try { const st = (await navigator.permissions.query({ name: 'notifications' })).state; return st === 'prompt' ? 'default' : st; } catch { return Notification.permission; }
}

// يطلب الإذنين بنفس لحظة الموافقة: لازم يصير من ضغطة الزبون حتى الموبايل يسأله «سماح»
export function requestPerms() {
  const notify = pushSupported() ? askNotify() : Promise.resolve('unsupported');
  const location = 'geolocation' in navigator
    ? new Promise((res) => navigator.geolocation.getCurrentPosition(() => res('granted'), (e) => res(e.code === 1 ? 'denied' : 'error'), { timeout: 20000, maximumAge: 600000 }))
    : Promise.resolve('unsupported');
  return Promise.all([notify, location]).then(([n, l]) => ({ notify: n, location: l }));
}

// حالة إذن الموقع بدون ما نسأل (granted | denied | prompt | unknown)
export async function geoState() {
  try { return (await navigator.permissions.query({ name: 'geolocation' })).state; } catch { return 'unknown'; }
}

// شلون يفعّلها الزبون بنفسه إذا الموبايل ما سأله أو رفض (حسب نوع الموبايل)
export function howToSteps(kind, gender) {
  const g = gx(gender);
  const ios = isIOS();
  const press = g('اضغط', 'اضغطي'); const pick = g('اختار', 'اختاري'); const open = g('افتح', 'افتحي'); const back = g('ارجع', 'ارجعي');
  if (kind === 'notify') {
    if (ios && !isStandalone()) {
      return [
        `${open} رابط الكارت بـ Safari و${press} زر المشاركة <span aria-hidden="true">⎙</span> بالأسفل`,
        `${pick} «إضافة إلى الشاشة الرئيسية» ← «إضافة»`,
        `${open} الكارت من أيقونته بالشاشة الرئيسية، و${press} «${g('فعّل', 'فعّلي')}» يم الإشعارات ← «سماح»`,
      ];
    }
    if (ios) return [`${open} الإعدادات ← الإشعارات ← كارت الوفاء`, `${g('شغّل', 'شغّلي')} «السماح بالإشعارات»، وبعدها ${back} للكارت`];
    return [
      `${press} القفل 🔒 (أو ⋮) يم الرابط بأعلى الشاشة`,
      `${pick} «الأذونات» أو «إعدادات الموقع»`,
      `الإشعارات ← «سماح»، وبعدها ${back} للكارت`,
    ];
  }
  if (ios) {
    return [
      `${open} الإعدادات ← الخصوصية والأمان ← خدمات الموقع، و${g('تأكد', 'تأكدي')} إنها شغّالة`,
      `بنفس الصفحة: «مواقع Safari» ← «أثناء الاستخدام»`,
      `${back} للكارت و${press} «${g('فعّل', 'فعّلي')}» يم الموقع ← «سماح»`,
    ];
  }
  return [
    `${g('شغّل', 'شغّلي')} الموقع (GPS) من الإعدادات السريعة بأعلى الشاشة`,
    `${press} القفل 🔒 يم الرابط ← الأذونات ← الموقع ← «سماح»`,
    `${back} للكارت و${press} «${g('فعّل', 'فعّلي')}» يم الموقع`,
  ];
}
export const howToHtml = (kind, gender, { open = false } = {}) => `<details class="howto"${open ? ' open' : ''}><summary>شلون أفعّلها؟</summary>
  <ol>${howToSteps(kind, gender).map((s) => `<li>${s}</li>`).join('')}</ol></details>`;
