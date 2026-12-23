// اللقطات الواقعية المقصوصة: ترسم اللقطة المطلوبة فوق المسرح، والكلام يبقى وراها
const url = (p) => new URL('../' + p, import.meta.url).href;
// أماكن أسماء المكونات داخل آخر لقطة (نسبة من عرض وارتفاع اللقطة)
export const FILMS = {
  strawberry_matcha: { labels: [{ i: 'ice', x: 0.83, y: 0.115 }, { i: 'matcha', x: 0.17, y: 0.235 }, { i: 'milk', x: 0.85, y: 0.5 }, { i: 'strawberry', x: 0.5, y: 0.75 }] },
};
export const hasFilm = (id) => id in FILMS;
const frame = (id, k) => url(`img/f/${id}/${String(k).padStart(3, '0')}.webp`);

const shots = {};
function shot(id, k) {
  const a = (shots[id] ??= []);
  if (!a[k]) { const im = new Image(); im.decoding = 'async'; im.src = frame(id, k); a[k] = im; im.ready = im.decode().then(() => { im.ok = true; }, () => { a[k] = null; }); }
  return a[k];
}
/** يحمّل لقطات متباعدة أول، والباقي بس من يبدي الزبون ينزل، حتى ما نصرف باقته */
async function preload(id, n, more) {
  const seen = new Set(), net = navigator.connection;
  const batch = async (steps) => { const q = []; for (const s of steps) for (let k = 0; k < n; k += s) if (!seen.has(k)) { seen.add(k); q.push(k); } await Promise.all(Array.from({ length: 6 }, async () => { while (q.length) await shot(id, q.shift())?.ready; })); };
  await batch([16, 8]); await more; await batch(net?.saveData || /2g/.test(net?.effectiveType ?? '') ? [4] : [4, 2, 1]);
}

export class Film {
  constructor(canvas) { this.c = canvas; this.x = canvas.getContext('2d'); this.id = null; this.m = null; this.full = () => {}; }
  /** يرجع true من أول لقطة تصير جاهزة */
  async load(id) {
    this.id = id; this.m = null; this.clear(); if (!hasFilm(id)) return false;
    const m = (await import(url(`js/films/${id}.js`))).default; await shot(id, 0)?.ready; if (this.id !== id) return false;
    this.m = m; preload(id, m.n, new Promise((go) => { this.full = go; })); return true;
  }
  size(W, H) { const d = Math.min(devicePixelRatio || 1, 2.5); if (this.W === W && this.H === H && this.d === d) return; Object.assign(this, { W, H, d, key: '' }); this.c.width = Math.round(W * d); this.c.height = Math.round(H * d); }
  clear() { this.key = ''; this.x.setTransform(1, 0, 0, 1, 0, 0); this.x.clearRect(0, 0, this.c.width, this.c.height); }
  /** f رقم اللقطة، b مكان اللقطة على الشاشة */
  draw(f, b) {
    const { m, x, d } = this; if (!m) return; this.b = b; const k = Math.max(0, Math.min(m.n - 1, Math.round(f))); const a = shots[this.id];
    let j = -1; for (let q = 0; q < m.n && j < 0; q++) { if (a[k - q]?.ok) j = k - q; else if (a[k + q]?.ok) j = k + q; } if (j < 0) return;
    const key = [this.id, j, ...[b.x, b.y, b.w].map((v) => Math.round(v * 2))].join(); if (key === this.key) return;
    this.clear(); this.key = key; x.setTransform(d, 0, 0, d, 0, 0); x.imageSmoothingQuality = 'high'; x.drawImage(a[j], b.x, b.y, b.w, b.h);
  }
  place(li, l) { const { b, W } = this; if (!b) return; const h = li.offsetWidth / 2 + 10; li.style.left = Math.max(h, Math.min(W - h, b.x + b.w * l.x)) + 'px'; li.style.top = b.y + b.h * l.y + 'px'; }
}
