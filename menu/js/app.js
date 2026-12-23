import { SHOP, DEPTS, HOT_GROUPS, EXTRAS, SUGARS, SIZES, ING, byId, inCat, catsOf, deptOf, pickOf, fromPrice, allergensOf, partsOf, extraName, extraPrice, extrasOf } from './data.js';
import * as O from './order.js';
import { TXT, LANGS } from './i18n.js';
import { SLOGAN } from './slogans.js';
import { Stage, cupImg } from './stage.js';
import { inkOn, dusk } from './color.js';
import { MOODS, pairOf, forMood, forCart } from './taste.js';
import { Account } from './account.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const FIRST = 'strawberry_matcha';
const WALNUT_PHOTO = ['strawberry_protein', 'oreo_protein'];

/* ───── حفظ محلي بموبايل الزبون فقط ───── */
const db = { get(k, d) { try { return JSON.parse(localStorage.getItem('chai.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('chai.' + k, JSON.stringify(v)); } catch { /* تصفح خاص */ } } };
let lang = LANGS.some((l) => l[0] === db.get('lang')) ? db.get('lang') : 'ar';
const asCart = (a) => (Array.isArray(a) ? a.map(O.cleanLine).filter(Boolean) : []);
let cart = asCart(db.get('cart', []));
let form = { type: 'delivery', name: '', phone: '', address: '', table: '', note: '', ...db.get('form', {}) };
let last = asCart(db.get('last', []));
const tableHash = /^#table-(\d{1,2})$/.exec(location.hash); // QR الطاولة: الرابط وبآخره #table-5
if (tableHash && O.tableNo(tableHash[1])) { form.type = 'table'; form.table = tableHash[1]; }
let t = TXT[lang];
const nm = (x) => x[lang] ?? x.ar;
const slogan = (d) => SLOGAN[d.id][{ ar: 0, en: 1, ku: 2 }[lang]];
const price = (d) => `${fromPrice(d) ? `<small>${t.from}</small> ` : ''}${O.money(d.price)} <small>${t.cur}${d.unit ? ' ' + t.per[d.unit] : ''}</small>`;
const sep = () => (lang === 'en' ? ', ' : '، ');
const tone = (d) => `--tint:${d.tint};--tink:${inkOn(d.tint)};--dusk:${dusk(d.tint)}`;
/** زر + يضيف بضغطة. إذا الصنف لازم ينختار بيه نكهة، يفتح التفاصيل بدل ما يختار مكان الزبون */
const plus = (d) => `<button class="plus" type="button" ${d.opts?.must ? `data-open="${d.id}" aria-label="${esc(t.open(nm(d)))}"` : `data-quick="${d.id}" aria-label="${esc(t.quick(nm(d)))}"`}></button>`;

/* ───── المسرح ───── */
const mem = { drinks: 'fresh_milk', sweets: 'cake', dumplings: 'dumplings' }; let dept = ''; // آخر صنف بكل قسم، حتى يرجعله
const stage = new Stage({ reduced, hook: () => t.hook, name: nm, slogan, ing: (i) => nm(ING[i]), step: (n) => t.step(n), change: deck });
function deck(d, cat) {
  const l = stage.list, i = stage.i, dial = $('#dial'), dp = deptOf(cat); mem[dp] = cat; if (dp !== dept) { dept = dp; renderCats(); }
  $('#hname').textContent = nm(d); $('#slog').textContent = slogan(d); $('#desc').textContent = d.food ? nm(d.desc) : ''; $('#hint').hidden = reduced;
  $('#cta').innerHTML = d.soldOut ? `<button class="btn" type="button" disabled>${t.soldOut}</button>` : `<button class="btn" type="button" data-open="${d.id}"><span>${d.food && !d.opts ? t.view : t.tune}</span><b>${price(d)}</b></button>${plus(d)}`;
  const nx = pairOf(d); $('#after').innerHTML = `<button type="button" data-show="${nx.id}"><img src="${cupImg(nx)}" alt=""><span>${t.pair}: <b>${nm(nx)}</b></span></button>`;
  dial.hidden = l.length < 2; dial.max = Math.max(1, l.length - 1); dial.value = i; dial.style.setProperty('--p', i / Math.max(1, l.length - 1)); dial.setAttribute('aria-label', t.dial); dial.setAttribute('aria-valuetext', nm(d));
  for (const [id, off, x] of [['#prev', i === 0, t.prev], ['#next', i >= l.length - 1, t.next]]) { const b = $(id); b.disabled = off; b.setAttribute('aria-label', x); }
  $$('#cats [data-cat],#cats [data-item]').forEach((b) => { const on = b.dataset.item ? b.dataset.item === d.id : b.dataset.cat === cat; b.setAttribute('aria-pressed', on); if (on) center(b); });
  $$('#depts button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.dept === dp));
}
function center(b) { const c = b.parentElement, a = b.getBoundingClientRect(), z = c.getBoundingClientRect(); c.scrollBy({ left: a.left - z.left - (z.width - a.width) / 2, behavior: reduced ? 'auto' : 'smooth' }); }
function renderNav() {
  $('#nav').setAttribute('aria-label', t.dept);
  $('#depts').innerHTML = DEPTS.map((d) => `<button type="button" data-dept="${d.id}">${nm(d)}</button>`).join('') + `<a href="#menu">${t.all}</a>`;
renderCats();
}
/** أصناف القسم المفتوح. الدامبلنغ صنفين بس، فنحطهم مباشرة */
function renderCats() {
  const c = dept ? catsOf(dept) : []; $('#cats').innerHTML = `<button type="button" class="ask" id="unsure">${t.unsure}</button>` + (c.length === 1 ? inCat(c[0].id).map((d) => `<button type="button" data-item="${d.id}">${nm(d)}</button>`) : c.map((x) => `<button type="button" data-cat="${x.id}">${nm(x)}</button>`)).join('');
}

/* ───── القائمة السريعة ───── */
const badge = (d) => (d.best ? t.best : d.trend ? t.trend : d.isNew ? t.new : '');
const row = (d) => `<li class="${d.food ? 'fd' : ''}${d.soldOut ? ' out' : ''}" style="${tone(d)}"><img src="${cupImg(d)}" alt="" loading="lazy" decoding="async"><div><button type="button" data-open="${d.id}" aria-label="${esc(t.open(nm(d)))}">${nm(d)}${badge(d) ? ` <em>${badge(d)}</em>` : ''}</button><p>${slogan(d)}</p></div><span class="rp">${d.soldOut ? t.soldOut : price(d)}</span>${d.soldOut ? '' : plus(d)}</li>`;
function renderList() {
  const body = (c) => (c.id === 'hot' ? HOT_GROUPS.map((g) => `<h5>${nm(g)}</h5><ul class="rows">${inCat('hot').filter((d) => d.g === g.id).map(row).join('')}</ul>`).join('') : `<ul class="rows">${inCat(c.id).map(row).join('')}</ul>`);
  $('#jump').setAttribute('aria-label', t.jump); $('#jump').innerHTML = DEPTS.map((d) => `<a href="#l-${d.id}">${nm(d)}</a>`).join('');
  $('#list').innerHTML = DEPTS.map((d) => { const c = catsOf(d.id); return `<section class="dep" id="l-${d.id}"><h3>${nm(d)}</h3>${c.map((x) => `<section class="cat">${c.length > 1 ? `<h4>${nm(x)}</h4>` : ''}${body(x)}</section>`).join('')}</section>`; }).join('');
}

/* ───── السلة والشريط ───── */
function saveCart() { db.set('cart', cart); renderBar(); }
function renderBar() {
  const n = O.cartCount(cart), b = $('#cartn'); b.hidden = !n; b.textContent = n; $('#cartbtn').setAttribute('aria-label', t.openCart(n));
  const bar = $('#cartbar'); bar.innerHTML = `<span>${t.cart}: ${t.items(n, cart.some((l) => byId[l.id].food))}</span><span>${O.money(O.cartTotal(cart))} ${t.cur}</span>`; bar.hidden = !n || onStage;
  $('#reorder').innerHTML = !n && last.length ? `<button type="button" class="btn" id="reb">${t.reorder}</button>` : '';
}
function bump() { const b = $('#cartbtn'); b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
let toastT;
function toast(msg, undo) {
  const el = $('#toast'); el.innerHTML = `<span>${esc(msg)}</span>${undo ? `<button type="button">${t.undo}</button>` : ''}`; el.classList.add('on'); if (undo) $('button', el).onclick = () => { undo(); el.classList.remove('on'); };
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 5000);
}
/** الكوب يطير للسلة */
function fly(id, from) {
  if (reduced || !from) return; const a = from.getBoundingClientRect(), z = $('#cartbtn').getBoundingClientRect(); if (!a.width) return; const im = new Image(); im.src = cupImg(byId[id]); im.alt = ''; im.className = 'fly'; const h = Math.min(a.height, innerHeight * 0.5);
  Object.assign(im.style, { height: h + 'px', left: a.left + a.width / 2 + 'px', top: a.top + a.height / 2 + 'px' }); document.body.append(im); const x = z.left + z.width / 2 - a.left - a.width / 2, y = z.top + z.height / 2 - a.top - a.height / 2;
  im.animate([{ transform: 'translate(-50%,-50%)' }, { transform: `translate(calc(-50% + ${x * 0.35}px),calc(-50% + ${y * 0.75 - 40}px)) rotate(200deg) scale(.45)`, offset: 0.6 }, { transform: `translate(calc(-50% + ${x}px),calc(-50% + ${y}px)) rotate(360deg) scale(.06)` }], { duration: 760, easing: 'cubic-bezier(.45,.05,.35,1)' }).finished.finally(() => { im.remove(); bump(); });
}
function put(line, idx = -1, from, also) {
  const before = cart; cart = idx < 0 ? O.addLine(cart, line) : O.replaceLine(cart, idx, line); if (also) cart = O.addLine(cart, { id: also, qty: 1 }); saveCart(); if (idx >= 0) return; if (from && !reduced) fly(line.id, from); else bump();
  toast(t.added([line.id, also].filter(Boolean).map((x) => nm(byId[x])).join(lang === 'en' ? ' and ' : lang === 'ku' ? ' و ' : ' و')), () => { cart = before; saveCart(); });
}

/* ───── تفاصيل الصنف وتخصيصه ───── */
const dd = $('#drink');
function openDrink(id, idx = -1) {
  const d = byId[id]; if (!d || d.soldOut) return; const old = idx >= 0 ? cart[idx] : null; const l = old ? { ...old, extras: [...old.extras] } : { id, size: 'big', sugar: 'normal', pick: pickOf(d)?.id, extras: [], note: '', qty: 1 };
  const pr = !old && pairOf(d); let also = ''; dd.style.cssText = tone(d); dd.classList.toggle('fd', !!d.food);
  const opt = (name, type, v, label, sub, on) => `<label class="opt"><input type="${type}" name="${name}" value="${v}" ${on ? 'checked' : ''}><span>${label}${sub ? `<small>${sub}</small>` : ''}</span></label>`;
  const inside = `<p class="lab">${t.inside}</p><ul class="ing" id="ding"></ul><p class="small">${d.food ? t.allergyFood : t.allergyNote}${WALNUT_PHOTO.includes(id) ? ' ' + t.walnutPhoto : ''}</p>`;
  dd.innerHTML = `<button class="x" type="button" data-close aria-label="${t.close}"></button>
    <div class="hd"><div><h2 id="dname" tabindex="-1">${nm(d)}</h2><p class="hslog">${slogan(d)}</p>${lang === 'en' ? '' : `<p class="en">${d.en}</p>`}</div><img src="${cupImg(d)}" alt=""></div>
    <form class="body" id="df" novalidate>
      ${d.food ? `<p class="desc">${nm(d.desc)}</p>` : inside}
      ${d.xl ? `<fieldset><legend>${t.size}</legend><div class="opts">${SIZES.map((s) => opt('size', 'radio', s.id, nm(s), `${O.money(s.id === 'xl' ? d.xl : d.price)} ${t.cur}`, l.size === s.id)).join('')}</div></fieldset>` : ''}
      ${d.opts ? `<fieldset><legend>${nm(d.opts)}</legend><div class="opts">${d.opts.list.map((o) => opt('pick', 'radio', o.id, nm(o), o.price ? `${O.money(o.price)} ${t.cur}` : o.sub ? nm(o.sub) : '', l.pick === o.id)).join('')}</div></fieldset>` : ''}
      ${d.food ? '' : `<fieldset><legend>${t.sugar}</legend><div class="opts">${SUGARS.map((s) => opt('sugar', 'radio', s.id, nm(s), '', l.sugar === s.id)).join('')}</div></fieldset>
      <fieldset><legend>${t.extras}</legend><div class="opts two">${extrasOf(d).map((e) => opt('extras', 'checkbox', e.id, extraName(e, d, lang), extraPrice(e, d) ? `+${O.money(extraPrice(e, d))} ${t.cur}` : t.free0, l.extras.includes(e.id))).join('')}</div></fieldset>`}
      ${d.food ? `<div class="in">${inside}</div>` : ''}
      ${pr ? `<fieldset><legend>${t.pairAdd}</legend><label class="opt mate" style="${tone(pr)}"><input type="checkbox" name="also" value="${pr.id}"><span><img src="${cupImg(pr)}" alt=""><b>${nm(pr)}<small>${slogan(pr)}</small></b><em>+${O.money(pr.price)}</em></span></label></fieldset>` : ''}
      <div class="fld"><label for="dnote">${t.note}</label><input type="text" id="dnote" name="note" maxlength="120" value="${esc(l.note)}" placeholder="${esc(d.food ? t.notePhF : t.notePh)}"></div>
      ${d.food === 'dumplings' ? `<figure class="sees"><figcaption><b>${t.sees}</b>${t.seesB}</figcaption><img src="img/d/box.webp" width="900" height="631" loading="lazy" alt=""><img src="img/d/bag.webp" width="631" height="631" loading="lazy" alt=""></figure>` : ''}
    </form>
    <div class="buy"><div class="step" role="group" aria-label="${t.qty}"><button type="button" data-q="-1" aria-label="${t.less}"><i></i></button><output id="dq" aria-live="polite">${l.qty}</output><button type="button" class="p" data-q="1" aria-label="${t.more}"><i></i></button></div><button class="btn" type="button" id="dadd"><span>${old ? t.save : t.add}</span><b id="dpr"></b></button></div>`;
  const f = $('#df');
  const upd = () => {
    const fd = new FormData(f); l.size = fd.get('size') ?? 'big'; l.sugar = fd.get('sugar'); l.pick = fd.get('pick') ?? undefined; also = fd.get('also') ?? ''; l.extras = fd.getAll('extras'); l.note = fd.get('note');
    $('#dpr').textContent = `${O.money(O.lineTotal(l) + (also ? byId[also].price : 0))} ${t.cur}`; $('#dq').textContent = l.qty; dd.classList.toggle('xl', l.size === 'xl' || l.pick === 'family');
    const plus = d.cat === 'protein' && l.extras.includes('protein') ? ['walnut'] : [];
    $('#ding').innerHTML = [...partsOf(d, l.pick).filter((i) => !ING[i].how), ...plus].map((i) => `<li><i style="--c:${ING[i].c}"></i>${nm(ING[i])}</li>`).join('') + allergensOf(d, l.extras, l.pick).map((a) => `<li class="al">${t.allergy[a]}</li>`).join('');
  };
  f.oninput = upd; f.onsubmit = (e) => { e.preventDefault(); $('#dadd').click(); };
  $$('[data-q]', dd).forEach((b) => { b.onclick = () => { l.qty = clamp(l.qty + +b.dataset.q, 1, O.MAX_QTY); upd(); }; });
  $('#dadd').onclick = () => { const img = $('.hd img', dd); const box = { getBoundingClientRect: () => r }; const r = img.getBoundingClientRect(); dd.close(); put(l, idx, box, also); if (idx >= 0) openCart(); };
  upd(); dd.scrollTop = 0; dd.showModal(); $('#dname').focus({ preventScroll: true });
}
dd.addEventListener('close', () => { if (!dd.open) dd.innerHTML = ''; }); // إذا انفتح مشروب ثاني بنفس اللحظة، لا تفرّغه

/* ───── محتار؟ ───── */
const md = $('#mood');
function openMood(id, p = 0) {
  const x = `<button class="x" type="button" data-close aria-label="${t.close}"></button>`;
  md.innerHTML = id ? `${x}<div class="body" style="--tint:${MOODS.find((m) => m.id === id).c}"><h2 id="mname" tabindex="-1">${t.mood[id]}</h2><ul class="trio">${forMood(id, p).map((d, i) => `<li class="${d.food ? 'fd' : ''}" style="${tone(d)};--i:${i}"><button type="button" data-show="${d.id}" aria-label="${esc(t.see(nm(d)))}"><img src="${cupImg(d)}" alt=""></button><div><b>${nm(d)}</b><p>${slogan(d)}</p><span class="rp">${price(d)}</span></div>${plus(d)}</li>`).join('')}</ul>
    <div class="row">${MOODS.find((m) => m.id === id).d.length > 3 ? `<button type="button" class="btn" data-mood="${id}" data-p="${p + 1}">${t.other}</button>` : ''}<button type="button" class="btn ghost" data-mood="">${t.back}</button></div></div>`
    : `${x}<div class="body"><h2 id="mname" tabindex="-1">${t.moodT}</h2><p class="small">${t.moodB}</p><div class="moods">${MOODS.map((m, i) => `<button type="button" data-mood="${m.id}" class="${byId[m.d[0]].food ? 'fd' : ''}" style="--tint:${m.c};--i:${i}"><img src="${cupImg(byId[m.d[0]])}" alt=""><span>${t.mood[m.id]}</span></button>`).join('')}</div></div>`;
  if (!md.open) md.showModal(); md.scrollTop = 0; $('#mname').focus({ preventScroll: true });
}
/** يوديه لكوب معين والكوب يطير گدامه */
function show(id) { $$('dialog[open]').forEach((d) => d.close()); scrollTo({ top: 0, behavior: 'instant' }); stage.show(byId[id]); }
/** الدخولية مرة وحدة بكل زيارة */
function seen() { try { const s = sessionStorage.getItem('chai.seen'); sessionStorage.setItem('chai.seen', '1'); return s; } catch { return false; } }

/* ───── السلة والطلب ───── */
const cd = $('#cart-dlg'); let sent = null; let errs = []; let busy = false;
const saveForm = () => db.set('form', { ...form, table: '', type: form.type === 'table' ? 'delivery' : form.type });
const acc = new Account({ db, form, lang: () => lang, nm, toast, saveForm, reorder: (items) => { cart = asCart(items); saveCart(); openCart(); } });
function openCart() { errs = []; sent = null; renderCart(); if (!cd.open) cd.showModal(); cd.scrollTop = 0; }
function lineView(l, i) {
  const d = byId[l.id], k = pickOf(d, l.pick); const opts = [d.xl ? nm(SIZES.find((s) => s.id === l.size)) : '', k ? nm(k.full ?? k) : '', d.food ? '' : nm(SUGARS.find((s) => s.id === l.sugar)), ...EXTRAS.filter((e) => l.extras.includes(e.id)).map((e) => extraName(e, d, lang))].filter(Boolean).join(sep());
  return `<article class="line" style="${tone(d)}"><div class="pic"><img src="${cupImg(d)}" alt=""></div><div><h3>${nm(d)}</h3>${opts ? `<p>${opts}</p>` : ''}${l.note ? `<p>${esc(l.note)}</p>` : ''}<div class="lf"><div class="step" role="group" aria-label="${t.qty}: ${esc(nm(d))}"><button type="button" data-cq="${i},-1" aria-label="${l.qty === 1 ? t.remove : t.less}"><i></i></button><output>${l.qty}</output><button class="p" type="button" data-cq="${i},1" aria-label="${t.more}"><i></i></button></div><b>${O.money(O.lineTotal(l))} ${t.cur}</b></div><button class="lk" type="button" data-edit="${i}">${t.edit}</button> <button class="lk" type="button" data-del="${i}">${t.remove}</button></div></article>`;
}
function fld(k, label, type = 'text', extra = '') {
  const bad = errs.includes(k); return `<div class="fld${bad ? ' bad' : ''}"><label for="f-${k}">${label}</label><input id="f-${k}" name="${k}" type="${type}" value="${esc(form[k])}" ${extra} ${bad ? `aria-invalid="true" aria-describedby="e-${k}"` : ''}>${bad ? `<p class="er" id="e-${k}">${t.err[k]}</p>` : ''}</div>`;
}
/** الطاولة: يختار رقمها، ويشوف بثلاث خطوات شلون يوصله طلبه والدفع وين */
function tableView(sum) {
  const bad = errs.includes('table');
  return `<fieldset class="tb${bad ? ' bad' : ''}"><legend>${t.tableNo}</legend><div class="opts">${Array.from({ length: SHOP.tables }, (_, i) => `<label class="opt"><input type="radio" name="table" ${i ? '' : 'id="f-table"'} value="${i + 1}" ${O.tableNo(form.table) === i + 1 ? 'checked' : ''} ${bad ? 'aria-describedby="e-table"' : ''}><span>${i + 1}</span></label>`).join('')}</div>${bad ? `<p class="er" id="e-table">${t.err.table}</p>` : ''}</fieldset>
    <div class="pay"><b>${t.payT}</b><ol>${t.pay(sum).map((x) => `<li>${x}</li>`).join('')}</ol></div>`;
}
function renderCart() {
  const n = O.cartCount(cart); const head = `<button class="x" type="button" data-close aria-label="${t.close}"></button>`;
  if (!n) { cd.innerHTML = `${head}<div class="body"><h2 id="cname">${t.cart}</h2><div class="empty"><h3>${t.emptyT}</h3><p>${t.emptyB}</p>${last.length ? `<button type="button" class="btn" id="reb2">${t.reorder}</button>` : ''}</div></div>`; $('#reb2')?.addEventListener('click', () => { cart = last; saveCart(); renderCart(); }); return; }
  const del = form.type === 'delivery', tab = form.type === 'table', sum = `${O.money(O.cartTotal(cart))} ${t.cur}`;
  cd.innerHTML = `${head}<div class="body"><h2 id="cname">${t.cart}</h2>${sent ? `<div class="sent" role="status"><h3>${t.sentT}</h3><p>${sent.fail ? acc.t.fail : tab ? t.payS(sent.ref, sum) : t.sentB(sent.ref)}</p><a class="btn wide" target="_blank" rel="noopener" href="${esc(sent.href)}">${t.again}</a><button type="button" class="btn ghost wide" id="cdone">${t.done}</button></div>` : ''}
    ${cart.map(lineView).join('')}
    ${sent ? '' : `<section class="with"><h3>${t.withCart}</h3><ul>${forCart(cart).map((d) => `<li style="${tone(d)}"><button type="button" data-more="${d.id}" aria-label="${esc(t.quick(nm(d)))}"><img src="${cupImg(d)}" alt=""><span>${nm(d)}</span><b>+ ${O.money(d.price)}</b></button></li>`).join('')}</ul></section>`}
    <form id="cf" novalidate><fieldset><legend>${t.how}</legend><div class="opts">${['delivery', 'pickup', 'table'].map((k) => `<label class="opt"><input type="radio" name="type" value="${k}" ${form.type === k ? 'checked' : ''}><span>${t[k]}</span></label>`).join('')}</div></fieldset>
      ${del ? `<div class="ship">${O.freeDelivery(cart) ? t.free : `${t.toFree(O.toFree(cart))}<progress max="${SHOP.freeFrom}" value="${O.deptCount(cart, 'drinks')}" aria-hidden="true"></progress><p class="small">${t.byArea}</p>`}</div>` : ''}
      ${fld('name', t.name, 'text', 'autocomplete="name" maxlength="60"')}${tab ? tableView(sum) : fld('phone', t.phone, 'tel', 'autocomplete="tel" inputmode="tel" maxlength="20" dir="ltr"')}${del ? fld('address', t.address, 'text', `autocomplete="street-address" maxlength="200" placeholder="${esc(t.addressPh)}"`) : ''}${fld('note', t.orderNote, 'text', 'maxlength="200"')}
    </form><p class="sum"><span>${t.total}</span><span>${O.money(O.cartTotal(cart))} ${t.cur}</span></p><p class="small">${del ? t.cash + ' ' : ''}${!acc.shop ? t.sendHint : acc.demo ? acc.t.hintDemo : tab ? acc.t.hintIn : acc.t.hintWa}</p></div>
    <div class="buy"><a class="btn" id="send" target="_blank" rel="noopener" href="#" ${busy ? 'aria-busy="true"' : ''}><span>${busy ? acc.t.sending : acc.shop ? acc.t.send : t.send}</span><b>${O.money(O.cartTotal(cart))} ${t.cur}</b></a></div>`;
  const f = $('#cf'); f.onsubmit = (e) => { e.preventDefault(); $('#send').click(); };
  f.oninput = (e) => { form[e.target.name] = e.target.value; saveForm(); if (e.target.name === 'table' && errs.includes('table')) { errs = errs.filter((x) => x !== 'table'); keep(renderCart, '[name=table]:checked'); }
    if (e.target.name === 'type') { errs = []; keep(() => renderCart(), `[name=type][value=${form.type}]`); } };
  $('#send').onclick = async (e) => {
    if (busy) { e.preventDefault(); return; }
    errs = O.checkForm(form); if (errs.length) { e.preventDefault(); renderCart(); $('#f-' + errs[0])?.focus(); return; }
    const ref = O.orderRef(), text = O.waText(cart, form, { lang, ref }), href = O.waLink(text), a = e.currentTarget; last = cart; db.set('last', last); a.href = href;
    if (!acc.shop) { sent = { ref, href }; setTimeout(() => { renderCart(); cd.scrollTop = 0; renderBar(); }, 400); return; }
    if (tab || acc.demo) e.preventDefault(); // جوّه المحل يكفي الكاشير. بالتوصيل والاستلام ينفتح الواتساب بنسخة وياه
    busy = true; $('span', a).textContent = acc.t.sending; a.setAttribute('aria-busy', 'true');
    try { await acc.place({ cart, form, ref, text }); cart = []; sent = null; saveCart(); } catch (er) {
      if (er.body?.fields?.length) errs = er.body.fields; else sent = { ref, href, fail: true };
      if (er.body?.error === 'closed') { acc.shop = null; sent.fail = false; }
    } finally { busy = false; if (cd.open) { renderCart(); cd.scrollTop = 0; } }
  };
  $('#cdone')?.addEventListener('click', () => { cart = []; sent = null; saveCart(); cd.close(); });
}
function keep(fn, focusSel) { const y = cd.scrollTop; fn(); cd.scrollTop = y; if (focusSel) $(focusSel, cd)?.focus({ preventScroll: true }); }
cd.addEventListener('click', (e) => {
  const q = e.target.closest('[data-cq]'), ed = e.target.closest('[data-edit]'), rm = e.target.closest('[data-del]');
  if (q) { const [i, k] = q.dataset.cq.split(',').map(Number); cart = O.setQty(cart, i, cart[i].qty + k); sent = null; saveCart(); keep(renderCart, `[data-cq="${i},${k}"]`); }
  if (rm) { cart = O.setQty(cart, +rm.dataset.del, 0); sent = null; saveCart(); keep(renderCart, '.lk,.x'); }
  const mo = e.target.closest('[data-more]'); if (mo) { const d = byId[mo.dataset.more]; if (d.opts?.must) { cd.close(); openDrink(d.id); return; } cart = O.addLine(cart, { id: d.id, qty: 1 }); saveCart(); keep(renderCart, '[data-more]'); }
  if (ed) { cd.close(); openDrink(cart[+ed.dataset.edit].id, +ed.dataset.edit); }
});

/* ───── اللغة والبداية ───── */
let onStage = true;
function where() { const on = $('#stage').getBoundingClientRect().bottom > innerHeight * 0.5; if (on !== onStage) { onStage = on; $('.top').classList.toggle('solid', !on); renderBar(); } $('#toast').style.setProperty('--lift', on ? $('#deck').offsetHeight + 8 + 'px' : '86px'); }
function render() {
  t = TXT[lang]; const R = document.documentElement; R.lang = lang === 'ku' ? 'ckb' : lang; R.dir = lang === 'en' ? 'ltr' : 'rtl'; document.title = t.title;
  $$('[data-t]').forEach((e) => { e.textContent = t[e.dataset.t]; });
  $('#langs').setAttribute('aria-label', t.lang); $('#langs').innerHTML = LANGS.map(([k, s, n]) => `<button type="button" data-lang="${k}" aria-pressed="${k === lang}" aria-label="${n}" lang="${k === 'ku' ? 'ckb' : k}">${s}</button>`).join('');
  $('#foot').innerHTML = `<b dir="ltr">CHA i ENJOY</b><p>${t.addressText}</p><p>${t.open24}</p><p><a href="tel:+${SHOP.wa}" dir="ltr">${SHOP.phone}</a> <a href="${SHOP.map}" target="_blank" rel="noopener">${t.map}</a> <a href="https://www.instagram.com/${SHOP.instagram}" target="_blank" rel="noopener" dir="ltr">@${SHOP.instagram}</a></p>`;
  renderNav(); renderList(); renderBar(); acc.label();
}
document.addEventListener('click', (e) => {
  const x = (s) => e.target.closest(s); let b;
  if ((b = x('[data-quick]'))) put({ id: b.dataset.quick, qty: 1 }, -1, (b.closest('#cta') ? stage.imgs[stage.i] : b.closest('li')?.querySelector('img')) ?? b);
  else if ((b = x('[data-open]'))) openDrink(b.dataset.open);
  else if ((b = x('[data-lang]'))) { lang = b.dataset.lang; db.set('lang', lang); render(); stage.relabel(); deck(stage.d, stage.cat); stage.measure(); $(`[data-lang=${lang}]`).focus(); }
  else if ((b = x('[data-cat]'))) stage.open(b.dataset.cat);
  else if ((b = x('[data-item]'))) stage.go(stage.list.indexOf(byId[b.dataset.item]));
  else if ((b = x('[data-dept]'))) { if (b.dataset.dept !== dept) stage.show(inCat(mem[b.dataset.dept])[0]); }
  else if ((b = x('[data-show]'))) show(b.dataset.show);
  else if (x('#unsure')) openMood();
  else if ((b = x('[data-mood]'))) openMood(b.dataset.mood, +b.dataset.p || 0);
  else if (x('#prev')) stage.go(stage.i - 1);
  else if (x('#next')) stage.go(stage.i + 1);
  else if (x('#reb')) { cart = last; saveCart(); openCart(); }
  else if (x('#cartbtn') || x('#cartbar')) openCart();
  else if (x('[data-close]')) x('dialog').close();
});
$('#dial').addEventListener('input', (e) => stage.go(+e.target.value));
$$('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) d.close(); }));
render(); stage.open('fresh_milk', FIRST); if (!scrollY && !seen()) stage.enter(); where(); addEventListener('scroll', where, { passive: true }); addEventListener('resize', where);
