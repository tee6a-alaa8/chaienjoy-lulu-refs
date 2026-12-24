// أجواء المواسم: ثلج وكريسمس لحد رأس السنة (الدخولية بـ launch.js)،
// قبعة بابا نويل على الشخصيات، وإمالة ثلاثية الأبعاد لكارت الأختام.
import { charImgPath } from '/shared/program.js';

const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const qs = new URLSearchParams(location.search);

// موسم الكريسمس: من 1 كانون الأول لحد نهاية السنة (توقيت بغداد). ?xmas=1 أو ?xmas=0 للتجربة
export function isXmas(now = new Date()) {
  if (qs.get('xmas') === '1') return true;
  if (qs.get('xmas') === '0') return false;
  const p = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Baghdad', month: 'numeric' }).format(now);
  return Number(p) === 12;
}

// ---------- شخصيات الكريسمس ----------
// كل شخصية إلها صورة كاملة ثلاثية الأبعاد بقبعة بابا نويل بدل قبعتها الأصلية (img/chars/xmas/<key>.webp).
// بموسم الكريسمس نبدّل صورة أي عنصر بيه data-hat="key" أو "key-stage" بالصورة الكاملة. آمن يتكرر
const XMAS_KEYS = new Set(['bao', 'dad', 'jiddo', 'leo', 'lin', 'lulu', 'mimi', 'mom', 'noor', 'omar', 'teta', 'zain']);
export const xmasCharSrc = (key) => charImgPath(key, 0).replace(/[^/]+$/, `xmas/${key}.webp`);
// الشخصية كاملة (ثلاثية الأبعاد) بكل طور: img/chars/full/<key>[-stage].webp
export const fullCharSrc = (key, stage = 0) => charImgPath(key, stage).replace(/\/([^/]+)$/, '/full/$1');
export function placeHats(root = document) {
  if (!isXmas()) return;
  for (const el of root.querySelectorAll('[data-hat]')) {
    const key = String(el.dataset.hat).replace(/-\d$/, '');
    if (!XMAS_KEYS.has(key) || el.classList.contains('xfull')) continue;
    const img = el.querySelector('img'); if (!img) continue;
    img.src = xmasCharSrc(key); img.width = 200; img.height = 260;
    el.classList.add('xfull');
  }
}

// ---------- ثلج ----------
let snowRaf = 0;
export function startSnow(host = document.body, { density = 1 } = {}) {
  if (reduce() || host.querySelector(':scope > canvas.snow')) return;
  const c = document.createElement('canvas'); c.className = 'snow'; c.setAttribute('aria-hidden', 'true'); host.append(c);
  const x = c.getContext('2d'); let w = 0; let h = 0; let flakes = [];
  const size = () => {
    const r = c.getBoundingClientRect(); const dpr = Math.min(2, devicePixelRatio || 1);
    w = c.width = Math.max(1, Math.round(r.width * dpr)); h = c.height = Math.max(1, Math.round(r.height * dpr));
    const n = Math.round(Math.min(90, (r.width * r.height) / 14000) * density);
    flakes = Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h, r: (0.8 + Math.random() * 2.4) * dpr, v: 0.35 + Math.random() * 0.9, p: Math.random() * 6.28 }));
  };
  size(); addEventListener('resize', size);
  let t = 0;
  const tick = () => {
    if (!c.isConnected) return;
    if (!document.hidden) {
      t += 0.012; x.clearRect(0, 0, w, h); x.fillStyle = 'rgba(255,255,255,.92)';
      for (const f of flakes) {
        f.y += f.v * (h / 700); f.x += Math.sin(t + f.p) * 0.45;
        if (f.y > h + 4) { f.y = -4; f.x = Math.random() * w; }
        x.beginPath(); x.arc(f.x, f.y, f.r, 0, 6.283); x.fill();
      }
    }
    snowRaf = requestAnimationFrame(tick);
  };
  snowRaf = requestAnimationFrame(tick);
}

// ---------- كارت الأختام ثلاثي الأبعاد: يميل ويلمع وياك ----------
export function enableTilt(sel = '.ccard') {
  if (reduce()) return;
  let el = null; let raf = 0;
  const apply = (rx, ry, gx, gy) => { el.style.setProperty('--rx', `${rx}deg`); el.style.setProperty('--ry', `${ry}deg`); el.style.setProperty('--gx', `${gx}%`); el.style.setProperty('--gy', `${gy}%`); };
  const move = (cx, cy, node) => {
    const r = node.getBoundingClientRect(); const px = Math.min(1, Math.max(0, (cx - r.left) / r.width)); const py = Math.min(1, Math.max(0, (cy - r.top) / r.height));
    cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { el = node; node.classList.add('tilting'); apply((0.5 - py) * 16, (px - 0.5) * 20, px * 100, py * 100); });
  };
  const reset = () => { if (!el) return; el.classList.remove('tilting'); apply(0, 0, 50, 30); el = null; };
  document.addEventListener('pointermove', (e) => { const n = e.target.closest?.(sel); if (n) move(e.clientX, e.clientY, n); else if (el) reset(); }, { passive: true });
  document.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') setTimeout(reset, 900); });
  document.addEventListener('pointerleave', reset);
  // الأندرويد: إمالة الموبايل تحرّك الكارت (الآيفون يحتاج إذن، فنتركه للمس)
  if ('DeviceOrientationEvent' in window && typeof DeviceOrientationEvent.requestPermission !== 'function') {
    addEventListener('deviceorientation', (e) => {
      const n = document.querySelector(sel); if (!n || el || e.gamma == null) return;
      n.classList.add('tilting'); el = null;
      n.style.setProperty('--rx', `${Math.max(-10, Math.min(10, ((e.beta || 45) - 45) / -4))}deg`); n.style.setProperty('--ry', `${Math.max(-12, Math.min(12, e.gamma / 3))}deg`);
      n.style.setProperty('--gx', `${50 + e.gamma}%`); n.style.setProperty('--gy', '30%');
    }, { passive: true });
  }
}

// يشغّل كل أجواء الموسم للصفحة
export function initSeason() {
  if (isXmas()) { document.documentElement.classList.add('xmas'); startSnow(document.body, { density: .6 }); }
  enableTilt();
  placeHats();
}
