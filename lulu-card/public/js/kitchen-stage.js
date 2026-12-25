// مشهد المطبخ: بار التوبنك الحقيقي مال المحل، الكوب على الميزان، والأجهزة. كله صور ثلاثية الأبعاد تتركب على لوحة وحدة.
// الكاميرا تتنقل: من البار تقرب عالميزان، ومن محطة لمحطة تمشي على طول الكاونتر
import { INGREDIENTS } from '/shared/kitchen.js';
import { art, drawCup, drawShaker, drawBit, shakerRing, shade, ring, mouth, foot, crown, bitSize, cupArt, isSolid, HEARTS } from './cup.js';
import { BITS } from './cup-art.js';
import { createGL } from './gl2d.js';
import { decoded, breathe } from './bitmap.js';
const LIP = [.1035, .523]; const lerp = (a, b, t) => a + (b - a) * t; const clamp = (v, a, b) => Math.min(b, Math.max(a, v)); const ease = (t) => t * t * (3 - 2 * t);
const spring = (x = 0) => ({ x, v: 0, to: x }); const spr = (o, dt, k, d) => { const n = Math.max(1, Math.ceil(dt / .012)), q = dt / n; for (let i = 0; i < n; i++) { o.v += ((o.to - o.x) * k - o.v * d) * q; o.x += o.v * q; } return o.x; };
const back = (t) => { const c = 1.7; const u = t - 1; return 1 + (c + 1) * u * u * u + c * u * u; };
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const css = (c, a = 1) => `rgba(${c.map(Math.round).join(',')},${a})`; const mixc = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const A = { // نقاط التركيب على كل جهاز (نسبة من الصورة)
  jar: { w: 533, h: 558, in: [[134, 106], [399, 108], [372, 480], [165, 480]] },
  coffee: { w: 860, h: 1000, cup: [.4479, .8455], unit: .0868, nozzle: [[.4196, .6158], [.4755, .6158]], box: [.05, .1, .95, .945] },
  blender: { w: 860, h: 1000, jar: [[.3178, .151], [.6822, .151], [.6387, .6062], [.3613, .6062]], box: [.2, 0, .8, .975] },
  steamer: { w: 860, h: 1000, cup: [.4718, .9166], unit: .0939, tip: [.4727, .8223], lcd: [.5019, .1195, .6379, .2077], box: [.12, .03, .9, .985] },
  sealer: { w: 860, h: 1120, ring: [.5, .6736], unit: .1049, go: [.3712, .4437, .4708, .503], box: [.1, 0, .9, 1] },
};
// بار التوبنك (صورتين بنفس الكاميرا: الأغطية مسدودة ومفتوحة). زوايا كل علبة نسبة من الصورة
const BAR = { w: 936, h: 1200, front: .80, ledge: .1813, zoom: 1.5, tubs: { ice: [[0.0409,0.6305],[0.2209,0.6305],[0.2142,0.7328],[0.0298,0.7328]], bobo: [[0.2255,0.6305],[0.4055,0.6305],[0.4032,0.7328],[0.2188,0.7328]], strawberry: [[0.41,0.6305],[0.59,0.6305],[0.5922,0.7328],[0.4078,0.7328]], mango: [[0.5945,0.6305],[0.7745,0.6305],[0.7812,0.7328],[0.5968,0.7328]], peach: [[0.7791,0.6305],[0.9591,0.6305],[0.9702,0.7328],[0.7858,0.7328]], lemon: [[0.0518,0.5304],[0.2275,0.5304],[0.2211,0.6279],[0.0412,0.6279]], mint: [[0.232,0.5304],[0.4077,0.5304],[0.4055,0.6279],[0.2256,0.6279]], pomegranate: [[0.4121,0.5304],[0.5879,0.5304],[0.5899,0.6279],[0.4101,0.6279]], cocojelly: [[0.5923,0.5304],[0.768,0.5304],[0.7744,0.6279],[0.5945,0.6279]], dragon: [[0.7725,0.5304],[0.9482,0.5304],[0.9588,0.6279],[0.7789,0.6279]], banana: [[0.0621,0.435],[0.2338,0.435],[0.2277,0.528],[0.052,0.528]], pistachio: [[0.2381,0.435],[0.4098,0.435],[0.4077,0.528],[0.2321,0.528]], passion: [[0.4142,0.435],[0.5858,0.435],[0.5878,0.528],[0.4122,0.528]], protstraw: [[0.5902,0.435],[0.7619,0.435],[0.7679,0.528],[0.5923,0.528]], apricot: [[0.7662,0.435],[0.9379,0.435],[0.948,0.528],[0.7723,0.528]], sago: [[0.066,0.315],[0.2362,0.315],[0.2295,0.3915],[0.055,0.3915]], pearl: [[0.2405,0.315],[0.4106,0.315],[0.4084,0.3915],[0.2339,0.3915]], corn: [[0.4149,0.315],[0.5851,0.315],[0.5872,0.3915],[0.4128,0.3915]], nuts: [[0.5894,0.315],[0.7595,0.315],[0.7661,0.3915],[0.5916,0.3915]], protoreo: [[0.7638,0.315],[0.934,0.315],[0.945,0.3915],[0.7705,0.3915]] } };
export const inTub = (k) => k in BAR.tubs;
// محطات الكاونتر بالترتيب، حتى الحركة بيناتهن تكون باتجاه واحد ثابت
const STATION = { coffee: 1, blend: 2, steam: 3, seal: 4 };
export const setAnchors = (o) => { for (const k in o) Object.assign(A[k], o[k]); };
const UNIT = 142.5; // بكسل لكل وحدة بقاع صورة الكوب
export const stageArt = (drink) => {
  const n = new Set(['m-wall', 'm-scale', 'm-bar-closed', 'm-bar-open', 'm-bar-blur', ...cupArt(drink)]); if (drink.close === 'seal' && drink.cup === 'cold') [...HEARTS, 'gold'].forEach((k) => n.add(`heart-${k}`)); const held = (k) => { n.add(inTub(k) ? `tub-${k}` : `jug-${k}`); if (BITS[k]) n.add(`bit-${k}`); };
  for (const s of drink.steps) {
    if (s.tool === 'coffee') n.add(s.into || drink.cup === 'cold' ? 'pour-espresso' : 'm-coffee'); if (s.tool === 'pour') n.add(`pour-${s.ing}`); if (s.tool === 'scoop' || s.tool === 'add') held(s.pick);
    if (s.tool === 'ice') held('ice'); if (s.tool === 'blend') { n.add('m-blender'); n.add('m-jar'); } if (s.tool === 'steam') ['m-steamer-body', 'm-steamer-wand', 'm-pitcher'].forEach((k) => n.add(k)); if (drink.vessel === 'shaker') { n.add('m-shaker'); if (s.tool === 'shake') n.add('m-shakercap'); }
    if (s.tool === 'mash') n.add('m-muddler'); if (s.tool === 'stir') n.add('m-spoon'); if (s.tool === 'drizzle') n.add(`sauce-${s.pick}`); if (s.tool === 'sprinkle') { n.add(`tub-${drink.top}`); n.add(`bit-${drink.top}`); } if (s.tool === 'seal') { n.add('m-sealer-back'); n.add('m-sealer-front'); }
  }
  return [...n];
};
const FILLS = ['scoop', 'pour', 'coffee']; const HAND = ['ice', 'mash', 'shake', 'drizzle', 'stir', 'sprinkle', 'art'];

// قطع صغيرة نرسمها مرة وحدة ونعيد استعمالها، بدل ما ينحسب الوهج بكل لقطة
const made = {}; const sprite = (k, z, draw) => (made[k] ||= (() => { const v = document.createElement('canvas'); v.width = v.height = z; draw(v.getContext('2d'), z); return v; })());
const spark = (pale) => sprite(pale ? 'sp' : 'sg', 128, (x) => { x.translate(64, 64); x.fillStyle = pale ? '#FFF3C9' : '#FFC246'; x.shadowColor = '#FFB02E'; x.shadowBlur = 26; x.beginPath(); for (let n = 0; n < 8; n++) { const r = n % 2 ? 13.6 : 40; x[n ? 'lineTo' : 'moveTo'](Math.cos(n * Math.PI / 4) * r, Math.sin(n * Math.PI / 4) * r); } x.closePath(); x.fill(); });
const puff = () => sprite('puff', 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });

