// المسرح: لقطة وحدة متواصلة. السحب يمين ويسار يبدّل الصنف والكوب يلف وهو جاي،
// والنزول يقرّب الكوب لحد ما ينترس الشاشة ويلف لفّة كاملة، وبعدها يبعد وتطلع مكوناته وحدة وحدة.
import { ING, byId, shelfOf, secOf, keyOf, pic } from './data.js';
import { GL, P, meta } from './gl.js';
import { Scene } from './scene.js';
import { CREAM, dusk } from './color.js';
import { v } from './rev.js';
import { HD } from './hd.js';
import { Squad, TEAM } from './squad.js';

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
    Object.assign(this, { o, list: [], i: 0, pos: 0, p: 0, word: '', land: 1, big: 0, bigV: 0, drag: null, box: {}, intro: null, spin: 0, temp: {}, turn: null, gust: 0, fold: 0, foldTo: 0, leave: null, was: null });
    this.el = $('#stage'); this.pin = $('#pin'); this.gl = new GL($('#film')); this.scene = new Scene(this.gl); this.squad = new Squad(this.gl, o.reduced || !!navigator.connection?.saveData);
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
  show(d) { this.stop(); this.leave = null; this.p = this.fold = this.foldTo = 0; this.land = 0; this.open(secOf(d), keyOf(d)); }
  go(i) { const n = clamp(i, 0, this.list.length - 1); if (n === this.i) return; const far = n - this.pos; if (Math.abs(far) > 1.6) this.pos = n - Math.sign(far) * 1.6; this.was = { i: this.i, v: this.bigV }; this.bigV = 0; this.i = n; this.turn = null; this.select(); } // البعيد يجي بسحبة قصيرة، ما يمر على كل اللي بالنص
  /** يبدّل الصنف من أي مكان بالقصة: المكونات ترجع للكوب، والكوب يرجع لشكله الأول ويبدّل بنفس الحركة */
  step(i) {
    const n = clamp(i, 0, this.list.length - 1); this.stop(); if (n === this.i) { this.foldTo = 0; return; }
    if (this.p <= 0.25) { this.home(); this.go(n); return; }
    this.leave = n; this.foldTo = 1; this.wait = 0; this.whole();
  }
  /** المسرح ثابت على الشاشة، فالرجوع لأول القصة ما ينشاف قفزة */
  home() { const y = this.top(); if (scrollY > y) scrollTo({ top: y, behavior: 'instant' }); }
  /** إذا كان المسرح نصه طالع من الشاشة، يرجع كامل قبل ما يبدّل */
  whole() { const y = this.top() + this.last * this.box.H; if (scrollY > y + 1) scrollTo({ top: y, behavior: 'smooth' }); }
  settle() { const n = this.leave, w = this.word; this.leave = null; this.fold = this.foldTo = this.p = 0; this.home(); this.go(n); if (w === this.o.name(this.d)) this.setWord(w, 'shelf', true); } // اسمه طالع أصلاً، فما يطلع مرتين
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
    const s = $('#soft'), y = this.o.reduced ? 0 : s.getBoundingClientRect().top; this.relabel(); this.o.change(d, this.cat); this.measure(); this.paint(dusk(d.tint));
    if (y) { this.slide?.cancel(); const dy = y - s.getBoundingClientRect().top; if (Math.abs(dy) > 1 && Math.abs(dy) < 200) this.slide = s.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.2,.8,.2,1)' }); }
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
  size(d, B = this.box) { const { cup, W, H, wide, low } = B; return d.food ? Math.min(cup * (low ? 0.94 : H < 700 ? 1.04 : 0.86), (W * (wide ? 0.32 : low ? 0.34 : 0.78)) / this.shape(d).q) : (cup * tall(d)) / (low ? 1.1 : 1); } // بالعرض المكان ضيّق: أكبر كوب (650 مل) هو القياس، حتى ما يغطي أسماء الأقسام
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
    { const y = this.box.wordEnd + 40, r = this.el.querySelector('.rail').style; r.top = wide || low ? '' : y + 'px'; r.height = wide || low ? '' : Math.min(H * 0.44, floor2 - y - 30) + 'px'; this.railH = this.steps.offsetHeight; this.rail = -1; } this.pin.style.setProperty('--mid', `${Math.round(floor - 10 - this.box.cup / 2)}px`); this.sharp(W, H); this.setWord(this.word, this.wmode, true);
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
      const fw = F ? this.size(d) * r : 0, half = near ? Math.min(H * (F ? 0.92 : 1.22) * r, W * 0.24) : deep ? (F ? Math.min((floor2 - head) * 0.82 * r, W * 0.155) * 1.2 : Math.min((floor2 - head) * 0.9, 900) * Math.max(0.25, r) * (TEAM(d) ? 1.66 : 1.35)) : F ? fw * 1.06 : cup * 0.36, w = Math.min(560, (deep ? W * 0.445 : F ? W * 0.45 : W * 0.41 - cup * 0.2) - half - W * 0.03), y = deep ? head : top, h = (deep ? floor2 : floor) - y, ws = text.split(' '), name = text === this.o.name(d) || text === this.o.hook();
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

  /** السحب يمين ويسار يشتغل بكل مكان: على الرف، وبنص القصة، وحتى إذا بدا الإصبع من فوگ زر. السحب لفوگ وجوّه يبقى للمتصفح */
  bindDrag() {
    const p = this.pin, unit = () => this.gap() * 1.05;
    p.addEventListener('pointerdown', (e) => {
      this.mute = false; if (e.button > 0 || !e.isPrimary || e.target.closest('nav,.strip') || this.intro) return; if (this.leave != null) this.settle();
      this.drag = { x: e.clientX, y: e.clientY, pos: this.pos, on: false, v: 0, lx: e.clientX, lt: e.timeStamp, id: e.pointerId, deep: this.p > 0.25, free: !e.target.closest('button,a,input') };
    });
    p.addEventListener('pointermove', (e) => {
      const g = this.drag; if (!g || e.pointerId !== g.id) return; const dx = e.clientX - g.x, a = Math.abs(dx), dt = e.timeStamp - g.lt;
      if (dt > 0) { g.v = g.v * 0.4 + ((e.clientX - g.lx) / dt) * 0.6; g.lx = e.clientX; g.lt = e.timeStamp; }
      if (!g.on) { if (a < (g.free ? 8 : 12) || a <= Math.abs(e.clientY - g.y)) return; g.on = true; g.x = e.clientX; g.pos = this.pos; p.setPointerCapture(e.pointerId); if (g.deep) this.whole(); return; }
      this.pos = clamp(g.pos - (this.rtl * dx) / unit(), -0.35, this.list.length - 0.65); if (g.deep) this.foldTo = clamp(a / (this.gap() * 0.85));
    });
    const end = (e) => {
      const g = this.drag; if (!g || e.pointerId !== g.id) return; this.drag = null;
      if (g.on) { // المتصفح أخذها سكرول؟ كلشي يرجع مكانه. والإصبع اللي وگف قبل ما يرتفع ما تنحسبله سرعة
        this.mute = true; setTimeout(() => { this.mute = false; }, 80); if (e.type === 'pointercancel') { this.foldTo = 0; return; } const v = e.timeStamp - g.lt > 90 ? 0 : g.v, to = this.pos + clamp((-this.rtl * v * 160) / unit(), -0.65, 0.65), far = to - this.i, n = Math.abs(far) < 0.5 && Math.abs(far) > 0.28 ? this.i + Math.sign(far) : Math.round(to); // سحبة قصيرة تكفي
        this.step(g.deep ? clamp(n, this.i - 1, this.i + 1) : n); return;
      }
      if (g.free && !g.deep && e.type === 'pointerup' && Math.abs(e.clientX - this.box.cx) > this.gap() * 0.6 && e.clientY > this.box.top + (this.box.wide ? 0 : this.box.word)) this.step(this.i + Math.sign(e.clientX - this.box.cx) * this.rtl); // لمسة على كوب جاره
    };
    p.addEventListener('pointerup', end); p.addEventListener('pointercancel', end); p.addEventListener('dragstart', (e) => e.preventDefault());
    p.addEventListener('click', (e) => { if (this.mute) { this.mute = false; e.preventDefault(); e.stopPropagation(); } }, true); // نهاية السحبة مو ضغطة على الزر اللي جوّاها
  }
  /** أعلى دقة تقدر عليها الشاشة: نبدي بـ 2.5، والموبايل المرتاح يصعد لحد 3 */
  sharp(W, H) { const full = Math.min(devicePixelRatio || 1, Math.min(W, H) < 600 ? 3 : 2), Q = this.q ??= { res: Math.min(full, 2.5), top: 9, good: 0 }; Q.full = full; Q.min = Math.min(full, 1.5); Q.res = clamp(Q.res, Q.min, full); this.gl.size(W, H, Q.res); }
  /** الجودة أولاً: الدقة تنزل درجة بس إذا نزولها فعلاً يسرّع هذا الموبايل، وترجع تصعد وحدها من يرتاح والمشهد هادي.
      توفير البطارية يثبّت السرعة على النص، فما تنزل الدقة بسببه. والوگفة الوحدة (صورة وصلت، إشعار) ما تنحسب */
  pace(ms) {
    if (!ms || ms > 250 || document.hidden) { this.pc = null; return; } const a = this.pc ??= []; a.push(ms); if (a.length < 45) return; this.pc = null;
    const med = a.sort((x, y) => x - y)[22], Q = this.q, T = Q.test, set = (r, test) => { Q.test = test; Q.res = r; this.gl.size(this.box.W, this.box.H, r); }; Q.test = null;
    if (T && Q.res < T.res && med > T.med * 0.88) { Q.keep = true; set(T.res); return; } // النزول ما فاده، فالجودة ترجع وتبقى
    if (T && Q.res > T.res && med > T.med * 1.35) { Q.top = T.res; set(T.res); return; } // هذا حدّه
    if (med > 22) { Q.good = 0; if (!Q.keep && Q.res > Q.min) set(Math.max(Q.min, Q.res - 0.5), { res: Q.res, med }); return; }
    if (Q.res < Math.min(Q.full, Q.top) && ++Q.good >= 3 && this.idle > 0.3) { Q.good = 0; set(Math.min(Q.full, Q.top, Q.res + 0.25), { res: Q.res, med }); }
  }
  /** القياسات تتغير شوية بين صنف وصنف (أزرار الحجم والنكهة)، فالكوب ينتقل لها بهدوء بدل ما يقفز */
  glide(dt) {
    const b = this.box, e = this.eb; if (!e || e.W !== b.W || e.H !== b.H || this.intro || this.o.reduced || this.land < 1) return (this.eb = { ...b });
    const k = 1 - Math.exp(-dt * 10); for (const n of ['floor', 'floor2', 'cup', 'wordEnd']) e[n] = Math.abs(b[n] - e[n]) < 0.3 ? b[n] : mix(e[n], b[n], k); return e;
  }
  gap() { const { W, wide } = this.box, F = this.d.food; return wide ? W * (F ? 0.47 : 0.41) : clamp(W * (F ? 0.8 : 0.46), 150, F ? 560 : 340); }

  frame(now) {
    if (!this.box.W) return; const ms = now - (this.prev || now), dt = Math.min(0.05, ms / 1000); this.prev = now; const B = this.glide(dt), { W, H, low, wide, floor, floor2, wordEnd, head, cx } = B;
    const R = this.run; if (R) { R.y += dt * H * 0.46; scrollTo({ top: R.y, behavior: 'instant' }); if (R.y >= R.end) this.stop(); }
    const r = this.el.getBoundingClientRect(); if (r.bottom < 0) return; this.pace(ms); const time = now / 1000, still = this.o.reduced, d = this.d, n = d.parts.length, tail = this.tail, goal = still ? 0 : clamp(-r.top / H, 0, this.last);
    this.p += (goal - this.p) * (1 - Math.exp(-dt * 9)); if (Math.abs(goal - this.p) < 0.0006) this.p = goal;
    this.fold += (this.foldTo - this.fold) * (1 - Math.exp(-dt * (this.drag?.on ? 24 : 17))); if (Math.abs(this.foldTo - this.fold) < 0.002) this.fold = this.foldTo; if (this.leave != null && this.fold > 0.96 && (r.bottom >= H - 2 || (this.wait += dt) > 0.9)) { this.settle(); return; }
    const p = this.p, f = ease(this.fold), un = 1 - f, P0 = f > 0.36 ? 0 : p; // f: شكد راجع الكوب لشكله الأول وهو بنص القصة
    if (!this.drag?.on) { const to = this.leave ?? this.i, q = to - this.pos; this.pos = Math.abs(q) < 0.0015 || still ? to : this.pos + q * (1 - Math.exp(-dt * 7.5)); }
    const I = this.intro; if (I) { if (goal > 0.03) I.fast = I.go = true; if (I.go) I.u += dt / (I.fast ? 0.7 : 3.6); if (I.u >= 1) { this.intro = null; this.pin.classList.remove('intro'); } }
    const F = d.food, id = this.id(d), ready = this.gl.tex('c/' + id).ok, T = this.turn; if (T && ready && (this.gl.tex('k/' + id).ok || (T.w = (T.w ?? 0) + dt) > 0.5)) { T.t = Math.min(1, T.t + dt / 1.05); if (T.t >= 1) this.turn = null; } this.gust = Math.max(0, this.gust - dt / 2); if (this.land < 1 && ready) this.land = still ? 1 : Math.min(1, this.land + dt / 0.95);
    const u = this.intro ? I.u : 1, shelf = Math.max(1 - ramp(p, 0.04, 0.26), ramp(f, 0.3, 1)) * ramp(u, 0.84, 1), deep = P0 > 0.18;
    if (deep !== this.deep) { this.deep = deep; this.pin.classList.toggle('deep', deep); for (const id of ['#nav', '#soft']) $(id).inert = deep; this.steps.inert = $('#hop').inert = !deep; }
    const end = !still && P0 > tail + TAIL * 0.35; if (end !== this.wasEnd) { this.wasEnd = end; this.pin.classList.toggle('end', end); $('#after').inert = !end; }
    if (shelf !== this.shelf) { this.shelf = shelf; for (const el of this.fades ??= this.pin.querySelectorAll('.nav,.arr,.soft,.hint')) el.style.opacity = shelf.toFixed(3); if (this.intro || !this.inDone) { this.inDone = !this.intro; this.pin.style.setProperty('--in', ramp(u, 0.84, 1).toFixed(3)); } }

    // القصة: الاسم، يقترب ويلف ويا الجملة، وبعدها كل مكوّن بكلمته ولونه، والنهاية بالاسم من جديد
    const near = soft(ramp(p, 0.08, NEAR)) * (1 - soft(ramp(p, HOLD - 0.1, OPEN - 0.04))) * un, D = ease(ramp(p, HOLD - 0.1, OPEN)) * un, q = ramp(p, OPEN, tail) * n, k = P0 >= OPEN && P0 < tail ? Math.min(n - 1, Math.floor(q)) : -1, part = d.parts[k];
    const railX = p < OPEN ? ramp(p, 0.3, OPEN) : Math.min(n, 1 + q), rail = railX / n; if (Math.abs(rail - (this.rail ?? -1)) > 0.0005) { this.rail = rail; this.fill.style.transform = `scaleY(${rail.toFixed(4)})`; this.knob.style.transform = `translate3d(0,${(rail * this.railH).toFixed(1)}px,0)`; }
    const veil = (wide || low ? 0 : near).toFixed(2); if (veil !== this.veilV) this.veil.style.opacity = this.veilV = veil;
    // بالدخولية الكاميرا تنزل من الخشب للكتابة والطاولات، ومن ينزل الزبون التركيز ينتقل للكوب والمحل يصير ناعم وراه
    { const { room, y: base, end: to } = this.cam, s = ramp(p, 0, this.last) * un, y = clamp(mix(0, base, ease(ramp(u, 0, 0.78))) + H * to * (ease(s) * 0.5 + s * 0.5), 0, room), far = (low ? 0.85 : Math.max(ramp(p, 0.06, 0.7) * un, 0.75 * (1 - ramp(u, 0.35, 0.85)))).toFixed(2);
      if (far !== this.farV) { this.farV = far; for (const x of this.blur ??= this.cafe.querySelectorAll('.far')) x.style.opacity = far; } const z = 1 + near * 0.14 + D * 0.05 + (1 - ease(ramp(u, 0, 0.8))) * 0.22, x = Math.sin(this.pos * P * 2) * this.rtl * -5; this.cafe.style.transform = `translate3d(calc(-50% + ${x.toFixed(1)}px),${(-y).toFixed(1)}px,0) scale(${z.toFixed(4)})`; this.cafe.style.transformOrigin = `50% ${(y + H * 0.5 * ease(ramp(u, 0, 0.8))).toFixed(0)}px`; }
    const mode = P0 < 0.2 || (P0 >= tail && !part) ? 'shelf' : part || P0 >= OPEN - 0.17 ? 'deep' : 'near', far = this.pos - this.i, called = (this.leave != null ? this.item(this.leave) : this.drag?.on && this.drag.deep && Math.abs(far) > 0.28 ? this.item(this.i + Math.sign(far)) : null) ?? d; this.setWord(u < 0.72 ? this.o.hook() : P0 < 0.2 || P0 >= tail ? this.o.name(called) : part ? this.o.ing(part) : P0 >= OPEN - 0.17 ? (d.parts[0] ? this.o.ing(d.parts[0]) : this.o.name(d)) : this.o.slogan(d), mode === 'shelf' && P0 >= tail ? 'deep' : mode);
    if (k !== this.k) { this.k = k; [...this.steps.children].forEach((li, i) => { const b = li.firstChild; if (i === k + 1 && P0 < tail) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); li.classList.toggle('done', i <= k); }); }

    const gl = this.gl; if (!gl.ok) { this.plain(near, D, shelf, u); return; } const busy = !!this.drag?.on || !!this.run || !!this.intro?.go || this.land < 1 || !!T || Math.abs(goal - p) > 0.002 || Math.abs(this.foldTo - this.fold) > 0.002 || this.leave != null || Math.abs(this.i - this.pos) > 0.002; this.idle = busy ? 0 : (this.idle ?? 0) + dt; gl.calm = this.idle > 0.12; gl.begin();
    const beat = (i, w) => (still ? 0 : Math.sin(time * w + i * 1.7)), me = this.i, bob = beat(me, 1.15), gap = this.gap(), WAS = this.was; if (WAS && (WAS.v *= Math.exp(-dt * 8)) < 0.004) this.was = null;
    // البارد ينزل منه هوا الثلج، والحار يطلع منه بخار. وهو يبتعد بخاره يخف وياه، ما ينگطع
    const mist = (d, r, off, cur) => { const F = d.food, cold = COLD(d), hot = F ? d.hot : !cold, nr = cur ? near : 0, op = cur ? un : 0, gu = cur ? this.gust : 0, puff = still ? 0 : clamp(1 - off * 2.4) * ramp(u, 0.7, 1); if (puff <= 0) return null;
      return hot ? { a: Math.min(1, (F ? 0.8 + 0.12 * nr : 0.8) + gu * 0.2) * (1 - ramp(p, HOLD + 0.3, OPEN + 0.5) * op) * puff, ...(F ? { y: 0.2, w: 2.1, h: 2.6 } : { back: true, y: -0.5 / r + 0.16, w: 1.5 + gu * 0.5, h: 2.1 + gu * 0.8 }) } : cold ? { a: Math.min(1, 0.16 + 0.4 * nr + 0.5 * gu) * (1 - ramp(p, HOLD, OPEN) * op) * puff, cold: true, y: -0.5 / r + 0.3, w: 2.5, h: 2.9 } : null; };
    // الجيران على الرف: يلفون وهم يتحركون، ويغمقون من يبعدون
    if (shelf > 0) for (let i = Math.max(0, Math.ceil(this.pos - 2.6)); i <= Math.min(this.list.length - 1, this.pos + 2.6); i++) {
      if (i === this.i) continue; const e = this.item(i), o = (i - this.pos) * this.rtl, a = Math.abs(o), h = this.size(e, B) * (1 - Math.min(a, 2) * 0.25) * (WAS?.i === i ? 1 + WAS.v * (e.xlImg ? 0.12 : 0.1) : 1), x = cx + Math.sign(o) * gap * a ** 0.86 * (1 + (1 - ramp(u, 0.8, 1)) * 0.5), y = floor - a * a * 9 - 10 + beat(i, 1.15) * 5 - h / 2, rot = (beat(i, 0.75) * 1.3 + o * 6) * (Math.PI / 180), nod = beat(i, 0.47) * 0.03, sh = this.shape(e), mst = mist(e, sh.r, a, false), dim = mix(1, 0.44, Math.min(1, a)), al = low ? shelf * clamp(1 - a * 1.5) : shelf;
      const m = this.solid(e, dt), fog = () => { if (mst) { mst.a *= al; this.scene.steam({ x, y, rot, hw: h * sh.r, time, steam: mst }); } }; if (mst?.back) fog();
      if (m) gl.cake(pic(e), x, y, h * sh.q, rot * 0.7, { turn: still ? 0 : peekTurn(e, beat(i, 0.55) * 0.26 - clamp(o * 0.9, -1.2, 1.2)) * ease(m.v), b: nod * 0.8, dim, al }); else if (e.food) gl.food(pic(e), x, y, h * sh.q, rot, { a: clamp(beat(i, 0.6) * 0.05 + o * 0.25, -0.2, 0.2), b: nod, dim, al }); else gl.cup(this.id(e), x, y, h, rot, { a: clamp(-o * 0.6, -0.95, 0.95) + beat(i, 0.55) * 0.1, dim, al }); if (mst && !mst.back) fog();
    }
    if (!ready && !T) { gl.end(); return; }

    const tc = T ? ease(T.t) : 1, tm = T ? meta(T.id) : null, g1 = this.shape(d), g = T ? { q: mix(tm.q, g1.q, tc), r: mix(tm.hw, g1.r, tc) } : g1, o = (this.i - this.pos) * this.rtl, off = Math.abs(o), h0 = T ? mix(this.size(T.d, B), this.size(d, B), tc) : this.size(d, B), y0 = wide ? head + 6 : wordEnd, room = floor2 - y0;
    const hD = Math.min(room * (wide ? 0.82 : 0.9), (W * (F ? (wide ? 0.155 : low ? 0.17 : 0.33) : wide ? 0.2 : g.r > 0.31 ? 0.25 : 0.27)) / g.r, 900);
    const M = this.solid(d, dt), S = M ? { w: M.x[1] - M.x[0], h: M.x[3] - M.x[2], x: (M.x[0] + M.x[1]) / 2, y: (M.x[2] + M.x[3]) / 2 } : null; // المجسّم يحتاج مكان للفّته كلها
    const hN = S ? Math.min(((wide ? 0.5 : low ? 0.5 : 1) * W) / S.w, ((wide || low ? 0.84 : 0.66) * H) / S.h) / g.q : F ? (wide ? H * 0.92 : low ? H * 1.1 : (W * 1.22) / g.q) : wide || low ? H * (g.r > 0.31 ? 1.12 : 1.34) : Math.max((W * 0.97) / (2 * g.r), H * 0.8), up = Math.min(out(ramp(u, 0.03, 0.5)), out(this.land));
    this.bigV += (this.big - this.bigV) * (1 - Math.exp(-dt * 8)); const h = mix(mix(h0, hD, D), hN, near) * (1 - Math.min(off, 1) * 0.25) * (1 + this.bigV * (d.xlImg ? 0.12 : 0.1)) * (wide || low ? 1 : 1 - (F ? 0.2 : 0.06) * un * ease(ramp(p, tail, tail + TAIL * 0.5))), hw = h * g.r;
    // القريب: يبين فم الكوب أول، وبعدها الكاميرا تنزل عليه وهو يلف
    const rim = F ? 0 : meta(id).r, pan = ease(ramp(p, NEAR * 0.72, 1.36)), yN = F ? H * (wide || low ? 0.5 : 0.4) : mix(wide || low ? head + 10 + hN / 2 : Math.max(head + 12 + hN / 2, H * 0.44), SWAY.has(id) || (!F && meta(id).l) ? (wide || low ? H * 0.5 : Math.max(H * 0.42, floor2 - H * 0.16 - hN / 2)) : hN * (0.5 - rim) - 14, pan);
    const close = ease(ramp(p, tail, tail + TAIL * 0.5)) * un, y = mix(mix(floor - 10 - (h0 * (1 - Math.min(off, 1) * 0.25)) / 2, y0 + room * (wide ? 0.5 : 0.54), D), yN, near) - off * off * 9 + bob * 5 * (1 - near * 0.4) + (1 - up) * H * 1.05, x = cx + Math.sign(o) * gap * off ** 0.86 + (wide || low || TEAM(d) ? 0 : this.rtl * W * (F ? 0.2 : 0.16) * close);
    const rot = still ? 0 : (beat(me, 0.75) * 1.3 * (1 - near * 0.5) - Math.sin(ramp(p, 0.1, OPEN) * Math.PI) * 3.4 * un + D * Math.sin(q * 1.15) * 3 + o * 6 + (1 - up) * 26 - Math.sin(ramp(u, 0.3, 0.84) * Math.PI) * 5) * (Math.PI / 180);
    // اللف: يتمايل وهو جاي، يلف لفّة من شعار لشعار والكاميرا على جسمه، ويرجع يتمايل بهدوء ويا المكونات. كلها منحنى واحد بدون وگفات
    const lead = ramp(p, 0.1, 1.14), orbit = ramp(p, 1.14, HOLD), face = (v, k) => v + (Math.round(v / k) * k - v) * f, turn = still ? 0 : (SWAY.has(id) ? 0.5 * un * Math.sin(ease(ramp(p, 0.1, HOLD + 0.2)) * P * 2) : face(-0.4 * Math.sin(lead * lead * (2 - lead) * P) + P * orbit * (0.42 + orbit * (2.16 - 1.58 * orbit)), P)) + 0.36 * Math.sin(q * 1.7) * ramp(p, HOLD, OPEN + 0.2) * un + beat(me, 0.55) * 0.1 * (1 - near) - o * 0.6 - (1 - out(ramp(u, 0.05, 0.86))) * 1.1 + (1 - out(this.land)) * 0.8;
    // الأكل: يميل بدل ما يلف، والكيك الصيني يرجف مثل ما يرجف بالحقيقة
    const jt = time % 3.4, jig = F && !still ? { chinese_cake: 0.06, san_sebastian: 0.03, cheesecake_pistachio: 0.012, cheesecake_chocolate: 0.012, cheesecake_lotus: 0.012 }[d.id] ?? 0 : 0, jelly = jig * Math.sin(jt * 15) * Math.exp(-jt * 2.1);
    const sw = p * 1.9, lean = still ? 0 : clamp(beat(me, 0.6) * 0.05 * (1 - near) - Math.sin(sw) * 0.16 * ramp(p, 0, 0.4) * un + o * 0.25, -0.2, 0.2), nod = still ? 0 : beat(me, 0.47) * 0.03 + near * 0.08 - Math.sin(sw * 0.8) * 0.05 * D;
    // الحلوى تدور على مهلها دورة وحدة كاملة وترجع لوجهها، وبعدها تتمايل ويا المكونات
    const peek = PEEK[d.id], lim = (v) => peekTurn(d, v), way = ramp(p, 0.14, HOLD), spin = !M || still ? 0 : lim((peek ? 0.95 * un * Math.sin(ease(way) * P * 2) : face(P * 2 * ease(way), P * 2)) + beat(me, 0.55) * 0.26 * (1 - near) * (1 - D * 0.5) + 0.3 * Math.sin(q * 1.5) * D - o * 0.9 - (1 - out(ramp(u, 0.05, 0.86))) * 1.1 + (1 - out(this.land)) * 1.2) * ease(M.v);
    this.at = { x, y, w: h * g.q, h }; if ((p > 0.02 || this.idle > 0.7) && this.warmed !== d) { this.warmed = d; this.scene.warm(d.parts); if (HD.has(id) && !navigator.connection?.saveData) gl.tex('h/' + id); for (const k of [me - 2, me + 2]) { const e = this.item(k); if (e) gl.tex((M ? 'm/' : 'c/') + this.id(e)); } if (d.twin) for (const k of ['c/', 'k/']) gl.tex(k + d.twin); } // والكوب الثاني جاهز قبل ما يبدّل
    const cold = COLD(d), steam = mist(d, g.r, off, true);
    const tint = rgb(part ? ING[part].c : d.tint), G = this.glow ??= [...tint]; for (let i = 0; i < 3; i++) G[i] += (tint[i] - G[i]) * (still ? 1 : 1 - Math.exp(-dt * 4));
    const dim = mix(1, 0.44, Math.min(1, off)), al = low ? clamp(1 - off * 1.5) : 1, gl0 = ramp(p, 0.3, NEAR + 0.1), wet = cold && !meta(id).n ? 0.85 : 0;
    const crew = TEAM(d), team = crew && gl.po ? () => this.squad.draw({ x, y, h, hw, busy, dir: -this.rtl, p, near, W, q: still ? 0 : q * un, un, off, close, wide, low, time: still ? 0 : time, in: ramp(u, 0.84, 1) * (T ? 1 : up) }) : null; this.squad.live(!!crew && off < 0.5 && !document.hidden);
    this.scene.draw({ id: d.id, steam, gx: Math.sign(o) * gap * off ** 0.86, x, y, hw, top: 0.5 / g.r, rot, parts: d.parts, q: still ? 0 : q * un, team, spin: p * 1.25 + (still ? 0 : time * 0.12), time: still ? 0 : time, rain: this.intro ? ramp(u, 0.03, 0.82) : 0, pour: this.intro ? ramp(u, 0.36, 0.98) : 0, glow: [...G, (0.2 + D * 0.14) * (1 - near * 0.5) * ramp(u, 0.5, 1)],
      cup: () => (M ? gl.cake(pic(d), x - (S.x * h * g.q - (wide || low ? 0 : this.rtl * W * 0.045)) * near, y + S.y * h * g.q * near, h * g.q, rot * 0.7, { dim, al, turn: spin, a: 0, b: nod * 0.8, j: jelly, glint: near * 0.3, time: ramp(p, 0.5, HOLD) }) : F ? gl.food(pic(d), x, y, h * g.q, rot, { dim, al, a: lean, b: nod, j: jelly, glint: near * 0.34, time: ramp(p, 0.5, HOLD) }) : (() => { // وهو يتبدل: القديم يلف ويختفي، والجديد يكمّل نفس اللفّة ويوصل بوجهه
        if (T) gl.cup(T.id, x, y, h, rot, { a: turn + tc * 1.35, al: 1 - ramp(tc, 0.5, 0.72) });
        if (ready) gl.cup(id, x, y, h, rot, { hd: this.warmed === d && HD.has(id) && !navigator.connection?.saveData, a: turn - (1 - tc) * 1.5, dim, al: T ? ramp(tc, 0.3, 0.52) : al, wet, glint: near * Math.sin(gl0 * Math.PI) * 0.9 + (T ? Math.sin(tc * Math.PI) * 0.5 : 0), time: T ? tc : gl0 });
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
