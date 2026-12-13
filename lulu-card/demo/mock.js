// يشتغل بأول كل صفحة بالنسخة التجريبية: يبدّل طلبات /api بمحرك بالمتصفح، ويزيّف الإشعارات والتخزين.
// ثلاث حالات:
//  - host:  الصفحة الرئيسية للتجربة (فيها المحرك، وتجاوب الشاشات اللي جواها)
//  - frame: شاشة داخل الصفحة الرئيسية (اسم الإطار يبدي بـ lulu-)، ترسل طلباتها للصفحة الرئيسية
//  - local: صفحة انفتحت وحدها، فيها محركها الخاص
import QRCode from 'qrcode/lib/browser.js';
import { createEngine, stateFromSeed } from './engine.js';
import { patternDataUrl, cloudPatternDataUrl } from '../public/js/art.js';

/* global __SEED__ */
const STORE_KEY = 'lulu_demo_v2';
const isHost = window.LULU_HOST === true;
const isFrame = !isHost && window.name.startsWith('lulu-');
const page = location.pathname.split('/').pop() || 'index.html';

// ---------- تخزين احتياطي إذا المتصفح مانع localStorage ----------
function memoryStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k),
    clear: () => m.clear(), key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; },
  };
}
try { window.localStorage.getItem('x'); } catch {
  try { Object.defineProperty(window, 'localStorage', { value: memoryStorage(), configurable: true }); } catch { /* ignore */ }
}
const ls = (() => { try { window.localStorage.getItem('x'); return window.localStorage; } catch { return memoryStorage(); } })();

// ---------- إشعارات وهمية (حتى زر "فعّل الإشعارات" يشتغل بالتجربة) ----------
try {
  const fakeReg = {
    pushManager: {
      getSubscription: async () => null,
      subscribe: async () => ({ toJSON: () => ({ endpoint: `https://demo.invalid/push/${Math.random().toString(36).slice(2)}`, keys: { p256dh: 'demo', auth: 'demo' } }) }),
    },
  };
  Object.defineProperty(navigator, 'serviceWorker', { value: { register: async () => fakeReg, ready: Promise.resolve(fakeReg) }, configurable: true });
  if (!('PushManager' in window)) window.PushManager = function PushManager() {};
  window.Notification = {
    get permission() { return ls.getItem('lulu_demo_perm') || 'default'; },
    requestPermission: async () => { ls.setItem('lulu_demo_perm', 'granted'); return 'granted'; },
  };
  Object.defineProperty(navigator, 'standalone', { value: true, configurable: true });
} catch { /* ignore */ }

// ---------- رسالة صغيرة أسفل الشاشة ----------
function note(msg) {
  let el = document.getElementById('toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.setAttribute('role', 'status'); document.body.append(el); }
  el.className = 'toast'; el.textContent = msg;
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => el.classList.remove('show'), 3200);
}
window.print = () => note('بالنسخة الحقيقية ينطبع البوستر من هنا 🖨️');
// نافذة جديدة ما تنفتح داخل العارض: روابط الواتساب ننفتحها كرابط عادي، والباقي ملاحظة
window.open = (url) => {
  if (/^https:\/\/wa\.me\//.test(String(url))) {
    const a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; document.body.append(a); a.click(); a.remove();
    note('💬 ينفتح الواتساب والرسالة مكتوبة جاهزة');
  } else note('بالنسخة الحقيقية ينفتح هذا الرابط');
  return null;
};

// ---------- المحرك ----------
let engine = null;
const listeners = new Set();
function loadState() {
  try { const s = JSON.parse(ls.getItem(STORE_KEY)); if (s?.v === 2) return s; } catch { /* ignore */ }
  return stateFromSeed(__SEED__);
}
function saveState() { try { ls.setItem(STORE_KEY, JSON.stringify(engine.state)); } catch { /* ignore */ } }

if (isHost) {
  document.documentElement.style.setProperty('--pattern', patternDataUrl('#FFF8EE', 0.09));
  document.documentElement.style.setProperty('--clouds', cloudPatternDataUrl('#E9B44C', 0.2));
}

