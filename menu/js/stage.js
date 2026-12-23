// المسرح: شاشة وحدة كاملة. السحب يمين ويسار يبدّل المشروب، والنزول يقرّب الكوب ويطلع اللي جوّاه
import { ING, inCat } from './data.js';
import { Film, FILMS, hasFilm } from './film.js';
import { inkOn, CREAM, dusk } from './color.js';

const $ = (s, r = document) => r.querySelector(s);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ramp = (x, a, b) => clamp((x - a) / (b - a));
const ease = (x) => x * x * (3 - 2 * x);
const mix = (a, b, t) => a + (b - a) * t;
export const cupImg = (d) => `img/c/${d.id}.webp`;
// الأكواب القصيرة تنرسم أقصر حتى تبقى الأحجام منطقية جنب بعضها
const tall = (d) => (d.cat === 'coffee' ? 0.76 : d.cat === 'hot' ? 0.84 : 1);
// مكونات إلها قطع واقعية مقصوصة: المشروب اللي كل مكوناته منها يتفكك بدون فيلم. القيمة = عرض القطعة
export const PIECES = { ice: 0.62, matcha: 0.98, milk: 0.64, strawberry: 0.5 };
export const hasPieces = (d) => !hasFilm(d.id) && d.parts.every((p) => p in PIECES);
const A = 0.4, Z = 0.9; // بين هاي النقطتين تطلع المكونات واحد واحد

