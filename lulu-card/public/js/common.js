// أدوات مشتركة لكل الصفحات
import { patternDataUrl, cloudPatternDataUrl, sealCupSvg, moonRingSvg, BRAND_ICONS } from './art.js';
import { charImgPath, MAKER } from '/shared/program.js';

document.documentElement.style.setProperty('--pattern', patternDataUrl('#FFF8EE', 0.07));
document.documentElement.style.setProperty('--clouds', cloudPatternDataUrl('#E9B44C', 0.2));

export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export class ApiError extends Error {
  constructor(status, body) { super(body?.message || 'صار خطأ، جرّبوا مرة ثانية'); this.status = status; this.body = body || {}; }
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
    throw new ApiError(0, { error: 'offline', message: 'ماكو إنترنت، تأكدوا من الاتصال وجرّبوا مرة ثانية' });
  }
  const data = res.headers.get('content-type')?.includes('json') ? await res.json() : null;
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}

let toastTimer;
// الانتقال الناعم بين الصفحات ممكن ينقطع (الشاشة دارت أو الصفحة الثانية ما تدعمه): عادي، مو خطأ
for (const ev of ['pageswap', 'pagereveal']) window.addEventListener(ev, (e) => { for (const k of ['ready', 'finished', 'updateCallbackDone']) e.viewTransition?.[k]?.catch(() => {}); });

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
export function fmtBirthday(md, year) {
  if (!md) return '';
  const [m, d] = md.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]}${year ? ` ${year}` : ''}`;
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
// الشخصية كاملة (من الراس للرجل) بنفس الطور
export const fullCharImg = (key, stage = 0) => charImgPath(key, stage).replace(/\/([^/]+)$/, '/full/$1');
// شخصية كاملة ثلاثية الأبعاد صغيرة، للكاشير ولوحة صاحب المحل
export function figureHtml(key, stage = 0, { h = 120 } = {}) {
  return `<span class="fig3d" style="height:${h}px"><img src="${esc(fullCharImg(key, stage))}" data-fb="${esc(charImg(key, stage))}" alt="" height="${h}" loading="lazy"></span>`;
}
// إذا صورة كاملة ما موجودة، نرجع لصورة الشخصية العادية بدل صورة مكسورة
if (typeof document !== 'undefined') {
  document.addEventListener('error', (e) => {
    const im = e.target;
    if (im?.tagName !== 'IMG' || !im.dataset?.fb || im.src.endsWith(im.dataset.fb)) return;
    im.closest('.xfull')?.classList.remove('xfull');
    im.closest('.fig3d')?.classList.add('fbk');
    im.src = im.dataset.fb;
  }, true);
}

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
  if (!file || !/^image\//.test(file.type)) throw new Error('الصورة لازم تكون JPEG أو PNG');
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

// توقيع المصمم بأسفل كل صفحة، وتحته رقم الإصدار ووقت نزوله
const IG = '<svg viewBox="0 0 24 24" width="11" height="11" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.4" cy="6.6" r="1.3" fill="currentColor"/></svg>';
export const makerHtml = () => `<div class="maker">
  <span class="maker-k">تصميم وتطوير</span>
  <span class="maker-n" lang="en" dir="ltr">${esc(MAKER.name)}</span>
  <a class="maker-h" href="${esc(MAKER.url)}" target="_blank" rel="noopener" dir="ltr" aria-label="إنستغرام ${esc(MAKER.name)}: @${esc(MAKER.handle)}">${IG}@${esc(MAKER.handle)}</a>
  <span class="maker-v" hidden></span></div>`;
export function mountMaker(sel = 'footer.site') {
  const f = document.querySelector(sel);
  if (f && !f.querySelector('.maker')) f.insertAdjacentHTML('beforeend', `<div class="maker-row">${makerHtml()}</div>`);
  watchVersion();
}

// ---------- الإصدار: نعرضه، ونعرف إذا نزلت نسخة جديدة والصفحة بعدها مفتوحة ----------
const verFmt = new Intl.DateTimeFormat('ar-IQ-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Baghdad' });
export const versionText = (v) => `الإصدار ${v.version} · نزل ${verFmt.format(new Date(v.builtAt))}`;
let bootVersion = null;
let watching = false;
const fetchVersion = () => api('/version').catch(() => null);
function fillVersion(v) {
  for (const el of document.querySelectorAll('.maker-v')) {
    el.textContent = versionText(v);
    el.title = v.commit ? `${v.version} · ${v.commit}` : v.version;
    el.hidden = false;
  }
}
// ---------- الكيبورد: أي رسم بالخلفية ما لازم يمسح الخانة اللي ينكتب بيها ----------
export const EDITABLE = 'textarea, select, input:not([type=radio]):not([type=checkbox]):not([type=button]):not([type=file]):not([type=range])';
export const typingIn = (root) => { const a = document.activeElement; return Boolean(a && root?.contains(a) && a.matches(EDITABLE)); };
let pressing = false;
document.addEventListener('pointerdown', () => { pressing = true; }, true);
document.addEventListener('touchstart', () => { }, { passive: true }); // الآيفون ما يشغّل شكل «مضغوط» للأزرار بدونها
for (const ev of ['pointerup', 'pointercancel']) document.addEventListener(ev, () => { setTimeout(() => { pressing = false; }, 80); }, true);
// soft(): يرسم هسه إذا محد يكتب، وإلا ينتظر لحد ما يخلص الكتابة (والضغطة، حتى الزر ما يختفي من تحت الإصبع)
export function keepTyping(rootOf, draw) {
  let args = null; let timer;
  const flush = () => {
    clearTimeout(timer); if (!args) return;
    const root = rootOf(); if (typingIn(root) || pressing || root?.querySelector('[data-sending]')) { timer = setTimeout(flush, 300); return; }
    const a = args; args = null; draw(...a);
  };
  const soft = (...a) => { if (!typingIn(rootOf())) { args = null; draw(...a); return true; } args = a; clearTimeout(timer); timer = setTimeout(flush, 300); return false; };
  soft.done = () => { args = null; clearTimeout(timer); }; // انرسمت الصفحة من ضغطة الزبون نفسه
  return soft;
}

// الزبون كاتب شي وما دزه؟ ما نعيد تحميل الصفحة عليه
const typing = () => typingIn(document.body) || [...document.querySelectorAll('textarea, input[type="text"], input[type="tel"], input:not([type])')]
  .some((e) => e.value && e.value !== e.defaultValue);
// «شنو الجديد»: مرة وحدة لكل نسخة، للزبون اللي فات قبل. أول زيارة بس نسجل النسخة بدون ما نزعجه
function showWhatsNew(v) {
  const w = v.whatsNew; if (!w || !document.querySelector('#app') || document.querySelector('dialog.newdlg')) return;
  let seen = null;
  try { seen = localStorage.getItem('lulu_seen_news'); localStorage.setItem('lulu_seen_news', w.version); } catch { return; }
  if (seen === null || seen === w.version) return;
  const d = document.createElement('dialog'); d.className = 'newdlg';
  d.innerHTML = `<form method="dialog" class="stack"><h2>${esc(w.title)}</h2><ul>${w.items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul><button class="btn block" value="ok">تمام، يلا 💛</button></form>`;
  document.body.append(d); d.addEventListener('close', () => d.remove()); d.showModal();
}
function showUpdateBar(v) {
  if (document.querySelector('.updbar')) return;
  const bar = document.createElement('div');
  bar.className = 'updbar';
  bar.setAttribute('role', 'status');
  bar.innerHTML = `<span>✨ ${esc(v.whatsNew?.title || 'نزلت نسخة جديدة')} (الإصدار ${esc(v.version)})</span><button type="button" class="btn small">حدّثوا وشوفوا الجديد</button>`;
  bar.querySelector('button').addEventListener('click', () => location.reload());
  document.body.append(bar);
}
async function checkVersion(reloadIfIdle) {
  if (!bootVersion || document.visibilityState !== 'visible') return;
  const v = await fetchVersion();
  if (!v || v.id === bootVersion) return;
  if (reloadIfIdle && !typing()) location.reload();
  else showUpdateBar(v);
}
export function watchVersion() {
  if (watching) return;
  watching = true;
  fetchVersion().then((v) => { if (v) { bootVersion = v.id; fillVersion(v); showWhatsNew(v); } });
  // رجع للصفحة (من الخلفية أو من تطبيق ثاني): إذا نزلت نسخة جديدة نحمّلها
  document.addEventListener('visibilitychange', () => checkVersion(true));
  // صفحات تبقى مفتوحة طويلاً (الكاشير وصاحب المحل): نفحص كل 10 دقايق ونطلع شريط "حدّث"
  setInterval(() => checkVersion(false), 600000);
}

// المسافة بالمتر بين نقطتين (حتى نعرف إذا الزبون قريب من المحل)
export function distanceM(a, b) {
  const R = 6371000; const rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat); const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// ===================== الإشعارات والموقع والكاميرا =====================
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

// الكاميرا ما تنطلب بالتسجيل: الموبايل يسأل عنها بس إذا الزبون ضغط «صوّر»
export const cameraSupported = () => Boolean(navigator.mediaDevices?.getUserMedia);

// يطلب الإشعارات والموقع بنفس لحظة الموافقة: لازم يصير من ضغطة الزبون حتى الموبايل يسأله «سماح»
export function requestPerms() {
  const notify = pushSupported() ? askNotify() : Promise.resolve('unsupported');
  const location = 'geolocation' in navigator
    ? new Promise((res) => navigator.geolocation.getCurrentPosition(() => res('granted'), (e) => res(e.code === 1 ? 'denied' : 'error'), { timeout: 20000, maximumAge: 600000 }))
    : Promise.resolve('unsupported');
  return Promise.all([notify, location]).then(([n, l]) => ({ notify: n, location: l }));
}

// تصوير مباشر بالكاميرا الأمامية: يرجع صورة مربعة (data URL) أو null إذا لغى
export function takePhoto(gender, size = 640) {
  const g = gx(gender);
  return new Promise((resolve) => {
    if (!cameraSupported()) { resolve(null); return; }
    let stream = null; let facing = 'user';
    const d = document.createElement('dialog');
    d.className = 'cam';
    d.innerHTML = `<h2>📷 ${g('صوّر صورتك للكارت', 'صوّري صورتچ للكارت')}</h2>
      <div class="cam-view"><video playsinline muted autoplay></video><span class="cam-ring" aria-hidden="true"></span><p class="cam-msg" role="status">لحظة، دا نفتح الكاميرا…</p></div>
      <p class="muted cam-tip">${g('خلّي وجهك بنص الدائرة وبمكان بيه ضوه', 'خلّي وجهچ بنص الدائرة وبمكان بيه ضوه')}</p>
      <div class="row cam-btns"><button class="btn" type="button" data-cam="shot" disabled>📸 ${g('صوّر', 'صوّري')}</button>
      <button class="btn ghost small" type="button" data-cam="flip" aria-label="بدّل الكاميرا">🔄</button>
      <button class="btn ghost small" type="button" data-cam="no">إلغاء</button></div>`;
    document.body.append(d);
    const video = d.querySelector('video'); const msg = d.querySelector('.cam-msg'); const shot = d.querySelector('[data-cam="shot"]');
    const stop = () => { stream?.getTracks().forEach((t) => t.stop()); stream = null; };
    const start = async () => {
      stop(); shot.disabled = true; msg.hidden = false; msg.textContent = 'لحظة، دا نفتح الكاميرا…';
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false });
        video.srcObject = stream; video.classList.toggle('mirror', facing === 'user');
        await video.play().catch(() => {});
        msg.hidden = true; shot.disabled = false;
      } catch (e) {
        msg.innerHTML = e?.name === 'NotAllowedError'
          ? `الكاميرا مسكّرة. ${howToHtml('camera', gender, { open: true })}`
          : 'ما گدرنا نفتح الكاميرا. تگدرون تختارون صورة من المعرض.';
      }
    };
    let result = null;
    d.addEventListener('click', (e) => {
      const k = e.target.closest('[data-cam]')?.dataset.cam; if (!k) return;
      if (k === 'flip') { facing = facing === 'user' ? 'environment' : 'user'; start(); return; }
      if (k === 'shot') {
        const w = video.videoWidth; const h = video.videoHeight; if (!w || !h) return;
        const side = Math.min(w, h);
        const c = document.createElement('canvas'); c.width = size; c.height = size;
        const ctx = c.getContext('2d');
        if (facing === 'user') { ctx.translate(size, 0); ctx.scale(-1, 1); } // نفس اللي شافه بالمراية
        ctx.drawImage(video, (w - side) / 2, (h - side) / 2, side, side, 0, 0, size, size);
        result = c.toDataURL('image/jpeg', 0.86);
      }
      d.close();
    });
    d.addEventListener('close', () => { stop(); d.remove(); resolve(result); });
    d.showModal();
    start();
  });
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
        `${open} رابط الكارت بـ Safari و${press} أيقونة القائمة <b aria-hidden="true">≡</b> داخل شريط العنوان (بالإصدارات الأقدم: زر المشاركة <span aria-hidden="true">⎙</span> مباشرةً)`,
        `${pick} «مشاركة» ← «عرض المزيد» ← «إضافة إلى الشاشة الرئيسية»، وخلّي «فتح كتطبيق ويب» شغّال ← «إضافة» <span class="muted small" dir="ltr">(Share → View More → Add to Home Screen → Add)</span>`,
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
  if (kind === 'camera') {
    if (ios) {
      return [
        `${press} «aA» يم الرابط بأعلى Safari ← «إعدادات موقع الويب»`,
        `الكاميرا ← «سماح»`,
        `${back} للكارت و${press} «${g('صوّر', 'صوّري')}» مرة ثانية`,
      ];
    }
    return [
      `${press} القفل 🔒 (أو ⋮) يم الرابط بأعلى الشاشة`,
      `${pick} «الأذونات» ← الكاميرا ← «سماح»`,
      `${back} للكارت و${press} «${g('صوّر', 'صوّري')}» مرة ثانية`,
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

// ---------- تنبيه الرسائل الجديدة للكاشير وصاحب المحل: نغمة + اهتزاز + إشعار حتى والصفحة مغلقة ----------
let audioCtx = null;
// المتصفح يمنع الصوت لحد ما المستخدم يلمس الشاشة: نجهّز الصوت عند أول لمسة
export function primeAudio() {
  const go = () => { try { const C = window.AudioContext || window.webkitAudioContext; if (C) { audioCtx ||= new C(); audioCtx.resume?.(); } } catch { /* بدون صوت */ } };
  ['pointerdown', 'keydown', 'touchstart'].forEach((ev) => document.addEventListener(ev, go, { once: true, passive: true }));
}
export function chime() {
  try {
    navigator.vibrate?.([200, 90, 200]);
    if (!audioCtx) return;
    audioCtx.resume?.();
    const t = audioCtx.currentTime;
    [[784, 0], [988, 0.17], [1319, 0.34], [1568, 0.52]].forEach(([f, d]) => {
      const o = audioCtx.createOscillator(); const g = audioCtx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.4, t + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.55);
      o.connect(g); g.connect(audioCtx.destination); o.start(t + d); o.stop(t + d + 0.6);
    });
  } catch { /* بدون صوت */ }
}
const b64Bytes = (b64) => { const s = atob(String(b64).replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(String(b64).length / 4) * 4, '=')); return Uint8Array.from(s, (c) => c.charCodeAt(0)); };
// يفعّل إشعارات الرسائل على هذا الجهاز (لازم من ضغطة زر)
export async function enableStaffPush(vapidPublicKey) {
  if (!pushSupported()) return { ok: false, reason: isIOS() && !isStandalone() ? 'ios-install' : 'unsupported' };
  const perm = await askNotify();
  if (perm !== 'granted') return { ok: false, reason: perm === 'denied' ? 'denied' : 'dismissed' };
  await navigator.serviceWorker.register('/sw.js');
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64Bytes(vapidPublicKey) });
  await api('/staff/push', { method: 'POST', body: { subscription: sub.toJSON() } });
  return { ok: true };
}
