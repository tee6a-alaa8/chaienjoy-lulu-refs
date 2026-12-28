// المشهد: الكوب طاير بالنص، والمكونات الحقيقية تطلع من فمه وتلتف وراه وگدامه.
// كل القياسات بوحدة "نص عرض الكوب"، حتى تنضبط على كل أشكال الأكواب.
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ramp = (x, a, b) => clamp((x - a) / (b - a));
const ease = (x) => x * x * (3 - 2 * x);
const mix = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2, CE = Math.cos(0.2), SE = Math.sin(0.2);

const RIB = { milk: 'milk', yogurt: 'milk', espresso: 'coffee', coffee: 'coffee', chocolate: 'choco', caramel: 'caramel', tea: 'tea', blackTea: 'tea', goldenFlower: 'jasmine', jasmine: 'jasmine',
  saltedCaramel: 'caramel', hazelnutSauce: 'milk', belgian: 'choco', darkBelgian: 'choco', whiteBelgian: 'milk', belgianSauce: 'choco', nutella: 'choco', cream: 'milk', cloudCream: 'milk', dutchCheese: 'milk', creamCheese: 'milk', darkSauce: 'choco', chocoSauce: 'choco', pistachioSauce: 'pistachio', lotusSauce: 'lotus', blueberry: 'berry', soySauce: 'soy', spicyMayo: 'spicy', water: 'water' };
// حبات حقيقية بـ 12 خانة: مفردة ومتلاصقة. [عدد القطع، قياس الحبة، أول خانة متلاصقة، كم حبة عرض كل متلاصقة]
const BALL = { bubble: [20, 0.21, 8, 1.95], bobo: [20, 0.2, 8, 2.1], sago: [34, 0.17, 4, 2.3] };
// البودرة: موجات طايرة وانفجارات بقطعها وفتات. والقطع الحقيقية (السطر بصورة bits)، والكوكيز، وصحون الصوص
const DUST = { matcha: 'grain', chocoCake: 'cocoa', cocoaCake: 'cocoa', chocolateBits: 'cocoa', cocoaBiscuit: 'cocoa', biscuit: 'biscuit', protein: 'cream', biscuitBase: 'biscuit', cookie: 'biscuit', goldenTop: 'biscuit', cotton: 'cream', violetCream: 'violet' };
const BITS = { pistachioNut: 0, lotusCrumbs: 1, hazelnut: 2, almond: 6, rose: 3, hazelnutSauce: 2, belgian: 4, darkBelgian: 4, caramelTop: 5 };
// الفواكه والمكسرات: صور حقيقية (i/f/<المكوّن>.webp). كل قطعة: [أي صورة، حجمها مقارنة بنص عرض الكوب، قرص مسطّح يتقلب؟]
const FRUIT = {
  strawberry: [[0, 1.12], [1, 1.02], [2, 0.9], [1, 0.72], [0, 0.62]],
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
};
// أماكن القطع حول الكوب: الزاوية، البعد، الارتفاع
const SPOTS = [[2.35, 1.72, 0.12], [0.62, 1.86, -1.05], [4.75, 1.6, 0.72], [5.65, 1.95, -0.35], [3.5, 1.9, -1.35], [1.5, 1.78, 0.62], [0.05, 1.7, 0.5], [2.95, 1.62, -0.6]].map(([a, R, y], i) => ({ a, R, y, w: 0.65 + i * 0.13 }));
const COOK = { redVelvet: 0, newYork: 1, doubleChoc: 2 };
const SAUCE = { soySauce: 0, spicyMayo: 1 };

