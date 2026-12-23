// المسرح: لقطة وحدة متواصلة. السحب يمين ويسار يبدّل المشروب، والنزول ينزّل الكاميرا ويقرّب الكوب ويطلع اللي جوّاه
import { ING, FOOD, inCat } from './data.js';
import { Film, hasFilm } from './film.js';
import { Turner } from './turn.js';
import { Scene } from './scene.js';
import { CREAM, dusk } from './color.js';

const $ = (s, r = document) => r.querySelector(s);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ramp = (x, a, b) => clamp((x - a) / (b - a));
const ease = (x) => x * x * (3 - 2 * x);
const out = (x) => 1 - (1 - x) ** 3;
const mix = (a, b, t) => a + (b - a) * t;
export const cupImg = (d) => `img/c/${d.id}.webp`;
// الأكواب القصيرة تنرسم أقصر حتى تبقى الأحجام منطقية جنب بعضها
const tall = (d) => (d.cat === 'coffee' ? 0.76 : d.cat === 'hot' ? 0.84 : 1);
const A = 0.36, Z = 0.88; // بين هاي النقطتين تطلع المكونات واحد واحد

export class Stage {
  /** o: { reduced, hook(), name(d), slogan(d), ing(id), step(name), change(d, cat) } */
  constructor(o) {
    Object.assign(this, { o, list: [], cat: '', i: 0, pos: 0, s: 0, word: '', land: 1, drag: null, deep: false, box: {}, imgs: [], geo: null, intro: null });
    this.el = $('#stage'); this.pin = $('#pin'); this.film = new Film(); this.turner = new Turner(); this.scene = new Scene($('#film'));
    for (const k of ['cups', 'steps', 'air', 'bar', 'cafe']) this[k] = $('#' + k);
    this.wordEl = $('#word'); this.pen = document.createElement('canvas').getContext('2d');
    new ResizeObserver(() => this.measure()).observe(this.pin); document.fonts?.addEventListener('loadingdone', () => this.measure());
    this.bindDrag(); const tick = (t) => { this.frame(t); requestAnimationFrame(tick); }; requestAnimationFrame(tick);
    this.steps.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) this.jump(A + ((Z - A) * (+b.dataset.k + 0.72)) / this.d.parts.length); });
  }
  get d() { return this.list[this.i]; }
  get rtl() { return document.documentElement.dir === 'rtl' ? -1 : 1; }

  /** الدخولية: مرة وحدة بكل زيارة، وأي لمسة تعبرها */
  enter() {
    if (this.o.reduced || !this.d) return; this.pin.classList.add('intro'); const I = this.intro = { u: 0, go: false, fast: false }; const skip = () => { I.fast = I.go = true; };
    for (const e of ['pointerdown', 'wheel', 'keydown', 'touchstart']) addEventListener(e, skip, { once: true, passive: true });
    Promise.race([Promise.all([this.scene.intro(), this.film.rest, ...[...this.cafe.querySelectorAll('img')].map((x) => x.decode().catch(() => {}))]).catch(() => {}), new Promise((r) => { setTimeout(r, 2600); })]).then(() => { I.go = true; });
  }
  /** يفتح صنف */
  open(cat, id) {
    this.cat = cat; this.list = inCat(cat); this.i = Math.max(0, this.list.findIndex((d) => d.id === id)); this.pos = this.i;
    this.cups.innerHTML = this.list.map((d) => `<img src="${cupImg(d)}" alt="" draggable="false" decoding="async">`).join(''); this.imgs = [...this.cups.children]; this.select();
  }
  /** يودّي لكوب معين، والكوب يطير من جوه لمكانه */
  show(d) { this.s = 0; this.land = 0; this.open(d.cat, d.id); }
  go(i) { const n = clamp(i, 0, this.list.length - 1); if (n === this.i) return; this.i = n; this.select(); }
  jump(s) { const r = this.el.getBoundingClientRect(); scrollTo({ top: scrollY + r.top + s * (r.height - this.box.H), behavior: this.o.reduced ? 'auto' : 'smooth' }); }
  select() {
    const d = this.d; this.geo = null;
    const n = d.parts.length; this.el.style.height = this.o.reduced ? '100svh' : `${250 + n * 75}svh`;
    this.relabel(); this.ready(d); this.o.change(d, this.cat); this.measure();
  }
  /** يجهّز الكوب للرسم ويقيس شكله الحقيقي */
  async ready(d) {
    const im = this.imgs[this.i];
    if (hasFilm(d.id)) { if (await this.film.load(d.id) && this.d === d) { const [x0, y0, x1, y1] = this.film.m.cup, r = this.film.m.ratio; this.geo = { film: true, c: (x0 + x1) / 2, w: 2 / (x1 - x0), y: (y0 + y1) / 2, r: ((x1 - x0) / 2) * r / (y1 - y0), ratio: r }; } return; }
    try { await im.decode(); } catch { return; } if (d.food) await this.turner.depth(); if (this.d !== d || !im.naturalWidth) return;
    if (d.food) { this.geo = this.turner.setFood(d.id, im, FOOD.indexOf(d)); this.measure(); return; }
    const g = this.turner.set(d.id, im), q = im.naturalWidth / im.naturalHeight; this.geo = { c: g.c, w: 1 / g.hw, y: 0.5, r: g.hw * q, ratio: q };
  }
  /** ارتفاع الصنف على الرف: الأكواب حسب قياسها، والأكل حسب عرضه حتى يبقى كله بالشاشة */
  size(i) { const d = this.list[i], { cup, W, H, wide, low } = this.box; if (!d.food) return cup * tall(d); const im = this.imgs[i], a = im?.naturalWidth ? im.naturalWidth / im.naturalHeight : 1.1; return Math.min(cup * (low ? 0.94 : H < 700 ? 1.04 : 0.84), (W * (wide ? 0.3 : low ? 0.34 : 0.7)) / a); }
  /** يكتب أسماء المكونات باللغة الحالية */
  relabel() {
    const d = this.d; this.word = ''; this.k = null; const nm = this.o.ing;
    this.steps.innerHTML = d.parts.map((p, k) => `<li><button type="button" data-k="${k}" style="--c:${ING[p].c}" aria-label="${this.o.step(nm(p))}"><i></i><span aria-hidden="true">${nm(p)}</span></button></li>`).join('');
  }

  measure() {
    const W = this.pin.clientWidth, H = this.pin.clientHeight; if (!W) return; const nav = $('#nav'), deck = $('#deck'), head = $('.top').offsetHeight, d = this.d;
    const top = nav.offsetTop + nav.offsetHeight + 2, floor = deck.offsetTop - 8, floor2 = deck.offsetTop + $('#cta').offsetTop - 14;
    const low = H < 520 && W > H, wide = !low && W >= 820 && W > H * 1.05; // low موبايل بالعرض، wide شاشة كبيرة: الكلام على الجهتين
    const word = low || wide ? floor - top : clamp(H * 0.185, 78, 230), word2 = low || wide ? floor2 - head : clamp(H * 0.2, 84, 240);
    this.box = { W, H, low, wide, top, head, floor, floor2, word, word2, cx: low ? W * (0.5 + 0.27 * this.rtl) : W / 2, wordEnd: head + 4 + (low || wide ? 10 : word2), cup: Math.max(low ? 90 : 120, Math.min(H * 0.62, floor - top - (low || wide ? 0 : word * 1.02))) };
    const q = W > H ? 1.25 : 960 / 2824, ch = Math.max(H * 1.5, (W * (W > H ? 1.04 : 1.1)) / q); // كتابة المحل عالحائط بـ 0.337 من ارتفاع صورة الشاشة و0.576 من صورة الموبايل، وتوگف جوّه الاسم
    this.cam = { h: ch, room: ch - H, y: clamp(ch * (W > H ? 0.337 : 0.576) - (low || wide ? top + H * 0.09 : top + word + H * 0.07), 0, ch - H), end: wide ? 0.06 : -0.16 }; if (this.cafe) { this.cafe.style.height = ch + 'px'; this.cafe.style.width = ch * q + 'px'; }
    this.scene.size(W, H); this.setWord(this.word, this.deep, true);
  }

  /** أكبر حجم ممكن للكلام داخل المساحة */
  fit(text, wide, room) {
    const ws = text.split(' '); let best = null;
    for (let k = 1; k <= Math.min(this.box.wide ? 4 : 3, ws.length); k++) for (const L of splits(ws, k)) { const m = L.map((x) => this.pen.measureText(x).width), w = Math.max(...m), px = Math.min((wide / w) * 100, room / (k * 1.2)), score = px * (1 + 0.12 * (Math.min(...m) / w)); if (!best || score > best.score) best = { px, L, score }; }
    return best;
  }
  /** الكلمة الضخمة. بالشاشة الكبيرة تنقسم على جهتي الكوب، وبالموبايل تنكتب فوگه */
  setWord(text, deep, again) {
    if (!text || (!again && text === this.word)) return; const alt = this.word && !again; this.word = text; const { W, H, low, wide, top, head, floor, floor2, word, word2, cup } = this.box, F = this.d.food; if (!W) return;
    this.pen.font = `900 100px ${getComputedStyle(this.wordEl).fontFamily}`; const n = document.createElement('div'), cols = [];
    if (wide) {
      const fw = F ? this.size(this.i) * (this.geo?.r ?? 0.55) : 0, half = deep ? (F ? Math.min((floor2 - head) * 0.82 * (this.geo?.r ?? 0.55), W * 0.155) * 1.2 : Math.min((floor2 - head) * 0.9, 900) * Math.max(0.25, this.geo?.r ?? 0) * 1.35) : F ? fw * 1.06 : cup * 0.36, w = Math.min(560, (deep ? W * 0.445 : F ? W * 0.45 : W * 0.41 - cup * 0.2) - half - W * 0.03), y = deep ? head : top, h = (deep ? floor2 : floor) - y, ws = text.split(' '), name = text === this.o.name(this.d) || text === this.o.hook();
      if (name && ws.length > 1) { let b = null; for (let k = 1; k < ws.length; k++) { const p = this.fit(ws.slice(0, k).join(' '), w, h * 0.6), q = this.fit(ws.slice(k).join(' '), w, h * 0.6), px = Math.min(p.px, q.px); if (!b || px > b.px) b = { px, p, q }; } cols.push([b.p.L, 0, b.px], [b.q.L, 1, b.px]); }
      else { if (alt) this.flip = !this.flip; const p = this.fit(text, w, h * 0.62); cols.push([p.L, this.flip ? 1 : 0, Math.min(p.px, H * 0.24)]); }
      for (const c of cols) { const start = c[1] === 0, left = start === (this.rtl > 0); Object.assign(c, { css: `left:${left ? W / 2 - half - w : W / 2 + half}px;width:${w}px;top:${y}px;height:${h}px` }); }
    } else {
      const room = deep ? word2 : word, ww = low ? W * 0.5 : Math.min(W, 1240) * (deep ? 0.88 : 0.92), p = this.fit(text, ww, low ? room * 0.84 : room), y = deep ? head + 4 : top;
      cols.push(Object.assign([p.L, 0, p.px], { css: low ? `left:${this.rtl > 0 ? W * 0.07 : W * 0.43}px;width:${W * 0.5}px;top:${y}px;height:${room}px` : `left:0;width:100%;top:${y}px;height:${room}px` }));
    }
    n.innerHTML = cols.map(([L, , px], c) => `<p style="font-size:${px}px;--i:${c};${cols[c].css}">${L.map((x) => `<span>${x}</span>`).join('')}</p>`).join('');
    if (again || this.o.reduced) { this.wordEl.replaceChildren(n); return; }
    [...this.wordEl.children].forEach((x) => { x.className = 'out'; setTimeout(() => x.remove(), 320); }); n.className = 'in'; this.wordEl.append(n);
  }
  setPaint(bg, glow) {
    if (this.paint === bg + glow) return; this.paint = bg + glow; for (const el of [this.pin, $('.top')]) { el.style.setProperty('--bg', bg); el.style.setProperty('--on', CREAM); }
    this.pin.style.setProperty('--glow', glow); $('meta[name=theme-color]').content = bg;
  }

  bindDrag() {
    const p = this.pin;
    p.addEventListener('pointerdown', (e) => { if (e.target.closest('button,a,input,nav') || this.intro || this.s > 0.06) return; this.drag = { x: e.clientX, pos: this.pos, on: false, t: performance.now(), id: e.pointerId }; });
    p.addEventListener('pointermove', (e) => {
      const g = this.drag; if (!g || e.pointerId !== g.id) return; const dx = e.clientX - g.x; if (!g.on && Math.abs(dx) > 7) { g.on = true; p.setPointerCapture(e.pointerId); }
      if (g.on) this.pos = clamp(g.pos - (this.rtl * dx) / (this.gap() * 1.05), -0.35, this.list.length - 0.65);
    });
    const end = (e) => {
      const g = this.drag; if (!g || e.pointerId !== g.id) return; this.drag = null;
      if (g.on) { const v = (this.pos - g.pos) / Math.max(60, performance.now() - g.t); this.go(Math.round(this.pos + clamp(v * 130, -0.6, 0.6))); return; }
      if (e.type === 'pointerup' && Math.abs(e.clientX - this.box.cx) > this.gap() * 0.6 && e.clientY > this.box.top + (this.box.wide ? 0 : this.box.word)) this.go(this.i + Math.sign(e.clientX - this.box.cx) * this.rtl); // لمسة على كوب جاره
    };
    p.addEventListener('pointerup', end); p.addEventListener('pointercancel', end);
  }
  /** موبايل بطيء؟ ننزل دقة الرسم خطوة خطوة حتى تبقى الحركة ناعمة. الصفحة المخفية ما تنحسب */
  pace(ms) {
    if (!ms || ms > 400 || document.hidden) return; const p = this.pc ??= { n: 0, t: 0 }; p.n++; p.t += ms; if (p.t < 1500 || p.n < 8) return;
    const avg = p.t / p.n, m = this.scene.max ?? Math.min(devicePixelRatio || 1, 2); this.pc = null; if (avg < 30 || m <= 1) return; this.scene.max = Math.max(1, m - 0.5); this.scene.size(this.box.W, this.box.H);
  }
  gap() { const { W, wide } = this.box, F = this.d.food; return wide ? W * (F ? 0.47 : 0.41) : clamp(W * (F ? 0.68 : 0.44), 140, F ? 520 : 340); }

  frame(now) {
    const { W, H, low, wide, floor, floor2, cup, wordEnd, head, cx } = this.box; if (!W) return; const r = this.el.getBoundingClientRect(); if (r.bottom < 0) return;
    const gap = now - (this.prev || now), dt = Math.min(0.05, gap / 1000); this.prev = now; this.pace(gap); const time = now / 1000, still = this.o.reduced, goal = still ? 0 : clamp(-r.top / Math.max(1, r.height - H));
    this.s += (goal - this.s) * Math.min(1, dt * 12); if (Math.abs(goal - this.s) < 0.0004) this.s = goal; const s = this.s, d = this.d;
    if (!this.drag?.on) { const q = this.i - this.pos; this.pos = Math.abs(q) < 0.002 || still ? this.i : this.pos + q * Math.min(1, dt * 9); }
    const I = this.intro; if (I) { if (goal > 0.01) I.fast = I.go = true; if (I.go) I.u += dt / (I.fast ? 0.7 : 3.6); if (I.u >= 1) { this.intro = null; this.pin.classList.remove('intro'); } }
    if (this.land < 1 && this.geo) this.land = still ? 1 : Math.min(1, this.land + dt / 0.95);
    const u = this.intro ? I.u : 1, shelf = (1 - ramp(s, 0.01, 0.07)) * ramp(u, 0.84, 1), deep = s > 0.05;
    this.bar.style.transform = `scaleX(${s})`;
    if (deep !== this.wasDeep) { this.wasDeep = this.deep = deep; this.pin.classList.toggle('deep', deep); for (const id of ['#nav', '#soft', '#prev', '#next']) $(id).inert = deep; this.steps.inert = !deep; }
    const end = !still && s > 0.93; if (end !== this.wasEnd) { this.wasEnd = end; this.pin.classList.toggle('end', end); $('#after').inert = !end; }
    if (shelf !== this.shelf) { this.shelf = shelf; this.pin.style.setProperty('--shelf', shelf.toFixed(3)); this.pin.style.setProperty('--in', ramp(u, 0.84, 1).toFixed(3)); }

    // القصة: الاسم، يقترب ويا الجملة، وبعدها كل مكوّن بكلمته ولونه، والنهاية بالاسم من جديد
    const near = ease(ramp(s, 0.03, 0.16)) * (1 - ease(ramp(s, 0.26, 0.38))), D = ease(ramp(s, 0.26, 0.4)), n = d.parts.length, q = ramp(s, A, Z) * n;
    const k = s >= A && s < Z ? Math.min(n - 1, Math.floor(q)) : -1, part = d.parts[k];
    // بالدخولية الكاميرا تنزل من الخشب للكتابة والطاولات، ومن ينزل الزبون التركيز ينتقل للكوب والمحل يصير ناعم وراه
    if (this.cafe) { const { room, y: base, end: to } = this.cam, y = clamp(mix(0, base, ease(ramp(u, 0, 0.78))) + H * to * (ease(s) * 0.5 + s * 0.5), 0, room), far = (low ? 0.85 : Math.max(ramp(s, 0.02, 0.2), 0.75 * (1 - ramp(u, 0.35, 0.85)))).toFixed(2);
      if (far !== this.farV) this.cafe.style.setProperty('--far', this.farV = far); const z = 1 + near * 0.16 + D * 0.05 + (1 - ease(ramp(u, 0, 0.8))) * 0.22, x = (this.pos - this.i) * this.rtl * -14; this.cafe.style.transform = `translate3d(calc(-50% + ${x.toFixed(1)}px),${(-y).toFixed(1)}px,0) scale(${z.toFixed(4)})`; this.cafe.style.transformOrigin = `50% ${(y + H * 0.5 * ease(ramp(u, 0, 0.8))).toFixed(0)}px`; }
    this.setWord(u < 0.72 ? this.o.hook() : s < 0.05 || s >= Z ? this.o.name(d) : part ? this.o.ing(part) : this.o.slogan(d), deep); this.setPaint(dusk(d.tint), part ? ING[part].c : d.tint);
    if (k !== this.k) { this.k = k; [...this.steps.children].forEach((li, i) => { if (i === k) li.firstChild.setAttribute('aria-current', 'step'); else li.firstChild.removeAttribute('aria-current'); }); }

    const live = !!this.geo, bob = still ? 0 : Math.sin(time * 1.15);
    this.imgs.forEach((im, i) => {
      const o = (i - this.pos) * this.rtl, a = Math.abs(o), mine = i === this.i; if (a > 2.6 || (mine ? live || u < 0.8 || this.land < 1 : !shelf)) { im.style.visibility = 'hidden'; return; }
      const h = this.size(i), x = Math.sign(o) * this.gap() * a ** 0.86 * (1 + (1 - ramp(u, 0.8, 1)) * 0.5), y = floor - a * a * 9 - 10 + (still ? 0 : Math.sin(time * 1.15 + i * 1.7) * 5);
      im.style.visibility = 'visible'; im.style.height = h + 'px'; im.style.transform = `translate(-50%,-100%) translate(${(cx + x).toFixed(1)}px,${y.toFixed(1)}px) rotate(${(o * 6).toFixed(2)}deg) scale(${(1 - Math.min(a, 2) * 0.25).toFixed(4)})`;
      im.style.filter = `brightness(${mix(1, 0.46, Math.min(1, a)).toFixed(2)})`; im.style.opacity = mine ? 1 : low ? shelf * clamp(1 - a * 1.5) : shelf; im.style.zIndex = 9 - Math.round(a * 2);
    });
    if (!live) { this.scene.clear(); return; }

    const g = this.geo, o = (this.i - this.pos) * this.rtl, off = Math.abs(o), F = d.food, h0 = this.size(this.i), y0 = wide ? head + 6 : wordEnd, room = floor2 - y0;
    const hD = Math.min(room * (wide ? 0.82 : 0.9), (W * (F ? (wide ? 0.155 : low ? 0.17 : 0.31) : wide ? 0.2 : g.r > 0.31 ? 0.24 : 0.262)) / g.r, 900), hN = F ? (wide ? hD * 1.16 : Math.max(hD * 1.42, h0 * 1.2)) : Math.max(hD * 1.5, h0 * 1.25), up = Math.min(out(ramp(u, 0.03, 0.5)), out(this.land));
    const h = mix(mix(h0, hD, D), hN, near) * (1 - Math.min(off, 1) * 0.25), hw = h * g.r;
    const y = mix(mix(floor - 10 - h0 / 2, y0 + room * (wide ? 0.5 : 0.54), D), y0 + 8 + (F ? Math.max(hN, room * 0.96) : hN + (wide ? 0 : hN * g.r * 0.26 + 12)) / 2, near) - off * off * 9 + bob * 5 + (1 - up) * H * 1.05, x = cx + Math.sign(o) * this.gap() * off ** 0.86 - (F && !wide && !low ? this.rtl * -W * 0.1 * ease(ramp(s, 0.88, 0.94)) : 0);
    const rot = still ? 0 : (Math.sin(time * 0.75) * 1.5 - near * 5 + D * Math.sin(q * 1.15) * 3.2 + o * 6 + (1 - up) * 26 - Math.sin(ramp(u, 0.3, 0.84) * Math.PI) * 5) * (Math.PI / 180);
    const spin = ramp(s, 0.05, 0.9), turn = still ? 0 : Math.sin(time * 0.6) * 0.1 * (1 - D * 0.5) - Math.sin(spin * TAU2) * 0.36 * (1 - ramp(s, 0.9, 1)) + clamp(o * 0.7, -0.36, 0.36) + Math.sin(ramp(u, 0.1, 0.8) * Math.PI * 2) * 0.34;
    // الأكل: يميل بدل ما يلف، والكيك الصيني يرجف مثل ما يرجف بالحقيقة
    const jt = time % 3.4, jig = F && !still ? { chinese_cake: 0.085, cheesecake_pistachio: 0.012, cheesecake_chocolate: 0.012, cheesecake_lotus: 0.012 }[d.id] ?? 0 : 0, jelly = jig * Math.sin(jt * 15) * Math.exp(-jt * 2.1), lean = clamp(turn * 0.62, -0.27, 0.27), nod = still ? 0 : Math.sin(time * 0.47) * 0.035 + near * 0.1 - Math.sin(spin * TAU2 * 1.5) * 0.07 * D;
    const wU = g.w, hU = g.w / g.ratio, draw = (c) => {
      if (!g.film) { c.drawImage(F ? this.turner.at(lean, nod, jelly) : this.turner.at(turn), -g.c * wU, -g.y * hU, wU, hU); return; }
      const f = still ? 0 : mix(2.2 + 2.2 * Math.sin(time * 0.6) + off * 10, 20, u < 1 ? 1 - ease(ramp(u, 0.12, 0.72)) : ease(ramp(s, 0.05, 0.86))), [a, b, m] = this.film.at(f); if (!a) return; c.drawImage(a, -g.c * wU, -g.y * hU, wU, hU); if (b && b !== a && m > 0.02) { const al = c.globalAlpha; c.globalAlpha = al * m; c.drawImage(b, -g.c * wU, -g.y * hU, wU, hU); c.globalAlpha = al; }
    };
    if (s > 0.004 && this.warmed !== d.id) { this.warmed = d.id; this.scene.warm(d.parts); }
    // البارد يطلع منه هوا بارد، والحار بخار: ورا الكوب، وفوك الدامبلنغ
    const hot = F || d.cat === 'hot', st = (F ? d.hot : true) && !still ? (F ? 0.8 + 0.12 * near : 0.8) * (1 - ramp(s, F ? 0.52 : 0.34, F ? 0.66 : 0.46)) * clamp(1 - off * 2.4) * ramp(u, 0.7, 1) : 0;
    const steam = hot && st > 0.01 ? F ? { a: st, y: 0.3, w: 2.1, h: 2.7 } : { a: st, back: true, y: -0.5 / g.r + 0.16, w: 1.5, h: 2.1 } : null;
    this.scene.draw({ steam, x, y, hw, top: 0.5 / g.r, rot, cup: draw, parts: d.parts, q: still ? 0 : q, s, spin: s * 5.2 + (still ? 0 : time * 0.12), time, rain: this.intro ? ramp(u, 0.03, 0.82) : 0, pour: this.intro ? Math.sin(ramp(u, 0.44, 0.94) * Math.PI) : 0 });
    this.air.style.opacity = hot ? 0 : (0.3 + near * 0.7) * (1 - ramp(s, 0.3, 0.42)) * (off < 0.3 ? 1 : 0) * ramp(u, 0.7, 1); this.air.style.left = cx + 'px'; this.air.style.top = y - h * 0.42 + 'px';
  }
}
const TAU2 = Math.PI * 2;
function splits(ws, k) {
  if (k === 1) return [[ws.join(' ')]]; const o = [];
  for (let i = 1; i <= ws.length - k + 1; i++) for (const r of splits(ws.slice(i), k - 1)) o.push([ws.slice(0, i).join(' '), ...r]);
  return o;
}