// تحويل الصورة "للطابع الصيني" بالتجربة: تأثير بسيط بالمتصفح (لون دافي، إطار أحمر وذهبي، ختم 茶).
// بالنسخة الحقيقية الذكاء الاصطناعي يرسم الصورة من جديد بالطابع الصيني.
async function demoStylize(dataUrl) {
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = dataUrl; });
  const size = 640; const c = document.createElement('canvas'); c.width = size; c.height = size;
  const x = c.getContext('2d');
  x.filter = 'sepia(.5) saturate(1.3) contrast(1.08) brightness(1.04)';
  x.drawImage(img, 0, 0, size, size);
  x.filter = 'none';
  const g = x.createRadialGradient(size / 2, size / 2, size * 0.28, size / 2, size / 2, size * 0.7);
  g.addColorStop(0, 'rgba(146,42,24,0)'); g.addColorStop(1, 'rgba(94,19,13,.78)');
  x.fillStyle = g; x.fillRect(0, 0, size, size);
  x.strokeStyle = '#E9B44C'; x.lineWidth = 12; x.beginPath(); x.arc(size / 2, size / 2, size / 2 - 16, 0, Math.PI * 2); x.stroke();
  x.lineWidth = 3; x.beginPath(); x.arc(size / 2, size / 2, size / 2 - 34, 0, Math.PI * 2); x.stroke();
  x.fillStyle = '#C8261E'; x.beginPath(); x.roundRect(size * 0.66, size * 0.66, 92, 92, 14); x.fill();
  x.fillStyle = '#FFF8EE'; x.font = 'bold 62px serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText('茶', size * 0.66 + 46, size * 0.66 + 50);
  return c.toDataURL('image/jpeg', 0.88);
}

if (isHost || !isFrame) {
  engine = createEngine(loadState(), {
    onNotify: (n) => listeners.forEach((fn) => fn({ type: 'notify', ...n })),
    stylize: demoStylize,
    baseUrl: new URL('./', location.href).href,
  });
}

const roleForPage = (name, file) => {
  if (name === 'lulu-staff') return 'cashier';
  if (name === 'lulu-admin') return 'owner';
  if (name === 'lulu-customer') return null;
  if (file === 'staff.html') return 'cashier';
  if (file === 'admin.html' || file === 'poster.html') return 'owner';
  return null;
};

async function localHandle(method, path, body, role, from) {
  const [status, data] = await engine.handle(method, path, body, role);
  const changed = method !== 'GET' && status < 400;
  if (changed) saveState();
  listeners.forEach((fn) => fn({ type: 'request', changed, path, method, status, data, from }));
  return [status, data];
}

// طلبات الشاشات اللي جوه الصفحة الرئيسية
let seq = 0;
const pending = new Map();
function remoteHandle(method, path, body, role) {
  return new Promise((resolve) => {
    const id = ++seq;
    pending.set(id, resolve);
    window.parent.postMessage({ lulu: 'req', id, method, path, body, role }, '*');
    setTimeout(() => { if (pending.has(id)) { pending.delete(id); resolve([0, null]); } }, 8000);
  });
}

window.addEventListener('message', (e) => {
  const m = e.data;
  if (!m || typeof m !== 'object' || !m.lulu) return;
  if (isFrame && e.source === window.parent) {
    if (m.lulu === 'res' && pending.has(m.id)) { pending.get(m.id)([m.status, m.data]); pending.delete(m.id); }
    if (m.lulu === 'changed') document.dispatchEvent(new Event('visibilitychange'));
    if (m.lulu === 'theme') document.documentElement.style.colorScheme = m.value || '';
    if (m.lulu === 'fill') {
      const input = document.getElementById('code'); const form = document.getElementById('codeForm');
      if (input && form) { input.value = m.code; form.requestSubmit(); }
    }
  }
});

// الصفحة الرئيسية تجاوب طلبات الشاشات
window.LuluDemo = {
  isHost,
  engine,
  on: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
  serve(frames) {
    window.addEventListener('message', async (e) => {
      const m = e.data;
      if (!m || m.lulu !== 'req') return;
      const from = frames.find((f) => f.contentWindow === e.source);
      if (!from) return;
      const [status, data] = await localHandle(m.method, m.path, m.body, m.role, from.name);
      e.source.postMessage({ lulu: 'res', id: m.id, status, data }, '*');
    });
  },
  reset() {
    for (const k of [STORE_KEY, 'lulu_card', 'lulu_demo_perm']) { try { ls.removeItem(k); } catch { /* ignore */ } }
    location.reload();
  },
};

