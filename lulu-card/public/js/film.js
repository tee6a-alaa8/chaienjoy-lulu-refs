// العائلة ولونا وبندق بحركتهم الحقيقية: مقاطع بلا خلفية تنرسم بلوحة شفافة صغيرة.
// الشفافية جوّه اللون عند لونا وبندق، ويمّه عند العائلة (حتى يبقى الفيديو بقياس تفكّه كل الموبايلات).
// كل حركة فيديو واحد خفيف، والتنقل بينهم مزج ناعم بلا قطع. الجهاز اللي ما يدعمها يبقى على المجسّم العادي
import { LIPS, LIP_STEP } from './lips.js';
import { HEADS } from './heads.js';
import { CLOTH } from './cloth.js';
import { inkOf, tileCanvas } from './fabric.js';
export const FILMS = { luna: ['idle', 'ball', 'dance', 'berry', 'cup'], bunduq: ['idle', 'ball', 'dance', 'laugh'] };
export const FAMILY = ['lulu', 'leo', 'lin', 'mom', 'omar', 'dad', 'zain', 'noor', 'teta', 'jiddo', 'bao', 'mimi'];
for (const k of FAMILY) FILMS[k] = ['idle', 'wave', 'joy', 'talk'];
// زي الرتبة الثانية بحركته الحقيقية: نفس الملفات وباسمها 1، والحچي بفمها وهي واگفة
export const RANK2 = [...FAMILY];
for (const k of RANK2) FILMS[`${k}1`] = k === 'dad' ? ['idle', 'wave'] : ['idle', 'wave', 'joy'];
// الأفلام اللي قماشها معلّم جوّه الفيديو (شفافيتها صفرا مكان القماش)، فتقبل لون ونقشة وهي تتحرك
export const canDress = (k) => Boolean(CLOTH[k]);
export const filmKey = (o) => (o.stage === 1 && RANK2.includes(o.key) ? `${o.key}1` : o.key);
const isPet = (k) => k === 'luna' || k === 'bunduq';
const DIR = (k) => (isPet(k) ? 'clips/pets/' : 'clips/family/'); const SIZE = (k) => (isPet(k) ? [704, 720] : [704, 1008]); const MIX = 220;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let can = null;
// نقل اللقطة للرسم شغل كرت الشاشة ويخلص بلحظة. إذا أخذ أكثر من هذا فالجهاز ينقلها بالمعالج والحركة تتقطع،
// فنقيس أول لقطات وهي مخفية، والجهاز البطيء يبقى على المجسّم الخفيف (ونتذكرها لهاي الزيارة)
const LIMIT = 5; const PROBE = 6;
let slow = (() => { try { return sessionStorage.getItem('lulu_film') === 'slow'; } catch { return false; } })();
const tooSlow = () => { slow = true; try { sessionStorage.setItem('lulu_film', 'slow'); } catch { /* وضع خاص */ } };
export const filmOk = (key) => Boolean(FILMS[key]) && !slow && !calm() && (can ??= 'requestVideoFrameCallback' in HTMLVideoElement.prototype && document.createElement('video').canPlayType('video/mp4; codecs="avc1.640020"') !== '');
// صورة أول لقطة بنفس مكان الفيلم بالضبط، تطلع فوراً لحد ما يجهز
export const poster = (key) => `${DIR(key)}${key}.webp`;
export const filmStill = (key) => `<img class="film" src="${poster(key)}" alt="" width="${SIZE(key)[0]}" height="${SIZE(key)[1]}">`;

