// المشهد: الكوب طاير بالنص، والمكونات الواقعية تطلع من فمه وتلتف وراه وگدامه على لوحة وحدة.
// كل القياسات بوحدة "نص عرض الكوب"، حتى تنضبط على كل أشكال الأكواب.
const url = (p) => new URL('../' + p, import.meta.url).href;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ramp = (x, a, b) => clamp((x - a) / (b - a));
const ease = (x) => x * x * (3 - 2 * x);
const mix = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2, CE = Math.cos(0.2), SE = Math.sin(0.2);

const RIB = { milk: 'milk', yogurt: 'milk', espresso: 'coffee', coffee: 'coffee', chocolate: 'choco', caramel: 'caramel', tea: 'tea', blackTea: 'tea', goldenFlower: 'tea', jasmine: 'jasmine',
  saltedCaramel: 'caramel', hazelnutSauce: 'milk', belgian: 'choco', belgianSauce: 'choco', nutella: 'choco', cream: 'milk', cloudCream: 'milk', dutchCheese: 'milk', darkSauce: 'choco', chocoSauce: 'choco', pistachioSauce: 'pistachio', lotusSauce: 'lotus', blueberry: 'berry', soySauce: 'soy', spicyMayo: 'spicy' };
const BALL = { bubble: [18, 0.2], bobo: [18, 0.18], sago: [46, 0.075] };
// الأكل: فتات ناعم، وقطع حقيقية مقصوصة من صور أصنافكم (السطر بصورة bits)، والكوكيز، وصحون الصوص
const DUST = { chocoCake: 'cocoa', cocoaCake: 'cocoa', chocolateBits: 'cocoa', cocoaBiscuit: 'cocoa', biscuit: 'biscuit', protein: 'cream', biscuitBase: 'biscuit', cookie: 'biscuit', goldenTop: 'biscuit', cotton: 'cream', violetCream: 'violet' };
const BITS = { pistachioNut: 0, lotusCrumbs: 1, hazelnut: 2, almond: 2, rose: 3, hazelnutSauce: 2 };
// الفواكه والمكسرات: صور حقيقية بأربع زوايا (i/f/<المكوّن>.webp). كل قطعة: [الزاوية، حجمها مقارنة بنص عرض الكوب، قرص مسطّح يتقلب؟]
const FRUIT = {
  lemon: [[0, 1.12, 1], [3, 1.08], [1, 0.98], [2, 0.9, 1], [1, 0.7]],
  mint: [[0, 1.05], [1, 0.66, 1], [2, 0.86], [1, 0.52, 1], [0, 0.7], [1, 0.6, 1]],
  passion: [[0, 1.12], [2, 1.08], [3, 0.92], [1, 0.98]],
  pomegranate: [[0, 1.4], [1, 0.86], [2, 1.12], [1, 0.72], [1, 0.8], [3, 1.1]],
  peach: [[1, 1.12], [2, 1.26], [3, 1.02], [0, 1.22], [3, 0.8]],
  apricot: [[1, 1.06], [3, 0.84], [0, 1], [2, 0.9], [3, 0.7]],
  mango: [[0, 1.42], [1, 0.56], [2, 1.16], [3, 0.84], [1, 0.46], [1, 0.5]],
  banana: [[0, 0.8, 1], [1, 0.98], [3, 0.8], [0, 0.66, 1], [2, 1.06]],
  dragon: [[0, 1.36], [1, 0.56], [2, 0.98], [3, 0.9, 1], [1, 0.46]],
  pistachio: [[0, 0.56], [2, 0.66], [3, 0.56], [1, 0.42], [0, 0.44], [2, 0.54], [1, 0.36], [3, 0.44]],
  oreo: [[0, 1.12, 1], [1, 1.06], [0, 0.84, 1], [1, 0.8]],
  corn: [[0, 1, 1], [3, 1.1], [2, 0.8], [1, 0.36], [2, 0.6], [1, 0.3], [1, 0.34]],
  ginger: [[0, 1.26], [1, 0.72, 1], [3, 0.82], [2, 0.76, 1], [1, 0.56, 1]],
  coconut: [[0, 0.46], [1, 0.78], [2, 0.42], [3, 0.42], [0, 0.36], [1, 0.62], [2, 0.38], [3, 0.36]],
  protein: [[0, 0.56], [0, 0.4], [0, 0.32], [0, 0.46]],
};
// أماكن القطع حول الكوب: الزاوية، البعد، الارتفاع
const SPOTS = [[2.35, 1.72, 0.12], [0.62, 1.86, -1.05], [4.75, 1.6, 0.72], [5.65, 1.95, -0.35], [3.5, 1.9, -1.35], [1.5, 1.78, 0.62], [0.05, 1.7, 0.5], [2.95, 1.62, -0.6]].map(([a, R, y], i) => ({ a, R, y, w: 0.65 + i * 0.13 }));
const COOK = { redVelvet: 0, newYork: 1, doubleChoc: 2 };
const SAUCE = { soySauce: 0, spicyMayo: 1 };
const RN = 24; // لقطات كل سائل
/** المكون إله قطعة واقعية تطلع من الكوب؟ */
export const hasPiece = (p) => p === 'ice' || p === 'strawberry' || p === 'matcha' || p in RIB || p in BALL || p in DUST || p in BITS || p in COOK || p in FRUIT || p === 'dough';

