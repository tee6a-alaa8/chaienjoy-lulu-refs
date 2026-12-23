import { SHOP, DEPTS, CATS, HOT_GROUPS, EXTRAS, SUGARS, SIZES, ING, DRINKS, REAL, byId, inCat, allergensOf, extraName } from './data.js';
import * as O from './order.js';
import { TXT, LANGS } from './i18n.js';
import { SLOGAN } from './slogans.js';
import { Film, FILMS, hasFilm, poster } from './film.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ramp = (x, a, b) => clamp((x - a) / (b - a));
const smooth = (x) => x * x * (3 - 2 * x);
const HERO = 'strawberry_matcha';
const WALNUT_PHOTO = ['strawberry_protein', 'oreo_protein'];

/* ───── حفظ محلي بموبايل الزبون فقط ───── */
const db = { get(k, d) { try { return JSON.parse(localStorage.getItem('chai.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('chai.' + k, JSON.stringify(v)); } catch { /* تصفح خاص */ } } };
let lang = LANGS.some((l) => l[0] === db.get('lang')) ? db.get('lang') : 'ar';
const asCart = (a) => (Array.isArray(a) ? a.map(O.cleanLine).filter(Boolean) : []);
let cart = asCart(db.get('cart', []));
let form = { type: 'delivery', name: '', phone: '', address: '', table: '', note: '', ...db.get('form', {}) };
let last = asCart(db.get('last', []));
let dept = 'drinks';
const tableHash = /^#table-(\d{1,3})$/.exec(location.hash); // QR الطاولة: menu/#table-5
if (tableHash) { form.type = 'table'; form.table = tableHash[1]; }
let t = TXT[lang];
const nm = (x) => x[lang] ?? x.ar;
const slogan = (d) => SLOGAN[d.id][{ ar: 0, en: 1, ku: 2 }[lang]];
const price = (n) => `${O.money(n)} <small>${t.cur}</small>`;
const photo = (d) => `img/p/${d.id}.webp`;

/* ───── بطاقات المنيو ───── */
function pic(d, lazy = true) {
  const film = hasFilm(d.id);
  return `<div class="pic${film ? ' film' : ''}" style="--tint:${d.tint}">${d.isNew || d.best ? `<span class="badge">${d.best ? t.best : t.new}</span>` : ''}<img src="${film ? poster(d.id) : photo(d)}" alt="" ${lazy ? 'loading="lazy"' : ''} decoding="async" width="400" height="480">${film ? `<span class="play">${t.takeApart}</span>` : ''}</div>`;
}
const card = (d) => `<article class="card${d.soldOut ? ' out' : ''}">${pic(d)}<div class="in"><h4><button type="button" data-open="${d.id}" aria-label="${esc(t.open(nm(d)))}">${nm(d)}</button></h4><p class="sl">${slogan(d)}</p><div class="pr"><span>${d.xl ? `<small>${t.from}</small> ` : ''}${price(d.price)}</span>${d.soldOut ? `<small>${t.soldOut}</small>` : `<button class="plus" type="button" data-quick="${d.id}" aria-label="${esc(t.quick(nm(d)))}"></button>`}</div></div></article>`;

function renderMenu() {
  $('#depts').setAttribute('aria-label', t.dept);
  $('#depts').innerHTML = DEPTS.map((d) => `<button type="button" role="tab" id="tab-${d.id}" aria-controls="list" aria-selected="${d.id === dept}" tabindex="${d.id === dept ? 0 : -1}" data-dept="${d.id}">${nm(d)}</button>`).join('');
  const chips = $('#chips'); chips.hidden = dept !== 'drinks'; chips.setAttribute('aria-label', t.cats);
  const list = $('#list'); list.setAttribute('role', 'tabpanel'); list.setAttribute('aria-labelledby', 'tab-' + dept);
  if (dept !== 'drinks') {
    list.innerHTML = `<div class="soon"><h2>${t.soonT[dept]}</h2><p>${t.soonB}</p><a class="btn" target="_blank" rel="noopener" href="${esc(O.waLink(t.askMsg[dept]))}">${t.ask}</a></div>`; return;
  }
  chips.innerHTML = CATS.map((c, i) => `<a href="#${c.id}" ${i ? '' : 'aria-current="true"'}>${nm(c)}</a>`).join('');
  list.innerHTML = CATS.map((c) => `<section class="cat" id="${c.id}"><h2>${nm(c)}</h2>${c.id === 'hot' ? HOT_GROUPS.map((g) => `<h3>${nm(g)}</h3><div class="grid">${inCat('hot').filter((d) => d.g === g.id).map(card).join('')}</div>`).join('') : `<div class="grid">${inCat(c.id).map(card).join('')}</div>`}</section>`).join('');
  spy();
}
let io;
function spy() {
  io?.disconnect();
  io = new IntersectionObserver((es) => { const e = es.find((x) => x.isIntersecting); if (!e) return; $$('#chips a').forEach((a) => { const on = a.hash === '#' + e.target.id; if (on) { a.setAttribute('aria-current', 'true'); const c = $('#chips'); c.scrollBy({ left: a.getBoundingClientRect().left - c.getBoundingClientRect().left - c.clientWidth / 2 + a.offsetWidth / 2, behavior: reduced ? 'auto' : 'smooth' }); } else a.removeAttribute('aria-current'); }); }, { rootMargin: '-135px 0px -70% 0px' });
  $$('.cat').forEach((s) => io.observe(s));
}

/* ───── السلة والشريط ───── */
function saveCart() { db.set('cart', cart); renderBar(); }
function renderBar() {
  const n = O.cartCount(cart); const b = $('#cartn'); b.hidden = !n; b.textContent = n; $('#cartbtn').setAttribute('aria-label', t.openCart(n));
  const bar = $('#cartbar'); bar.innerHTML = `<span>${t.cart} · ${t.items(n)}</span><span>${O.money(O.cartTotal(cart))} ${t.cur}</span>`; bar.hidden = !n || heroOn;
  const r = $('#reorder'); r.innerHTML = !n && last.length && dept === 'drinks' ? `<button type="button" class="btn ghost rebtn" id="reb">${t.reorder}</button>` : '';
}
function bump() { const b = $('#cartbtn'); b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
let toastT;
function toast(msg, undo) {
  const el = $('#toast'); el.innerHTML = `<span>${esc(msg)}</span>${undo ? `<button type="button">${t.undo}</button>` : ''}`; el.classList.add('on'); if (undo) $('button', el).onclick = () => { undo(); el.classList.remove('on'); };
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 5000);
}
function put(line, idx = -1) { const before = cart; cart = idx < 0 ? O.addLine(cart, line) : O.replaceLine(cart, idx, line); saveCart(); bump(); if (idx < 0) toast(t.added(nm(byId[line.id])), () => { cart = before; saveCart(); }); }

/* ───── صفحة المشروب ───── */
// الصورة الحقيقية أول شي، وصورة المنيو بلمسة
function stills(d) {
  const r = REAL[d.id], menu = `<img class="cut" src="${photo(d)}" alt="${esc(nm(d))}">`; if (!r) return menu;
  const cap = r === 'hot_cup' ? t.realCup : t.realPic;
  return `<img class="shot" src="img/r/${r}.webp" alt="${esc(nm(d))}، ${cap}">${menu}<div class="views">${[[cap, 1], [t.menuPic, 0]].map(([x, v]) => `<button type="button" data-view="${v}" aria-pressed="${!!v}">${x}</button>`).join('')}</div>`;
}
let film = null, anim = 0;
const dd = $('#drink');
function openDrink(id, idx = -1) {
  const d = byId[id]; if (!d || d.soldOut) return; const old = idx >= 0 ? cart[idx] : null; const l = old ? { ...old, extras: [...old.extras] } : { id, size: 'big', sugar: 'normal', extras: [], note: '', qty: 1 };
  const withFilm = hasFilm(id); stopFilm(); dd.style.setProperty('--tint', d.tint);
  const opt = (name, type, v, label, sub, on) => `<label class="opt"><input type="${type}" name="${name}" value="${v}" ${on ? 'checked' : ''}><span>${label}${sub ? `<small>${sub}</small>` : ''}</span></label>`;
  dd.innerHTML = `<button class="x" type="button" data-close aria-label="${t.close}"></button><div class="duo">
    <div class="run${withFilm ? ' long' : ''}"><div class="stage${withFilm ? '' : REAL[id] ? ' photo real' : ' photo'}">${withFilm ? `<canvas role="img" aria-label="${esc(nm(d))}"></canvas><div class="mist" aria-hidden="true"><i></i><i></i><i></i></div><ol class="tags" aria-hidden="true">${FILMS[id].labels.map((x) => `<li>${nm(ING[x.i])}</li>`).join('')}</ol>
      <div class="ttl" aria-hidden="true"><p class="kick">${slogan(d)}</p><p class="big">${nm(d)}</p></div>
      <div class="scrub"><p class="hint">${t.heroHint}</p><input type="range" min="0" max="100" value="0" aria-label="${t.filmHint}"><button type="button" id="apart">${t.takeApart}</button><button type="button" id="tune">${t.heroOpen}</button></div>` : stills(d)}</div></div>
    <div class="side"><form class="body" id="df" novalidate>
      <h2 id="dname" class="disp">${nm(d)}</h2><p class="slog">${slogan(d)}</p>${lang === 'en' ? '' : `<p class="en">${d.en}</p>`}
      <p class="small" style="margin-top:12px;font-weight:700">${t.inside}</p><ul class="ing" id="ding"></ul><p class="small">${t.allergyNote}${WALNUT_PHOTO.includes(id) ? ' ' + t.walnutPhoto : ''}</p>
      ${d.xl ? `<fieldset><legend>${t.size}</legend><div class="opts">${SIZES.map((s) => opt('size', 'radio', s.id, nm(s), `${O.money(s.id === 'xl' ? d.xl : d.price)} ${t.cur}`, l.size === s.id)).join('')}</div></fieldset>` : ''}
      <fieldset><legend>${t.sugar}</legend><div class="opts">${SUGARS.map((s) => opt('sugar', 'radio', s.id, nm(s), '', l.sugar === s.id)).join('')}</div></fieldset>
      <fieldset><legend>${t.extras}</legend><div class="opts two">${EXTRAS.map((e) => opt('extras', 'checkbox', e.id, extraName(e, d, lang), `+${O.money(e.price)} ${t.cur}`, l.extras.includes(e.id))).join('')}</div></fieldset>
      <div class="fld"><label for="dnote">${t.note}</label><input type="text" id="dnote" name="note" maxlength="120" value="${esc(l.note)}" placeholder="${esc(t.notePh)}"></div>
    </form></div>
    <div class="buy"><div class="step" role="group" aria-label="${t.qty}"><button type="button" data-q="-1" aria-label="${t.less}"><i></i></button><output id="dq" aria-live="polite">${l.qty}</output><button type="button" class="p" data-q="1" aria-label="${t.more}"><i></i></button></div><button class="btn" type="button" id="dadd"><span>${old ? t.save : t.add}</span><b id="dpr"></b></button></div></div>`;
  const f = $('#df');
  const upd = () => {
    const fd = new FormData(f); l.size = fd.get('size') ?? 'big'; l.sugar = fd.get('sugar'); l.extras = fd.getAll('extras'); l.note = fd.get('note');
    $('#dpr').textContent = `${O.money(O.lineTotal(l))} ${t.cur}`; $('#dq').textContent = l.qty;
    const plus = d.cat === 'protein' && l.extras.includes('protein') ? ['walnut'] : [];
    $('#ding').innerHTML = [...d.parts, ...plus].map((i) => `<li>${nm(ING[i])}</li>`).join('') + allergensOf(d, l.extras).map((a) => `<li class="al">${t.allergy[a]}</li>`).join('');
  };
  f.oninput = upd; f.onsubmit = (e) => { e.preventDefault(); $('#dadd').click(); };
  $$('[data-q]', dd).forEach((b) => { b.onclick = () => { l.qty = clamp(l.qty + +b.dataset.q, 1, O.MAX_QTY); upd(); }; });
  $('#dadd').onclick = () => { put(l, idx); dd.close(); if (idx >= 0) openCart(); };
  upd(); dd.scrollTop = 0; dd.showModal(); $('#dname').tabIndex = -1; $('#dname').focus({ preventScroll: true }); if (withFilm) playFilm(id, !!old);
}
// المشهد حسب التقدّم s (0–1): يقترب، يوگف قريب وبارد، يفتل، وبعدها يتفكك. نفسه لصفحة البداية ولصفحة المشروب
function scene(fm, s, base) {
  const near = smooth(ramp(s, 0.02, 0.17)) * (1 - smooth(ramp(s, 0.27, 0.42))), p = ramp(s, 0.2, 0.9);
  fm.set(p * (fm.m.n - 1), base + near * 0.7 + 0.05 * ramp(s, 0.42, 0.5), 0.36 - near * 0.17);
  return { near, name: 1 - ramp(s, 0.02, 0.1), mist: clamp(0.4 + near - ramp(s, 0.4, 0.5)), tags: ramp(s, 0.84, 0.91), hint: 1 - ramp(s, 0.02, 0.1) };
}
function showTags(fm, ol, id, a) { ol.style.opacity = a; if (a) $$('li', ol).forEach((li, i) => fm.place(li, FILMS[id].labels[i])); }
function playFilm(id, editing) {
  const run = $('.run', dd), st = $('.stage', dd), c = $('canvas', st), rg = $('input', st), btn = $('#apart'), mist = $('.mist', st), ttl = $('.ttl', st), hint = $('.hint', st);
  const wide = matchMedia('(min-width:900px)').matches; // بالموبايل النزول يحرّك الكوب، وبالحاسبة العجلة والسحب
  const fm = (film = new Film(c, id, { fit: wide ? 1 : 0.93, top: 0.07, bot: wide ? 20 : 66 })); fm.onbg = (b) => { st.style.background = b; run.style.background = b; };
  let s = 0, target = 0, slow = false, auto = wide && !reduced, t0 = 0, prev = 0, drag = null;
  const len = () => Math.max(1, run.offsetHeight - st.offsetHeight); const tune = () => $('.side', dd).offsetTop - 60;
  const label = () => { btn.textContent = target > 0.6 ? t.together : t.takeApart; };
  const go = (v, sl) => { auto = false; slow = sl; target = clamp(v); if (!wide) dd.scrollTo({ top: target * len(), behavior: 'instant' }); label(); };
  btn.onclick = () => go(target > 0.6 ? 0 : 1, true); rg.oninput = () => go(rg.value / 100, false);
  $('#tune').onclick = () => { dd.scrollTo({ top: tune(), behavior: reduced ? 'instant' : 'smooth' }); };
  dd.onscroll = wide ? null : () => { const v = clamp(dd.scrollTop / len()); if (Math.abs(v - target) > 0.004) { target = v; slow = false; label(); } };
  c.onwheel = wide ? (e) => { e.preventDefault(); go(target + e.deltaY / 1600, false); } : null;
  c.onpointerdown = (e) => { drag = { x: e.clientX, s: target }; c.setPointerCapture(e.pointerId); };
  c.onpointermove = (e) => { if (drag && Math.abs(e.clientX - drag.x) > 4) go(drag.s + (e.clientX - drag.x) / (c.clientWidth * 0.9), false); };
  c.onpointerup = c.onpointercancel = () => { drag = null; };
  if (editing && !wide) dd.scrollTop = tune();
  fm.ready.then(() => {
    const loop = (now) => {
      if (film !== fm) return; anim = requestAnimationFrame(loop); t0 ||= now; const dt = Math.min(0.05, (now - (prev || now)) / 1000); prev = now;
      if (auto) { target = clamp((now - t0 - 500) / 7500); if (target >= 1) auto = false; label(); }
      s = reduced ? target : slow || auto ? s + clamp(target - s, -dt / 3.4, dt / 3.4) : s + (target - s) * Math.min(1, dt * 11);
      const enter = reduced ? 1 : smooth(ramp((now - t0) / 1000, 0, 0.8)); const v = scene(fm, s, 0.6 + 0.4 * enter);
      mist.style.opacity = v.mist; ttl.style.opacity = v.name; hint.style.opacity = v.hint; showTags(fm, $('.tags', st), id, v.tags); if (document.activeElement !== rg) rg.value = Math.round(s * 100);
    };
    anim = requestAnimationFrame(loop);
  });
}
function stopFilm() { cancelAnimationFrame(anim); film?.destroy(); film = null; dd.onscroll = null; }
dd.addEventListener('close', () => { if (dd.open) return; // انفتح مشروب ثاني بنفس اللحظة
  stopFilm(); dd.innerHTML = ''; });

/* ───── السلة والطلب ───── */
const cd = $('#cart-dlg'); let sent = null; let errs = [];
function openCart() { errs = []; sent = null; renderCart(); if (!cd.open) cd.showModal(); cd.scrollTop = 0; }
function lineView(l, i) {
  const d = byId[l.id]; const opts = [d.xl ? nm(SIZES.find((s) => s.id === l.size)) : '', nm(SUGARS.find((s) => s.id === l.sugar)), ...EXTRAS.filter((e) => l.extras.includes(e.id)).map((e) => extraName(e, d, lang))].filter(Boolean).join(lang === 'en' ? ', ' : '، ');
  return `<article class="line">${pic(d, false)}<div><h3>${nm(d)}</h3><p>${opts}</p>${l.note ? `<p>${esc(l.note)}</p>` : ''}<div class="lf"><div class="step" role="group" aria-label="${t.qty}: ${esc(nm(d))}"><button type="button" data-cq="${i},-1" aria-label="${l.qty === 1 ? t.remove : t.less}"><i></i></button><output>${l.qty}</output><button class="p" type="button" data-cq="${i},1" aria-label="${t.more}"><i></i></button></div><b>${O.money(O.lineTotal(l))} ${t.cur}</b></div><button class="lk" type="button" data-edit="${i}">${t.edit}</button> <button class="lk" type="button" data-del="${i}">${t.remove}</button></div></article>`;
}
function fld(k, label, type = 'text', extra = '') {
  const bad = errs.includes(k); return `<div class="fld${bad ? ' bad' : ''}"><label for="f-${k}">${label}</label><input id="f-${k}" name="${k}" type="${type}" value="${esc(form[k])}" ${extra} ${bad ? `aria-invalid="true" aria-describedby="e-${k}"` : ''}>${bad ? `<p class="er" id="e-${k}">${t.err[k]}</p>` : ''}</div>`;
}
function renderCart() {
  const n = O.cartCount(cart); const head = `<button class="x" type="button" data-close aria-label="${t.close}"></button>`;
  if (!n) { cd.innerHTML = `${head}<div class="body"><h2 id="cname" class="disp">${t.cart}</h2><div class="empty"><h3>${t.emptyT}</h3><p>${t.emptyB}</p>${last.length ? `<button type="button" class="btn ghost rebtn" id="reb2">${t.reorder}</button>` : ''}</div></div>`; $('#reb2')?.addEventListener('click', () => { cart = last; saveCart(); renderCart(); }); return; }
  const del = form.type === 'delivery';
  cd.innerHTML = `${head}<div class="body"><h2 id="cname" class="disp">${t.cart}</h2>${sent ? `<div class="sent" role="status"><h3>${t.sentT}</h3><p>${t.sentB(sent.ref)}</p><a class="btn wide" target="_blank" rel="noopener" href="${esc(sent.href)}">${t.again}</a><button type="button" class="btn ghost wide" id="cdone">${t.done}</button></div>` : ''}
    ${cart.map(lineView).join('')}
    <form id="cf" novalidate><fieldset><legend>${t.how}</legend><div class="opts">${['delivery', 'pickup', 'table'].map((k) => `<label class="opt"><input type="radio" name="type" value="${k}" ${form.type === k ? 'checked' : ''}><span>${t[k]}</span></label>`).join('')}</div></fieldset>
      ${del ? `<div class="ship">${O.freeDelivery(cart) ? t.free : `${t.toFree(O.toFree(cart))}<progress max="${SHOP.freeFrom}" value="${n}" aria-hidden="true"></progress><p class="small" style="margin-top:8px">${t.byArea}</p>`}</div>` : ''}
      ${fld('name', t.name, 'text', 'autocomplete="name" maxlength="60"')}${form.type === 'table' ? fld('table', t.tableNo, 'text', 'inputmode="numeric" maxlength="3"') : fld('phone', t.phone, 'tel', 'autocomplete="tel" inputmode="tel" maxlength="20" dir="ltr"')}${del ? fld('address', t.address, 'text', `autocomplete="street-address" maxlength="200" placeholder="${esc(t.addressPh)}"`) : ''}${fld('note', t.orderNote, 'text', 'maxlength="200"')}
    </form><p class="sum"><span>${t.total}</span><span>${O.money(O.cartTotal(cart))} ${t.cur}</span></p><p class="small">${del ? t.cash + ' ' : ''}${t.sendHint}</p></div>
    <div class="buy"><a class="btn" id="send" target="_blank" rel="noopener" href="#"><span>${t.send}</span><b>${O.money(O.cartTotal(cart))} ${t.cur}</b></a></div>`;
  const f = $('#cf'); f.onsubmit = (e) => { e.preventDefault(); $('#send').click(); };
  f.oninput = (e) => { form[e.target.name] = e.target.value; db.set('form', { ...form, table: '', type: form.type === 'table' ? 'delivery' : form.type }); if (e.target.name === 'type') { errs = []; keep(() => renderCart(), `[name=type][value=${form.type}]`); } };
  $('#send').onclick = (e) => {
    errs = O.checkForm(form); if (errs.length) { e.preventDefault(); renderCart(); $('#f-' + errs[0])?.focus(); return; }
    const ref = O.orderRef(); const href = O.waLink(O.waText(cart, form, { lang, ref })); e.currentTarget.href = href; last = cart; db.set('last', last); sent = { ref, href };
    setTimeout(() => { renderCart(); cd.scrollTop = 0; renderBar(); }, 400);
  };
  $('#cdone')?.addEventListener('click', () => { cart = []; sent = null; saveCart(); cd.close(); });
}
function keep(fn, focusSel) { const y = cd.scrollTop; fn(); cd.scrollTop = y; if (focusSel) $(focusSel, cd)?.focus({ preventScroll: true }); }
cd.addEventListener('click', (e) => {
  const q = e.target.closest('[data-cq]'), ed = e.target.closest('[data-edit]'), rm = e.target.closest('[data-del]');
  if (q) { const [i, k] = q.dataset.cq.split(',').map(Number); cart = O.setQty(cart, i, cart[i].qty + k); sent = null; saveCart(); keep(renderCart, `[data-cq="${i},${k}"]`); }
  if (rm) { cart = O.setQty(cart, +rm.dataset.del, 0); sent = null; saveCart(); keep(renderCart, '.lk,.x'); }
  if (ed) { cd.close(); openDrink(cart[+ed.dataset.edit].id, +ed.dataset.edit); }
});

/* ───── لقطة البداية: تمشي ويا نزول الصفحة ───── */
let hero, heroOn = true;
function heroStep() {
  const h = $('#hero'), r = h.getBoundingClientRect(), vh = innerHeight; const on = r.bottom > vh * 0.55; if (on !== heroOn) { heroOn = on; renderBar(); $('.top').classList.toggle('solid', !on); }
  if (!hero?.m || r.bottom < 0) return; const s = reduced ? 0 : clamp(-r.top / Math.max(1, r.height - vh));
  const v = scene(hero, s, 0.93); $('.h1').style.opacity = v.name; $('.h1').style.transform = `translateY(${-(1 - v.name) * 26}px)`; $('.h2').style.opacity = ramp(s, 0.13, 0.19) * (1 - ramp(s, 0.27, 0.33));
  $('.hero .mist').style.opacity = v.mist; $('.hero .hint').style.opacity = v.hint; showTags(hero, $('#htags'), HERO, v.tags);
}
let queued = false; const onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; heroStep(); }); } };

/* ───── اللغة والبداية ───── */
function render() {
  t = TXT[lang]; const R = document.documentElement; R.lang = lang === 'ku' ? 'ckb' : lang; R.dir = lang === 'en' ? 'ltr' : 'rtl'; document.title = t.title;
  $$('[data-t]').forEach((e) => { e.textContent = t[e.dataset.t]; });
  $('#langs').setAttribute('aria-label', t.lang); $('#langs').innerHTML = LANGS.map(([k, s, n]) => `<button type="button" data-lang="${k}" aria-pressed="${k === lang}" aria-label="${n}" lang="${k === 'ku' ? 'ckb' : k}">${s}</button>`).join('');
  const d = byId[HERO]; $('#hname').textContent = nm(d); $('#hslog').textContent = slogan(d); $('#hprice').textContent = `${O.money(d.price)} ${t.cur}`; $('#heroc').setAttribute('aria-label', nm(d)); $('#htags').innerHTML = FILMS[HERO].labels.map((x) => `<li>${nm(ING[x.i])}</li>`).join('');
  $('#foot').innerHTML = `<b dir="ltr">CHA i ENJOY</b><p>${t.addressText}</p><p>${t.open24}</p><p><a href="tel:+${SHOP.wa}" dir="ltr">${SHOP.phone}</a> <a href="${SHOP.map}" target="_blank" rel="noopener">${t.map}</a> <a href="https://www.instagram.com/${SHOP.instagram}" target="_blank" rel="noopener" dir="ltr">@${SHOP.instagram}</a></p>`;
  renderMenu(); renderBar(); heroStep();
}
document.addEventListener('click', (e) => {
  const x = (s) => e.target.closest(s); let b;
  if ((b = x('[data-open]'))) openDrink(b.dataset.open);
  else if ((b = x('[data-quick]'))) put({ id: b.dataset.quick, qty: 1 });
  else if ((b = x('[data-lang]'))) { lang = b.dataset.lang; db.set('lang', lang); render(); $(`[data-lang=${lang}]`).focus(); }
  else if ((b = x('[data-dept]'))) { dept = b.dataset.dept; renderMenu(); renderBar(); $(`[data-dept=${dept}]`).focus({ preventScroll: true }); }
  else if ((b = x('[data-view]'))) { $('.stage', dd).classList.toggle('real', b.dataset.view === '1'); $$('[data-view]', dd).forEach((v) => v.setAttribute('aria-pressed', v === b)); }
  else if (x('#hopen')) openDrink(HERO);
  else if (x('#reb')) { cart = last; saveCart(); openCart(); }
  else if (x('#cartbtn') || x('#cartbar')) { e.preventDefault(); openCart(); }
  else if (x('[data-close]')) x('dialog').close();
});
$('#depts').addEventListener('keydown', (e) => { const k = { ArrowRight: lang === 'en' ? 1 : -1, ArrowLeft: lang === 'en' ? -1 : 1 }[e.key]; if (!k) return; const i = DEPTS.findIndex((d) => d.id === dept); $(`[data-dept=${DEPTS[(i + k + 3) % 3].id}]`).click(); });
$$('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) d.close(); }));
hero = new Film($('#heroc'), HERO, { fit: 0.94, top: 0.07, bot: 46 }); hero.onbg = (b) => $('#hero').style.setProperty('--film', b); hero.ready.then(heroStep);
render(); addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll);
