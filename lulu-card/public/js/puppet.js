// الشخصية الحية: مجسّم بارز بالـ WebGL من رسمة الشخصية نفسها.
// الراس يلتفت، والعين ترمش وتتابع، والفم يحچي، والايد تلوّح، ولون الملابس يتغير.
import { pace, quality, hushed } from './pace.js';
import { bitmap, breathe } from './bitmap.js';
import { tileCanvas, inkOf } from './fabric.js';
const DIR = 'img/live/';
let rigs;
export const loadRigs = () => (rigs ||= fetch(`${DIR}rig.json`).then((r) => { if (!r.ok) throw new Error('rig'); return r.json(); }).catch((e) => { rigs = null; throw e; }));

const VS = `
attribute vec2 p; attribute vec4 d; varying vec2 uv;
uniform vec2 S, sq, fit; uniform vec3 neck, head, body; uniform vec2 elbow, tailP; uniform float armA, tailA, breath, hop, mid;
mat2 rot(float a){ float s=sin(a),c=cos(a); return mat2(c,s,-s,c); }
void main(){
  uv = p / S;
  vec3 q = vec3(p.x - S.x*.5, S.y - p.y, d.x);
  q.xy = elbow + rot(armA*d.z) * (q.xy - elbow);
  q.xy = tailP + rot(tailA*d.w) * (q.xy - tailP);
  float c = neck.y - S.y*.15, g = exp(-pow((q.y-c)/(S.y*.15), 2.)) * (1.-d.y);
  q.z += breath*.016*S.y*g; q.x += (q.x-neck.x)*breath*.014*g;
  q.y += breath*.0045*S.y*smoothstep(S.y*.15, neck.y, q.y);
  vec3 r = q - neck; vec3 a = head*d.y;
  r.yz = rot(-a.y)*r.yz; r.xz = rot(-a.x)*r.xz; r.xy = rot(a.z)*r.xy;
  q = neck + r;
  float up = smoothstep(0., S.y*.55, q.y);
  q.x -= neck.x; q.xz = rot(-body.x*up)*q.xz; q.x += neck.x;
  q.xy = rot(body.y*up)*q.xy; q.yz = rot(-body.z*up)*q.yz;
  q.xy *= sq; q.y += hop*S.y;
  float k = (S.y*3.2)/(S.y*3.2 - q.z);
  vec2 o = vec2(q.x, q.y - S.y*.5)*k;
  gl_Position = vec4(o.x*fit.x, (o.y + mid*S.y)*fit.y, 0., 1.);
}`;

