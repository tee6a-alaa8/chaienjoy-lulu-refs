// يشتغل بأول كل صفحة بالنسخة التجريبية: يبدّل طلبات /api بمحرك بالمتصفح، ويزيّف الإشعارات والتخزين.
// ثلاث حالات:
//  - host:  الصفحة الرئيسية للتجربة (فيها المحرك، وتجاوب الشاشات اللي جواها)
//  - frame: شاشة داخل الصفحة الرئيسية (اسم الإطار يبدي بـ lulu-)، ترسل طلباتها للصفحة الرئيسية
//  - local: صفحة انفتحت وحدها، فيها محركها الخاص
import QRCode from 'qrcode/lib/browser.js';
import { createEngine, stateFromSeed } from './engine.js';
import { patternDataUrl, cloudPatternDataUrl } from '../public/js/art.js';

/* global __SEED__, __PUBLIC__ */
globalThis.LULU_ORDER_SND = 'menu/snd/orders.mp3'; // كلام الطلب الجديد (menu/js/say.js)
const PUBLIC = __PUBLIC__; // نسخة الزبائن (dist-try): شاشة الزبون بس، وتنفتح لأكثر من شخص
const STORE_KEY = 'lulu_demo_v4';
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
let hostWhere = ls.getItem('lulu_demo_where') === 'far' ? 'far' : 'near'; // مكان الزبون بالتجربة (الصفحة الرئيسية تحفظه)

// ---------- شاشة «سماح» مثل اللي يطلعها الموبايل: التجربة ما توافق بمكان الزبون ----------
if (/join\.html$/.test(location.pathname) || document.querySelector('#join')) for (const k of ['lulu_demo_perm', 'lulu_demo_geo', 'lulu_icon']) ls.removeItem(k); // كل تسجيل جديد يبدي من الصفر
let asking = Promise.resolve();
const askCss = document.createElement('style');
askCss.textContent = `.phone-ask{width:min(310px,calc(100vw - 48px));border:0;border-radius:22px;padding:22px 20px 16px;text-align:center;background:light-dark(#fff,#2b2320);color:light-dark(#1d1714,#fbeee0);box-shadow:0 24px 60px -12px rgba(0,0,0,.6)}
.phone-ask::backdrop{background:rgba(20,10,5,.55)}.phone-ask .pa-i{font-size:34px;line-height:1}.phone-ask b{display:block;margin:8px 0 4px;font-size:18px;line-height:1.4}.phone-ask p{margin:0 0 16px;font-size:15px;opacity:.8}
.phone-ask div{display:grid;gap:8px}.phone-ask button{min-height:48px;border:0;border-radius:14px;font:inherit;font-weight:800;font-size:17px;cursor:pointer;background:light-dark(#f0e7dd,#453a34);color:inherit}.phone-ask button[data-v=granted]{background:#1F7A46;color:#fff}
.phone-ask small{display:block;margin-top:12px;font-size:12.5px;opacity:.65}`;
document.head.append(askCss);
const ASK = { notify: ['🔔', 'يريد يرسل إشعارات', 'الهدايا والعروض وتذكير الكوب المجاني'], geo: ['📍', 'يريد يعرف موقعك', 'حتى يذكرك لما تكون قريب من المحل'],
  install: ['📲', 'كارت الوفاء', 'تصير أيقونته على الشاشة الرئيسية'] };
function askLikePhone(kind) {
  asking = asking.then(() => new Promise((done) => {
    const [icon, title, why] = ASK[kind]; const d = document.createElement('dialog'); d.className = 'phone-ask'; d.setAttribute('aria-labelledby', 'paT');
    d.innerHTML = `<span class="pa-i" aria-hidden="true">${icon}</span><b id="paT">${kind === 'install' ? `تثبيت «${title}»؟` : `«CHA i ENJOY» ${title}`}</b><p>${why}</p><div><button type="button" data-v="granted">${kind === 'install' ? 'تثبيت' : 'سماح'}</button><button type="button" data-v="denied">لا</button></div><small>هيج يسأل الموبايل بالنسخة الحقيقية</small>`;
    const end = (v) => { d.close(); d.remove(); done(v); };
    d.addEventListener('click', (e) => { const v = e.target.closest('[data-v]')?.dataset.v; if (v) end(v); }); d.addEventListener('cancel', (e) => { e.preventDefault(); end('denied'); });
    document.body.append(d); d.showModal();
  })); return asking;
}

