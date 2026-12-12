// أدوات مشتركة لكل الصفحات
import { cupSvg, patternDataUrl } from './art.js';

document.documentElement.style.setProperty('--pattern', patternDataUrl('#FFF8EE', 0.09));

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
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; el.setAttribute('role', 'status'); document.body.append(el); }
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

// صف الأكواب: الأختام المليانة + الفارغة (+ الكوب الجاي عليه قلب)
export function cupsHtml(stamps, per, { tone = 'dark', pop = -1 } = {}) {
  let html = '';
  for (let i = 0; i < per; i++) {
    const state = i < stamps ? 'full' : i === stamps ? 'next' : 'empty';
    const label = i < stamps ? `ختم ${i + 1}` : `مكان ختم ${i + 1}`;
    html += `<div class="cup${i === pop ? ' pop' : ''}" role="img" aria-label="${label}">${cupSvg(state, tone, 44)}</div>`;
  }
  return html;
}
export const cupCols = (per) => (per <= 6 ? per : Math.ceil(per / 2));

// نص "باقي كم"
export function leftText(left, rewardName) {
  if (left <= 0) return `${rewardName} جاهز`;
  if (left === 1) return `باقي ختم واحد على ${rewardName}`;
  if (left === 2) return `باقي ختمين على ${rewardName}`;
  return `باقي ${left} أختام على ${rewardName}`;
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
