// مكتب الكاشير: صفحة الأصناف (غير متوفر مؤقتاً)، واقتراح بديل لصنف ناقص، وتعديل الطلب.
import { STOCK, CATS, DEPTS, SUGARS, SIZES, TEMPS, byId, keyOf, unitOf, isOff, tempOf, extrasOf, extraName, extraPrice, pickOf, face, sized, pic } from './data.js';
import { swapsFor } from './taste.js';
import { v } from './rev.js';
import * as F from './flow.js';
import * as O from './order.js';

const $ = (s, r = document) => r.querySelector(s), money = O.money;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), iqd = (n) => `${money(n)} د.ع`;
/** كل الأصناف بترتيب المنيو، والبحث يتساهل ويا الهمزات والتاء المربوطة */
const ALL = STOCK.map(unitOf).sort((a, b) => CATS.findIndex((c) => c.id === a.cat) - CATS.findIndex((c) => c.id === b.cat));
const flat = (s) => String(s).toLowerCase().replace(/[\u064b-\u0652]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/چ/g, 'ج').replace(/ڤ/g, 'ف').trim();
const hit = (u, q) => !q || flat(q).split(/\s+/).every((w) => flat(`${u.ar} ${u.d.en} ${CATS.find((c) => c.id === u.cat).ar}`).includes(w));
const temp = (d) => (d.twin && !d.ar.includes(TEMPS[tempOf(d)].ar) ? TEMPS[tempOf(d)].ar : '');
const img = (n) => v(`img/t/${n}.webp`);
const since = (at) => { const m = Math.max(0, Math.round((Date.now() - at) / 60000)), h = Math.round(m / 60), d = Math.round(h / 24); return m < 1 ? 'هسه' : m < 60 ? `من ${m === 1 ? 'دقيقة' : m === 2 ? 'دقيقتين' : m < 11 ? `${m} دقايق` : `${m} دقيقة`}` : h < 24 ? `من ${h === 1 ? 'ساعة' : h === 2 ? 'ساعتين' : h < 11 ? `${h} ساعات` : `${h} ساعة`}` : `من ${d === 1 ? 'يوم' : d === 2 ? 'يومين' : d < 11 ? `${d} أيام` : `${d} يوم`}`; };

export class Desk {
  /** c: { sheet, board(), act(id, action, data) يرجع الطلب أو يرمي خطأ, stock(keys, off), toast(msg, bad), closed() } */
  constructor(c) {
    this.c = c; this.q = ''; this.side = 'all'; this.id = 0;
    c.sheet.addEventListener('click', (e) => { const b = e.target.closest('[data-d]'); if (b) this.tap(b.dataset.d, b); });
    c.sheet.addEventListener('input', (e) => this.typed(e.target)); c.sheet.addEventListener('close', () => { if (c.sheet.open) return; this.id = 0; this.E = this.M = this.P = null; c.closed(); });
  }
  order() { return this.c.board()?.open.find((o) => o.id === this.id); }
  /** نافذة وحدة لكل الخطوات. تحافظ على مكان السكرول إذا نفس الخطوة */
  show(name, html, foot = '', shut = true) {
    const s = this.c.sheet, same = this.step === name && s.open, y = same ? s.scrollTop : 0; this.step = name; s.classList.add('wide');
    s.innerHTML = `<div>${html}</div><footer>${foot}${shut ? '<button type="button" class="btn line" data-close>سد</button>' : ''}</footer>`; if (!s.open) s.showModal(); s.scrollTop = y; if (!same) $('h2', s).focus({ preventScroll: true });
  }

