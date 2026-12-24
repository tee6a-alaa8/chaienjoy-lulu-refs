// حساب الزبون ومتابعة الطلب. الحساب نفسه حساب كارت الوفاء إذا موجود على هذا الموبايل، والبيانات تبقى عند الزبون.
import { connect, random } from './shop.js';
import { ding } from './bell.js';
import { v } from './rev.js';
import { money, waLink } from './order.js';
import { SHOP, byId } from './data.js';
import * as F from './flow.js';
import { say, stateOf } from './voice.js';

const TXT = {
  ar: {
    me: 'حسابي', hi: (n) => (n ? `هلا ${n}` : 'هلا بيك'), sub: 'بياناتك تبقى بهذا الموبايل، وتنكتب وحدها بالطلب الجاي.', name: 'الاسم', phone: 'رقم الموبايل', address: 'عنوان التوصيل', save: 'احفظ بياناتي', saved: 'انحفظت بياناتك', bad: 'رقم الموبايل لازم يكون عراقي، مثل 07701234567.',
    orders: 'طلباتي', none: 'أول طلب إلك يطلع هنا، وتكدر تعيده بضغطة.', again: 'أعد الطلب', follow: 'تابعه', wipe: 'امسح بياناتي وطلباتي من هذا الموبايل', wiped: 'انمسحت بياناتك',
    card: 'كارت الوفاء', cardOf: (s, p) => `${s} من ${p} أختام`, free: (n) => (n === 1 ? 'عندك كوب مجاني ينتظرك' : `عندك ${n} أكواب مجانية`), cardOpen: 'افتح كارتك', cardNew: 'سوّي كارت الوفاء', cardWhy: 'كل كوب بالمحل ختم، وتجمعهم لكوب مجاني.',
    steps: { delivery: ['وصلنا', 'يتحضّر', 'بالطريق', 'وصلك'], pickup: ['وصلنا', 'يتحضّر', 'جاهز', 'استلمته'], table: ['وصلنا', 'الدفع', 'يتحضّر', 'جاهز'], transfer: ['وصلنا', 'التحويل', 'يتحضّر', 'بالطريق', 'وصلك'] },
    isle: { new: 'ننتظر الموافقة', pay: 'ادفع عند الكاشير', 'pay.fee': 'نحسب التوصيل', 'pay.transfer': 'باقي التحويل', making: 'دا يتحضّر', 'ready.call': 'جاهز، استلمه', 'ready.bring': 'جايك للطاولة', 'ready.road': 'بالطريق إلك', done: 'بالعافية', rejected: 'نعتذر منك', cancelled: 'انلغى' },
    type: { delivery: 'توصيل', pickup: 'استلام من المحل', table: 'طاولة' }, no: 'رقم الطلب', cashier: (m) => `ادفع ${m} عند الكاشير`, tell: (r) => `اذكر رقم طلبك ${r}، ونبدي التحضير على طول.`, trSum: (m) => `حوّل ${m}`, trTo: 'على حساب المحل', trName: 'باسم', trNo: 'رقم الحساب يوصلك بالواتساب من المحل.', copy: 'انسخ الرقم', copied: 'انّسخ الرقم', slip: 'دز صورة الوصل بالواتساب', slipMsg: (r, m) => `هلا، حوّلت ${m} عن طلب ${r}. هذا الوصل:`, how: 'الدفع', cash: 'كاش عند الاستلام', transfer: 'تحويل', paid: 'واصل، شكراً إلك', eta: (n) => `يجهز تقريباً خلال ${n} دقيقة`,
    items: 'اختياراتك', sum: 'مجموع الطلب', ship: 'التوصيل', gift: 'هدية منا إلك', free0: 'مجاني', ask: 'ننتظر تأكيد العنوان', total: 'الكلي', address2: 'العنوان',
    notify: 'خبّرني بإشعار أول ما يجهز', notified: 'تمام، يوصلك إشعار بكل خطوة', ios: 'بالآيفون: مشاركة، ثم إضافة إلى الشاشة الرئيسية، وافتح المنيو من هناك.', denied: 'الإشعارات مقفولة بهذا المتصفح. خلّي هذي الصفحة مفتوحة، وتشوف الحالة هنا.',
    wa: 'ارسل نسخة بالواتساب', waSee: 'شوف نص رسالة الواتساب', call: 'اتصل بالمحل', cancel: 'ألغي الطلب', sure: 'متأكد؟ اضغط مرة ثانية حتى ينلغي', back: 'ارجع للمنيو', off: 'انقطع الاتصال، ونحاول نحدّث الحالة.',
    send: 'ارسل الطلب', sending: 'دا نرسل طلبك', hintWa: 'يوصل للكاشير مباشرة، وينفتح الواتساب بنسخة مرتبة منه، وبس اضغط إرسال.', hintIn: 'يوصل للكاشير مباشرة، وتتابعه من موبايلك.', hintDemo: 'نسخة تجربة: ينفتح الواتساب والطلب مكتوب جاهز، ويطلع هم بشاشة الكاشير التجريبية. ما يوصل للمحل إلا إذا ضغطت إرسال داخل الواتساب.', fail: 'ما وصل الطلب للكاشير. ارسله بالواتساب، أو جرّب مرة ثانية.', demo: 'تجربة: شوف شاشة الكاشير', crew: 'دخول الكادر', close: 'إغلاق', cur: 'د.ع',
  },
  en: {
    me: 'My account', hi: (n) => (n ? `Hello ${n}` : 'Hello'), sub: 'Your details stay on this phone and fill in your next order.', name: 'Name', phone: 'Mobile number', address: 'Delivery address', save: 'Save my details', saved: 'Your details are saved', bad: 'Use an Iraqi mobile number, like 07701234567.',
    orders: 'My orders', none: 'Your first order will show here, ready to repeat.', again: 'Order again', follow: 'Follow', wipe: 'Delete my details and orders from this phone', wiped: 'Your details are deleted',
    card: 'Loyalty card', cardOf: (s, p) => `${s} of ${p} stamps`, free: (n) => (n === 1 ? 'You have a free cup waiting' : `You have ${n} free cups`), cardOpen: 'Open my card', cardNew: 'Get the loyalty card', cardWhy: 'Every cup at the shop is a stamp towards a free one.',
    steps: { delivery: ['Received', 'Making', 'On the way', 'Delivered'], pickup: ['Received', 'Making', 'Ready', 'Collected'], table: ['Received', 'Payment', 'Making', 'Ready'], transfer: ['Received', 'Transfer', 'Making', 'On the way', 'Delivered'] },
    isle: { new: 'Awaiting the shop', pay: 'Pay at the cashier', 'pay.fee': 'Pricing delivery', 'pay.transfer': 'Transfer needed', making: 'Being made', 'ready.call': 'Ready to collect', 'ready.bring': 'Coming to you', 'ready.road': 'On the way', done: 'Enjoy', rejected: 'We’re sorry', cancelled: 'Cancelled' },
    type: { delivery: 'Delivery', pickup: 'Pickup', table: 'Table' }, no: 'Order', cashier: (m) => `Pay ${m} at the cashier`, tell: (r) => `Give your order number, ${r}, and we start right away.`, trSum: (m) => `Transfer ${m}`, trTo: 'to the shop’s account', trName: 'Name', trNo: 'The shop will send you the account number on WhatsApp.', copy: 'Copy the number', copied: 'Number copied', slip: 'Send the receipt on WhatsApp', slipMsg: (r, m) => `هلا، حوّلت ${m} عن طلب ${r}. هذا الوصل:`, how: 'Payment', cash: 'Cash on delivery', transfer: 'Transfer', paid: 'Received, thank you', eta: (n) => `Ready in about ${n} minutes`,
    items: 'Your choices', sum: 'Order total', ship: 'Delivery', gift: 'Our gift to you', free0: 'Free', ask: 'Waiting to confirm the address', total: 'Total', address2: 'Address',
    notify: 'Notify me when it’s ready', notified: 'Done. You’ll be notified at each step', ios: 'On iPhone: Share, then Add to Home Screen, and open the menu from there.', denied: 'Notifications are blocked in this browser. Keep this page open to see the status.',
    wa: 'Send a copy on WhatsApp', waSee: 'See the WhatsApp message', call: 'Call the shop', cancel: 'Cancel order', sure: 'Sure? Press again to cancel', back: 'Back to the menu', off: 'Connection lost. We keep trying to update the status.',
    send: 'Send order', sending: 'Sending your order', hintWa: 'It goes straight to the cashier, and WhatsApp opens with a neat copy for you to send.', hintIn: 'It goes straight to the cashier, and you follow it on your phone.', hintDemo: 'Trial version: WhatsApp opens with the order written, and it also shows on the trial cashier screen. The shop only gets it if you press send in WhatsApp.', fail: 'The order did not reach the cashier. Send it on WhatsApp, or try again.', demo: 'Trial: open the cashier screen', crew: 'Staff sign-in', close: 'Close', cur: 'IQD',
  },
};
const $ = (s, r = document) => r.querySelector(s), esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const sk = stateOf;

