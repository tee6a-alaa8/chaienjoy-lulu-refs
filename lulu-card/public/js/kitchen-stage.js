// مشهد المطبخ: بار التوبنك الحقيقي مال المحل، الكوب على الميزان، والأجهزة. كله صور ثلاثية الأبعاد تتركب على لوحة وحدة.
// الكاميرا تتنقل: من البار تقرب عالميزان، ومن محطة لمحطة تمشي على طول الكاونتر
import { INGREDIENTS } from '/shared/kitchen.js';
import { art, drawCup, ring, cupArt, isSolid, CUP_W, HEARTS } from './cup.js';
const LIP = [.1035, .523]; const lerp = (a, b, t) => a + (b - a) * t; const clamp = (v, a, b) => Math.min(b, Math.max(a, v)); const ease = (t) => t * t * (3 - 2 * t);
const back = (t) => { const c = 1.7; const u = t - 1; return 1 + (c + 1) * u * u * u + c * u * u; };
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const css = (c, a = 1) => `rgba(${c.map(Math.round).join(',')},${a})`; const mixc = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const A = { // نقاط التركيب على كل جهاز (نسبة من الصورة)
  coffee: { w: 860, h: 1000, cup: [.4479, .8455], unit: .0868, nozzle: [[.4196, .6158], [.4755, .6158]], box: [.05, .1, .95, .945] },
  blender: { w: 860, h: 1000, jar: [[.3178, .151], [.6822, .151], [.6387, .6062], [.3613, .6062]], box: [.2, 0, .8, .975] },
  steamer: { w: 860, h: 1000, cup: [.4718, .9166], unit: .0939, tip: [.4727, .8223], lcd: [.5019, .1195, .6379, .2077], box: [.12, .03, .9, .985] },
  sealer: { w: 860, h: 1120, ring: [.5, .6736], unit: .1049, go: [.3712, .4437, .4708, .503], box: [.1, 0, .9, 1] },
};
// بار التوبنك (صورتين بنفس الكاميرا: الأغطية مسدودة ومفتوحة). زوايا كل علبة نسبة من الصورة
const BAR = { w: 936, h: 1200, front: .80, ledge: .1813, zoom: 1.5, tubs: { ice: [[0.0409,0.6305],[0.2209,0.6305],[0.2142,0.7328],[0.0298,0.7328]], bobo: [[0.2255,0.6305],[0.4055,0.6305],[0.4032,0.7328],[0.2188,0.7328]], strawberry: [[0.41,0.6305],[0.59,0.6305],[0.5922,0.7328],[0.4078,0.7328]], mango: [[0.5945,0.6305],[0.7745,0.6305],[0.7812,0.7328],[0.5968,0.7328]], peach: [[0.7791,0.6305],[0.9591,0.6305],[0.9702,0.7328],[0.7858,0.7328]], lemon: [[0.0518,0.5304],[0.2275,0.5304],[0.2211,0.6279],[0.0412,0.6279]], mint: [[0.232,0.5304],[0.4077,0.5304],[0.4055,0.6279],[0.2256,0.6279]], strawmash: [[0.4121,0.5304],[0.5879,0.5304],[0.5899,0.6279],[0.4101,0.6279]], cocojelly: [[0.5923,0.5304],[0.768,0.5304],[0.7744,0.6279],[0.5945,0.6279]], dragon: [[0.7725,0.5304],[0.9482,0.5304],[0.9588,0.6279],[0.7789,0.6279]], banana: [[0.0621,0.435],[0.2338,0.435],[0.2277,0.528],[0.052,0.528]], pistachio: [[0.2381,0.435],[0.4098,0.435],[0.4077,0.528],[0.2321,0.528]], pistacream: [[0.4142,0.435],[0.5858,0.435],[0.5878,0.528],[0.4122,0.528]], protstraw: [[0.5902,0.435],[0.7619,0.435],[0.7679,0.528],[0.5923,0.528]], protoreo: [[0.7662,0.435],[0.9379,0.435],[0.948,0.528],[0.7723,0.528]], sago: [[0.1062,0.315],[0.2763,0.315],[0.2706,0.3915],[0.0962,0.3915]], pearl: [[0.312,0.315],[0.4821,0.315],[0.4817,0.3915],[0.3072,0.3915]], corn: [[0.5179,0.315],[0.688,0.315],[0.6928,0.3915],[0.5183,0.3915]], nuts: [[0.7237,0.315],[0.8938,0.315],[0.9038,0.3915],[0.7294,0.3915]] } };
export const inTub = (k) => k in BAR.tubs;
// محطات الكاونتر بالترتيب، حتى الحركة بيناتهن تكون باتجاه واحد ثابت
const STATION = { coffee: 1, blend: 2, steam: 3, seal: 4 };
export const setAnchors = (o) => { for (const k in o) Object.assign(A[k], o[k]); };
const UNIT = 142.5; // بكسل لكل وحدة بقاع صورة الكوب
export const stageArt = (drink, steps) => {
  const n = new Set(['m-wall', 'm-scale', 'm-bar-closed', 'm-bar-open', 'm-bar-blur', ...cupArt(drink)]); if (drink.cup === 'cold') HEARTS.forEach((k) => n.add(`heart-${k}`));
  for (const s of steps) {
    if (s.tool === 'coffee') { if (drink.cup === 'cold') n.add('pour-espresso'); else n.add('m-coffee'); }
    if (s.tool === 'pour') n.add(`pour-${s.ing}`); if (s.tool === 'scoop' || s.tool === 'ice') { n.add(`tub-${s.ing}`); n.add(`bit-${s.ing}`); }
    if (s.tool === 'jar') n.add(inTub(s.pick) ? `tub-${s.pick}` : `jug-${s.pick}`);
    if (s.tool === 'blend' || s.tool === 'jar') n.add('m-blender'); if (s.tool === 'steam') { n.add('m-steamer-body'); n.add('m-steamer-wand'); } if (s.tool === 'seal') { n.add('m-sealer-back'); n.add('m-sealer-front'); }
  }
  for (const k of [...(drink.mix || []), ...drink.lay.map((l) => l[0])]) { const b = bitOf(k); if (b) n.add(`bit-${b}`); }
  return [...n];
};
const FRUIT = { smstraw: 'strawberry', smmango: 'mango', smpeach: 'peach', smapricot: 'peach', smlemon: 'lemon' };
const BITS = new Set(['banana', 'bobo', 'cocojelly', 'corn', 'ice', 'lemon', 'mango', 'mint', 'peach', 'pearl', 'sago', 'strawberry', 'strawmash']);
export const bitOf = (k) => FRUIT[k] || (BITS.has(k) ? k : null);