// سؤال «تثبيت؟» مثل Chrome بالأندرويد (الآيفون ما عنده هذا السؤال، فيشوف الحركات)
if (/card\.html$/.test(location.pathname) && !/iPhone|iPad|iPod/.test(navigator.userAgent) && ls.getItem('lulu_icon') !== '1') window.addEventListener('load', () => setTimeout(() => {
  const e = new Event('beforeinstallprompt', { cancelable: true }); let pick; e.userChoice = new Promise((r) => { pick = r; });
  e.prompt = async () => { const v = await askLikePhone('install'); pick({ outcome: v === 'granted' ? 'accepted' : 'dismissed' }); if (v !== 'granted') setTimeout(() => window.dispatchEvent(e), 300); };
  window.dispatchEvent(e);
}, 900));

// ---------- إشعارات وهمية (حتى زر "فعّل الإشعارات" يشتغل بالتجربة) ----------
try {
  const fakeReg = {
    getNotifications: async () => [],
    pushManager: {
      getSubscription: async () => null,
      subscribe: async () => ({ toJSON: () => ({ endpoint: `https://demo.invalid/push/${Math.random().toString(36).slice(2)}`, keys: { p256dh: 'demo', auth: 'demo' } }) }),
    },
  };
  // رسالة والكارت مفتوح: الصفحة الرئيسية تدزها هنا، والشخصية تنزل من أعلى الكارت (نفس public/sw.js)
  const onMsg = [];
  Object.defineProperty(navigator, 'serviceWorker', { value: { register: async () => fakeReg, getRegistration: async () => undefined, ready: Promise.resolve(fakeReg), addEventListener: (t, fn) => { if (t === 'message') onMsg.push(fn); } }, configurable: true });
  window.addEventListener('message', (e) => { if (e.data?.lulu === 'hello') onMsg.forEach((fn) => fn({ data: { type: 'hello', ...e.data.msg } })); });
  if (!('PushManager' in window)) window.PushManager = function PushManager() {};
  window.Notification = {
    get permission() { return ls.getItem('lulu_demo_perm') || 'default'; },
    requestPermission: async () => {
      if ((ls.getItem('lulu_demo_perm') || 'default') !== 'default') return ls.getItem('lulu_demo_perm');
      const v = await askLikePhone('notify'); if (v === 'granted') ls.setItem('lulu_demo_perm', v); return v; // «لا» بالتجربة ما تنحفظ، حتى يكدر يجرب مرة ثانية
    },
  };
  Object.defineProperty(navigator, 'standalone', { value: true, configurable: true });
} catch { /* ignore */ }

// ---------- موقع وهمي: الزبون يم المحل أو بعيد (زر بالصفحة الرئيسية يبدّل بينهم) ----------
try {
  const NEAR = { latitude: 36.385262, longitude: 43.152672 }; // باب المحل
  const FAR = { latitude: 36.3402, longitude: 43.1300 }; // حوالي 5 كم بعيد
  // الشاشات تسأل الصفحة الرئيسية وين الزبون (حتى لو التخزين مو مشترك بينهم)
  const where = async () => ((isFrame ? (await remoteHandle('GET', '/__demo/where'))[1]?.where : hostWhere) === 'far' ? FAR : NEAR);
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: {
      getCurrentPosition(ok, no) { setTimeout(async () => {
        if (!ls.getItem('lulu_demo_geo') && (await askLikePhone('geo')) === 'granted') ls.setItem('lulu_demo_geo', 'granted');
        if (ls.getItem('lulu_demo_geo') !== 'granted') { no?.({ code: 1, message: 'denied' }); return; }
        ok({ coords: { ...(await where()), accuracy: 25 }, timestamp: Date.now() }); }, 350); },
      // متابعة الموقع: كل 3 ثواني نرجع مكان الزبون (يم المحل أو بعيد، حسب الزر بالصفحة الرئيسية)
      watchPosition(ok) {
        const tick = async () => ok({ coords: { ...(await where()), accuracy: 12 }, timestamp: Date.now() });
        setTimeout(tick, 400);
        return setInterval(tick, 3000);
      },
      clearWatch(id) { clearInterval(id); },
    },
  });
  const stateOf = (name) => {
    if (name === 'geolocation') return ls.getItem('lulu_demo_geo') || 'prompt';
    if (name === 'notifications') return ({ granted: 'granted', denied: 'denied' })[ls.getItem('lulu_demo_perm')] || 'prompt';
    if (name === 'camera') return ls.getItem('lulu_demo_cam') || 'prompt';
    return 'prompt';
  };
  Object.defineProperty(navigator, 'permissions', { configurable: true, value: { query: async ({ name }) => ({ state: stateOf(name), onchange: null }) } });
} catch { /* ignore */ }