let seed = 5; const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }, gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
// a الزاوية، R البعد، y الارتفاع عن حافة الكوب، s الحجم
const CUBES = [[0.5, 1.45, 0.42, 0.66, 0], [2.6, 1.5, 0.12, 0.74, 1], [4.3, 1.2, 0.62, 0.54, 2], [5.5, 1.8, -0.2, 0.58, 3], [1.6, 1.75, -0.75, 0.46, 4], [3.4, 1.9, -1.1, 0.4, 5]].map(([a, R, y, s, n], i) => ({ a, R, y, s, n, w: 0.7 + i * 0.23 }));
const GRAINS = Array.from({ length: 64 }, () => { const big = rnd(); return { a: rnd() * TAU, R: 1.62 + gauss() * 0.42, h: gauss() * 0.42, s: big > 0.82 ? 0.13 + rnd() * 0.08 : 0.045 + rnd() * 0.07, n: (rnd() * 22) | 0, d: rnd() * 0.45, w: rnd() * TAU }; });
// موجات البودرة حول الكوب: الزاوية، البعد، الارتفاع، العرض، أي موجة (0-2) أو انفجار (3-5)، متى تطلع
const PLUMES = [[2.5, 1.5, -0.05, 1.75, 0, 0], [0.35, 1.6, 0.05, 1.5, 1, 0.1], [4.5, 1.45, 0.25, 1.7, 2, 0.2], [1.35, 1.62, -0.5, 1.15, 3, 0.16], [3.45, 1.72, 0.55, 1.05, 4, 0.26], [5.55, 1.7, -0.45, 1.05, 5, 0.32]].map(([a, R, y, s, n, d], i) => ({ a, R, y, s, n, d, w: 0.7 + i * 0.2 }));
const BALLS = Array.from({ length: 46 }, () => ({ a: rnd() * TAU, R: 1.45 + rnd() * 0.75, h: gauss() * 0.75, s: 0.75 + rnd() * 0.5, d: rnd() * 0.45, w: rnd() * TAU }));
const RAIN = Array.from({ length: 34 }, (_, i) => ({ x: gauss() * 2.3, d: rnd() * 0.56, k: i % 7 === 0 ? 'berry' : i % 3 === 0 ? 'ice' : 'grain', n: (rnd() * 30) | 0, s: rnd(), w: rnd() * TAU }));
const CHIPS = Array.from({ length: 30 }, (_, i) => ({ a: (i / 30) * TAU + rnd() * 0.5, R: 1.35 + rnd() * 0.85, h: gauss() * 0.8, s: i % 5 ? 0.13 + rnd() * 0.15 : 0.3 + rnd() * 0.1, n: (rnd() * 8) | 0, d: rnd() * 0.45, w: rnd() * TAU }));
const DISCS = [[2.5, 1.5, 0.35, 1.05], [0.35, 1.75, -0.5, 0.72], [4.6, 1.45, 0.75, 0.62]].map(([a, R, y, s], i) => ({ a, R, y, s, w: 0.8 + i * 0.2 }));
const DUMPS = [[2.45, 1.42, 0.35, 0.74, 0], [0.55, 1.5, -0.35, 0.7, 1], [4.55, 1.35, 0.95, 0.58, 2], [5.6, 1.6, 0.3, 0.56, 3], [3.5, 1.62, -0.55, 0.56, 4], [1.5, 1.45, 0.85, 0.5, 0]].map(([a, R, y, s, n], i) => ({ a, R, y, s, n, w: 0.6 + i * 0.17 }));

/** كل مكوّن لازم إله شي حقيقي يطير */
/** أي صورة لكل مكوّن، لصوره الصغيرة (tools/thumbs.py) */
export const KIND = { BALL: Object.keys(BALL), RIB, DUST, BITS, FRUIT: Object.keys(FRUIT) };
export const hasPiece = (p) => p === 'ice' || ['dough', 'steamed', 'beefFill', 'chickenFill'].includes(p) || [BALL, RIB, DUST, BITS, COOK, FRUIT, SAUCE].some((o) => p in o);
export class Scene {
  constructor(gl) { this.gl = gl; }
  /** يحضّر صور مكونات المشروب */
  warm(parts) {
    const T = (n) => this.gl.tex(n); T('i/dew');
    for (const p of parts) { if (p === 'ice') T('i/cubes'); if (p in BALL) T('i/' + p); if (p in RIB) { T('l/map'); T('l/' + RIB[p]); } if (p in DUST) T('i/' + DUST[p]); if (p in BITS) T('i/bits'); if (p in COOK) T('i/cookie'); if (p in FRUIT) T('i/f/' + p); if (p in SAUCE) T('i/sauce'); if (p === 'dough') T('i/dump'); }
  }
  intro() { return Promise.all(['l/map', 'l/milk', 'i/cubes', 'i/f/strawberry', 'i/grain'].map((n) => this.gl.tex(n).ready)); }