export function createStage(canvas) {
  const c = canvas.getContext('2d'); const im = {}; let raf = 0, dead = false, last = 0, w = 0, h = 0, dpr = 1; const parts = []; const puffs = [];
  // s: الحالة اللي تغيرها اللعبة. mode: idle | bar | scoop | ice | pour | coffee | blend | steam | seal | lid | top | done
  // opts: الخيارات المفتوحة بالبار [{ k, out }]، from: وين المكوّن اللي انضغط، jarPick: المكونات تنزل بجرة الخلاط
  const s = { drink: null, layers: [], mode: 'idle', ing: null, v: 0, target: .2, win: .1, active: false, jar: [], temp: 0, close: 0, closed: false, opts: [], from: null, jarPick: false, hint: null, heart: null, heartT: 1, top: 210, bottom: 640, grams: 0 };
  let k = 0, mode = 'idle', modeT = 0, shake = 0, cam = 1, station = 0, slide = 1, dir = 1, snap = null; const tosses = []; const still0 = matchMedia('(prefers-reduced-motion: reduce)').matches; const get = (n) => { if (!(n in im)) { im[n] = null; art(n).then((i) => { im[n] = i; }).catch(() => { }); } return im[n]; };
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
        const on = s.hint === o.k; const glow = z * (on ? .6 + .4 * Math.sin(t * 7) : .85); c.save(); c.lineJoin = 'round'; c.shadowColor = '#FFC246'; c.shadowBlur = on ? 22 : 9; c.strokeStyle = `rgba(255,205,96,${glow})`; c.lineWidth = on ? 5 : 3; path(quad(o.k, G)); c.stroke(); c.restore();
      });
    }
    if (e > 0) { c.globalAlpha = e; if (blur) c.drawImage(blur, G.x, G.y, BAR.w * q, BAR.h * q); else wall(); c.globalAlpha = 1; if (G.y > 0) { c.save(); c.beginPath(); c.rect(0, 0, w, G.y); c.clip(); c.globalAlpha = e; wall(); c.restore(); } const d = c.createLinearGradient(0, 0, 0, s.top + 40); d.addColorStop(0, `rgba(20,8,4,${.6 * e})`); d.addColorStop(1, 'rgba(20,8,4,0)'); c.fillStyle = d; c.fillRect(0, 0, w, s.top + 40); }
  }
  const tone = (n) => rgb(INGREDIENTS[n]?.c || '#ffffff');
  function piece(n, x, y, z, r) { const b = bitOf(n); const i = b && get(`bit-${b}`); c.save(); c.translate(x, y); c.rotate(r); if (i) c.drawImage(i, -z / 2, -z / 2, z, z); else { const t = tone(n); c.fillStyle = css(mixc(t, [255, 255, 255], .12)); c.beginPath(); c.ellipse(0, 0, z * .42, z * .32, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(-z * .1, -z * .1, z * .14, z * .07, -.5, 0, 7); c.fill(); } c.restore(); }
  function stream(x, y0, y1, n, wd, t, a = 1) {
    if (y1 <= y0) return; const col = tone(n); const g = c.createLinearGradient(x - wd, 0, x + wd, 0); g.addColorStop(0, css(mixc(col, [0, 0, 0], .22), .95 * a)); g.addColorStop(.35, css(mixc(col, [255, 255, 255], .35), a)); g.addColorStop(1, css(mixc(col, [0, 0, 0], .15), .95 * a)); c.fillStyle = g; c.beginPath(); const N = 14; const side = (d) => { for (let i = 0; i <= N; i++) { const u = d > 0 ? i / N : 1 - i / N; const y = lerp(y0, y1, u); const r = wd * lerp(.62, .36, Math.min(1, u * 1.6)) * (1 + .10 * Math.sin(t * 21 - u * 13)); const X = x + d * r + Math.sin(t * 9 - u * 5) * wd * .05; if (d > 0 && !i) c.moveTo(X, y); else c.lineTo(X, y); } }; side(1); side(-1); c.closePath(); c.fill();
    const e = 1 + .2 * Math.sin(t * 18); c.fillStyle = css(mixc(col, [255, 255, 255], .45), .55 * a); c.beginPath(); c.ellipse(x, y1, wd * 1.15 * e, wd * .34 * e, 0, 0, 7); c.fill();
  }
  const mid = () => w * (s.cx || .5);
  const cupView = () => { const V = nearView(); if (cam >= 1 || s.mode === 'done' || s.mode === 'top') return V; const e = ease(cam); const sc0 = Math.min((h - barGeo(s.top).front + 30) / 1060, .34); const sc = lerp(sc0, V.sc, e); return { sc, x: mid() - 280 * sc, y: lerp(h - 12 - 950 * sc0, V.y, e) }; };
  const nearView = () => { const sH = s.bottom - s.top; const sc = s.mode === 'done' || s.mode === 'top' ? Math.min((sH - 24) / (s.drink?.cup === 'cold' && s.mode !== 'idle' ? 930 : 738), w * .84 / 860) : Math.min((sH - 74) / 800, w * 1.04 / 860); return { sc, x: mid() - 280 * sc, y: s.mode === 'done' || s.mode === 'top' ? s.bottom - 22 - 745 * sc : s.bottom + 2 - 926 * sc }; };
  const live = () => { const L = s.layers.map((l) => ({ ...l })); if (['scoop', 'ice', 'pour', 'coffee'].includes(s.mode) && s.v > 0) L.push({ ing: s.ing, h: s.target * Math.min(1.35, s.v) }); return L; };
  const fillOf = (L) => Math.min(.985, L.reduce((a, l) => a + l.h, 0));
  function onScale(t, L) {
    const { sc, x, y } = cupView(); if (s.mode === 'done' || s.mode === 'top') { shadow(mid(), y + 738 * sc, 170 * sc, 40 * sc, .6); return { sc, x, y }; } const i = get('m-scale'); shadow(mid(), y + 868 * sc, 400 * sc, 46 * sc, .55); if (i) c.drawImage(i, x - 150 * sc, y - 90 * sc, 860 * sc, 1040 * sc);
    if (i) { const cx = mid(); const ok = Math.abs(s.v - 1) <= s.win; const show = s.shown ?? (['scoop', 'ice', 'pour', 'coffee'].includes(s.mode) ? Math.round(s.grams * s.v) : null); if (show != null) { c.fillStyle = ok && s.v ? '#67F09A' : '#FFC46B'; c.font = `700 ${46 * sc}px Tajawal`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'ltr'; c.fillText(`${show} g`, cx, lcdY(y, sc)); } }
    return { sc, x, y };
  }
  const lcd = .9363; const lcdY = (y, sc) => y - 90 * sc + lcd * 1040 * sc;
  function machine(name, o, F = { top: s.top, bottom: s.bottom }) { const b = o.box; const sH = F.bottom - F.top; const m = Math.min(sH / ((b[3] - b[1]) * o.h), w * .98 / ((b[2] - b[0]) * o.w)); const X = w / 2 - (b[0] + b[2]) / 2 * o.w * m, Y = F.bottom - 8 - b[3] * o.h * m; shadow(w / 2, F.bottom - 12, (b[2] - b[0]) * o.w * m * .56, 16, .6); const p = (a) => [X + a[0] * o.w * m, Y + a[1] * o.h * m]; return { m, X, Y, p, put: (n) => { const i = get(n); if (i) c.drawImage(i, X, Y, o.w * m, o.h * m); } }; }
  const cupAt = (px, py, cs, st, by = 711.6) => { drawCup(c, { drink: s.drink, closed: s.closed, ...st }, px - 280 * cs, py - by * cs, cs); return (f) => { const r = ring(s.drink.cup, f); return [px + (r[0] - 280) * cs, py + (r[1] - by) * cs, r[2] * cs]; }; };
  function spawn(n, x, y, tx, ty, dt, rate, z) { spawn.a = (spawn.a || 0) + dt * rate; while (spawn.a > 1) { spawn.a--; parts.push({ n, x: x + (Math.random() - .5) * z * 1.6, y, vx: (tx - x) * 1.6 + (Math.random() - .5) * 26, vy: 30 + Math.random() * 40, ty, z: z * (.8 + Math.random() * .4), r: Math.random() * 6, vr: (Math.random() - .5) * 9 }); } }
  function fall(dt) { for (let i = parts.length; i--;) { const p = parts[i]; p.vy += 1500 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; if (p.y > p.ty) parts.splice(i, 1); else piece(p.n, p.x, p.y, p.z, p.r); } }
  function steamPuffs(dt, on, x, y) { if (on && Math.random() < dt * 26) puffs.push({ x: x + (Math.random() - .5) * 46, y, a: .5, r: 7 + Math.random() * 7 }); for (let i = puffs.length; i--;) { const p = puffs[i]; p.y -= 62 * dt; p.x += Math.sin(p.y * .05) * 14 * dt; p.r += 17 * dt; p.a -= .42 * dt; if (p.a <= 0) { puffs.splice(i, 1); continue; } const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r); g.addColorStop(0, `rgba(255,255,255,${p.a})`); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill(); } }
  // القلب ينزل عالكوب وينط نطة صغيرة
  const heartY = (dt) => { if (!s.heart) return 0; s.heartT = Math.min(1, (s.heartT ?? 1) + dt / .5); const u = s.heartT; return u < .55 ? -260 * (1 - (u / .55) ** 2) : -26 * Math.sin((u - .55) / .45 * Math.PI) * (1 - u) * 2; };
  // مكوّن يطير من البار لجرة الخلاط وينكب بيها
  function toss(dt, x1, y1, ty, z) { for (let i = tosses.length; i--;) { const o = tosses[i]; o.t += dt / .42; const u = ease(Math.min(1, o.t)); const x = lerp(o.x, x1 + 26, u), y = lerp(o.y, y1 - 44, u) - Math.sin(u * Math.PI) * 60; const im2 = get(inTub(o.n) ? `tub-${o.n}` : `jug-${o.n}`); if (im2) { const W = 74; c.save(); c.translate(x, y); c.rotate(-u * u * 1.1); c.globalAlpha = o.t > 1 ? Math.max(0, 1 - (o.t - 1) * 3) : 1; c.drawImage(im2, -W / 2, -W / 2 * im2.height / im2.width, W, W * im2.height / im2.width); c.restore(); } if (o.t > .8 && !o.d) { o.d = true; for (let n = 0; n < 8; n++) parts.push({ n: o.n, x: x1 + (Math.random() - .5) * z * 2, y: y1 - 26 - n * 9, vx: 0, vy: 120, ty, z: z * (.85 + Math.random() * .4), r: n, vr: 4 }); } if (o.t > 1.34) tosses.splice(i, 1); } }
  const seed = (i) => { const v = Math.sin(i * 127.1 + 3.7) * 43758.5; return v - Math.floor(v); };

  // حدود المشهد تتغير ويا كل خطوة، فنوصلها بنعومة حتى الكوب ما يقفز
  const goal = { top: 210, bottom: 640 }; let eased = false;
  function glide(dt) { const q = eased ? Math.min(1, dt * 13) : 1; eased = true; s.top += (goal.top - s.top) * q; s.bottom += (goal.bottom - s.bottom) * q; }
  const stationOf = () => (s.mode === 'coffee' && s.drink?.cup === 'cold' ? 0 : STATION[s.mode] || 0);
  function paint(t, dt) {
    glide(dt);
    if (!s.drink) { mode = 'idle'; station = 0; slide = 1; lobby(t); return; }
    if (s.mode !== mode) {
      mode = s.mode; modeT = 0; parts.length = 0; puffs.length = 0; const n = stationOf();
      if (n !== station) { if (!still0 && canvas.width) { snap ||= document.createElement('canvas'); snap.width = canvas.width; snap.height = canvas.height; snap.getContext('2d').drawImage(canvas, 0, 0); slide = 0; dir = n > station ? 1 : -1; eased = false; glide(0); } station = n; cam = mode === 'bar' ? 0 : 1; }
    }
    cam = still0 ? (mode === 'bar' ? 0 : 1) : clamp(cam + (mode === 'bar' ? -1 : 1) * dt * 2.7, 0, 1);
    if (slide >= 1) return scene(t, dt);
    slide = Math.min(1, slide + dt / .5); const e = ease(slide); c.save(); c.translate(dir * w * (1 - e), 0); scene(t, dt); c.restore(); c.drawImage(snap, -dir * w * e, 0, w, h);
    const X = dir > 0 ? w * (1 - e) : w * e; const g = c.createLinearGradient(X - 26, 0, X + 26, 0); g.addColorStop(0, 'rgba(20,8,4,0)'); g.addColorStop(.5, `rgba(20,8,4,${.55 * (1 - e)})`); g.addColorStop(1, 'rgba(20,8,4,0)'); c.fillStyle = g; c.fillRect(X - 26, 0, 52, h);
  }
  // شاشة الطلب: البار وراهم والأغطية مسدودة
  function lobby() {
    const i = get('m-bar-closed'); if (!i) return wall(); const q = Math.max(w / BAR.w * 1.06, (s.bottom + 12) / BAR.h); const y = s.bottom + 12 - BAR.h * q; c.fillStyle = '#1a100b'; c.fillRect(0, 0, w, h); if (y > 0) wall(); c.drawImage(i, (w - BAR.w * q) / 2, y, BAR.w * q, BAR.h * q);
    const g = c.createLinearGradient(0, 0, 0, s.bottom); g.addColorStop(0, 'rgba(24,8,4,.66)'); g.addColorStop(.4, 'rgba(24,8,4,.30)'); g.addColorStop(1, 'rgba(24,8,4,.42)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  }
  function scene(t, dt) {
    modeT += dt; k += ((s.active ? 1 : 0) - k) * Math.min(1, dt * 12); shake *= Math.exp(-dt * 7);
    if (station) wall(); else bar(t, dt, ease(cam)); c.save(); if (shake > .2) c.translate(Math.sin(t * 70) * shake, 0); const L = live(); const inn = ease(clamp(modeT / .28, 0, 1)); const cold = s.drink.cup === 'cold';
    if (mode === 'coffee' && !cold) {
      const o = A.coffee, M = machine('coffee', o); c.globalAlpha = inn; M.put('m-coffee'); const cs = o.unit * o.w * M.m / UNIT, [px, py] = M.p(o.cup); shadow(px, py + 4, 120 * cs, 26 * cs, .7); const at = cupAt(px, py, cs, { layers: L }); const y1 = at(fillOf(L))[1]; if (k > .25) for (const q of o.nozzle) { const [nx, ny] = M.p(q); stream(nx, ny, y1, 'espresso', 10 * cs * 1.4, t + nx, k); } c.globalAlpha = 1; steamPuffs(dt, k > .5, px, py - 330 * cs);
    } else if ((mode === 'bar' && s.jarPick) || mode === 'blend') {
      const o = A.blender, M = machine('blender', o, mode === 'bar' ? { top: barGeo(s.top).front - 46, bottom: h - 2 } : undefined); const j = s.active && mode === 'blend' ? Math.sin(t * 90) * 1.3 : 0; c.translate(j, 0); const J = o.jar.map(M.p); const items = s.jar.length ? s.jar : [s.ing || 'smstraw']; const v = mode === 'blend' ? clamp(s.v, 0, 1.5) : 0;
      const lvl = mode === 'blend' ? .58 : clamp(.16 + items.length * .13, 0, .62); const yB = J[2][1], yT = lerp(yB, J[0][1], lvl); const xl = (y) => lerp(J[3][0], J[0][0], (yB - y) / (yB - J[0][1])), xr = (y) => lerp(J[2][0], J[1][0], (yB - y) / (yB - J[0][1]));
      const surf = (y) => 6 * v * (s.active ? 1 : .2) * Math.sin(t * 15 + y); const outC = s.drink.out && s.jar.length ? rgb(s.drink.out) : tone(s.ing === 'mix' ? s.drink.mix[0] : s.ing); const mixv = clamp(v * 1.15, 0, 1); const wet = items.filter((n) => !bitOf(n)); const liquid = wet.length || mode === 'blend';
      c.save(); c.beginPath(); c.moveTo(xl(yT), yT); c.quadraticCurveTo((xl(yT) + xr(yT)) / 2, yT + 16 * v * k + surf(1), xr(yT), yT); c.lineTo(xr(yB) - 6, yB - 2); c.lineTo(xl(yB) + 6, yB - 2); c.closePath(); c.clip();
      if (liquid) { let yy = yB; const n = wet.length || 1; for (let i = 0; i < n; i++) { const y2 = lerp(yB, yT, (i + 1) / n); const cc = mixc(wet.length ? tone(wet[i]) : [250, 244, 236], outC, mixv); const g = c.createLinearGradient(xl(yT), 0, xr(yT), 0); g.addColorStop(0, css(mixc(cc, [0, 0, 0], .16))); g.addColorStop(.3, css(mixc(cc, [255, 255, 255], .14))); g.addColorStop(1, css(mixc(cc, [0, 0, 0], .2))); c.fillStyle = g; c.fillRect(0, y2 - 1, w, yy - y2 + 2); yy = y2; } }
      const cx = (J[0][0] + J[1][0]) / 2; if (v > 0) { c.lineWidth = 5; for (let i = 0; i < 7; i++) { c.strokeStyle = `rgba(255,255,255,${.22 * Math.min(1, v * 2)})`; const y = lerp(yT + 8, yB - 8, i / 6), r = (xr(y) - xl(y)) * .42; c.beginPath(); c.ellipse(cx, y, r * (.5 + .5 * seed(i)), 9, 0, t * (s.active ? 9 : .5) + i, t * (s.active ? 9 : .5) + i + 2.1); c.stroke(); } }
      const chunks = items.filter(bitOf); const cz = (J[1][0] - J[0][0]) * .24 * (1 - .8 * mixv); if (cz > 4 && mixv < .96) { c.globalAlpha = 1 - mixv; const N = Math.max(9, chunks.length * 8); if (chunks.length) for (let i = 0; i < N; i++) { const n = chunks[Math.floor(i / N * chunks.length)]; const y = lerp(yB - cz * .4, yT + cz * .5, i / N) + (s.active ? Math.sin(t * 16 + i * 2) * 9 : 0); const x = lerp(xl(y) + cz * .45, xr(y) - cz * .45, seed(i)) + (s.active ? Math.cos(t * 14 + i) * 12 : 0); piece(n, x, y, cz * 1.15, seed(i + 40) * 6 + (s.active ? t * 6 : 0)); } if (mode === 'blend' && !s.jar.length) for (let i = 0; i < 6; i++) piece('ice', lerp(xl(yB), xr(yB), .15 + .7 * seed(i + 90)), lerp(yB, yT, .1 + .75 * seed(i + 70)), cz, seed(i) * 6); c.globalAlpha = 1; }
      c.restore(); if (mode === 'bar') fall(dt); c.globalAlpha = mode === 'bar' ? 1 : inn; M.put('m-blender'); c.globalAlpha = 1; toss(dt, cx, J[0][1], lerp(yB, J[0][1], .4), (J[1][0] - J[0][0]) * .22);
    } else if (mode === 'steam') {
      const o = A.steamer, M = machine('steamer', o); M.put('m-steamer-body'); M.put('m-steamer-wand'); const cs = o.unit * o.w * M.m / UNIT, [px, py] = M.p(o.cup); shadow(px, py + 3, 118 * cs, 26 * cs, .4); cupAt(px, py, cs, { layers: L }); steamPuffs(dt, k > .3, px, py - 420 * cs); const [ax, ay] = M.p([o.lcd[0], o.lcd[1]]), [bx, by] = M.p([o.lcd[2], o.lcd[3]]); c.fillStyle = Math.abs(s.v - 1) <= s.win && s.v ? '#67F09A' : '#FF5A47'; c.font = `700 ${(by - ay) * .72}px Tajawal`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'ltr'; c.fillText(`${Math.round(20 + s.v * 45)}°`, (ax + bx) / 2, (ay + by) / 2 + 2);
    } else if (mode === 'seal') {
      const o = A.sealer, M = machine('sealer', o); M.put('m-sealer-back'); const cs = o.unit * o.w * M.m / UNIT, [px, py] = M.p(o.ring); const z = s.close; const lift = z > .72 ? Math.sin((z - .72) / .28 * Math.PI) * 9 : 0; cupAt(px, py - lift, cs, { layers: L, closed: z > .55 }, 144); M.put('m-sealer-front');
      if (z > .3 && z < .72) { const g = c.createRadialGradient(px, py - 8, 2, px, py - 8, 90 * M.m * 2); g.addColorStop(0, `rgba(255,220,150,${.8 * Math.sin((z - .3) / .42 * Math.PI)})`); g.addColorStop(1, 'rgba(255,220,150,0)'); c.fillStyle = g; c.fillRect(px - 200, py - 200, 400, 400); steamPuffs(dt, true, px, py - 6); } else steamPuffs(dt, false, 0, 0);
      const [ax, ay] = M.p([o.go[0], o.go[1]]), [bx, by] = M.p([o.go[2], o.go[3]]); s.hit = [ax, ay, bx, by]; if (!z) { const q = .5 + .5 * Math.sin(t * 5); c.strokeStyle = `rgba(255,255,255,${.4 + .5 * q})`; c.lineWidth = 3; c.beginPath(); c.roundRect(ax - 5 - q * 3, ay - 5 - q * 3, bx - ax + 10 + q * 6, by - ay + 10 + q * 6, 10); c.stroke(); }
    } else {
      if (mode === 'done' && s.rays) { const x = mid(), y = lerp(s.top, s.bottom, .5); c.save(); c.translate(x, y); for (let i = 0; i < 12; i++) { c.rotate(Math.PI / 6); const g = c.createLinearGradient(0, 0, 0, -w * .8); g.addColorStop(0, 'rgba(255,214,130,.34)'); g.addColorStop(1, 'rgba(255,214,130,0)'); c.fillStyle = g; c.save(); c.rotate(t * .16); c.beginPath(); c.moveTo(0, 0); c.lineTo(-w * .1, -w * .8); c.lineTo(w * .1, -w * .8); c.fill(); c.restore(); } c.restore(); }
      const { sc, x, y } = onScale(t, L); const f = fillOf(L), F = fillOf(s.layers); const at = (q) => { const r = ring(s.drink.cup, q); return [x + r[0] * sc, y + r[1] * sc, r[2] * sc]; }; const [sx, sy] = at(f), [, rim] = at(1); const pour = mode === 'pour' || (mode === 'coffee' && cold); const solid = mode === 'scoop' || mode === 'ice'; const big = sc / .42;
      if (solid) { const tx = sx + 104 * big, ty = rim - 62 * big; const fl = s.from ? ease(clamp(modeT / .42, 0, 1)) : 1; if (k > .4) spawn(s.ing, sx + 30 * big, ty + 6, sx, sy, dt, s.ing === 'sago' || s.ing === 'corn' ? 46 : s.ing === 'ice' || s.ing === 'strawberry' ? 13 : 26, (s.ing === 'sago' ? 9 : s.ing === 'corn' || s.ing === 'pearl' || s.ing === 'bobo' ? 15 : 27) * big); fall(dt); const i = get(`tub-${s.ing}`); if (i) { const q = 176 * big; c.save(); c.globalAlpha = s.from ? 1 : inn; const zz = lerp(.42, 1, fl); c.translate(s.from ? lerp(s.from.x, tx, fl) : tx + (1 - inn) * 60, s.from ? lerp(s.from.y, ty, fl) - Math.sin(fl * Math.PI) * 46 : ty); c.scale(zz, zz); c.rotate(-.12 - k * .62 + Math.sin(t * 17) * .035 * k); c.drawImage(i, -q / 2, -q / 2 * i.height / i.width, q, q * i.height / i.width); c.restore(); } }
      const z = mode === 'lid' ? s.close : 1; const bounce = mode === 'done' ? back(clamp(modeT / .5, 0, 1)) : 1; c.save(); if (mode === 'done') { c.translate(mid(), y + 745 * sc); c.scale(bounce, bounce); c.translate(-mid(), -(y + 745 * sc)); } drawCup(c, { drink: s.drink, layers: L, closed: s.closed || (mode === 'lid' && z >= 1), heart: s.heart, heartY: heartY(dt) }, x, y, sc); c.restore();
      if (mode === 'lid' && z < 1) { const i = get(s.drink.cup === 'hot' ? 'cup-hotlid' : 'cup-coffeelid'); if (i) { c.globalAlpha = Math.min(1, modeT * 5); c.drawImage(i, x, y - (1 - ease(z)) * 150 * big, CUP_W * sc, 860 * sc); c.globalAlpha = 1; } }
      if (['scoop', 'ice', 'pour', 'coffee'].includes(mode)) { const T = at(Math.min(.985, F + s.target)); const q = ring(s.drink.cup, Math.min(.985, F + s.target)); c.setLineDash([7, 6]); c.lineWidth = 3; c.strokeStyle = Math.abs(s.v - 1) <= s.win && s.v ? '#5BE08C' : '#FFC46B'; c.beginPath(); c.ellipse(T[0], T[1], T[2] + 3, q[3] * sc + 2, 0, 0, Math.PI); c.stroke(); c.setLineDash([]); }
      if (pour) { const i = get(`pour-${mode === 'coffee' ? 'espresso' : s.ing}`); const q = 232 * big, lh = q * 460 / 520; const lx = sx + 2, ly = rim - 34 * big - (1 - k) * 16; if (k > .3) stream(lx, ly, sy, mode === 'coffee' ? 'espresso' : s.ing, 13 * big, t, Math.min(1, k * 1.3)); if (i) { c.save(); c.globalAlpha = s.from ? 1 : inn; const fl = s.from ? ease(clamp(modeT / .42, 0, 1)) : 1; const zz = lerp(.42, 1, fl); c.translate(s.from ? lerp(s.from.x, lx, fl) : lx + (1 - inn) * 70, s.from ? lerp(s.from.y, ly, fl) : ly); c.scale(zz, zz); c.rotate((1 - k) * .42); c.drawImage(i, -LIP[0] * q, -LIP[1] * lh, q, lh); c.restore(); } }
    }
    c.restore();
  }
  function size() { dpr = Math.min(2, devicePixelRatio || 1); const W = canvas.clientWidth, H = canvas.clientHeight; if (W !== w || H !== h || canvas.width !== Math.round(W * dpr)) { w = W; h = H; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); } c.setTransform(dpr, 0, 0, dpr, 0, 0); c.imageSmoothingQuality = 'high'; }
  function loop(now) { if (dead) return; const t = now / 1000; const gap = t - last; const dt = clamp(gap, .001, .05); if (slide < 1) slide = Math.min(1, slide + clamp(gap - dt, 0, .2) / .5); last = t; api.tick?.(dt, t); size(); paint(t, dt); raf = requestAnimationFrame(loop); }
  const api = { s, tick: null, frame(top, bottom, now = false) { goal.top = top; goal.bottom = bottom; if (now) eased = false; }, shake: (n = 9) => { shake = n; }, start() { if (!raf && !dead) { last = performance.now() / 1000; raf = requestAnimationFrame(loop); } }, stop() { cancelAnimationFrame(raf); raf = 0; },
    toss(n, at) { tosses.push({ n, x: at.x, y: at.y, t: 0 }); }, moving: () => slide < 1,
    // أماكن الخيارات على الشاشة (للأزرار): العلب بمكانها بالبار، والسوائل صف واحد عالرف الفوقاني
    spots(keys) {
      size(); const G = barGeo(goal.top); const up = keys.filter((x) => !inTub(x)); const sw = Math.min(92, (w - 16) / Math.max(1, up.length)); const base = G.y + BAR.ledge * BAR.h * G.q + 6; const jh = Math.min(92, Math.max(64, base - goal.top + 4));
      return keys.map((key) => { if (!inTub(key)) { const i = up.indexOf(key); return { k: key, jug: true, x: w / 2 + (i - (up.length - 1) / 2) * sw - sw / 2, y: base - jh, w: sw, h: jh }; } const Q = quad(key, G); const x0 = Math.min(Q[0][0], Q[3][0]), x1 = Math.max(Q[1][0], Q[2][0]); return { k: key, x: x0, y: Q[0][1], w: x1 - x0, h: Q[2][1] - Q[0][1] }; });
    },
    still(t = 1, n = 12) { size(); k = s.active ? 1 : 0; for (let i = 0; i < n; i++) { size(); paint(t + i * .05, .05); } }, load: (list) => Promise.all(list.map((n) => art(n).then((i) => { im[n] = i; }).catch(() => { im[n] = null; }))), hit: (x, y) => slide >= 1 && Boolean(s.hit) && x > s.hit[0] - 14 && x < s.hit[2] + 14 && y > s.hit[1] - 14 && y < s.hit[3] + 14, destroy() { dead = true; cancelAnimationFrame(raf); } };
  return api;
}
