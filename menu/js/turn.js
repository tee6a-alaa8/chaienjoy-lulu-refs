// يدوّر الصورة الحقيقية. الكوب يلف مثل أسطوانة: الكتابة والطبقات تلف وحدوده ما تتغير بكسل واحد.
// والأكل يميل يمين ويسار بخريطة عمق (img/z.webp): الوجه القريب يتحرك أكثر من البعيد، مثل قطعة حقيقية بإيدك.
const N = 64;
const VS = `#version 300 es
in vec2 p;out vec2 v;void main(){v=vec2(p.x,1.-p.y);gl_Position=vec4(p*2.-1.,0.,1.);}`;
const FS = `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform sampler2D t;uniform float a;uniform vec2 e[${N}];
void main(){float f=v.y*${N - 1}.;int i=int(f);vec2 E=mix(e[i],e[min(i+1,${N - 1})],fract(f));float c=(E.x+E.y)*.5,h=max((E.y-E.x)*.5,.001),x=(v.x-c)/h;
float A=texture(t,v).a,u=v.x,g=0.;if(abs(x)<1.){float th=asin(x);u=c+sin(th-a)*h*.975;g=.10*exp(-pow((th+.62-a*.35)/.13,2.))*smoothstep(1.,.8,abs(x));}
vec4 q=texture(t,vec2(u,v.y)),z=texture(t,v);vec3 k=mix(z.rgb/max(z.a,.01),q.rgb/max(q.a,.01),smoothstep(.55,.97,q.a));k=min(k+g*k,1.);o=vec4(k*A,A);}`;

export const PX = 1.24, PY = 1.2; // فراغ حول الأكل حتى ما ينقص طرفه من يلف
const TILE = [96, 6, 3]; // قياس الخريطة الوحدة، وعدد الأعمدة والصفوف
const FR = `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform sampler2D t,m;uniform vec3 k;uniform vec4 b;uniform float r;
float Z(vec2 p){vec2 u=clamp(vec2(p.x*.5+.5,p.y/r*.5+.5),0.,1.);return (texture(m,b.xy+u*b.zw).r*2.-1.)*1.05;}
void main(){vec2 X=vec2((v.x-.5)*2.*${PX},(v.y-.5)*2.*${PY}*r);float up=clamp(.5-X.y/r*.5,0.,1.);X.x-=k.z*up*up;X.y-=abs(k.z)*.35*up*r;
float c=cos(k.x),s=sin(k.x),C=cos(k.y),S=sin(k.y);const float D=7.;vec2 p=X;
for(int i=0;i<9;i++){float z=Z(p),q=z*c-p.x*s,w=q*C+p.y*S,h=(D-w)/(D-z);p=mix(p,vec2((X.x*h-z*s)/c,(X.y*h+q*S)/C),.85);}
vec2 u=vec2(p.x*.5+.5,p.y/r*.5+.5);vec2 e=step(vec2(0.),u)*step(u,vec2(1.));vec4 q=texture(t,u)*e.x*e.y;
float g=(Z(p+vec2(.05,0.))-Z(p-vec2(.05,0.)))*10.,l=1.-g*s*.42+S*.12;o=vec4(min(q.rgb*clamp(l,.72,1.24),vec3(q.a)),q.a);}`;

