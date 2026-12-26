// رسّام المطبخ: نفس أوامر لوحة الـ 2D اللي تستعملها اللعبة، بس كرت الشاشة يرسمها كلها دفعة وحدة.
// لوحة الـ 2D العادية تصير لقطة أو لقطتين بالثانية على الآيفون بهالمشهد، وهذا يخليها سلسة على كل الموبايلات.
// كل الأوامر تتجمع بقائمة، وتنرسم مرة وحدة بآخر اللقطة بـ flush().
const VS = `#version 300 es
in vec2 p; in vec2 t; in vec4 c; in vec4 o; uniform vec2 R; out vec2 uv; out vec4 co, ov;
void main(){ uv = t; co = c; ov = o; gl_Position = vec4(p.x/R.x*2.-1., 1.-p.y/R.y*2., 0., 1.); }`;
const FS = `#version 300 es
precision highp float; in vec2 uv; in vec4 co, ov; uniform sampler2D tx, rp; uniform int m; out vec4 f;
void main(){
  if (m == 0) f = co;
  else if (m == 1) { vec4 s = texture(tx, uv, -.6)*co; f = vec4(mix(s.rgb, ov.rgb*s.a, ov.a), s.a); }
  else if (m == 2) f = texture(rp, uv)*co;
  else f = texture(rp, vec2((length(uv)-ov.x)/max(.001, 1.-ov.x), (floor(ov.y*255.+.5)+.5)/64.))*co;
}`;
const ROWS = 64, STRIDE = 24, TAU = Math.PI * 2;
const colors = new Map();
// لون CSS (‎#rrggbb أو rgba) لأرقام
function parse(s) {
  let v = colors.get(s); if (v) return v; if (colors.size > 900) colors.clear();
  if (s[0] === '#') { const h = s.length < 7 ? s.slice(1).replace(/./g, '$&$&') : s.slice(1); v = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); v.push(1); } else { v = s.slice(s.indexOf('(') + 1, -1).split(',').map(Number); if (v.length < 4) v.push(1); }
  colors.set(s, v); return v;
}
const pack = (r, g, b, a) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0; const byte = (v) => (v < 0 ? 0 : v > 255 ? 255 : v + .5 | 0);
const tint = (v, al) => { const a = v[3] * al; return pack(byte(v[0] * a), byte(v[1] * a), byte(v[2] * a), byte(a * 255)); };

class Gradient { constructor(kind, q) { this.kind = kind; this.q = q; this.stops = []; } addColorStop(t, c) { this.stops.push([t, c]); } get key() { return (this._k ||= this.stops.map((s) => s.join('@')).join('|')); } }

