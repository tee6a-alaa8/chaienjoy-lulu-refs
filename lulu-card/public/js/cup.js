// كوب المشروب: يتركّب من صور المكونات طبقة فوق طبقة، بنفس منظور الكوب المرسوم.
// تستخدمه اللعبة، وصور المنيو، والألبوم، حتى الشكل يطلع نفسه بكل مكان.
import { label, labelArt, labelMesh } from './cup-label.js';
export const CUP_W = 560, CUP_H = 860;
const DIR = 'img/kitchen/';
// مركز ونصف قطر باطن الكوب من القاع للحافة (21 مستوى): [x, y, rx, ry]
const E = {"cold":[[280.0,711.6,107.6,33.9],[280.0,684.4,110.2,33.7],[280.0,657.1,112.9,33.6],[280.0,629.6,115.6,33.3],[280.0,602.1,118.3,33.0],[280.0,574.4,121.0,32.7],[280.0,546.6,123.7,32.3],[280.0,518.7,126.5,31.9],[280.0,490.6,129.2,31.4],[280.0,462.5,132.0,30.8],[280.0,434.2,134.7,30.2],[280.0,405.7,137.5,29.6],[280.0,377.2,140.3,28.9],[280.0,348.5,143.1,28.1],[280.0,319.7,145.9,27.3],[280.0,290.8,148.7,26.4],[280.0,261.7,151.6,25.5],[280.0,232.5,154.4,24.5],[280.0,203.1,157.3,23.4],[280.0,173.7,160.2,22.3],[280.0,144.0,163.1,21.2]],"coffee":[[280.0,711.9,121.9,38.4],[280.0,694.2,124.7,38.5],[280.0,676.3,127.5,38.7],[280.0,658.4,130.3,38.8],[280.0,640.5,133.2,38.8],[280.0,622.5,136.0,38.9],[280.0,604.5,138.9,38.9],[280.0,586.4,141.7,38.8],[280.0,568.3,144.6,38.8],[280.0,550.1,147.5,38.7],[280.0,531.8,150.4,38.5],[280.0,513.5,153.3,38.3],[280.0,495.2,156.2,38.1],[280.0,476.8,159.1,37.9],[280.0,458.3,162.0,37.6],[280.0,439.8,164.9,37.3],[280.0,421.2,167.9,36.9],[280.0,402.6,170.8,36.6],[280.0,383.9,173.8,36.1],[280.0,365.2,176.8,35.7],[280.0,346.4,179.8,35.2]],"hot":[[280.0,711.5,104.7,33.0],[280.0,690.8,107.3,33.1],[280.0,670.0,109.9,33.1],[280.0,649.2,112.6,33.2],[280.0,628.3,115.2,33.1],[280.0,607.3,117.8,33.1],[280.0,586.2,120.5,33.0],[280.0,565.1,123.1,32.9],[280.0,543.9,125.8,32.7],[280.0,522.6,128.4,32.5],[280.0,501.2,131.1,32.3],[280.0,479.8,133.8,32.0],[280.0,458.3,136.5,31.7],[280.0,436.7,139.2,31.4],[280.0,415.1,141.9,31.0],[280.0,393.4,144.7,30.5],[280.0,371.6,147.4,30.1],[280.0,349.7,150.1,29.5],[280.0,327.8,152.9,29.0],[280.0,305.8,155.6,28.4],[280.0,283.7,158.4,27.8]]};
const PRE = { cold: '', coffee: 'c', hot: 'h' };
const SOLID = new Set(['ice', 'pearl', 'corn', 'strawberry', 'strawmash', 'mango', 'peach', 'cocojelly', 'sago', 'bobo', 'lemon', 'mint']);
export const isSolid = (k) => SOLID.has(k);
const cache = new Map();
export function art(name) {
  if (!cache.has(name)) cache.set(name, new Promise((ok, no) => { const i = new Image(); i.decoding = 'async'; i.onload = () => (i.decode ? i.decode().catch(() => { }) : Promise.resolve()).then(() => { i.ready = true; ok(i); }); i.onerror = () => { cache.delete(name); no(new Error(name)); }; i.src = `${DIR}${name}.webp`; cache.set(`${name}!`, i); }));
  return cache.get(name);
}
const got = (name) => { const i = cache.get(`${name}!`); return i?.ready ? i : null; };
export function ring(cup, f) {
  const L = E[cup]; const t = Math.min(1, Math.max(0, f)) * 20; const i = Math.min(19, Math.floor(t)); const k = t - i;
  return L[i].map((v, n) => v + (L[i + 1][n] - v) * k);
}
export const layerArt = (drink, ing) => (ing === 'mix' ? `mix${drink.id}` : ing);
// كل صور هذا المشروب، حتى تنحمل قبل ما يبدي الوقت
export function cupArt(drink) {
  const p = PRE[drink.cup]; const out = [`cup-${drink.cup}0`, labelArt(drink.cup), { cold: 'cup-film', coffee: 'cup-coffeelid', hot: 'cup-hotlid' }[drink.cup]];
  for (const [ing] of drink.lay) { const k = layerArt(drink, ing); out.push(`${p}col-${k}`, `${p}top-${k}`); }
  return out;
}
export const loadCup = (drink) => Promise.all(cupArt(drink).map(art));
let tmp;
function body(c, cup, a, b, wob = 0) {
  c.beginPath(); const n = 10; const A = ring(cup, a);
  c.ellipse(A[0], A[1], A[2], A[3], 0, 0, Math.PI);
  for (let i = 1; i <= n; i++) { const r = ring(cup, a + (b - a) * i / n); c.lineTo(r[0] - r[2], r[1]); }
  const B = ring(cup, b); c.ellipse(B[0], B[1], B[2], B[3], wob, Math.PI, Math.PI * 2);
  for (let i = n; i >= 0; i--) { const r = ring(cup, a + (b - a) * i / n); c.lineTo(r[0] + r[2], r[1]); }
  c.closePath();
}
// st: { drink, layers: [{ ing, h }] (h ارتفاع فعلي من 0 لـ 1), closed, spin: لفة الكوب، wob: ميلان وجه السائل، rip: حلقات على الوجه }
export function drawCup(ctx, st, x = 0, y = 0, scale = 1) {
  const { drink } = st; const cup = drink.cup; const p = PRE[cup]; const put = (n, al = 1) => { const i = got(n); if (i && al > 0) { ctx.globalAlpha = al; ctx.drawImage(i, 0, 0, CUP_W, CUP_H); ctx.globalAlpha = 1; } };
  const print = (back, al = 1) => { const im = got(labelArt(cup)); if (!im) return; ctx.globalAlpha = al; if (ctx.isGL) ctx.mesh(im, labelMesh(cup, st.spin || 0, back)); else ctx.drawImage(label(cup, im, st.spin || 0, back), 0, 0, CUP_W, CUP_H); ctx.globalAlpha = 1; };
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
  const hide = cup === 'hot' && st.closed;
  if (cup === 'coffee') { put('cup-coffee0', .55); print(true, .8); }
  if (cup === 'cold') print(true, .35);
  if (cup === 'hot' && !hide) put('cup-hot0', .30);
  if (!hide) {
    let f = 0; let prev = null; const lastL = st.layers.filter((l) => l.h > .002).at(-1);
    for (const l of st.layers) {
      if (!(l.h > .002)) { prev = prev || null; continue; }
      const w = l === lastL && !isSolid(l.ing) ? st.wob || 0 : 0; const k = layerArt(drink, l.ing); const im = got(`${p}col-${k}`), top = got(`${p}top-${k}`); const a = f, b = Math.min(.985, f + l.h); f = b; if (!im) continue;
      const solid = isSolid(k); const soft = prev && !solid && !prev.solid ? Math.min(.05, l.h * .5) : prev && !solid ? .012 : 0;
      if (soft) { // حد ناعم بين سائلين
        const lo = ring(cup, Math.max(0, a - soft)), hi = ring(cup, Math.min(1, a + soft)); const y0 = lo[1] + lo[3], y1 = hi[1] + hi[3] * .4;
        if (ctx.isGL) { ctx.save(); body(ctx, cup, Math.max(0, a - soft), b, w); ctx.clip(); ctx.fadeImage(im, CUP_W, CUP_H, y1, y0); ctx.restore(); } else {
        if (!tmp) { tmp = document.createElement('canvas'); tmp.width = CUP_W; tmp.height = CUP_H; } const t = tmp.getContext('2d'); t.clearRect(0, 0, CUP_W, CUP_H); t.save(); body(t, cup, Math.max(0, a - soft), b, w); t.clip(); t.drawImage(im, 0, 0, CUP_W, CUP_H); t.restore();
        const g = t.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, '#000'); t.globalCompositeOperation = 'destination-in'; t.fillStyle = g; t.fillRect(0, 0, CUP_W, CUP_H); t.globalCompositeOperation = 'source-over'; ctx.drawImage(tmp, 0, 0); }
      } else { ctx.save(); body(ctx, cup, a, b, w); ctx.clip(); ctx.drawImage(im, 0, 0, CUP_W, CUP_H); ctx.restore(); }
      if (top) { const r = ring(cup, b); if (solid) { const w = r[2] * 2.02, h = w * top.height / top.width; ctx.drawImage(top, r[0] - w / 2, r[1] + r[3] * 1.02 - h, w, h); } else {
        ctx.save(); ctx.translate(r[0], r[1]); ctx.rotate(w); ctx.drawImage(top, -r[2], -r[3], r[2] * 2, r[3] * 2);
        if (l === lastL && st.rip?.length) { ctx.beginPath(); ctx.ellipse(0, 0, r[2], r[3], 0, 0, 7); ctx.clip(); for (const q of st.rip) { const R = r[2] * (.12 + q.t * 1.05); ctx.lineWidth = 7 * (1 - q.t) + 1; ctx.strokeStyle = `rgba(255,255,255,${.5 * (1 - q.t) * q.p})`; ctx.beginPath(); ctx.ellipse(q.x * r[2], 0, R, R * r[3] / r[2], 0, 0, 7); ctx.stroke(); ctx.strokeStyle = `rgba(40,16,6,${.22 * (1 - q.t) * q.p})`; ctx.beginPath(); ctx.ellipse(q.x * r[2], 2, R * .84, R * .84 * r[3] / r[2], 0, 0, 7); ctx.stroke(); } }
        ctx.restore(); } }
      prev = { solid };
    }
  }
  if (cup === 'cold') { put('cup-cold0'); print(false); if (st.closed) put('cup-film'); if (st.heart) heartOn(ctx, st.heart, st.heartY || 0); }
  if (cup === 'coffee') { put('cup-coffee0'); print(false); if (st.closed) put('cup-coffeelid'); }
  if (cup === 'hot') { if (hide) { put('cup-hot0'); print(false); put('cup-hotlid'); } else { put('cup-hot0', .34); print(false, .8); } }
  ctx.restore();
}
// سدادة القلب مال المحل: تنزل بنص غطا الكوب. dy: بعدها فوگ
export const HEARTS = ['red', 'pink', 'yellow', 'green'];
function heartOn(ctx, key, dy) {
  const i = got(`heart-${key}`); if (!i) return; const [x, y, rx] = ring('cold', 1); const w = rx * .74, src = i.width * 1.46, hh = w * 1.46;
  if (dy > -4) { ctx.fillStyle = 'rgba(40,20,10,.35)'; ctx.beginPath(); ctx.ellipse(x, y + 2, w * .17, w * .06, 0, 0, 7); ctx.fill(); }
  ctx.drawImage(i, 0, 0, i.width, src, x - w / 2, y + 4 + dy - hh, w, hh);
}
export const fullLayers = (drink) => drink.lay.map(([ing, h]) => ({ ing, h }));
