// يدوّر صورة الكوب على محوره مثل أسطوانة: الكتابة والطبقات تلف، وحدود الكوب نفسها ما تتغير بكسل واحد
const N = 64;
const VS = `#version 300 es
in vec2 p;out vec2 v;void main(){v=vec2(p.x,1.-p.y);gl_Position=vec4(p*2.-1.,0.,1.);}`;
const FS = `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform sampler2D t;uniform float a;uniform vec2 e[${N}];
void main(){float f=v.y*${N - 1}.;int i=int(f);vec2 E=mix(e[i],e[min(i+1,${N - 1})],fract(f));float c=(E.x+E.y)*.5,h=max((E.y-E.x)*.5,.001),x=(v.x-c)/h;
float A=texture(t,v).a,u=v.x,g=0.;if(abs(x)<1.){float th=asin(x);u=c+sin(th-a)*h*.975;g=.10*exp(-pow((th+.62-a*.35)/.13,2.))*smoothstep(1.,.8,abs(x));}
vec4 q=texture(t,vec2(u,v.y)),z=texture(t,v);vec3 k=mix(z.rgb/max(z.a,.01),q.rgb/max(q.a,.01),smoothstep(.55,.97,q.a));k=min(k+g*k,1.);o=vec4(k*A,A);}`;

export class Turner {
  constructor() {
    this.c = document.createElement('canvas'); const g = this.g = this.c.getContext('webgl2', { premultipliedAlpha: true, antialias: false }); this.id = null; if (!g) return;
    const sh = (k, s) => { const x = g.createShader(k); g.shaderSource(x, s); g.compileShader(x); return x; }; const p = g.createProgram();
    g.attachShader(p, sh(g.VERTEX_SHADER, VS)); g.attachShader(p, sh(g.FRAGMENT_SHADER, FS)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) { this.g = null; return; }
    g.useProgram(p); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), g.STATIC_DRAW); const l = g.getAttribLocation(p, 'p'); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, 2, g.FLOAT, false, 0, 0);
    this.ua = g.getUniformLocation(p, 'a'); this.ue = g.getUniformLocation(p, 'e'); g.bindTexture(g.TEXTURE_2D, g.createTexture());
    for (const [k, x] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR]]) g.texParameteri(g.TEXTURE_2D, k, x);
    this.c.addEventListener('webglcontextlost', () => { this.g = null; });
  }
  /** يحمّل كوب ويقيس حدوده من شفافية الصورة. يرجع { c, hw } نسبة من العرض */
  set(id, im) {
    const h = 2 * N, w = 160, k = document.createElement('canvas'); k.width = w; k.height = h; const x = k.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data, e = new Float32Array(2 * N); let last = [0, 1];
    for (let i = 0; i < N; i++) { const y = Math.min(h - 1, Math.round((i / (N - 1)) * (h - 1))) * w * 4; let a = -1, b = -1; for (let q = 0; q < w; q++) if (d[y + q * 4 + 3] > 120) { if (a < 0) a = q; b = q; } if (b > a) last = [a / w, (b + 1) / w]; e.set(last, i * 2); }
    const r = Math.round(N * 0.42) * 2; this.geo = { c: (e[r] + e[r + 1]) / 2, hw: (Math.max(...Array.from({ length: N / 2 }, (_, i) => e[i * 2 + N / 2 + 1])) - Math.min(...Array.from({ length: N / 2 }, (_, i) => e[i * 2 + N / 2]))) / 2 };
    this.im = im; this.id = id; const g = this.g; if (!g) return this.geo; this.c.width = im.naturalWidth; this.c.height = im.naturalHeight; g.viewport(0, 0, this.c.width, this.c.height);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, im); g.generateMipmap(g.TEXTURE_2D); g.uniform2fv(this.ue, e); this.a = null; return this.geo;
  }
  /** الكوب ملفوف بزاوية (راديان). بدون WebGL ترجع الصورة نفسها */
  at(a) { const g = this.g; if (!g) return this.im; g.uniform1f(this.ua, a); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); return this.c; }
}