  /** o: { x, y مركز الكوب، hw نص عرضه، top نص ارتفاعه بوحدة hw، rot، cup() يرسم الكوب، parts، id، q تقدم المكونات، spin، time، rain، pour، steam، glow } */
  draw(o) {
    const { gl } = this; this.o = o; this.cs = Math.cos(o.rot) * o.hw; this.sn = Math.sin(o.rot) * o.hw; this.blobs = [];
    if (o.glow) { const [r, g, b, a] = o.glow, s = o.hw * 6.4; gl.spr(gl.soft, o.x - (o.gx ?? 0), o.y, s * 1.1, s * 1.35, 0, 0, 0, 64, 64, r, g, b, a); }
    const list = this.ribbons(o); for (const r of list) this.ribbon(r, 1); this.pieces(-1); if (o.rain > 0) this.rain(o); if (o.steam?.back) this.steam(o); o.cup();
    gl.blend('atop'); for (const r of list) this.ribbon(r, 0, 0.5, 0.13); for (const [x, y, s, a] of this.blobs) { const [X, Y] = this.pt(x, y + s * 0.22); gl.spr(gl.soft, X, Y, s * 1.7 * o.hw, s * 1.7 * o.hw, 0, 0, 0, 64, 64, 0.07, 0.03, 0.01, a * 1.15); }
    gl.blend('over'); for (const r of list) this.ribbon(r, 0); this.pieces(1); if (o.steam && !o.steam.back) this.steam(o); o.team?.();
  }
  pt(x, y) { const { o, cs, sn } = this; return [o.x + cs * x - sn * y, o.y + sn * x + cs * y]; }
  /** بخار من محاكاة سائل: 40 لقطة تذوب وحدة بالثانية. وللبارد نفسه مقلوب وينزل مثل هوا الثلج */
  steam({ x: cx, y: cy, rot, hw, time, steam: { a, y = 0, w, h, cold } }) {
    const t = this.gl.tex('i/steam'); if (!t.ok || a < 0.01) return; const f = (time * (cold ? 5 : 9)) % 40, i = f | 0, m = f - i, X = cx - Math.sin(rot) * y * hw, Y = cy + Math.cos(rot) * y * hw, W = w * hw, H = h * hw, d = cold ? 1 : -1;
    for (const [k, q] of [[i, 1 - m], [(i + 1) % 40, m]]) this.gl.spr(t, X, Y + (d * H) / 2, W, H, cold ? Math.PI : 0, (k % 8) * 128, ((k / 8) | 0) * 192, 128, 192, 1, 1, 1, a * q);
  }

  /** السوائل الملتفة: الكوب الطويل يشيل ثنتين والقصير وحدة، واللي قبلها ترجع للكوب حتى الكوب يبقى واضح */
  ribbons(o) {
    const keep = o.top > 1.6 ? 1 : 0, L = o.parts.map((p, j) => ({ p, j })).filter((r) => r.p in RIB), out = [];
    const S = o.parts.indexOf('sago'); // حبات الساغو بيضة، فالحليب يرجع للكوب من يجي دورها حتى تبين
    L.forEach((r, i) => {
      const t = ramp(o.q, r.j, r.j + 0.92); if (t <= 0) return; const later = L.slice(i + 1).reduce((a, w) => a + ramp(o.q, w.j, w.j + 0.62), 0) + (r.j < S ? 2 * ramp(o.q, S - 0.1, S + 0.42) : 0), back = clamp(later - keep);
      if (back < 1) out.push({ k: RIB[r.p], to: ease(t) * 0.55 + t * 0.53, from: back > 0 ? -0.06 + ease(back) * 1.14 : -0.1, flip: i % 2 ? -1 : 1, dy: keep && i % 2 ? 0.5 : 0 });
    });
    if (o.pour > 0) out.push({ k: 'milk', to: ease(ramp(o.pour, 0, 0.55)) * 1.08, from: -0.1 + ease(ramp(o.pour, 0.5, 1)) * 1.2, flip: 1, dy: 0 }); return out;
  }
  ribbon(r, side, shade = 0, y = 0) { const { o } = this; this.gl.liquid(r.k, o.x, o.y, o.hw, o.rot, { side, from: r.from, to: r.to, flip: r.flip, dy: r.dy + y, v: clamp(o.top / 2.13, 0.66, 1.02), time: o.time, shade }); }

