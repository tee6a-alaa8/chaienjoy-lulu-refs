// المسرح: لقطة وحدة متواصلة. السحب يمين ويسار يبدّل الصنف والكوب يلف وهو جاي،
// والنزول يقرّب الكوب لحد ما ينترس الشاشة ويلف لفّة كاملة، وبعدها يبعد وتطلع مكوناته وحدة وحدة.
import { ING, byId, shelfOf, secOf, keyOf, pic } from './data.js';
import { GL, P, meta } from './gl.js';
import { Scene } from './scene.js';
import { CREAM, dusk } from './color.js';
import { v } from './rev.js';

const $ = (s, r = document) => r.querySelector(s);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ramp = (x, a, b) => clamp((x - a) / (b - a));
const ease = (x) => x * x * (3 - 2 * x);
const soft = (x) => x * x * x * (x * (x * 6 - 15) + 10); // تبدي وتوگف بهدوء مثل حركة كاميرا
const out = (x) => 1 - (1 - x) ** 3;
const mix = (a, b, t) => a + (b - a) * t;
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
export const cupImg = (d) => v(`img/c/${pic(d)}.webp`);
export const thumb = (d) => v(`img/t/${pic(d)}.webp`);
const KEYS = Object.keys(ING);
/** صورة المكوّن الصغيرة من i/th.webp */
export const ingPic = (p) => { const i = KEYS.indexOf(p); return `--x:${(((i % 8) / 7) * 100).toFixed(2)}%;--y:${((((i / 8) | 0) / (Math.ceil(KEYS.length / 8) - 1)) * 100).toFixed(2)}%`; };
// الأكواب القصيرة تنرسم أقصر حتى تبقى الأحجام منطقية جنب بعضها
// الأصغر سعة أصغر على الشاشة: إسبريسو 100، قهوة 350، كبير 520. والإسبريسو بنسبته الحقيقية من كوب القهوة
const tall = (d) => (d.cat === 'coffee' ? 0.76 : d.cat === 'hot' ? (d.cup === 'big' ? 0.94 : 0.8) * (d.mini ? 0.614 : 1) : d.cup === 'xl' ? 1.1 : 1);
// القصة بالشاشات: يوصل الكوب گريب، يخلص اللف، تبدي المكونات، وكل مكوّن شگد ياخذ
const NEAR = 1, HOLD = 2.2, OPEN = 2.75, STEP = 0.74, TAIL = 0.8;
// فم الكوب بالصورة ثابت، فاللفّة الكاملة تصير والكاميرا نازلة على جسمه. هذني فمهم يبقى بالشاشة (أقصر، أو بيهم قطع واگفة فوگ)، فيتمايلون بدل ما يلفون
const SWAY = new Set(['americano', 'bubble_latte', 'chocolate_latte', 'matcha_latte', 'spanish_latte', 'corn_milk', 'hot_chocolate', 'caramel_ginger_milk_tea', 'hot_bubble_milk_tea', 'hot_caramel_bubble_milk', 'hot_caramel_bubble_coffee', 'hot_bubble_milk_tea_xl', 'hot_bubble_latte']);
// الحلويات مجسّمة من صورها (img/m)، فتدور دورة كاملة. الدامبلنغ صحنه يبقى قطعة وحدة
const SOLID = (d) => d.food && d.cat !== 'dumplings';
// هذني ظهرهم مو مبين بصورتهم، فيتمايلون يمين ويسار بدل اللفّة الكاملة ويبقى وجههم الحقيقي گدام الزبون
// الرقم أقصى لفّة لكل جهة. القالب المقصوص والبيتزا كوكيز تبقى قصتهم گدام الزبون
const PEEK = { london_cake: 0.4, blueberry_cake: 0.34, chinese_cake: 0.46, pizza_cookie: 0.46, san_sebastian: 0.85, butter_cookies: 0.95 };
const peekTurn = (d, v) => (PEEK[d.id] ? PEEK[d.id] * Math.tanh(v / PEEK[d.id]) : v);
const COLD = (d) => !d.food && d.cat !== 'hot' && d.cat !== 'hot_milk_tea';

