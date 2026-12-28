// «شنو الجديد» و«اكتبولنا رأيكم». ينفتح من إشعار المنيو (/menu/?new)، والرأي وحده من الشريط الفوگاني ومن آخر الصفحة.
// الرأي يوصل لصاحب المحل بلوحته ويا اسم الزبون إذا عنده كارت الوفاء على هذا الموبايل. واللي ما عنده كارت يرسله بالواتساب.
import { waLink } from './order.js';
import { v } from './rev.js';

export const NEWS_TXT = {
  ar: {
    close: 'إغلاق', h: 'شنو الجديد بالمنيو؟',
    items: [
      ['t/strawberry_protein', 'قسم الأبطال', 'عمر وياسمين يتمرنون يم كوب البروتين، بطعم الفراولة أو الأوريو.', 'strawberry_protein'],
      ['t/mango_sago', 'اسحبوا وبدّلوا', 'من نص تفاصيل الكوب، يمين أو يسار، يجيكم المشروب اللي بعده.', 'mango_sago'],
      ['t/strawberry_matcha', 'شوفوا شنو بيه', 'انزلوا شوية وتطلع مكونات الكوب وحدة وحدة.', 'strawberry_matcha'],
      ['t/hot_chocolate', 'كل مرة جملة', 'كل ما تفتحوه تلقون كلام جديد على مشروبكم.', 'hot_chocolate'],
    ],
    go: 'شوفوه هسه', say: 'اكتبولنا رأيكم', strip: 'شفتوه؟ اكتبولنا رأيكم', stripB: 'حبيتوه لو لا؟ وشنو تريدون بعد؟',
    q: 'حبيتوه لو لا؟', yes: 'اي، حبيته', no: 'لا، مو كلش', w: 'شنو تريدون بعد؟', ph: 'مشروب، حلا، أو ميزة جديدة…', send: 'ارسلوا رأيكم', sending: 'دا نرسله…', wa: 'ارسلوه بالواتساب',
    who: 'يوصل لصاحب المحل مباشرة.', whoWa: 'ينفتح الواتساب ورأيكم مكتوب، وبس اضغطوا إرسال.', pick: 'اختاروا جواب أو اكتبوا كلمتين.', fail: 'ما وصل. جرّبوا مرة ثانية أو ارسلوه بالواتساب.',
    ok: 'وصل رأيكم', okB: 'شكراً إلكم. إذا رد صاحب المحل، يوصلكم الرد على كارت الوفاء.', waT: 'باقي ضغطة وحدة', okWa: 'كمّلوا الإرسال من الواتساب، وشكراً إلكم.', back: 'ارجعوا للمنيو',
  },
  en: {
    close: 'Close', h: 'What’s new in the menu?',
    items: [
      ['t/strawberry_protein', 'Champions corner', 'Omar and Yasmin train beside the protein cup, strawberry or Oreo flavour.', 'strawberry_protein'],
      ['t/mango_sago', 'Swipe to change', 'Swipe left or right, even in the middle of a cup’s details.', 'mango_sago'],
      ['t/strawberry_matcha', 'See what’s inside', 'Scroll down and the ingredients come out one by one.', 'strawberry_matcha'],
      ['t/hot_chocolate', 'New words each time', 'Every visit has a new line about your drink.', 'hot_chocolate'],
    ],
    go: 'See it now', say: 'Your opinion', strip: 'Seen it? Tell us what you think', stripB: 'Did you like it? What should we add?',
    q: 'Did you like it?', yes: 'Yes, I like it', no: 'Not really', w: 'What should we add?', ph: 'A drink, a dessert or a feature…', send: 'Send', sending: 'Sending…', wa: 'Send on WhatsApp',
    who: 'It goes straight to the owner.', whoWa: 'WhatsApp opens with your words ready. Just press send.', pick: 'Choose an answer or write a few words.', fail: 'It did not arrive. Try again or send it on WhatsApp.',
    ok: 'We got it', okB: 'Thank you. If the owner replies, you will see it on your loyalty card.', waT: 'One last tap', okWa: 'Finish sending in WhatsApp, and thank you.', back: 'Back to the menu',
  },
};
/** النص اللي يوصل لصاحب المحل. يرجع فاضي إذا الزبون ما اختار ولا كتب */
export function opinion(like, text = '') {
  const w = String(text).replace(/\s+/g, ' ').trim().slice(0, 400); if (!like && w.length < 3) return '';
  return ['رأي بالمنيو الجديد', like === 'yes' ? '😍 حبيته' : like === 'no' ? '🤔 مو كلش' : '', w && `يقترح: ${w}`].filter(Boolean).join('\n');
}
const ASK = 'chai.ask'; // هذي الزيارة: 1 = شاف الجديد وبعده ما كتب رأيه
const ses = { get: () => { try { return sessionStorage.getItem(ASK); } catch { return null; } }, set: (x) => { try { x ? sessionStorage.setItem(ASK, x) : sessionStorage.removeItem(ASK); } catch { /* تصفح خاص */ } } };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const FACE = { yes: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.2S3.6 15.4 3.6 9.3A4.6 4.6 0 0 1 12 6.9a4.6 4.6 0 0 1 8.4 2.4c0 6.1-8.4 10.9-8.4 10.9Z"/></svg>', no: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 5.5 4 4L8 20H4v-4Zm-2 2 4 4"/></svg>' };

export class News {
  /** c: { dlg, lang(), shop(), onStrip() } */
  constructor(c) {
    this.c = c; this.d = c.dlg; this.d.addEventListener('close', () => { if (!this.d.open) this.d.innerHTML = ''; });
    this.d.addEventListener('click', (e) => { if (e.target.closest('[data-news-say]')) this.open('say'); });
    const q = new URLSearchParams(location.search); if (q.has('new')) { q.delete('new'); const s = String(q); history.replaceState(null, '', location.pathname + (s && `?${s}`) + location.hash); ses.set('1'); this.first = true; }
  }
  get t() { return NEWS_TXT[this.c.lang()] ?? NEWS_TXT.ar; }
  /** الشريط الفوگاني يصير دعوة للرأي للي شاف الجديد */
  strip() { return ses.get() ? [this.t.strip, this.t.stripB] : null; }
  card() { try { return localStorage.getItem('lulu_card') || ''; } catch { return ''; } }
  start() { if (this.first) { this.first = false; this.open('new'); this.c.onStrip(); } }
  open(view) {
    const t = this.t, x = `<button class="x" type="button" data-close aria-label="${t.close}"></button>`, d = this.d;
    if (view === 'new') d.innerHTML = `${x}<div class="body"><h2 id="nw-h" tabindex="-1">${t.h}</h2><ul class="nw">${t.items.map(([p, h, b, id], i) => `<li style="--i:${i}"><button type="button" data-show="${id}"><img src="${v(`img/${p}.webp`)}" alt=""><span><b>${h}</b><small>${b}</small></span></button></li>`).join('')}</ul><div class="row"><button type="button" class="btn main" data-close>${t.go}</button><button type="button" class="btn ghost" data-news-say>${t.say}</button></div></div>`;
    else {
      const wa = !this.card() || this.c.shop()?.mode !== 'server';
      d.innerHTML = `${x}<form class="body" novalidate><h2 id="nw-h" tabindex="-1">${t.q}</h2><div class="vote" role="radiogroup" aria-labelledby="nw-h">${['yes', 'no'].map((k) => `<label><input type="radio" name="like" value="${k}"><span>${FACE[k]}${t[k]}</span></label>`).join('')}</div><label class="fld" for="nw-w">${t.w}</label><textarea id="nw-w" name="w" rows="3" maxlength="400" placeholder="${esc(t.ph)}"></textarea><p class="small" id="nw-m" role="status">${wa ? t.whoWa : t.who}</p><button class="btn main wide">${wa ? t.wa : t.send}</button></form>`;
      const f = d.querySelector('form'); f.onsubmit = (e) => { e.preventDefault(); this.send(f, wa); }; f.oninput = () => { const m = f.querySelector('#nw-m'); m.textContent = wa ? t.whoWa : t.who; m.classList.remove('bad'); };
    }
    if (!d.open) d.showModal(); d.scrollTop = 0; d.querySelector('#nw-h').focus({ preventScroll: true });
  }
  async send(f, wa) {
    const t = this.t, m = f.querySelector('#nw-m'), b = f.querySelector('.btn'), text = opinion(f.like.value, f.w.value); if (this.busy) return;
    const say = (s, bad) => { m.textContent = s; m.classList.toggle('bad', !!bad); };
    if (!text) { say(t.pick, true); f.querySelector('input').focus(); return; }
    if (wa) { open(waLink(text), '_blank', 'noopener'); this.thanks(t.waT, t.okWa); return; }
    this.busy = true; b.disabled = true; b.textContent = t.sending;
    try { await this.c.shop().opinion(this.card(), text); this.thanks(t.ok, t.okB); } catch (er) {
      say(er.status === 429 && er.message ? er.message : t.fail, true); b.disabled = false; b.textContent = t.send;
      if (!f.querySelector('.alt')) b.insertAdjacentHTML('afterend', `<button type="button" class="btn ghost wide alt">${t.wa}</button>`); f.querySelector('.alt').onclick = () => this.send(f, true);
    } finally { this.busy = false; }
  }
  thanks(h, b) { const t = this.t; ses.set(''); this.c.onStrip(); this.d.innerHTML = `<button class="x" type="button" data-close aria-label="${t.close}"></button><div class="body thx"><i>${FACE.yes}</i><h2 id="nw-h" tabindex="-1">${h}</h2><p>${b}</p><button type="button" class="btn main wide" data-close>${t.back}</button></div>`; this.d.querySelector('#nw-h').focus({ preventScroll: true }); }
}