  at(p, t, y) { const { o } = this, e = ease(t), a = p.a + o.spin - (1 - e) * 2.1, R = mix(0.15, p.R, e), Y = mix(o.top - 0.15, y, e) + Math.sin(Math.PI * e) * 0.85 + Math.sin(o.time * 0.9 + p.w * 3) * 0.05 * e, X = Math.cos(a) * R, Z = Math.sin(a) * R, k = 8.5 / (8.5 - Z * CE - Y * SE); return { x: X * k, y: (-Y * CE + Z * SE) * k, k: k * Math.min(1, 0.25 + e * 1.6), front: Z > 0 && e > 0.3, z: Z }; }
  /** tilt أقل من 1: القطعة المسطحة تميل بالهوا */
  sprite(t, u, v, uw, vh, q, s, rot, a = 1, tilt = 1) { const w = s * q.k * this.o.hw, [X, Y] = this.pt(q.x, q.y), d = q.front ? 1 : 0.8 + 0.2 * clamp(1 + q.z * 0.6); this.gl.spr(t, X, Y, w, ((w * vh) / uw) * tilt, rot + this.o.rot, u, v, uw, vh, d, d, d, a); }
  /** موجة بودرة: راسها الكثيف باتجاه الحركة وذيلها وراها، وتضيق وهي تلف من گدام لوره */
  plume(t, n, q, s, a, al, rot) { const f = Math.sin(a), k = Math.max(0.74, Math.abs(f)), w = 1.22 * s * q.k * this.o.hw, [X, Y] = this.pt(q.x, q.y), d = q.front ? 1 : 0.84, m = f < 0, u = (n % 3) * 480, v = ((n / 3) | 0) * 480; this.gl.spr(t, X, Y, w * k, w, rot + this.o.rot, m ? u + 480 : u, v, m ? -480 : 480, 480, d, d, d, al * (0.55 + 0.45 * k)); }
  pieces(side) {
    const { o, gl } = this; if (o.q <= 0) return; const mine = (q) => q.front === side > 0, near = (q, s, a, lim = 1.2) => { if (side < 0 && q.front && Math.abs(q.x) < lim) this.blobs.push([q.x, q.y, s, a]); };
    o.parts.forEach((p, j) => {
      const t = ramp(o.q, j, j + 0.8); if (t <= 0) return; const A = clamp(t * 5), old = 1 - 0.62 * ease(ramp(o.q - j, 1, 1.8)); // المكوّن اللي قبله يصغر حتى يبين الجديد
      if (p in DUST) { const im = gl.tex('i/' + DUST[p]); if (im.ok) {
        const ring = (x) => 0.5 * Math.sin(x + o.spin + 0.9 + j * 2);
        for (const c of PLUMES) { const tt = ramp(t, c.d, c.d + 0.6); if (tt <= 0) continue; const e = { a: c.a + j * 1.9, R: c.R, w: c.w }, q = this.at(e, tt, c.y + ring(e.a)); if (mine(q)) this.plume(im, c.n, q, c.s * (0.45 + 0.55 * old), e.a + o.spin - (1 - ease(tt)) * 2.1, Math.min(1, tt * 2.6) * (0.35 + 0.65 * old), Math.sin(o.time * 0.4 + c.a) * 0.08); }
        for (const g of GRAINS) { const tt = ramp(t, g.d, g.d + 0.55); if (tt <= 0) continue; const q = this.at({ a: g.a + j * 2.1, R: g.R, w: g.w }, tt, g.h + 1.1 * ring(g.a + j * 0.1)); if (mine(q)) this.sprite(im, g.n * 64, 960, 64, 64, q, g.s, g.w + o.spin * 2, A * old); }
      } }
      if (p in BITS) { const im = gl.tex('i/bits'); if (im.ok) for (const g of CHIPS) { const tt = ramp(t, g.d, g.d + 0.55); if (tt <= 0) continue; const q = this.at({ a: g.a + j * 1.7, R: g.R, w: g.w }, tt, g.h + 0.45 * Math.sin(g.a + o.spin + j)); if (g.s > 0.25) near(q, g.s * 1.3, 0.3 * t, 1); if (mine(q)) this.sprite(im, g.n * 176, BITS[p] * 176, 176, 176, q, g.s * 1.25 * (0.55 + 0.45 * old), g.w + o.spin * 1.6 + o.time * 0.25, A); } }
      if (p in COOK) { const im = gl.tex('i/cookie'); if (im.ok) for (const [i, c] of DISCS.entries()) { const q = this.at({ a: c.a + j * 2.1, R: c.R, w: c.w }, t, c.y + (j - 1) * 0.35); if (i && old < 0.99) q.k *= old + 0.2; near(q, c.s, 0.4 * t); if (mine(q)) this.sprite(im, COOK[p] * 330, 0, 330, 330, q, c.s, c.a + o.spin * 0.9 * c.w + Math.sin(o.time * 0.5 + c.a) * 0.12, A); } }
      if (p in FRUIT) { const im = gl.tex('i/f/' + p), hi = o.top * 0.3; if (im.ok) FRUIT[p].forEach(([n, sz, disc], i) => {
        const c = SPOTS[i], q = this.at({ a: c.a + j * 1.25, R: c.R, w: c.w }, t, c.y * (o.top / 1.9) + hi), s = sz * (0.5 + 0.5 * old), tw = o.spin * 0.7 * c.w + Math.sin(o.time * 0.5 + c.a) * 0.13; near(q, s, 0.38 * t, 1.4);
        if (mine(q)) this.sprite(im, n * im.h, 0, im.h, im.h, q, s, (i % 2 ? 0.35 : -0.25) + tw, A, disc ? 0.72 + 0.28 * Math.cos(o.spin * 1.6 + o.time * 0.45 + i * 1.7) : 1);
      }); }
      if (p === 'dough') { const im = gl.tex('i/dump'), cut = o.id === 'dumpling_chicken' ? 5 : 4; if (im.ok) for (const c of DUMPS) { const n = c.n === 4 ? cut : c.n, q = this.at(c, t, c.y); near(q, c.s, 0.36 * t); if (mine(q)) this.sprite(im, (n % 3) * 480, ((n / 3) | 0) * 480, 480, 480, q, c.s, Math.sin(c.a + o.spin * 0.7) * 0.5 + Math.sin(o.time * 0.6 + c.a) * 0.1, A); } }
      if (p in SAUCE) { const im = gl.tex('i/sauce'), q = this.at({ a: 1.15 + SAUCE[p] * 0.95 - j * 0.35 - o.spin * 0.72, R: 1.42, w: 1.3 + SAUCE[p] }, t, -0.42 + SAUCE[p] * 0.12); if (im.ok && mine(q)) this.sprite(im, SAUCE[p] * im.h, 0, im.h, im.h, q, 0.62, Math.sin(o.time * 0.7 + j) * 0.08, A); }
      if (p === 'ice') { const im = gl.tex('i/cubes'); if (im.ok) for (const c of CUBES) { const q = this.at(c, t, o.top + c.y - 0.55 * ease(ramp(o.q - j, 1, 2))); if (mine(q)) this.sprite(im, c.n * im.h, 0, im.h, im.h, q, c.s, c.a + o.spin * 0.8 * c.w + Math.sin(o.time * 0.5 + c.a) * 0.12, A); } }
      if (p in BALL) { const [n, s, C, wide] = BALL[p], im = gl.tex('i/' + p); if (im.ok) for (let i = 0; i < n; i++) {
        const g = BALLS[i], sg = p === 'sago', d = sg ? g.d * 0.6 : g.d, tt = ramp(t, d, d + 0.55); if (tt <= 0) continue; const q = this.at(g, tt, g.h + 0.2 - 0.7 * Math.sin(g.a + o.spin + 0.4)), pack = sg ? i % 3 < 2 : i % 4 === 3, c = pack ? C + (i % (12 - C)) : i % C, z = s * g.s * (pack ? (sg && c > 7 ? 3.1 : wide) : 1);
        near(q, z * (pack ? 0.8 : 1.4), sg ? 0.24 : 0.34, 1.1); if (mine(q)) this.sprite(im, (c % 6) * 240, ((c / 6) | 0) * 240, 240, 240, q, z, Math.sin(o.spin * 0.8 + o.time * 0.35 + g.w) * (pack ? 0.5 : 0.22), A); // تتمايل وما تدور، حتى لمعة الضوء تبقى من فوگ
      } }
    });
  }
  /** الدخولية: الثلج والفراولة والماتشا توگع من فوك جوّا الكوب */
  rain(o) {
    const { gl } = this, up = o.y / o.hw + 1.5, F = gl.tex('i/f/strawberry'), I = gl.tex('i/cubes'), G = gl.tex('i/grain');
    for (const g of RAIN) {
      const t = ramp(o.rain, g.d, g.d + 0.44); if (t <= 0 || t >= 1) continue; const e = t * t, q = { x: g.x * (1 - e * 0.8), y: mix(-up, -o.top + 0.5, e), k: 1, front: true, z: 1 }, a = clamp((1 - t) * 30);
      if (g.k === 'berry') { if (F.ok) this.sprite(F, (g.n % 3) * F.h, 0, F.h, F.h, q, 0.8 + g.s * 0.3, g.w + t * 4, a); }
      else if (g.k === 'ice') { if (I.ok) this.sprite(I, (g.n % 6) * I.h, 0, I.h, I.h, q, 0.46 + g.s * 0.24, g.w + t * 5, a); }
      else if (G.ok) this.sprite(G, (g.n % 12) * 64, 960, 64, 64, q, 0.09 + g.s * 0.13, g.w + t * 7, a);
    }
  }
}