const FS = `
precision highp float; varying vec2 uv; uniform sampler2D img, map, dmap; uniform vec2 S, gaze;
uniform vec4 eA[2], eB[2]; uniform vec3 lidT[2], lidB[2]; uniform vec4 mouth; uniform float mAng, talk, blink, happy, dyeOn, turn, gray, jaw, fur;
uniform vec3 dye, base, ink; uniform float op, patOn, patS; uniform sampler2D patT;
mat2 rot(float a){ float s=sin(a),c=cos(a); return mat2(c,s,-s,c); }
vec4 mp(vec2 u){ return texture2D(map, vec2(clamp(u.x,.004,.992)*.5, u.y)); }
void main(){
  vec2 px = uv*S, s = px; vec3 inC = vec3(0.); float inA = 0.;
  vec2 r = rot(-mAng)*(px-mouth.xy); float u = r.x/mouth.z;
  if (jaw > .5 && talk > .01) {
    float t = r.y/jaw, k = mix(-.62,.34,talk)*smoothstep(0.,.12,talk)*(1.-smoothstep(.75,1.5,abs(u)));
    r.y -= k*jaw*(t < 0. ? 0. : t < 1. ? t : max(0.,(2.6-t)/1.6)); s = mouth.xy + rot(mAng)*r;
  } else if (talk > .01 && abs(u) < 1.) {
    float w = 1.-u*u, v0 = mouth.w*w, k = talk*mouth.z*.62*w, L = mouth.z*1.45;
    if (r.y > v0 && r.y < v0+L) {
      float t = (r.y-v0)/max(k,.001);
      if (r.y < v0+k) {
        inC = mix(vec3(.27,.045,.055), vec3(.43,.09,.10), t);
        float tn = length(vec2(u/.62,(t-1.12)/.62)); inC = mix(inC, vec3(.86,.40,.40), (1.-smoothstep(.86,1.,tn)));
        inC = mix(inC, vec3(.97,.95,.92), (1.-smoothstep(.22,.30,t))*(1.-smoothstep(.62,.74,abs(u)))*smoothstep(3.,8.,k));
        inA = smoothstep(0.,1.6,r.y-v0)*smoothstep(0.,1.6,v0+k-r.y);
      }
      r.y = v0 + max(0., r.y-v0-k)*L/(L-k); s = mouth.xy + rot(mAng)*r;
    }
  }
  vec3 lc = vec3(0.); float la = 0.;
  for (int i=0;i<2;i++) {
    vec2 e = rot(-eA[i].w)*(px-eA[i].xy); float hv = e.y<0.?eB[i].x:eB[i].y; float x = e.x/eA[i].z, y = e.y/hv, rr = x*x+y*y;
    if (rr < 1.) s -= gaze*eA[i].z*.30*(1.-rr)*(1.-rr*.5);
    float m = (1.-smoothstep(1.02,1.30,sqrt(rr)))*smoothstep(0.,.08,blink);
    if (m > 0.) { vec3 lid = mix(lidT[i], lidB[i], smoothstep(-1.1,1.1,y));
      if (fur > .5) { vec3 fa = texture2D(img, (eA[i].xy + rot(eA[i].w)*vec2(e.x, -eB[i].x*(1.60+(y+1.)*.40)))/S).rgb, fb = texture2D(img, (eA[i].xy + rot(eA[i].w)*vec2(e.x, eB[i].y*(1.34+(1.-y)*.40)))/S).rgb; lid = mix(fa, fb, smoothstep(-.55,.85,y)); }
      float w = max(0.,1.-x*x), top = -sqrt(w)*1.12, cl = mix(.52*w-.02, .30-.62*w, happy);
      float a = mix(top, cl, blink), b = mix(-top, cl, blink), ln = abs(y-a)*hv/eA[i].z;
      float cov = max(1.-smoothstep(-.05,.05,y-a), smoothstep(-.05,.05,y-b));
      vec3 c = lid*(1.02-.07*(1.-smoothstep(.0,.55,abs(y-a)))*step(y,a)*blink);
      float line = (1.-smoothstep(.055,.10,ln))*smoothstep(.25,.6,blink)*(1.-smoothstep(.93,1.06,abs(x)));
      lc = mix(c, lid*.18, line); la = max(cov, line)*m;
    }
  }
  vec4 t = texture2D(img, s/S); vec3 c = t.rgb; vec4 g = mp(s/S);
  if (dyeOn > .5 || patOn > .5) {
    float l = dot(c,vec3(.3,.59,.11)), l0 = max(.06,dot(base,vec3(.3,.59,.11))), w = texture2D(dmap, s/S).r;
    float q = l/l0; q = mix(1.+(q-1.)*.42, q, smoothstep(.10,.34,l0));
    if (dyeOn > .5) { vec3 n = dye*min(q,1.35) + vec3(max(0.,q-1.35))*.35; c = mix(c, clamp(n,0.,1.), w); }
    if (patOn > .5) { // النقشة تلف ويا استدارة الجسم وطيات القماش
      vec2 b = vec2(mp(uv+vec2(.016,0.)).r-mp(uv-vec2(.016,0.)).r, mp(uv+vec2(0.,.010)).r-mp(uv-vec2(0.,.010)).r);
      c = mix(c, clamp(ink*clamp(q,.42,1.32),0.,1.), texture2D(patT, s/patS + b*1.5).a*w*.9);
    }
  }
  c = mix(c, lc, la); c = mix(c, inC, inA);
  vec2 st = vec2(3.)/S; vec3 n = normalize(vec3((mp(uv-vec2(st.x,0.)).r-mp(uv+vec2(st.x,0.)).r)*7., (mp(uv+vec2(0.,st.y)).r-mp(uv-vec2(0.,st.y)).r)*7., 1.));
  c *= 1. + (.55-.27*fur)*(dot(n,normalize(vec3(-.45+turn*1.6,.5,.8))) - dot(n,normalize(vec3(-.45,.5,.8))));
  c += vec3(1.,.80,.55)*pow(1.-n.z,2.5)*.16;
  c = mix(c, vec3(dot(c,vec3(.3,.59,.11)))*.9, gray);
  gl_FragColor = vec4(clamp(c,0.,1.)*t.a, t.a)*op;
}`;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (t) => t * t * (3 - 2 * t);
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// الإكسسوارات: كل وحدة صورة ثلاثية الأبعاد تنلبس على مكانها (العين، الرقبة، الصدر) وتتحرك ويا الجسم
const WORN = {
  glasses: (r) => { const [a, b] = r.eyes; const d = Math.hypot(b[0] - a[0], b[1] - a[1]); return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 + d * .03, w: d * 2.02, a: Math.atan2(b[1] - a[1], b[0] - a[0]) }; },
  scarf: (r, k) => ({ x: r.neck[0], y: r.neck[1] + r.fh * (k === 'bao' || k === 'mimi' ? .2 : .36), w: r.fw * 1.55, a: 0 }),
  medal: (r) => ({ x: r.neck[0], y: r.neck[1] + r.fh * .52, w: r.fw * .56, a: 0 }),
  bow: (r) => ({ x: r.neck[0], y: r.neck[1] + r.fh * .14, w: r.fw * .56, a: 0 }),
  crown: (r) => { const s = r.arm && r.arm[0][0] > r.neck[0] ? -1 : 1; return { x: r.neck[0] + s * r.fw * .24, y: r.neck[1] + r.fh * .42, w: r.fw * .26, a: s * .06 }; },
};
export const WEARABLE = Object.keys(WORN);
// صورة الشخصية بنفس مكان وحجم الحية بالضبط: تطلع فوراً لحد ما تتجهز الحركة، والتبديل ما يبين
export const stillPic = (key, stage) => `<img src="${DIR}${key}-${stage}.webp" alt="" style="position:absolute;inset:auto 6.9% 3%;width:86.2%;height:85.5%;object-fit:contain;object-position:50% 100%">`;