export function createGL(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, stencil: true, depth: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  if (!gl) return null;
  let pr, U, ramp, bufs, turn = 0, tex = new Map(), rows, tick = 0, snapTex = null, snapSize = [0, 0], glyphs = null, lost = false;
  let F = new Float32Array(6 * 8192), I = new Uint32Array(F.buffer), n = 0, cmds = [], cur = null, dirty = [];
  function init() {
    const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); ['p', 't', 'c', 'o'].forEach((k, i) => gl.bindAttribLocation(pr, i, k)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr) || 'link');
    U = Object.fromEntries(['R', 'tx', 'rp', 'm'].map((k) => [k, gl.getUniformLocation(pr, k)]));
    // ثلاث مخازن بالدور، حتى ما ننتظر كرت الشاشة يخلص اللقطة السابقة
    bufs = [0, 1, 2].map(() => { const va = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, b); [[2, gl.FLOAT, false, 0], [2, gl.FLOAT, false, 8], [4, gl.UNSIGNED_BYTE, true, 16], [4, gl.UNSIGNED_BYTE, true, 20]].forEach(([k, ty, nm, off], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, k, ty, nm, STRIDE, off); }); return { va, b }; }); gl.bindVertexArray(null);
    ramp = gl.createTexture(); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, ramp); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, ROWS, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); wrap(gl.LINEAR);
    tex = new Map(); rows = new Map(); dirty = []; snapTex = null; glyphs = null; cmds = []; n = 0; cur = null; lvl = 0;
  }
  const wrap = (min) => { for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, min], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); };
  function texture(src, bmp) { // bmp: نفس الصورة مفكوكة بالخلفية، فالرفع ما يوگف اللمس
    let t = tex.get(src); if (t) return t; if (lost) return null; t = gl.createTexture(); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !bmp); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bmp || src); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); wrap(gl.LINEAR_MIPMAP_LINEAR); gl.generateMipmap(gl.TEXTURE_2D); tex.set(src, t); return t;
  }
  // تدرّج الألوان: صف واحد بصورة مشتركة لكل التدرجات
  function rowOf(g) {
    let r = rows.get(g.key); if (r) { r.at = tick; return r.i; } let i = rows.size;
    if (i >= ROWS) { let old = null, k = null; for (const [q, v] of rows) if (!old || v.at < old.at) { old = v; k = q; } rows.delete(k); i = old.i; }
    const st = g.stops.map(([t, c]) => [t, parse(c)]), d = new Uint8Array(1024); let j = 0;
    for (let x = 0; x < 256; x++) { const t = x / 255; while (j < st.length - 2 && t > st[j + 1][0]) j++; const [t0, a] = st[j], [t1, b] = st[Math.min(j + 1, st.length - 1)]; const u = Math.min(1, Math.max(0, (t - t0) / Math.max(1e-6, t1 - t0))); const al = a[3] + (b[3] - a[3]) * u; for (let q = 0; q < 3; q++) d[x * 4 + q] = byte((a[q] + (b[q] - a[q]) * u) * al); d[x * 4 + 3] = byte(al * 255); }
    rows.set(g.key, { i, at: tick }); dirty.push([i, d]); return i;
  }

  // ---------- القائمة ----------
  let M = [1, 0, 0, 1, 0, 0], lvl = 0, clips = []; const saved = [];
  const S = { globalAlpha: 1, fillStyle: '#000000', strokeStyle: '#000000', lineWidth: 1, dash: [], font: '', textAlign: 'left' };
  function open(kind, m, t) { if (cur && cur.kind === kind && cur.m === m && cur.t === t && cur.lvl === lvl) return; cur = { kind, m, t, lvl, first: n, count: 0 }; cmds.push(cur); }
  function v(x, y, u, w, c, o) { if ((n + 1) * 6 > F.length) { const g = new Float32Array(F.length * 2); g.set(F); F = g; I = new Uint32Array(g.buffer); } const i = n * 6; F[i] = x; F[i + 1] = y; F[i + 2] = u; F[i + 3] = w; I[i + 4] = c; I[i + 5] = o; n++; cur.count++; }
  const fresh = (kind, m) => { cmds.push(cur = { kind, m, t: null, lvl, first: n, count: 0 }); };
  const X = (x, y) => M[0] * x + M[2] * y + M[4], Y = (x, y) => M[1] * x + M[3] * y + M[5];
  // شلون يتلوّن الشكل: لون واحد أو تدرّج. ترجع دالة تحط النقطة بلونها
  function style(s) {
    if (typeof s === 'string') { const c = tint(parse(s), S.globalAlpha); return { m: 0, put: (x, y) => v(x, y, 0, 0, c, 0) }; }
    const r = rowOf(s), c = tint([255, 255, 255, 1], S.globalAlpha); const [a, b, cc, d, e, f] = M; const det = a * d - b * cc || 1e-9; const lx = (x, y) => (d * (x - e) - cc * (y - f)) / det, ly = (x, y) => (a * (y - f) - b * (x - e)) / det;
    if (s.kind === 'l') { const [x0, y0, x1, y1] = s.q; const dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy || 1e-9; return { m: 2, put: (x, y) => v(x, y, ((lx(x, y) - x0) * dx + (ly(x, y) - y0) * dy) / L, (r + .5) / ROWS, c, 0) }; }
    const [x0, y0, r0, , , r1] = s.q; const o = pack(byte(r0 / r1 * 255), r, 0, 0); return { m: 3, put: (x, y) => v(x, y, (lx(x, y) - x0) / r1, (ly(x, y) - y0) / r1, c, o) };
  }
  const tri = (k, a, b, c) => { k.put(a[0], a[1]); k.put(b[0], b[1]); k.put(c[0], c[1]); };
  const mask = { put: (x, y) => v(x, y, 0, 0, 0xffffffff, 0) };
  function convex(P) { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], c = P[(i + 2) % P.length]; const z = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]); if (Math.abs(z) < 1e-3) continue; if (s && Math.sign(z) !== s) return false; s = Math.sign(z); } return true; }
  function polygon(P, s) {
    if (P.length < 3) return; const k = style(s);
    if (convex(P)) { open('draw', k.m, null); for (let i = 1; i < P.length - 1; i++) tri(k, P[0], P[i], P[i + 1]); return; }
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; fresh('flip', 0);
    for (const p of P) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); } for (let i = 1; i < P.length - 1; i++) tri(mask, P[0], P[i], P[i + 1]);
    fresh('cover', k.m); quad(k, [x0, y0], [x1, y0], [x1, y1], [x0, y1]); cur = null;
  }
  const quad = (k, a, b, c, d) => { tri(k, a, b, c); tri(k, a, c, d); };
  function line(P, closed, k, hw) { // خط بعرض، زواياه متصلة
    const Q = P.filter((p, i) => !i || Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) > .05); if (closed && Q.length > 2 && Math.hypot(Q[0][0] - Q.at(-1)[0], Q[0][1] - Q.at(-1)[1]) < .05) Q.pop(); const N = Q.length; if (N < 2) return;
    const nor = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [-y / l, x / l]; }; const L = [], R = [];
    for (let i = 0; i < N; i++) { const a = Q[i - 1] || (closed ? Q[N - 1] : null), b = Q[i + 1] || (closed ? Q[0] : null), p = Q[i]; const n1 = a ? nor(a, p) : nor(p, b), n2 = b ? nor(p, b) : n1; let mx = n1[0] + n2[0], my = n1[1] + n2[1]; const l = Math.hypot(mx, my); if (l < .05) { mx = n1[0]; my = n1[1]; } else { mx /= l; my /= l; } const q = hw / Math.max(.4, mx * n1[0] + my * n1[1]); L.push([p[0] + mx * q, p[1] + my * q]); R.push([p[0] - mx * q, p[1] - my * q]); }
    for (let i = 0; i < (closed ? N : N - 1); i++) { const j = (i + 1) % N; quad(k, L[i], L[j], R[j], R[i]); }
  }
  // ---------- المسار ----------
  let paths = [], sub = null, lx0 = 0, ly0 = 0; const go = (x, y) => { sub = { p: [[X(x, y), Y(x, y)]], closed: false }; paths.push(sub); lx0 = x; ly0 = y; };
  const to = (x, y) => { if (!sub) return go(x, y); sub.p.push([X(x, y), Y(x, y)]); lx0 = x; ly0 = y; };
  const size = () => Math.sqrt(Math.abs(M[0] * M[3] - M[1] * M[2]));
  const rgba = () => tint([255, 255, 255, 1], S.globalAlpha);
  function image(t, w, h, a, up = false) {
    const [sx, sy, sw, sh, dx, dy, dw, dh] = a.length === 2 ? [0, 0, w, h, a[0], a[1], w, h] : a.length === 4 ? [0, 0, w, h, ...a] : a; open('draw', 1, t); const c = rgba(); const u0 = sx / w, u1 = (sx + sw) / w; let v0 = sy / h, v1 = (sy + sh) / h; if (up) { v0 = 1 - v0; v1 = 1 - v1; }
    const p = (x, y, u, q) => v(X(x, y), Y(x, y), u, q, c, 0); p(dx, dy, u0, v0); p(dx + dw, dy, u1, v0); p(dx + dw, dy + dh, u1, v1); p(dx, dy, u0, v0); p(dx + dw, dy + dh, u1, v1); p(dx, dy + dh, u0, v1);
  }
  // أرقام الميزان والحرارة: صورة وحدة بيها كل الحروف، وتتركب منها
  const CH = '0123456789 g°-'; const GP = 96;
  function letters() {
    if (glyphs) return glyphs; const cv = document.createElement('canvas'); const x = cv.getContext('2d'); const font = `700 ${GP}px Tajawal`; x.font = font; const w = [...CH].map((q) => Math.ceil(x.measureText(q).width) + 8); cv.width = w.reduce((p, q) => p + q, 0); cv.height = GP * 1.5; x.font = font; x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.direction = 'ltr'; let at = 0; const map = {}; [...CH].forEach((q, i) => { x.fillText(q, at + 4, GP * .75); map[q] = [at, w[i], w[i] - 8]; at += w[i]; });
    return (glyphs = { cv, map });
  }

  const c = {
    gl, isGL: true, get lost() { return lost; },
    save() { saved.push([M.slice(), S.globalAlpha, S.fillStyle, S.strokeStyle, S.lineWidth, S.dash, clips.length]); },
    restore() { const q = saved.pop(); if (!q) return; [M, S.globalAlpha, S.fillStyle, S.strokeStyle, S.lineWidth, S.dash] = q; while (clips.length > q[6]) { const P = clips.pop(); fresh('pop', 0); fan(P); lvl--; cur = null; } },
    setTransform(a, b, cc, d, e, f) { M = [a, b, cc, d, e, f]; }, translate(x, y) { M[4] += M[0] * x + M[2] * y; M[5] += M[1] * x + M[3] * y; }, scale(x, y) { M[0] *= x; M[1] *= x; M[2] *= y; M[3] *= y; },
    rotate(r) { const s = Math.sin(r), q = Math.cos(r); const [a, b, cc, d] = M; M[0] = a * q + cc * s; M[1] = b * q + d * s; M[2] = cc * q - a * s; M[3] = d * q - b * s; },
    createLinearGradient: (...q) => new Gradient('l', q), createRadialGradient: (...q) => new Gradient('r', q),
    beginPath() { paths = []; sub = null; }, moveTo: go, lineTo: to, closePath() { if (sub) { sub.closed = true; sub = null; } },
    ellipse(x, y, rx, ry, rot, a0, a1) { let w = a1 - a0; if (Math.abs(w) >= TAU) w = TAU; else if (w < 0) w += TAU; const k = Math.max(8, Math.min(96, Math.ceil(w * Math.sqrt(Math.max(Math.abs(rx), Math.abs(ry)) * size()) / 1.4))); const s = Math.sin(rot), q = Math.cos(rot); for (let i = 0; i <= k; i++) { const a = a0 + w * i / k, ex = rx * Math.cos(a), ey = ry * Math.sin(a); to(x + ex * q - ey * s, y + ex * s + ey * q); } },
    arc(x, y, r, a0, a1) { c.ellipse(x, y, r, r, 0, a0, a1); },
    rect(x, y, w, h) { go(x, y); to(x + w, y); to(x + w, y + h); to(x, y + h); c.closePath(); },
    roundRect(x, y, w, h, r) { sub = null; c.arc(x + w - r, y + r, r, -Math.PI / 2, 0); c.arc(x + w - r, y + h - r, r, 0, Math.PI / 2); c.arc(x + r, y + h - r, r, Math.PI / 2, Math.PI); c.arc(x + r, y + r, r, Math.PI, Math.PI * 1.5); c.closePath(); },
    quadraticCurveTo(qx, qy, x, y) { const a = lx0, b = ly0; for (let i = 1; i <= 14; i++) { const t = i / 14, u = 1 - t; to(u * u * a + 2 * u * t * qx + t * t * x, u * u * b + 2 * u * t * qy + t * t * y); } },
    fill() { for (const s of paths) polygon(s.p, S.fillStyle); },
    stroke() { const k = style(S.strokeStyle), hw = Math.max(.5, S.lineWidth * size() / 2); open('draw', k.m, null); for (const s of paths) { if (!S.dash.length) { line(s.p, s.closed, k, hw); continue; } let on = 0, left = S.dash[0] * size(), piece = [s.p[0]]; for (let i = 1; i < s.p.length; i++) { let a = s.p[i - 1]; const b = s.p[i]; let d = Math.hypot(b[0] - a[0], b[1] - a[1]); while (d > left) { const u = left / d; a = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; piece.push(a); if (on % 2 === 0) line(piece, false, k, hw); on++; d -= left; left = S.dash[on % S.dash.length] * size(); piece = [a]; } left -= d; piece.push(b); } if (on % 2 === 0) line(piece, false, k, hw); } },
    clip() { const P = paths[0]?.p || []; clips.push(P); fresh('push', 0); fan(P); lvl++; cur = null; },
    fillRect(x, y, w, h) { const k = style(S.fillStyle); open('draw', k.m, null); const p = (a, b) => [X(a, b), Y(a, b)]; quad(k, p(x, y), p(x + w, y), p(x + w, y + h), p(x, y + h)); },
    drawImage(src, ...a) { if (src.snap) { if (snapTex) image(snapTex, snapSize[0], snapSize[1], a, true); return; } const t = texture(src); if (t) image(t, src.naturalWidth || src.width, src.naturalHeight || src.height, a); },
    // صورة تختفي بالتدريج من الارتفاع y1 (كاملة) لـ y0 (شفافة): حد ناعم بين سائلين
    fadeImage(src, w, h, y1, y0) { const t = texture(src); if (!t) return; open('draw', 1, t); const a = rgba(); const p = (x, y, k) => v(X(x, y), Y(x, y), x / w, y / h, k, 0); const band = (ya, yb, ka, kb) => { p(0, ya, ka); p(w, ya, ka); p(w, yb, kb); p(0, ya, ka); p(w, yb, kb); p(0, yb, kb); }; band(0, y1, a, a); band(y1, y0, a, 0); },
    // الطبعة الملفوفة على الكوب: مثلثات جاهزة [x, y, u, v, r, g, b, a]
    mesh(src, A) { const t = texture(src); if (!t) return; open('draw', 1, t); const k = rgba(); for (let i = 0; i < A.length; i += 8) v(X(A[i], A[i + 1]), Y(A[i], A[i + 1]), A[i + 2], A[i + 3], k, pack(A[i + 4], A[i + 5], A[i + 6], A[i + 7])); },
    fillText(s, x, y) { const G = letters(); const q = parseFloat(S.font.split(' ')[1]) / GP; const t = texture(G.cv); if (!t || !(q > 0)) return; const w = [...s].reduce((a, ch) => a + (G.map[ch]?.[2] || 0), 0) * q; let at = x - (S.textAlign === 'center' ? w / 2 : 0); open('draw', 1, t); const k = tint(parse(S.fillStyle), S.globalAlpha), W = G.cv.width; for (const ch of s) { const g = G.map[ch]; if (!g) continue; const x0 = at - 4 * q, x1 = x0 + g[1] * q, y0 = y - GP * .75 * q, y1 = y + GP * .75 * q, u0 = g[0] / W, u1 = (g[0] + g[1]) / W; const p = (a, b, u, r) => v(X(a, b), Y(a, b), u, r, k, 0); p(x0, y0, u0, 0); p(x1, y0, u1, 0); p(x1, y1, u1, 1); p(x0, y0, u0, 0); p(x1, y1, u1, 1); p(x0, y1, u0, 1); at += g[2] * q; } },
    setLineDash(d) { S.dash = d; },
    // شي يرسم نفسه بنفس كرت الشاشة (لولو الحية): fn(x, y, w, h, شفافية) ببكسلات اللوحة
    host(fn, x, y, w, h) { cur = null; const x0 = X(x, y), y0 = Y(x, y); cmds.push({ kind: 'host', fn, r: [x0, canvas.height - Y(x, y + h), X(x + w, y) - x0, Y(x, y + h) - y0], al: S.globalAlpha }); },
    // صورة من اللقطة السابقة، لحركة الانتقال بين المحطات
    snapshot() { if (lost) return { snap: true, width: 1, height: 1 }; snapTex ||= gl.createTexture(); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, snapTex); gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 0, 0, canvas.width, canvas.height, 0); wrap(gl.LINEAR); snapSize = [canvas.width, canvas.height]; return { snap: true, width: canvas.width, height: canvas.height }; },
    has: (src) => lost || tex.has(src), prime(src, bmp) { texture(src, bmp); }, trim(keep) { for (const [k, t] of tex) if (!keep.has(k) && k.tagName === 'IMG') { gl.deleteTexture(t); tex.delete(k); } }, count: () => tex.size,
    flush() {
      tick++; if (lost) { cmds = []; n = 0; cur = null; return; } const W = canvas.width, H = canvas.height;
      if (dirty.length) { gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, ramp); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); for (const [i, d] of dirty) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, i, 256, 1, gl.RGBA, gl.UNSIGNED_BYTE, d); dirty = []; }
      const B = bufs[turn = (turn + 1) % 3]; gl.bindBuffer(gl.ARRAY_BUFFER, B.b); gl.bufferData(gl.ARRAY_BUFFER, F.subarray(0, n * 6), gl.DYNAMIC_DRAW);
      gl.disable(gl.SCISSOR_TEST); gl.viewport(0, 0, W, H); gl.colorMask(true, true, true, true); gl.stencilMask(0xff); gl.clearColor(0, 0, 0, 0); gl.clearStencil(0); gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
      let m = -1, t = null, st = '';
      const bind = () => { gl.useProgram(pr); gl.bindVertexArray(B.va); gl.uniform2f(U.R, W, H); gl.uniform1i(U.tx, 3); gl.uniform1i(U.rp, 4); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, ramp); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, ramp); gl.viewport(0, 0, W, H); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); m = -1; t = null; st = ''; };
      bind();
      for (const q of cmds) {
        if (q.kind === 'host') { gl.disable(gl.STENCIL_TEST); gl.bindVertexArray(null); q.fn(q.r, q.al); bind(); continue; } if (!q.count) continue;
        const k = `${q.kind}${q.lvl}`; if (k !== st) {
          st = k; if (q.kind === 'draw' && !q.lvl) gl.disable(gl.STENCIL_TEST); else gl.enable(gl.STENCIL_TEST); const see = q.kind === 'draw' || q.kind === 'cover'; gl.colorMask(see, see, see, see);
          if (q.kind === 'draw') { gl.stencilMask(0); gl.stencilFunc(gl.EQUAL, q.lvl, 0x7f); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP); }
          else if (q.kind === 'push' || q.kind === 'pop') { gl.stencilMask(0x7f); gl.stencilFunc(gl.EQUAL, q.lvl, 0x7f); gl.stencilOp(gl.KEEP, gl.KEEP, q.kind === 'push' ? gl.INCR : gl.DECR); }
          else if (q.kind === 'flip') { gl.stencilMask(0x80); gl.stencilFunc(gl.EQUAL, q.lvl, 0x7f); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INVERT); }
          else { gl.stencilMask(0x80); gl.stencilFunc(gl.EQUAL, 0x80 | q.lvl, 0xff); gl.stencilOp(gl.KEEP, gl.KEEP, gl.ZERO); }
        }
        if (q.m !== m) gl.uniform1i(U.m, m = q.m); if (q.t && q.t !== t) gl.bindTexture(gl.TEXTURE_2D, t = q.t); gl.drawArrays(gl.TRIANGLES, q.first, q.count);
      }
      gl.bindVertexArray(null); gl.colorMask(true, true, true, true); gl.stencilMask(0xff); c.draws = cmds.length; c.verts = n; cmds = []; n = 0; cur = null; clips = []; lvl = 0; saved.length = 0;
    },
  };
  function fan(P) { if (P.length < 3) return; let x = 0, y = 0; for (const p of P) { x += p[0]; y += p[1]; } const m = [x / P.length, y / P.length]; for (let i = 0; i < P.length; i++) tri(mask, m, P[i], P[(i + 1) % P.length]); }
  for (const k of ['globalAlpha', 'fillStyle', 'strokeStyle', 'lineWidth', 'font', 'textAlign']) Object.defineProperty(c, k, { get: () => S[k], set: (x) => { S[k] = x; } });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; c.onlost?.(); }); canvas.addEventListener('webglcontextrestored', () => { init(); lost = false; c.onback?.(); });
  init(); return c;
}