  /* ───── صفحة الأصناف ───── */
  drawStock(el) {
    const S = this.c.board().stock ?? {}, n = Object.keys(S).length;
    if (!$('#st-q', el)) {
      el.innerHTML = `<h2>الأصناف</h2><p class="hint2">طفّي الصنف من يخلص، ويطلع بالمنيو «غير متوفر مؤقتاً» وبداله اقتراح. يبقى موقوف لحد ما ترجّعوه.</p><input id="st-q" type="search" placeholder="دوّر على صنف" aria-label="دوّر على صنف" autocomplete="off"><div class="filt" id="st-f"></div><div id="st-l"></div>`;
      $('#st-q', el).oninput = (e) => { this.q = e.target.value; this.drawStock(el); };
      el.addEventListener('click', (e) => { const f = e.target.closest('[data-side]'), a = e.target.closest('[data-allon]'); if (f) { this.side = f.dataset.side; this.drawStock(el); scrollTo(0, 0); } if (a) this.c.stock(Object.keys(this.c.board().stock), false); });
      el.addEventListener('change', (e) => { const k = e.target.dataset.sku; if (k) this.c.stock([k], !e.target.checked).catch(() => { e.target.checked = !e.target.checked; }); });
    }
    if (this.side === 'off' && !n) this.side = 'all';
    $('#st-f', el).innerHTML = [['all', 'الكل'], ...DEPTS.map((d) => [d.id, d.ar]), ...(n ? [['off', `غير المتوفر ${n}`]] : [])].map(([k, t]) => `<button type="button" data-side="${k}" aria-pressed="${this.side === k}">${t}</button>`).join('');
    const L = ALL.filter((u) => (this.side === 'all' || (this.side === 'off' ? S[u.key] : u.side === this.side)) && hit(u, this.q)), on = document.activeElement?.dataset?.sku;
    $('#st-l', el).innerHTML = (this.side === 'off' ? '<button type="button" class="btn line" data-allon>رجّع الكل متوفر</button>' : '') + (CATS.map((c) => [c, L.filter((u) => u.cat === c.id)]).filter(([, l]) => l.length).map(([c, l]) => `<section><h3>${c.ar}</h3><ul class="stl">${l.map((u) => `<li class="${S[u.key] ? 'off' : ''}"><label><img src="${img(u.img)}" alt="" loading="lazy"><span><b>${esc(u.ar)}${temp(u.d) ? ` <i>${temp(u.d)}</i>` : ''}</b><small>${S[u.key] ? `غير متوفر ${since(S[u.key].at)}${S[u.key].by ? `، ${esc(S[u.key].by)}` : ''}` : 'متوفر'}</small></span><input type="checkbox" role="switch" data-sku="${u.key}" ${S[u.key] ? '' : 'checked'} aria-label="${esc(`${u.ar} ${temp(u.d)}`.trim())} متوفر"></label></li>`).join('')}</ul></section>`).join('') || '<p class="none"><b>ماكو صنف بهذا الاسم</b>جرّبوا كلمة أقصر.</p>');
    if (on) $(`[data-sku="${on}"]`, el)?.focus({ preventScroll: true });
  }

  /* ───── صنف ناقص: السبب، والبدائل، وترسل للزبون ───── */
  miss(id, u) {
    this.id = +id; const o = this.order(); if (!o) return; const L = o.lines.filter((l) => !l.ask); if (!L.length) { this.c.toast('كل الأصناف ننتظر جوابها من الزبون', true); return; } if (!u && L.length === 1) u = L[0].u;
    if (!u) { this.show('which', `<h2 tabindex="-1">شنو الصنف الناقص؟</h2><div class="pickl">${L.map((l) => `<button type="button" data-d="miss:${l.u}"><img src="${img(l.img ?? l.id)}" alt=""><span><b>${l.qty} × ${esc(l.ar)}</b><small>${l.opts.map(esc).join('، ')}</small></span></button>`).join('')}</div>`); return; }
    const l = o.lines.find((x) => x.u === +u), it = o.items[o.lines.indexOf(l)], S = swapsFor(it, 3).map(keyOf); this.M = { u: +u, why: F.WHY[0].ar, own: '', pool: S, to: new Set(S), stop: true }; this.drawMiss();
  }
  drawMiss() {
    const o = this.order(), M = this.M, l = o?.lines.find((x) => x.u === M.u); if (!l) return this.c.sheet.close();
    const go = M.to.size && (M.own.trim() || M.why);
    this.show('miss', `<h2 tabindex="-1">${esc(l.ar)} غير متوفر</h2>
      <h3>شنو السبب؟ الزبون يشوفه</h3><div class="whys">${F.WHY.map((w, i) => `<button type="button" data-d="why:${i}" aria-pressed="${!M.own && M.why === w.ar}">${w.ar}</button>`).join('')}</div><input id="own" maxlength="80" placeholder="أو اكتبوا سبب ثاني" aria-label="سبب ثاني" value="${esc(M.own)}" autocomplete="off">
      <h3>نقترح عليه بداله</h3><div class="pickl">${M.pool.map((k) => { const x = unitOf(k), g = F.gap(l, { unit: this.priceAs(k, l, o) }); return `<button type="button" data-d="to:${k}" aria-pressed="${M.to.has(k)}"><img src="${img(x.img)}" alt=""><span><b>${esc(x.ar)}${temp(x.d) ? `، ${temp(x.d)}` : ''}</b><small>${g ? (g > 0 ? `زيادة ${iqd(g)}` : `أقل ${iqd(-g)}`) : 'نفس السعر'}</small></span><i></i></button>`; }).join('')}</div><button type="button" class="lk" data-d="more">اختار صنف ثاني من المنيو</button>
      <label class="set"><span>وقّفه بالمنيو<small>حتى محد غيره يطلبه، لحد ما ترجّعوه من «الأصناف».</small></span><input type="checkbox" id="stop" ${M.stop ? 'checked' : ''}></label>`,
    `<button type="button" class="btn" data-d="send" ${go ? '' : 'disabled'}>ارسل الاقتراح للزبون</button><button type="button" class="lk" data-d="edit:${o.id}">اتفقتوا وياه بالتلفون؟ عدّلوا الطلب مباشرة</button>`);
  }
  /** مفتاح الصنف الناقص نفسه، حتى ما ينعرض بدل نفسه */
  keyAt(l) { const o = this.order(), it = o.items[o.lines.indexOf(l)], own = [it.id, it.pick].filter(Boolean).join(':'); return STOCK.includes(own) ? own : it.id; }
  /** سعر البديل بنفس الإضافات اللي تنفع وياه */
  priceAs(k, l, o) { const x = unitOf(k), old = o.items[o.lines.indexOf(l)]; return O.unitPrice(O.cleanLine({ id: x.id, pick: x.pick, extras: x.d.food ? [] : old.extras ?? [], qty: 1 })); }

