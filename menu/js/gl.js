// لوحة الرسم: كل اللي يتحرك بالمسرح ينرسم بكرت الشاشة، حتى الحركة تبقى ناعمة على الموبايل.
// الصور تتجهّز بالخلفية وتنرفع وحدة بكل لقطة، فما يوگف السحب أبد.
import CUPS from './cups.js';
import { v as rev } from './rev.js';
const url = (n) => rev(new URL(`../img/${n}.webp`, import.meta.url).href);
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
// الكوب أسطوانة: الكتابة والطبقات والندى تلف، والضوء والحدود ثابتين مثل كوب حقيقي گدام الكاميرا.
// الصورة تغطي T من كل جهة، والباقي ظهر الكوب من img/k: مخيّط من جوانب نفس الصورة، فيبقى حاد وحقيقي من كل الجهات
const FC = `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform sampler2D t,w,u;uniform vec2 e[${N}];uniform vec3 s[${SN}];uniform vec4 L;uniform vec4 g;uniform vec4 k;uniform float al;
const float P=${P},T=1.08,S0=.9;vec2 ed(float y){float f=clamp(y,0.,1.)*${N - 1}.;int i=int(f);return mix(e[i],e[min(i+1,${N - 1})],fract(f));}
vec3 pr(float x){float f=clamp(x*.5+.5,0.,1.)*${SN - 1}.;int i=int(f);return mix(s[i],s[min(i+1,${SN - 1})],fract(f));}
vec2 gx,gy;float c,h,y0,cv;
vec4 im(float f,float y){float x=sin(f);vec4 q=textureGrad(t,vec2(c+x*h*.985,y+cv*cos(f)),gx,gy);return vec4(q.rgb/max(q.a,.02)/pr(x),q.a);}
vec4 wrap(float a,float y){float f=a-P*floor(a/P+.5),s=abs(f),m=smoothstep(.98,T,s);vec4 A=vec4(1.);if(m<1.)A=im(f,y);if(m>0.)A=mix(A,vec4(textureLod(u,vec2(((f<0.?P-s:s)-S0)/(P-2.*S0),y),0.).rgb,1.),m);return A;}
void main(){gx=dFdx(v)*.75;gy=dFdy(v)*.75;vec4 z=texture(t,v,-.5);if(z.a<.004){o=vec4(0.);return;}
float a=g.x,K=g.y,rim=g.z,q=g.w,wet=k.x,glint=k.y,dim=k.z,time=k.w;vec3 col=z.rgb/z.a;vec2 E=ed(v.y);c=(E.x+E.y)*.5;h=max((E.y-E.x)*.5,.001);float x=(v.x-c)/h,ct=sqrt(max(0.,1.-x*x));cv=K*h*q;y0=v.y-cv*ct;E=ed(y0);c=(E.x+E.y)*.5;h=max((E.y-E.x)*.5,.001);x=(v.x-c)/h;
float body=smoothstep(0.,.012,y0-(rim-cv)),in1=1.-smoothstep(.86,.97,abs(x));
if(body*in1>0.){float th=asin(clamp(x,-1.,1.));vec3 sh=pr(x);vec4 R=wrap(th+a,y0);vec3 b=R.rgb*sh;
if(wet>.01){vec2 d=vec2((th+a)*h*q,y0)*g.w/q*3.1;vec4 n=texture(w,d),n2=texture(w,d*.47+.31);if(n2.b>n.b)n=n2;float M=n.b*wet;b*=1.-.3*wet*texture(w,d-vec2(.002,.007)).b*(1.-n.b);
if(M>.004){vec2 m=n.rg*2.-1.;vec3 r=wrap(th+a-m.x*.42,clamp(y0-m.y*.05,rim-cv+.005,.99)).rgb*sh;float lit=smoothstep(.45,.95,dot(m,normalize(vec2(-.5,-.75)))),low=smoothstep(.1,.9,dot(m,normalize(vec2(.4,.8))));b=mix(b,r*(.9+.42*low)+vec3(1.,.98,.95)*lit*.85,M*.86);}}
b+=vec3(1.,.97,.92)*glint*exp(-pow((x-(time*3.-1.5))/.16,2.))*.5;col=mix(col,b,body*in1*smoothstep(.4,.9,R.a));}
if(L.z>0.){vec2 p=(v-L.xy)/L.zw;float r=length(p);if(r<1.){float C=cos(a),S=sin(a);vec2 u=vec2(C*p.x+S*p.y,-S*p.x+C*p.y);vec4 q=textureGrad(t,L.xy+u*L.zw,gx,gy);col=mix(col,q.rgb/max(q.a,.02),1.-smoothstep(.86,.95,r));}}
o=vec4(min(col,1.)*z.a*dim,z.a)*al;}`;
// الأكل قطعة وحدة: يميل بمنظور كاميرا حقيقي، فالصحن والسلة والصوص يبقون بشكلهم بالضبط. j رجفة الكيك الصيني بس
export const PX = 1.24, PY = 1.2;
const FF = `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform sampler2D t;uniform vec4 k;uniform vec4 b;uniform vec2 r;
void main(){vec2 X=vec2((v.x-.5)*2.*${PX},(v.y-.5)*2.*${PY}*r.x);float up=clamp(.5-X.y/r.x*.5,0.,1.);X.x-=k.z*up*up;X.y-=abs(k.z)*.35*up*r.x;
float c=cos(k.x),s=sin(k.x),C=cos(k.y),S=sin(k.y);const float D=7.;mat2 m=mat2(D*c-X.x*s*C,D*s*S-X.y*s*C,X.x*S,D*C+X.y*S);vec2 p=inverse(m)*(X*D);
vec2 u=vec2(p.x*.5+.5,p.y/r.x*.5+.5),e=step(vec2(0.),u)*step(u,vec2(1.));vec4 q=texture(t,u,-.5)*e.x*e.y;
float g=b.x*exp(-pow((u.x+u.y*.45-(b.y*2.1-.35))/.17,2.));vec3 l=q.rgb*(1.+g*.55)+q.a*g*.06;o=vec4(min(l,vec3(q.a))*k.w,q.a)*r.y;}`;
// الحلويات مجسّمات حقيقية: شكل كل قطعة محسوب من صورتها، والصورة نفسها ملبّسة عليها. نفس الكاميرا اللي تصورت بيها، فلفّة صفر = الصورة بالضبط
const VM = `#version 300 es
in vec3 p;in float w;in vec2 u;in vec3 n;in float l;uniform mat3 R;uniform vec4 c,B;uniform vec2 d;out vec3 q;out vec3 N;out float L;out vec2 e;
void main(){vec3 X=c.xyz+R*(p*c.w);float z=-X.z;q=vec3(u*1.4,1.)*w;N=R*n;L=l;vec2 s=d.x*X.xy-B.xy*z;e=s/z;gl_Position=vec4(s/B.zw,(z+c.z)/d.y*z,z);}`;
const FM = `#version 300 es
precision highp float;in vec3 q;in vec3 N;in float L;in vec2 e;out vec4 o;uniform sampler2D t;uniform vec4 k;
void main(){vec3 n=normalize(N);float a=max(dot(n,vec3(-.36,.74,.57)),0.);vec4 z=texture(t,q.xy/q.z,-.4);float A=clamp((z.a-.42)/max(fwidth(z.a),.004)+.5,0.,1.);if(A<.04)discard;vec3 c=z.rgb/max(z.a,.02)*clamp((.7+.42*a)/(.7+.42*L),.76,1.24);
float g=k.x*exp(-pow((e.x-e.y*.4-(k.y*2.4-1.2))/.2,2.));o=vec4(min(c*(1.+g*.5)+g*.05,vec3(1.))*k.z*A,A);}`;
// السائل: صورة وحدة وخريطة تگول كل نقطة منه وين تجي على طول الشريط، فينساب ويرجع بدون تقطيع
const FR = `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform sampler2D t,w;uniform vec4 k;uniform vec4 b;
void main(){vec2 u=vec2(v.x,(v.y+k.z)*.5);vec2 z=vec2(.0011,.0006),m=(texture(w,u+z).rg+texture(w,u-z).rg+texture(w,u+vec2(z.x,-z.y)).rg+texture(w,u+vec2(-z.x,z.y)).rg)*.25;float T=k.w;u+=vec2(sin(m.x*19.-T*1.9),cos(m.x*15.-T*2.3))*vec2(.0022,.0014)*(1.-m.y*.5);vec4 q=texture(t,u,-.5);
float hd=k.x-m.x-m.y*.055,tl=m.x-k.y-m.y*.04,A=smoothstep(0.,.028,hd)*smoothstep(0.,.028,tl),R=smoothstep(.0,.05,min(hd,tl));
if(b.w>0.){o=vec4(b.rgb*b.w,b.w)*textureLod(t,u,4.6).a*A;return;} // الظل ناعم
vec3 c=q.rgb*(mix(.72,1.,R)+.07*sin(m.x*34.-T*2.6)*R);c+=q.a*.16*exp(-pow((min(hd,tl)-.03)/.012,2.))*(1.-m.y);o=vec4(min(c,vec3(q.a)),q.a)*A;}`;