export class Account {
  /** c: { db, form, lang(), toast(msg), reorder(items), nm(item) } */
  constructor(c) {
    this.c = c; this.shop = null; this.list = c.db.get('orders', []); this.list = Array.isArray(this.list) ? this.list : []; this.track = $('#track'); this.acct = $('#acct'); this.live = null; this.lost = 0;
    this.ready = connect().then((s) => { this.shop = s; const q = new URLSearchParams(location.search).get('order'); if (q && s) { history.replaceState(null, '', location.pathname + location.hash); this.follow(q); } this.tick(); setInterval(() => document.visibilityState === 'visible' && this.tick(), 5000); return s; });
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && this.tick());
    $('#mebtn').onclick = () => this.openMe(); $('#isle').onclick = () => this.open(this.active());
    for (const d of [this.track, this.acct]) d.addEventListener('click', (e) => this.click(e));
    this.track.addEventListener('close', () => { const o = this.list.find((x) => x.token === this.now); if (o && !F.isOpen(o)) { o.seen = true; this.keep(); } this.now = null; this.label(); });
  }
  get t() { return TXT[this.c.lang()] ?? TXT.ar; }
  get demo() { return this.shop?.mode === 'demo'; }
  iqd(n) { return `${money(n)} ${this.t.cur}`; }
  keep() { this.list = this.list.slice(0, 15); this.c.db.set('orders', this.list); }
  active() { return this.list.find((o) => F.isOpen(o)) ?? this.list.find((o) => !o.seen); }
  /** الزر بالنص فوق: يصير حالة الطلب إذا أكو طلب شغّال */
  label() {
    const o = this.shop && this.active(), b = $('#isle'); b.hidden = !o; $('.brand').hidden = !!o; $('#mebtn').setAttribute('aria-label', this.t.me);
    if (o) { const s = `<i class="${F.isOpen(o) ? '' : 'end'}"></i><span>${this.t.isle[sk(o)]}</span>`; if (b.innerHTML !== s) b.innerHTML = s; b.setAttribute('aria-label', `${this.t.no} ${o.ref}: ${this.t.isle[sk(o)]}`); }
  }
  merge(o) { const i = this.list.findIndex((x) => x.token === o.token), was = this.list[i]; const n = { ...was, ...o }; if (i < 0) this.list.unshift(n); else this.list[i] = n; this.keep(); return was; }

  /** يرسل السلة للكاشير. يرمي خطأ إذا ما وصلت */
  async place({ cart, form, ref, text }) {
    this.bell ??= ding(); this.bell.unlock(); let card; try { card = localStorage.getItem('lulu_card') || undefined; } catch { /* تصفح خاص */ }
    const o = await this.shop.send({ key: random(24), ref, lang: this.c.lang(), items: cart, form, card }); this.merge({ ...o, text }); this.open(o);
    if (this.shop.mode === 'server' && 'Notification' in window && Notification.permission === 'granted') this.shop.notifyMe(o.token).catch(() => {});
  }
  async tick() {
    if (!this.shop) return; this.label(); const L = this.list.filter(F.isOpen); if (!L.length) return;
    for (const o of L) try { const n = await this.shop.get(o.token); this.lost = 0; this.news(n); } catch (e) { if (e.status === 404) { o.status = 'cancelled'; o.seen = true; this.keep(); } else if (++this.lost === 3 && this.track.open) this.draw(); }
    this.label();
  }
  news(n) {
    const was = this.merge(n); if (this.now === n.token && JSON.stringify({ ...was, ...n }) !== JSON.stringify(was)) this.draw();
    if (was && was.status !== n.status) { this.bell?.start(); navigator.vibrate?.([160, 80, 160]); if (this.now !== n.token) this.c.toast(say(n, this.c.lang())[0]); }
  }
  async follow(token) { try { this.merge(await this.shop.get(token)); this.open(this.list.find((o) => o.token === token)); } catch { /* رابط قديم */ } }

  open(o) { if (!o) return; this.now = o.token; this.sure = false; document.querySelectorAll('dialog[open]').forEach((d) => d !== this.track && d.close()); this.draw(); if (!this.track.open) this.track.showModal(); this.track.scrollTop = 0; $('#tr-h').focus({ preventScroll: true }); this.label(); }
  draw() {
    const o = this.list.find((x) => x.token === this.now); if (!o) return; const t = this.t, [h, p] = say(o, this.c.lang()), tr = F.byTransfer(o), S = t.steps[tr ? 'transfer' : o.type], open = F.isOpen(o), dead = ['rejected', 'cancelled'].includes(o.status);
    const at = o.type === 'table' || tr ? { new: 0, pay: 1, making: 2, ready: 3, done: tr ? 5 : 4 }[o.status] : { new: 0, making: 1, ready: 2, done: 4 }[o.status], y = this.track.scrollTop, fee = o.fee;
    const pics = [...new Set(o.lines.map((l) => l.id))].filter((id) => byId[id]).slice(0, 3);
    this.track.innerHTML = `<button class="x" type="button" data-close aria-label="${t.close}"></button>
      <div class="scene${open ? ' live' : ''}" style="--tint:${byId[pics[0]]?.tint ?? '#c9a26a'}">${pics.map((id, i) => `<img src="${v(`img/c/${id}.webp`)}" alt="" style="--i:${i}">`).join('')}</div>
      <div class="body"><p class="tno">${o.type === 'table' ? `${t.type.table} ${o.table}` : t.type[o.type]}<span>${o.ref}</span></p><h2 id="tr-h" tabindex="-1" aria-live="polite">${h}</h2><p class="lead">${o.status === 'rejected' && o.reason ? `${esc(o.reason)}. ` : ''}${p}</p>${this.lost > 2 ? `<p class="er">${t.off}</p>` : ''}
      ${dead ? '' : `<ol class="way">${S.map((s, i) => `<li class="${i < at ? 'done' : i === at ? 'now' : ''}" ${i === at ? 'aria-current="step"' : ''}><i></i>${s}</li>`).join('')}</ol>`}
      ${o.status === 'pay' && tr ? this.transfer(o) : o.status === 'pay' ? `<div class="payup"><b>${t.cashier(this.iqd(F.total(o)))}</b><p>${t.tell(o.ref)}</p></div>` : ''}${o.eta && ['pay', 'making'].includes(o.status) ? `<p class="eta">${t.eta(o.eta)}</p>` : ''}
      ${o.status === 'new' && this.shop.mode === 'server' && !(window.Notification?.permission === 'granted') ? `<button type="button" class="btn wide" data-a="notify">${t.notify}</button>` : ''}
      ${this.demo && open ? `<a class="btn wide" href="cashier.html">${t.demo}</a>` : ''}
      <section class="bill"><h3>${t.items}</h3><ul>${o.lines.map((l) => `<li><b>${l.qty}</b><span>${esc(byId[l.id] ? this.c.nm(byId[l.id]) : l.ar)}${l.opts.length && this.c.lang() === 'ar' ? `<small>${l.opts.map(esc).join('، ')}</small>` : ''}</span><em>${money(l.unit * l.qty)}</em></li>`).join('')}</ul>
        <p><span>${t.sum}</span><b>${this.iqd(o.sum)}</b></p>${fee ? `<p class="${fee.mode}"><span>${t.ship}</span><b>${fee.mode === 'gift' ? t.gift : fee.mode === 'free' ? t.free0 : fee.mode === 'fee' ? this.iqd(fee.amount) : t.ask}</b></p>${fee.mode === 'ask' ? '' : `<p class="all"><span>${t.total}</span><b>${this.iqd(F.total(o))}</b></p>`}<p><span>${t.how}</span><b>${tr ? (o.at.paid ? t.paid : t.transfer) : t.cash}</b></p><p class="ad"><span>${t.address2}</span><span>${esc(o.address)}</span></p>` : ''}</section>
      <div class="more">${o.text ? `<a class="btn ghost wide" target="_blank" rel="noopener" href="${esc(waLink(o.text))}">${t.wa}</a>${this.demo ? `<details><summary>${t.waSee}</summary><pre>${esc(o.text)}</pre></details>` : ''}` : ''}
        <a class="btn ghost wide" href="tel:+${SHOP.wa}">${t.call}</a>${open ? '' : `<button type="button" class="btn wide" data-a="again" data-tk="${o.token}">${t.again}</button>`}${o.status === 'new' ? `<button type="button" class="lk" data-a="cancel">${this.sure ? t.sure : t.cancel}</button>` : ''}</div></div>`;
    this.track.scrollTop = y;
  }

  /** بطاقة التحويل: المبلغ الكامل ورقم الحساب، وزر يدز الوصل. قبل ما تتحدد الأجرة ما يطلع مبلغ، حتى ما يحوّل ناقص */
  transfer(o) {
    if (o.fee.mode === 'ask') return ''; const t = this.t, a = o.transfer, m = this.iqd(F.total(o));
    return `<div class="payup"><b>${t.trSum(m)}</b><p>${t.trTo}</p>${a?.number ? `<div class="acc">${a.label ? `<span>${esc(a.label)}</span>` : ''}<strong>${esc(a.number)}</strong>${a.name ? `<span>${t.trName}: ${esc(a.name)}</span>` : ''}</div><button type="button" class="btn copy" data-a="copy" data-n="${esc(a.number)}">${t.copy}</button>` : `<p>${t.trNo}</p>`}<a class="btn" target="_blank" rel="noopener" href="${esc(waLink(t.slipMsg(o.ref, `${money(F.total(o))} د.ع`)))}">${t.slip}</a></div>`;
  }
  openMe() { this.drawMe(); if (!this.acct.open) this.acct.showModal(); this.acct.scrollTop = 0; $('#ac-h').focus({ preventScroll: true }); if (this.shop?.mode === 'server') this.loadCard(); }
  drawMe(bad) {
    const t = this.t, f = this.c.form, L = this.list, dt = new Intl.DateTimeFormat(this.c.lang() === 'en' ? 'en-GB' : 'ar-IQ-u-nu-latn', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
    const fld = (k, type, x = '') => `<div class="fld${bad && k === 'phone' ? ' bad' : ''}"><label for="ac-${k}">${t[k]}</label><input id="ac-${k}" name="${k}" type="${type}" value="${esc(f[k])}" ${x} ${bad && k === 'phone' ? 'aria-invalid="true" aria-describedby="ac-er"' : ''}>${bad && k === 'phone' ? `<p class="er" id="ac-er">${t.bad}</p>` : ''}</div>`;
    this.acct.innerHTML = `<button class="x" type="button" data-close aria-label="${t.close}"></button><div class="body"><h2 id="ac-h" tabindex="-1">${esc(t.hi(f.name.trim().split(/\s+/)[0]))}</h2><p class="small">${t.sub}</p>
      <div id="ac-card">${this.cardHtml ?? ''}</div>
      <section><h3>${t.orders}</h3>${L.length ? `<ul class="hist">${L.map((o) => `<li><img src="${v(`img/t/${o.lines?.[0]?.id}.webp`)}" alt=""><div><b>${o.lines.map((l) => `${l.qty} × ${esc(byId[l.id] ? this.c.nm(byId[l.id]) : l.ar)}`).join(this.c.lang() === 'en' ? ', ' : '، ')}</b><small>${dt.format(o.at.new)} · ${this.iqd(F.total(o))} · ${t.isle[sk(o)]}</small></div><button type="button" class="lk" data-a="${F.isOpen(o) ? 'open' : 'again'}" data-tk="${o.token}">${F.isOpen(o) ? t.follow : t.again}</button></li>`).join('')}</ul>` : `<p class="small">${t.none}</p>`}</section>
      <form id="ac-f" novalidate>${fld('name', 'text', 'autocomplete="name" maxlength="60"')}${fld('phone', 'tel', 'autocomplete="tel" inputmode="tel" maxlength="20" dir="ltr"')}${fld('address', 'text', 'autocomplete="street-address" maxlength="200"')}<button class="btn wide">${t.save}</button></form>
      ${L.length || f.name || f.phone || f.address ? `<button type="button" class="lk" data-a="wipe">${t.wipe}</button>` : ''}${this.demo ? `<a class="btn ghost wide" href="cashier.html">${t.demo}</a>` : this.shop?.mode === 'server' ? `<a class="lk crew" href="/cashier">${t.crew}</a>` : ''}</div>`;
    $('#ac-f').onsubmit = (e) => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.target)); Object.assign(f, d); if (d.phone.trim() && !F.phoneOk(d.phone)) { this.drawMe(true); $('#ac-phone').focus(); return; } this.c.saveForm(); this.drawMe(); this.c.toast(t.saved); };
  }
  async loadCard() {
    let tk; try { tk = localStorage.getItem('lulu_card'); } catch { /* تصفح خاص */ } const c = tk && await this.shop.card(tk).catch(() => null), t = this.t;
    this.cardHtml = c ? `<a class="loy" href="/card.html?t=${encodeURIComponent(tk)}"><b>${t.card}</b><span class="dots" aria-hidden="true">${Array.from({ length: c.perReward }, (_, i) => `<i class="${i < c.stamps ? 'on' : ''}"></i>`).join('')}</span><span>${t.cardOf(c.stamps, c.perReward)}${c.rewards ? `. ${t.free(c.rewards)}` : ''}</span><em>${t.cardOpen}</em></a>` : `<a class="loy" href="/"><b>${t.card}</b><span>${t.cardWhy}</span><em>${t.cardNew}</em></a>`;
    const el = $('#ac-card'); if (el) el.innerHTML = this.cardHtml;
  }
  async click(e) {
    const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a, o = this.list.find((x) => x.token === (b.dataset.tk ?? this.now)), t = this.t;
    if (a === 'open') this.open(o);
    else if (a === 'again') { this.track.close(); this.acct.close(); this.c.reorder(o.items); }
    else if (a === 'copy') { try { await navigator.clipboard.writeText(b.dataset.n); b.textContent = t.copied; setTimeout(() => { b.textContent = t.copy; }, 2200); } catch { getSelection().selectAllChildren($('.acc strong', this.track)); } }
    else if (a === 'wipe') { this.list = this.list.filter(F.isOpen); this.keep(); Object.assign(this.c.form, { name: '', phone: '', address: '', note: '' }); this.c.saveForm(); this.drawMe(); this.c.toast(t.wiped); }
    else if (a === 'cancel') { if (!this.sure) { this.sure = true; this.draw(); $('[data-a=cancel]', this.track).focus(); return; } try { this.merge(await this.shop.cancel(o.token)); } catch (er) { this.c.toast(er.message); await this.tick(); } this.draw(); this.label(); }
    else if (a === 'notify') { b.disabled = true; const r = await this.shop.notifyMe(o.token).catch(() => ({ ok: false })); this.c.toast(r.ok ? t.notified : r.reason === 'ios' ? t.ios : t.denied); if (r.ok) this.draw(); else b.disabled = false; }
  }
}