  /* ───── اختيار صنف من المنيو ───── */
  pick(title, side, done, back, not) { this.P = { title, side, q: '', done, back, not }; this.drawPick(); }
  drawPick() {
    const P = this.P; this.show('pick', `<h2 tabindex="-1">${P.title}</h2><input id="pk-q" type="search" placeholder="دوّر على صنف" aria-label="دوّر على صنف" autocomplete="off" value="${esc(P.q)}"><div class="filt">${DEPTS.map((d) => `<button type="button" data-d="side:${d.id}" aria-pressed="${P.side === d.id}">${d.ar}</button>`).join('')}</div><div class="pickl" id="pk-l"></div>`, '<button type="button" class="btn line" data-d="back">ارجع</button>', false); this.fillPick();
  }
  fillPick() { const P = this.P; $('#pk-l').innerHTML = ALL.filter((u) => (P.q ? true : u.side === P.side) && u.key !== P.not && !isOff(u.id, u.pick) && hit(u, P.q)).map((u) => `<button type="button" data-d="got:${u.key}"><img src="${img(u.img)}" alt="" loading="lazy"><span><b>${esc(u.ar)}${temp(u.d) ? `، ${temp(u.d)}` : ''}</b><small>${iqd(u.price)}</small></span></button>`).join('') || '<p>ماكو صنف متوفر بهذا الاسم.</p>'; }