// ---------- كاميرا وهمية: صورة متحركة لشخصية من عائلة لولو بدل الكاميرا الحقيقية ----------
try {
  const fakeStream = () => {
    const c = document.createElement('canvas'); c.width = 720; c.height = 720;
    const ctx = c.getContext('2d');
    const g = document.querySelector('input[name=gender]:checked')?.value;
    const img = new Image(); img.src = `img/chars/${g === 'f' ? 'lulu' : g === 'm' ? 'zain' : 'bao'}.webp`;
    let t = 0; let live = true;
    const draw = () => {
      if (!live) return;
      t += 1;
      const grd = ctx.createRadialGradient(360, 300, 60, 360, 360, 520);
      grd.addColorStop(0, '#FFF1DC'); grd.addColorStop(1, '#C98A5B');
      ctx.fillStyle = grd; ctx.fillRect(0, 0, 720, 720);
      const s = 560 + Math.sin(t / 18) * 8;
      if (img.complete && img.naturalWidth) ctx.drawImage(img, 360 - s / 2, 380 - s / 2 + Math.sin(t / 25) * 6, s, s);
      requestAnimationFrame(draw);
    };
    draw();
    const stream = c.captureStream(24);
    stream.getTracks().forEach((tr) => { const stop = tr.stop.bind(tr); tr.stop = () => { live = false; stop(); }; });
    return stream;
  };
  const md = navigator.mediaDevices || {};
  md.getUserMedia = async (want) => {
    if (!want?.video) throw Object.assign(new Error('no video'), { name: 'NotFoundError' });
    await new Promise((r) => setTimeout(r, 250));
    ls.setItem('lulu_demo_cam', 'granted');
    return fakeStream();
  };
  if (!navigator.mediaDevices) Object.defineProperty(navigator, 'mediaDevices', { value: md, configurable: true });
} catch { /* ignore */ }

// ---------- رسالة صغيرة أسفل الشاشة ----------
function note(msg) {
  let el = document.getElementById('toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.setAttribute('role', 'status'); document.body.append(el); }
  el.className = 'toast'; el.textContent = msg;
  requestAnimationFrame(() => el.classList.add('show', 'on')); // on = اسمها بصفحات المنيو
  setTimeout(() => el.classList.remove('show', 'on'), 3200);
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
  try {
    const s = JSON.parse(ls.getItem(STORE_KEY));
    // نسخة محفوظة قديمة: نضيف الإعدادات الجديدة بقيمها الافتراضية ونشيل المفاتيح اللي ما بقت
    if (s?.v === 4) {
      const old = ['birthday_gift', 'birthday_text', 'winback_text', 'nudge_text'];
      for (const k of old) if (!(k in __SEED__.settings)) delete s.settings?.[k];
      s.settings = { ...__SEED__.settings, ...s.settings }; s.brand = __SEED__.brand;
      return s;
    }
  } catch { /* ignore */ }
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
    onWhatsApp: (n) => listeners.forEach((fn) => fn({ type: 'whatsapp', ...n })),
    stylize: demoStylize,
    baseUrl: new URL('./', location.href).href, autoOrders: PUBLIC,
  });
}

const roleForPage = (name, file) => {
  if (name === 'lulu-staff') return 'cashier';
  if (name === 'lulu-admin') return 'owner';
  if (name === 'lulu-customer') return null;
  if (file === 'staff.html' || file === 'orders.html') return 'cashier';
  if (file === 'admin.html' || file === 'poster.html') return 'owner';
  return null;
};