const files = new Map();
const grab = (n) => { if (!files.has(n)) files.set(n, fetch(`${DIR(n.split('-')[0])}${n}.mp4`).then((r) => { if (!r.ok) throw new Error('film'); return r.blob(); }).then((b) => URL.createObjectURL(b.type === 'video/mp4' ? b : new Blob([b], { type: 'video/mp4' }))).catch((e) => { files.delete(n); throw e; })); return files.get(n); };
const VS = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
// q مكان الفم بهاي اللقطة (المركز، نص العرض، الزاوية)، وo: الشفة الفوگ، فتحة اللقطة، والفتحة المطلوبة ويا الصوت.
// اللي جوه الشفة ينزل أو يصعد حتى الفم ينفتح وينسد ويا الصوت الحقيقي، مو ويا اللي طلع بالفيديو
// d: فرق مكان الراس بين الحركتين. بلحظة المزج الصورتين تنزاح وحدة لمكان الثانية (الراس كامل والرجلين ثابتة)، فينتقل بنعومة بدون خيال
const FS = `precision highp float;varying vec2 v;uniform sampler2D a,b;uniform float m;uniform vec2 s,z,d;uniform vec4 q;uniform vec3 o;vec2 V;
// اللبس: لون القماش يتبدل ويحافظ على طياته وظله، والنقشة على الصدر والتنورة تمشي ويا الجسم (الأردان سادة، لأن الإيد تتحرك)
uniform vec3 dy,bs,ik;uniform vec2 on,ba,bb;uniform vec4 bx;uniform float pe;uniform sampler2D pt;
vec3 wear(vec3 c,float w,vec2 P,vec2 b){
  float l=dot(c,vec3(.3,.59,.11)),z0=max(.06,dot(bs,vec3(.3,.59,.11))),e=l/z0;e=mix(1.+(e-1.)*.42,e,smoothstep(.10,.34,z0));
  if(on.x>.5)c=mix(c,clamp(dy*min(e,1.35)+vec3(max(0.,e-1.35))*.35,0.,1.),w);
  if(on.y>.5){vec2 r=P-b-bx.xy;float h=bx.z*mix(1.,1.9,smoothstep(3.1,4.3,r.y/bx.z)),f=(1.-smoothstep(h*.84,h*1.02,abs(r.x)))*(1.-smoothstep(pe-7.,pe+3.,P.y-b.y));c=mix(c,clamp(ik*clamp(e,.42,1.32),0.,1.),texture2D(pt,r/bx.w).a*w*.9*f);}
  return c;}
vec4 g(sampler2D t,vec2 p,vec2 b){vec2 u=clamp(p,vec2(.002),vec2(.998))*s;vec3 c=texture2D(t,u).rgb,A=texture2D(t,u+1.-s).rgb;float k=smoothstep(.05,.95,A.r);
  if(on.x+on.y>.5){float w=smoothstep(.2,.74,(A.r-A.b)/max(A.r,.25));c=wear(c,w,p*z,b);}return vec4(c*k,k);}
vec4 f(){
  if(q.z<1.)return g(a,V,ba);
  float C=cos(q.w),N=sin(q.w);vec2 e0=V*z-q.xy,r=vec2(C*e0.x+N*e0.y,C*e0.y-N*e0.x);float u=r.x/q.z,L=q.z*1.5;
  if(abs(u)>=1.)return g(a,V,ba);
  float w=1.-u*u,t=o.x*w,O=o.y*w,K=o.z*w,y=r.y-t;if(y<=0.||y>=L)return g(a,V,ba);
  vec4 n=vec4(0.);float i=0.;
  if(y<K){
    float e=y/max(K,.001);vec3 c=mix(vec3(.27,.045,.055),vec3(.43,.09,.10),e);
    c=mix(c,vec3(.86,.40,.40),1.-smoothstep(.86,1.,length(vec2(u/.62,(e-1.12)/.62))));
    c=mix(c,vec3(.97,.95,.92),(1.-smoothstep(.22,.30,e))*(1.-smoothstep(.62,.74,abs(u)))*smoothstep(3.,8.,K));
    vec2 h=vec2(r.x,t+e*O);vec4 x=g(a,(q.xy+vec2(C*h.x-N*h.y,N*h.x+C*h.y))/z,ba);
    n=mix(vec4(c,1.),x,smoothstep(3.,6.5,O));i=smoothstep(0.,1.6,y)*smoothstep(0.,1.6,K-y);
  }
  float Y=O+max(0.,y-K)*(L-O)/(L-K);vec2 h=vec2(r.x,t+Y);
  return mix(g(a,(q.xy+vec2(C*h.x-N*h.y,N*h.x+C*h.y))/z,ba),n,i);
}
void main(){float k=m>=1.?0.:1.-smoothstep(.42,.93,v.y),n=m*m*(3.-2.*m);V=v+d*(1.-n)*k;gl_FragColor=m>=1.?f():mix(g(b,v-d*n*k,bb),f(),n);}`;