  /* ───── تعديل الطلب ───── */
  edit(id) { this.id = +id; const o = this.order(); if (!o) return; this.E = { v: o.v ?? 0, open: -1, rows: o.items.map((x, i) => ({ ...structuredClone(x), u: o.lines[i].u ?? i + 1 })) }; this.drawEdit(); }
  /** الطلب مثل ما راح يصير، محسوب بنفس قواعد السيرفر */
  after() { try { return F.act(this.order(), 'edit', { v: this.E.v, lines: this.E.rows }, { who: 'x' }); } catch (e) { return e; } }
  drawEdit() {
    const o = this.order(), E = this.E; if (!o) return this.c.sheet.close(); const n = this.after(), ok = !(n instanceof Error), now = ok ? n : o, sum = E.rows.reduce((s, r) => { const old = o.lines.findIndex((l) => l.u === r.u), kept = old >= 0 && O.lineKey(o.items[old]) === O.lineKey(O.cleanLine(r)); return s + (kept ? o.lines[old].unit : O.unitPrice(r)) * r.qty; }, 0);
    const fee = !ok || !o.fee || n.fee.mode === o.fee.mode ? '' : n.fee.mode === 'free' ? 'صار بالطلب 5 مشاريب: التوصيل مجاني.' : 'صار أقل من 5 مشاريب، فالتوصيل مو مجاني: حددوا الأجرة بعد الحفظ.', due = ok && o.at.paid ? F.owed(n) : 0;
    this.show('edit', `<h2 tabindex="-1">عدّل طلب ${esc(o.name)} <small class="num">${esc(o.ref)}</small></h2>
      <ul class="edl">${E.rows.map((r, i) => this.row(r, i, o)).join('')}</ul><button type="button" class="btn line" data-d="add">ضيف صنف</button>`,
    `<p class="tot"><span>المجموع</span>${sum !== o.sum ? `<s>${money(o.sum)}</s>` : ''}<b>${iqd(sum)}</b></p>${fee ? `<p class="hot">${fee}</p>` : ''}${due ? `<p class="hot">${due > 0 ? `باقي على الزبون ${iqd(due)}` : `نرجّع للزبون ${iqd(-due)}`}</p>` : ''}${!ok && !['same', 'empty'].includes(n.code) ? `<p class="hot">${esc(n.message)}</p>` : ''}${E.rows.length ? '' : '<p class="hot">الطلب صار فارغ. ضيفوا صنف، أو سدّوا هذي واختاروا «ما نكدر ناخذه».</p>'}
      <button type="button" class="btn" data-d="save" ${ok ? '' : 'disabled'}>احفظ وخبّر الزبون</button>`);
  }
  row(r, i, o) {
    const d = byId[r.id], x = face(d, r.pick), was = o.lines.find((l) => l.u === r.u), opts = F.optsOf(r), open = this.E.open === i, S = d.opts ? d.opts.list : [];
    const chip = (a, on, t, no) => `<button type="button" data-d="${a}" aria-pressed="${!!on}" ${no ? 'disabled' : ''}>${t}</button>`;
    return `<li class="${was ? (was.id === r.id && O.lineKey(o.items[o.lines.indexOf(was)]) === O.lineKey(O.cleanLine(r)) && was.qty === r.qty ? '' : 'chg') : 'new'}${isOff(r.id, r.pick) ? ' off' : ''}"><img src="${img(pic(sized(x, r.size)))}" alt=""><div class="nm2"><h4>${esc((x.title ?? x).ar)}</h4><p>${opts.map(esc).join('، ')}${r.note ? ` · ${esc(r.note)}` : ''}</p>${isOff(r.id, r.pick) ? '<p class="red">غير متوفر هسه</p>' : ''}</div>
      <div class="stp" role="group" aria-label="العدد"><button type="button" data-d="q:${i}:-1" aria-label="${r.qty === 1 ? 'احذف' : 'نقّص واحد'}">${r.qty === 1 ? '×' : '−'}</button><output>${r.qty}</output><button type="button" data-d="q:${i}:1" aria-label="زيد واحد">+</button></div>
      <div class="tl"><button type="button" data-d="opt:${i}" aria-expanded="${open}">${d.food && !S.length ? 'ملاحظة' : 'الخيارات'}</button><button type="button" data-d="swap:${i}">بدّله</button><button type="button" data-d="del:${i}">احذفه</button></div>
      ${open ? `<div class="opn">${d.twin ? `<div class="chips">${[d, byId[d.twin]].sort((a) => (tempOf(a) === 'cold' ? -1 : 1)).map((y) => chip(`tw:${i}:${y.id}`, y === d, TEMPS[tempOf(y)].ar, isOff(y.id))).join('')}</div>` : ''}${d.xl ? `<div class="chips">${SIZES.map((s) => chip(`sz:${i}:${s.id}`, r.size === s.id, s.ar)).join('')}</div>` : ''}${S.length ? `<div class="chips wrap">${S.map((s) => chip(`pk:${i}:${s.id}`, r.pick === s.id, s.ar, isOff(d.id, s.id))).join('')}</div>` : ''}${d.food ? '' : `<div class="chips">${SUGARS.map((s) => chip(`sg:${i}:${s.id}`, r.sugar === s.id, s.ar)).join('')}</div>${extrasOf(d).length ? `<div class="chips wrap">${extrasOf(d).map((e) => chip(`ex:${i}:${e.id}`, r.extras.includes(e.id), `+ ${extraName(e, d, 'ar')}${extraPrice(e, d) ? ` <small>${money(extraPrice(e, d))}</small>` : ''}`)).join('')}</div>` : ''}`}<input data-note="${i}" maxlength="120" placeholder="ملاحظة على هذا الصنف" aria-label="ملاحظة على هذا الصنف" value="${esc(r.note)}"></div>` : ''}</li>`;
  }