async function localHandle(method, path, body, role, from) {
  if (path === '/__demo/where') return [200, { where: hostWhere }];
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

// الصفحة الرئيسية تعرف وين وصل الزبون: باللعبة ناخذ الشاشة كلها حتى ما ينغطى زر الخروج
if (isFrame) window.parent.postMessage({ lulu: 'page', page: location.pathname.split('/').pop() || 'index.html' }, '*');

// الانتقال بين الصفحات ينقطع إذا شريط التجربة طلع أو اختفى بنصه: عادي، مو خطأ
for (const ev of ['pageswap', 'pagereveal']) window.addEventListener(ev, (e) => { const t = e.viewTransition; for (const k of ['ready', 'finished', 'updateCallbackDone']) t?.[k]?.catch(() => {}); });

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
  version: __DEMO_VERSION__,
  // نسخة الزبائن بلا شاشة كاشير: الشراء واستلام الكوب من زر (المشروب عشوائي حتى ينفتح ملصقه)
  visit: (code) => localHandle('POST', `/api/staff/card/${encodeURIComponent(code)}/stamp`, { count: 1, force: true, drink: 1 + Math.floor(Math.random() * 26) }, 'cashier', 'host'),
  redeem: (code) => localHandle('POST', `/api/staff/card/${encodeURIComponent(code)}/redeem`, {}, 'cashier', 'host'),
  get where() { return hostWhere; },
  setWhere(v) { hostWhere = v === 'far' ? 'far' : 'near'; try { ls.setItem('lulu_demo_where', hostWhere); } catch { /* ignore */ } },
  preview(kind, token) { const text = engine.previewDay(kind, token); saveState(); return text; },
  get previewing() { return engine.state.preview || ''; },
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
  // كارت جاهز بلعب وأختام، حتى الواحد يشوف الواجهة واللعبة بدون ما يسجل
  openReady(gender) {
    // شلّة من الصفر: زبون بعد ما عنده شلّة، حتى تبين الخطوات كلها
    if (gender === 'shilla') {
      const inOne = new Set(engine.state.shilla.members.map((m) => m.card_id)); const c = engine.state.cards.find((x) => !x.is_staff && !inOne.has(x.id)); if (!c) return null;
      if (!/^char:/.test(c.avatar || '')) c.avatar = c.gender === 'f' ? 'char:noor' : 'char:leo'; c.notify_ok = 1; c.location_ok = 1;
      try { ls.setItem('lulu_card', c.token); ls.setItem('lulu_demo_perm', 'granted'); ls.setItem('lulu_demo_geo', 'granted'); } catch { /* ignore */ }
      saveState(); return `shilla.html?t=${encodeURIComponent(c.token)}`;
    }
    const c = engine.state.cards.filter((x) => !x.is_staff).slice(0, 12).find((x) => x.gender === gender); if (!c) return null;
    if (gender === 'm') c.avatar = 'char:omar';
    if (!c.look) c.look = JSON.stringify({ outfit: 0 }); // الزي الأول هو اللي يتحرك مثل الأفلام، ويبقى يبدّله من «غيّر ملابسي»
    c.notify_ok = 1; c.location_ok = 1; // مفعّلة، حتى الكود يبين
    try { ls.setItem('lulu_card', c.token); ls.setItem('lulu_demo_perm', 'granted'); ls.setItem('lulu_demo_geo', 'granted'); } catch { /* ignore */ }
    saveState(); return `card.html?t=${encodeURIComponent(c.token)}`;
  },
  reset() {
    for (const k of [STORE_KEY, 'lulu_demo_v3', 'lulu_card', 'lulu_demo_perm', 'lulu_demo_geo', 'lulu_demo_cam', 'lulu_demo_where']) { try { ls.removeItem(k); } catch { /* ignore */ } }
    for (let i = ls.length - 1; i >= 0; i--) { const k = ls.key(i); if (/^(lulu_(stage|push)_|chai\.)/.test(k || '')) ls.removeItem(k); }
    location.reload();
  },
};