const pics = {};
function pic(n) { if (!pics[n]) { const im = new Image(); im.decoding = 'async'; im.src = url(`img/${n}.webp`); pics[n] = im; im.ready = im.decode().then(() => { im.ok = true; }, () => { delete pics[n]; }); } return pics[n]; }
const ribs = {};
/** لقطات السائل: 8 صور، والصورة m بيها اللقطات m و m+8 و m+16 (فوك الجزء اللي گدام الكوب، وجوه اللي وراه)، فمن أول صورة يبدي يتحرك */
const FW = 640, FH = 587;
function rib(kind, all) {
  const r = (ribs[kind] ??= { f: [], b: [] }); if (!all || r.on) return r; r.on = true; const q = [7, 3, 5, 1, 6, 2, 4, 0];
  Promise.all([0, 1, 2].map(async () => { while (q.length) { const m = q.shift(), im = pic(`l/${kind}/${m}`); await im.ready; if (im.ok) for (let c = 0; c < 3; c++) { r.f[m + c * 8] = { im, x: c * FW, y: 0 }; r.b[m + c * 8] = { im, x: c * FW, y: FH }; } } })); return r;
}
const pick = (r, k) => { for (let q = 0; q < RN; q++) { if (r.f[k - q]) return k - q; if (r.f[k + q]) return k + q; } return -1; };

let seed = 5; const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }, gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
// a الزاوية، R البعد، y الارتفاع عن حافة الكوب، s الحجم
const CUBES = [[0.5, 1.45, 0.42, 0.62, 0], [2.6, 1.5, 0.12, 0.7, 1], [4.3, 1.2, 0.62, 0.5, 2], [5.5, 1.8, -0.2, 0.54, 1], [1.6, 1.75, -0.75, 0.42, 0]].map(([a, R, y, s, n], i) => ({ a, R, y, s, n, w: 0.7 + i * 0.23 }));
const BERRIES = [[2.35, 1.85, 0.05, 1.12, 0], [0.62, 1.95, -1.75, 1.02, -1], [4.75, 1.6, 0.75, 0.9, 11], [5.6, 2.15, -1.1, 0.7, 19]].map(([a, R, y, s, n]) => ({ a, R, y, s, n, w: 1 }));
const GRAINS = Array.from({ length: 170 }, () => { const big = rnd(); return { a: rnd() * TAU, R: 1.62 + gauss() * 0.42, h: gauss() * 0.42, s: big > 0.9 ? 0.15 + rnd() * 0.07 : 0.035 + rnd() * 0.075, n: (rnd() * 24) | 0, d: rnd() * 0.45, w: rnd() * TAU }; });
const BALLS = Array.from({ length: 46 }, () => ({ a: rnd() * TAU, R: 1.45 + rnd() * 0.75, h: gauss() * 0.75, s: 0.75 + rnd() * 0.5, d: rnd() * 0.45, w: rnd() * TAU }));
const RAIN = Array.from({ length: 34 }, (_, i) => ({ x: gauss() * 2.3, d: rnd() * 0.56, k: i % 7 === 0 ? 'berry' : i % 3 === 0 ? 'ice' : 'grain', n: (rnd() * 30) | 0, s: rnd(), w: rnd() * TAU }));
const CHIPS = Array.from({ length: 30 }, (_, i) => ({ a: (i / 30) * TAU + rnd() * 0.5, R: 1.35 + rnd() * 0.85, h: gauss() * 0.8, s: i % 5 ? 0.13 + rnd() * 0.15 : 0.3 + rnd() * 0.1, n: (rnd() * 8) | 0, d: rnd() * 0.45, w: rnd() * TAU }));
const DISCS = [[2.5, 1.5, 0.35, 1.05], [0.35, 1.75, -0.5, 0.72], [4.6, 1.45, 0.75, 0.62]].map(([a, R, y, s], i) => ({ a, R, y, s, w: 0.8 + i * 0.2 }));
const DUMPS = [[2.45, 1.6, 0.1, 0.92, 0], [0.55, 1.72, -0.75, 0.86, 1], [4.55, 1.5, 0.95, 0.72, 2], [5.6, 1.9, 0.2, 0.66, 3], [3.5, 1.95, -0.85, 0.6, 4], [1.5, 1.75, 0.8, 0.64, 5]].map(([a, R, y, s, n]) => ({ a, R, y, s, n, w: 0.6 + n * 0.17 }));