// شخصية من لوحة بنصّين: الألوان فوگ وحدودها جوّه. b مكانها باللوحة، وk ضوئها وظهورها
const FT = `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform sampler2D t;uniform vec4 b,k;
void main(){vec2 u=vec2(mix(b.x,b.y,v.x),clamp(v.y,.003,.997)*.5);float a=smoothstep(.06,.94,texture(t,u+vec2(0.,.5)).r);o=vec4(texture(t,u).rgb*a*k.x,a)*k.y;}`;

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
    this.pb = mk(VB, FB, ['a', 'b'], ['V']); this.pc = mk(VQ, FC, ['p'], ['M', 'w', 'u', 'e', 's', 'L', 'g', 'k', 'al']); this.pf = mk(VQ, FF, ['p'], ['M', 'k', 'b', 'r']); this.pr = mk(VQ, FR, ['p'], ['M', 'w', 'k', 'b']); this.po = mk(VQ, FT, ['p'], ['M', 'b', 'k']); this.pm = mk(VM, FM, ['p', 'w', 'u', 'n', 'l'], ['R', 'c', 'B', 'd', 'k']); if (!this.pb || !this.pc || !this.pf || !this.pr) return; this.M = {}; this.F = null;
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
  tex(n) { let x = this.T[n]; if (!x) { x = this.T[n] = { n, ok: false, repeat: n === 'i/dew', late: n[0] === 'h' }; x.ready = new Promise((r) => { x.done = r; }); this.load(x); } x.used = this.tick; return x; }
  async load(x) { // من الملف مباشرة: المتصفح يفتح الصورة على خيط ثاني. فتحها من <img> كان يوگف الحركة 100 مللي ثانية وأكثر بالموبايل الضعيف
    const raw = x.n === 'l/map' || x.n === 'i/dew', o = { premultiplyAlpha: raw ? 'none' : 'premultiply', colorSpaceConversion: 'none' };
    try {
      let b; try { const r = await fetch(url(x.n)); if (!r.ok) throw 0; b = await createImageBitmap(await r.blob(), o); } catch { b = new Image(); b.decoding = 'async'; b.src = url(x.n); await b.decode(); } // متصفح قديم: نرفع الصورة نفسها
      x.w = b.naturalWidth ?? b.width; x.h = b.naturalHeight ?? b.height; x.b = b; this.queue.push(x);
    } catch { x.done(false); setTimeout(() => { if (this.T[x.n] === x) delete this.T[x.n]; }, 4000); }
  }
  /** صورة كبيرة وحدة بكل لقطة، والصغار سوة. وبنص الحركة ما ينرفع غير اللي ينرسم هسه، حتى ما تتقطع */
  pump() {
    let px = 0; const Q = this.queue; while (Q.length && this.g) { const i = this.calm ? 0 : Q.findIndex((x) => !x.late && (x.used >= this.tick - 1 || x.w * x.h < 1.5e5)), x = Q[i], n = x ? x.w * x.h : 0; if (!x || (px && px + n > 1.2e6)) break; Q.splice(i, 1); px += n; this.up(x, x.b); x.b.close?.(); x.b = null; x.ok = true; x.done(true); }
  }
  /** يفرّغ الصور اللي ما انستعملت من زمان حتى ما تنترس ذاكرة الموبايل */
  trim() { const big = Object.values(this.T).filter((x) => x.ok); let sum = big.reduce((a, x) => a + x.w * x.h, 0); for (const x of big.sort((a, b) => a.used - b.used)) { if (sum < 24e6 || this.tick - x.used < 240) break; sum -= x.w * x.h; this.g.deleteTexture(x.t); delete this.T[x.n]; } }

  /** مجسّم من img/m/. الشكل ملف صغير، والصورة تنطلب وياه */
  mesh(id) {
    if (!this.pm) return null; let m = this.M[id]; if (!m) { m = this.M[id] = { ok: false }; this.loadMesh(id, m); } const t = this.tex('m/' + id); m.t = t; return m.ok && t.ok ? m : null;
  }
  async loadMesh(id, m) {
    try {
      const r = await fetch(rev(new URL(`../img/m/${id}.bin`, import.meta.url).href)); if (!r.ok) throw 0; const b = await r.arrayBuffer(), h = new Float32Array(b, 0, 16), g = this.g; if (!g || this.M[id] !== m) return; const [n, i] = h;
      m.a = g.createVertexArray(); g.bindVertexArray(m.a); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Uint8Array(b, 64, n * 16), g.STATIC_DRAW); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint8Array(b, 64 + n * 16, i * 2), g.STATIC_DRAW);
      [[3, g.SHORT, 0], [1, g.UNSIGNED_SHORT, 6], [2, g.SHORT, 8], [3, g.BYTE, 12], [1, g.UNSIGNED_BYTE, 15]].forEach(([k, T, o], j) => { g.enableVertexAttribArray(j); g.vertexAttribPointer(j, k, T, true, 16, o); }); g.bindVertexArray(null); this.vao = null;
      Object.assign(m, { ok: true, n: i, s: h[2], D: h[3], c: h.slice(4, 7), up: h.slice(7, 10), x: h.slice(10, 14), r: h[14], span: Math.max(h[11] - h[10], 1) });
    } catch { setTimeout(() => { if (this.M[id] === m) delete this.M[id]; }, 4000); /* النت انقطع: نعيد المحاولة */ }
  }
  /** ورقة رسم جانبية بحواف ناعمة وعمق، حتى الكيكة تنرسم صح مهما دارت */
  paper(W, H) {
    const g = this.g, F = this.F, need = Math.max(W, H); if (F && F.w >= need) return F; if (F) { g.deleteFramebuffer(F.a); g.deleteFramebuffer(F.b); g.deleteRenderbuffer(F.c); g.deleteRenderbuffer(F.d); g.deleteTexture(F.t); }
    const n = Math.min(1408, Math.ceil(Math.max(need, Math.min(this.W * 1.12, this.H * 1.4) * this.k) / 128) * 128), f = { w: n, h: n, ok: true, a: g.createFramebuffer(), b: g.createFramebuffer(), c: g.createRenderbuffer(), d: g.createRenderbuffer(), t: g.createTexture() }, k = Math.min(4, g.getParameter(g.MAX_SAMPLES));
    g.bindFramebuffer(g.FRAMEBUFFER, f.a); g.bindRenderbuffer(g.RENDERBUFFER, f.c); g.renderbufferStorageMultisample(g.RENDERBUFFER, k, g.RGBA8, n, n); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.RENDERBUFFER, f.c); g.bindRenderbuffer(g.RENDERBUFFER, f.d); g.renderbufferStorageMultisample(g.RENDERBUFFER, k, g.DEPTH_COMPONENT16, n, n); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.RENDERBUFFER, f.d);
    g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, f.t); g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA8, n, n); for (const [q, v] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR]]) g.texParameteri(g.TEXTURE_2D, q, v); this.bound = null;
    g.bindFramebuffer(g.FRAMEBUFFER, f.b); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, f.t, 0); g.bindFramebuffer(g.FRAMEBUFFER, null); return this.F = f;
  }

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
  /** كوب حقيقي: h ارتفاع الصورة، a زاوية اللف، wet ندى مرسوم (الصور الجديدة نداها منها)، glint لمعة تعبر الكوب ومكانها time من 0 لـ 1 */
  cup(id, x, y, h, rot, { a = 0, dim = 1, al = 1, wet = 0, glint = 0, time = 0, hd = false } = {}) {
    const m = meta(id), H = hd ? this.tex('h/' + id) : null, t = H?.ok ? H : this.tex('c/' + id), back = this.tex('k/' + id), dew = wet > 0 ? this.tex('i/dew') : null; if (!t.ok) return false; const g = this.g, p = this.pc, w = h * m.q; this.use(p, t, dew); this.bind(back.ok ? back : this.soft, 2); if (!dew?.ok) this.bind(this.soft, 1); this.mat(p.M, x, y, w, h, m.c * w, h / 2, rot);
    g.uniform2fv(p.e, m.E); g.uniform3fv(p.s, m.S); const l = m.l ?? [0, 0, 0, 0]; g.uniform4f(p.L, l[0], l[1], l[2], l[3]); g.uniform4f(p.g, a, m.k, m.r, m.q); g.uniform4f(p.k, dew?.ok ? wet : 0, glint, dim, time); g.uniform1f(p.al, al); this.quad(); return true;
  }
  /** أكل: w عرضه، a وb ميلانه، j رجفته، glint ضوء يعبر عليه ومكانه time من 0 لـ 1 */
  food(id, x, y, w, rot, { a = 0, b = 0, j = 0, dim = 1, al = 1, glint = 0, time = 0 } = {}) {
    const t = this.tex('c/' + id); if (!t.ok) return false; const r = t.h / t.w, g = this.g, p = this.pf, W = w * PX, H = w * r * PY; this.use(p, t); this.mat(p.M, x, y, W, H, W / 2, H / 2, rot);
    g.uniform4f(p.b, glint, time, 0, 0); g.uniform2f(p.r, r, al); g.uniform4f(p.k, a, b, j, dim); this.quad(); return true;
  }
  /** حلوى مجسّمة: w عرض صورتها، turn لفّتها حول نفسها، a وb ميلانها، j رجفتها. ترجع false إذا بعدها ما جاهزة */
  cake(id, x, y, w, rot, { turn = 0, a = 0, b = 0, j: jel = 0, dim = 1, al = 1, glint = 0, time = 0 } = {}) {
    const m = this.mesh(id); if (!m) return false; this.flush(); const g = this.g, p = this.pm, [x0, x1, y0, y1] = m.x, pad = 1.06, bw = (x1 - x0) / 2 * pad, bh = (y1 - y0) / 2 * pad, mx = (x0 + x1) / 2, my = (y0 + y1) / 2, W = bw * 2 * w, H = bh * 2 * w, z = Math.min(this.k, 1408 / Math.max(W, H)), vw = Math.max(8, Math.round(W * z)), vh = Math.max(8, Math.round(H * z)), f = this.paper(vw, vh);
    const [ux, uy, uz] = m.up, C = Math.cos(turn), S = Math.sin(turn), k = 1 - C, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
    const T = [[C + ux * ux * k, ux * uy * k - uz * S, ux * uz * k + uy * S], [uy * ux * k + uz * S, C + uy * uy * k, uy * uz * k - ux * S], [uz * ux * k - uy * S, uz * uy * k + ux * S, C + uz * uz * k]], A = [[ca, 0, sa], [sb * sa, cb, -sb * ca], [-cb * sa, sb, cb * ca]], R = [];
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) R.push(A[i][0] * T[0][j] + A[i][1] * T[1][j] + A[i][2] * T[2][j] + (i ? 0 : jel * m.up[j]));
    g.bindFramebuffer(g.FRAMEBUFFER, f.a); g.viewport(0, 0, vw, vh); g.enable(g.SCISSOR_TEST); g.scissor(0, 0, vw, vh); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.disable(g.BLEND); g.enable(g.DEPTH_TEST); g.enable(g.SAMPLE_ALPHA_TO_COVERAGE);
    g.useProgram(p.p); this.prog = p; this.bind(m.t); g.uniformMatrix3fv(p.R, false, R); g.uniform4f(p.c, m.c[0], m.c[1], m.c[2], m.s); g.uniform4f(p.B, mx, my, bw, bh); g.uniform2f(p.d, m.D, m.r * 1.3); g.uniform4f(p.k, glint, time, 1, 0); g.bindVertexArray(m.a); g.drawElements(g.TRIANGLES, m.n, g.UNSIGNED_SHORT, 0); g.disable(g.DEPTH_TEST); g.disable(g.SAMPLE_ALPHA_TO_COVERAGE); g.enable(g.BLEND);
    g.bindFramebuffer(g.READ_FRAMEBUFFER, f.a); g.bindFramebuffer(g.DRAW_FRAMEBUFFER, f.b); g.blitFramebuffer(0, 0, vw, vh, 0, 0, vw, vh, g.COLOR_BUFFER_BIT, g.NEAREST); g.invalidateFramebuffer(g.READ_FRAMEBUFFER, [g.COLOR_ATTACHMENT0, g.DEPTH_ATTACHMENT]); g.bindFramebuffer(g.FRAMEBUFFER, null); g.disable(g.SCISSOR_TEST); g.viewport(0, 0, this.c.width, this.c.height);
    const c = Math.cos(rot), s = Math.sin(rot), dx = mx * w, dy = -my * w; this.spr(f, x + c * dx - s * dy, y + s * dx + c * dy, W * (1 - 4 / vw), H * (1 - 4 / vh), rot, 2, vh - 2, vw - 4, 4 - vh, dim, dim, dim, al); this.flush(); return true;
  }
  /** صورة تتجدد من فيديو */
  live() { const g = this.g, x = { t: g.createTexture(), w: 0, h: 0, ok: false }; g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, x.t); for (const [k, v] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR]]) g.texParameteri(g.TEXTURE_2D, k, v); this.bound = null; return x; }
  feed(x, vid) { const g = this.g; this.flush(); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, x.t); this.bound = null; try { if (x.w === vid.videoWidth) g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, g.RGBA, g.UNSIGNED_BYTE, vid); else g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, vid); x.w = vid.videoWidth; x.h = vid.videoHeight; x.ok = true; } catch { /* اللقطة بعدها ما جاهزة */ } }
  /** شخصية: i رقمها باللوحة، وx,y مكان رجلها، وw×h قياس مكانها */
  actor(T, i, x, y, w, h, rot, dim = 1, al = 1) { const p = this.po, g = this.g; this.use(p, T); this.mat(p.M, x, y, w, h, w / 2, h, rot); g.uniform4f(p.b, i * 0.5 + 0.002, i * 0.5 + 0.498, 0, 0); g.uniform4f(p.k, dim, al, 0, 0); this.quad(); }
  /** سائل ملتف حول الكوب: side صفر گدام و1 وره، from وto أي جزء منه ظاهر، shade ظله على الكوب */
  liquid(kind, x, y, u, rot, { side = 0, from = -0.1, to = 1.2, flip = 1, dy = 0, v = 1, time = 0, shade = 0 } = {}) {
    const t = this.tex('l/' + kind), m = this.tex('l/map'); if (!t.ok || !m.ok) return; const p = this.pr, g = this.g; this.use(p, t, m); this.mat(p.M, x, y, 6 * u, 5.5 * u * v, 3 * u, (2.75 - dy) * u * v, rot, flip); g.uniform4f(p.k, to, from, side, time); g.uniform4f(p.b, 0.11, 0.04, 0.012, shade); this.quad();
  }
}
export { clamp };