export async function createFilm(canvas, key, look = null) {
  [canvas.width, canvas.height] = SIZE(key); canvas.className = 'film';
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' }); if (!gl) throw new Error('gl');
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('shader'); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const at = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const U = (n) => gl.getUniformLocation(pr, n); const uM = U('m'); const uQ = U('q'); const uO = U('o'); const uD = U('d'); gl.uniform2f(U('z'), ...SIZE(key)); gl.uniform1i(U('a'), 0); gl.uniform1i(U('b'), 1); gl.uniform2f(U('s'), ...(isPet(key) ? [1, .5] : [.5, 1]));
  const tex = [0, 1].map((i) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, w] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, w); return t; });
  let front = 0; let cur = null; let mixAt = -1e9; let seen = true; let dead = false; let run = 0; let raf = 0; const vids = {}; let cost = []; let probing = true;
  let at24 = 0; let meter = null; let jaw = 0; let hush = 0; const lips = LIPS[key]; const heads = HEADS[key];
  // اللبس: لون ونقشة على نفس الفيديو. offA/offB: كم تحرك الجذع بالحركة الظاهرة واللي قبلها، حتى النقشة تبقى على القماش
  const cloth = CLOTH[key]; const uOn = U('on'); const uBa = U('ba'); const uBb = U('bb'); let offA = [0, 0]; let offB = [0, 0]; let worn = {}; let asked = 0;
  if (cloth) { gl.uniform3fv(U('bs'), cloth.b); gl.uniform1i(U('pt'), 2); }
  const nameOf = (v) => Object.keys(vids).find((n) => vids[n] === v);
  const torso = (v, f) => { const l = cloth?.m[nameOf(v)]; if (!l) return [0, 0]; const x = Math.min(f / LIP_STEP, l.length - 1); const i = Math.floor(x); const e = l[i]; const n = l[Math.min(i + 1, l.length - 1)]; return [e[0] + (n[0] - e[0]) * (x - i), e[1] + (n[1] - e[1]) * (x - i)]; };
  async function wear({ dye = null, pat = null } = {}) {
    if (!cloth) return; const mine = ++asked; const im = pat ? await tileCanvas(pat).catch(() => null) : null; if (mine !== asked || dead || gl.isContextLost()) return;
    if (im && worn.pat !== pat) { gl.activeTexture(gl.TEXTURE2); gl.deleteTexture(tex[2]); tex[2] = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex[2]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); for (const [k, w] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, k, w); }
    worn = { dye, pat: im ? pat : null }; gl.uniform2f(uOn, dye ? 1 : 0, im ? 1 : 0); if (dye) gl.uniform3fv(U('dy'), dye); if (im) { gl.uniform3fv(U('ik'), inkOf(dye || cloth.b, pat)); gl.uniform4f(U('bx'), ...cloth.c, cloth.w, pat === 'check' ? 92 : 78); gl.uniform1f(U('pe'), cloth.e || 2e3); /* البنطرون سادة */ }
    if (cur) paint();
  }
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); destroy(); canvas.dispatchEvent(new Event('puppetlost')); });
  const lit = () => (seen || probing) && !document.hidden && !dead;
  // الفم: ويا الصوت إذا دتحچي، مسدود إذا سكتت بنص مقطع الحچي، ومثل ما هو بباقي الحركات
  function mouth() {
    const name = cur && nameOf(cur); const l = lips?.[name]; if (!l) { gl.uniform4f(uQ, 0, 0, 0, 0); return; }
    const x = Math.min(at24 / LIP_STEP, l.length - 1); const i = Math.floor(x); const e = l[i]; const f = l[Math.min(i + 1, l.length - 1)]; const [cx, cy, hw, an, up, op] = e.map((n, j) => n + (f[j] - n) * (x - i));
    const said = meter?.(); if (said == null) meter = null; const own = name === 'talk' ? 0 : op;
    hush += ((said == null ? 0 : 1) - hush) * .34; jaw += ((said ?? 0) - jaw) * .55;
    gl.uniform4f(uQ, cx, cy, hw, an / 1000); gl.uniform3f(uO, up, op, own * (1 - hush) + jaw * hw * .62 * hush);
  }
  const paint = () => { if (cloth) { gl.uniform2f(uBa, ...offA); gl.uniform2f(uBb, ...offB); } const m = Math.min(1, (performance.now() - mixAt) / MIX); gl.uniform1i(U('a'), front); gl.uniform1i(U('b'), 1 - front); gl.uniform1f(uM, m); gl.drawArrays(gl.TRIANGLES, 0, 3); return m; };
  const blend = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { if (!dead && paint() < 1) blend(); }); };
  const put = (v) => {
    const t = performance.now(); gl.activeTexture(gl.TEXTURE0 + front); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, v);
    if (!cost || cost.push(performance.now() - t) <= PROBE) return;
    const mid = cost.slice(1).sort((a, b) => a - b)[PROBE >> 1]; cost = null; if (mid <= LIMIT) return;
    tooSlow(); if (!probing) { destroy(); canvas.dispatchEvent(new Event('puppetlost')); } // أول لقطة ما تنحسب، بيها تجهيز
  };
  async function video(name) {
    if (vids[name]) return vids[name]; const src = await grab(`${key}-${name}`); if (vids[name]) return vids[name];
    const v = document.createElement('video'); v.muted = true; v.defaultMuted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto'; v.disableRemotePlayback = true; v.loop = name === 'idle'; v.src = src; vids[name] = v; return v;
  }
  let from0 = null; const lean = (v) => { const now = from0 && headAt(v, at24); gl.uniform2f(uD, now ? now[0] - from0[0] : 0, now ? now[1] - from0[1] : 0); };
  // مكان الراس بهاي اللحظة من الحركة (نسبة من اللوحة)
  const headAt = (v, f) => { const l = heads?.[nameOf(v)]; if (!l) return [0, 0]; const [x, y] = l[Math.min(Math.round(f / LIP_STEP), l.length - 1)]; return [x / SIZE(key)[0], y / SIZE(key)[1]]; };
  // يخلي هذا الفيديو هو الظاهر: أول لقطة منه توصل وبعدها يبدي المزج، حتى ما تطلع لحظة فارغة
  async function show(name, from = 0, soft = true) {
    const id = ++run; const v = await video(name); if (dead || id !== run) return null;
    if (Math.abs(v.currentTime - from) > .02) v.currentTime = from; await v.play(); if (dead || id !== run) { if (cur !== v) v.pause(); return null; }
    await new Promise((ok) => {
      const old = cur; const tick = (_, f) => { if (dead || cur !== v) return; at24 = (f?.mediaTime ?? v.currentTime) * 24; if (performance.now() - mixAt < MIX) lean(v); offA = torso(v, at24); put(v); mouth(); paint(); v.requestVideoFrameCallback(tick); };
      const first = (_, f) => { if (dead || id !== run) { ok(); return; } if (old && old !== v) old.pause(); const was = old ? headAt(old, at24) : null; front = 1 - front; cur = v; at24 = (f?.mediaTime ?? v.currentTime) * 24; from0 = was; lean(v); offB = offA; offA = torso(v, at24); put(v); mouth(); mixAt = soft && old ? performance.now() : -1e9; paint(); if (soft && old) blend(); v.requestVideoFrameCallback(tick); ok(); };
      v.requestVideoFrameCallback(first);
    });
    if (!lit()) v.pause(); return id === run ? { v, id } : null;
  }
  // حركة وحدة من ثانية لثانية، وبعدها يرجع لوضعه الهادي لوحده
  async function act(name, { from = 0, to = Infinity, times = 1, start = null } = {}) {
    const s = await show(name, from); if (!s) return false; start?.();
    await new Promise((ok) => { let left = times; const t = setInterval(() => { if (dead || s.id !== run) { clearInterval(t); ok(); } else if (s.v.ended || s.v.currentTime >= Math.min(to, (s.v.duration || 99) - .045)) { if (--left > 0) { s.v.currentTime = from; s.v.play().catch(() => {}); } else { clearInterval(t); ok(); } } }, 30); });
    if (dead || s.id !== run) return false; await show('idle').catch(() => {}); return true;
  }
  const io = new IntersectionObserver((l) => { seen = l.at(-1).isIntersecting; wake(); }, { rootMargin: '60px' }); io.observe(canvas);
  const wake = () => { if (!cur) return; if (lit()) { if (cur.paused && !cur.ended) cur.play().catch(() => {}); } else cur.pause(); }; document.addEventListener('visibilitychange', wake);
  function destroy() { if (dead) return; dead = true; run++; io.disconnect(); document.removeEventListener('visibilitychange', wake); cancelAnimationFrame(raf); for (const v of Object.values(vids)) { v.pause(); v.removeAttribute('src'); v.load(); } if (!gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext(); }
  try {
    if (look) await wear(look);
    if (!(await show('idle', 0, false))) throw new Error('film');
    for (const end = performance.now() + 900; cost && !dead && performance.now() < end;) await new Promise((ok) => setTimeout(ok, 30));
    if (slow) throw new Error('slow'); probing = false; wake();
  } catch (e) { destroy(); throw e; }
  return { film: true, key, act, destroy, wear, say(fn) { meter = fn; }, get busy() { return cur !== vids.idle; }, get now() { return cur && cur !== vids.idle ? cur.currentTime : null; }, warm: async (l) => { for (const n of l) { if (dead) return; await video(n).catch(() => {}); } } };
}