// ---------- fetch ----------
const realFetch = window.fetch?.bind(window);
// ملفات الصور والأصوات الملزوقة ورا بعض (scripts/build-demo.js): نقص الجزء المطلوب
const packs = new Map();
async function packed(f, type) {
  const [file, at, len] = __PACK__[f];
  if (!packs.has(file)) packs.set(file, realFetch(file).then((r) => { if (!r.ok) throw new Error(file); return r.arrayBuffer(); }).catch((e) => { packs.delete(file); throw e; }));
  return new Blob([(await packs.get(file)).slice(at, at + len)], { type });
}
// صور المنيو تنكتب داخل HTML: البناء يخليها صورة شفافة وبآخرها الاسم الحقيقي، وهنا تتبدل
const realName = (v) => { const m = /^data:image\/gif;base64,[^#]+#(menu\/.+)$/.exec(v); return m ? m[1] : v; };
const imgSrc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
Object.defineProperty(HTMLImageElement.prototype, 'src', { ...imgSrc, set(v) {
  v = realName(String(v)); if (!Object.hasOwn(__PACK__, v)) { imgSrc.set.call(this, v); return; }
  packed(v, 'image/webp').then((b) => { const u = URL.createObjectURL(b); this.addEventListener('load', () => setTimeout(() => URL.revokeObjectURL(u), 5000), { once: true }); imgSrc.set.call(this, u); }, () => this.dispatchEvent(new Event('error')));
} });
// للي ينتظر الصورة قبل ما يستعملها (لوحة رسم المنيو): ينحل الوعد بعد ما ينحط المصدر
window.LULU_SRC = async (im, v) => {
  if (!Object.hasOwn(__PACK__, v)) { im.src = v; return; }
  const u = URL.createObjectURL(await packed(v, 'image/webp')); im.addEventListener('load', () => setTimeout(() => URL.revokeObjectURL(u), 5000), { once: true }); imgSrc.set.call(im, u);
};
window.fetch = async (input, init = {}) => {
  const url = typeof input === 'string' ? input : input.url;
  const path = new URL(url, location.href).pathname;
  const i = path.indexOf('/api/');
  if (i < 0) return Object.hasOwn(__PACK__, url) ? new Response(await packed(url, /\.mp3$/.test(url) ? 'audio/mpeg' : 'image/webp')) : realFetch(input, init);
  const apiPath = path.slice(i) + (new URL(url, location.href).search || '');
  const method = (init.method || 'GET').toUpperCase();
  const body = init.body ? JSON.parse(init.body) : undefined;
  const role = roleForPage(window.name, page);
  const [status, data] = isFrame ? await remoteHandle(method, apiPath, body, role) : await localHandle(method, apiPath, body, role, page);
  if (!status) throw new TypeError('demo host not reachable');
  if (page === 'orders.html' && /\/staff\/me$/.test(path)) Object.assign(data, { name: data.role === 'owner' ? 'صاحب المحل' : 'الكاشير', vapidPublicKey: 'demo' });
  if (status === 200 && /\/photo\/stylize$/.test(path)) setTimeout(() => note('بالتجربة هذا تأثير بسيط. بالنسخة الحقيقية الذكاء الاصطناعي يرسم الصورة بالطابع الصيني 🏮'), 400);
  // الكارت يگول «وصل رأيك للمحل»، وبالتجربة هذا مو صحيح
  if (PUBLIC && status < 300 && method === 'POST' && /\/feedback$/.test(path)) setTimeout(() => note('شكراً! بالتجربة الرأي ما يوصل وحده، دزوه بالواتساب من فوك'), 350);
  await new Promise((r) => setTimeout(r, 60));
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });
};