export class Turner {
  constructor() {
    this.c = document.createElement('canvas'); const g = this.g = this.c.getContext('webgl2', { premultipliedAlpha: true, antialias: false }); this.id = null; if (!g) return;
    const sh = (k, s) => { const x = g.createShader(k); g.shaderSource(x, s); g.compileShader(x); return x; }; const mk = (fs) => { const p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, VS)); g.attachShader(p, sh(g.FRAGMENT_SHADER, fs)); g.bindAttribLocation(p, 0, 'p'); g.linkProgram(p); return g.getProgramParameter(p, g.LINK_STATUS) ? p : null; };
    const p = this.pc = mk(FS), q = this.pr = mk(FR); if (!p || !q) { this.g = null; return; }
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    this.ua = g.getUniformLocation(p, 'a'); this.ue = g.getUniformLocation(p, 'e'); this.uk = g.getUniformLocation(q, 'k'); this.ub = g.getUniformLocation(q, 'b'); this.ur = g.getUniformLocation(q, 'r'); g.useProgram(q); g.uniform1i(g.getUniformLocation(q, 'm'), 1); g.bindTexture(g.TEXTURE_2D, g.createTexture());
    for (const [k, x] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR]]) g.texParameteri(g.TEXTURE_2D, k, x);
    this.c.addEventListener('webglcontextlost', () => { this.g = null; });
  }
  /** خرائط العمق لكل الأكل بصورة وحدة صغيرة، تتحمل مرة وحدة */
  depth() {
    return (this.zp ??= (async () => {
      const g = this.g; if (!g) return; const im = new Image(); im.src = new URL('../img/z.webp', import.meta.url).href; try { await im.decode(); } catch { this.zp = null; return; }
      g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, g.createTexture()); for (const [k, x] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR]]) g.texParameteri(g.TEXTURE_2D, k, x);
      g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, im); g.activeTexture(g.TEXTURE0); this.zok = true;
    })());
  }
  /** يحمّل صنف أكل، وn رقم خريطته. يرجع نسب الرسم مثل الكوب، والعرض هنا هو عرض القطعة كلها */
  setFood(id, im, n) {
    const g = this.g, w = im.naturalWidth, h = im.naturalHeight, on = g && this.zok; this.im = im; this.id = id; this.food = on; this.geo = { c: 0.5, y: 0.5, r: w / h / 2, w: 2 * (on ? PX : 1), ratio: on ? (w * PX) / (h * PY) : w / h }; if (!on) return this.geo;
    this.c.width = Math.round(w * PX); this.c.height = Math.round(h * PY); g.viewport(0, 0, this.c.width, this.c.height); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, im); g.generateMipmap(g.TEXTURE_2D);
    const [q, cols, rows] = TILE; g.useProgram(this.pr); g.uniform4f(this.ub, ((n % cols) * q + 2) / (cols * q), (((n / cols) | 0) * q + 2) / (rows * q), (q - 4) / (cols * q), (q - 4) / (rows * q)); g.uniform1f(this.ur, h / w); return this.geo;
  }
  /** يحمّل كوب ويقيس حدوده من شفافية الصورة. يرجع { c, hw } نسبة من العرض */
  set(id, im) {
    const h = 2 * N, w = 160, k = document.createElement('canvas'); k.width = w; k.height = h; const x = k.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data, e = new Float32Array(2 * N); let last = [0, 1];
    for (let i = 0; i < N; i++) { const y = Math.min(h - 1, Math.round((i / (N - 1)) * (h - 1))) * w * 4; let a = -1, b = -1; for (let q = 0; q < w; q++) if (d[y + q * 4 + 3] > 120) { if (a < 0) a = q; b = q; } if (b > a) last = [a / w, (b + 1) / w]; e.set(last, i * 2); }
    const r = Math.round(N * 0.42) * 2; this.geo = { c: (e[r] + e[r + 1]) / 2, hw: (Math.max(...Array.from({ length: N / 2 }, (_, i) => e[i * 2 + N / 2 + 1])) - Math.min(...Array.from({ length: N / 2 }, (_, i) => e[i * 2 + N / 2]))) / 2 };
    this.im = im; this.id = id; this.food = false; const g = this.g; if (!g) return this.geo; g.useProgram(this.pc); this.c.width = im.naturalWidth; this.c.height = im.naturalHeight; g.viewport(0, 0, this.c.width, this.c.height);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, im); g.generateMipmap(g.TEXTURE_2D); g.uniform2fv(this.ue, e); this.a = null; return this.geo;
  }
  /** ملفوف بزاوية a (راديان)، والأكل يميل لگدام بزاوية b ويرجف بمقدار w. بدون WebGL ترجع الصورة نفسها */
  at(a, b = 0, w = 0) { const g = this.g; if (!g) return this.im; if (this.food) g.uniform3f(this.uk, a, b, w); else if (this.geo.ratio) return this.im; else g.uniform1f(this.ua, a); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); return this.c; }
}