export class Stage {
  /** o: { reduced, hook(), name(d), slogan(d), ing(id), step(name), change(d, cat), play(on) } */
  constructor(o) {
    Object.assign(this, { o, list: [], i: 0, pos: 0, p: 0, word: '', land: 1, big: 0, bigV: 0, drag: null, box: {}, intro: null, spin: 0, temp: {}, turn: null, gust: 0 });
    this.el = $('#stage'); this.pin = $('#pin'); this.gl = new GL($('#film')); this.scene = new Scene(this.gl);
    for (const k of ['steps', 'cafe', 'veil', 'fill', 'knob', 'flat']) this[k] = $('#' + k);
    this.wordEl = $('#word'); this.pen = document.createElement('canvas').getContext('2d');
    new ResizeObserver(() => this.measure()).observe(this.pin); document.fonts?.addEventListener('loadingdone', () => this.measure());
    this.bindDrag(); const tick = (t) => { requestAnimationFrame(tick); this.frame(t); }; requestAnimationFrame(tick);
    this.steps.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) this.jump(+b.dataset.k < 0 ? NEAR + 0.5 : OPEN + STEP * (+b.dataset.k + 0.74)); });
  }
  get d() { return this.item(this.i); }
  get cat() { return secOf(this.list[this.i]); }
  /** المكان على الرف واحد للمشروب، والكوب اللي مبين بيه بارد لو ساخن حسب اختيار الزبون */
  item(i) { const s = this.list[i]; return s && (this.temp[s.id] ?? s); }
  get rtl() { return document.documentElement.dir === 'rtl' ? -1 : 1; }
  get tail() { return OPEN + STEP * this.d.parts.length; }
  get last() { return this.tail + TAIL; }

  /** الدخولية: مرة وحدة بكل زيارة، وأي لمسة تعبرها */
  enter() {
    if (this.o.reduced || !this.d || !this.gl.ok) return; this.pin.classList.add('intro'); const I = this.intro = { u: 0, go: false, fast: false }; const skip = () => { I.fast = I.go = true; };
    for (const e of ['pointerdown', 'wheel', 'keydown', 'touchstart']) addEventListener(e, skip, { once: true, passive: true });
    Promise.race([Promise.all([this.scene.intro(), this.gl.tex('c/' + pic(this.d)).ready, ...[...this.cafe.querySelectorAll('img')].map((x) => x.decode().catch(() => {}))]).catch(() => {}), new Promise((r) => { setTimeout(r, 3200); })]).then(() => { I.go = true; });
  }
  open(cat, id) {
    const l = shelfOf(cat), at = (f) => l.findIndex(f), i = Math.max(0, id ? at((d) => keyOf(d) === id || d.id === id || d.twin === id) : at((d) => secOf(d) === cat)); this.turn = null; if (id && l[i].twin) this.temp[l[i].id] = byId[id]; if (!id && keyOf(l[0]) === (this.d && keyOf(this.list[0]))) { this.go(i); return; } // نفس الرف: يسحب لمكانه
    this.list = l; this.i = this.pos = i; this.select();
  }
  /** يودّي لصنف معين، والصنف يطير من جوه لمكانه */
  show(d) { this.stop(); this.p = 0; this.land = 0; this.open(secOf(d), keyOf(d)); }
  go(i) { const n = clamp(i, 0, this.list.length - 1); if (n === this.i) return; const far = n - this.pos; if (Math.abs(far) > 1.6) this.pos = n - Math.sign(far) * 1.6; this.i = n; this.turn = null; this.select(); } // البعيد يجي بسحبة قصيرة، ما يمر على كل اللي بالنص
  top() { return scrollY + this.el.getBoundingClientRect().top; }
  jump(p) { this.stop(); scrollTo({ top: this.top() + p * this.box.H, behavior: this.o.reduced ? 'auto' : 'smooth' }); }
  /** يعرض القصة كلها لحاله بسرعة هادية، وأي لمسة توگفه */
  play() {
    if (this.run) { this.stop(); return; } const R = this.run = { y: scrollY, end: this.top() + this.last * this.box.H }; if (R.end - R.y < 40) R.y = this.top(); this.o.play(true);
    R.stop = (e) => { if (!e.target?.closest?.('#hint')) this.stop(); }; for (const e of ['pointerdown', 'wheel', 'touchstart', 'keydown']) addEventListener(e, R.stop, { passive: true });
  }
  stop() { const R = this.run; if (!R) return; this.run = null; for (const e of ['pointerdown', 'wheel', 'touchstart', 'keydown']) removeEventListener(e, R.stop); this.o.play(false); }
  select() {
    const d = this.d; this.el.style.height = this.o.reduced ? '100svh' : `${Math.round((this.last + 1) * 100)}svh`;
    if (d.xlImg) for (const x of ['c/', 'k/']) { this.gl.tex(x + d.xlImg); this.gl.tex(x + d.id); } // الكوبين جاهزين قبل ما يختار الحجم
    this.flat.src = cupImg({ id: this.id(d) }); this.flat.hidden = this.gl.ok; for (const k of [this.i, this.i + 1, this.i - 1]) { const e = this.item(k); if (!e) continue; this.gl.tex('c/' + this.id(e)); if (!e.food) this.gl.tex('k/' + this.id(e)); else if (SOLID(e)) this.gl.mesh?.(pic(e)); }
    this.relabel(); this.o.change(d, this.cat); this.measure(); this.paint(dusk(d.tint));
  }
  /** بارد ↔ ساخن: نفس المشروب ونفس المكان، والكوب يلف ويطلع من الجهة الثانية بشكله الجديد. xl: الحجم المختار يبقى */
  swap(id, xl) {
    const a = this.d, b = byId[id]; if (!b || a.twin !== b.id) return; const from = this.id(a); this.temp[this.list[this.i].id] = b;
    if (this.xlOf === a || this.xlOf === b) this.xlOf = null; if (xl && b.xlImg) this.xlOf = b; this.turn = this.o.reduced || !this.gl.ok ? null : { id: from, d: a, t: 0 }; this.gust = 1; this.select();
  }
  /** الحجم «كبير جداً» يكبر الكوب نفسه على المسرح. وإذا إله كوب خاص بالمحل، يطير هو ويوقف مكانه */
  grow(on) { const d = this.d, x = this.xlOf; this.big = on ? 1 : 0; if (!d?.xlImg) return; this.xlOf = on ? d : x === d ? null : x; if (this.xlOf !== x) { this.land = 0; const s = { id: this.id(d) }, r = $('img', this.steps); this.flat.src = cupImg(s); if (r) r.src = thumb(s); } }
  /** صورة الصنف هسه: المشروب اللي اختار الزبون حجمه الكبير جداً يبقى بكوبه حتى من يمر على غيره */
  id(d) { return d === this.xlOf ? d.xlImg : pic(d); }
  /** مكان الصنف على الشاشة، حتى يطير منه للسلة */
  getBoundingClientRect() { const { x, y, w, h } = this.at ?? { x: 0, y: 0, w: 0, h: 0 }; return new DOMRect(x - w / 2, y - h / 2, w, h); }
  /** نسب الصنف: q العرض÷الارتفاع، r نص عرض الجسم÷الارتفاع */
  shape(d) { if (!d.food) { const m = meta(this.id(d)); return { q: m.q, r: m.hw }; } const t = this.gl.T['c/' + pic(d)], q = t?.w ? t.w / t.h : 1.15; return { q, r: q / 2 }; }
  /** ارتفاع الصنف على الرف: الأكواب حسب قياسها، والأكل حسب عرضه حتى يبقى كله بالشاشة */
  size(d) { const { cup, W, H, wide, low } = this.box; return d.food ? Math.min(cup * (low ? 0.94 : H < 700 ? 1.04 : 0.86), (W * (wide ? 0.32 : low ? 0.34 : 0.78)) / this.shape(d).q) : (cup * tall(d)) / (low ? 1.1 : 1); } // بالعرض المكان ضيّق: أكبر كوب (650 مل) هو القياس، حتى ما يغطي أسماء الأقسام
  /** مجسّم الحلوى إذا وصل. v من 0 لـ 1 حتى تبدي حركته بهدوء من نفس وگفة الصورة */
  solid(d, dt) { const m = SOLID(d) ? this.gl.mesh(pic(d)) : null; if (m) m.v = Math.min(1, (m.v ?? 0) + dt / 0.9); return m; }
  /** خط السكرول: الكوب أول، وبعده كل مكوّن بصورته */
  relabel() {
    const d = this.d, n = d.parts.length; this.word = ''; this.k = null; const nm = this.o.ing, li = (k, name, pic, y) => `<li style="top:${y}%"><button type="button" data-k="${k}" aria-label="${this.o.step(name)}">${pic}<span aria-hidden="true">${name}</span></button></li>`;
    this.steps.innerHTML = li(-1, this.o.name(d), `<img src="${thumb({ id: this.id(d) })}" alt="">`, 0) + d.parts.map((p, k) => li(k, nm(p), `<i style="${ingPic(p)}"></i>`, ((k + 1) / n) * 100)).join('');
  }

  measure() {
    const W = this.pin.clientWidth, H = this.pin.clientHeight; if (!W || !this.d) return; const nav = $('#nav'), deck = $('#deck'), head = $('.top').offsetHeight;
    const top = nav.offsetTop + nav.offsetHeight + 2, floor = deck.offsetTop - 8, sz = [$('#temps'), $('#sizes'), $('#cta')].find((x) => !x.hidden), floor2 = deck.offsetTop + sz.offsetTop - 14;
    const low = H < 520 && W > H, wide = !low && W >= 820 && W > H * 1.05; // low موبايل بالعرض، wide شاشة كبيرة: الكلام على الجهتين
    const word = low || wide ? floor - top : clamp(H * 0.17, 70, 220), word2 = low || wide ? floor2 - head : clamp(H * 0.19, 80, 240);
    this.box = { W, H, low, wide, top, head, floor, floor2, word, word2, cx: low ? W * (0.5 + 0.27 * this.rtl) : W / 2, wordEnd: head + 4 + (low || wide ? 10 : word2), cup: Math.max(low ? 90 : 120, Math.min(H * 0.62, floor - top - (low || wide ? 0 : word * 0.97))) };
    const q = W > H ? 1.25 : 960 / 2824, ch = Math.max(H * 1.5, (W * (W > H ? 1.04 : 1.1)) / q); // كتابة المحل عالحائط بـ 0.337 من ارتفاع صورة الشاشة و0.576 من صورة الموبايل، وتوگف جوّه الاسم
    this.cam = { h: ch, room: ch - H, y: clamp(ch * (W > H ? 0.337 : 0.576) - (low || wide ? top + H * 0.09 : top + word + H * 0.07), 0, ch - H), end: wide ? 0.06 : -0.16 }; this.cafe.style.height = ch + 'px'; this.cafe.style.width = ch * q + 'px';
    { const y = this.box.wordEnd + 40, r = this.el.querySelector('.rail').style; r.top = wide || low ? '' : y + 'px'; r.height = wide || low ? '' : Math.min(H * 0.44, floor2 - y - 30) + 'px'; this.railH = this.steps.offsetHeight; this.rail = -1; } this.pin.style.setProperty('--mid', `${Math.round(floor - 10 - this.box.cup / 2)}px`); this.gl.size(W, H, Math.min(devicePixelRatio || 1, this.max ?? (W < 600 ? 2.5 : 2))); this.setWord(this.word, this.wmode, true);
  }

  /** أكبر حجم ممكن للكلام داخل المساحة */
  fit(text, wide, room, lines = this.box.wide ? 4 : 3) {
    const ws = text.split(' '); let best = null;
    for (let k = 1; k <= Math.min(lines, ws.length); k++) for (const L of splits(ws, k)) { const m = L.map((x) => this.pen.measureText(x).width), w = Math.max(...m), px = Math.min((wide / w) * 100, room / (k * 1.2)), score = px * (1 + 0.12 * (Math.min(...m) / w)); if (!best || score > best.score) best = { px, L, score }; }
    return best;
  }
  /** الكلمة الضخمة. shelf فوگ الكوب، near مثل كلام الأفلام گدام الكوب القريب، deep اسم المكوّن فوگ. وبالشاشة الكبيرة على الجهتين */
  setWord(text, mode, again) {
    if (!text || (!again && text === this.word && mode === this.wmode)) return; const alt = this.word && !again; this.word = text; this.wmode = mode; const { W, H, low, wide, top, head, floor, floor2, word, word2, cup } = this.box, d = this.d, F = d.food, deep = mode !== 'shelf', near = mode === 'near', r = this.shape(d).r; if (!W) return;
    this.pen.font = `900 100px ${getComputedStyle(this.wordEl).fontFamily}`; const n = document.createElement('div'), cols = [];
    if (wide) {
      const fw = F ? this.size(d) * r : 0, half = near ? Math.min(H * (F ? 0.92 : 1.22) * r, W * 0.24) : deep ? (F ? Math.min((floor2 - head) * 0.82 * r, W * 0.155) * 1.2 : Math.min((floor2 - head) * 0.9, 900) * Math.max(0.25, r) * 1.35) : F ? fw * 1.06 : cup * 0.36, w = Math.min(560, (deep ? W * 0.445 : F ? W * 0.45 : W * 0.41 - cup * 0.2) - half - W * 0.03), y = deep ? head : top, h = (deep ? floor2 : floor) - y, ws = text.split(' '), name = text === this.o.name(d) || text === this.o.hook();
      if ((name || near) && ws.length > 1) { let b = null; for (let k = 1; k < ws.length; k++) { const p = this.fit(ws.slice(0, k).join(' '), w, h * 0.6), q = this.fit(ws.slice(k).join(' '), w, h * 0.6), px = Math.min(p.px, q.px); if (!b || px > b.px) b = { px, p, q }; } cols.push([b.p.L, 0, b.px], [b.q.L, 1, b.px]); }
      else { if (alt) this.flip = !this.flip; const p = this.fit(text, w, h * 0.62); cols.push([p.L, this.flip ? 1 : 0, Math.min(p.px, H * 0.24)]); }
      for (const c of cols) { const start = c[1] === 0, left = start === (this.rtl > 0); Object.assign(c, { css: `left:${left ? W / 2 - half - w : W / 2 + half}px;width:${w}px;top:${y}px;height:${h}px` }); }
    } else {
      const room = near && !low ? H * 0.17 : deep ? word2 : F && !low ? clamp(floor - 10 - this.size(d) * 0.95 - top, word * 0.66, word) : word, ww = low ? W * 0.5 : near ? Math.min(W - 136, 900) : Math.min(W, 1240) * (deep ? 0.88 : 0.92), p = this.fit(text, ww, low ? room * 0.84 : room, near && !low ? 2 : 3), y = near && !low ? floor2 - room - 12 : deep ? head + 4 : top;
      cols.push(Object.assign([p.L, 0, p.px * (!low ? 1 : p.L.length > 2 ? 0.86 : p.L.length > 1 ? 0.9 : 1)], { css: low ? `left:${this.rtl > 0 ? W * 0.07 : W * 0.43}px;width:${W * 0.5}px;top:${y}px;height:${room}px` : `left:0;width:100%;top:${y}px;height:${room}px` }));
    }
    n.innerHTML = cols.map(([L, , px], c) => `<p style="font-size:${px}px;--i:${c};${cols[c].css}">${L.map((x) => `<span>${x}</span>`).join('')}</p>`).join(''); const cls = near || wide || low ? ' front' : ''; n.className = cls;
    if (again || this.o.reduced) { this.wordEl.replaceChildren(n); return; }
    [...this.wordEl.children].forEach((x) => { x.classList.remove('in'); x.classList.add('out'); setTimeout(() => x.remove(), 300); }); n.className = 'in' + cls; this.wordEl.append(n);
  }
  paint(bg) { if (this.bg === bg) return; this.bg = bg; for (const el of [this.pin, $('.top')]) { el.style.setProperty('--bg', bg); el.style.setProperty('--on', CREAM); } $('meta[name=theme-color]').content = bg; }

  bindDrag() {
    const p = this.pin;
    p.addEventListener('pointerdown', (e) => { if (e.target.closest('button,a,input,nav,.strip') || this.intro || this.p > 0.25) return; this.drag = { x: e.clientX, pos: this.pos, on: false, t: performance.now(), id: e.pointerId }; });
    p.addEventListener('pointermove', (e) => {
      const g = this.drag; if (!g || e.pointerId !== g.id) return; const dx = e.clientX - g.x; if (!g.on && Math.abs(dx) > 7) { g.on = true; g.x = e.clientX; p.setPointerCapture(e.pointerId); return; }
      if (g.on) this.pos = clamp(g.pos - (this.rtl * dx) / (this.gap() * 1.05), -0.35, this.list.length - 0.65);
    });
    const end = (e) => {
      const g = this.drag; if (!g || e.pointerId !== g.id) return; this.drag = null;
      if (g.on) { const v = (this.pos - g.pos) / Math.max(60, performance.now() - g.t); this.go(Math.round(this.pos + clamp(v * 150, -0.6, 0.6))); return; }
      if (e.type === 'pointerup' && Math.abs(e.clientX - this.box.cx) > this.gap() * 0.6 && e.clientY > this.box.top + (this.box.wide ? 0 : this.box.word)) this.go(this.i + Math.sign(e.clientX - this.box.cx) * this.rtl); // لمسة على كوب جاره
    };
    p.addEventListener('pointerup', end); p.addEventListener('pointercancel', end);
  }
  /** موبايل بطيء؟ ننزل دقة الرسم خطوة خطوة حتى تبقى الحركة ناعمة. الصفحة المخفية ما تنحسب */
  pace(ms) {
    if (!ms || ms > 400 || document.hidden) return; const c = this.pc ??= { n: 0, t: 0 }; c.n++; c.t += ms; if (c.t < 1200 || c.n < 8) return;
    const avg = c.t / c.n, m = this.gl.k; this.pc = null; if (avg < 24 || m <= 1) return; this.max = Math.max(1, m - 0.5); this.gl.size(this.box.W, this.box.H, this.max);
  }
  gap() { const { W, wide } = this.box, F = this.d.food; return wide ? W * (F ? 0.47 : 0.41) : clamp(W * (F ? 0.8 : 0.46), 150, F ? 560 : 340); }

  frame(now) {
    const { W, H, low, wide, floor, floor2, cup, wordEnd, head, cx } = this.box; if (!W) return; const ms = now - (this.prev || now), dt = Math.min(0.05, ms / 1000); this.prev = now;
    const R = this.run; if (R) { R.y += dt * H * 0.46; scrollTo({ top: R.y, behavior: 'instant' }); if (R.y >= R.end) this.stop(); }
    const r = this.el.getBoundingClientRect(); if (r.bottom < 0) return; this.pace(ms); const time = now / 1000, still = this.o.reduced, d = this.d, n = d.parts.length, tail = this.tail, goal = still ? 0 : clamp(-r.top / H, 0, this.last);
    this.p += (goal - this.p) * (1 - Math.exp(-dt * 9)); if (Math.abs(goal - this.p) < 0.0006) this.p = goal; const p = this.p;
    if (!this.drag?.on) { const q = this.i - this.pos; this.pos = Math.abs(q) < 0.0015 || still ? this.i : this.pos + q * (1 - Math.exp(-dt * 7.5)); }
    const I = this.intro; if (I) { if (goal > 0.03) I.fast = I.go = true; if (I.go) I.u += dt / (I.fast ? 0.7 : 3.6); if (I.u >= 1) { this.intro = null; this.pin.classList.remove('intro'); } }
    const F = d.food, id = this.id(d), ready = this.gl.tex('c/' + id).ok, T = this.turn; if (T && ready && (this.gl.tex('k/' + id).ok || (T.w = (T.w ?? 0) + dt) > 0.5)) { T.t = Math.min(1, T.t + dt / 1.05); if (T.t >= 1) this.turn = null; } this.gust = Math.max(0, this.gust - dt / 2); if (this.land < 1 && ready) this.land = still ? 1 : Math.min(1, this.land + dt / 0.95);
    const u = this.intro ? I.u : 1, shelf = (1 - ramp(p, 0.04, 0.26)) * ramp(u, 0.84, 1), deep = p > 0.18;
    if (deep !== this.deep) { this.deep = deep; this.pin.classList.toggle('deep', deep); for (const id of ['#nav', '#soft']) $(id).inert = deep; this.steps.inert = !deep; }
    const end = !still && p > tail + TAIL * 0.35; if (end !== this.wasEnd) { this.wasEnd = end; this.pin.classList.toggle('end', end); $('#after').inert = !end; }
    if (shelf !== this.shelf) { this.shelf = shelf; for (const el of this.fades ??= this.pin.querySelectorAll('.nav,.arr,.soft,.hint')) el.style.opacity = shelf.toFixed(3); if (this.intro || !this.inDone) { this.inDone = !this.intro; this.pin.style.setProperty('--in', ramp(u, 0.84, 1).toFixed(3)); } }

    // القصة: الاسم، يقترب ويلف ويا الجملة، وبعدها كل مكوّن بكلمته ولونه، والنهاية بالاسم من جديد
    const near = soft(ramp(p, 0.08, NEAR)) * (1 - soft(ramp(p, HOLD - 0.1, OPEN - 0.04))), D = ease(ramp(p, HOLD - 0.1, OPEN)), q = ramp(p, OPEN, tail) * n, k = p >= OPEN && p < tail ? Math.min(n - 1, Math.floor(q)) : -1, part = d.parts[k];
    const railX = p < OPEN ? ramp(p, 0.3, OPEN) : Math.min(n, 1 + q), rail = railX / n; if (Math.abs(rail - (this.rail ?? -1)) > 0.0005) { this.rail = rail; this.fill.style.transform = `scaleY(${rail.toFixed(4)})`; this.knob.style.transform = `translate3d(0,${(rail * this.railH).toFixed(1)}px,0)`; }
    const veil = (wide || low ? 0 : near).toFixed(2); if (veil !== this.veilV) this.veil.style.opacity = this.veilV = veil;
    // بالدخولية الكاميرا تنزل من الخشب للكتابة والطاولات، ومن ينزل الزبون التركيز ينتقل للكوب والمحل يصير ناعم وراه
    { const { room, y: base, end: to } = this.cam, s = ramp(p, 0, this.last), y = clamp(mix(0, base, ease(ramp(u, 0, 0.78))) + H * to * (ease(s) * 0.5 + s * 0.5), 0, room), far = (low ? 0.85 : Math.max(ramp(p, 0.06, 0.7), 0.75 * (1 - ramp(u, 0.35, 0.85)))).toFixed(2);
      if (far !== this.farV) this.cafe.style.setProperty('--far', this.farV = far); const z = 1 + near * 0.14 + D * 0.05 + (1 - ease(ramp(u, 0, 0.8))) * 0.22, x = (this.pos - this.i) * this.rtl * -14; this.cafe.style.transform = `translate3d(calc(-50% + ${x.toFixed(1)}px),${(-y).toFixed(1)}px,0) scale(${z.toFixed(4)})`; this.cafe.style.transformOrigin = `50% ${(y + H * 0.5 * ease(ramp(u, 0, 0.8))).toFixed(0)}px`; }
    const mode = p < 0.2 || (p >= tail && !part) ? 'shelf' : part || p >= OPEN - 0.17 ? 'deep' : 'near'; this.setWord(u < 0.72 ? this.o.hook() : p < 0.2 || p >= tail ? this.o.name(d) : part ? this.o.ing(part) : p >= OPEN - 0.17 ? (d.parts[0] ? this.o.ing(d.parts[0]) : this.o.name(d)) : this.o.slogan(d), mode === 'shelf' && p >= tail ? 'deep' : mode);
    if (k !== this.k) { this.k = k; [...this.steps.children].forEach((li, i) => { const b = li.firstChild; if (i === k + 1 && p < tail) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); li.classList.toggle('done', i <= k); }); }

    const gl = this.gl; if (!gl.ok) { this.plain(near, D, shelf, u); return; } const busy = !!this.drag?.on || !!this.run || !!this.intro?.go || this.land < 1 || !!T || Math.abs(goal - p) > 0.002 || Math.abs(this.i - this.pos) > 0.002; this.idle = busy ? 0 : (this.idle ?? 0) + dt; gl.calm = this.idle > 0.12; gl.begin();
    const bob = still ? 0 : Math.sin(time * 1.15), gap = this.gap();
    // الجيران على الرف: يلفون وهم يتحركون، ويغمقون من يبعدون
    if (shelf > 0) for (let i = Math.max(0, Math.ceil(this.pos - 2.6)); i <= Math.min(this.list.length - 1, this.pos + 2.6); i++) {
      if (i === this.i) continue; const e = this.item(i), o = (i - this.pos) * this.rtl, a = Math.abs(o), h = this.size(e) * (1 - Math.min(a, 2) * 0.25), x = cx + Math.sign(o) * gap * a ** 0.86 * (1 + (1 - ramp(u, 0.8, 1)) * 0.5), y = floor - a * a * 9 - 10 + (still ? 0 : Math.sin(time * 1.15 + i * 1.7) * 5) - h / 2, dim = mix(1, 0.44, Math.min(1, a)), al = low ? shelf * clamp(1 - a * 1.5) : shelf;
      const m = this.solid(e, dt);
      if (m) gl.cake(pic(e), x, y, h * this.shape(e).q, o * 0.05, { turn: still ? 0 : peekTurn(e, Math.sin(time * 0.5 + i * 1.7) * 0.2 - clamp(o * 0.75, -1.1, 1.1)) * m.v, dim, al }); else if (e.food) gl.food(pic(e), x, y, h * this.shape(e).q, o * 0.07, { a: clamp(o * 0.25, -0.2, 0.2), dim, al }); else gl.cup(this.id(e), x, y, h, o * 0.08, { a: clamp(-o * 0.6, -0.9, 0.9), dim, al });
    }
    if (!ready && !T) { gl.end(); return; }

    const tc = T ? ease(T.t) : 1, tm = T ? meta(T.id) : null, g1 = this.shape(d), g = T ? { q: mix(tm.q, g1.q, tc), r: mix(tm.hw, g1.r, tc) } : g1, o = (this.i - this.pos) * this.rtl, off = Math.abs(o), h0 = T ? mix(this.size(T.d), this.size(d), tc) : this.size(d), y0 = wide ? head + 6 : wordEnd, room = floor2 - y0;
    const hD = Math.min(room * (wide ? 0.82 : 0.9), (W * (F ? (wide ? 0.155 : low ? 0.17 : 0.33) : wide ? 0.2 : g.r > 0.31 ? 0.25 : 0.27)) / g.r, 900);
    const M = this.solid(d, dt), S = M ? { w: M.x[1] - M.x[0], h: M.x[3] - M.x[2], x: (M.x[0] + M.x[1]) / 2, y: (M.x[2] + M.x[3]) / 2 } : null; // المجسّم يحتاج مكان للفّته كلها
    const hN = S ? Math.min(((wide ? 0.5 : low ? 0.5 : 1) * W) / S.w, ((wide || low ? 0.84 : 0.66) * H) / S.h) / g.q : F ? (wide ? H * 0.92 : low ? H * 1.1 : (W * 1.22) / g.q) : wide || low ? H * (g.r > 0.31 ? 1.12 : 1.34) : Math.max((W * 0.97) / (2 * g.r), H * 0.8), up = Math.min(out(ramp(u, 0.03, 0.5)), out(this.land));
    this.bigV += (this.big - this.bigV) * (1 - Math.exp(-dt * 8)); const h = mix(mix(h0, hD, D), hN, near) * (1 - Math.min(off, 1) * 0.25) * (1 + this.bigV * (d.xlImg ? 0.12 : 0.1)) * (wide || low ? 1 : 1 - (F ? 0.2 : 0.06) * ease(ramp(p, tail, tail + TAIL * 0.5))), hw = h * g.r;
    // القريب: يبين فم الكوب أول، وبعدها الكاميرا تنزل عليه وهو يلف
    const rim = F ? 0 : meta(id).r, pan = ease(ramp(p, NEAR * 0.72, 1.36)), yN = F ? H * (wide || low ? 0.5 : 0.4) : mix(wide || low ? head + 10 + hN / 2 : Math.max(head + 12 + hN / 2, H * 0.44), SWAY.has(id) || (!F && meta(id).l) ? (wide || low ? H * 0.5 : Math.max(H * 0.42, floor2 - H * 0.16 - hN / 2)) : hN * (0.5 - rim) - 14, pan);
    const close = ease(ramp(p, tail, tail + TAIL * 0.5)), y = mix(mix(floor - 10 - h0 / 2, y0 + room * (wide ? 0.5 : 0.54), D), yN, near) - off * off * 9 + bob * 5 * (1 - near * 0.4) + (1 - up) * H * 1.05, x = cx + Math.sign(o) * gap * off ** 0.86 + (wide || low ? 0 : this.rtl * W * (F ? 0.2 : 0.16) * close);
    const rot = still ? 0 : (Math.sin(time * 0.75) * 1.3 * (1 - near * 0.5) - Math.sin(ramp(p, 0.1, OPEN) * Math.PI) * 3.4 + D * Math.sin(q * 1.15) * 3 + o * 6 + (1 - up) * 26 - Math.sin(ramp(u, 0.3, 0.84) * Math.PI) * 5) * (Math.PI / 180);
    // اللف: يتمايل وهو جاي، يلف لفّة من شعار لشعار والكاميرا على جسمه، ويرجع يتمايل بهدوء ويا المكونات. كلها منحنى واحد بدون وگفات
    const lead = ramp(p, 0.1, 1.14), orbit = ramp(p, 1.14, HOLD), turn = still ? 0 : (SWAY.has(id) ? 0.5 * Math.sin(ease(ramp(p, 0.1, HOLD + 0.2)) * P * 2) : -0.4 * Math.sin(lead * lead * (2 - lead) * P) + P * orbit * (0.42 + orbit * (2.16 - 1.58 * orbit))) + 0.36 * Math.sin(q * 1.7) * ramp(p, HOLD, OPEN + 0.2) + Math.sin(time * 0.55) * 0.1 * (1 - near) - o * 0.6 - (1 - out(ramp(u, 0.05, 0.86))) * 1.1 + (1 - out(this.land)) * 0.8;
    // الأكل: يميل بدل ما يلف، والكيك الصيني يرجف مثل ما يرجف بالحقيقة
    const jt = time % 3.4, jig = F && !still ? { chinese_cake: 0.06, san_sebastian: 0.03, cheesecake_pistachio: 0.012, cheesecake_chocolate: 0.012, cheesecake_lotus: 0.012 }[d.id] ?? 0 : 0, jelly = jig * Math.sin(jt * 15) * Math.exp(-jt * 2.1);
    const sw = p * 1.9, lean = still ? 0 : clamp(Math.sin(time * 0.6) * 0.05 * (1 - near) - Math.sin(sw) * 0.16 * ramp(p, 0, 0.4) + o * 0.25, -0.2, 0.2), nod = still ? 0 : Math.sin(time * 0.47) * 0.03 + near * 0.08 - Math.sin(sw * 0.8) * 0.05 * D;
    // الحلوى تدور على مهلها دورة وحدة كاملة وترجع لوجهها، وبعدها تتمايل ويا المكونات
    const peek = PEEK[d.id], lim = (v) => peekTurn(d, v), way = ramp(p, 0.14, HOLD), spin = !M || still ? 0 : lim((peek ? 0.95 * Math.sin(ease(way) * P * 2) : P * 2 * ease(way)) + Math.sin(time * 0.55) * 0.26 * (1 - near) * (1 - D * 0.5) + 0.3 * Math.sin(q * 1.5) * D - o * 0.9 - (1 - out(ramp(u, 0.05, 0.86))) * 1.1 + (1 - out(this.land)) * 1.2) * ease(M.v);
    this.at = { x, y, w: h * g.q, h }; if ((p > 0.02 || this.idle > 0.7) && this.warmed !== d) { this.warmed = d; this.scene.warm(d.parts); if (d.twin) for (const k of ['c/', 'k/']) gl.tex(k + d.twin); } // والكوب الثاني جاهز قبل ما يبدّل
    const cold = COLD(d), hot = F ? d.hot : !cold, puff = still ? 0 : clamp(1 - off * 2.4) * ramp(u, 0.7, 1);
    // البارد ينزل منه هوا الثلج، والحار يطلع منه بخار
    const steam = hot ? { a: Math.min(1, (F ? 0.8 + 0.12 * near : 0.8) + this.gust * 0.2) * (1 - ramp(p, HOLD + 0.3, OPEN + 0.5)) * puff, ...(F ? { y: 0.2, w: 2.1, h: 2.6 } : { back: true, y: -0.5 / g.r + 0.16, w: 1.5 + this.gust * 0.5, h: 2.1 + this.gust * 0.8 }) } : cold ? { a: Math.min(1, 0.16 + 0.4 * near + 0.5 * this.gust) * (1 - ramp(p, HOLD, OPEN)) * puff, cold: true, y: -0.5 / g.r + 0.3, w: 2.5, h: 2.9 } : null;
    const tint = rgb(part ? ING[part].c : d.tint), G = this.glow ??= [...tint]; for (let i = 0; i < 3; i++) G[i] += (tint[i] - G[i]) * (still ? 1 : 1 - Math.exp(-dt * 4));
    const gl0 = ramp(p, 0.3, NEAR + 0.1), wet = cold && !meta(id).n ? 0.85 : 0;
    this.scene.draw({ id: d.id, steam, x, y, hw, top: 0.5 / g.r, rot, parts: d.parts, q: still ? 0 : q, spin: p * 1.25 + (still ? 0 : time * 0.12), time: still ? 0 : time, rain: this.intro ? ramp(u, 0.03, 0.82) : 0, pour: this.intro ? ramp(u, 0.36, 0.98) : 0, glow: [...G, (0.2 + D * 0.14) * (1 - near * 0.5) * ramp(u, 0.5, 1)],
      cup: () => (M ? gl.cake(pic(d), x - (S.x * h * g.q - (wide || low ? 0 : this.rtl * W * 0.045)) * near, y + S.y * h * g.q * near, h * g.q, rot * 0.7, { turn: spin, a: 0, b: nod * 0.8, j: jelly, glint: near * 0.3, time: ramp(p, 0.5, HOLD) }) : F ? gl.food(pic(d), x, y, h * g.q, rot, { a: lean, b: nod, j: jelly, glint: near * 0.34, time: ramp(p, 0.5, HOLD) }) : (() => { // وهو يتبدل: القديم يلف ويختفي، والجديد يكمّل نفس اللفّة ويوصل بوجهه
        if (T) gl.cup(T.id, x, y, h, rot, { a: turn + tc * 1.35, al: 1 - ramp(tc, 0.5, 0.72) });
        if (ready) gl.cup(id, x, y, h, rot, { a: turn - (1 - tc) * 1.5, al: T ? ramp(tc, 0.3, 0.52) : 1, wet, glint: near * Math.sin(gl0 * Math.PI) * 0.9 + (T ? Math.sin(tc * Math.PI) * 0.5 : 0), time: T ? tc : gl0 });
      })()) });
    gl.end();
  }
  /** بدون WebGL: صورة الصنف نفسها تتحرك وتكبر، والمنيو كله يبقى شغال */
  plain(near, D, shelf, u) { const { cx, floor, H } = this.box, h = this.size(this.d) * (1 + near * 0.9 - D * 0.15); Object.assign(this.flat.style, { height: h + 'px', left: cx + 'px', top: mix(floor - 10 - h, H * 0.5 - h * 0.46, Math.max(near, D)) + 'px', opacity: ramp(u, 0.6, 1) }); }
}
function splits(ws, k) {
  if (k === 1) return [[ws.join(' ')]]; const o = [];
  for (let i = 1; i <= ws.length - k + 1; i++) for (const r of splits(ws.slice(i), k - 1)) o.push([ws.slice(0, i).join(' '), ...r]);
  return o;
}
