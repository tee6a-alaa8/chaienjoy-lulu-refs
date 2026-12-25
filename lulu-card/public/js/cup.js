// كوب المشروب: صورة الكوب الحقيقية من المنيو تنكشف من القاع لفوگ ويا كل طبقة ينزلها اللاعب.
// تستخدمه اللعبة، والكوب الكبير بالشلّة، وصورة المشاركة، حتى الشكل يطلع نفسه بكل مكان.
import { INGREDIENTS, FILL } from '/shared/kitchen.js';
import { OUTLINE, STYLE, TINT, GARNISH, BITS } from './cup-art.js';
export const CUP_W = 560, CUP_H = 860;
const DIR = 'img/kitchen/'; const CX = 280, BASE = 742; const TAU = Math.PI * 2;
const G = { cold: { H: 585, X: 166 }, coffee: { H: 410, X: 190 } }; const KY = .05; // الكاميرا تقريباً بمستوى الكوب، فوجه الشراب خط رفيع
const lerp = (a, b, t) => a + (b - a) * t; const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const SOLID = new Set(['pearl', 'corn', 'strawberry', 'mango', 'peach', 'cocojelly', 'sago', 'bobo', 'pomegranate']);
export const isSolid = (k) => SOLID.has(k);
const cache = new Map();
export function art(name) {
  if (!cache.has(name)) cache.set(name, new Promise((ok, no) => { const i = new Image(); i.decoding = 'async'; i.onload = () => (i.decode ? i.decode().catch(() => { }) : Promise.resolve()).then(() => { i.ready = true; ok(i); }); i.onerror = () => { cache.delete(name); no(new Error(name)); }; i.src = `${DIR}${name}.webp`; cache.set(`${name}!`, i); }));
  return cache.get(name);
}
export const got = (name) => { const i = cache.get(`${name}!`); return i?.ready ? i : null; };
const rad = (cup, f) => { const P = OUTLINE[cup]; const t = clamp(1 - f, 0, 1) * 20; const i = Math.min(19, Math.floor(t)); return lerp(P[i], P[i + 1], t - i) * G[cup].H; };
const place = (style) => { const [w, h, cx, cy, rx, ry] = STYLE[style]; const x = CX - w / 2, y = BASE + 4 - h * .9893; return { x, y, w, h, cx: x + cx, cy: y + cy, rx, ry }; };
// وجه الشراب عند الارتفاع f (0 القاع، 1 الحافة): [x, y, نصف العرض، نصف السمك]
export function ring(drink, f) {
  const cup = drink.cup; const t = clamp(f, 0, 1);
  if (cup === 'hot') { const p = place(drink.style); const u = 1 - t; return [p.cx, p.cy + u * p.ry * .95, p.rx * (1 - .22 * u), p.ry * (1 - .22 * u)]; }
  const r = rad(cup, t); return [CX, BASE - t * G[cup].H, r, r * KY];
}
// وين يوگف الكوب على الأرض، وشكد عرضه من جوّه
export const foot = (drink) => (drink.cup === 'hot' ? [CX, BASE, place(drink.style).rx * .74] : [CX, BASE, rad(drink.cup, .06)]);
export const mouth = (drink) => (drink.cup === 'hot' ? place(drink.style).cy : BASE - G[drink.cup].H);
const hex = (h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); const css = (c, a = 1) => `rgba(${c.map((v) => Math.round(v)).join(',')},${a})`; const mixc = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const MIXED = { cornmilk: '#F6E2A2' }; // الخليط بعد الخلاط
export const tone = (k) => hex((INGREDIENTS[k]?.c || MIXED[k] || '#E9D2B0').slice(1));
// لون وجه الشراب: من صورة المنيو نفسها
export function shade(drink, ing, p = 1) {
  const s = TINT[drink.id]?.[0]; if (!s) return tone(ing); if (drink.cup === 'hot') return ing === 'mix' ? hex(s) : tone(ing);
  if (drink.cup === 'coffee') return ing === 'mix' ? (p > .84 ? [214, 168, 100] : [58, 28, 15]) : tone(ing); const n = s.length / 6; return hex(s.substr(clamp(Math.round(p * n - .5), 0, n - 1) * 6, 6));
}
// كل صور هذا المشروب، حتى تنحمل قبل ما يبدي الوقت
export function cupArt(drink) {
  const out = [`f-${drink.id}`, drink.cup === 'hot' ? `hc-${drink.style}` : `e-${drink.cup}`]; if (drink.cup === 'cold') out.push('print'); if (drink.close === 'seal') out.push(...CAP[drink.cup].art); if (GARNISH[drink.id]) out.push(`g-${drink.id}`);
  const bits = new Set(); drink.steps.forEach((s) => { if (BITS[s.ing] && s.b != null) bits.add(s.ing); if (s.tool === 'ice') bits.add('ice'); if (s.tool === 'sprinkle') bits.add(drink.top); }); bits.forEach((k) => out.push(`bit-${k}`)); return out;
}
export const loadCup = (drink) => Promise.all(cupArt(drink).map(art));
// قطعة مكوّن وحدة. i يختار شكلها من الصورة
export function drawBit(c, k, x, y, z, r = 0, i = 0) {
  const im = got(`bit-${k}`); if (!im) return false; const n = BITS[k] || 1; const w = (im.naturalWidth || im.width) / n; c.save(); c.translate(x, y); c.rotate(r); c.drawImage(im, (Math.abs(i) % n) * w, 0, w, im.naturalHeight || im.height, -z / 2, -z / 2, z, z); c.restore(); return true;
}
const SIZE = { pearl: 34, bobo: 32, sago: 21, corn: 34, strawberry: 62, mango: 48, peach: 56, cocojelly: 46, pomegranate: 27, ice: 74 }; export const bitSize = (k) => SIZE[k] || 44;
const rnd = (i) => { const v = Math.sin(i * 127.1 + 3.7) * 43758.5; return v - Math.floor(v); };

