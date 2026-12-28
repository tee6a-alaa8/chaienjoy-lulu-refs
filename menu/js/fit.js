// قسم الأبطال: عمر (أبو لولو) وياسمين (أم لولو) يتمرنون ويشربون بروتين المحل. ست لقطات ورا بعض مثل الستوري.
// كل لقطة ما تنزل إلا من يوصلها الدور، وتوگف إذا القسم مو گدام الزبون. اللي مفعّل «تقليل الحركة» أو «توفير البيانات» يشوف صور ثابتة.
import { v } from './rev.js';

const CUP = { o: 'strawberry_protein', y: 'oreo_protein' };
const SHOTS = ['o1', 'o2', 'o3', 'y1', 'y2', 'y3'];
const LAST = 4.96; // آخر اللقطة يطابق أولها
const T = {
  ar: {
    k: 'قسم الأبطال', h: 'تمرينكم يستاهل هالكوب', p: 'تتعبون بالنادي وتهتمون بأكلكم؟ كمّلوها بكوب بروتين بارد، بطعم تنتظروه بعد كل تمرين.',
    who: { o: ['عمر', 'كمال أجسام'], y: ['ياسمين', 'لياقة وقوام'] }, see: (n) => `شوف تمرين ${n}`,
    s: [
      ['ارفعوا', 'القوة تبدي من أول رفعة.'],
      ['اشربوا', 'بروتين وفراولة بكوب بارد، بعد التمرين مباشرة.'],
      ['ارجعوا أقوى', 'التمرين يبني القوة، والبروتين يساعد العضل يكبر وياه.'],
      ['شدّوا', 'لنجز ويا أوزان خفيفة، للساقين والتوازن.'],
      ['كوب المكافأة', 'بروتين بطعم الأوريو ويا البوبو بوبس.'],
      ['نشاط يبيّن', 'القوام المشدود يجي من الاستمرار، والبروتين يساعد العضل.'],
    ],
    cup: { o: 'كوب عمر', y: 'كوب ياسمين' }, add: 'ضيف للسلة', out: 'خلص حالياً',
    f: [['بروتين بلس ويا الجوز', 'اختاروه من إضافات الكوب، بدون زيادة بالسعر'], ['مفتحين 24 ساعة', 'حتى لو خلّصتوا التمرين بنص الليل'], ['يوصلكم أو تستلموه', 'اطلبوه من النادي، وتابعوا طلبكم من الموبايل']],
    duo: 'كوب لكم وكوب لشريك التمرين', duoB: 'فراولة وأوريو سوا', note: 'البروتين يكمّل التمرين والأكل المتوازن، وما يعوّضهم.', stop: 'وقّف الحركة', play: 'شغّل الحركة', prev: 'اللقطة السابقة', next: 'اللقطة التالية',
  },
  en: {
    k: 'Champions corner', h: 'Your workout earned this cup', p: 'You train hard and eat well. Finish it with a cold protein cup you will look forward to after every session.',
    who: { o: ['Omar', 'Bodybuilding'], y: ['Yasmin', 'Tone & fitness'] }, see: (n) => `Watch ${n} train`,
    s: [
      ['Lift', 'Strength starts with the first rep.'],
      ['Drink', 'Protein and strawberry in a cold cup, right after training.'],
      ['Come back stronger', 'Training builds strength, and protein helps muscle grow with it.'],
      ['Tone up', 'Lunges with light weights, for legs and balance.'],
      ['The reward cup', 'Oreo-flavour protein with bobo pops.'],
      ['Energy that shows', 'A toned body comes from consistency, and protein helps the muscle.'],
    ],
    cup: { o: 'Omar’s cup', y: 'Yasmin’s cup' }, add: 'Add to cart', out: 'Sold out for now',
    f: [['Protein Plus with walnuts', 'Pick it from the cup’s extras, at no extra charge'], ['Open 24 hours', 'Even if you finish training at midnight'], ['Delivery or pick-up', 'Order from the gym and follow it on your phone']],
    duo: 'One for you, one for your gym partner', duoB: 'Strawberry and Oreo together', note: 'Protein completes training and balanced meals. It does not replace them.', stop: 'Pause motion', play: 'Play motion', prev: 'Previous shot', next: 'Next shot',
  },
};
const W = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5v14M4 8v8M17 5v14M20 8v8M7 12h10"/></svg>';

