// لوحة الرسم: كل اللي يتحرك بالمسرح ينرسم بكرت الشاشة، حتى الحركة تبقى ناعمة على الموبايل.
// الصور تتجهّز بالخلفية وتنرفع وحدة بكل لقطة، فما يوگف السحب أبد.
import CUPS from './cups.js';
const url = (n) => new URL(`../img/${n}.webp`, import.meta.url).href;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/** الكتابة تطلع كل نص لفّة، فكل P ترجّع الشعار گدام */
export const P = Math.PI;
const N = 64, SN = 48, MAX = 512; // MAX قطع بالرسمة الوحدة

const VQ = `#version 300 es
in vec2 p;uniform mat3 M;out vec2 v;void main(){v=p;gl_Position=vec4((M*vec3(p,1.)).xy,0.,1.);}`;
const VB = `#version 300 es
in vec4 a;in vec4 b;uniform vec2 V;out vec2 v;out vec4 c;void main(){v=a.zw;c=b;gl_Position=vec4(a.x/V.x*2.-1.,1.-a.y/V.y*2.,0.,1.);}`;
const FB = `#version 300 es
precision mediump float;in vec2 v;in vec4 c;out vec4 o;uniform sampler2D t;void main(){o=texture(t,v,-.5)*c;}`;
// الكوب أسطوانة: الكتابة والطبقات والندى تلف، والضوء والحدود ثابتين مثل كوب حقيقي گدام الكاميرا
const FC = `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform sampler2D t,w,u;uniform vec2 e[${N}];uniform float s[${SN}];uniform vec4 L;uniform vec4 g;uniform vec4 k;uniform float al;
#define TAU 6.2831853
const float P=${P};vec2 ed(float y){float f=clamp(y,0.,1.)*${N - 1}.;int i=int(f);return mix(e[i],e[min(i+1,${N - 1})],fract(f));}
float pr(float x){float f=clamp(x*.5+.5,0.,1.)*${SN - 1}.;int i=int(f);return mix(s[i],s[min(i+1,${SN - 1})],fract(f));}
vec2 gx,gy;float c,h,y0,cv;
vec3 un(vec4 q){return q.rgb/max(q.a,.02);}
vec3 bk(float f,float y){return textureLod(u,vec2(f/2.2+.5,y),0.).rgb;}
// وجه الكوب من الصورة نفسها، وظهره طبقات المشروب بدون كتابة (img/k)، والندى يكمّل بينهم. face شگد من الوجه باقي
vec3 wrap(float ph,float y,float am,out float face){float f=ph-P*floor(ph/P+.5),s=abs(f),q=.5*smoothstep(1.2,1.5708,s);face=1.-smoothstep(mix(1.3,.7,am),mix(1.45,.96,am),s);
vec3 B=mix(bk(sign(f)*min(s,2.2-s),y),bk(-sign(f)*min(P-s,2.2-P+s),y),q);if(face>0.){vec4 z=textureGrad(t,vec2(c+sin(f)*h*.985,y+cv*cos(f)),gx,gy);B=mix(B,un(z)/pr(sin(f)),face*smoothstep(.3,.8,z.a));}return B;}
void main(){gx=dFdx(v)*.75;gy=dFdy(v)*.75;vec4 z=texture(t,v,-.5);if(z.a<.004){o=vec4(0.);return;}
float a=g.x,K=g.y,rim=g.z,q=g.w,wet=k.x,glint=k.y,dim=k.z,time=k.w;vec3 col=un(z);vec2 E=ed(v.y);c=(E.x+E.y)*.5;h=max((E.y-E.x)*.5,.001);float x=(v.x-c)/h,ct=sqrt(max(0.,1.-x*x));cv=K*h*q;y0=v.y-cv*ct;E=ed(y0);c=(E.x+E.y)*.5;h=max((E.y-E.x)*.5,.001);x=(v.x-c)/h;
float body=smoothstep(0.,.012,y0-(rim-cv)),in1=1.-smoothstep(.86,.98,abs(x));
if(body>0.&&abs(x)<1.){float th=asin(clamp(x,-1.,1.)),am=min(1.,abs(sin(a))*3.),sh=pr(x),F;vec3 B=wrap(th+a,y0,am,F)*sh;float W=wet>1.?(wet-1.)*(1.-F):wet;
if(W>.01){vec2 d=vec2((th+a)*h*q,y0)*g.w/q*3.1;vec4 n=texture(w,d),n2=texture(w,d*.47+.31);if(n2.b>n.b)n=n2;float sd=texture(w,d-vec2(.002,.007)).b*(1.-n.b);vec2 m=n.rg*2.-1.;float M=n.b*W,F2;
vec3 R=wrap(th+a-m.x*.42,clamp(y0-m.y*.05,rim-cv+.005,.99),am,F2)*sh;float lit=smoothstep(.45,.95,dot(m,normalize(vec2(-.5,-.75)))),low=smoothstep(.1,.9,dot(m,normalize(vec2(.4,.8))));
B=mix(B*(1.-.3*W*sd),R*(.9+.42*low)+vec3(1.,.98,.95)*lit*.85,M*.86);}
B+=vec3(1.,.97,.92)*glint*exp(-pow((x-(time*3.-1.5))/.16,2.))*.5;
col=mix(col,B,body*in1*1.);}
if(L.z>0.){vec2 p=(v-L.xy)/L.zw;float r=length(p);if(r<1.){float C=cos(a),S=sin(a);vec2 u=vec2(C*p.x+S*p.y,-S*p.x+C*p.y);vec3 T=un(textureGrad(t,L.xy+u*L.zw,gx,gy));col=mix(col,T,1.-smoothstep(.86,.95,r));}}
o=vec4(min(col,1.)*z.a*dim,z.a)*al;}`;
// الأكل يميل بخريطة عمق: الوجه القريب يتحرك أكثر من البعيد
export const PX = 1.24, PY = 1.2; const TILE = [96, 6, 3];
const FF = `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform sampler2D t,w;uniform vec4 k;uniform vec4 b;uniform vec2 r;
float Z(vec2 p){vec2 u=clamp(vec2(p.x*.5+.5,p.y/r.x*.5+.5),0.,1.);return (texture(w,b.xy+u*b.zw).r*2.-1.)*1.05;}
void main(){vec2 X=vec2((v.x-.5)*2.*${PX},(v.y-.5)*2.*${PY}*r.x);float up=clamp(.5-X.y/r.x*.5,0.,1.);X.x-=k.z*up*up;X.y-=abs(k.z)*.35*up*r.x;
float c=cos(k.x),s=sin(k.x),C=cos(k.y),S=sin(k.y);const float D=7.;vec2 p=X;
for(int i=0;i<8;i++){float z=Z(p),q=z*c-p.x*s,w=q*C+p.y*S,h=(D-w)/(D-z);p=mix(p,vec2((X.x*h-z*s)/c,(X.y*h+q*S)/C),.85);}
vec2 u=vec2(p.x*.5+.5,p.y/r.x*.5+.5),e=step(vec2(0.),u)*step(u,vec2(1.));vec4 q=texture(t,u,-.5)*e.x*e.y;
float g=(Z(p+vec2(.05,0.))-Z(p-vec2(.05,0.)))*10.,l=1.-g*s*.42+S*.12;o=vec4(min(q.rgb*clamp(l,.72,1.24),vec3(q.a))*k.w,q.a)*r.y;}`;
// السائل: صورة وحدة وخريطة تگول كل نقطة منه وين تجي على طول الشريط، فينساب ويرجع بدون تقطيع
const FR = `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform sampler2D t,w;uniform vec4 k;uniform vec4 b;
void main(){vec2 u=vec2(v.x,(v.y+k.z)*.5);vec2 m=texture(w,u).rg;float T=k.w;u+=vec2(sin(m.x*19.-T*1.9),cos(m.x*15.-T*2.3))*vec2(.0022,.0014)*(1.-m.y*.5);vec4 q=texture(t,u,-.5);m=texture(w,u).rg;
float hd=k.x-m.x-m.y*.055,tl=m.x-k.y-m.y*.04,A=smoothstep(0.,.012,hd)*smoothstep(0.,.012,tl),R=smoothstep(.0,.05,min(hd,tl));
if(b.w>0.){o=vec4(b.rgb*b.w,b.w)*q.a*A;return;}
vec3 c=q.rgb*(mix(.72,1.,R)+.07*sin(m.x*34.-T*2.6)*R);c+=q.a*.16*exp(-pow((min(hd,tl)-.03)/.012,2.))*(1.-m.y);o=vec4(min(c,vec3(q.a)),q.a)*A;}`;