// ---------- fetch ----------
const realFetch = window.fetch?.bind(window);
window.fetch = async (input, init = {}) => {
  const url = typeof input === 'string' ? input : input.url;
  const path = new URL(url, location.href).pathname;
  const i = path.indexOf('/api/');
  if (i < 0) return realFetch(input, init);
  const apiPath = path.slice(i) + (new URL(url, location.href).search || '');
  const method = (init.method || 'GET').toUpperCase();
  const body = init.body ? JSON.parse(init.body) : undefined;
  const role = roleForPage(window.name, page);
  const [status, data] = isFrame ? await remoteHandle(method, apiPath, body, role) : await localHandle(method, apiPath, body, role, page);
  if (!status) throw new TypeError('demo host not reachable');
  if (status === 200 && /\/photo\/stylize$/.test(path)) setTimeout(() => note('بالتجربة هذا تأثير بسيط. بالنسخة الحقيقية الذكاء الاصطناعي يرسم الصورة بالطابع الصيني 🏮'), 400);
  await new Promise((r) => setTimeout(r, 60));
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });
};

// ---------- صور من /api (QR والصور الشخصية): بالسيرفر تجي كملفات، هنا تنولد بالمتصفح ----------
// الصفحات تبني روابط الصور بـ apiImg(): هنا تصير صورة شفافة مؤقتة (بدون طلب للشبكة) لحد ما تتبدل
window.LULU_API_IMG = (p) => `data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7#${p}`;
const QR_OPTS = { margin: 1, errorCorrectionLevel: 'M', color: { dark: '#4A2A17', light: '#FFFFFF' }, width: 360 };
const ask = async (path, role = null) => (isFrame ? remoteHandle('GET', path, undefined, role) : engine.handle('GET', path, undefined, role));
async function qrFor(src) {
  let m = src.match(/api\/card\/([^/]+)\/qr\.svg/);
  if (m) {
    const [, data] = await ask(`/api/card/${m[1]}`);
    return data?.card ? QRCode.toDataURL(data.card.code, QR_OPTS) : null;
  }
  m = src.match(/api\/card\/([^/]+)\/photo\/(photo|styled)\.jpg/);
  if (m) { const [, data] = await ask(`/api/card/${m[1]}/photo/${m[2]}.jpg`); return data?.dataUrl || null; }
  m = src.match(/api\/staff\/card\/([^/]+)\/photo\.jpg/);
  if (m) { const [, data] = await ask(`/api/staff/card/${m[1]}/photo.jpg`, roleForPage(window.name, page)); return data?.dataUrl || null; }
  if (/api\/qr\/join\.svg/.test(src)) return QRCode.toDataURL(new URL('index.html', location.href).href, QR_OPTS);
  return null;
}
function patchImages(root = document) {
  for (const img of root.querySelectorAll?.('img[src*="api/"]') || []) {
    const src = img.getAttribute('src');
    img.removeAttribute('src');
    qrFor(src).then((d) => { if (d) img.src = d; }).catch(() => {});
  }
}
new MutationObserver((list) => {
  for (const r of list) for (const n of r.addedNodes) if (n.nodeType === 1) { if (n.matches('img[src*="api/"]')) patchImages(n.parentNode); else patchImages(n); }
}).observe(document.documentElement, { childList: true, subtree: true });

// روابط ما تشتغل بالتجربة
document.addEventListener('click', (e) => {
  const a = e.target.closest?.('a[href]'); if (!a) return;
  const href = a.getAttribute('href');
  if (/api\/admin\/export\.csv/.test(href)) { e.preventDefault(); note('بالنسخة الحقيقية ينزل ملف Excel (CSV) بكل الزبائن 📄'); }
  if (/wallet\/pass\//.test(href)) { e.preventDefault(); note('بالنسخة الحقيقية الكارت ينضاف لـ Apple Wallet، وتوصل عليه الإشعارات وتذكير القرب من المحل'); }
  if (/wallet\/google\//.test(href)) { e.preventDefault(); note('بالنسخة الحقيقية الكارت ينضاف لـ Google Wallet بالأندرويد'); }
  if (href === 'join.html' && isFrame && window.name !== 'lulu-customer') { e.preventDefault(); }
}, true);