// st: { drink, layers: [{ ing, h, b }] (h ارتفاع فعلي، b رقم الطبقة بالوصفة), full: الكوب يكمل للحافة ويا الكبس، closed: غلاف الكبس (0 لـ 1)، lid: القبة الشفافة (0 لـ 1),
//       heart, heartY, whole: الفواكه بعدها ما انهرست (0 لـ 1), wob: ميلان وجه السائل، rip: حلقات على الوجه، ice: كم مكعب، sauce: { key, v }, mash: شكد انهرس، top: { key, n } رشّة، art: وجه الحليب }
export function drawCup(ctx, st, x = 0, y = 0, scale = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale); const L = []; let f = 0; const full = clamp(st.full || 0, 0, 1); const grow = lerp(1, 1 / Math.max(.2, st.layers.reduce((a, l) => a + Math.max(0, l.h), 0)), full);
  st.layers.forEach((l, i) => { if (!(l.h > .001)) return; const band = st.drink.lay[l.b ?? i]; const b = Math.min(1, f + l.h * grow); const p0 = band ? band[1] : 0, p1 = band ? band[2] : 1; const k = clamp(l.h / ((p1 - p0) * FILL), 0, 1); const e = clamp((k - .72) / .2, 0, 1); // وقت الصب الصورة تنكشف من القاع، وقريب النهاية تكمل طبقتها
    L.push({ ing: l.ing, a: f, b, k, p: [p0, lerp(p0, p1, lerp(k, 1, e * e * (3 - 2 * e)))] }); f = b; });
  (st.drink.cup === 'hot' ? paper : clear)(ctx, st, L, f, full); ctx.restore();
}
function clear(c, st, L, f, full) {
  const { drink } = st, cup = drink.cup, { H, X } = G[cup]; const put = (n, dx, dy, w) => { const i = got(n); if (i) c.drawImage(i, dx, dy, w, w * (i.naturalHeight || i.height) / (i.naturalWidth || i.width)); };
  const ey = cup === 'cold' ? 122.4 : 297.3; const yS = BASE - f * H; const lid = clamp(Number(st.closed) || 0, 0, 1); put(`e-${cup}`, 80, ey, 400);
  // الطبعة على الجزء الفارغ بس: الجزء المليان طبعته من الصورة
  const T = TINT[drink.id]; const pr = cup === 'cold' && f < .8 && got('print'); if (pr && T?.length > 1) { const [, dx, dy, s] = T; const w = 200 * s, h = w * pr.height / pr.width; c.save(); c.beginPath(); c.rect(CX - 170, BASE - H - 20, 340, yS - 2 - (BASE - H - 20)); c.clip(); c.globalAlpha *= .85; c.drawImage(pr, CX - w / 2 + dx, 256.5 + 134.3 + dy - h / 2, w, h); c.restore(); }
  if (st.sauce) ribbons(c, cup, st.sauce, f);
  const im = got(`f-${drink.id}`); const wob = st.wob || 0;
  if (im) L.forEach((l, i) => strip(c, im, cup, H, X, l.a, l.b, l.p, i === L.length - 1 ? wob : 0));
  const last = L.at(-1);
  if (last) {
    if (drink.bits?.includes(drink.lay.findIndex((b) => b[0] === last.ing)) || L.some((l, i) => drink.bits?.includes(i))) L.forEach((l, i) => { if (drink.bits?.includes(i)) heap(c, cup, H, l.ing, l.a, l.b, .9); });
    const r = rad(cup, f) * .985; const col = shade(drink, last.ing, last.p[1]); const solid = isSolid(last.ing);
    if (full < 1) { // وجه الشراب: قرص رفيع بيه لمعة
      c.save(); c.globalAlpha *= 1 - full; c.translate(CX, yS); c.rotate(wob); const g = c.createLinearGradient(-r, 0, r, 0); g.addColorStop(0, css(mixc(col, [30, 12, 4], .22))); g.addColorStop(.32, css(mixc(col, [255, 255, 255], .26))); g.addColorStop(1, css(mixc(col, [30, 12, 4], .16))); c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, r, r * KY, 0, 0, TAU); c.fill();
      c.lineWidth = 1.6; c.strokeStyle = css(mixc(col, [255, 255, 255], .6), .75); c.beginPath(); c.ellipse(0, 0, r - 1, r * KY, 0, .15, Math.PI - .15); c.stroke();
      if (!solid && st.rip?.length) for (const q of st.rip) { const R = r * (.1 + q.t * .9); c.lineWidth = 4 * (1 - q.t) + .6; c.strokeStyle = `rgba(255,255,255,${(.6 * (1 - q.t) * q.p).toFixed(3)})`; c.beginPath(); c.ellipse(q.x * r * (1 - q.t), 0, R, R * KY, 0, 0, TAU); c.stroke(); }
      c.restore(); if (solid) crest(c, cup, last.ing, f, yS, r, (1 - full) * (1 - .85 * (st.mash || 0)));
    }
  }
  if (st.whole > .02 && L[0]) { heap(c, cup, H, L[0].ing, L[0].a, Math.min(L[0].b, L[0].a + .3), clamp(st.whole, 0, 1)); if (L.length < 2) crest(c, cup, L[0].ing, f, yS, rad(cup, f) * .985, clamp(st.whole, 0, 1)); }
  if (st.ice && lid < 1 && full < 1) cubes(c, cup, st, f, yS, im, H, X, L);
  if (st.top?.n) { const n = Math.min(26, st.top.n); const r0 = GARNISH[drink.id] ? 88 : rad(cup, 1) * .8; for (let i = 0; i < n; i++) { const a = rnd(i + 11) * TAU, q = Math.sqrt(rnd(i + 31)); drawBit(c, st.top.key, CX + Math.cos(a) * r0 * q, (GARNISH[drink.id] ? BASE - H - 42 + q * q * 26 : yS - 4) + Math.sin(a) * 7, 21, a, i); } }
  if (GARNISH[drink.id] && full > .02) { const i = got(`g-${drink.id}`); if (i) { const h = GARNISH[drink.id]; const e = Math.min(1, full * 1.2); c.save(); c.translate(CX, BASE - H + 8); c.scale(lerp(.8, 1, e), e); c.globalAlpha *= Math.min(1, full * 3); c.drawImage(i, -X, -h, 2 * X, h); c.restore(); } }
  if (lid) capped(c, cup, lid, clamp(st.lid || 0, 0, 1), st.heart, st.heartY || 0);
}
// شريحة من صورة المنيو: طبقة الوصفة [p0، p1] تنمط على ارتفاعها الفعلي [a، b]
const rowsOf = (a, b) => Math.max(2, Math.ceil((b - a) * 16) + 1); const buf = new Float32Array(48 * 40);
function strip(c, im, cup, H, X, a, b, p, wob) {
  const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height; const n = rowsOf(a, b); const at = (t) => { const f = lerp(a, b, t), q = lerp(p[0], p[1], t); const base = f < .001; return { y: base ? BASE + 3 : BASE - f * H, r: rad(cup, f), v: base ? .999 : (6 + (1 - q) * H) / (H + 10), u: rad(cup, q) / (2 * X), w: wob * t }; };
  if (c.isGL) {
    let k = 0; const push = (o, s) => { const x = s * o.r; buf[k] = CX + x; buf[k + 1] = o.y + x * o.w; buf[k + 2] = .5 + s * o.u; buf[k + 3] = o.v; buf[k + 4] = buf[k + 5] = buf[k + 6] = buf[k + 7] = 0; k += 8; }; let A = at(0);
    for (let i = 1; i < n; i++) { const B = at(i / (n - 1)); push(A, -1); push(A, 1); push(B, 1); push(A, -1); push(B, 1); push(B, -1); A = B; } c.mesh(im, buf.subarray(0, k)); return;
  }
  const m = Math.max(2, Math.ceil((b - a) * H / 7)); for (let i = 0; i < m; i++) { const A = at(i / m), B = at((i + 1) / m), M = at((i + .5) / m); const sy = B.v * ih, sh = Math.max(.5, (A.v - B.v) * ih); c.drawImage(im, (.5 - M.u) * iw, sy, 2 * M.u * iw, Math.min(sh, ih - sy), CX - M.r, B.y, 2 * M.r, A.y - B.y + .7); }
}
// وجه المكونات الصلبة: قطع حقيقية فوگ الطبقة
function crest(c, cup, k, f, yS, r, al) { if (al <= .02) return; const z = bitSize(k) * (k === 'strawberry' ? .8 : .92); const n = Math.max(3, Math.floor(2 * r / (z * .8))); c.save(); c.globalAlpha *= al; for (const [m, dy] of [[n - 1, -.52], [n, -.04]]) for (let i = 0; i < m; i++) { const u = i / (n - 1) * 2 - 1 + (m < n ? 1 / (n - 1) : 0); if (m < n && rnd(i * 3 + n) > .72) continue; drawBit(c, k, CX + u * (r - z * .5), Math.min(BASE - z * .46, yS + z * (dy + (rnd(i + 5) - .5) * .34)), z * (.86 + rnd(i + m) * .26), (rnd(i + 9) - .5) * 2.4, i + m); } c.restore(); }
function heap(c, cup, H, k, a, b, al) { const z = bitSize(k); c.save(); c.globalAlpha *= al; const rows = Math.max(1, Math.round((b - a) * H / (z * .72))); for (let j = 0; j < rows; j++) { const f = lerp(a, b, (j + .5) / rows), r = rad(cup, f); const n = Math.max(2, Math.floor(2 * r / (z * .86))); for (let i = 0; i < n; i++) drawBit(c, k, CX + ((i + .5 * (j % 2) + .25) / n * 2 - 1) * (r - z * .5), Math.min(BASE - f * H, BASE - z * .46), z, rnd(i + j * 7) * 6, i + j); } c.restore(); }
// مكعبات الثلج تطفي عالوجه، ونصها جوّه الشراب
const ICE = [[-.78, .04, .3], [.74, .02, -.2], [-.02, .02, .9], [-.40, -.60, .5], [.42, -.58, 1.3]];
function cubes(c, cup, st, f, yS, im, H, X, L) {
  const r = rad(cup, f), z = bitSize('ice') * (cup === 'coffee' ? 1.08 : .92); const room = clamp((1 - f) * 5, .16, 1); const n = Math.min(5, st.ice);
  for (let i = 0; i < n; i++) { const [u, v, a] = ICE[i]; const bob = Math.sin((st.t || 0) * 2.3 + i * 1.7) * 2; const yy = Math.max(BASE - H + z * .30, yS - z * .20 + v * z * room + bob); drawBit(c, 'ice', CX + u * (r - z * .42), yy, z, a + (st.wob || 0) * 3, i); }
  const l = L.at(-1); if (l && im) { const d = Math.min(l.b - l.a, z * .34 / H); c.save(); c.globalAlpha *= .62; strip(c, im, cup, H, X, f - d, f - .004, [lerp(l.p[0], l.p[1], 1 - d / (l.b - l.a)), l.p[1]], 0); c.restore(); }
}
// خيوط الصوص على الجدار: تنلف حول الكوب من فوگ لجوّه
const SAUCE = { choco: [74, 34, 16], caramel: [180, 98, 24], pistacream: [158, 178, 82] };
function ribbons(c, cup, { key, v }, f) {
  if (v <= 0) return; const col = SAUCE[key] || SAUCE.caramel; const N = 96, laps = 3.2, top = cup === 'cold' ? .9 : .92; c.lineJoin = c.lineCap = 'round';
  for (const back of [true, false]) { let open = false; c.beginPath(); for (let i = 0; i <= N * Math.min(1, v); i++) { const t = i / N; const a = t * laps * TAU + .6; const fy = lerp(top, .06, t) + Math.sin(a * 1.7) * .02; const z = Math.sin(a); const on = (z < 0) === back && fy > f - .01; const X = CX + Math.cos(a) * rad(cup, fy) * .965, Y = BASE - fy * G[cup].H + z * 9; if (on) { c[open ? 'lineTo' : 'moveTo'](X, Y); open = true; } else open = false; }
    c.lineWidth = back ? 9 : 14; c.strokeStyle = css(back ? mixc(col, [255, 255, 255], .12) : col, back ? .45 : .92); c.stroke(); if (!back) { c.lineWidth = 3; c.strokeStyle = css(mixc(col, [255, 255, 255], .6), .55); c.stroke(); } }
}
// الكوب الورقي: نشوفه من فوگ شوية، والشراب يصعد جوّه الفوهة
function paper(c, st, L, f, full) {
  const { drink } = st, P = place(drink.style); const base = got(`hc-${drink.style}`), im = got(`f-${drink.id}`); const shut = drink.id === 32 ? clamp(Number(st.closed) || 0, 0, 1) : 0; c.save(); c.globalAlpha *= 1 - clamp(shut * 2 - 1, 0, 1); if (base) c.drawImage(base, P.x, P.y, P.w, P.h);
  c.save(); c.beginPath(); c.ellipse(P.cx, P.cy, P.rx, P.ry, 0, 0, TAU); c.clip(); const last = L.at(-1);
  if (st.sauce) { const col = SAUCE[st.sauce.key]; for (let i = 0; i < 4; i++) { const v = clamp(st.sauce.v * 4 - i, 0, 1); if (!v) break; const u = .10 + i * .17; c.lineWidth = 10; c.strokeStyle = css(col, .92); c.beginPath(); c.ellipse(P.cx, P.cy + u * P.ry, P.rx * (1 - .1 * i - .05), P.ry * (1 - .1 * i - .05), 0, Math.PI, Math.PI + v * TAU); c.stroke(); } }
  if (last) {
    const [x, y, rx, ry] = ring(drink, f); const liq = [...L].reverse().find((l) => !isSolid(l.ing)); const under = L.findLast ? L.findLast((l) => !isSolid(l.ing) && l !== last) : null;
    if (liq) {
      const milk = last.ing === 'mix' || last.ing === 'milk'; const k = last.k; const from = under ? shade(drink, under.ing) : tone('milk'); const col = milk && under ? mixc(from, shade(drink, 'mix'), Math.min(1, k * 1.5)) : milk ? hex(TINT[drink.id][0]) : shade(drink, liq.ing);
      const g = c.createLinearGradient(x - rx, 0, x + rx, 0); g.addColorStop(0, css(mixc(col, [20, 8, 2], .26))); g.addColorStop(.4, css(mixc(col, [255, 255, 255], .10))); g.addColorStop(1, css(mixc(col, [20, 8, 2], .20))); c.fillStyle = g; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fill();
      c.lineWidth = 2; c.strokeStyle = css(mixc(col, [255, 255, 255], .45), .5); c.beginPath(); c.ellipse(x, y, rx - 1, ry - 1, 0, 0, TAU); c.stroke();
      if (st.swirl) { c.strokeStyle = `rgba(255,250,240,${.5 * st.swirl.a})`; c.lineWidth = 7; for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(x, y, rx * (.25 + i * .25), ry * (.25 + i * .25), 0, st.swirl.r + i, st.swirl.r + i + 2.2); c.stroke(); } }
      // رسمة الحليب من صورة المنيو تطلع ويا الصبّة
      if (milk && im && drink.id !== 32) { c.save(); c.globalAlpha *= clamp((k - .25) / .7, 0, 1) * (1 - full); c.translate(x, y); c.scale(rx / P.rx, ry / P.ry); const h = P.w * im.height / im.width; c.drawImage(im, P.x - P.cx, P.y - P.cy, P.w, h); c.restore(); }
      if (st.rip?.length) for (const q of st.rip) { const R = .12 + q.t * .85; c.lineWidth = 6 * (1 - q.t) + 1; c.strokeStyle = `rgba(255,255,255,${(.5 * (1 - q.t) * q.p).toFixed(3)})`; c.beginPath(); c.ellipse(x + q.x * rx, y, rx * R, ry * R, 0, 0, TAU); c.stroke(); }
    }
    L.forEach((l) => { if (!isSolid(l.ing)) return; const wet = liq ? clamp((f - l.b) * 6, 0, 1) : 0; if (wet >= 1) return; const [X, Y, RX, RY] = ring(drink, l.b); c.save(); c.globalAlpha *= 1 - wet; const z = bitSize(l.ing) * 1.05; const n = Math.ceil(26 * Math.min(1, (l.b - l.a) / .3)); for (let i = 0; i < n; i++) { const a = i * 2.399, q = Math.sqrt((i + .5) / 26); drawBit(c, l.ing, X + Math.cos(a) * RX * q * .92, Y + Math.sin(a) * RY * q * .9 - 6, z, a, i); } c.restore(); });
    if (st.ice && full < 1) for (let i = 0; i < Math.min(5, st.ice); i++) { const a = i * 1.26 + .5; drawBit(c, 'ice', x + Math.cos(a) * rx * .52, y + Math.sin(a) * ry * .42 - 8 + Math.sin((st.t || 0) * 2.3 + i) * 2, 76, a, i); }
  }
  c.restore(); c.restore();
  if (st.top?.n) { const [x, y, rx, ry] = ring(drink, f); const n = Math.min(26, st.top.n); for (let i = 0; i < n; i++) { const a = rnd(i + 11) * TAU, q = Math.sqrt(rnd(i + 31)) * .72; drawBit(c, st.top.key, x + Math.cos(a) * rx * q, y + Math.sin(a) * ry * q, 24, a, i); } }
  if (im && drink.id === 32) { const k = clamp(Number(st.closed) || 0, 0, 1); if (k) { const [w, h] = STYLE.y32; c.save(); c.globalAlpha *= Math.min(1, k * 1.6); c.drawImage(im, CX - w / 2, BASE + 4 - h * .9907 - (1 - k) * 40, w, h); c.restore(); } } else if (im && full > 0) { c.save(); c.globalAlpha *= full; c.drawImage(im, P.x, P.y, P.w, P.w * im.height / im.width); c.restore(); }
}