export class Scene {
  constructor(canvas) { this.c = canvas; this.x = canvas.getContext('2d'); this.sh = document.createElement('canvas'); this.sh.width = 96; this.sh.height = 88; this.sx = this.sh.getContext('2d'); }
  size(W, H) { const d = Math.min(devicePixelRatio || 1, this.max ?? 2); if (this.W === W && this.H === H && this.d === d) return; Object.assign(this, { W, H, d }); this.c.width = Math.round(W * d); this.c.height = Math.round(H * d); }
  clear() { if (this.empty) return; this.empty = true; this.x.setTransform(1, 0, 0, 1, 0, 0); this.x.clearRect(0, 0, this.c.width, this.c.height); }
  /** يحضّر صور مكونات المشروب */
  warm(parts) { for (const p of parts) { if (p === 'ice') pic('i/cubes'); if (p === 'strawberry') { pic('i/berry'); pic('i/berry_half'); } if (p === 'matcha') pic('i/grain'); if (p in BALL) pic('i/' + p); if (p in RIB) rib(RIB[p], true); if (p in DUST) pic('i/' + DUST[p]); if (p in BITS) pic('i/bits'); if (p in COOK) pic('i/cookie'); if (p in FRUIT) pic('i/f/' + p); if (p in SAUCE) pic('i/sauce'); if (p === 'dough') pic('i/dump'); } }
  intro() { rib('milk', true); return Promise.all(['i/cubes', 'i/berry', 'i/grain'].map((n) => pic(n).ready)); }