export class Fit {
  /** o: { still, item(id) → {name, price, thumb, img, off}, add(ids, from) } */
  constructor(o) {
    this.o = o; this.n = 0; this.on = false; this.paused = o.still; this.k = 0;
    const el = this.el = document.createElement('div'); el.className = 'fit'; el.id = 'fit';
    el.innerHTML = `<div class="ft-h"><p class="ft-k">${W}<span></span></p><h5></h5><p class="ft-p"></p></div>
      <div class="ft-r" role="group"><div class="ft-v">${[0, 1].map(() => '<video muted playsinline preload="none" disablepictureinpicture tabindex="-1" aria-hidden="true"></video>').join('')}</div>
        <div class="ft-b" aria-hidden="true">${SHOTS.map(() => '<i><b></b></i>').join('')}</div>
        <button type="button" class="ft-s prev" data-ft="-1"></button><button type="button" class="ft-s next" data-ft="1"></button>
        <div class="ft-w">${['o', 'y'].map((w) => `<button type="button" data-who="${w}"><b></b><small></small></button>`).join('')}</div>
        <button type="button" class="ft-x" data-ftp><i></i></button>
        <div class="ft-c" aria-live="polite"><strong></strong><span></span></div></div>
      <div class="ft-a"><div class="ft-t"></div><ul class="ft-f"></ul><div class="ft-d"></div><p class="ft-n"></p></div>`;
    this.vids = [...el.querySelectorAll('video')]; this.box = el.querySelector('.ft-r'); this.bars = [...el.querySelectorAll('.ft-b b')];
    this.vids.forEach((x) => { x.muted = true; x.addEventListener('ended', () => { if (x === this.vids[this.k] && this.on && !this.paused) this.go(this.n + 1); }); });
    el.addEventListener('click', (e) => {
      const q = (s) => e.target.closest(s); let b; if (this.mute) { this.mute = false; e.preventDefault(); return; }
      if ((b = q('[data-ft]'))) this.go(this.n + +b.dataset.ft); else if ((b = q('[data-who]'))) this.go(b.dataset.who === 'o' ? 0 : 3);
      else if (q('[data-ftp]')) { this.paused = !this.paused; this.still = false; this.sync(); this.label(); }
      else if ((b = q('[data-fadd]'))) this.o.add(b.dataset.fadd.split(','), b.querySelector('img'));
    });
    // سحب لليمين أو اليسار، مثل الستوري. والنزول والصعود يبقى للصفحة
    let s = null; this.box.addEventListener('pointerdown', (e) => { s = { x: e.clientX, y: e.clientY }; });
    this.box.addEventListener('pointerup', (e) => { if (!s) return; const dx = e.clientX - s.x, dy = e.clientY - s.y; s = null; if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy) * 1.2) { this.go(this.n + (dx < 0 ? 1 : -1) * (document.documentElement.dir === 'rtl' ? -1 : 1)); this.mute = true; setTimeout(() => { this.mute = false; }, 80); } });
    this.box.addEventListener('pointercancel', () => { s = null; });
    this.io = new IntersectionObserver(([e]) => { this.on = e.intersectionRatio > 0.35; if (this.on) this.seen = true; this.sync(); }, { threshold: [0, 0.35, 0.6] }); this.io.observe(this.box);
    document.addEventListener('visibilitychange', () => this.sync());
    // العمق: الكوب الحقيقي يطلع من الإطار ويتحرك أسرع من الصورة
    if (!o.still) { let q = 0; addEventListener('scroll', () => { if (q || !this.seen) return; q = requestAnimationFrame(() => { q = 0; const r = this.box.getBoundingClientRect(); if (r.bottom < -80 || r.top > innerHeight + 80) return; const c = Math.max(-1, Math.min(1, (r.top + r.height / 2 - innerHeight / 2) / innerHeight)); el.style.setProperty('--z', c.toFixed(3)); }); }, { passive: true }); }
    this.vids[0].poster = v('img/p/o1.webp'); this.vids[0].dataset.s = 'o1'; this.vids[0].classList.add('now');
  }
  get who() { return SHOTS[this.n][0]; }
  /** النصوص والأسعار حسب اللغة والمتوفر */
  render(lang) {
    const t = this.t = T[lang] ?? T.ar, $ = (s) => this.el.querySelector(s); $('.ft-k span').textContent = t.k; $('h5').textContent = t.h; $('.ft-p').textContent = t.p; this.box.setAttribute('aria-label', t.k);
    this.el.querySelectorAll('[data-who]').forEach((b) => { const [n, s] = t.who[b.dataset.who]; b.querySelector('b').textContent = n; b.querySelector('small').textContent = s; b.setAttribute('aria-label', t.see(n)); });
    $('.prev').setAttribute('aria-label', t.prev); $('.next').setAttribute('aria-label', t.next);
    $('.ft-f').innerHTML = t.f.map(([a, b]) => `<li><b>${a}</b><span>${b}</span></li>`).join(''); $('.ft-n').textContent = t.note;
    const I = ['o', 'y'].map((w) => this.o.item(CUP[w])), all = I.every((x) => !x.off);
    $('.ft-t').innerHTML = ['o', 'y'].map((w, i) => { const x = I[i]; return `<button type="button" class="ft-cup" data-of="${w}" ${x.off ? 'disabled' : `data-fadd="${CUP[w]}"`}><img src="${x.img}" alt="" loading="lazy" decoding="async"><span><small>${t.cup[w]}</small><b>${x.name}</b></span><em>${x.off ? t.out : `<i>${t.add}</i>${x.price}`}</em></button>`; }).join('');
    $('.ft-d').innerHTML = all ? `<button type="button" class="ft-duo" data-fadd="${CUP.o},${CUP.y}"><span class="im">${I.map((x) => `<img src="${x.thumb}" alt="" loading="lazy" decoding="async">`).join('')}</span><span><b>${t.duo}</b><small>${t.duoB}</small></span><em>${this.o.sum([CUP.o, CUP.y])}</em></button>` : '';
    this.label(); this.show();
  }
  label() { const b = this.el.querySelector('[data-ftp]'); b.classList.toggle('off', this.paused); b.setAttribute('aria-label', this.paused ? this.t.play : this.t.stop); }
  show() {
    const [a, b] = this.t.s[this.n], c = this.el.querySelector('.ft-c'), w = this.who; c.children[0].textContent = a; c.children[1].textContent = b;
    this.el.querySelectorAll('[data-who]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.who === w)); this.bars.forEach((x, i) => { x.style.transform = `scaleX(${i < this.n ? 1 : 0})`; });
    this.el.querySelectorAll('.ft-cup').forEach((x) => x.classList.toggle('now', x.dataset.of === w)); if (!this.o.still) c.animate?.([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
  /** اللقطة الثانية تتجهز بالفيديو المخفي، وبعدها تذوب فوگ الأولى */
  go(i) {
    const n = (i + SHOTS.length) % SHOTS.length; if (n === this.n) return; this.n = n; const old = this.vids[this.k], now = this.vids[this.k ^= 1], s = SHOTS[n];
    if (now.dataset.s !== s) { now.dataset.s = s; now.removeAttribute('src'); now.poster = v(`img/p/${s}.webp`); if (now.error || now.currentSrc) now.load(); } else if (now.currentSrc) now.currentTime = 0;
    now.classList.add('now'); old.classList.remove('now'); this.show(); setTimeout(() => { if (old !== this.vids[this.k]) old.pause(); }, 460); this.sync();
  }
  sync() {
    const x = this.vids[this.k], run = this.on && !this.paused && !document.hidden; this.vids.forEach((y) => { if (y !== x || !run) y.pause(); });
    if (run) { if (!x.getAttribute('src')) x.src = v(`img/p/${x.dataset.s}.mp4`); x.play().catch(() => {}); if (!this.raf) this.raf = requestAnimationFrame(() => this.tick()); }
  }
  tick() {
    this.raf = 0; const x = this.vids[this.k]; this.bars[this.n].style.transform = `scaleX(${Math.min(1, x.currentTime / LAST)})`;
    const y = this.vids[this.k ^ 1], s = SHOTS[(this.n + 1) % SHOTS.length]; if (x.currentTime > 1.5 && y.dataset.s !== s && !y.classList.contains('now')) { y.dataset.s = s; y.poster = v(`img/p/${s}.webp`); y.preload = 'auto'; y.src = v(`img/p/${s}.mp4`); y.load(); } // اللي بعدها تتجهز بدري
    if (this.on && !this.paused && !document.hidden) this.raf = requestAnimationFrame(() => this.tick());
  }
}
export { SHOTS, T as FIT_TXT };