// ---------- الشيكر ----------
// صورته مرسومة بنفس كاميرا الأجهزة (11 درجة)، وقاعه على نفس أرض الكوب
const SH = { x: 21, y: 26, base: 719.6, rim: 142, r0: 117.6, r1: 153.2, k: .19 };
export const shakerRing = (f) => { const t = clamp(f, 0, 1); const r = lerp(SH.r0, SH.r1, t) * .94; return [CX, lerp(SH.base - 14, SH.rim, t), r, r * SH.k]; };
// items: المكونات اللي نزلت بيه، layers: السوائل، cap: الغطا (0 لـ 1)، slosh: شكد يخض، mash: هرس
export function drawShaker(ctx, st, x = 0, y = 0, scale = 1) {
  const c = ctx; c.save(); c.translate(x, y); c.scale(scale, scale); const t = st.t || 0, S = st.slosh || 0; let f = 0; const cols = []; (st.layers || []).forEach((l) => { if (l.h > .001) { cols.push([tone(l.ing), f, Math.min(.95, f + l.h)]); f = Math.min(.95, f + l.h); } });
  const mixed = st.mixed ? shade(st.drink, 'mix', .6) : null; const bits = (st.items || []).filter((k) => BITS[k]);
  if (f) { const [, yT, rT, eT] = shakerRing(f), [, yB, rB, eB] = shakerRing(0); const tilt = Math.sin(t * 13) * .12 * S; c.beginPath(); c.ellipse(CX, yB, rB, eB, 0, 0, Math.PI); c.lineTo(CX - rT, yT + rT * tilt); c.ellipse(CX, yT, rT, eT, -tilt, Math.PI, TAU); c.closePath(); c.save(); c.clip(); let below = yB + eB + 4;
    for (const [col, , b] of cols) { const yy = shakerRing(b)[1] - 34 * S; const q = mixed ? mixc(col, mixed, st.mixed) : col; const g = c.createLinearGradient(CX - rT, 0, CX + rT, 0); g.addColorStop(0, css(mixc(q, [20, 8, 2], .3), .94)); g.addColorStop(.3, css(mixc(q, [255, 255, 255], .16), .94)); g.addColorStop(1, css(mixc(q, [20, 8, 2], .26), .94)); c.fillStyle = g; c.fillRect(CX - 180, yy - 24, 360, below - yy + 26); below = yy; } c.restore();
    const q = mixed ? mixc(cols.at(-1)[0], mixed, st.mixed) : cols.at(-1)[0]; c.fillStyle = css(mixc(q, [255, 255, 255], .28), .95); c.beginPath(); c.ellipse(CX, yT, rT, eT, -tilt, 0, TAU); c.fill(); if (st.rip) for (const o of st.rip) { const R = .12 + o.t * .85; c.lineWidth = 5 * (1 - o.t) + 1; c.strokeStyle = `rgba(255,255,255,${(.5 * (1 - o.t)).toFixed(3)})`; c.beginPath(); c.ellipse(CX, yT, rT * R, eT * R, 0, 0, TAU); c.stroke(); } }
  // القطع: تتكوم بالقاع، وتطفي من يجي السائل، وتطاير من ينرج
  const N = bits.length ? Math.min(20, bits.length * 5) : 0; const m = st.mash || 0;
  for (let i = 0; i < N; i++) { const k = bits[Math.floor(i / N * bits.length)]; const z = (k === 'ice' ? 76 : k === 'lemon' ? 92 : k === 'mint' ? 66 : 70) * (k === 'lemon' ? 1 - m * .15 : 1 - m * .38); const pile = .05 + Math.floor(i / 3.2) * .092; let h = f ? Math.max(pile * .7, Math.min(f + .02, pile + f * .34)) : pile; if (S) h = clamp(h + (Math.sin(t * (11 + rnd(i) * 7) + i * 2) * .5 + .3) * .55 * S, .05, .9); const r = shakerRing(h)[2]; drawBit(c, k, CX + ((((i * .618) % 1) * 2 - 1) * (r - z * .42)) + Math.sin(t * 17 + i) * 16 * S, shakerRing(h)[1] - z * .1, z, rnd(i) * 6 + (S ? t * (6 + rnd(i) * 6) * S : 0), i); }
  if (f && !S && N) { c.save(); c.globalAlpha *= .34; const [, yT, rT] = shakerRing(f); c.fillStyle = css(mixed ? mixc(cols.at(-1)[0], mixed, st.mixed) : cols.at(-1)[0]); c.beginPath(); const [, yB, rB, eB] = shakerRing(0); c.ellipse(CX, yB, rB, eB, 0, 0, Math.PI); c.lineTo(CX - rT, yT); c.lineTo(CX + rT, yT); c.closePath(); c.fill(); c.restore(); }
  const g = got('m-shaker'); if (g) c.drawImage(g, SH.x, SH.y, 518, 756); const k = clamp(st.cap || 0, 0, 1); if (k) { const i = got('m-shakercap'); if (i) { c.globalAlpha *= Math.min(1, k * 2); c.drawImage(i, SH.x, SH.y - 135.5 - (1 - k) * 90, 518, 518 * i.height / i.width); } }
  c.restore();
}
// غلاف المحل الحقيقي: الكبسة المطبوعة، وفوگها القبة الشفافة، وسدادة القلب بالمدخنة. الصور الثلاثة بنفس الإطار
export const HEARTS = ['red', 'pink', 'yellow', 'green'];
// at: وين يگعد الغطا على الكوب، z: قياسه، y: خط الحافة بالصورة، top: شكد يرتفع. المشاريب: قبة وقلب. القهوة: ورقة مكشكشة وغطا مسطح
const CAP = { cold: { at: 146, z: 1, y: 159.4, top: 206, art: ['film', 'lid'] }, coffee: { at: 321, z: 1.17, y: 136.7, top: 52, art: ['cpaper', 'clid'] } };
export const crown = (drink) => (drink.close === 'seal' ? CAP[drink.cup].at - CAP[drink.cup].top * CAP[drink.cup].z : mouth(drink) - (GARNISH[drink.id] || (drink.cup === 'hot' ? 90 : 0)));
function capped(c, cup, film, lid, heart, dy) {
  const K = CAP[cup]; const f = got(K.art[0]), l = got(K.art[1]); c.save(); c.translate(CX, K.at); c.scale(K.z, K.z); const al = c.globalAlpha;
  if (f) { c.globalAlpha = al * Math.min(1, film * 2); c.drawImage(f, -200, -K.y - (1 - film) * 46, 400, 230); }
  if (l && lid) { const drop = (1 - lid) * 130; c.globalAlpha = al * Math.min(1, lid * 2.4); c.drawImage(l, -200, -K.y - drop, 400, 230); }
  const h = cup === 'cold' && heart && got(`heart-${heart}`); if (h) { c.globalAlpha = al; c.drawImage(h, -50, -226 + dy, 100, 130); }
  c.restore();
}
export const fullLayers = (drink) => drink.lay.map(([ing, a, b], i) => ({ ing, h: (b - a) * FILL, b: i }));
// الكوب مليان لحد هاي النسبة (للكوب الكبير بالشلّة)
export function partLayers(drink, k) { let f = clamp(k, 0, 1); return drink.lay.map(([ing, a, b], i) => { const q = clamp((f - a) / (b - a), 0, 1); return { ing, h: (b - a) * q * FILL, b: i }; }); }