// ---------- صور من /api (QR والصور الشخصية): بالسيرفر تجي كملفات، هنا تنولد بالمتصفح ----------
// الصفحات تبني روابط الصور بـ apiImg(): هنا تصير صورة شفافة مؤقتة (بدون طلب للشبكة) لحد ما تتبدل
window.LULU_API_IMG = (p) => `data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7#${p}`;
const QR_OPTS = { margin: 1, errorCorrectionLevel: 'M', color: { dark: '#4A2A17', light: '#FFFFFF' }, width: 360 };
const ask = async (path, role = null) => (isFrame ? remoteHandle('GET', path, undefined, role) : engine.handle('GET', path, undefined, role));
// خط Tajawal من ملف الألوان (هو داخله كـ data URL) حتى صورة البطاقة تطلع بنفس خط المحل
const fontCss = (async () => {
  try {
    // الصورة (img) ما تحمّل ملفات خارجية، فالخطوط تنحط داخلها كـ data URL
    const css = await (await realFetch('css/theme.css')).text();
    const faces = (css.match(/@font-face\s*{[^}]*}/g) || [])
      .filter((f) => (/Tajawal/.test(f) && /font-weight:\s*(500|800)\b/.test(f)) || /Quicksand/.test(f));
    const inlined = await Promise.all(faces.map(async (f) => {
      const m = f.match(/url\(\.\.\/(fonts\/[^)]+)\)/);
      if (!m) return f;
      const blob = await (await realFetch(m[1])).blob();
      const data = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(blob); });
      return f.replace(m[0], `url(${data})`);
    }));
    return inlined.join('\n');
  } catch { return ''; }
})();
const imgCache = new Map();
function fileAsDataUrl(url) {
  if (!imgCache.has(url)) {
    imgCache.set(url, realFetch(url).then((r) => r.blob()).then((b) => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(b); })));
  }
  return imgCache.get(url);
}
async function svgImage(svg) {
  if (!svg) return null;
  const m = svg.match(/<image href="(img\/[^"]+)"/);
  if (m) svg = svg.replace(m[1], await fileAsDataUrl(m[1]).catch(() => m[1]));
  const css = await fontCss;
  if (css) svg = svg.replace('<defs>', `<defs><style>${css}</style>`);
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
// تفتح صورة البطاقة داخل الشاشة (بدل التحميل)
function showImage(src, caption) {
  const d = document.createElement('dialog');
  d.style.cssText = 'max-width:min(92vw,640px);padding:12px;border:0;border-radius:18px;background:#FFF8EE;color:#4A2A17;box-shadow:0 20px 60px rgba(0,0,0,.35)';
  d.innerHTML = '<img alt="صورة بطاقة الزبون" style="display:block;width:100%;height:auto;border-radius:12px"><p style="margin:10px 4px;font:600 14px/1.6 Tajawal,system-ui"></p><form method="dialog" style="text-align:center"><button style="font:800 15px Tajawal,system-ui;padding:8px 22px;border-radius:999px;border:0;background:#A4471B;color:#fff;cursor:pointer">تمام</button></form>';
  d.querySelector('img').src = src; d.querySelector('p').textContent = caption;
  d.addEventListener('close', () => d.remove());
  document.body.append(d); d.showModal();
}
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
  m = src.match(/api\/admin\/card\/([^/]+)\/(link\.svg|photo\.jpg)/);
  if (m) { const [, data] = await ask(`/api/admin/card/${m[1]}/${m[2]}`, 'owner'); return data?.link ? QRCode.toDataURL(data.link, QR_OPTS) : data?.dataUrl || null; }
  if (/api\/qr\/join\.svg/.test(src)) return QRCode.toDataURL(new URL('index.html', location.href).href, QR_OPTS);
  m = src.match(/api\/card\/([^/?#]+)\/share\.jpg(?:\?v=(\d+))?/);
  if (m) { const [, data] = await ask(`/api/card/${m[1]}/share.svg?v=${m[2] || 0}`); return svgImage(data?.svg); }
  m = src.match(/api\/card\/([^/?#]+)\/wallet\.png/);
  if (m) { const [, data] = await ask(`/api/card/${m[1]}/wallet.svg`); return svgImage(data?.svg); }
  m = src.match(/api\/staff\/card\/([^/?#]+)\/wa-image\.jpg(\?[^#]*)?/);
  if (m) { const [, data] = await ask(`/api/staff/card/${m[1]}/wa-image.svg${m[2] || ''}`, roleForPage(window.name, page)); return svgImage(data?.svg); }
  return null;
}
function patchImages(root = document) {
  for (const img of root.querySelectorAll?.('img[src*="#menu/"]') || []) img.src = img.getAttribute('src');
  for (const img of root.querySelectorAll?.('img[src*="api/"]') || []) {
    const src = img.getAttribute('src');
    img.removeAttribute('src');
    qrFor(src).then((d) => { if (d) img.src = d; }).catch(() => {});
  }
}
new MutationObserver((list) => {
  for (const r of list) for (const n of r.addedNodes) if (n.nodeType === 1) { if (n.matches('img[src*="api/"],img[src*="#menu/"]')) patchImages(n.parentNode); else patchImages(n); }
}).observe(document.documentElement, { childList: true, subtree: true });

// نسخة الزبائن: روابط الكارت والدعوة وهمية، فما نخلي أحد يدزها لصديق أو لواتساب المحل
if (PUBLIC && !isHost && page !== 'menu.html') document.addEventListener('click', (e) => {
  const t = e.target.closest?.('a[href*="wa.me/"],[data-a="sharelink"],[data-a="copylink"],#share'); if (!t) return;
  e.preventDefault(); if (!t.matches('a')) e.stopImmediatePropagation();
  note(page === 'shilla.html' ? 'بالتجربة أصدقاءكم يدخلون وحدهم بعد ثواني. بالنسخة الرسمية تندز الدعوة من هنا' : 'بالنسخة الرسمية ينفتح من هنا، والرسالة مكتوبة جاهزة');
}, true);

// المنيو والطلبات: ما نفتح واتساب حقيقي من التجربة (حتى ما يوصل طلب تجريبي للمحل أو لزبون). الطلب نفسه يوصل لشاشة الكاشير التجريبية
if (page === 'menu.html' || page === 'orders.html') document.addEventListener('click', (e) => {
  const a = e.target.closest?.('a[href*="wa.me/"],a.crew,#send'); if (!a) return; e.preventDefault();
  const say = (m, after = 0) => setTimeout(() => {
    document.getElementById('demo-note')?.remove(); const el = document.createElement('p'); el.id = 'demo-note'; el.setAttribute('role', 'status'); el.textContent = m;
    el.style.cssText = 'position:fixed;z-index:99;inset-inline:16px;bottom:max(20px,env(safe-area-inset-bottom));margin:0 auto;max-width:360px;padding:12px 18px;border-radius:16px;background:#fff6e2;color:#2b1a10;font-weight:700;font-size:15px;line-height:1.6;text-align:center;box-shadow:0 12px 34px rgba(0,0,0,.45)';
    ([...document.querySelectorAll('dialog[open]')].at(-1) || document.body).append(el); setTimeout(() => el.remove(), 4200);
  }, after);
  if (a.matches('.crew')) say('شاشة الكاشير هنا بتبويب «الكاشير»');
  else if (a.id === 'send') { if (a.matches('.green')) say(PUBLIC ? 'هذا طلب تجريبي وما يوصل للمحل. بالموقع الحقيقي ينفتح الواتساب هم' : 'الطلب وصل لشاشة الكاشير. بالموقع الحقيقي ينفتح الواتساب هم', 1400); }
  else say('بالموقع الحقيقي ينفتح الواتساب، والرسالة مكتوبة جاهزة');
}, true);

// «شوف تذكير المحفظة»: نرجّع الكارت كأنه بعده ما انضاف
{ const q = new URLSearchParams(location.search); if (q.get('wallet') && q.get('t')) fetch(`/api/card/${encodeURIComponent(q.get('t'))}/google-check?demo=reset`, { method: 'POST' }).catch(() => {}); }

// روابط ما تشتغل بالتجربة
document.addEventListener('click', (e) => {
  const a = e.target.closest?.('a[href]'); if (!a) return;
  const href = a.getAttribute('href');
  if (/api\/admin\/export\.csv/.test(href)) { e.preventDefault(); note('بالنسخة الحقيقية ينزل ملف Excel (CSV) بكل الزبائن 📄'); }
  if (/wallet\/pass\//.test(href)) { e.preventDefault(); note('بالنسخة الحقيقية الكارت ينضاف لـ Apple Wallet، وتوصل عليه الإشعارات وتذكير القرب من المحل'); }
  if (/gp\/v\/object\//.test(href)) { e.preventDefault(); note('بالنسخة الحقيقية يفتح كارتك داخل Google Wallet'); }
  if (/wallet\/google\//.test(href)) { // بالحقيقي تفتح شاشة Google ويوافق الزبون، وبعدها يرجع للتطبيق
    e.preventDefault(); note('هنا تفتح شاشة Google والزبون يوافق. اعتبرناه وافق 👌');
    fetch(`/api/card/${href.match(/wallet\/google\/([^/?#]+)/)[1]}/google-check?demo=save`, { method: 'POST' }).then(() => setTimeout(() => document.dispatchEvent(new Event('visibilitychange')), 1500)).catch(() => {});
  }
  if (href === 'join.html' && isFrame && window.name !== 'lulu-customer') { e.preventDefault(); }
  if (/share\.jpg|wa-image\.jpg/.test(href)) {
    e.preventDefault(); e.stopPropagation();
    qrFor(href).then((d) => d && showImage(d, /wa-image/.test(href)
      ? 'هذي الصورة اللي تروح ويا رسالة الواتساب. كل رسالة تطلع بشكل مختلف. بالنسخة الحقيقية تنحفظ JPG وترسلها من واتساب المحل.'
      : 'صورة كارت الزبون. بالنسخة الحقيقية تنحفظ JPG حتى يشاركها بالستوري أو الواتساب.')).catch(() => {});
  }
}, true);