// flat: بدون كرت الشاشة (للموبايلات القديمة اللي ما بيها WebGL2)
export function createStage(canvas, { flat = false } = {}) {
  const swap = () => { const n = canvas.cloneNode(); canvas.replaceWith(n); watch?.unobserve(canvas); canvas = n; watch?.observe(n); }; let watch = null;
  let c = null; if (!flat) try { c = createGL(canvas); } catch { swap(); } c ||= canvas.getContext('2d'); const im = {}; let raf = 0, dead = false, last = 0, w = 0, h = 0, dpr = 1; const parts = []; const puffs = [];
  // s: الحالة اللي تغيرها اللعبة. mode: idle | bar | scoop | pour | coffee | blend | steam | (الحركات: ice mash shake drizzle stir sprinkle art) | dump | seal | serve | lid | top | done
  // on: شنو على الميزان (cup | shaker | pitcher). items وvlay: شنو بالوعاء. hand: وين إصبع اللاعب (-1 لـ 1)
  // opts: الخيارات المفتوحة بالبار [{ k, out }]، from: وين المكوّن اللي انضغط، jarPick: المكونات تنزل بجرة الخلاط
  const s = { drink: null, layers: [], fake: 60, mode: 'idle', ing: null, v: 0, target: .2, win: .1, active: false, on: 'cup', items: [], vlay: [], mixed: 0, mash: 0, whole: 0, ice: 0, sauce: null, topped: null, dump: null, b: null, full: 0, hand: { x: 0, y: 0, on: false }, close: 0, closed: 0, lid: 0, opts: [], from: null, jarPick: false, hint: null, heart: null, heartT: 1, top: 210, bottom: 640, grams: 0 };
  let k = 0, mode = 'idle', modeT = 0, shake = 0, cam = 1, station = 0, slide = 1, dir = 1, snap = null, cut = 0; const tosses = []; const still0 = matchMedia('(prefers-reduced-motion: reduce)').matches; const get = (n) => { if (!(n in im)) { im[n] = null; art(n).then((i) => { im[n] = i; }).catch(() => { }); } return im[n]; };
  // الحركة: الكاميرا والكوب على نوابض، فكل شي بيه وزن. sq: انضغاط الكوب، tilt: ميلانه، wob: تموّج السائل، spin: لفته
  const M3 = { zoom: spring(1), sq: spring(), tilt: spring(), wob: spring(), hop: spring(), hx: spring(), hy: spring(), px: spring(), py: spring(), jx: spring() }; const rip = [], drops = [], orbit = [], drips = []; let glint = 1, thump = 0, was = 'cup', swap01 = 1; let flash = 0, spill = 0, ringT = 1, drag = false, coachIn = 0, wasOn = false;
  function physics(t, dt) {
    const near = FILLS.includes(mode) || HAND.includes(mode) || mode === 'blend' || mode === 'steam'; M3.zoom.to = still0 ? 1 : near ? 1.015 + .055 * k + .03 * k * clamp(s.v, 0, 1) : ['lid', 'seal', 'serve', 'dump'].includes(mode) ? 1.03 : 1; spr(M3.zoom, dt, 70, 13);
    M3.px.to = still0 ? 0 : aim.x + Math.sin(t * .55) * .22; M3.py.to = still0 ? 0 : aim.y + Math.sin(t * .41 + 1) * .16; spr(M3.px, dt, 26, 9); spr(M3.py, dt, 26, 9);
    spr(M3.sq, dt, 420, 17); spr(M3.tilt, dt, 230, 11); spr(M3.wob, dt, 95, 3.4); spr(M3.jx, dt, 160, 17); spr(M3.hop, dt, 210, 13); M3.hx.to = s.hand.on && !still0 ? s.hand.x : 0; M3.hy.to = s.hand.on && !still0 ? s.hand.y : 0; spr(M3.hx, dt, 190, 19); spr(M3.hy, dt, 190, 19); if (mode === 'done' && !drag && !still0) M3.tilt.v += Math.sin(t * 1.1) * .012;
    M3.wob.v += (M3.tilt.v * .22 + M3.px.v * .05 + (mode === 'shake' ? M3.hx.v * .02 : 0)) * dt * 22; if ((k > .4) !== wasOn) { wasOn = k > .4; M3.tilt.v += (wasOn ? -1 : 1) * .32; M3.wob.v += (wasOn ? 1 : -1) * .9; }
    flash = Math.max(0, flash - dt * 2.2); glint = Math.min(1, glint + dt / .75); thump = Math.max(0, thump - dt / .2); swap01 = Math.min(1, swap01 + dt / .42); ringT = Math.min(1, ringT + dt / .75); for (let i = rip.length; i--;) { rip[i].t += dt / .85; if (rip[i].t >= 1) rip.splice(i, 1); }
    const over = ['pour', 'coffee'].includes(mode) && s.v > 1 + s.win + .12; spill += ((over ? 1 : 0) - spill) * Math.min(1, dt * (over ? 2.6 : 1.1)); if (over && k > .5 && drips.length < 9 && Math.random() < dt * 9) drips.push({ d: Math.random() < .5 ? -1 : 1, y: 0, v: .18 + Math.random() * .3, z: 5 + Math.random() * 6 });
  }
  const aim = { x: 0, y: 0 };
  // عمق كل طبقة: الخلفية تتحرك أقل من الكوب، فيبين المكان مجسّم
  const lens = (d, base = 1) => { const z = (1 + (M3.zoom.x - 1) * d) * base; const x = mid(), y = lerp(s.top, s.bottom, .55); c.translate(x - M3.px.x * 11 * d, y - M3.py.x * 7 * d); c.scale(z, z); c.translate(-x, -y); };
  const shadow = (x, y, rx, ry, a = .5) => { c.save(); c.translate(x, y); c.scale(1, ry / rx); const g = c.createRadialGradient(0, 0, rx * .2, 0, 0, rx); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, rx, 0, 7); c.fill(); c.restore(); };
  function wall() {
    const i = get('m-wall'); c.fillStyle = '#1a100b'; c.fillRect(0, 0, w, h); if (!i) return; const edge = s.bottom - Math.min(74, (s.bottom - s.top) * .2); const q = Math.max(w / i.width, (edge + 2) / (i.height * .865)); c.drawImage(i, (w - i.width * q) / 2, edge - i.height * .865 * q, i.width * q, i.height * q);
    const g = c.createLinearGradient(0, 0, 0, s.top + 40); g.addColorStop(0, 'rgba(20,8,4,.62)'); g.addColorStop(1, 'rgba(20,8,4,0)'); c.fillStyle = g; c.fillRect(0, 0, w, s.top + 40);
  }
  // أبعاد البار على الشاشة وهو كامل (الكاميرا بعيدة)
  function barGeo(top) { const q = Math.min(w / BAR.w, (h - top + 14 - 96) / (BAR.h * BAR.front)); const area = clamp(h - top + 14 - BAR.h * BAR.front * q, 96, 300); return { q, x: (w - BAR.w * q) / 2, y: h - area - BAR.h * BAR.front * q, front: h - area }; }
  const quad = (key, G, up = 0) => { const Q = BAR.tubs[key]; const P = (i, dx, dy) => [G.x + (Q[i][0] + dx) * BAR.w * G.q, G.y + (Q[i][1] + dy) * BAR.h * G.q]; return [P(0, -.004, -up), P(1, .004, -up), P(2, .004, .005), P(3, -.004, .005)]; };
  const path = (Q) => { c.beginPath(); Q.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
  function bar(t, dt, e) {
    const shut = get('m-bar-closed'), open = get('m-bar-open'), blur = get('m-bar-blur'); const g0 = barGeo(s.top); const q = lerp(g0.q, Math.max(g0.q, w / BAR.w) * BAR.zoom, e); const yb = lerp(g0.y + BAR.h * g0.q, s.bottom + 8, e); const G = { q, x: (w - BAR.w * q) / 2, y: yb - BAR.h * q };
    if (e < 1) {
      if (G.y > 0 || G.x > 0 || !shut) wall(); if (!shut) return;
      const strip = (sx, sw, dx, dw) => c.drawImage(shut, sx, BAR.h * .78, sw, BAR.h * .22, dx, G.y + BAR.h * .78 * q, dw, BAR.h * .22 * q); if (G.x > 0) { strip(6, 30, -1, G.x + 3); strip(BAR.w - 36, 30, G.x + BAR.w * q - 2, G.x + 4); }
      if (yb < h) c.drawImage(shut, 0, BAR.h * .93, BAR.w, BAR.h * .068, 0, yb - 2, w, h - yb + 3);
      c.drawImage(shut, G.x, G.y, BAR.w * q, BAR.h * q);
      s.opts.forEach((o, i) => {
        if (!inTub(o.k)) return; o.t = clamp((o.t || 0) + (o.out ? -dt * 5 : modeT > .1 + i * .06 ? dt * 4 : 0), 0, 1); if (!o.t || !open) return; const z = ease(o.t); const Q = quad(o.k, G, .02);
        c.save(); path(Q); c.clip(); c.globalAlpha = z; c.drawImage(open, G.x, G.y, BAR.w * q, BAR.h * q); c.restore();
        if (z < 1) { c.save(); c.globalAlpha = 1 - z; c.translate(0, -z * 34); path(quad(o.k, G, .004)); c.clip(); c.drawImage(shut, G.x, G.y, BAR.w * q, BAR.h * q); c.restore(); } // الغطا ينرفع
        const on = s.hint === o.k; const glow = z * (on ? .6 + .4 * Math.sin(t * 7) : .85); c.save(); c.lineJoin = 'round'; path(quad(o.k, G)); glowLine(on ? 5 : 3, on ? 20 : 9, `rgba(255,205,96,${glow.toFixed(2)})`, glow); c.restore();
      });
    }
    if (e > 0) { if (e >= 1) { c.fillStyle = '#1a100b'; c.fillRect(0, 0, w, h); } c.globalAlpha = e; if (blur) { if (yb < h) c.drawImage(blur, 0, BAR.h * .93, BAR.w, BAR.h * .068, 0, yb - 2, w, h - yb + 3); c.drawImage(blur, G.x, G.y, BAR.w * q, BAR.h * q); } else wall(); c.globalAlpha = 1; if (G.y > 0) { c.save(); c.beginPath(); c.rect(0, 0, w, G.y); c.clip(); c.globalAlpha = e; wall(); c.restore(); } const d = c.createLinearGradient(0, 0, 0, s.top + 40); d.addColorStop(0, 'rgba(20,8,4,.6)'); d.addColorStop(1, 'rgba(20,8,4,0)'); c.globalAlpha = e; c.fillStyle = d; c.fillRect(0, 0, w, s.top + 40); c.globalAlpha = 1; }
  }
  // خط يلمع: خطين شفافين أعرض ورا الخط الأصلي (أخف هواية من shadowBlur)
  function glowLine(wd, blur, col, a = 1) { c.lineWidth = wd + blur * 1.5; c.strokeStyle = `rgba(255,176,46,${(.13 * a).toFixed(3)})`; c.stroke(); c.lineWidth = wd + blur * .7; c.strokeStyle = `rgba(255,190,70,${(.24 * a).toFixed(3)})`; c.stroke(); c.lineWidth = wd; c.strokeStyle = col; c.stroke(); }
  const tone = (n) => rgb(INGREDIENTS[n]?.c || '#ffffff');
  function piece(n, x, y, z, r, i = 0) { if (drawBit(c, n, x, y, z, r, i)) return; const t = tone(n); c.save(); c.translate(x, y); c.rotate(r); c.fillStyle = css(mixc(t, [255, 255, 255], .12)); c.beginPath(); c.ellipse(0, 0, z * .34, z * .28, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(-z * .1, -z * .1, z * .12, z * .06, -.5, 0, 7); c.fill(); c.restore(); }
  function stream(x, y0, y1, n, wd, t, a = 1) {
    if (y1 <= y0) return; const col = Array.isArray(n) ? n : tone(n); const g = c.createLinearGradient(x - wd, 0, x + wd, 0); g.addColorStop(0, css(mixc(col, [0, 0, 0], .22), .95 * a)); g.addColorStop(.35, css(mixc(col, [255, 255, 255], .35), a)); g.addColorStop(1, css(mixc(col, [0, 0, 0], .15), .95 * a)); c.fillStyle = g; c.beginPath(); const N = 14; const side = (d) => { for (let i = 0; i <= N; i++) { const u = d > 0 ? i / N : 1 - i / N; const y = lerp(y0, y1, u); const r = wd * lerp(.62, .36, Math.min(1, u * 1.6)) * (1 + .10 * Math.sin(t * 21 - u * 13)); const X = x + d * r + Math.sin(t * 9 - u * 5) * wd * .05; if (d > 0 && !i) c.moveTo(X, y); else c.lineTo(X, y); } }; side(1); side(-1); c.closePath(); c.fill();
    const e = 1 + .2 * Math.sin(t * 18); c.fillStyle = css(mixc(col, [255, 255, 255], .45), .55 * a); c.beginPath(); c.ellipse(x, y1, wd * 1.15 * e, wd * .34 * e, 0, 0, 7); c.fill();
  }
  const mid = () => w * (s.cx || .5);
  const cupView = () => { const V = nearView(); if (cam >= 1 || s.mode === 'done' || s.mode === 'top') return V; const e = ease(cam); const sc0 = Math.min((h - barGeo(s.top).front + 30) / 1060, .34); const sc = lerp(sc0, V.sc, e); return { sc, x: mid() - 280 * sc, y: lerp(h - 12 - 950 * sc0, V.y, e) }; };
  const nearView = () => { const sH = s.bottom - s.top; const sc = s.mode === 'done' || s.mode === 'top' ? Math.min((sH - 24) / (s.drink ? 775 - crown(s.drink) : 760), w * .84 / 860) : Math.min((sH - 92) / 800, w * 1.04 / 860); return { sc, x: mid() - 280 * sc, y: s.mode === 'done' || s.mode === 'top' ? s.bottom - 22 - 745 * sc : s.bottom - 16 - 926 * sc }; }; // رقم الميزان لازم يبقى مبيّن فوك الشريط حتى لو قربت الكاميرا
  // رقم الميزان والبخار وهمي: s.fake رقم عشوائي يتغير كل خطوة وكل جولة، وما إله علاقة بالصنف. المقادير الحقيقية ما تنكتب باللعبة
  const digits = (x, y, size, n, unit, ok, warm) => { c.fillStyle = ok ? '#67F09A' : warm; c.font = `700 ${size}px Tajawal`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'ltr'; c.fillText(`${n}${unit}`, x, y); };
  // الطبقات ويا اللي دينزل هسه. إذا الوعاء على الميزان، النازل يروح بيه مو بالكوب
  const live = () => { const L = s.layers.map((l) => ({ ...l })); if (s.on === 'cup' && (FILLS.includes(s.mode) || ['art', 'drizzle', 'dump'].includes(s.mode)) && s.v > 0 && s.target) L.push({ ing: s.mode === 'art' || s.mode === 'dump' ? 'mix' : s.ing, b: s.b, h: s.target * Math.min(1.35, s.mode === 'dump' ? ease(clamp((s.v - .2) / .66, 0, 1)) : s.v) }); return L; };
  const liveV = () => { const L = s.vlay.map((l) => ({ ...l })); if (s.on === 'shaker' && FILLS.includes(s.mode) && s.v > 0) L.push({ ing: s.ing, h: s.target * Math.min(1.35, s.v) }); return L; };
  const fillOf = (L) => Math.min(.985, L.reduce((a, l) => a + l.h, 0));
  function onScale(t) {
    const { sc, x, y } = cupView(); if (s.mode === 'done' || s.mode === 'top') { shadow(mid(), y + 738 * sc, 170 * sc, 40 * sc, .6); return { sc, x, y }; } const i = get('m-scale'); shadow(mid(), y + 868 * sc, 400 * sc, 46 * sc, .55); if (i) c.drawImage(i, x - 150 * sc, y - 90 * sc, 860 * sc, 1040 * sc);
    if (i) { const cx = mid(); const ok = Math.abs(s.v - 1) <= s.win; const show = s.shown ?? (FILLS.includes(s.mode) ? s.v : null); if (show != null) digits(cx, lcdY(y, sc), 46 * sc, Math.round(s.fake * show), ' g', s.shown == null ? ok && s.v > 0 : Math.abs(show - 1) <= s.win, '#FFC46B'); }
    return { sc, x, y };
  }
  const lcd = .9363; const lcdY = (y, sc) => y - 90 * sc + lcd * 1040 * sc;
  function machine(name, o, F = { top: s.top, bottom: s.bottom }) { const b = o.box; const sH = F.bottom - F.top; const m = Math.min(sH / ((b[3] - b[1]) * o.h), w * .98 / ((b[2] - b[0]) * o.w)); const X = w / 2 - (b[0] + b[2]) / 2 * o.w * m, Y = F.bottom - 8 - b[3] * o.h * m; shadow(w / 2, F.bottom - 12, (b[2] - b[0]) * o.w * m * .56, 16, .6); const p = (a) => [X + a[0] * o.w * m, Y + a[1] * o.h * m]; return { m, X, Y, p, put: (n) => { const i = get(n); if (i) c.drawImage(i, X, Y, o.w * m, o.h * m); } }; }
  const cupAt = (px, py, cs, st, by = 730) => { drawCup(c, { drink: s.drink, ...st }, px - 280 * cs, py - by * cs, cs); return (f) => { const r = ring(s.drink, f); return [px + (r[0] - 280) * cs, py + (r[1] - by) * cs, r[2] * cs]; }; };
  function spawn(n, x, y, tx, ty, dt, rate, z) { spawn.a = (spawn.a || 0) + dt * rate; while (spawn.a > 1) { spawn.a--; const d = Math.random(); parts.push({ n, x: x + (Math.random() - .5) * z * 1.6, y, vx: (tx - x) * 1.6 + (Math.random() - .5) * 26, vy: 30 + Math.random() * 40, ty: ty + (d - .5) * z * .9, tx, z: z * (.74 + d * .5), r: Math.random() * 6, vr: (Math.random() - .5) * 9, b: 0, i: (Math.random() * 4) | 0 }); } }
  function fall(dt) { for (let i = parts.length; i--;) { const p = parts[i]; p.vy += 1500 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
    if (p.y > p.ty) { if (p.b == null || p.b > 0 || p.vy < 220) { parts.splice(i, 1); continue; } p.b++; p.y = p.ty; p.vy *= -.26; p.vx = (Math.random() - .5) * 60; p.vr *= -1.4; M3.sq.v -= .16; M3.wob.v += (p.x - p.tx) * .012; if (rip.length < 5 && Math.random() < .5) rip.push({ x: clamp((p.x - p.tx) / 60, -.6, .6), t: 0, p: .8 }); if (wetTop()) splash(p.x, p.ty, 2, 90); }
    piece(p.n, p.x, p.y, p.z, p.r, p.i); } }
  const wetTop = () => { const l = (s.on === 'shaker' ? s.vlay : s.layers).filter((q) => q.h > .002).at(-1); return l && !isSolid(l.ing) ? l.ing : null; };
  function splash(x, y, n, v, ing = wetTop()) { if (still0 || !ing) return; for (let i = 0; i < n && drops.length < 46; i++) drops.push({ x: x + (Math.random() - .5) * 14, y, y0: y, vx: (Math.random() - .5) * v, vy: -v * (.7 + Math.random() * .9), z: 1.6 + Math.random() * 2.6, c: css(mixc(tone(ing), [255, 255, 255], .25)) }); }
  function rain(dt) { for (let i = drops.length; i--;) { const p = drops[i]; p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.y > p.y0 + 3) { drops.splice(i, 1); continue; } c.fillStyle = p.c; c.beginPath(); c.ellipse(p.x, p.y, p.z, p.z * (1 + Math.min(.6, Math.abs(p.vy) / 500)), 0, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.arc(p.x - p.z * .3, p.y - p.z * .4, p.z * .3, 0, 7); c.fill(); } }
  // نجوم تدور حول الكوب: اللي ورا تنرسم قبله، واللي گدام بعده
  function halo(dt, x, yb, R, front) { for (let i = orbit.length; i--;) { const p = orbit[i]; if (front) { p.a += p.w * dt; p.y += p.vy * dt; p.l -= dt / p.L; p.r += 16 * dt; if (p.l <= 0) { orbit.splice(i, 1); continue; } } const z = Math.sin(p.a); if ((z > 0) !== front) continue; const X = x + Math.cos(p.a) * (R + p.r), Y = yb - p.y + z * R * .24; const q = p.z * (1 + z * .35) * Math.min(1, p.l * 2.4); c.save(); c.translate(X, Y); c.rotate(p.a * 1.3); c.globalAlpha = Math.min(1, p.l * 2) * (front ? 1 : .6); const sz = q * 3.2; c.drawImage(spark(p.g), -sz / 2, -sz / 2, sz, sz); c.restore(); } }
  function groundRing(x, y, R, front) { if (ringT >= 1) return; const u = 1 - (1 - ringT) ** 3; const r = R * (1 + u * 1.5); c.beginPath(); c.ellipse(x, y, r, r * .27, 0, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2); glowLine(9 * (1 - u) + 1, 16, `rgba(255,206,104,${(.95 * (1 - ringT)).toFixed(2)})`, 1 - ringT); }
  // لولو تباوع عالشغل من ورا الميزان
  // side: بمحطات الأجهزة تطلع راسها من جنب الجهاز. بالبار تصير صغيرة يم الكوب، والكاميرا تقرب عليها ويا الكوب
  function coach(dt, on, side = null) {
    const cv = s.coach; coachIn = clamp(coachIn + (on && cv ? 1 : -1) * dt * 2.6, 0, 1); if (!cv || !coachIn || !c.isGL) return; const e = ease(coachIn), q = side == null ? ease(cam) : 1; const R = cv.ratio;
    const H1 = Math.min((s.bottom - s.top) * 1.02, 430), x1 = side ?? Math.max(H1 * R * .30, mid() - w * .5 + H1 * R * .42, mid() - 290), b1 = s.bottom + 26; const area = h - barGeo(s.top).front, H0 = clamp(area * 1.28, 120, 270), x0 = Math.max(H0 * R * .5 + 2, mid() - 62 - H0 * R * .55), b0 = h + H0 * .33;
    const H = lerp(H0, H1, q), x = lerp(x0, x1, q) - (1 - e) * (H * R + 30), b = lerp(b0, b1, q); c.save(); c.globalAlpha = Math.min(1, e * 1.4); c.host(cv.paint, x - H * R / 2, b - H, H * R, H); c.restore(); s.coachAt = [x, b - H, H * R, q];
  }
  function steamPuffs(dt, on, x, y) { if (on && Math.random() < dt * 26) puffs.push({ x: x + (Math.random() - .5) * 46, y, a: .5, r: 7 + Math.random() * 7 }); for (let i = puffs.length; i--;) { const p = puffs[i]; p.y -= 62 * dt; p.x += Math.sin(p.y * .05) * 14 * dt; p.r += 17 * dt; p.a -= .42 * dt; if (p.a <= 0) { puffs.splice(i, 1); continue; } c.globalAlpha = p.a; c.drawImage(puff(), p.x - p.r, p.y - p.r, p.r * 2, p.r * 2); } c.globalAlpha = 1; }
  // القلب ينزل عالكوب وينط نطة صغيرة
  const heartY = (dt) => { if (!s.heart) return 0; s.heartT = Math.min(1, (s.heartT ?? 1) + dt / .5); const u = s.heartT; return u < .55 ? -260 * (1 - (u / .55) ** 2) : -26 * Math.sin((u - .55) / .45 * Math.PI) * (1 - u) * 2; };
  // مكوّن يطير من البار لجرة الخلاط وينكب بيها
  function toss(dt, x1, y1, ty, z) { for (let i = tosses.length; i--;) { const o = tosses[i]; o.t += dt / .42; const u = ease(Math.min(1, o.t)); const x = lerp(o.x, x1 + 26, u), y = lerp(o.y, y1 - 44, u) - Math.sin(u * Math.PI) * 60; const im2 = get(inTub(o.n) ? `tub-${o.n}` : `jug-${o.n}`); if (im2) { const W = 74; c.save(); c.translate(x, y); c.rotate(-u * u * 1.1); c.globalAlpha = o.t > 1 ? Math.max(0, 1 - (o.t - 1) * 3) : 1; c.drawImage(im2, -W / 2, -W / 2 * im2.height / im2.width, W, W * im2.height / im2.width); c.restore(); } if (o.t > .8 && !o.d) { o.d = true; for (let n = 0; n < 8; n++) parts.push({ n: o.n, x: x1 + (Math.random() - .5) * z * 2, y: y1 - 26 - n * 9, vx: 0, vy: 120, ty, z: z * (.85 + Math.random() * .4), r: n, vr: 4 }); } if (o.t > 1.34) tosses.splice(i, 1); } }
  // وعاء مايل ينصب بالكوب: وجه السائل يبقى أفقي دائماً، وكل ما يميل ينقص
  function tipped(kind, px, py, ang, u, lvl, col, z) {
    const jar = kind === 'blender'; const P = jar ? A.jar.in : [[137, 142], [423, 142], [394, 716], [166, 716]]; const [ox, oy] = P[0]; const H = P[2][1] - oy; const q = jar ? z * 1.12 : z;
    c.save(); c.translate(px, py); c.scale(q, q); c.rotate(-ang); c.save(); c.beginPath(); P.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x - ox, y - oy)); c.closePath(); c.clip(); c.rotate(ang); const y = lerp((1 - lvl) * H * Math.cos(ang) + 40 * Math.sin(ang), 5, ease(clamp(u / .3, 0, 1))); const g = c.createLinearGradient(0, y, 0, y + 420); g.addColorStop(0, css(mixc(col, [255, 255, 255], .22), .97)); g.addColorStop(.1, css(col, .97)); g.addColorStop(1, css(mixc(col, [20, 8, 2], .25), .97)); c.fillStyle = g; c.fillRect(-900, y, 1800, 1400); c.restore();
    const i = get(jar ? 'm-jar' : 'm-shaker'); if (i) { if (jar) c.drawImage(i, -ox, -oy, 533, 558); else c.drawImage(i, 21 - ox, 26 - oy, 518, 756); } c.restore();
  }
  // بتشر الحليب: ang ميلانه (حلگه يسار)، lip: وين يصير الحلگ. v: شكد ارتفع البخار
  const PIT = { w: 547, h: 518, bx: 273.6, by: 443.4, rx: 273.6, ry: 75, lip: [146, 62] };
  function pitcher(x, y, z, { empty = false, n = 'milk', ang = 0, foam = 0, t = 0 } = {}) {
    const i = get('m-pitcher'); if (!i) return; c.save(); c.translate(x, y); c.scale(z, z); c.rotate(-ang); c.drawImage(i, -PIT.bx, -PIT.by, PIT.w, PIT.h); if (ang < .3) { c.beginPath(); c.ellipse(PIT.rx - PIT.bx, PIT.ry - PIT.by + 5, 108, 21, 0, 0, 7); c.fillStyle = empty ? '#4b4744' : css(mixc(tone(n), [90, 60, 30], n === 'milk' ? .06 : .2)); c.fill(); if (!empty) { c.beginPath(); c.ellipse(PIT.rx - PIT.bx - 6, PIT.ry - PIT.by + 6, 96, 16, 0, 0, 7); c.fillStyle = css(mixc(tone(n), [255, 255, 255], .5), .8); c.fill(); if (foam) { c.strokeStyle = `rgba(190,160,130,${(.5 * foam).toFixed(2)})`; c.lineWidth = 3; for (let k2 = 0; k2 < 3; k2++) { c.beginPath(); c.ellipse(-4, PIT.ry - PIT.by + 6, 24 + k2 * 28, 4 + k2 * 4.6, 0, t * 5 + k2, t * 5 + k2 + 2.4); c.stroke(); } } } } c.restore();
  }
  // أداة عمودية (المدقة، الملعقة، قنينة الصوص): نقطتها التحتانية عند x,y
  const tool = (n, x, y, hh, ang = 0) => { const i = get(n); if (!i) return; const W = hh * i.width / i.height; c.save(); c.translate(x, y); c.rotate(ang); c.drawImage(i, -W / 2, -hh, W, hh); c.restore(); };
  const seed = (i) => { const v = Math.sin(i * 127.1 + 3.7) * 43758.5; return v - Math.floor(v); };

  // حدود المشهد تتغير ويا كل خطوة، فنوصلها بنعومة حتى الكوب ما يقفز
  const goal = { top: 210, bottom: 640 }; let eased = false;
  function glide(dt) { const q = eased ? Math.min(1, dt * 13) : 1; eased = true; s.top += (goal.top - s.top) * q; s.bottom += (goal.bottom - s.bottom) * q; }
  const stationOf = () => (s.mode === 'coffee' && (s.drink?.cup === 'cold' || s.on !== 'cup') ? 0 : STATION[s.mode] || 0);
  function paint(t, dt) {
    glide(dt);
    if (!s.drink) { mode = 'idle'; station = 0; slide = 1; lobby(t); return; }
    if (s.on !== was) { if (mode === 'bar' || mode === 'idle' || s.mode === 'dump' || still0) swap01 = 1; else swap01 = 0; paint.was = was; was = s.on; }
    if (s.mode !== mode) {
      mode = s.mode; modeT = 0; if (mode !== 'bar') parts.length = 0; puffs.length = 0; const n = stationOf();
      if (n !== station) { if (!still0 && canvas.width) { if (c.isGL) snap = c.snapshot(); else { snap ||= document.createElement('canvas'); snap.width = canvas.width; snap.height = canvas.height; snap.getContext('2d').drawImage(canvas, 0, 0); } cut = Math.max(2, Math.floor(s.bottom * snap.height / h) - 3); slide = 0; dir = n > station ? 1 : -1; eased = false; glide(0); } station = n; cam = mode === 'bar' ? 0 : 1; }
    }
    cam = still0 ? (mode === 'bar' ? 0 : 1) : clamp(cam + (mode === 'bar' ? -1 : 1) * dt * 2.7, 0, 1);
    if (slide >= 1) return scene(t, dt);
    slide = Math.min(1, slide + dt / .5); const e = ease(slide); c.save(); c.translate(dir * w * (1 - e), 0); scene(t, dt); c.restore(); const sx = -dir * w * e, sy = cut * h / snap.height, two = 2 * h / snap.height; c.drawImage(snap, 0, 0, snap.width, cut + 2, sx, 0, w, sy + two); c.drawImage(snap, 0, cut, snap.width, 2, sx, sy, w, h - sy);
    const X = dir > 0 ? w * (1 - e) : w * e; const g = c.createLinearGradient(X - 26, 0, X + 26, 0); g.addColorStop(0, 'rgba(20,8,4,0)'); g.addColorStop(.5, 'rgba(20,8,4,.55)'); g.addColorStop(1, 'rgba(20,8,4,0)'); c.globalAlpha = 1 - e; c.fillStyle = g; c.fillRect(X - 26, 0, 52, h); c.globalAlpha = 1;
  }
  // شاشة الطلب: البار وراهم والأغطية مسدودة
  function lobby() {
    const i = get('m-bar-closed'); if (!i) return wall(); const q = Math.max(w / BAR.w * 1.06, (s.bottom + 12) / BAR.h); const y = s.bottom + 12 - BAR.h * q; c.fillStyle = '#1a100b'; c.fillRect(0, 0, w, h); if (y > 0) wall(); c.drawImage(i, (w - BAR.w * q) / 2, y, BAR.w * q, BAR.h * q);
    const g = c.createLinearGradient(0, 0, 0, s.bottom); g.addColorStop(0, 'rgba(24,8,4,.66)'); g.addColorStop(.4, 'rgba(24,8,4,.30)'); g.addColorStop(1, 'rgba(24,8,4,.42)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  }
  function scene(t, dt) {
    modeT += dt; k += ((s.active ? 1 : 0) - k) * Math.min(1, dt * 12); shake *= Math.exp(-dt * 7);
    physics(t, dt); const far = station ? 1 : ease(cam); c.save(); lens(.42 * far, lerp(1, 1.045, far)); if (station) wall(); else bar(t, dt, ease(cam)); c.restore();
    c.save(); if (far > 0) lens(far); if (shake > .2) c.translate(Math.sin(t * 70) * shake, 0); const L = live(); const inn = ease(clamp(modeT / .28, 0, 1));
    if (mode === 'coffee' && station) {
      const o = A.coffee, M = machine('coffee', o); c.globalAlpha = inn; if (k > .3) c.translate(Math.sin(t * 83) * .7 * k, 0); M.put('m-coffee'); const cs = o.unit * o.w * M.m / UNIT, [px, py] = M.p(o.cup); shadow(px, py + 4, 120 * cs, 26 * cs, .7); const at = cupAt(px, py, cs, { layers: L, ice: s.ice, sauce: s.sauce, t, rip }); const y1 = at(fillOf(L))[1]; if (k > .5 && rip.length < 3 && Math.random() < dt * 5) rip.push({ x: (Math.random() - .5) * .4, t: 0, p: .8 }); if (k > .25) for (const q of o.nozzle) { const [nx, ny] = M.p(q); stream(nx, ny, y1, 'espresso', 10 * cs * 1.4, t + nx, k); } c.globalAlpha = 1; steamPuffs(dt, k > .5, px, at(1)[1] - 10);
    } else if ((mode === 'bar' && s.jarPick) || mode === 'blend') {
      const o = A.blender, M = machine('blender', o, mode === 'bar' ? { top: barGeo(s.top).front - 46, bottom: h - 2 } : undefined); const j = s.active && mode === 'blend' ? Math.sin(t * 90) * 1.3 : 0; if (mode === 'blend') coach(dt, true, Math.max(34, mid() - o.w * M.m * .37)); else coach(dt, !s.pet); c.translate(j, 0); const J = o.jar.map(M.p); const items = s.items; const v = mode === 'blend' ? clamp(s.v, 0, 1.5) : 0;
      const lvl = mode === 'blend' ? .58 : clamp(.16 + items.length * .13, 0, .62); const yB = J[2][1], yT = lerp(yB, J[0][1], lvl); const xl = (y) => lerp(J[3][0], J[0][0], (yB - y) / (yB - J[0][1])), xr = (y) => lerp(J[2][0], J[1][0], (yB - y) / (yB - J[0][1]));
      const outC = mixc(shade(s.drink, 'mix', .8), [255, 250, 242], .14); const mixv = clamp(v * 1.15, 0, 1); const wet = items.filter((n) => !BITS[n]); const solid = items.filter((n) => BITS[n]); const liquid = wet.length || (mode === 'blend' && mixv > 0); const cx = (J[0][0] + J[1][0]) / 2; const spin = s.active && mode === 'blend' ? 1 : .12;
      const rx = (xr(yT) - xl(yT)) / 2 - 1, ry = rx * .15; const cz = (J[1][0] - J[0][0]) * .27 * (1 - .75 * mixv); const jig = s.active && mode === 'blend' ? 1 : 0;
      const put = (n, i, y, spread, z = 1) => { const x = cx + (seed(i * 3 + 1) - .5) * 2 * Math.max(0, (xr(y) - xl(y)) / 2 - cz * .5) * spread + Math.cos(t * 14 + i) * 12 * jig; piece(n, x, y + Math.sin(t * 16 + i * 2) * 9 * jig, cz * z, seed(i + 40) * 6 + t * 6 * jig, i); };
      const fruit = solid.filter((n) => n !== 'ice' && !n.startsWith('prot')), powder = solid.filter((n) => n.startsWith('prot')), ice = solid.includes('ice');
      c.save(); c.beginPath(); c.moveTo(xl(J[0][1]), J[0][1]); c.lineTo(xr(J[0][1]), J[0][1]); c.lineTo(xr(yB) - 3, yB - 12); c.quadraticCurveTo(xr(yB) - 8, yB - 1, xr(yB) - 22, yB - 1); c.lineTo(xl(yB) + 22, yB - 1); c.quadraticCurveTo(xl(yB) + 8, yB - 1, xl(yB) + 3, yB - 12); c.closePath(); c.clip();
      const rest = (list, al) => { if (!list.length || cz < 4 || mixv > .95) return; c.globalAlpha = al * (1 - mixv); const N = Math.max(7, list.length * 5); for (let i = 0; i < N; i++) put(list[Math.floor(i / N * list.length)], i, lerp(yB - cz * .42, Math.max(yT + cz * .5, yB - cz * 1.7), Math.floor(i / 3) / Math.max(1, Math.ceil(N / 3) - 1)), 1); c.globalAlpha = 1; };
      if (liquid) {
        let yy = yB; const n = wet.length || 1; for (let i = 0; i < n; i++) { const y2 = lerp(yB, yT, (i + 1) / n); const cc = mixc(wet.length ? tone(wet[i]) : [250, 244, 236], outC, mixv); const g = c.createLinearGradient(xl(yT), 0, xr(yT), 0); g.addColorStop(0, css(mixc(cc, [60, 34, 14], .20))); g.addColorStop(.26, css(mixc(cc, [255, 255, 255], .16))); g.addColorStop(.62, css(cc)); g.addColorStop(1, css(mixc(cc, [60, 34, 14], .24))); c.fillStyle = g; c.fillRect(0, y2 - 1, w, yy - y2 + 2); yy = y2; }
        rest(fruit, .62); // الفواكه جوّه السائل
        if (v > 0) { c.lineWidth = 4; for (let i = 0; i < 9; i++) { c.strokeStyle = i % 3 ? `rgba(255,255,255,${.20 * Math.min(1, v * 2)})` : css(mixc(outC, [70, 36, 14], .22), .35); const y = lerp(yT + 10, yB - 14, i / 8), r = (xr(y) - xl(y)) * .46 * (1 - i * .05); const a0 = t * 11 * spin + i * 1.3; c.beginPath(); c.ellipse(cx, y, r, 10, 0, a0, a0 + 1.9); c.stroke(); } }
        // وجه السائل: قرص لامع، ويصير دوامة من يشتغل
        const top = mixc(wet.length ? tone(wet.at(-1)) : [250, 244, 236], outC, mixv); const wob = 5 * jig * Math.sin(t * 15); c.fillStyle = css(mixc(top, [255, 255, 255], .30)); c.beginPath(); c.ellipse(cx, yT, rx, ry + wob * .3, 0, 0, 7); c.fill();
        if (v > .04) { const d = Math.min(1, v * 1.6) * (jig ? 1 : .5); c.fillStyle = css(mixc(top, [70, 36, 14], .26 * d)); c.beginPath(); c.ellipse(cx, yT + 2, rx * .52, ry * .52, 0, 0, 7); c.fill(); c.lineWidth = 3; for (let i = 0; i < 4; i++) { const a0 = t * 13 * spin + i * 1.6; c.strokeStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(cx, yT, rx * (.36 + i * .17), ry * (.36 + i * .17), 0, a0, a0 + 1.3); c.stroke(); } for (let i = 0; i < 16; i++) { const a0 = seed(i) * 6.28 + t * 2 * spin, q = .86 + seed(i + 9) * .1; c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.arc(cx + Math.cos(a0) * rx * q, yT + Math.sin(a0) * ry * q, 1.4 + seed(i + 5) * 2.6 * d, 0, 7); c.fill(); } }
      } else rest(fruit, 1);
      const base = liquid ? yT : Math.max(yT, yB - cz * (fruit.length ? 1.9 : .3)); if (cz > 4 && mixv < .95) { c.globalAlpha = 1 - mixv; if (ice) for (let i = 0; i < 5; i++) put('ice', i + 60, base + (i % 2 ? .16 : -.10) * cz, .92, .92); powder.forEach((n, q) => { for (let i = 0; i < 9; i++) { const a0 = i * 2.4; piece(n, cx + (q - (powder.length - 1) / 2) * rx * .6 + Math.cos(a0) * rx * .34 * Math.sqrt(i / 9), base - cz * .16 + Math.sin(a0) * ry * .5 - (i < 3 ? cz * .12 : 0), cz * 1.5, seed(i) * 6, i); } }); c.globalAlpha = 1; }
      c.restore(); if (mode === 'bar') fall(dt); c.globalAlpha = mode === 'bar' ? 1 : inn; M.put('m-blender'); c.globalAlpha = 1; toss(dt, cx, J[0][1], lerp(yB, J[0][1], .4), (J[1][0] - J[0][0]) * .22);
    } else if (mode === 'steam') {
      const o = A.steamer, M = machine('steamer', o); coach(dt, true, Math.max(34, mid() - o.w * M.m * .40)); M.put('m-steamer-body'); const cs = o.unit * o.w * M.m / UNIT, [px, py] = M.p(o.cup); const heat = clamp(s.v, 0, 1.3); shadow(px, py + 3, 150 * cs, 30 * cs, .4); pitcher(px + Math.sin(t * 60) * .8 * k, py, cs, { n: s.items.at(-1) || 'milk', foam: k, t });
      c.save(); c.beginPath(); c.rect(0, 0, w, py - (PIT.by - PIT.ry - 8) * cs); c.clip(); M.put('m-steamer-wand'); c.restore(); steamPuffs(dt, k > .3 || heat > .9, px, py - 380 * cs); const [ax, ay] = M.p([o.lcd[0], o.lcd[1]]), [bx, by] = M.p([o.lcd[2], o.lcd[3]]); digits((ax + bx) / 2, (ay + by) / 2 + 2, (by - ay) * .72, Math.round(s.fake * s.v), '°', Math.abs(s.v - 1) <= s.win && s.v > 0, '#FF5A47');
    } else if (mode === 'seal') {
      const o = A.sealer, M = machine('sealer', o); M.put('m-sealer-back'); const cs = o.unit * o.w * M.m / UNIT, [px, py] = M.p(o.ring); const z = s.close; const lift = z > .72 ? Math.sin((z - .72) / .28 * Math.PI) * 9 : 0; cupAt(px, py - lift, cs, { layers: L, ice: s.ice, t, top: s.topped, full: ease(clamp((z - .28) / .34, 0, 1)), closed: z > .5 ? clamp((z - .5) / .12, 0, 1) : 0 }, mouth(s.drink) - 9); M.put('m-sealer-front');
      if (z > .3 && z < .72) { const g = c.createRadialGradient(px, py - 8, 2, px, py - 8, 90 * M.m * 2); g.addColorStop(0, 'rgba(255,220,150,.8)'); g.addColorStop(1, 'rgba(255,220,150,0)'); c.globalAlpha = Math.sin((z - .3) / .42 * Math.PI); c.fillStyle = g; c.fillRect(px - 200, py - 200, 400, 400); c.globalAlpha = 1; steamPuffs(dt, true, px, py - 6); } else steamPuffs(dt, false, 0, 0);
      const [ax, ay] = M.p([o.go[0], o.go[1]]), [bx, by] = M.p([o.go[2], o.go[3]]); s.hit = [ax, ay, bx, by]; if (!z) { const q = .5 + .5 * Math.sin(t * 5); c.strokeStyle = `rgba(255,255,255,${.4 + .5 * q})`; c.lineWidth = 3; c.beginPath(); c.roundRect(ax - 5 - q * 3, ay - 5 - q * 3, bx - ax + 10 + q * 6, by - ay + 10 + q * 6, 10); c.stroke(); }
    } else {
      if (mode === 'done' && s.rays) { const x = mid(), y = lerp(s.top, s.bottom, .5); c.save(); c.translate(x, y); for (let i = 0; i < 12; i++) { c.rotate(Math.PI / 6); const g = c.createLinearGradient(0, 0, 0, -w * .8); g.addColorStop(0, 'rgba(255,214,130,.34)'); g.addColorStop(1, 'rgba(255,214,130,0)'); c.fillStyle = g; c.save(); c.rotate(t * .16); c.beginPath(); c.moveTo(0, 0); c.lineTo(-w * .1, -w * .8); c.lineTo(w * .1, -w * .8); c.fill(); c.restore(); } c.restore(); }
      const V = liveV(); const vessel = s.on !== 'cup'; coach(dt, mode !== 'done' && !s.pet); const { sc, x, y } = onScale(t); const F = fillOf(vessel ? s.vlay : s.layers), f = fillOf(vessel ? V : L); const big = sc / .42; const paper = s.drink.cup === 'hot' && !vessel;
      const at = (q) => { const r = s.on === 'shaker' ? shakerRing(q) : s.on === 'pitcher' ? [280, 354, 108, 21] : ring(s.drink, q); return [x + r[0] * sc, y + r[1] * sc, r[2] * sc, r[3] * sc]; }; const [sx, sy] = at(f); const rim = s.on === 'shaker' ? at(1)[1] - 14 * sc : s.on === 'pitcher' ? at(1)[1] - 20 * sc : y + (mouth(s.drink) - (paper ? 20 : 0)) * sc; const espresso = mode === 'coffee';
      const z = ['lid', 'serve'].includes(mode) ? s.close : 1; const bounce = mode === 'done' ? back(clamp(modeT / .5, 0, 1)) : 1; const by = y + (mode === 'done' ? 745 : 734) * sc, R0 = (vessel ? 118 : foot(s.drink)[2]) * sc; const hop = Math.max(0, M3.hop.x) * 60 * sc;
      // المكونات النازلة: ورا زجاج الكوب، وبالكوب الورقي گدامه
      const falling = () => {
        if (mode === 'scoop') { const tx = sx + 104 * big, ty = rim - 62 * big; const fl = s.from ? ease(clamp(modeT / .42, 0, 1)) : 1; const z0 = bitSize(s.ing) * sc * .92; if (k > .4) spawn(s.ing, sx + 30 * big, ty + 6, sx, sy, dt, clamp(900 / bitSize(s.ing), 13, 40), z0); fall(dt); const i = get(inTub(s.ing) ? `tub-${s.ing}` : `jug-${s.ing}`); if (i) { const q = 176 * big; const zz = lerp(.42, 1, fl); c.save(); c.globalAlpha = s.from ? 1 : inn; c.translate(s.from ? lerp(s.from.x, tx, fl) : tx + (1 - inn) * 60, s.from ? lerp(s.from.y, ty, fl) - Math.sin(fl * Math.PI) * 46 : ty); c.scale(zz, zz); c.rotate(-.12 - k * .62 + Math.sin(t * 17) * .035 * k); c.drawImage(i, -q / 2, -q / 2 * i.height / i.width, q, q * i.height / i.width); c.restore(); } return; }
        if (mode === 'ice' || mode === 'sprinkle') { fall(dt); const nm = mode === 'ice' ? 'tub-ice' : `tub-${s.drink.top}`; const i = get(nm); if (i) { const q = (mode === 'ice' ? 176 : 150) * big; c.save(); c.globalAlpha = inn; c.translate(sx + (mode === 'ice' ? 96 : 70) * big + (1 - inn) * 80 + M3.hx.x * 20, rim - 66 * big); c.rotate(-.14 - thump * .5 + Math.sin(t * 2.2) * .03); c.drawImage(i, -q / 2, -q / 2 * i.height / i.width, q, q * i.height / i.width); c.restore(); } return; }
        if (parts.length) fall(dt);
      };
      groundRing(mid(), by - 10 * sc, R0, false); halo(dt, mid(), by, R0, false);
      if (spill > .02 && !still0) { c.fillStyle = css(mixc(tone(espresso ? 'espresso' : s.ing || 'milk'), [255, 255, 255], .12), .9 * Math.min(1, spill * 2)); c.beginPath(); c.ellipse(mid() + 8, by - 2, R0 * (1 + spill * .55), R0 * .27 * (1 + spill * .5), 0, 0, 7); c.fill(); }
      if (!paper) falling();
      // المدقة ورا الفواكه، فتبين تنغرز بيهن
      if (mode === 'mash') { const dip = 1 - thump; const bot = at(0)[1] - 6 * sc; const up = 78 * sc * ease(dip); tool('m-muddler', sx + M3.hx.x * 34 * sc, bot - up - F * 40 * sc + 10 * sc, 700 * sc, M3.hx.x * .05); }
      c.save(); c.translate(mid(), by); c.rotate(still0 ? 0 : clamp(M3.tilt.x, -.09, .09)); c.scale(bounce * (1 - M3.sq.x * .55), bounce * (1 + M3.sq.x)); c.translate(-mid(), -by - hop);
      const paintOn = (on) => {
        if (on === 'shaker') { const sh = mode === 'shake' ? 1 : 0; const mv = sh ? Math.min(1, Math.abs(M3.hx.v) * .16 + Math.abs(M3.hy.v) * .16 + thump * .8) : 0; c.save(); if (sh) { c.translate(M3.hx.x * w * .16, M3.hy.x * 34 - 26 * sc * inn); const cx = mid(), cy = y + 430 * sc; c.translate(cx, cy); c.rotate(clamp(M3.hx.v * .035, -.34, .34) + M3.hx.x * .10); c.translate(-cx, -cy); } drawShaker(c, { drink: s.drink, items: s.items, layers: V, mixed: s.mixed || (sh ? clamp(s.v, 0, 1) : 0), mash: s.mash, slosh: mv, cap: sh ? inn : s.cap || 0, t, rip }, x, y, sc); c.restore(); return; }
        if (on === 'pitcher') { shadow(mid(), y + 726 * sc, 150 * sc, 30 * sc, .35); pitcher(mid(), y + 716 * sc, sc, { empty: !s.items.length, n: s.items.at(-1) }); return; }
        const last = mode === 'done' || mode === 'top' || ((mode === 'serve' || mode === 'lid') && z >= 1); const st = { drink: s.drink, layers: L, ice: s.ice, t, sauce: mode === 'drizzle' ? { key: s.ing, v: s.v } : s.sauce, whole: s.whole, mash: s.mash, top: s.topped, full: last ? s.full : mode === 'serve' || mode === 'lid' ? ease(clamp(z * 1.6, 0, 1)) : 0, closed: s.closed || (mode === 'lid' ? ease(z) : 0), lid: s.lid, heart: s.heart, heartY: heartY(dt), wob: still0 ? 0 : clamp(M3.wob.x, -.085, .085), rip, swirl: mode === 'stir' ? { a: Math.min(1, s.v * 3) * (1 - clamp(s.v * 1.4 - .6, 0, 1)), r: M3.hx.x * 2 + t * 3 } : null };
        drawCup(c, st, x, y, sc);
      };
      if (swap01 < 1) { const e = ease(swap01); c.save(); c.translate(-w * .8 * e, 0); paintOn(paint.was); c.restore(); c.save(); c.translate(w * .8 * (1 - e), 0); paintOn(s.on); c.restore(); } else paintOn(s.on);
      for (let i = drips.length; i--;) { const p = drips[i]; p.y += p.v * dt; if (p.y > 1) { drips.splice(i, 1); continue; } const q = at(1 - p.y); c.fillStyle = css(tone(espresso ? 'espresso' : s.ing || 'milk'), .95); c.beginPath(); c.ellipse(q[0] + p.d * q[2] * 1.0, q[1], p.z * .55 * sc * 2.2, p.z * sc * 3.4, 0, 0, 7); c.fill(); }
      // لمعة تمشي على الكوب من يطلع مضبوط
      if (glint < 1 && !still0 && !vessel) { const [bx, , r0] = at(.03), [, yt, r1] = at(1); const yb = by; c.save(); c.beginPath(); c.moveTo(bx - r1, yt); c.lineTo(bx + r1, yt); c.lineTo(bx + r0, yb); c.lineTo(bx - r0, yb); c.closePath(); c.clip(); const gx = lerp(bx - r1 * 2.2, bx + r1 * 2.2, ease(glint)); c.translate(gx, 0); c.rotate(.32); const g = c.createLinearGradient(-26 * big, 0, 26 * big, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, 'rgba(255,255,255,.62)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(-26 * big, -900, 52 * big, 2400); c.restore(); }
      c.restore(); if (paper) falling(); rain(dt); halo(dt, mid(), by, R0, true); groundRing(mid(), by - 10 * sc, R0, true);
      if (flash > 0 && !still0) { const g = c.createRadialGradient(mid(), y + 480 * sc, 10, mid(), y + 480 * sc, 330 * sc); g.addColorStop(0, 'rgba(255,232,170,.5)'); g.addColorStop(1, 'rgba(255,220,140,0)'); c.globalAlpha = flash; c.fillStyle = g; c.fillRect(0, s.top, w, s.bottom - s.top + 40); c.globalAlpha = 1; }
      if (FILLS.includes(mode)) { const T = at(Math.min(.985, F + s.target)); c.setLineDash([7, 6]); c.lineWidth = 3; c.strokeStyle = Math.abs(s.v - 1) <= s.win && s.v ? '#5BE08C' : '#FFC46B'; c.beginPath(); c.ellipse(T[0], T[1], T[2] + 3, T[3] + 2, 0, 0, Math.PI); c.stroke(); c.setLineDash([]); }
      if (mode === 'pour' || espresso) { const n = espresso ? 'espresso' : s.ing; const i = get(`pour-${n}`); const q = 232 * big, lh = q * 460 / 520; const lx = sx + 2, ly = rim - 34 * big - (1 - k) * 16; if (k > .55) { if (rip.length < 4 && Math.random() < dt * 7) rip.push({ x: (Math.random() - .5) * .2, t: 0, p: 1 }); if (Math.random() < dt * (f < .08 ? 60 : 24)) splash(sx, sy, 1, f < .08 ? 150 : 95, n); } if (k > .3) stream(lx, ly, sy, n, 13 * big, t, Math.min(1, k * 1.3)); if (i) { const fl = s.from ? ease(clamp(modeT / .42, 0, 1)) : 1; const zz = lerp(.42, 1, fl); c.save(); c.globalAlpha = s.from ? 1 : inn; c.translate(s.from ? lerp(s.from.x, lx, fl) : lx + (1 - inn) * 70, s.from ? lerp(s.from.y, ly, fl) : ly); c.scale(zz, zz); c.rotate((1 - k) * .42); c.drawImage(i, -LIP[0] * q, -LIP[1] * lh, q, lh); c.restore(); } }
      else if (mode === 'drizzle') { // القنينة تمشي ويا الإصبع، والخيط ينزل وين وصل الصوص
        const v = clamp(s.v, 0, 1), a = v * 3.2 * Math.PI * 2 + .6; const [hx, , hr] = at(paper ? .9 : .92 - v * .8); const X = hx + Math.cos(a) * hr * .9, Y0 = rim - 22 * big; const Yh = paper ? at(.9)[1] + Math.sin(a) * at(.9)[3] : at(.92 - v * .84)[1] + Math.sin(a) * 9 * sc; if (s.hand.on) stream(X, Y0, Yh, s.ing, 5.5 * big, t, .96); tool(`sauce-${s.ing}`, X + (1 - inn) * 60, Y0 + 2, 190 * big, Math.cos(a) * .16 + M3.hx.x * .08);
      } else if (mode === 'stir') { const [cx, cy, crx, cry] = at(f); const a = t * 1.2 + M3.hx.x * 2.6; const X = cx + Math.cos(a) * crx * .5, Y = cy + Math.sin(a) * cry * .5; c.save(); c.beginPath(); c.rect(0, 0, w, Y + 3); c.clip(); tool('m-spoon', X, Y + 26 * sc, 560 * sc, .16 + Math.cos(a) * .10); c.restore(); if (s.hand.on && rip.length < 4 && Math.random() < dt * 6) rip.push({ x: Math.cos(a) * .4, t: 0, p: .7 });
      } else if (mode === 'art') { // صبّة الحليب من البتشر: تتهادى ويا الإصبع
        const lean = inn * (.62 + clamp(s.v, 0, 1) * .5) - (s.hand.on ? 0 : .22); const X = sx + M3.hx.x * at(f)[2] * .5, Y = rim - 74 * big + M3.hy.x * 8; const q = .80 * sc; const n = s.items.at(-1) || 'milk'; if (s.hand.on && inn > .9) { stream(X, Y, sy, n, 9 * big, t, 1); if (rip.length < 4 && Math.random() < dt * 7) rip.push({ x: M3.hx.x * .3, t: 0, p: 1 }); if (Math.random() < dt * 9) splash(X, sy, 1, 60, n); }
        const [lx, ly] = [PIT.lip[0] - PIT.bx, PIT.lip[1] - PIT.by]; const cs2 = Math.cos(-lean), sn = Math.sin(-lean); pitcher(X - (lx * cs2 - ly * sn) * q + (1 - inn) * 90, Y - (lx * sn + ly * cs2) * q, q, { n, ang: lean });
      } else if (mode === 'dump' && s.dump) { // الشيكر أو جرة الخلاط تنصب بالكوب
        const u = clamp(s.v, 0, 1); const arrive = ease(clamp(modeT / .3, 0, 1)); const out = ease(clamp((u - .9) / .1, 0, 1)); const ang = lerp(.15, 1.15, ease(clamp(u / .3, 0, 1))) + ease(clamp((u - .3) / .55, 0, 1)) * .95 - out * .4; const col = shade(s.drink, 'mix', .7); const px = sx + 26 * big + (1 - arrive) * w * .5 + out * w * .3, py = rim - 30 * big - (1 - arrive) * 40; const flow = clamp((u - .2) / .06, 0, 1) * (1 - clamp((u - .84) / .06, 0, 1)); if (flow > .02) { stream(px - 3 * big, py + 2, sy, col, 21 * big * (.5 + .5 * flow), t, Math.min(1, flow * 1.5)); if (rip.length < 4 && Math.random() < dt * 9) rip.push({ x: (Math.random() - .5) * .3, t: 0, p: 1 }); if (Math.random() < dt * 26) splash(sx, sy, 1, 130, 'mix'); } tipped(s.dump, px, py, ang, u, .72, col, sc * .84);
      } else if (mode === 'bar' && vessel) toss(dt, mid(), rim, at(.06)[1], 60 * sc);
    }
    c.restore();
  }
  // قياس اللوحة يتغير بس إذا تغيرت الشاشة، فما نسأل المتصفح عنه بكل لقطة
  let bw = 0, bh = 0; const measure = () => { bw = canvas.clientWidth; bh = canvas.clientHeight; }; watch = new ResizeObserver(measure); watch.observe(canvas);
  // إذا الموبايل ما يلحق، نقلل دقة الرسم درجة درجة بدل ما تتقطع الحركة. إذا ما فاد (وضع توفير الطاقة مثلاً) نرجعها
  const pace = { dpr: 2, n: 0, sum: 0, was: 0, prev: 2, lock: false, skip: 24, fps: 0 };
  function keepUp(gap) {
    if (gap > 2 || pace.skip-- > 0) return; pace.n++; pace.sum += gap; if (pace.n < 45 && pace.sum < 1.4) return; const avg = pace.sum / pace.n; pace.fps = Math.round(1 / avg); pace.n = pace.sum = 0; if (pace.lock) return;
    if (pace.was) { if (avg > pace.was * .9) { pace.dpr = pace.prev; pace.lock = true; } pace.was = 0; return; }
    const top = Math.min(pace.dpr, devicePixelRatio || 1); if (avg > (top > 1.25 ? .0225 : .031) && top > 1) { pace.prev = pace.dpr; pace.was = avg; pace.dpr = top > 1.5 ? 1.5 : top > 1.25 ? 1.25 : 1; /* آخر درجة بس إذا الحركة صارت تتقطع فعلاً */ pace.skip = 4; }
  }
  function size() { dpr = Math.min(pace.dpr, devicePixelRatio || 1); if (!bw) measure(); const W = bw, H = bh; if (W !== w || H !== h || canvas.width !== Math.round(W * dpr)) { w = W; h = H; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); shown = ''; } c.setTransform(dpr, 0, 0, dpr, 0, 0); c.imageSmoothingQuality = 'high'; }
  function loop(now) { if (dead) return; const t = now / 1000; const gap = t - last; const dt = clamp(gap, .001, .1); if (slide < 1) slide = Math.min(1, slide + clamp(gap - dt, 0, .2) / .5); last = t; raf = requestAnimationFrame(loop); api.tick?.(dt, t); size();
    if (!s.drink) { const key = `${s.top | 0}|${s.bottom | 0}|${goal.top | 0}|${goal.bottom | 0}|${im['m-bar-closed'] ? 1 : 0}`; if (key === shown) return; shown = Math.abs(s.top - goal.top) + Math.abs(s.bottom - goal.bottom) < .6 ? key : ''; pace.skip = 12; } else { shown = ''; keepUp(gap); } // شاشة الطلب ثابتة، فما تنعاد
    render(t, dt); }
  let shown = ''; const render = (t, dt) => { if (c.lost) return; s.coach?.frame(t * 1000); paint(t, dt); c.flush?.(); };
  // إذا النظام سحب كرت الشاشة (التطبيق راح للخلفية): نرجع نرسم أول ما يرجع، وإذا طوّل نكمل بالرسم العادي
  if (c.isGL) { let wait = 0; c.onlost = () => { shown = ''; api.onlost?.(); wait = setTimeout(() => { if (!c.lost) return; swap(); c = canvas.getContext('2d'); w = 0; }, 2500); }; c.onback = () => { clearTimeout(wait); shown = ''; api.onback?.(); }; }
  const kick = { // اللعبة تنادي هذني ويا كل حدث
    pick() { M3.sq.v -= .5; M3.hop.v += 2.4; },
    // ضغطة بحركة اليد: المدقة تنزل، الثلج يوقع، الرشّة تنرش
    tap(n = 1) { thump = 1; const m = s.mode; M3.sq.v -= m === 'mash' ? .9 : .3; if (m === 'mash') { M3.wob.v += .5; return; } if (m !== 'ice' && m !== 'sprinkle') return; const { sc, x, y } = cupView(); const V = s.on === 'shaker'; const q = V ? shakerRing(fillOf(s.vlay)) : ring(s.drink, fillOf(s.layers)); const key = m === 'ice' ? 'ice' : s.drink.top; const z0 = (m === 'ice' ? 78 : 26) * sc; const ty = y + (q[1] - (m === 'ice' ? 26 : 0)) * sc; for (let i = 0; i < n; i++) parts.push({ n: key, i, x: x + (q[0] + (m === 'ice' ? 50 : 26) + (Math.random() - .5) * 60) * sc, y: y + (mouth(s.drink) - 120 - i * (m === 'ice' ? 50 : 14)) * sc, vx: (Math.random() - .7) * 60, vy: 40 + Math.random() * 60, tx: x + q[0] * sc, ty: ty + (Math.random() - .5) * 8, z: z0 * (.86 + Math.random() * .3), r: Math.random() * 6, vr: (Math.random() - .5) * 9, b: m === 'ice' ? 0 : null }); }, land(p = 1) { M3.sq.v -= 1.5 * p; M3.wob.v += .8 * p; },
    good(big) { if (still0) return; flash = 1; ringT = 0; glint = 0; M3.sq.v += 1.5; M3.zoom.v += .55; M3.hop.v += big ? 9 : 6.5; const n = big ? 34 : 20; for (let i = 0; i < n; i++) orbit.push({ a: i / n * 6.283 + Math.random() * .3, w: 3.4 + Math.random() * 1.6, y: Math.random() * 20, vy: 70 + Math.random() * (big ? 190 : 130), r: 4, z: 6 + Math.random() * 7, l: 1, L: .95 + Math.random() * .6, g: i % 3 === 0 }); },
    miss(over) { M3.tilt.v += over ? 1.3 : -.9; M3.wob.v += 1.4; }, close() { M3.sq.v -= 2.1; M3.zoom.v += .3; },
  };
  let up = Promise.resolve(); // الصور تنرفع وحدة ورا وحدة
  const api = { s, kick, gl: () => (c.isGL && !c.lost ? c.gl : null), pace, onlost: null, onback: null, aim(x, y) { aim.x = clamp(x, -1, 1); aim.y = clamp(y, -1, 1); }, turn(d) { drag = true; M3.tilt.v += d * 1.6; M3.wob.v += d * 2; }, drop() { drag = false; }, glint() { glint = 0; }, fresh() { for (const q of ['hop', 'tilt', 'wob', 'sq', 'hx', 'hy']) M3[q].x = M3[q].v = M3[q].to = 0; parts.length = tosses.length = 0; was = s.on; swap01 = 1; orbit.length = drops.length = drips.length = rip.length = 0; spill = 0; }, tick: null, frame(top, bottom, now = false) { goal.top = top; goal.bottom = bottom; if (now) eased = false; }, shake: (n = 9) => { shake = n; }, start() { if (!raf && !dead) { last = performance.now() / 1000; raf = requestAnimationFrame(loop); } }, stop() { cancelAnimationFrame(raf); raf = 0; },
    toss(n, at) { tosses.push({ n, x: at.x, y: at.y, t: 0 }); }, moving: () => slide < 1,
    // أماكن الخيارات على الشاشة (للأزرار): العلب بمكانها بالبار، والسوائل صف واحد عالرف الفوقاني
    spots(keys) {
      size(); const G = barGeo(goal.top); const up = keys.filter((x) => !inTub(x)); const sw = Math.min(92, (w - 16) / Math.max(1, up.length)); const base = G.y + BAR.ledge * BAR.h * G.q + 6; const jh = Math.min(92, Math.max(64, base - goal.top + 4));
      return keys.map((key) => { if (!inTub(key)) { const i = up.indexOf(key); return { k: key, jug: true, x: w / 2 + (i - (up.length - 1) / 2) * sw - sw / 2, y: base - jh, w: sw, h: jh }; } const Q = quad(key, G); const x0 = Math.min(Q[0][0], Q[3][0]), x1 = Math.max(Q[1][0], Q[2][0]); return { k: key, x: x0, y: Q[0][1], w: x1 - x0, h: Q[2][1] - Q[0][1] }; });
    },
    still(t = 1, n = 12) { size(); k = s.active ? 1 : 0; for (let i = 0; i < n; i++) { size(); render(t + i * .05, .05); } },
    // الصور تنرفع لكرت الشاشة قبل ما يبدي الوقت، واللي ما نحتاجها تنمسح منه
    async load(list) { await Promise.all(list.map((n) => art(n).then((i) => { im[n] = i; }).catch(() => { im[n] = null; }))); if (!c.isGL || c.lost) return; c.trim(new Set([...list, 'm-bar-closed'].map((n) => im[n]).filter(Boolean))); await Promise.all(list.map(async (k) => { const i = im[k]; if (!i || c.has(i)) return; const b = await decoded(i.src, c.gl, 'premultiply'); await (up = up.then(async () => { await breathe(); if (!dead && c.isGL && !c.has(i)) c.prime(i, b); b?.close(); })); })); }, hit: (x, y) => slide >= 1 && Boolean(s.hit) && x > s.hit[0] - 14 && x < s.hit[2] + 14 && y > s.hit[1] - 14 && y < s.hit[3] + 14, destroy() { dead = true; cancelAnimationFrame(raf); watch.disconnect(); } };
  return api;
}
