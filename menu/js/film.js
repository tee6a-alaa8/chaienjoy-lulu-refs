// لقطات حقيقية لكوب يفتل على محوره. المشروب اللي ماله لقطات يفتل بـ turn.js
const url = (p) => new URL('../' + p, import.meta.url).href;
export const FILMS = ['strawberry_matcha'];
export const hasFilm = (id) => FILMS.includes(id);

const shots = {};
function shot(id, k) {
  const a = (shots[id] ??= []);
  if (!a[k]) { const im = new Image(); im.decoding = 'async'; im.src = url(`img/f/${id}/${String(k).padStart(3, '0')}.webp`); a[k] = im; im.ready = im.decode().then(() => { im.ok = true; }, () => { a[k] = null; }); }
  return a[k];
}
export class Film {
  id = null; m = null;
  /** يرجع true من أول لقطة تصير جاهزة، والباقي يكمل بالخلفية: المتباعدة أول */
  async load(id) {
    this.id = id; this.m = null; const m = (await import(url(`js/films/${id}.js`))).default; await shot(id, 0)?.ready; if (this.id !== id) return false; this.m = m;
    this.rest = (async () => { const q = [...new Set([m.n - 1, 5, 10, 15, ...Array(m.n).keys()])].filter((k) => k < m.n); await Promise.all([0, 1, 2, 3].map(async () => { while (q.length) await shot(id, q.shift())?.ready; })); })(); return true;
  }
  /** اللقطتين اللي حوالين الرقم f ونسبة المزج بينهم، حتى اللفّة تطلع ناعمة */
  at(f) {
    const a = shots[this.id], n = this.m.n, near = (k) => { for (let q = 0; q < n; q++) { if (a[k - q]?.ok) return a[k - q]; if (a[k + q]?.ok) return a[k + q]; } return null; };
    const x = Math.max(0, Math.min(n - 1, f)), i = Math.floor(x); return [near(i), near(Math.min(n - 1, i + 1)), x - i];
  }
}