export async function createPuppet(canvas, { key, stage = 0, dye = null, prop = null, pat = null, still = false, host = null } = {}) {
  // host: الشخصية تنرسم جوّه مشهد ثاني بنفس كرت الشاشة (المطبخ)، بدون لوحة إلها، والمشهد هو اللي يحركها
  const gl = host || canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true, preserveDrawingBuffer: still }); const va = host ? gl.createVertexArray() : null;
  if (!gl) throw new Error('no webgl');
  const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
  // كرت الشاشة يجهّز برنامج الرسم على راحته، وإحنا ما نوگف الصفحة ننتظره
  const par = gl.getExtension('KHR_parallel_shader_compile'); for (let i = 0; par && i < 250 && !gl.isContextLost() && !gl.getProgramParameter(pr, par.COMPLETION_STATUS_KHR); i++) await new Promise((ok) => setTimeout(ok, 12));
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr) || 'link');
  const U = new Proxy({}, { get: (o, k) => (o[k] ??= gl.getUniformLocation(pr, k)) }); if (!host) gl.useProgram(pr);
  const tex = [null, null, null, null]; const vb = gl.createBuffer(); const ib = gl.createBuffer();
  let cw = 0, ch = 0, drawn = 0, rig, count = 0, ready = false, dead = false, raf = 0, seen = true, last = 0, color = dye, hue = dye, shades = false, have = null, print = null, tile = null;
  const up = (i, im) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); if (tex[i]) gl.bindTexture(gl.TEXTURE_2D, tex[i]); return t; };
  let ask = 0;
  function stamp(key, im) { // طبعة القماش: بلاطة تتكرر
    tile = key; print = im ? key : null; if (!im) return; const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); if (tex[3]) gl.deleteTexture(tex[3]); tex[3] = t;
  }
  async function set(next) {
    const mine = ++ask; key = next.key ?? key; stage = next.stage ?? stage; if ('dye' in next) color = next.dye; if ('prop' in next) prop = next.prop; if ('pat' in next) pat = next.pat; const wear = WORN[prop] ? prop : null;
    const id = `${key}-${stage}`; if (have && have.id === id && have.wear === wear && (have.dyed || !(color || pat))) { if (pat !== tile) { const t = pat && await tileCanvas(pat).catch(() => null); if (mine !== ask || dead || gl.isContextLost()) return; stamp(pat, t); } hue = color; return; } // نفس الملابس بلون ثاني: يتبدل فوراً
    const [all, a, b, pi, dm] = await Promise.all([loadRigs(), bitmap(`${DIR}${id}.webp`, gl), bitmap(`${DIR}${id}.m.webp`, gl), wear ? bitmap(`${DIR}wear/${wear}.webp`, gl).catch(() => null) : null, color || pat ? bitmap(`${DIR}${id}.d.webp`, gl) : null]); const pt = pat ? await tileCanvas(pat).catch(() => null) : null;
    const stop = () => mine !== ask || dead || gl.isContextLost(); await breathe(); if (stop()) return; if (!all[id]) throw new Error(`rig ${id}`);
    const nr = all[id]; const [W, H] = nr.s; // الجديد يتجهز كامل، وبعدها يتبدل بلحظة وحدة
    const cv = document.createElement('canvas'); cv.width = b.width; cv.height = b.height; const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(b, 0, 0); let skin = a, dark = false;
    let dc = null; if (dm) { dc = document.createElement('canvas'); dc.width = dm.width; dc.height = dm.height; dc.getContext('2d').drawImage(dm, 0, 0); }
    if (pi) { // نرسم القطعة فوك الملابس، ونشيلها من خريطة الصبغ حتى يبقى لونها
      const w = { ...WORN[wear](nr, key), ...(nr.wear?.[wear] || {}) }; const put = (c, sx, sy) => { c.save(); c.scale(sx, sy); c.translate(w.x, w.y); c.rotate(w.a); const h = w.w * pi.height / pi.width; c.drawImage(pi, -w.w / 2, -h / 2, w.w, h); c.restore(); };
      skin = document.createElement('canvas'); skin.width = W; skin.height = H; const c = skin.getContext('2d'); c.drawImage(a, 0, 0, W, H); put(c, 1, 1); dark = wear === 'glasses';
if (dc) { const k = document.createElement('canvas'); k.width = dc.width; k.height = dc.height; const kc = k.getContext('2d'); put(kc, dc.width / W, dc.height / H); kc.globalCompositeOperation = 'source-in'; kc.fillRect(0, 0, k.width, k.height); dc.getContext('2d').drawImage(k, 0, 0); }
    }
    await breathe(); if (stop()) return;
    const D = cx.getImageData(0, 0, b.width, b.height).data; const hw = b.width / 2;
    const at = (x, y, right) => (clamp(Math.round(y / H * (b.height - 1)), 0, b.height - 1) * b.width + clamp(Math.round(x / W * (hw - 1)), 0, hw - 1) + (right ? hw : 0)) * 4;
    const nx = 60, ny = Math.round(nx * H / W), v = new Float32Array((nx + 1) * (ny + 1) * 6), ix = new Uint16Array(nx * ny * 6); let j = 0;
    for (let y = 0; y <= ny; y++) for (let x = 0; x <= nx; x++) { const X = x / nx * W, Y = y / ny * H, l = at(X, Y), h = at(X, Y, true); v[j++] = X; v[j++] = Y; v[j++] = D[l] / 255 * nr.z; v[j++] = D[h] / 255; v[j++] = D[l + 2] / 255; v[j++] = D[l + 1] / 255; }
    j = 0; for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const i = y * (nx + 1) + x; ix.set([i, i + 1, i + nx + 1, i + 1, i + nx + 2, i + nx + 1], j); j += 6; }
    const nt = []; for (const [i, s] of [[0, skin], [1, cv], [2, dc]]) { if (!s) continue; await breathe(); if (stop()) { nt.forEach((t) => t && gl.deleteTexture(t)); return; } nt[i] = up(i, s); } a.close?.(); b.close?.(); dm?.close?.(); pi?.close?.();
    await breathe(); if (stop()) { nt.forEach((t) => t && gl.deleteTexture(t)); return; }
    stamp(pat, pt); rig = nr; shades = dark; hue = color; have = { id, wear, dyed: Boolean(dc) }; nt.forEach((t, i) => { if (!t) return; if (tex[i]) gl.deleteTexture(tex[i]); tex[i] = t; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
    gl.useProgram(pr); gl.uniform1f(U.op, 1); if (host) gl.bindVertexArray(va);
    count = ix.length; gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW);
    for (const [n, c, o] of [['p', 2, 0], ['d', 4, 8]]) { const l = gl.getAttribLocation(pr, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, c, gl.FLOAT, false, 24, o); }
    gl.uniform1i(U.img, 0); gl.uniform1i(U.map, 1); gl.uniform1i(U.dmap, 2); gl.uniform2f(U.S, W, H); gl.uniform3f(U.neck, rig.neck[0] - W / 2, H - rig.neck[1], rig.z * .32);
    const e = rig.arm ? rig.arm[0] : [0, 0]; gl.uniform2f(U.elbow, e[0] - W / 2, H - e[1]);
    const tl = rig.tail || [0, 0]; gl.uniform2f(U.tailP, tl[0] - W / 2, H - tl[1]); gl.uniform1f(U.jaw, rig.jaw || 0); gl.uniform1f(U.fur, rig.pet ? 1 : 0);
    gl.uniform4fv(U['eA[0]'], rig.eyes.flatMap((q) => [q[0], q[1], q[2], q[5]])); gl.uniform4fv(U['eB[0]'], rig.eyes.flatMap((q) => [q[3], q[4], 0, 0])); gl.uniform3fv(U['lidT[0]'], rig.eyes.flatMap((q) => q.slice(6, 9).map((c) => c / 255))); gl.uniform3fv(U['lidB[0]'], rig.eyes.flatMap((q) => q.slice(9, 12).map((c) => c / 255)));
    gl.uniform4f(U.mouth, ...rig.mouth.slice(0, 4)); gl.uniform1f(U.mAng, rig.mouth[4]); gl.uniform3fv(U.base, rig.cm); if (host) gl.bindVertexArray(null); ready = true;
  }
  // الوضعية الحالية
  const P = { yaw: 0, pitch: 0, roll: 0, turn: 0, sway: 0, lean: 0, arm: 0, breath: 0, hop: 0, sx: 1, sy: 1, talk: 0, blink: 0, happy: 0, gx: 0, gy: 0, gray: 0, tail: 0 };
  function draw(o = P) {
    if (!ready || dead || host) return; const dpr = Math.min(still ? 2 : quality().dpr, devicePixelRatio || 1); if (!cw) { cw = canvas.clientWidth; ch = canvas.clientHeight; } const w = Math.max(1, Math.round(cw * dpr)), h = Math.max(1, Math.round(ch * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); pose(o, w, h);
  }
  // جوّه مشهد ثاني: r = [x, y, العرض, الارتفاع] ببكسلات اللوحة
  function paint(r, al) {
    if (!ready || dead) return; gl.viewport(Math.round(r[0]), Math.round(r[1]), Math.round(r[2]), Math.round(r[3])); gl.useProgram(pr); gl.bindVertexArray(va); for (let i = 0; i < 4; i++) if (tex[i]) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[i]); }
    gl.uniform1f(U.op, al); pose(now0 || P, r[2], r[3]); gl.bindVertexArray(null);
  }
  let now0 = null;
  function pose(o, w, h) {
    const [W, H] = rig.s; const k = Math.min(w / (W * 1.16), h / (H * 1.17)); const side = rig.arm && rig.arm[0][0] > W / 2 ? 1 : -1;
    gl.uniform2f(U.fit, 2 * k / w, 2 * k / h); gl.uniform1f(U.mid, -(h / k / H - 1) / 2 + .035); gl.uniform3f(U.head, o.yaw, o.pitch, o.roll); gl.uniform3f(U.body, o.turn, o.sway, o.lean); gl.uniform1f(U.armA, o.arm * side); gl.uniform1f(U.tailA, o.tail * (rig.tail && rig.tail[0] > W / 2 ? 1 : -1)); gl.uniform1f(U.breath, o.breath); gl.uniform1f(U.hop, o.hop); gl.uniform2f(U.sq, o.sx, o.sy);
    gl.uniform1f(U.talk, o.talk); gl.uniform1f(U.blink, shades ? 0 : o.blink); gl.uniform1f(U.happy, o.happy); gl.uniform2f(U.gaze, shades ? 0 : o.gx, shades ? 0 : o.gy); gl.uniform1f(U.turn, o.yaw + o.turn); gl.uniform1f(U.gray, o.gray); gl.uniform1f(U.dyeOn, hue ? 1 : 0); if (hue) gl.uniform3fv(U.dye, hue);
    gl.uniform1f(U.patOn, print ? 1 : 0); if (print) { gl.uniform1i(U.patT, 3); gl.uniform1f(U.patS, H * (print === 'check' ? .1 : .085)); gl.uniform3fv(U.ink, inkOf(hue || rig.cm, print)); }
    gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
  }
  // الحركة
  const T = { x: 0, y: 0, until: 0 }; const V = { yaw: 0, pitch: 0, roll: 0, turn: 0 }; let act = null, talkEnd = 0, meter = null, nextBlink = 1.4, blinkAt = -9, wander = 0, wx = 0, wy = 0, mood = 'calm', wag = 0, beat = 0;
  const ACTS = {
    wave: [1.9, (t, o) => { const e = Math.sin(Math.min(1, t * 5) * Math.PI / 2) * (1 - ease(clamp((t - .8) / .2, 0, 1))); o.arm += Math.sin(t * Math.PI * 7) * .30 * e; o.roll += .10 * e; o.happy = 1; o.blink = Math.max(o.blink, t > .3 && t < .62 ? 1 : 0); }],
    hop: [.85, (t, o) => { const a = clamp((t - .18) / .5, 0, 1), j = Math.sin(a * Math.PI); o.hop += j * .075; const q = t < .18 ? Math.sin(t / .18 * Math.PI) : t > .68 ? Math.sin((t - .68) / .32 * Math.PI) : 0; o.sy *= 1 - q * .055 + j * .025; o.sx *= 1 + q * .04 - j * .015; o.arm += j * .35; o.happy = 1; o.blink = Math.max(o.blink, j > .35 ? 1 : 0); }],
    laugh: [1.7, (t, o) => { const e = Math.sin(t * Math.PI); o.blink = Math.max(o.blink, e > .25 ? 1 : 0); o.happy = 1; o.pitch -= .13 * e; o.hop += Math.abs(Math.sin(t * Math.PI * 7)) * .010 * e; o.talk = Math.max(o.talk, .34 * e); }],
    nod: [1.1, (t, o) => { o.pitch += Math.sin(t * Math.PI * 4) * .13 * (1 - t); }],
    no: [1.1, (t, o) => { o.yaw += Math.sin(t * Math.PI * 5) * .24 * (1 - t); o.roll -= .05 * Math.sin(t * Math.PI); }],
    dance: [3.2, (t, o) => { const e = Math.min(1, t * 6, (1 - t) * 6), b = t * Math.PI * 12; o.sway += Math.sin(b / 2) * .05 * e; o.roll -= Math.sin(b / 2) * .11 * e; o.turn += Math.sin(b / 2) * .16 * e; o.hop += Math.abs(Math.sin(b / 2)) * .018 * e; o.arm += Math.sin(b) * .22 * e; o.happy = 1; o.blink = Math.max(o.blink, t > .4 && t < .6 ? 1 : 0); }],
    spin: [1.1, (t, o) => { const c = Math.cos(ease(t) * Math.PI * 2); o.sx *= Math.max(.06, Math.abs(c)) * (c < 0 ? -1 : 1); o.hop += Math.sin(t * Math.PI) * .04; }],
    sad: [2.4, (t, o) => { const e = Math.sin(t * Math.PI); o.pitch += .17 * e; o.roll += .06 * e; o.lean += .03 * e; o.gy += .5 * e; o.sy *= 1 - .012 * e; o.blink = Math.max(o.blink, .35 * e); }],
    wow: [1.3, (t, o) => { const e = Math.sin(Math.min(1, t * 2.4) * Math.PI / 2) * (1 - ease(clamp((t - .7) / .3, 0, 1))); o.pitch -= .09 * e; o.talk = Math.max(o.talk, .8 * e); o.hop += .012 * Math.sin(Math.min(1, t * 4) * Math.PI); }],
    tickle: [1.7, (t, o) => { const e = Math.sin(t * Math.PI), w = Math.sin(t * Math.PI * 15); o.roll += w * .085 * e; o.sway += w * .022 * e; o.hop += Math.abs(Math.sin(t * Math.PI * 9)) * .02 * e; o.arm += Math.sin(t * Math.PI * 11) * .26 * e; o.happy = 1; o.blink = Math.max(o.blink, e > .3 ? 1 : 0); o.talk = Math.max(o.talk, .36 * e); }],
    munch: [2.1, (t, o) => { const e = Math.min(1, t * 6, (1 - t) * 6); o.talk = Math.max(o.talk, .5 * Math.abs(Math.sin(t * Math.PI * 9)) * e); o.pitch += Math.sin(t * Math.PI * 9) * .03 * e; o.roll += Math.sin(t * Math.PI * 3) * .06 * e; o.happy = 1; o.blink = Math.max(o.blink, t > .25 && t < .8 ? 1 : 0); }],
    pounce: [.72, (t, o) => { const j = Math.sin(clamp((t - .12) / .6, 0, 1) * Math.PI), q = t < .12 ? Math.sin(t / .12 * Math.PI) : t > .72 ? Math.sin((t - .72) / .28 * Math.PI) : 0; o.hop += j * .13; o.sy *= 1 - q * .09 + j * .045; o.sx *= 1 + q * .07 - j * .03; o.arm += j * .6; o.roll += j * .07; o.talk = Math.max(o.talk, j * .55); }],
    sleepy: [3, (t, o) => { const e = Math.sin(t * Math.PI); o.pitch += .15 * e; o.blink = Math.max(o.blink, e); o.breath += e * .6; }],
  };
  function step(now) {
    raf = 0; if (dead) return; pace(now); const idle = !act && !meter && now / 1000 > talkEnd;
    if (!(idle && hushed(now)) && now - drawn >= quality().gap * (idle ? 1 : .6) - 4) { drawn = now; draw(move(now)); }
    if (seen && !document.hidden) raf = requestAnimationFrame(step);
  }
  function move(now) {
    const t = now / 1000; const dt = clamp(t - last, .001, .05); last = t;
    if (t > wander) { wander = t + 2 + Math.random() * 3; wx = (Math.random() - .5) * .7; wy = (Math.random() - .5) * .35; }
    const on = t < T.until; const lx = on ? T.x : wx, ly = on ? T.y : wy;
    const goal = { yaw: lx * .30, pitch: ly * .19, roll: Math.sin(t * .55) * .025 - lx * .05, turn: lx * .09 };
    for (const k in goal) { V[k] += ((goal[k] - P0[k]) * 46 - V[k] * 11) * dt; P0[k] += V[k] * dt; }
    const o = { ...P, ...P0, sway: Math.sin(t * .8) * .008, lean: 0, breath: Math.sin(t * 1.9) * .5 + .5, arm: Math.sin(t * 1.1) * .03, hop: 0, sx: 1, sy: 1, gx: clamp(lx * 1.1 - P0.yaw * 1.4, -1, 1), gy: clamp(ly - P0.pitch * 1.6, -1, 1), talk: 0, blink: 0, happy: 0 };
    if (rig.pet) {
      for (const k of ['yaw', 'pitch', 'turn']) o[k] *= .72;
      o.gx *= .7; o.tail = Math.sin(t * (wag > t ? 7.5 : 1.7)) * (wag > t ? .2 : .11) + Math.sin(t * .63) * .06;
      if (rig.asleep) { const b = Math.sin(t * 1.35); Object.assign(o, { yaw: 0, turn: 0, roll: b * .006, pitch: 0, sway: 0, arm: 0, breath: b * .5 + .5, sy: 1 + b * .014, sx: 1 - b * .004, tail: Math.max(0, Math.sin(t * .8) - .55) * .22 }); }
    }
    if (t > nextBlink) { blinkAt = t; nextBlink = t + 2.2 + Math.random() * 3.4; if (Math.random() < .18) nextBlink = t + .28; }
    const b = (t - blinkAt) / .19; if (b < 1) o.blink = Math.sin(b * Math.PI);
    if (mood === 'sleepy') { o.blink = Math.max(o.blink, .55); o.pitch += .05; }
    let said = null; if (meter) { said = meter(); if (said == null) meter = null; } if (said == null && t < talkEnd) { const e = Math.min(1, (talkEnd - t) * 5); o.talk = clamp((.38 + .34 * Math.sin(t * 17.3) + .24 * Math.sin(t * 11.1 + 1)) * e, 0, .85); o.pitch += Math.sin(t * 6.1) * .022 * e; o.roll += Math.sin(t * 3.3) * .02 * e; }
    if (act) { const q = (t - act.at) / act.len; if (q >= 1) act = null; else act.fn(q, o, said != null); }
    // وهي تحچي: الفم من الصوت، والراس والايد يأكدون ويا نبرتها
    if (said != null) { beat += (said - beat) * Math.min(1, dt * 9); o.talk = said; o.pitch += .02 - beat * .075; o.roll += Math.sin(t * 2.7) * .03; o.arm += beat * .16; o.hop += beat * .006; } else beat *= .9;
    return o;
  }
  const P0 = { yaw: 0, pitch: 0, roll: 0, turn: 0 };
  const go = () => { if (!raf && !still && !dead && !host && !calm()) { last = performance.now() / 1000; raf = requestAnimationFrame(step); } };
  // باقي منها أقل من ثلثها فوك أو جوّه الشاشة = توگف (بس إذا داخلة من الجنب بالدخولية تكمل)
  const io = new IntersectionObserver((l) => { const e = l.at(-1); seen = e.isIntersecting && (e.intersectionRatio > .3 || e.intersectionRect.width < e.boundingClientRect.width - 1); if (seen) go(); }, { threshold: [0, .3, .35] }); const vis = () => { if (!document.hidden) go(); };
  const lost = (e) => { e.preventDefault(); dead = true; cancelAnimationFrame(raf); canvas.dispatchEvent(new CustomEvent('puppetlost')); };
  const rs = new ResizeObserver(() => { cw = canvas.clientWidth; ch = canvas.clientHeight; if (!raf) draw(); });
  await set({}); if (!host) { if (!still) { io.observe(canvas); document.addEventListener('visibilitychange', vis); } canvas.addEventListener('webglcontextlost', lost); rs.observe(canvas); draw(); go(); }
  return {
    ratio: .55, paint, frame(now) { if (ready && !dead) now0 = move(now); }, // للمشهد اللي يستضيفها
    acts: Object.keys(ACTS), draw: (o) => draw({ ...P, ...o }), get rig() { return rig; },
    async set(n) { await set(n); if (!raf) draw(); },
    act(n) { const a = ACTS[n]; if (!a || calm() || rig?.asleep) return; wag = performance.now() / 1000 + a[0] + 1.2; act = { at: performance.now() / 1000, len: a[0], fn: a[1] }; go(); },
    talk(ms) { if (!calm()) talkEnd = performance.now() / 1000 + ms / 1000; go(); },
    voice(fn) { meter = fn; go(); }, mood(m) { mood = m; },
    look(x, y, ms = 1600) { T.x = clamp(x, -1, 1); T.y = clamp(y, -1, 1); T.until = performance.now() / 1000 + ms / 1000; },
    destroy() { if (host && !dead && !gl.isContextLost()) { tex.forEach((t) => t && gl.deleteTexture(t)); gl.deleteBuffer(vb); gl.deleteBuffer(ib); gl.deleteVertexArray(va); gl.deleteProgram(pr); } dead = true; cancelAnimationFrame(raf); io.disconnect(); rs.disconnect(); document.removeEventListener('visibilitychange', vis); canvas?.removeEventListener('webglcontextlost', lost); },
  };
}
