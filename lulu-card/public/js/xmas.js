// أجواء المواسم: ثلج وكريسمس لحد رأس السنة (الدخولية بـ launch.js)،
// قبعة بابا نويل على الشخصيات، وإمالة ثلاثية الأبعاد لكارت الأختام.
import { charImgPath } from '/shared/program.js';
import { busy } from './pace.js';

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
  const size = (r) => {
    const dpr = 1;
    const W0 = w; w = c.width = Math.max(1, Math.round(r.width * dpr)); h = c.height = Math.max(1, Math.round(r.height * dpr));
    if (W0 === w && flakes.length) return; // شريط المتصفح يصغر ويكبر بالتمرير: الثلج يكمل من مكانه
    const n = Math.round(Math.min(90, (r.width * r.height) / 14000) * density);
    flakes = Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h, r: (0.8 + Math.random() * 2.4) * dpr, v: 0.35 + Math.random() * 0.9, p: Math.random() * 6.28 }));
  };
  new ResizeObserver((l) => size(l.at(-1).contentRect)).observe(c); // المقاس يجينا جاهز بدون ما نوگف الصفحة نقيس
  let t = 0, last = 0;
  const tick = (now) => {
    if (!c.isConnected) return; const k = Math.min(3, (now - last) / 16.7) || 1; last = now; // نفس السرعة بشاشة 60 و120
    if (!document.hidden) {
      t += 0.012 * k; x.clearRect(0, 0, w, h); x.fillStyle = 'rgba(255,255,255,.92)';
      for (const f of flakes) {
        f.y += f.v * (h / 700) * k; f.x += Math.sin(t + f.p) * 0.45 * k;
        if (f.y > h + 4) { f.y = -4; f.x = Math.random() * w; }
        x.beginPath(); x.arc(f.x, f.y, f.r, 0, 6.283); x.fill();
      }
    }
    snowRaf = requestAnimationFrame(tick);
  };
  snowRaf = requestAnimationFrame(tick);
}

// ---------- كارت الأختام ثلاثي الأبعاد: يميل ويلمع وياك ----------
// حتى يبقى سلس: نحرّك transform بس (كرت الشاشة يسويها، بدون إعادة رسم)، والميلان على نابض فما يطفر.
// من ما أحد يلمسه تشتغل حركة CSS (sway)، وتبدي بالضبط من وين وگف النابض.
const SWAY = 7000; const REST = [1.5, -3];
export function enableTilt(sel = '.ccard') {
  if (reduce()) return;
  let el = null, box = null, raf = 0, last = 0, held = false, tiltAt = 0; const q = { rx: 0, ry: 0, vx: 0, vy: 0, tx: 0, ty: 0 };
  const paint = () => {
    el.style.transform = `perspective(900px) rotateX(${q.rx.toFixed(2)}deg) rotateY(${q.ry.toFixed(2)}deg)`;
    const s = el.querySelector('.seals'); if (s) s.style.transform = `translate3d(${(q.ry * .45).toFixed(2)}px,${(-q.rx * .45).toFixed(2)}px,0)`;
    const g = el.querySelector('.glare i'); if (g) g.style.transform = `translate3d(${(q.ry * 4.2).toFixed(1)}%,${(-q.rx * 4.2).toFixed(1)}%,0)`;
  };
  const rest = () => { cancelAnimationFrame(raf); raf = 0; if (!el) return; el.classList.remove('tilting'); for (const n of [el, el.querySelector('.seals'), el.querySelector('.glare i')]) if (n) n.style.transform = ''; el = box = null; };
  const step = (now) => {
    raf = 0; if (!el?.isConnected) { el = box = null; return; } busy(); const dt = Math.min(.034, (now - last) / 1000 || .016); last = now;
    if (!held && now - tiltAt > 400) [q.tx, q.ty] = REST;
    for (const [p, v, t] of [['rx', 'vx', 'tx'], ['ry', 'vy', 'ty']]) { q[v] += ((q[t] - q[p]) * 130 - q[v] * 17) * dt; q[p] += q[v] * dt; }
    paint(); const still = Math.abs(q.tx - q.rx) + Math.abs(q.ty - q.ry) < .05 && Math.abs(q.vx) + Math.abs(q.vy) < .2;
    if (still && !held && now - tiltAt > 400) return rest(); if (!still || held) raf = requestAnimationFrame(step);
  };
  const run = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } };
  const take = (n) => {
    if (el === n) return; if (el) rest(); el = n; const a = n.getAnimations?.().find((x) => x.animationName === 'sway'); const c = Math.cos((a?.currentTime || 0) / SWAY * 2 * Math.PI);
    q.rx = .25 + 1.25 * c; q.ry = -3 * c; q.vx = q.vy = 0; n.classList.add('tilting'); paint();
  };
  const aim = (n, e) => {
    take(n); if (!box) { let x = 0, y = 0; for (let o = n; o; o = o.offsetParent) { x += o.offsetLeft; y += o.offsetTop; } box = [x, y, n.offsetWidth, n.offsetHeight]; } // مكانه بدون الميلان، ومرة وحدة باللمسة
    const px = Math.min(1, Math.max(0, (e.pageX - box[0]) / box[2])), py = Math.min(1, Math.max(0, (e.pageY - box[1]) / box[3])); q.tx = (.5 - py) * 16; q.ty = (px - .5) * 20; held = true; run();
  };
  const drop = () => { if (held) { held = false; box = null; run(); } };
  document.addEventListener('pointermove', (e) => { const n = e.target.closest?.(sel); if (n) aim(n, e); else drop(); }, { passive: true });
  document.addEventListener('pointerdown', (e) => { const n = e.target.closest?.(sel); if (n) aim(n, e); }, { passive: true });
  for (const k of ['pointerup', 'pointercancel', 'pointerleave']) document.addEventListener(k, (e) => { if (e.pointerType !== 'mouse' || k === 'pointerleave') drop(); }, { passive: true });
  // الأندرويد: إمالة الموبايل تحرّك الكارت (الآيفون يحتاج إذن، فنتركه للمس). بس وهو ظاهر، ومن الميلان يتغير فعلاً
  if ('DeviceOrientationEvent' in window && typeof DeviceOrientationEvent.requestPermission !== 'function') {
    const seen = new Set(); const eye = 'IntersectionObserver' in window ? new IntersectionObserver((l) => l.forEach((x) => (x.isIntersecting ? seen.add(x.target) : seen.delete(x.target)))) : null; let known = null, b0 = null, g0 = 0;
    addEventListener('deviceorientation', (e) => {
      if (held || e.gamma == null || document.hidden) return; const n = document.querySelector(sel); if (!n) return; if (n !== known) { if (known) eye?.unobserve(known); known = n; eye?.observe(n); return; } if (eye && !seen.has(n)) return;
      if (b0 == null) { b0 = e.beta; g0 = e.gamma; return; } const db = e.beta - b0, dg = e.gamma - g0; b0 += db * .02; g0 += dg * .02; if (Math.abs(db) + Math.abs(dg) < 3) return; // رجفة الإيد ما تنحسب
      take(n); q.tx = Math.max(-9, Math.min(9, -db * .5)); q.ty = Math.max(-12, Math.min(12, dg * .6)); tiltAt = performance.now(); run();
    }, { passive: true });
  }
}

// يشغّل كل أجواء الموسم للصفحة
export function initSeason() {
  if (isXmas()) { document.documentElement.classList.add('xmas'); startSnow(document.body, { density: .6 }); }
  enableTilt();
  placeHats();
}
