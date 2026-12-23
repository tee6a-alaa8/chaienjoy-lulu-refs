// مشغّل اللقطات الواقعية: يرسم لقطة حسب مكان إصبع الزبون أو نزول الصفحة
const url = (p) => new URL('../' + p, import.meta.url).href;
export const FILMS = {
  strawberry_matcha: { labels: [{ i: 'ice', x: 0.83, y: 0.115 }, { i: 'matcha', x: 0.17, y: 0.235 }, { i: 'milk', x: 0.85, y: 0.5 }, { i: 'strawberry', x: 0.5, y: 0.815 }] },
};
export const hasFilm = (id) => id in FILMS;
export const poster = (id, k = 0) => url(`img/f/${id}/${String(k).padStart(3, '0')}.webp`);
const metaCache = {};
export const meta = (id) => (metaCache[id] ??= import(url(`js/films/${id}.js`)).then((m) => m.default));

const shots = {}; // id -> صور محمّلة، تنشارك بين لقطة البداية وصفحة المشروب
function shot(id, k) {
  const a = (shots[id] ??= []);
  if (!a[k]) { const im = new Image(); im.decoding = 'async'; im.src = poster(id, k); a[k] = im; im.ready = im.decode().then(() => { im.ok = true; }, () => { a[k] = null; }); }
  return a[k];
}
/** يحمّل المهم أول: لقطات متباعدة، وبعدها يملي الفراغات */
async function preload(id, n, tick) {
  const order = []; const seen = new Set();
  for (const s of navigator.connection?.saveData ? [16, 8, 4] : [16, 8, 4, 2, 1]) for (let k = 0; k < n; k += s) if (!seen.has(k)) { seen.add(k); order.push(k); }
  let i = 0; const next = async () => { while (i < order.length) { const s = shot(id, order[i++]); await s?.ready; tick(); } };
  await Promise.all([next(), next(), next(), next(), next(), next()]);
}

export class Film {
  constructor(canvas, id, { fit = 0.98, top = 0, bot = 0 } = {}) {
    Object.assign(this, { c: canvas, id, x: canvas.getContext('2d'), f: 0, zoom: 1, fy: 0.5, fit, top, bot, m: null, alive: true, last: '' });
    this.ro = new ResizeObserver(() => this.size()); this.ro.observe(canvas);
    this.ready = meta(id).then((m) => { this.m = m; this.size(); preload(id, m.n, () => this.alive && this.draw(true)); return shot(id, 0)?.ready; }).then(() => this.draw(true));
  }
  size() { const r = this.c.getBoundingClientRect(); if (!r.width) return; const d = Math.min(window.devicePixelRatio || 1, 2.5); this.W = r.width; this.H = r.height; this.c.width = Math.round(r.width * d); this.c.height = Math.round(r.height * d); this.d = d; this.draw(true); }
  /** مكان الصورة على الشاشة: نفس الحساب للرسم وللأسماء */
  box() {
    const { W, H, m, zoom, fy } = this; const top = this.top && H > W && (W > 560 || H / W < 1.95) ? H * this.top : 0; const s = Math.min((H - top - this.bot) * this.fit / m.h, W * 1.12 / m.w) * zoom; const w = m.w * s, h = m.h * s; const base = top + ((H - top - this.bot) - h / zoom) / 2;
    return { x: (W - w) / 2, y: base + (h / zoom) * fy - h * fy, w, h };
  }
  draw(force) {
    const { m, x, d } = this; if (!m || !this.W || !this.alive) return; const n = m.n; const k = Math.max(0, Math.min(n - 1, Math.round(this.f)));
    // إذا اللقطة بعدها ما وصلت، نعرض أقرب وحدة جاهزة
    const a = shots[this.id] ?? []; let j = -1; for (let q = 0; q < n && j < 0; q++) { if (a[k - q]?.ok) j = k - q; else if (a[k + q]?.ok) j = k + q; } if (j < 0) return;
    const b = this.box(); const key = [j, b.x, b.y, b.w].map((v) => v.toFixed(1)).join(); if (!force && key === this.last) return; this.last = key;
    x.setTransform(d, 0, 0, d, 0, 0); x.fillStyle = m.bg[j]; x.fillRect(0, 0, this.W, this.H); x.imageSmoothingQuality = 'high'; x.drawImage(a[j], b.x, b.y, b.w, b.h);
    // نذوّب حواف الصورة بلون الخلفية حتى ما يبين إطار
    const fade = (x0, y0, x1, y1, rx, ry, rw, rh) => { const g = x.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, m.bg[j]); g.addColorStop(1, m.bg[j] + '00'); x.fillStyle = g; x.fillRect(rx, ry, rw, rh); };
    const e = Math.min(46, b.w * 0.09); if (b.x > -e) { fade(b.x, 0, b.x + e, 0, b.x - 1, b.y, e + 1, b.h); fade(b.x + b.w, 0, b.x + b.w - e, 0, b.x + b.w - e, b.y, e + 1, b.h); }
    if (b.y > 0) fade(0, b.y, 0, b.y + e, b.x, b.y - 1, b.w, e + 1); if (b.y + b.h < this.H) fade(0, b.y + b.h, 0, b.y + b.h - e, b.x, b.y + b.h - e, b.w, e + 1);
    this.bg = m.bg[j]; this.onbg?.(this.bg);
  }
  set(f, zoom = 1, fy = 0.5) { this.f = f; this.zoom = zoom; this.fy = fy; this.draw(); }
  place(li, l) { if (!this.m) return; const b = this.box(); const half = li.offsetWidth / 2 + 8; li.style.left = Math.max(half, Math.min(this.W - half, b.x + b.w * l.x)) + 'px'; li.style.top = b.y + b.h * l.y + 'px'; }
  destroy() { this.alive = false; this.ro.disconnect(); }
}