export class Stage {
  /** o: { reduced, name(d), slogan(d), ing(id), soon(cat), step(name), change(d, cat) } */
  constructor(o) {
    Object.assign(this, { o, list: [], cat: '', i: 0, pos: 0, s: 0, word: '', drag: null, ready: false, deep: false, box: {}, imgs: [], bits: [] });
    this.el = $('#stage'); this.pin = $('#pin'); this.canvas = $('#film'); this.film = new Film(this.canvas);
    for (const k of ['cups', 'tags', 'steps', 'air', 'bar']) this[k] = $('#' + k);
    this.wordEl = $('#word'); this.pen = document.createElement('canvas').getContext('2d');
    new ResizeObserver(() => this.measure()).observe(this.pin); document.fonts?.addEventListener('loadingdone', () => this.measure());
    this.bindDrag(); const tick = (t) => { this.frame(t); requestAnimationFrame(tick); }; requestAnimationFrame(tick);
    this.steps.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) this.jump(A + ((Z - A) * (+b.dataset.k + 0.6)) / this.d.parts.length); });
  }
  get d() { return this.list[this.i]; }
  get rtl() { return document.documentElement.dir === 'rtl' ? -1 : 1; }

  /** يفتح قسم. الحلويات والدامبلنغ قسم بدون أكواب لحد ما توصل أصنافها */
  open(cat, id) {
    this.cat = cat; this.list = inCat(cat); this.i = Math.max(0, this.list.findIndex((d) => d.id === id)); this.pos = this.i;
    this.cups.innerHTML = this.list.map((d) => `<img src="${cupImg(d)}" alt="" draggable="false" decoding="async">`).join(''); this.imgs = [...this.cups.children]; this.bits = [];
    this.select();
  }
  go(i) { const n = clamp(i, 0, this.list.length - 1); if (n === this.i) return; this.i = n; this.select(); }
  jump(s) { const r = this.el.getBoundingClientRect(); scrollTo({ top: scrollY + r.top + s * (r.height - this.box.H), behavior: this.o.reduced ? 'auto' : 'smooth' }); }
  select() {
    const d = this.d; this.ready = false; this.pin.classList.toggle('hot', d?.cat === 'hot'); this.pin.classList.toggle('soon', !d);
    const n = d?.parts.length ?? 0; this.el.style.height = this.o.reduced || !d ? '100svh' : `${100 + (hasFilm(d.id) ? 430 : 130 + n * 60)}svh`;
    this.bits.forEach((b) => b.remove());
    this.bits = d && hasPieces(d) && !this.o.reduced ? d.parts.map((p) => { const im = new Image(); im.src = `img/i/${p}.webp`; im.alt = ''; im.className = 'bit'; this.cups.prepend(im); return im; }) : [];
    this.relabel(); this.film.clear(); if (d) this.film.load(d.id).then((ok) => { if (ok) this.ready = true; });
    this.o.change(d, this.cat); this.measure();
  }
  /** يكتب أسماء المكونات باللغة الحالية */
  relabel() {
    const d = this.d; this.word = ''; this.k = null; const nm = this.o.ing;
    this.tags.innerHTML = d && hasFilm(d.id) ? FILMS[d.id].labels.map((l) => `<li>${nm(l.i)}</li>`).join('') : '';
    this.steps.innerHTML = d ? d.parts.map((p, k) => `<li><button type="button" data-k="${k}" style="--c:${ING[p].c}" aria-label="${this.o.step(nm(p))}"><i></i></button></li>`).join('') : '';
  }

  measure() {
    const W = this.pin.clientWidth, H = this.pin.clientHeight; if (!W) return; const nav = $('#nav'), deck = $('#deck'), head = $('.top').offsetHeight, d = this.d;
    const top = nav.offsetTop + nav.offsetHeight + 2, floor = deck.offsetTop - 8, floor2 = deck.offsetTop + $('#cta').offsetTop - 14;
    const low = !!d && H < 520 && W > H, word = low ? floor - top : d ? clamp(H * 0.185, 78, 230) : clamp(H * 0.3, 80, 320), word2 = low ? floor2 - head : clamp(H * 0.2, 84, 240);
    this.box = { W, H, low, top, head, floor, floor2, word, word2, cx: low ? W * (0.5 + 0.27 * this.rtl) : W / 2, wordEnd: head + 4 + (low ? 4 : word2), cup: Math.max(low ? 90 : 120, Math.min(H * 0.6, floor - top - (low ? 0 : word * 0.9))) };
    this.pin.style.setProperty('--fl', floor + 'px'); this.film.size(W, H); this.setWord(this.word, this.deep, true);
  }

  /** الكلمة الضخمة: تنقسم أسطر حتى تطلع بأكبر حجم ممكن */
  setWord(text, deep, again) {
    if (!text || (!again && text === this.word)) return; this.word = text; const { W, low, top, head, word, word2 } = this.box; if (!W) return;
    const room = deep ? word2 : word, wide = low ? W * 0.5 : Math.min(W, 1240) * (deep ? 0.86 : 0.92);
    this.pen.font = `900 100px ${getComputedStyle(this.wordEl).fontFamily}`; const ws = text.split(' '); let best = null;
    for (let k = 1; k <= Math.min(3, ws.length); k++) for (const L of splits(ws, k)) { const w = Math.max(...L.map((x) => this.pen.measureText(x).width)); const px = Math.min((wide / w) * 100, room / (k * 1.2)), min = Math.min(...L.map((x) => this.pen.measureText(x).width)); const score = px * (1 + 0.12 * (min / w)); if (!best || score > best.score) best = { px, L, score }; }
    const n = document.createElement('div'); Object.assign(n.style, { fontSize: best.px + 'px', top: (deep ? head + 4 : this.d ? top : (top + this.box.floor - room) / 2) + 'px', height: room + 'px', insetInline: low ? '7% 43%' : '0' });
    n.innerHTML = best.L.map((x, i) => `<span><b style="--i:${i}">${x}</b></span>`).join('');
    if (again || this.o.reduced) { this.wordEl.replaceChildren(n); return; }
    [...this.wordEl.children].forEach((x) => { x.className = 'out'; setTimeout(() => x.remove(), 260); }); n.className = 'in'; this.wordEl.append(n);
  }
  /** لون الخلفية، ولون الكلام الواضح فوقه */
  setPaint(bg, on, glow) {
    if (this.paint === bg) return; this.paint = bg; for (const el of [this.pin, $('.top')]) { el.style.setProperty('--bg', bg); el.style.setProperty('--on', on); }
    this.pin.style.setProperty('--glow', glow); $('meta[name=theme-color]').content = bg;
  }

  bindDrag() {
    const p = this.pin;
    p.addEventListener('pointerdown', (e) => { if (e.target.closest('button,a,input,nav') || !this.d || this.s > 0.06) return; this.drag = { x: e.clientX, pos: this.pos, on: false, t: performance.now(), id: e.pointerId }; });
    p.addEventListener('pointermove', (e) => {
      const g = this.drag; if (!g || e.pointerId !== g.id) return; const dx = e.clientX - g.x; if (!g.on && Math.abs(dx) > 7) { g.on = true; p.setPointerCapture(e.pointerId); }
      if (g.on) this.pos = clamp(g.pos - (this.rtl * dx) / (this.gap() * 1.05), -0.35, this.list.length - 0.65);
    });
    const end = (e) => {
      const g = this.drag; if (!g || e.pointerId !== g.id) return; this.drag = null;
      if (g.on) { const v = (this.pos - g.pos) / Math.max(60, performance.now() - g.t); this.go(Math.round(this.pos + clamp(v * 130, -0.6, 0.6))); return; }
      if (e.type === 'pointerup' && Math.abs(e.clientX - this.box.cx) > this.gap() * 0.6 && e.clientY > this.box.top + this.box.word) this.go(this.i + Math.sign(e.clientX - this.box.cx) * this.rtl); // لمسة على كوب جاره
    };
    p.addEventListener('pointerup', end); p.addEventListener('pointercancel', end);
  }
  gap() { return clamp(this.box.W * 0.44, 140, 340); }

  frame(now) {
    const { W, H, low, floor, floor2, cup, wordEnd, cx } = this.box; if (!W) return; const r = this.el.getBoundingClientRect(); if (r.bottom < 0) return;
    const dt = Math.min(0.05, (now - (this.prev || now)) / 1000); this.prev = now; const goal = this.o.reduced ? 0 : clamp(-r.top / Math.max(1, r.height - H)); if (goal > 0.004) this.film.full();
    this.s += (goal - this.s) * Math.min(1, dt * 12); if (Math.abs(goal - this.s) < 0.0004) this.s = goal; const s = this.s, d = this.d;
    if (!this.drag?.on) { const q = this.i - this.pos; this.pos = Math.abs(q) < 0.002 || this.o.reduced ? this.i : this.pos + q * Math.min(1, dt * 9); }
    this.bar.style.transform = `scaleX(${s})`; const shelf = 1 - ramp(s, 0.01, 0.07), deep = !!d && s > 0.05;
    if (deep !== this.wasDeep) { this.wasDeep = this.deep = deep; this.pin.classList.toggle('deep', deep); for (const id of ['#nav', '#soft', '#prev', '#next']) $(id).inert = deep; this.steps.inert = !deep; }
    if (shelf !== this.shelf) { this.shelf = shelf; this.pin.style.setProperty('--shelf', shelf.toFixed(3)); }
    if (!d) { this.setWord(this.o.soon(this.cat), false); this.setPaint(dusk('#c98a3a'), CREAM, '#c98a3a'); this.air.style.opacity = 0; return; }

    // القصة: الاسم، يقترب ويا الجملة، وبعدها كل مكوّن بكلمته ولونه، والنهاية بالاسم من جديد
    const n = d.parts.length, near = ease(ramp(s, 0.03, 0.17)) * (1 - ease(ramp(s, 0.28, 0.4))), q = ramp(s, A, Z) * n;
    const k = s >= A && s < Z ? Math.min(n - 1, Math.floor(q)) : -1, part = d.parts[k];
    this.setWord(s < 0.05 || s >= Z ? this.o.name(d) : part ? this.o.ing(part) : this.o.slogan(d), deep);
    if (deep) { const c = part ? ING[part].c : d.tint; this.setPaint(c, inkOn(c), '#ffffff'); } else this.setPaint(dusk(d.tint), CREAM, d.tint);
    if (k !== this.k) { this.k = k; [...this.steps.children].forEach((li, i) => { if (i === k) li.firstChild.setAttribute('aria-current', 'step'); else li.firstChild.removeAttribute('aria-current'); }); }

    const live = this.ready && Math.abs(this.pos - this.i) < 0.02 && !this.drag?.on, sway = this.o.reduced ? 0 : Math.sin(now / 1500);
    const D = ease(ramp(s, 0.28, 0.42)), h0 = cup * tall(d), split = this.bits.length; // D: ينتقل لوضع المكونات
    const roomy = (floor2 - wordEnd * 0.97) / h0, zDeep = split ? Math.min(0.62, roomy * 0.46) : Math.min(1.5, roomy, (W * 0.86) / (h0 * 0.62));
    const zMine = mix(1, zDeep, D) + near * 0.6, yMine = mix(mix(floor, floor2, D), wordEnd + 2 + h0 * (mix(1, zDeep, D) + 0.6), near);
    this.imgs.forEach((im, i) => {
      const o = (i - this.pos) * this.rtl, a = Math.abs(o), mine = i === this.i; if (a > 2.6 || (!mine && !shelf)) { im.style.visibility = 'hidden'; return; }
      im.style.visibility = mine && live ? 'hidden' : 'visible'; const small = 1 - Math.min(a, 2) * 0.25, x = Math.sign(o) * this.gap() * Math.pow(a, 0.86), y = (mine ? yMine : floor) - a * a * 9;
      const rot = o * 7 + (mine ? sway * 1.1 + Math.sin(ramp(s, 0.05, 0.4) * Math.PI) * -7 : 0);
      im.style.height = cup * tall(this.list[i]) + 'px'; im.style.transform = `translate(-50%,-100%) translate(${(cx + x).toFixed(1)}px,${y.toFixed(1)}px) rotate(${rot.toFixed(2)}deg) scale(${(small * (mine ? zMine : 1)).toFixed(4)})`;
      im.style.filter = a > 0.05 ? `brightness(${mix(1, 0.5, Math.min(1, a)).toFixed(2)})` : ''; im.style.opacity = mine ? 1 : low ? shelf * clamp(1 - a * 1.5) : shelf; im.style.zIndex = 9 - Math.round(a * 2);
    });
    // القطع الواقعية تطلع من فم الكوب وتترتب فوگه
    if (split) {
      const mouth = yMine - h0 * zMine, y0 = wordEnd + 6, slot = (mouth - y0) / split, w0 = Math.min(W * 0.92, 520);
      this.bits.forEach((b, i) => {
        const t = ease(ramp(q, i, i + 0.62)), side = i % 2 ? 1 : -1, w = Math.min(w0 * PIECES[d.parts[i]], slot * 1.75), y = mix(mouth + 20, y0 + slot * (i + 0.5), t);
        b.style.width = w + 'px'; b.style.opacity = ramp(t, 0, 0.18);
        b.style.transform = `translate(-50%,-50%) translate(${(cx + side * Math.min(W, 520) * 0.03 * t).toFixed(1)}px,${(y + sway * 4 * t).toFixed(1)}px) rotate(${((1 - t) * 50 + sway * 2 * side).toFixed(1)}deg) scale(${mix(0.3, 1, t).toFixed(3)})`;
      });
    }
    const m = this.film.m; this.canvas.style.visibility = live && m ? 'visible' : 'hidden';
    if (live && m) {
      const [cx0, cy0, cx1, cy1] = m.cup, full = cup / (cy1 - cy0), apart = ease(ramp(s, 0.3, 0.5)), p = ramp(s, 0.17, Z);
      // البداية: الكوب واگف بنفس مكان صورته. النهاية: المكونات تملي الشاشة جوّا الكلمة
      const h2 = Math.min((floor2 - wordEnd) / 0.74, (W * 1.3) / m.ratio), hs = full * (1 + near * 0.6), h = mix(hs, h2, apart), w = h * m.ratio;
      const y = mix(mix(floor - hs * cy1, wordEnd + 2 - hs * cy0, near), wordEnd - h2 * 0.035, apart), fr = this.o.reduced ? 0 : mix(2.5 + 2.5 * sway, p * (m.n - 1), ramp(s, 0.02, 0.17));
      this.film.draw(fr, { x: cx - w * mix((cx0 + cx1) / 2, 0.5, apart), y, w, h });
      const t = ramp(s, 0.92, 0.96); this.tags.style.opacity = t; if (t) [...this.tags.children].forEach((li, i) => this.film.place(li, FILMS[d.id].labels[i]));
    } else this.tags.style.opacity = 0;
    this.air.style.opacity = (0.35 + near * 0.65) * (1 - ramp(s, 0.32, 0.42)) * (Math.abs(this.pos - this.i) < 0.3 ? 1 : 0); this.air.style.left = cx + 'px'; this.air.style.top = (d.cat === 'hot' ? yMine - h0 * zMine : floor - cup) + 'px';
  }
}
function splits(ws, k) {
  if (k === 1) return [[ws.join(' ')]]; const out = [];
  for (let i = 1; i <= ws.length - k + 1; i++) for (const r of splits(ws.slice(i), k - 1)) out.push([ws.slice(0, i).join(' '), ...r]);
  return out;
}