  typed(t) {
    if (t.id === 'own') { this.M.own = t.value; $('[data-d=send]').disabled = !this.M.to.size; this.c.sheet.querySelectorAll('.whys button').forEach((b, i) => b.setAttribute('aria-pressed', !t.value.trim() && F.WHY[i].ar === this.M.why)); }
    else if (t.id === 'stop') this.M.stop = t.checked;
    else if (t.id === 'pk-q') { this.P.q = t.value; this.fillPick(); }
    else if (t.dataset.note) { this.E.rows[+t.dataset.note].note = t.value; $('[data-d=save]').disabled = this.after() instanceof Error; }
  }
  async tap(cmd, b) {
    const [a, x, y] = cmd.split(':'), key = cmd.slice(a.length + 1), M = this.M, E = this.E, P = this.P, r = E?.rows[+x], again = () => { this.drawEdit(); $(`[data-d="${cmd}"]`)?.focus({ preventScroll: true }); };
    if (a === 'miss') this.miss(this.id, +x);
    else if (a === 'why') { M.why = F.WHY[+x].ar; M.own = ''; this.drawMiss(); }
    else if (a === 'to') { if (M.to.has(key)) M.to.delete(key); else if (M.to.size < F.MAX_OPTS) M.to.add(key); else { this.c.toast('ثلاثة تكفي. شيلوا واحد حتى تضيفون غيره', true); return; } this.drawMiss(); $(`[data-d="${cmd}"]`).focus({ preventScroll: true }); }
    else if (a === 'more') { const l = this.order().lines.find((q) => q.u === M.u); this.pick('شنو نقترح بداله؟', byId[l.id].food ?? 'drinks', (k) => { if (!M.pool.includes(k)) M.pool.push(k); if (M.to.size >= F.MAX_OPTS) M.to.delete([...M.to].pop()); M.to.add(k); this.drawMiss(); }, () => this.drawMiss(), this.keyAt(l)); }
    else if (a === 'send') {
      b.disabled = true; const o = this.order(), l = o.lines.find((q) => q.u === M.u), it = o.items[o.lines.indexOf(l)], id = this.id, sku = this.keyAt(l);
      try { if (M.stop && STOCK.includes(sku) && !isOff(it.id, it.pick)) await this.c.stock([sku], true, true); await this.c.act(id, 'offer', { u: M.u, why: M.own.trim() || M.why, to: [...M.to].map((k) => { const q = unitOf(k); return { id: q.id, pick: q.pick }; }) }); this.c.sheet.close(); } catch { b.disabled = false; }
    }
    else if (a === 'edit') this.edit(x);
    else if (a === 'side') { P.side = x; P.q = ''; this.drawPick(); }
    else if (a === 'got') { this.P = null; P.done(key); }
    else if (a === 'back') { this.P = null; P.back(); }
    else if (a === 'q') { r.qty += +y; if (r.qty < 1) { E.rows.splice(+x, 1); E.open = -1; } r.qty = Math.min(r.qty, O.MAX_QTY); again(); }
    else if (a === 'del') { E.rows.splice(+x, 1); E.open = -1; this.drawEdit(); }
    else if (a === 'opt') { E.open = E.open === +x ? -1 : +x; again(); }
    else if (a === 'swap' || a === 'add') {
      const i = a === 'add' ? -1 : +x, side = i < 0 ? 'drinks' : byId[r.id].food ?? 'drinks';
      this.pick(i < 0 ? 'شنو نضيف؟' : 'شنو نحط بداله؟', side, (k) => { const u = unitOf(k), c = O.cleanLine({ id: u.id, pick: u.pick, size: 'big', sugar: r?.sugar, extras: [], note: '', qty: r?.qty ?? 1 }); if (i < 0) { const same = E.rows.find((y) => O.lineKey(O.cleanLine(y)) === O.lineKey(c)); if (same) same.qty += 1; else E.rows.push(c); } else E.rows[i] = { ...c, u: r.u }; E.open = -1; this.drawEdit(); }, () => this.drawEdit());
    }
    else if (a === 'tw') { r.id = y; r.extras = r.extras.filter((e) => extrasOf(byId[y]).some((q) => q.id === e)); this.drawEdit(); }
    else if (a === 'sz') { r.size = y; again(); } else if (a === 'pk') { r.pick = y; again(); } else if (a === 'sg') { r.sugar = y; again(); }
    else if (a === 'ex') { r.extras = r.extras.includes(y) ? r.extras.filter((e) => e !== y) : [...r.extras, y]; again(); }
    else if (a === 'save') { b.disabled = true; const id = this.id; try { await this.c.act(id, 'edit', { v: E.v, lines: E.rows }); this.c.sheet.close(); } catch (e) { b.disabled = false; if (e.body?.error === 'stale') this.edit(id); } }
  }
}