  /** o: { x, y مركز الكوب، hw نص عرضه، top نص ارتفاعه بوحدة hw، rot، cup(ctx)، parts، q تقدم المكونات، s، time، rain، pour } */
  draw(o) {
    const { x, d } = this; this.empty = false; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, this.c.width, this.c.height);
    const c = Math.cos(o.rot) * o.hw * d, s = Math.sin(o.rot) * o.hw * d; x.setTransform(c, s, -s, c, o.x * d, o.y * d); x.imageSmoothingQuality = 'high';
    const list = this.ribbons(o); this.o = o; this.blobs = [];
    for (const r of list) this.ribbon(r, 'b'); this.pieces(-1); if (o.rain > 0) this.rain(o); x.globalAlpha = 1; if (o.steam?.back) this.steam(o); o.cup(x);
    x.globalCompositeOperation = 'source-atop'; for (const r of list) this.shade(r); for (const [bx, by, bs, ba] of this.blobs) { const g = x.createRadialGradient(bx, by + bs * 0.22, 0, bx, by + bs * 0.22, bs * 0.75); g.addColorStop(0, `rgba(20,8,2,${ba})`); g.addColorStop(1, 'rgba(20,8,2,0)'); x.fillStyle = g; x.fillRect(bx - bs, by - bs, bs * 2, bs * 2.2); }
    x.globalCompositeOperation = 'source-over'; for (const r of list) this.ribbon(r, 'f'); this.pieces(1); x.globalAlpha = 1; if (o.steam && !o.steam.back) this.steam(o);
  }
  /** بخار من محاكاة سائل: 40 لقطة تذوب وحدة بالثانية وتنعاد بدون قطع. x وy مكان طلوعه بوحدة hw */
  steam({ x: cx, y: cy, rot, hw, time, steam: { a, y = 0, w, h } }) {
    const im = pic('i/steam'), { x, d } = this; if (!im.ok || a < 0.01) return; const SW = 128, SH = 192, f = (time * 9) % 40, i = f | 0, m = f - i;
    x.save(); x.setTransform(d, 0, 0, d, (cx - Math.sin(rot) * y * hw) * d, (cy + Math.cos(rot) * y * hw) * d); w *= hw; h *= hw;
    for (const [k, q] of [[i, 1 - m], [(i + 1) % 40, m]]) { x.globalAlpha = a * q; x.drawImage(im, (k % 8) * SW, ((k / 8) | 0) * SH, SW, SH, -w / 2, -h, w, h); }
    x.restore();
  }

  /** السوائل الملتفة: الكوب الطويل يشيل ثنتين والقصير وحدة، واللي قبلها ترجع للكوب حتى الكوب يبقى واضح */
  ribbons(o) {
    const n = o.parts.length, keep = o.top > 1.6 ? 1 : 0, L = o.parts.map((p, j) => ({ p, j })).filter((r) => r.p in RIB), out = [];
    L.forEach((r, i) => {
      const t = ramp(o.q, r.j, r.j + 0.85); if (t <= 0) return; const later = L.slice(i + 1).reduce((a, w) => a + ramp(o.q, w.j, w.j + 0.6), 0), back = clamp(later - keep), k = (t < 1 ? t * 12 : 12 + (RN - 13) * ramp(o.q, r.j + 0.85, n + 0.5)) * (1 - ease(back)); if (k < 0.6) return;
      const set = rib(RIB[r.p]), f = pick(set, Math.round(k)); if (f >= 0) out.push({ f: set.f[f], b: set.b[f], flip: i % 2, y: keep && i % 2 ? 0.5 : 0, id: RIB[r.p] + f });
    });
    if (o.pour > 0) { const set = rib('milk'), f = pick(set, Math.round(o.pour * 14)); if (f >= 0) out.push({ f: set.f[f], b: set.b[f], flip: 0, y: 0, id: 'milk' + f }); }
    return out;
  }
  place(r, im, y, a) { const { x, o } = this, v = clamp(this.o.top / 2.13, 0.66, 1.02); x.save(); x.globalAlpha = a; x.scale(r.flip ? -1 : 1, v); if (im.im) x.drawImage(im.im, im.x, im.y, FW, FH, -3, -2.75 + r.y + y, 6, 5.5); else x.drawImage(im, -3, -2.75 + r.y + y, 6, 5.5); x.restore(); }
  ribbon(r, side) { this.place(r, r[side], 0, 1); }
  /** ظل السائل على الكوب */
  shade(r) { const { sx } = this; if (this.sid !== r.id) { this.sid = r.id; sx.globalCompositeOperation = 'source-over'; sx.clearRect(0, 0, 96, 88); sx.drawImage(r.f.im, r.f.x, r.f.y, FW, FH, 0, 0, 96, 88); sx.globalCompositeOperation = 'source-in'; sx.fillStyle = '#1c0a03'; sx.fillRect(0, 0, 96, 88); } this.place(r, this.sh, 0.16, 0.42); }

  at(p, t, y) { const { o } = this, e = ease(t), a = p.a + o.spin - (1 - e) * 2.1, R = mix(0.15, p.R, e), Y = mix(o.top - 0.15, y, e) + Math.sin(Math.PI * e) * 0.85 + Math.sin(o.time * 0.9 + p.w * 3) * 0.05 * e, X = Math.cos(a) * R, Z = Math.sin(a) * R, k = 8.5 / (8.5 - Z * CE - Y * SE); return { x: X * k, y: (-Y * CE + Z * SE) * k, k: k * Math.min(1, 0.25 + e * 1.6), front: Z > 0 && e > 0.3, z: Z }; }
  /** tilt أقل من 1: القطعة المسطحة تميل بالهوا */
  sprite(im, sx, sy, sw, sh, q, s, rot, a = 1, tilt = 1) { const { x } = this, w = s * q.k, h = ((w * sh) / sw) * tilt, c = Math.cos(rot), i = Math.sin(rot); x.globalAlpha = a; x.transform(c, i, -i, c, q.x, q.y); x.drawImage(im, sx, sy, sw, sh, -w / 2, -h / 2, w, h); const D = 1; x.transform(c * D, -i * D, i * D, c * D, 0, 0); x.translate(-q.x, -q.y); }
  pieces(side) {
    const { o } = this, T = (j) => ramp(o.q, j, j + 0.8); if (o.q <= 0) return;
    o.parts.forEach((p, j) => {
      const t = T(j); if (t <= 0) return; const A = clamp(t * 5);
      const old = 1 - 0.62 * ease(ramp(o.q - j, 1, 1.8)); // المكوّن اللي قبله يخف حتى يبين الجديد
      if (p in DUST) { const im = pic('i/' + DUST[p]); if (im.ok) for (let i = 0; i < GRAINS.length; i += j > 1 ? 2 : 1) { const g = GRAINS[i], tt = ramp(t, g.d, g.d + 0.55); if (tt <= 0) continue; const q = this.at({ a: g.a + j * 2.1, R: g.R, w: g.w }, tt, g.h + 0.55 * Math.sin(g.a + o.spin + 0.9 + j * 2)); if (q.front !== side > 0) continue; this.sprite(im, (g.n % 8) * 48, ((g.n / 8) | 0) * 48, 48, 48, q, g.s * 1.1, g.w + o.spin * 2, A * old); } }
      if (p in BITS) { const im = pic('i/bits'); if (im.ok) for (const g of CHIPS) { const tt = ramp(t, g.d, g.d + 0.55); if (tt <= 0) continue; const q = this.at({ a: g.a + j * 1.7, R: g.R, w: g.w }, tt, g.h + 0.45 * Math.sin(g.a + o.spin + j)); if (side < 0 && q.front && Math.abs(q.x) < 1 && g.s > 0.25) this.blobs.push([q.x, q.y, g.s * 1.3, 0.3 * t]); if (q.front !== side > 0) continue; this.sprite(im, g.n * 132, BITS[p] * 132, 132, 132, q, g.s * 1.25 * (0.55 + 0.45 * old), g.w + o.spin * 1.6 + o.time * 0.25, A); } }
      if (p in COOK) { const im = pic('i/cookie'); if (im.ok) for (const [i, c] of DISCS.entries()) { const q = this.at({ a: c.a + j * 2.1, R: c.R, w: c.w }, t, c.y + (j - 1) * 0.35); if (i && old < 0.99) q.k *= old + 0.2; if (side < 0 && q.front && Math.abs(q.x) < 1.2) this.blobs.push([q.x, q.y, c.s, 0.4 * t]); if (q.front !== side > 0) continue; this.sprite(im, COOK[p] * 330, 0, 330, 330, q, c.s, c.a + o.spin * 0.9 * c.w + Math.sin(o.time * 0.5 + c.a) * 0.12, A); } }
      if (p in FRUIT) { const im = pic('i/f/' + p), hi = o.top * 0.3; if (im.ok) FRUIT[p].forEach(([n, sz, disc], i) => {
        const c = SPOTS[i], q = this.at({ a: c.a + j * 1.25, R: c.R, w: c.w }, t, c.y * (o.top / 1.9) + hi), s = sz * (0.5 + 0.5 * old), tw = o.spin * 0.7 * c.w + Math.sin(o.time * 0.5 + c.a) * 0.13;
        if (side < 0 && q.front && Math.abs(q.x) < 1.4) this.blobs.push([q.x, q.y, s, 0.38 * t]); if (q.front !== side > 0) return;
        this.sprite(im, n * 300, 0, 300, 300, q, s, (i % 2 ? 0.35 : -0.25) + tw, A, disc ? 0.72 + 0.28 * Math.cos(o.spin * 1.6 + o.time * 0.45 + i * 1.7) : 1);
      }); }
      if (p === 'dough') { const im = pic('i/dump'); if (im.ok) for (const c of DUMPS) { const q = this.at(c, t, c.y); if (side < 0 && q.front && Math.abs(q.x) < 1.2) this.blobs.push([q.x, q.y, c.s, 0.36 * t]); if (q.front !== side > 0) continue; this.sprite(im, (c.n % 3) * 300, ((c.n / 3) | 0) * 300, 300, 300, q, c.s, Math.sin(c.a + o.spin * 0.7) * 0.5 + Math.sin(o.time * 0.6 + c.a) * 0.1, A); } }
      if (p in SAUCE) { const im = pic('i/sauce'), q = this.at({ a: 1.15 + SAUCE[p] * 0.95 - j * 0.35 - o.spin * 0.72, R: 1.5, w: 1.3 + SAUCE[p] }, t, -0.5 + SAUCE[p] * 0.15); if (im.ok && q.front === side > 0) this.sprite(im, SAUCE[p] * 300, 0, 300, 300, q, 0.95, Math.sin(o.time * 0.7 + j) * 0.08, A); }
      if (p === 'ice') { const im = pic('i/cubes'); if (im.ok) for (const c of CUBES) { const q = this.at(c, t, o.top + c.y - 0.55 * ease(ramp(o.q - j, 1, 2))); if (q.front !== side > 0) continue; if (side < 0) q.dim = 1; this.sprite(im, c.n * 260, 0, 260, 260, q, c.s, c.a + o.spin * 0.8 * c.w + Math.sin(o.time * 0.5 + c.a) * 0.12, A); } }
      else if (p === 'strawberry') {
        const im = pic('i/berry'), hf = pic('i/berry_half');
        for (const c of BERRIES) {
          const q = this.at(c, t, c.y + o.top * 0.45); if (side < 0 && q.front && Math.abs(q.x) < 1.5) this.blobs.push([q.x, q.y, c.s, 0.4 * t]); if (q.front !== side > 0) continue;
          if (c.n < 0) { if (hf.ok) this.sprite(hf, 0, 0, 270, 420, q, c.s * 0.66, 0.5 + o.spin * 0.45 + Math.sin(o.time * 0.6) * 0.1, A); continue; }
          if (im.ok) { const f = Math.floor((((o.s * 74 + c.n) % 30) + 30) % 30); this.sprite(im, (f % 6) * 260, ((f / 6) | 0) * 260, 260, 260, q, c.s, Math.sin(o.time * 0.55 + c.a) * 0.12, A); }
        }
      } else if (p === 'matcha') {
        const im = pic('i/grain'); if (im.ok) for (const g of GRAINS) { const tt = ramp(t, g.d, g.d + 0.55); if (tt <= 0) continue; const q = this.at(g, tt, g.h - 0.35 + 0.72 * Math.sin(g.a + o.spin + 0.9)); if (q.front !== side > 0) continue; this.sprite(im, (g.n % 8) * 48, ((g.n / 8) | 0) * 48, 48, 48, q, g.s, g.w + o.spin * 2, A); }
      } else if (p in BALL) {
        const [n, s] = BALL[p], im = pic('i/' + p); if (im.ok) for (let i = 0; i < n; i++) { const g = BALLS[i], tt = ramp(t, g.d, g.d + 0.55); if (tt <= 0) continue; const q = this.at(g, tt, g.h + 0.2 - 0.7 * Math.sin(g.a + o.spin + 0.4)); if (side < 0 && q.front && Math.abs(q.x) < 1.1 && s > 0.1) this.blobs.push([q.x, q.y, s * 1.5, 0.32]); if (q.front !== side > 0) continue; this.sprite(im, 0, 0, 120, 120, q, s * g.s, 0, A); }
      }
    });
  }
  /** الدخولية: الثلج والفراولة والماتشا توگع من فوك جوّا الكوب */
  rain(o) {
    const up = (o.y / o.hw) + 1.5;
    for (const g of RAIN) {
      const t = ramp(o.rain, g.d, g.d + 0.44); if (t <= 0 || t >= 1) continue; const e = t * t, q = { x: g.x * (1 - e * 0.8), y: mix(-up, -o.top + 0.5, e), k: 1 }, a = clamp((1 - t) * 30);
      if (g.k === 'berry') { const im = pic('i/berry'), f = (g.n + Math.floor(t * 34)) % 30; if (im.ok) this.sprite(im, (f % 6) * 260, ((f / 6) | 0) * 260, 260, 260, q, 0.8 + g.s * 0.3, 0, a); }
      else if (g.k === 'ice') { const im = pic('i/cubes'); if (im.ok) this.sprite(im, (g.n % 3) * 260, 0, 260, 260, q, 0.42 + g.s * 0.22, g.w + t * 5, a); }
      else { const im = pic('i/grain'); if (im.ok) this.sprite(im, (g.n % 8) * 48, 0, 48, 48, q, 0.08 + g.s * 0.12, g.w + t * 7, a); }
    }
  }
}