const un64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const META = {};
/** قياسات الكوب: q العرض÷الارتفاع، c مركز الجسم، w نص عرضه، r نص العرض÷الارتفاع */
export function meta(id) { const m = CUPS[id]; if (!m) return null; return (META[id] ??= { ...m, hw: m.w * m.q, E: Float32Array.from(un64(m.e), (x) => x / 255), S: Float32Array.from(un64(m.s), (x) => x / 128) }); }

export class GL {
  constructor(canvas) {
    this.c = canvas; this.T = {}; this.queue = []; this.tick = 0; this.n = 0; this.cur = null; this.init();
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.g = null; }); canvas.addEventListener('webglcontextrestored', () => { this.T = {}; this.queue = []; this.init(); });
  }
  get ok() { return !!this.g; }
  init() {
    const g = this.c.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }); this.g = null; if (!g) return;
    const sh = (k, s) => { const x = g.createShader(k); g.shaderSource(x, s); g.compileShader(x); return x; };
    const mk = (vs, fs, at, un) => { const p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, vs)); const f = sh(g.FRAGMENT_SHADER, fs); g.attachShader(p, f); at.forEach((n, i) => g.bindAttribLocation(p, i, n)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) { console.warn('shader', g.getShaderInfoLog(f) || g.getProgramInfoLog(p)); return null; } const o = { p }; for (const n of un) o[n] = g.getUniformLocation(p, n); g.useProgram(p); g.uniform1i(g.getUniformLocation(p, 't'), 0); if (o.w !== undefined) g.uniform1i(o.w, 1); if (o.u !== undefined) g.uniform1i(o.u, 2); return o; };
    this.pb = mk(VB, FB, ['a', 'b'], ['V']); this.pc = mk(VQ, FC, ['p'], ['M', 'w', 'u', 'e', 's', 'L', 'g', 'k', 'al']); this.pf = mk(VQ, FF, ['p'], ['M', 'w', 'k', 'b', 'r']); this.pr = mk(VQ, FR, ['p'], ['M', 'w', 'k', 'b']); if (!this.pb || !this.pc || !this.pf || !this.pr) return;
    this.vq = g.createVertexArray(); g.bindVertexArray(this.vq); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    this.vb = g.createVertexArray(); g.bindVertexArray(this.vb); this.buf = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, this.buf); this.d = new Float32Array(MAX * 32); g.bufferData(g.ARRAY_BUFFER, this.d.byteLength, g.DYNAMIC_DRAW); for (const i of [0, 1]) { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, 4, g.FLOAT, false, 32, i * 16); }
    const ix = new Uint16Array(MAX * 6); for (let i = 0; i < MAX; i++) ix.set([0, 1, 2, 1, 3, 2].map((q) => q + i * 4), i * 6); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, ix, g.STATIC_DRAW); g.bindVertexArray(null);
    g.disable(g.DEPTH_TEST); g.enable(g.BLEND); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); this.g = g; this.mode = '';
    // بقعة ناعمة للظلال والضوء
    const k = document.createElement('canvas'); k.width = k.height = 64; const x = k.getContext('2d'), r = x.createRadialGradient(32, 32, 0, 32, 32, 32); for (let i = 0; i <= 8; i++) r.addColorStop(i / 8, `rgba(255,255,255,${(1 - i / 8) ** 2 * (1 + 2 * i / 8)})`); x.fillStyle = r; x.fillRect(0, 0, 64, 64); this.soft = { w: 64, h: 64, ok: true, keep: true }; this.up(this.soft, k);
  }
  size(W, H, d) { this.W = W; this.H = H; this.k = d; const w = Math.round(W * d), h = Math.round(H * d); if (this.c.width !== w || this.c.height !== h) { this.c.width = w; this.c.height = h; } }

  /* ───── الصور ───── */
  up(x, im) {
    const g = this.g; x.t = g.createTexture(); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, x.t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, im); g.generateMipmap(g.TEXTURE_2D); const W = x.repeat ? g.REPEAT : g.CLAMP_TO_EDGE;
    for (const [k, v] of [[g.TEXTURE_WRAP_S, W], [g.TEXTURE_WRAP_T, W], [g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR]]) g.texParameteri(g.TEXTURE_2D, k, v); this.bound = null;
  }
  /** صورة من img/. تنطلب مرة وحدة، وترجع مباشرة حتى لو بعدها ما جاهزة (ok) */
  tex(n) { let x = this.T[n]; if (!x) { x = this.T[n] = { n, ok: false, repeat: n === 'i/dew' }; x.ready = new Promise((r) => { x.done = r; }); this.load(x); } x.used = this.tick; return x; }
  async load(x) {
    const im = new Image(); im.decoding = 'async'; im.src = url(x.n); const raw = x.n === 'l/map' || x.n === 'i/dew' || x.n === 'z';
    try { await im.decode(); x.w = im.naturalWidth; x.h = im.naturalHeight; let b = im; try { b = await createImageBitmap(im, { premultiplyAlpha: raw ? 'none' : 'premultiply', colorSpaceConversion: 'none' }); } catch { /* متصفح قديم: نرفع الصورة نفسها */ } x.b = b; this.queue.push(x); } catch { x.done(false); setTimeout(() => { if (this.T[x.n] === x) delete this.T[x.n]; }, 4000); }
  }
  /** صورة كبيرة وحدة بكل لقطة، والصغار سوة */
  pump() { let px = 0; while (this.queue.length && this.g) { const x = this.queue[0], n = x.w * x.h; if (px && px + n > 1.2e6) break; this.queue.shift(); px += n; this.up(x, x.b); x.b.close?.(); x.b = null; x.ok = true; x.done(true); } }
  /** يفرّغ الصور اللي ما انستعملت من زمان حتى ما تنترس ذاكرة الموبايل */
  trim() { const big = Object.values(this.T).filter((x) => x.ok); let sum = big.reduce((a, x) => a + x.w * x.h, 0); for (const x of big.sort((a, b) => a.used - b.used)) { if (sum < 24e6 || this.tick - x.used < 240) break; sum -= x.w * x.h; this.g.deleteTexture(x.t); delete this.T[x.n]; } }

  /* ───── الرسم ───── */
  begin() { const g = this.g; this.tick++; this.pump(); if (this.tick % 300 === 0) this.trim(); g.viewport(0, 0, this.c.width, this.c.height); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); this.blend('over'); this.bound = null; this.prog = null; }
  end() { this.flush(); }
  blend(m) { if (m === this.mode) return; this.flush(); this.mode = m; const g = this.g; if (m === 'atop') g.blendFuncSeparate(g.DST_ALPHA, g.ONE_MINUS_SRC_ALPHA, g.ZERO, g.ONE); else if (m === 'add') g.blendFunc(g.ONE, g.ONE); else g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); }
  bind(x, unit = 0) { const g = this.g; g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(g.TEXTURE_2D, x.t); if (!unit) this.bound = x; }
  flush() {
    if (!this.n) return; const g = this.g; if (this.prog !== this.pb) { g.useProgram(this.pb.p); g.uniform2f(this.pb.V, this.W, this.H); this.prog = this.pb; } g.bindVertexArray(this.vb); if (this.bound !== this.cur) this.bind(this.cur);
    g.bindBuffer(g.ARRAY_BUFFER, this.buf); g.bufferData(g.ARRAY_BUFFER, this.d.byteLength, g.DYNAMIC_DRAW); g.bufferSubData(g.ARRAY_BUFFER, 0, this.d, 0, this.n * 32); g.drawElements(g.TRIANGLES, this.n * 6, g.UNSIGNED_SHORT, 0); this.n = 0;
  }
  /** قطعة: مركزها x,y بالبكسل، قياسها w×h، دورانها، مكانها بالصورة (u v w h)، ولونها [r,g,b,a] */
  spr(t, x, y, w, h, rot, u, v, uw, vh, r = 1, g = 1, b = 1, a = 1) {
    if (!t.ok || a <= 0.003) return; if (this.cur !== t || this.n >= MAX) { this.flush(); this.cur = t; } const c = Math.cos(rot) / 2, s = Math.sin(rot) / 2, d = this.d; let i = this.n * 32; const ax = c * w, ay = s * w, bx = -s * h, by = c * h, U = u / t.w, V = v / t.h, U2 = (u + uw) / t.w, V2 = (v + vh) / t.h;
    for (let q = 0; q < 4; q++) { const p = q & 1 ? 1 : -1, z = q & 2 ? 1 : -1; d[i++] = x + ax * p + bx * z; d[i++] = y + ay * p + by * z; d[i++] = p > 0 ? U2 : U; d[i++] = z > 0 ? V2 : V; d[i++] = r * a; d[i++] = g * a; d[i++] = b * a; d[i++] = a; } this.n++;
  }
  /** مصفوفة مستطيل: الزاوية العليا بـ (-ox,-oy) من نقطة x,y وقياسه w×h */
  mat(u, x, y, w, h, ox, oy, rot, fx = 1) { const c = Math.cos(rot), s = Math.sin(rot), A = 2 / this.W, B = -2 / this.H; w *= fx; ox *= fx; this.g.uniformMatrix3fv(u, false, [c * w * A, s * w * B, 0, -s * h * A, c * h * B, 0, (x - c * ox + s * oy) * A - 1, (y - s * ox - c * oy) * B + 1, 1]); }
  use(p, t, w) { this.flush(); const g = this.g; if (this.prog !== p) { g.useProgram(p.p); this.prog = p; } g.bindVertexArray(this.vq); this.bind(t); if (w?.ok) this.bind(w, 1); }
  quad() { this.g.drawArrays(this.g.TRIANGLE_STRIP, 0, 4); }
  /** كوب حقيقي: h ارتفاع الصورة، a زاوية اللف، wet الندى (فوگ 1: بس على ظهر الكوب، لأن الصورة نفسها بيها ندى)، glint لمعة تعبر الكوب ومكانها time من 0 لـ 1 */
  cup(id, x, y, h, rot, { a = 0, dim = 1, al = 1, wet = 0, glint = 0, time = 0 } = {}) {
    const m = meta(id), t = this.tex('c/' + id), back = this.tex('k/' + id), dew = wet > 0 ? this.tex('i/dew') : null; if (!t.ok) return false; if (!back.ok) a = 0; const g = this.g, p = this.pc, w = h * m.q; this.use(p, t, dew); if (back.ok) this.bind(back, 2); this.mat(p.M, x, y, w, h, m.c * w, h / 2, rot);
    g.uniform2fv(p.e, m.E); g.uniform1fv(p.s, m.S); const l = m.l ?? [0, 0, 0, 0]; g.uniform4f(p.L, l[0], l[1], l[2], l[3]); g.uniform4f(p.g, a, m.k, m.r, m.q); g.uniform4f(p.k, dew?.ok ? wet : 0, glint, dim, time); g.uniform1f(p.al, al); this.quad(); return true;
  }
  /** أكل: w عرضه، n رقم خريطة عمقه */
  food(id, n, x, y, w, rot, { a = 0, b = 0, j = 0, dim = 1, al = 1 } = {}) {
    const t = this.tex('c/' + id), z = this.tex('z'); if (!t.ok) return false; const r = t.h / t.w; if (!z.ok) { this.spr(t, x, y, w, w * r, rot, 0, 0, t.w, t.h, dim, dim, dim, al); return true; } const g = this.g, p = this.pf, [q, C, R] = TILE, W = w * PX, H = w * r * PY; this.use(p, t, z); this.mat(p.M, x, y, W, H, W / 2, H / 2, rot);
    g.uniform4f(p.b, ((n % C) * q + 2) / (C * q), (((n / C) | 0) * q + 2) / (R * q), (q - 4) / (C * q), (q - 4) / (R * q)); g.uniform2f(p.r, r, al); g.uniform4f(p.k, a, b, j, dim); this.quad(); return true;
  }
  /** سائل ملتف حول الكوب: side صفر گدام و1 وره، from وto أي جزء منه ظاهر، shade ظله على الكوب */
  liquid(kind, x, y, u, rot, { side = 0, from = -0.1, to = 1.2, flip = 1, dy = 0, v = 1, time = 0, shade = 0 } = {}) {
    const t = this.tex('l/' + kind), m = this.tex('l/map'); if (!t.ok || !m.ok) return; const p = this.pr, g = this.g; this.use(p, t, m); this.mat(p.M, x, y, 6 * u, 5.5 * u * v, 3 * u, (2.75 - dy) * u * v, rot, flip); g.uniform4f(p.k, to, from, side, time); g.uniform4f(p.b, 0.11, 0.04, 0.012, shade); this.quad();
  }
}
export { clamp };
