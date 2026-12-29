import { SHOP, MAKER, DEPTS, HOT_GROUPS, EXTRAS, SUGARS, SIZES, TEMPS, ING, byId, byKey, tempOf, mlOf, sizeOf, keyOf, pic, sized, face, facesOf, isOff, setOff, inCat, secOf, catsOf, deptOf, pickOf, fromPrice, allergensOf, partsOf, extraName, extraPrice, extrasOf } from './data.js';
import * as O from './order.js';
import { TXT, LANGS } from './i18n.js';
import { Spin } from './lines.js';
import { Stage, cupImg, thumb, ingPic } from './stage.js';
import { inkOn, dusk } from './color.js';
import { MOODS, pairOf, forMood, forCart, swapsFor } from './taste.js';
import { Fit } from './fit.js';
import { TEAM } from './squad.js';
import { Account } from './account.js';
import { News } from './news.js';
import { mayRetry } from './shop.js';
import { v, fresh, release } from './rev.js';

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
let form = { type: 'delivery', name: '', phone: '', address: '', table: '', note: '', pay: 'cash', ...db.get('form', {}) };
let last = asCart(db.get('last', []));
const tableHash = /^#table-(\d{1,2})$/.exec(location.hash); // QR الطاولة: الرابط وبآخره #table-5
if (tableHash && O.tableNo(tableHash[1])) { form.type = 'table'; form.table = tableHash[1]; }
let t = TXT[lang];
const nm = (x) => x[lang] ?? x.ar;
/** السعة: «350 مل»، والمشروب بحجمين «520 / 650 مل» بالقائمة */
const vol = (d, size) => (d.food ? '' : `${!d.xl && sizeOf(d) ? `${nm(sizeOf(d)).replace(' ', '\u00a0')}\u00a0· ` : ''}${mlOf(d, size)}${d.xl && !size ? ` / ${mlOf(d, 'xl')}` : ''}\u00a0${t.ml}`);
const spin = new Spin(), slogan = (d) => spin.slogan(pic(d), lang);
/** أقل سعر متوفر هسه: إذا القطعة خلصت، سعر القالب الصغير */
const low = (d) => (!d.key && pickOf(d)?.price) || d.price;
const price = (d) => `${fromPrice(d) ? `<small>${t.from}</small> ` : ''}${O.money(low(d))} <small>${t.cur}${d.unit ? ' ' + t.per[d.unit] : ''}</small>`;
const sep = () => (lang === 'en' ? ', ' : '، ');
const tone = (d) => `--tint:${d.tint};--tink:${inkOn(d.tint)};--dusk:${dusk(d.tint)}`;
const num = (n) => (lang === 'en' ? String(n) : String(n).replace(/\d/g, (c) => '٠١٢٣٤٥٦٧٨٩'[c]));
const ICO = { cold: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8v18.4M4 7.4l16 9.2M20 7.4 4 16.6M9.4 4.4 12 7l2.6-2.6M9.4 19.6 12 17l2.6 2.6M3.9 11l3.6-1-.9-3.6M20.1 13l-3.6 1 .9 3.6M20.1 11l-3.6-1 .9-3.6M3.9 13l3.6 1-.9 3.6"/></svg>', hot: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 11h11.5v4.6a4.4 4.4 0 0 1-4.4 4.4H9.4A4.4 4.4 0 0 1 5 15.6Z"/><path d="M16.5 12.4h1.3a2.5 2.5 0 0 1 0 5h-1.6M8.3 8.2c-1.3-1.7 1.3-2.7 0-4.7M12.9 8.2c-1.3-1.7 1.3-2.7 0-4.7"/></svg>', cash: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6.5" width="18" height="11" rx="2.2"/><circle cx="12" cy="12" r="2.6"/><path d="M6.4 9.6v0M17.6 14.4v0"/></svg>', transfer: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5.5" width="18" height="13" rx="2.4"/><path d="M3 10h18M6.6 14.8h4"/></svg>', bag: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.2 8h11.6l-1 11.2a2 2 0 0 1-2 1.8H9.2a2 2 0 0 1-2-1.8L6.2 8Z"/><path d="M9 8V6.6a3 3 0 0 1 6 0V8"/></svg>', wa: '<svg class="wa" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6a9.3 9.3 0 0 0-8 14.1L2.8 21.2l4.6-1.2A9.3 9.3 0 1 0 12 2.6Zm5.4 13.2c-.2.6-1.3 1.2-1.8 1.3-.5 0-1 .2-3.3-.7-2.8-1.1-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.8 0-1.4.7-2 1-2.3.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.1.1.3 0 .5l-.8 1c-.1.2-.2.3 0 .6.1.2.7 1.1 1.4 1.8 1 .9 1.8 1.1 2 1.2.3.2.4.1.6 0l.9-1.1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.2.1.7-.1 1.4Z"/></svg>', tune: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7.5h9M18.5 7.5H20M4 16.5h2M11.5 16.5H20"/><circle cx="15.7" cy="7.5" r="2.4"/><circle cx="8.7" cy="16.5" r="2.4"/></svg>', list: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 6.5H20M8.5 12H20M8.5 17.5H20M4 6.5h.1M4 12h.1M4 17.5h.1"/></svg>', delivery: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6.5h10.5v9.8H3zM13.5 10h3.8l3.2 3.2v3.1h-7"/><circle cx="7.3" cy="17.6" r="1.9"/><circle cx="16.9" cy="17.6" r="1.9"/></svg>', pickup: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 10v9.5h15V10M3.5 10l1.6-5h13.8l1.6 5a2.9 2.9 0 0 1-5.6 0 2.9 2.9 0 0 1-5.8 0 2.9 2.9 0 0 1-5.6 0ZM10 19.5v-5h4v5"/></svg>', table: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 9.5h17M12 9.5v9.5M8 19h8M5.5 5.5v4M18.5 5.5v4"/></svg>' };
/** اسم المشروب بدون «ساخن»، وين ما الزر يبيّن بارد لو ساخن */
const base = (d) => nm(d.twin ? d.word : d);
/** الشكلين بالترتيب: البارد وبعده الساخن */
const temps = (d) => (d.twin ? [d, byId[d.twin]].sort((a, b) => (tempOf(a) === 'cold' ? -1 : 1) - (tempOf(b) === 'cold' ? -1 : 1)) : []);
const both = (d) => (d.xl || d.opts?.faces ? `<em class="two">${d.xl ? t.two : t.flavs(num(d.opts.list.length))}</em>` : '');
/** اسم الصنف ويا نكهته: «كوكيز ريد ڤيلڤيت» */
const full = (d) => nm(d.title ?? d);
/** سطر سلة من مفتاح الوجه: butter_cookies:red */
const lineOf = (k) => { const d = byKey[k]; return { id: d.id, ...(d.pick && { pick: d.pick }), qty: 1 }; };
/** زر + يضيف بضغطة. إذا الصنف لازم ينختار بيه نكهة، يفتح التفاصيل بدل ما يختار مكان الزبون */
const plus = (d) => `<button class="plus" type="button" ${d.opts?.must && !d.key ? `data-open="${d.id}" aria-label="${esc(t.open(nm(d)))}"` : `data-quick="${keyOf(d)}" aria-label="${esc(t.quick(full(d)))}"`}></button>`;

/* ───── المسرح ───── */
const mem = { drinks: 'fresh_milk', sweets: 'cake', dumplings: 'dumplings' }; let dept = ''; let xl = false; // آخر صنف بكل قسم حتى يرجعله، والحجم المختار على المسرح
const hintText = (on) => { const b = $('#hint'); b.classList.toggle('on', on); };
const stage = new Stage({ reduced, hook: () => spin.hook(lang), name: (d) => nm(d.word ?? d), slogan, ing: (i) => nm(ING[i]), step: (n) => t.step(n), change: deck, play: hintText });
let front = null;
function deck(d, cat) {
  if (pic(d) !== front) spin.front(front = pic(d)); // رجع لنفس الكوب؟ جملة جديدة
  const l = stage.list, i = stage.i, dp = deptOf(cat); mem[dp] = cat; if (dp !== dept) { dept = dp; renderCats(); } if (stage.sized !== d) { const same = stage.sized?.twin === d.id; stage.sized = d; xl = !!d.xl && (stage.xlOf === d || (same && xl)); stage.grow(xl); }
  $('#hname').textContent = nm(d); $('#slog').textContent = slogan(d); $('#desc').textContent = d.food ? nm(d.desc) : ''; $('#hint').hidden = reduced;
  { const el = $('#temps'), T = temps(d), k = T.length ? lang + T[0].id : ''; el.hidden = !k; if (el.dataset.k !== k) { el.dataset.k = k; el.innerHTML = k && `<legend class="sr">${t.temp}</legend>${T.map((x) => `<label class="${tempOf(x)}"><input type="radio" name="sttemp" value="${x.id}" ${x.soldOut ? 'disabled' : ''}><span>${ICO[tempOf(x)]}<b>${nm(TEMPS[tempOf(x)])}</b></span></label>`).join('')}`; } const r = $(`[value="${d.id}"]`, el); if (r) r.checked = true; }
  const fl = d.key && l.filter((x) => x.id === d.id), duo = !!(d.twin && d.xl && !d.soldOut); $('#picks').classList.toggle('duo', duo); $('#sizes').classList.toggle('flv', !!fl);
  $('#sizes').hidden = !fl && (!d.xl || d.soldOut); $('#sizes').innerHTML = fl ? `<legend class="sr">${nm(d.opts)}</legend>${fl.map((x) => `<label${x.soldOut ? ' class="off"' : ''}><input type="radio" name="stflv" value="${x.pick}" ${x === d ? 'checked' : ''}><span><b>${nm(pickOf(d, x.pick))}</b></span></label>`).join('')}` : d.xl ? `<legend class="sr">${t.size}</legend>${SIZES.map((s) => `<label><input type="radio" name="stsize" value="${s.id}" ${(s.id === 'xl') === xl ? 'checked' : ''}><span><b>${nm(s)}</b>${duo ? '' : ' ' + O.money(s.id === 'xl' ? d.xl : d.price)}</span></label>`).join('')}` : '';
  cta(d); const nx = pairOf(d); $('#after').innerHTML = `<button type="button" data-show="${keyOf(nx)}"><img src="${thumb(nx)}" alt=""><span>${t.pair}: <b>${full(nx)}</b></span></button>`;
  for (const [id, n, x] of [['#prev', i - 1, t.prev], ['#next', i + 1, t.next], ['#back', i - 1, t.prev], ['#fwd', i + 1, t.next]]) { const b = $(id), e = stage.item(n), im = $('img', b); b.disabled = !e; b.setAttribute('aria-label', e ? `${x}: ${full(e)}` : x); if (im && e && im.getAttribute('src') !== thumb(e)) im.src = thumb(e); }
  $$('#cats [data-cat],#cats [data-item]').forEach((b) => { const on = b.dataset.item ? b.dataset.item === d.id : b.dataset.cat === cat; b.setAttribute('aria-pressed', on); if (on) center(b); });
  $$('#depts [data-dept]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.dept === dp)); $('#pin').classList.toggle('team', TEAM(d));
  shelf(l, i); // بعد ما تثبت الأزرار، لأن الشريط يحسب مكانه من قياسه
}
/** وين واصل على الرف: نقاط للرف القصير. الرف الطويل بالصور، مقسّم مثل المنيو: القسم المفتوح تبين كل أصنافه سوا، والباقي قبله وبعده */
function shelf(l, i) {
  const el = $('#pos'), strip = l.length > 12, k = strip ? lang + keyOf(l[0]) : ''; el.classList.toggle('strip', strip); el.classList.toggle('cups', strip && !l[0].food);
  if (!strip) el.innerHTML = l.length < 2 ? '' : `<span class="sr">${t.of(num(i + 1), num(l.length))}</span>${l.map((_, n) => `<i class="${n === i ? 'on' : ''}" aria-hidden="true"></i>`).join('')}`;
  else if (el.dataset.k !== k) el.innerHTML = catsOf(dept).map((c) => `<div role="group" aria-label="${esc(nm(c))}">${l.map((x, n) => (secOf(x) === c.id ? `<button type="button" data-at="${n}" aria-label="${esc(full(stage.item(n)))}"><img src="${thumb(stage.item(n))}" alt="" draggable="false" loading="lazy" decoding="async"></button>` : '')).join('')}</div>`).join('');
  el.dataset.k = k; if (!strip) return; $$('[data-at]', el).forEach((x) => x.classList.toggle('off', !!stage.item(+x.dataset.at).soldOut)); const b = $(`[data-at="${i}"]`, el), g = b.parentElement; $('[aria-current]', el)?.removeAttribute('aria-current'); b.setAttribute('aria-current', 'true');
  { const x = stage.item(i), im = $('img', b); if (im.getAttribute('src') !== thumb(x)) { im.src = thumb(x); b.setAttribute('aria-label', full(x)); } } // تبدّل بارد وساخن؟ صورته بالشريط تتبدل وياه
  [...el.children].forEach((x) => x.classList.toggle('on', x === g)); 
  const z = el.getBoundingClientRect(), a = b.getBoundingClientRect(), q = g.getBoundingClientRect(), pad = 24, lo = q.left - z.left - pad, hi = q.right - z.right + pad, mid = (r) => r.left + r.width / 2 - z.left - z.width / 2; // المجموعة الكبيرة تملي الشريط وما ينشاف وياها غيرها
  el.scrollBy({ left: lo > hi ? mid(q) : Math.min(hi, Math.max(lo, mid(a))), behavior: reduced ? 'auto' : 'smooth' });
}
/** «ضيف للسلة» بضغطة وحدة، و«خصّصه» للسكر والإضافات. الصنف اللي لازم تنختار نكهته ينفتح مباشرة */
function cta(d) {
  $('#ml').textContent = vol(d, xl ? 'xl' : 'big');
  const must = d.opts?.must && !d.key, pr = `<b>${xl ? `${O.money(d.xl)} <small>${t.cur}</small>` : must ? price(d) : `${O.money(low(d))} <small>${t.cur}</small>`}</b>`, alt = d.soldOut && swapsFor({ id: d.id, pick: d.pick }, 1)[0];
  $('#cta').innerHTML = d.soldOut ? `<p class="nope">${t.soldOut}</p>${alt ? `<button class="btn alt" type="button" data-show="${keyOf(alt)}"><img src="${thumb(alt)}" alt=""><span><small>${t.inst}</small>${full(alt)}</span></button>` : ''}` : `<button class="btn add" type="button" ${must ? `data-open="${d.id}"` : `data-quick="${keyOf(d)}"`}><span>${(!must && t.addOne[d.unit]) || t.add}</span>${pr}</button>${must ? '' : `<button class="btn tune" type="button" data-open="${keyOf(d)}" aria-label="${esc(t.open(full(d)))}">${d.food ? '' : ICO.tune}<span>${d.food && (!d.opts || d.key) ? t.view : t.tune}</span></button>`}`;
}
$('#temps').addEventListener('change', (e) => stage.swap(e.target.value, xl));
$('#sizes').addEventListener('change', (e) => { if (e.target.name === 'stflv') { const v = e.target.value; stage.step(stage.list.findIndex((x) => x.id === stage.d.id && x.pick === v)); $(`#sizes input[value="${v}"]`)?.focus({ preventScroll: true }); return; } xl = e.target.value === 'xl'; stage.grow(xl); cta(stage.d); });
function center(b) { const c = b.parentElement, a = b.getBoundingClientRect(), z = c.getBoundingClientRect(); c.scrollBy({ left: a.left - z.left - (z.width - a.width) / 2, behavior: reduced ? 'auto' : 'smooth' }); }
const FACE = { drinks: 'strawberry_matcha', sweets: 'cheesecake_lotus', dumplings: 'dumpling_beef' };
function renderNav() {
  $('#nav').setAttribute('aria-label', t.dept);
  $('#depts').innerHTML = DEPTS.map((d) => `<button type="button" data-dept="${d.id}" class="${d.id}"><img src="${thumb({ id: FACE[d.id] })}" alt=""><span>${nm(d)}</span></button>${d.id === 'drinks' ? `<a href="#fit" class="prot"><img src="${thumb({ id: 'strawberry_protein' })}" alt=""><span>${t.prot}</span></a>` : ''}`).join('') + `<a href="#menu">${ICO.list}<span>${t.list}</span></a>`;
  renderCats(); gymbar();
}
/** شريط الأبطال: أول شي يشوفه اللي يفتح المنيو. خمس جمل من lines.js بكل زيارة، تدور مرة وتوقف على الأولى حتى ما تزعج اللي ديختار */
let gbT;
function gymbar() {
  const el = $('#gymbar'), ask = news.strip(), L = ask ? [ask] : spin.gym(lang); clearInterval(gbT); el.setAttribute('aria-label', ask ? ask.join('، ') : `${t.gym}: ${L[0].join('، ')}`);
  el.innerHTML = `<span class="gb-i" aria-hidden="true">${['o2', 'y2'].map((s) => `<img src="${v(`img/p/${s}_s.webp`)}" alt="" width="84" height="84">`).join('')}</span><span class="gb-t" aria-hidden="true">${L.map(([a, b], i) => `<span${i ? '' : ' class="now"'}><b>${a}</b><small>${b}</small></span>`).join('')}</span><i aria-hidden="true"></i>`;
  if (reduced || L.length < 2) return; let n = 0; const S = $$('#gymbar .gb-t>span');
  gbT = setInterval(() => { if (document.hidden || stage.intro || scrollY > 40) return; S[n % S.length].classList.remove('now'); S[++n % S.length].classList.add('now'); if (n >= S.length) clearInterval(gbT); }, 4200);
}
/** أصناف القسم المفتوح. الدامبلنغ صنفين بس، فنحطهم مباشرة */
function renderCats() {
  const c = dept ? catsOf(dept) : []; $('#cats').innerHTML = `<button type="button" class="ask" id="unsure">${t.unsure}</button>` + (c.length === 1 ? inCat(c[0].id).map((d) => `<button type="button" data-item="${d.id}">${nm(d)}</button>`) : c.map((x) => `<button type="button" data-cat="${x.id}">${nm(x)}</button>${x.id === 'protein' ? `<a class="gymgo" href="#fit">${t.gym}</a>` : ''}`)).join('');
}

/* ───── القائمة: كروت بصور كبيرة، وشريط الأقسام يبقى فوگ ويأشّر وين واصل ───── */
/** عمر وياسمين ويا مشاريب البروتين: بالكرت وبورقة التفاصيل مثل المسرح */
const crew = ['omar', 'yasmin'].map((n) => `<img class="fg ${n}" src="${v(`img/p/${n}.webp`)}" alt="" loading="lazy" decoding="async">`);
const badge = (d) => (d.best ? t.best : d.trend ? t.trend : d.isNew ? t.new : '');
/** بارد لو ساخن على الكرت نفسه: الصورة والسعر وزر الإضافة يتبدلون ويا الاختيار */
const swt = (d) => (d.twin ? `<div class="swt" role="group" aria-label="${esc(`${base(d)}: ${t.temp}`)}">${temps(d).map((x) => `<button type="button" class="${tempOf(x)}" data-temp="${x.id}" aria-pressed="${x === d}" ${x.soldOut ? 'disabled' : ''}>${ICO[tempOf(x)]}${nm(TEMPS[tempOf(x)])}</button>`).join('')}</div>` : '');
const card = (d) => `<li class="card${d.food ? ' fd' : ''}${d.twin ? ' tw' : ''}${d.soldOut ? ' out' : ''}" style="${tone(d)}"><div class="shot${TEAM(d) ? ' tm' : ''}"><img src="${thumb(d)}" alt="" loading="lazy" decoding="async">${TEAM(d) ? crew.join('') : ''}${badge(d) ? `<em>${badge(d)}</em>` : ''}${both(d)}${swt(d)}</div><button type="button" class="nm" data-open="${d.id}" aria-label="${esc(t.open(nm(d)))}">${base(d)}</button><p>${slogan(d)}</p><div class="cf"><span class="rp">${d.soldOut ? t.soldOut : price(d)}${d.soldOut || d.food ? '' : `<small class="mls">${vol(d)}</small>`}</span>${d.soldOut ? '' : plus(d)}</div></li>`;
/** الصنف اللي إله نكهات: كرت عريض، وكل نكهة بيه وحدها بصورتها وزر إضافتها */
const group = (d) => `<li class="card fd grp${d.soldOut ? ' out' : ''}" style="${tone(d)}"><div class="gh"><button type="button" class="nm" data-open="${d.id}" aria-label="${esc(t.open(nm(d)))}">${nm(d)}</button><span class="rp">${d.soldOut ? t.soldOut : price(d)}</span><p>${slogan(d)}</p></div><ul class="fl n${d.opts.list.length}">${facesOf(d).map((x) => `<li${x.soldOut ? ' class="out"' : ''} style="${tone(x)}"><button type="button" class="fs" data-open="${x.key}" aria-label="${esc(t.see(full(x)))}"><img src="${thumb(x)}" alt="" loading="lazy" decoding="async"></button><b>${nm(pickOf(d, x.pick))}${x.soldOut && !d.soldOut ? `<small>${t.gone}</small>` : ''}</b>${x.soldOut ? '' : plus(x)}</li>`).join('')}</ul></li>`;
const cell = (d, i, l) => (d.opts?.faces ? group(d) : l[i + 1]?.opts?.faces && !(i % 2) ? card(d).replace('class="card', 'class="card row') : card(d)); // صنف وحيد قبل كرت النكهات ياخذ السطر كله
let spy;
/** قسم الأبطال: يبقى نفسه من تتجدد القائمة، حتى الفيديو ما يبدي من جديد */
const fit = new Fit({ still: reduced || !!navigator.connection?.saveData, words: (l) => spin.champ(l), item: (id) => { const d = byId[id]; return { name: nm(d), price: `${O.money(d.price)} ${t.cur}`, thumb: thumb(d), img: cupImg(d), off: !!d.soldOut }; }, sum: (l) => `${O.money(l.reduce((s, id) => s + byId[id].price, 0))} ${t.cur}`, add: ([a, b], from) => put(lineOf(a), -1, from, b) });
function renderList() {
  const body = (c) => (c.id === 'hot' ? HOT_GROUPS.map((g) => `<h5>${nm(g)}</h5><ul class="cards">${inCat('hot').filter((d) => d.g === g.id).map(cell).join('')}</ul>`).join('') : `<ul class="cards">${inCat(c.id).map(cell).join('')}</ul>`);
  const one = (dp) => catsOf(dp).length === 1; $('#jump').setAttribute('aria-label', t.jump);
  $('#jump').innerHTML = DEPTS.map((d) => (one(d.id) ? `<a href="#c-${catsOf(d.id)[0].id}">${nm(d)}</a>` : catsOf(d.id).map((c) => `<a href="#c-${c.id}">${nm(c)}</a>`).join(''))).join('');
  $('#list').innerHTML = DEPTS.map((d) => `<section class="dep" id="l-${d.id}"><h3>${nm(d)}</h3>${catsOf(d.id).map((x) => `<section class="cat" id="c-${x.id}">${one(d.id) ? '' : `<h4${inCat(x.id).length === 1 && nm(inCat(x.id)[0]) === nm(x) ? ' class="sr"' : ''}>${nm(x)}</h4>`}${body(x)}</section>`).join('')}</section>`).join('');
  $('#c-protein .cards').before(fit.el); fit.render(lang); $('#jump a[href="#c-protein"]').classList.add('gym');
  spy?.disconnect(); const seen = new Map(); spy = new IntersectionObserver((E) => { E.forEach((e) => seen.set(e.target.id, e.isIntersecting)); const now = $$('.cat').find((c) => seen.get(c.id)); if (!now) return; $$('#jump a').forEach((a) => { const on = a.hash === '#' + now.id; if (on === (a.getAttribute('aria-current') === 'true')) return; if (on) { a.setAttribute('aria-current', 'true'); center(a); } else a.removeAttribute('aria-current'); }); }, { rootMargin: '-140px 0px -55% 0px' }); $$('.cat').forEach((c) => spy.observe(c));
}

/* ───── السلة والشريط ───── */
function saveCart() { db.set('cart', cart); renderBar(); }
function renderBar() {
  const n = O.cartCount(cart), sum = `${O.money(O.cartTotal(cart))} ${t.cur}`, bag = $('#cartbtn'); $('#cartn').hidden = $('#carts').hidden = !n; $('#cartn').textContent = n; $('#carts').textContent = O.money(O.cartTotal(cart)); bag.classList.toggle('full', !!n); bag.setAttribute('aria-label', n ? `${t.openCart(n)}، ${sum}` : t.cart);
  const bar = $('#cartbar'); bar.innerHTML = `${ICO.bag}<span>${t.seeCart}<small>${t.items(n, cart.some((l) => byId[l.id].food))}</small></span><b>${sum}</b>`; bar.hidden = !n || onStage;
  $('#reorder').innerHTML = !n && last.length ? `<button type="button" class="btn" id="reb">${t.reorder}</button>` : '';
}
function bump() { const b = $('#cartbtn'); b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
let toastT;
function toast(msg, undo, see) {
  const el = $('#toast'); el.innerHTML = `<span>${esc(msg)}</span>${undo ? `<button type="button" data-u>${t.undo}</button>` : ''}${see ? `<button type="button" class="see">${t.seeCart}</button>` : ''}`; el.classList.add('on'); const off = () => el.classList.remove('on');
  if (undo) $('[data-u]', el).onclick = () => { undo(); off(); }; if (see) $('.see', el).onclick = () => { off(); openCart(); };
  clearTimeout(toastT); toastT = setTimeout(off, 5000);
}
/** صورة سطر السلة: بنكهته وبكوب حجمه */
const shown = (l) => sized(face(byId[l.id], l.pick), l.size);
/** الكوب يطير للسلة */
function fly(line, from) {
  if (reduced || !from) return; const a = from.getBoundingClientRect(), z = $('#cartbtn').getBoundingClientRect(); if (!a.width) return; const im = new Image(); im.src = cupImg(shown(line)); im.alt = ''; im.className = 'fly'; const h = Math.min(a.height, innerHeight * 0.5);
  Object.assign(im.style, { height: h + 'px', left: a.left + a.width / 2 + 'px', top: a.top + a.height / 2 + 'px' }); document.body.append(im); const x = z.left + z.width / 2 - a.left - a.width / 2, y = z.top + z.height / 2 - a.top - a.height / 2;
  im.animate([{ transform: 'translate(-50%,-50%)' }, { transform: `translate(calc(-50% + ${x * 0.35}px),calc(-50% + ${y * 0.75 - 40}px)) rotate(200deg) scale(.45)`, offset: 0.6 }, { transform: `translate(calc(-50% + ${x}px),calc(-50% + ${y}px)) rotate(360deg) scale(.06)` }], { duration: 760, easing: 'cubic-bezier(.45,.05,.35,1)' }).finished.finally(() => { im.remove(); bump(); });
}
function put(line, idx = -1, from, also) {
  const before = cart; cart = idx < 0 ? O.addLine(cart, line) : O.replaceLine(cart, idx, line); if (also) cart = O.addLine(cart, lineOf(also)); saveCart(); if (idx >= 0) return; if (from && !reduced) fly(line, from); else bump();
  toast(t.added([face(byId[line.id], line.pick), byKey[also]].filter(Boolean).map(full).join(lang === 'en' ? ' and ' : lang === 'ku' ? ' و ' : ' و')), () => { cart = before; saveCart(); }, true);
}

/* ───── تفاصيل الصنف وتخصيصه ───── */
const dd = $('#drink');
function openDrink(k, idx = -1) {
  const id = byKey[k]?.id; let d = byId[id]; if (!d) return; if (d.soldOut) { const x = swapsFor({ id, pick: byKey[k].pick }, 1)[0]; toast(t.outNow(full(byKey[k]), x && full(x))); return; } const pk = byKey[k].pick, old = idx >= 0 ? cart[idx] : null; const l = old ? { ...old, extras: [...old.extras] } : { id, size: 'big', sugar: 'normal', pick: pk && !isOff(id, pk) ? pk : pickOf(d)?.id, extras: [], note: '', qty: 1 }; if (!old && d.xl && xl && stage.d === d) l.size = 'xl';
  const pr = !old && pairOf(face(d, l.pick)), F = () => face(d, l.pick); let also = ''; dd.style.cssText = tone(F()); dd.classList.toggle('fd', !!d.food);
  const opt = (name, type, v, label, sub, on, no) => `<label class="opt${no ? ' off' : ''}"><input type="${type}" name="${name}" value="${v}" ${on ? 'checked' : ''} ${no ? 'disabled' : ''}><span>${label}${sub ? `<small>${sub}</small>` : ''}</span></label>`;
  const inside = `<p class="lab">${t.inside}</p><ul class="ing" id="ding"></ul><p class="small">${d.food ? t.allergyFood : t.allergyNote}${WALNUT_PHOTO.includes(id) ? ' ' + t.walnutPhoto : ''}</p>`;
  const exs = () => extrasOf(d).map((e) => opt('extras', 'checkbox', e.id, extraName(e, d, lang), extraPrice(e, d) ? `+${O.money(extraPrice(e, d))} ${t.cur}` : t.free0, l.extras.includes(e.id))).join('');
  dd.innerHTML = `<button class="x" type="button" data-close aria-label="${t.close}"></button>
    <div class="hd${TEAM(d) ? ' tmh' : ''}"><div><h2 id="dname" tabindex="-1">${base(d)}</h2><p class="hslog">${slogan(F())}</p>${lang === 'en' ? '' : `<p class="en">${d.en}</p>`}${d.food ? '' : `<p class="cap">${vol(d, l.size)}</p>`}</div>${TEAM(d) ? `<span class="duoc">${crew[0]}<img class="cupi" src="${cupImg(sized(F(), l.size))}" alt="">${crew[1]}</span>` : `<img src="${cupImg(sized(F(), l.size))}" alt="">`}</div>
    <form class="body" id="df" novalidate>
      ${d.twin && !byId[d.twin].soldOut ? `<fieldset class="szs tmp"><legend>${t.temp}</legend><div class="opts">${temps(d).map((x) => opt('temp', 'radio', x.id, `<img src="${thumb(x)}" alt="">${nm(TEMPS[tempOf(x)])}`, '', x === d)).join('')}</div></fieldset>` : ''}
      ${d.food ? `<p class="desc">${nm(F().desc)}</p>` : inside}
      ${d.xl ? `<fieldset class="szs"><legend>${t.size}</legend><div class="opts">${SIZES.map((s) => opt('size', 'radio', s.id, `<img src="${thumb(sized(d, s.id))}" alt="" class="${s.id}">${nm(s)} <small>${vol(d, s.id)}</small>`, `${O.money(s.id === 'xl' ? d.xl : d.price)} ${t.cur}`, l.size === s.id)).join('')}</div></fieldset>` : ''}
      ${d.opts ? `<fieldset${d.opts.faces ? ` class="flvs n${d.opts.list.length}"` : ''}><legend>${nm(d.opts)}</legend><div class="opts">${d.opts.list.map((o) => opt('pick', 'radio', o.id, (o.img ? `<img src="${thumb(o)}" alt="">` : '') + nm(o), isOff(d.id, o.id) ? t.gone : o.price ? `${O.money(o.price)} ${t.cur}` : o.sub ? nm(o.sub) : '', l.pick === o.id, isOff(d.id, o.id))).join('')}</div></fieldset>` : ''}
      ${d.food ? '' : `<fieldset><legend>${t.sugar}</legend><div class="opts">${SUGARS.map((s) => opt('sugar', 'radio', s.id, nm(s), '', l.sugar === s.id)).join('')}</div></fieldset>
      ${extrasOf(d).length ? `<fieldset><legend>${t.extras}</legend><div class="opts two" id="dex">${exs()}</div></fieldset>` : ''}`}
      ${d.food ? `<div class="in">${inside}</div>` : ''}
      ${pr ? `<fieldset><legend>${t.pairAdd}</legend><label class="opt mate" style="${tone(pr)}"><input type="checkbox" name="also" value="${keyOf(pr)}"><span><img src="${thumb(pr)}" alt=""><b>${full(pr)}<small>${slogan(pr)}</small></b><em>+${O.money(pr.price)}</em></span></label></fieldset>` : ''}
      <div class="fld"><label for="dnote">${t.note}</label><input type="text" id="dnote" name="note" maxlength="120" value="${esc(l.note)}" placeholder="${esc(d.food ? t.notePhF : t.notePh)}"></div>
      ${d.food === 'dumplings' ? `<figure class="sees"><figcaption><b>${t.sees}</b>${t.seesB}</figcaption><img src="${v('img/d/box.webp')}" width="900" height="631" loading="lazy" alt=""><img src="${v('img/d/bag.webp')}" width="631" height="631" loading="lazy" alt=""></figure>` : ''}
    </form>
    <div class="buy"><div class="step" role="group" aria-label="${t.qty}"><button type="button" data-q="-1" aria-label="${t.less}"><i></i></button><output id="dq" aria-live="polite">${l.qty}</output><button type="button" class="p" data-q="1" aria-label="${t.more}"><i></i></button></div><button class="btn" type="button" id="dadd"><span>${old ? t.save : t.add}</span><b id="dpr"></b></button></div>`;
  const f = $('#df');
  const upd = () => {
    const fd = new FormData(f), tw = fd.get('temp'), moved = !!tw && tw !== d.id; if (moved) { d = byId[tw]; l.id = tw; $('.en', dd)?.replaceChildren(d.en); $('.hslog', dd).textContent = slogan(d); for (const s of SIZES) { const im = $(`.szs .${s.id}`, dd); if (im) im.src = thumb(sized(d, s.id)); } }
    l.size = fd.get('size') ?? 'big'; l.sugar = fd.get('sugar'); l.pick = fd.get('pick') ?? undefined; also = fd.get('also') ?? ''; l.extras = fd.getAll('extras').filter((x) => extrasOf(d).some((e) => e.id === x)); l.note = fd.get('note'); if (moved) $('#dex').innerHTML = exs(); // إضافات الساخن غير البارد
    dd.classList.toggle('mini', !!d.mini); $('.cap', dd)?.replaceChildren(vol(d, l.size));
    $('#dpr').textContent = `${O.money(O.lineTotal(l) + (also ? byKey[also].price : 0))} ${t.cur}`; $('#dq').textContent = l.qty; dd.classList.toggle('xl', l.size === 'xl' || l.pick === 'family');
    if (d.opts?.faces || d.xl || d.twin) { const im = $('.hd .cupi', dd) ?? $('.hd img', dd), src = cupImg(sized(F(), l.size)); if (!im.src.endsWith(src)) { im.src = src; im.animate?.([{ transform: 'scale(.82) rotate(-10deg)', opacity: 0.25 }, { opacity: 1 }], { duration: reduced ? 0 : 380, easing: 'cubic-bezier(.2,.9,.3,1.2)' }); } }
    if (d.opts?.faces) { const x = F(); $('.hslog', dd).textContent = slogan(x); $('.desc', dd).textContent = nm(x.desc); dd.style.cssText = tone(x); }
    const plus = d.cat === 'protein' && l.extras.includes('protein') ? ['walnut'] : [];
    $('#ding').innerHTML = [...partsOf(d, l.pick).filter((i) => !ING[i].how), ...plus].map((i) => `<li><i style="${ingPic(i)}"></i>${nm(ING[i])}</li>`).join('') + allergensOf(d, l.extras, l.pick).map((a) => `<li class="al">${t.allergy[a]}</li>`).join('');
  };
  f.oninput = upd; f.onsubmit = (e) => { e.preventDefault(); $('#dadd').click(); };
  $$('[data-q]', dd).forEach((b) => { b.onclick = () => { l.qty = clamp(l.qty + +b.dataset.q, 1, O.MAX_QTY); upd(); }; });
  $('#dadd').onclick = () => { const img = $('.hd .cupi', dd) ?? $('.hd img', dd); const box = { getBoundingClientRect: () => r }; const r = img.getBoundingClientRect(); dd.close(); put(l, idx, box, also); };
  upd(); dd.scrollTop = 0; dd.showModal(); $('#dname').focus({ preventScroll: true });
}
let from = -1; // رقم الصنف اللي انفتح من السلة: من يحفظ أو يسد، يرجع لنفس مكانه بالسلة
dd.addEventListener('close', () => { if (dd.open) return; dd.innerHTML = ''; const i = from; from = -1; if (i >= 0 && !$('dialog[open]')) { openCart(step); const e = $(`[data-edit="${Math.min(i, cart.length - 1)}"]`, cd); e?.scrollIntoView({ block: 'center' }); e?.focus({ preventScroll: true }); } }); // إذا انفتح مشروب ثاني بنفس اللحظة، لا تفرّغه

/* ───── محتار؟ ───── */
const md = $('#mood');
function openMood(id, p = 0) {
  const x = `<button class="x" type="button" data-close aria-label="${t.close}"></button>`;
  md.innerHTML = id ? `${x}<div class="body" style="--tint:${MOODS.find((m) => m.id === id).c}"><h2 id="mname" tabindex="-1">${t.mood[id]}</h2><ul class="trio">${forMood(id, p).map((d, i) => `<li class="${d.food ? 'fd' : ''}" style="${tone(d)};--i:${i}"><button type="button" data-show="${keyOf(d)}" aria-label="${esc(t.see(full(d)))}"><img src="${thumb(d)}" alt=""></button><div><b>${full(d)}</b><p>${slogan(d)}</p><span class="rp">${price(d)}</span></div>${plus(d)}</li>`).join('')}</ul>
    <div class="row">${MOODS.find((m) => m.id === id).d.length > 3 ? `<button type="button" class="btn" data-mood="${id}" data-p="${p + 1}">${t.other}</button>` : ''}<button type="button" class="btn ghost" data-mood="">${t.back}</button></div></div>`
    : `${x}<div class="body"><h2 id="mname" tabindex="-1">${t.moodT}</h2><p class="small">${t.moodB}</p><div class="moods">${MOODS.map((m, i) => `<button type="button" data-mood="${m.id}" class="${byId[m.d[0]].food ? 'fd' : ''}" style="--tint:${m.c};--i:${i}"><img src="${thumb(byId[m.d[0]])}" alt=""><span>${t.mood[m.id]}</span></button>`).join('')}</div></div>`;
  if (!md.open) md.showModal(); md.scrollTop = 0; $('#mname').focus({ preventScroll: true });
}
/** يوديه لكوب معين والكوب يطير گدامه */
function show(k) { $$('dialog[open]').forEach((d) => d.close()); scrollTo({ top: 0, behavior: 'instant' }); stage.show(byKey[k]); }
/** الدخولية مرة وحدة بكل زيارة */
function seen() { try { const s = sessionStorage.getItem('chai.seen'); sessionStorage.setItem('chai.seen', '1'); return s; } catch { return false; } }

/* ───── السلة والطلب ───── */
const cd = $('#cart-dlg'); let sent = null; let errs = []; let busy = false;
const saveForm = () => db.set('form', { ...form, table: '', type: form.type === 'table' ? 'delivery' : form.type });
const acc = new Account({ db, form, lang: () => lang, nm, toast, saveForm, reorder: (items) => { cart = asCart(items); saveCart(); openCart(); }, landed, refused });
const news = new News({ dlg: $('#news'), lang: () => lang, shop: () => acc.shop, onStrip: gymbar });
let step = 1; let ref = ''; let resume = 1; // السلة ثلاث خطوات: 1 الطلب، 2 المعلومات، 3 المراجعة والإرسال. resume: ضغط «ضيف بعد» من المراجعة، فالسلة ترجعه إلها
function openCart(k = resume) { errs = []; sent = null; step = !cart.length || cart.some(O.isOut) ? 1 : k === 3 && O.checkForm(form).length ? 2 : k; renderCart(); if (!cd.open) cd.showModal(); cd.scrollTop = 0; }
const optsOf = (l) => { const d = byId[l.id], k = pickOf(d, l.pick); return [tempOf(d) === 'cold' ? nm(TEMPS.cold) : '', sizeOf(d, l.size) ? nm(sizeOf(d, l.size)) : '', k ? nm(k.full ?? k) : '', d.food ? '' : nm(SUGARS.find((s) => s.id === l.sugar)), ...EXTRAS.filter((e) => l.extras.includes(e.id)).map((e) => extraName(e, d, lang))].filter(Boolean); };
function lineView(l, i) {
  const d = byId[l.id], o = optsOf(l), F = face(d, l.pick);
  if (O.isOut(l)) return `<article class="line gone${d.food ? ' fd' : ''}" style="${tone(F)}"><div class="pic"><img src="${thumb(shown(l))}" alt=""></div><div class="li"><div class="lh"><h3>${full(F)}</h3><b>${t.gone}</b></div><div class="alts">${swapsFor(l, 2).map((x) => `<button type="button" data-swap="${i},${keyOf(x)}" aria-label="${esc(t.swapTo(full(x)))}"><img src="${thumb(x)}" alt=""><span>${full(x)}<small>${O.money(x.price)} ${t.cur}</small></span></button>`).join('')}</div><button class="lk" type="button" data-del="${i}">${t.remove}</button></div></article>`;
  return `<article class="line${d.food ? ' fd' : ''}" style="${tone(face(d, l.pick))}"><div class="pic"><img src="${thumb(shown(l))}" alt=""></div><div class="li"><div class="lh"><h3>${nm(d)}</h3><b>${O.money(O.lineTotal(l))} <small>${t.cur}</small></b></div>${o.length ? `<p>${o.join(sep())}</p>` : ''}${l.note ? `<p>${esc(l.note)}</p>` : ''}
    <div class="lf"><div class="step" role="group" aria-label="${t.qty}: ${esc(nm(d))}"><button type="button" class="${l.qty === 1 ? 'bin' : ''}" data-cq="${i},-1" aria-label="${l.qty === 1 ? t.remove : t.less}"><i></i></button><output>${l.qty}</output><button class="p" type="button" data-cq="${i},1" aria-label="${t.more}"><i></i></button></div>${l.qty > 1 ? `<span class="ea">${l.qty} × ${O.money(O.unitPrice(l))}</span>` : ''}<button class="lk" type="button" data-edit="${i}">${t.edit}</button></div></div></article>`;
}
function fld(k, label, type = 'text', extra = '') {
  const bad = errs.includes(k); return `<div class="fld${bad ? ' bad' : ''}"><label for="f-${k}">${label}</label><input id="f-${k}" name="${k}" type="${type}" value="${esc(form[k])}" ${extra} ${bad ? `aria-invalid="true" aria-describedby="e-${k}"` : ''}>${bad ? `<p class="er" id="e-${k}">${t.err[k]}</p>` : ''}</div>`;
}
/** الطاولة: يختار رقمها، ويشوف بثلاث خطوات شلون يوصله طلبه والدفع وين */
function tableView(sum) {
  const bad = errs.includes('table');
  return `<fieldset class="tb${bad ? ' bad' : ''}"><legend>${t.tableNo}</legend>${[SHOP.tables, SHOP.outside].map((L, z) => `<p class="zn" id="zn-${z}">${t.zones[z]}</p><div class="opts" role="group" aria-labelledby="zn-${z}">${L.map((n, i) => `<label class="opt"><input type="radio" name="table" ${z || i ? '' : 'id="f-table"'} value="${n}" ${O.tableNo(form.table) === n ? 'checked' : ''} ${bad ? 'aria-describedby="e-table"' : ''}><span>${n}</span></label>`).join('')}</div>`).join('')}${bad ? `<p class="er" id="e-table">${t.err.table}</p>` : ''}</fieldset>
    <div class="pay"><b>${t.payT}</b><ol>${t.pay(sum).map((x) => `<li>${x}</li>`).join('')}</ol></div>`;
}
/** التوصيل يندفع كاش أو تحويل. رقم الحساب يوصل بعد ما تتحدد الأجرة، حتى يحوّل المبلغ الكامل مرة وحدة */
function payView() {
  const now = O.payOf(form); return `<fieldset class="how two"><legend>${t.payHow}</legend><div class="opts">${[['cash', t.cashT, t.cashS], ['transfer', t.trT, t.trS]].map(([k, a, b]) => `<label class="opt"><input type="radio" name="pay" value="${k}" ${now === k ? 'checked' : ''} ${k === 'transfer' ? 'aria-describedby="tr-n"' : ''}><span>${ICO[k]}<b>${a}</b><small>${b}</small></span></label>`).join('')}</div><p class="small" id="tr-n" ${now === 'transfer' ? '' : 'hidden'}>${t.trNote}</p></fieldset>`;
}
/** المراجعة قبل الإرسال: كل صنف يتغير عدده وخياراته أو ينحذف من مكانه، ويضيف بعد، ويصحح معلوماته */
function reviewView(del) {
  const h = (k, a) => `<div class="rh"><h3>${k}</h3>${a}</div>`, tab = form.type === 'table', tr = O.payOf(form) === 'transfer', note = String(form.note ?? '').trim();
  return `${sent ? '' : `<p class="small">${t.revB}</p>`}<section class="rev">${h(t.yours, `<span class="small">${t.items(O.cartCount(cart), cart.some((l) => byId[l.id].food))}</span>`)}<div class="lines">${cart.map(lineView).join('')}</div><button type="button" class="btn ghost wide" id="addm">${t.more2}</button>${del && !O.freeDelivery(cart) ? `<p class="small near">${t.toFree(O.toFree(cart))}</p>` : ''}</section>
    <section class="recap">${h(t.infoS, `<button type="button" class="lk" data-step="2">${t.edit}</button>`)}<div class="who"><p><b>${tab ? acc.t.seat(O.tableNo(form.table), O.isOutside(form.table)) : acc.t.type[form.type]}</b></p>${del ? `<p>${esc(form.address)}</p>` : ''}<p>${esc(form.name)}${tab ? '' : ` · <bdi dir="ltr">${esc(form.phone)}</bdi>`}</p>${del ? `<p>${(tr ? [t.trT, t.trS] : [t.cashT, t.cashS]).join(sep())}</p>` : ''}${note ? `<p>${esc(note)}</p>` : ''}</div>${bill(del)}</section>`;
}
/** الطلب يروح لشاشة الكاشير. لا = الواتساب بس: صاحب المحل طفّى الاستقبال، أو ماكو سيرفر */
const direct = () => !!acc.shop && acc.shop.open !== false;
/** الرسالة الجاهزة داخل الزر نفسه، حتى الواتساب ينفتح بأول ضغطة وين ما كان المنيو مفتوح */
const waMsg = (x) => O.waText(cart, form, { lang, ref, trial: acc.demo, ...x });
function sync() { const a = $('#send'); if (a) a.href = O.waLink(waMsg()); }
/** طلب كان معلّق ووصل بعدين: السلة تفرغ إذا بعدها نفس الطلب، والزبون يشوف طلبه */
function landed(o, out) {
  const mine = JSON.stringify(cart) === JSON.stringify(out.body.items); if (mine) { cart = []; sent = null; ref = ''; step = resume = 1; saveCart(); }
  if ((cd.open && mine) || !$('dialog[open]')) acc.open(o); else toast(acc.t.landed);
}
/** الطلب المعلّق رفضه السيرفر (مثلاً صنف خلص): نقول السبب بدل ما يبقى ينتظر */
function refused(er) { if (sent?.fail) { sent.why = er.message; renderCart(); } look(); }
const money = () => `${O.money(O.cartTotal(cart))} <small>${t.cur}</small>`;
function bill(del) {
  return `<dl class="sums"><div><dt>${t.sumT}</dt><dd>${money()}</dd></div>${del ? `<div class="${O.freeDelivery(cart) ? 'gift' : 'later'}"><dt>${t.ship}</dt><dd>${O.freeDelivery(cart) ? t.shipFree : t.shipLater}</dd></div>` : ''}</dl>${del && !O.freeDelivery(cart) ? `<p class="small">${t.byArea}</p>` : ''}`;
}
function renderCart() {
  const n = O.cartCount(cart), x = `<button class="x" type="button" data-close aria-label="${t.close}"></button>`;
  if (!n) { step = resume = 1; cd.innerHTML = `${x}<div class="body"><h2 id="cname" tabindex="-1">${t.cart}</h2><div class="empty"><h3>${t.emptyT}</h3><p>${spin.empty(lang)}</p><div class="trio3">${forMood('best', new Date().getDate()).map((d) => `<button type="button" data-more="${d.id}" style="${tone(d)}" aria-label="${esc(t.quick(nm(d)))}"><img src="${thumb(d)}" alt=""><span>${nm(d)}</span><b>+ ${O.money(d.price)}</b></button>`).join('')}</div>${last.length ? `<button type="button" class="btn" id="reb2">${t.reorder}</button>` : ''}</div></div>`; $('#reb2')?.addEventListener('click', () => { cart = last; saveCart(); renderCart(); }); return; }
  const del = form.type === 'delivery', tab = form.type === 'table', sum = `${O.money(O.cartTotal(cart))} ${t.cur}`, wa = !(tab && direct()); ref ||= O.orderRef();
  const at = step, prog = `<ol class="prog">${t.prog.map((p, i) => `<li class="${i + 1 < at ? 'done' : ''}" ${i + 1 === at ? 'aria-current="step"' : ''}>${i + 1 < at ? `<button type="button" data-step="${i + 1}"><i>${num(i + 1)}</i>${p}</button>` : `<i>${num(i + 1)}</i>${p}`}</li>`).join('')}</ol>`;
  if (step === 1) {
    cd.innerHTML = `${x}<div class="body"><h2 id="cname" tabindex="-1">${t.cart} <small>${t.items(n, cart.some((l) => byId[l.id].food))}</small></h2>${prog}
    ${cart.some(O.isOut) ? `<div class="goneT" role="alert"><b>${t.goneT}</b>${t.goneB}</div>` : ''}<div class="lines">${cart.map(lineView).join('')}</div>
    ${del ? `<div class="ship">${O.freeDelivery(cart) ? `<b>${t.free}</b>` : `${t.toFree(O.toFree(cart))}<progress max="${SHOP.freeFrom}" value="${O.freeCups(cart)}" aria-hidden="true"></progress><small>${t.freeNote}</small>`}</div>` : ''}
    <section class="with"><h3>${t.withCart}</h3><ul>${forCart(cart).map((d) => `<li style="${tone(d)}"><button type="button" data-more="${keyOf(d)}" aria-label="${esc(t.quick(full(d)))}"><img src="${thumb(d)}" alt=""><span>${full(d)}</span><b>+ ${O.money(d.price)}</b></button></li>`).join('')}</ul></section></div>
    <div class="buy"><button type="button" class="btn ghost" data-close>${t.more2}</button><button type="button" class="btn main" id="go"><span>${t.go}</span><b>${money()}</b></button></div>`;
    $('#go').onclick = () => { look(); if (cart.some(O.isOut)) { const g = $('.gone', cd); g.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' }); $('button', g).focus({ preventScroll: true }); return; } to(2); }; return;
  }
  if (step === 2) {
    cd.innerHTML = `${x}<div class="body"><h2 id="cname" tabindex="-1">${t.infoS}</h2>${prog}
    <form id="cf" novalidate><fieldset class="how"><legend>${t.how}</legend><div class="opts">${['delivery', 'pickup', 'table'].map((k) => `<label class="opt"><input type="radio" name="type" value="${k}" ${form.type === k ? 'checked' : ''}><span>${ICO[k]}<b>${t[k]}</b><small>${t.howS[k]}</small></span></label>`).join('')}</div>${form.type === 'delivery' ? '' : `<p class="small">${t.stampY}</p>`}</fieldset>
      ${fld('name', t.name, 'text', 'autocomplete="name" maxlength="60"')}${tab ? tableView(sum) : fld('phone', t.phone, 'tel', 'autocomplete="tel" inputmode="tel" maxlength="20" dir="ltr" placeholder="0770 123 4567"')}${del ? fld('address', t.address, 'text', `autocomplete="street-address" maxlength="200" placeholder="${esc(t.addressPh)}"`) : ''}${fld('note', t.orderNote, 'text', 'maxlength="200"')}${del ? payView() : ''}</form></div>
    <div class="buy"><button type="button" class="btn ghost" data-step="1">${t.backS}</button><button type="submit" form="cf" class="btn main" id="go"><span>${t.rev}</span><b>${money()}</b></button></div>`;
    const f = $('#cf'); f.onsubmit = (e) => { e.preventDefault(); errs = O.checkForm(form); if (errs.length) { renderCart(); $('#f-' + errs[0])?.focus(); return; } to(3); };
    f.oninput = (e) => { const k = e.target.name; form[k] = e.target.value; saveForm(); if (k !== 'table' && errs.includes(k) && !O.checkForm(form).includes(k)) { errs = errs.filter((q) => q !== k); const w = e.target.closest('.fld'); w.classList.remove('bad'); $('.er', w)?.remove(); e.target.removeAttribute('aria-invalid'); e.target.removeAttribute('aria-describedby'); } if (e.target.name === 'table' && errs.includes('table')) { errs = errs.filter((q) => q !== 'table'); keep(renderCart, '[name=table]:checked'); }
      if (e.target.name === 'pay') $('#tr-n').hidden = O.payOf(form) !== 'transfer';
      if (e.target.name === 'type') { errs = []; keep(() => renderCart(), `[name=type][value=${form.type}]`); } };
    return;
  }
  cd.innerHTML = `${x}<div class="body"><h2 id="cname" tabindex="-1">${t.revT}</h2>${prog}
    ${sent ? `<div class="sent" role="status"><h3>${sent.fail ? acc.t.failT : t.sentT}</h3><p>${sent.fail ? esc(sent.why) || acc.t.fail : tab ? t.payS(sent.ref, sum) : t.sentB(sent.ref)}</p><a class="btn wide" target="_blank" rel="noopener" href="${esc(sent.href)}">${sent.fail ? acc.t.failWa : t.again}</a><button type="button" class="btn ghost wide" id="cdone">${t.done}</button></div>` : ''}${reviewView(del)}</div>
    <div class="buy col"><a class="btn main ${wa ? 'green' : ''}" id="send" target="_blank" rel="noopener" href="#" ${busy ? 'aria-busy="true"' : ''}>${wa ? ICO.wa : ''}<span>${busy ? acc.t.sending : wa ? t.send : t.sendIn}</span><b>${money()}</b></a><p class="small">${!direct() ? t.sendHint : acc.demo ? acc.t.hintDemo : tab ? acc.t.hintIn : acc.t.hintWa}</p></div>`;
  sync(); $('#addm').onclick = () => { resume = 3; cd.close(); toast(t.addMore, null, true); };
  $('#send').onclick = async (e) => {
    if (busy) { e.preventDefault(); return; }
    if (O.checkForm(form).length) { e.preventDefault(); to(2); $('#go').click(); return; }
    const no = ref, text = waMsg(), href = O.waLink(text), a = e.currentTarget; last = cart; db.set('last', last);
    if (!direct()) { sent = { ref: no, href }; setTimeout(() => { renderCart(); cd.scrollTop = 0; renderBar(); }, 400); return; }
    // السيرفر أول، وبعدها الواتساب. إذا انفتحوا سوا، الآيفون يوقف الصفحة والطلب ينقطع قبل ما يوصل للكاشير (صارت من داخل الانستا). داخل المحل يكفي الكاشير
    if (!wa || !acc.demo) e.preventDefault();
    busy = true; $('span', a).textContent = acc.t.sending; a.setAttribute('aria-busy', 'true');
    try { await acc.place({ cart, form, ref: no, text }); cart = []; sent = null; ref = ''; step = resume = 1; saveCart(); if (wa && !acc.demo) { const w = window.open(href, '_blank'); try { if (w) w.opener = null; } catch { /* نافذة ثانية */ } } } catch (er) { // إذا المتصفح منع النافذة، زر الواتساب الأخضر بصفحة الطلب
      if (er.body?.fields?.length) { errs = er.body.fields; step = 2; } else if (er.body?.error === 'sold_out') { step = 1; stock(er.body.off ?? []); } else if (er.body?.error === 'closed') { acc.shop.open = false; sent = { ref: no, href }; } else sent = { ref: no, href: O.waLink(waMsg({ lost: true })), fail: true, why: mayRetry(er) ? '' : er.message };
    } finally { busy = false; if (cd.open) { renderCart(); cd.scrollTop = 0; } }
  };
  $('#cdone')?.addEventListener('click', () => { cart = []; sent = null; ref = ''; saveCart(); cd.close(); });
}
/** خطوة ثانية بالسلة. من يرجع للأولى، السلة تبدي من الأول */
function to(k) { step = k; if (k === 1) resume = 1; sent = null; errs = []; renderCart(); cd.scrollTop = 0; $('#cname').focus({ preventScroll: true }); }
/** «غير متوفر مؤقتاً» يوصل من شاشة الكاشير: المسرح والقائمة والسلة يتبدلون بدون تحديث الصفحة */
function stock(keys) { if (!setOff(keys)) return; renderList(); renderBar(); if (stage.d) deck(stage.d, stage.cat); if (cd.open && !busy && !sent) { if (cart.some(O.isOut)) step = 1; keep(renderCart); } }
const look = () => document.visibilityState === 'visible' && acc.shop?.config().then(() => stock(acc.shop.off ?? []), () => {});
function keep(fn, focusSel) { const y = cd.scrollTop; fn(); cd.scrollTop = y; if (focusSel) ($(focusSel, cd) ?? $('#cname'))?.focus({ preventScroll: true }); }
cd.addEventListener('click', (e) => {
  const q = e.target.closest('[data-cq]'), ed = e.target.closest('[data-edit]'), st = e.target.closest('[data-step]'), rm = e.target.closest('[data-del]'), sw = e.target.closest('[data-swap]');
  if (sw) { const [i, k] = sw.dataset.swap.split(','), l = cart[+i]; cart = O.replaceLine(cart, +i, { ...l, ...lineOf(k), qty: l.qty, size: 'big', pick: byKey[k].pick }); saveCart(); keep(renderCart, '#go'); return; }
  if (q) { const [i, k] = q.dataset.cq.split(',').map(Number); cart = O.setQty(cart, i, cart[i].qty + k); sent = null; saveCart(); keep(renderCart, `[data-cq="${i},${k}"]`); }
  if (st && !busy) { to(+st.dataset.step); return; }
  if (rm) { cart = O.setQty(cart, +rm.dataset.del, 0); sent = null; saveCart(); keep(renderCart, '.lk,.x'); }
  const mo = e.target.closest('[data-more]'); if (mo) { const d = byKey[mo.dataset.more]; if (d.opts?.must && !d.key) { cd.close(); openDrink(d.id); return; } cart = O.addLine(cart, lineOf(mo.dataset.more)); saveCart(); keep(renderCart, '[data-more],#go'); }
  if (ed) { from = +ed.dataset.edit; cd.close(); openDrink(cart[from].id, from); }
});

/* ───── اللغة والبداية ───── */
let onStage = true;
function where() { const on = $('#stage').getBoundingClientRect().bottom > innerHeight * 0.5; if (on !== onStage) { onStage = on; $('.top').classList.toggle('solid', !on); if (!on) stage.stop(); renderBar(); } $('#toast').style.setProperty('--lift', on ? $('#deck').offsetHeight + 8 + 'px' : '86px'); }
// التوقيع بآخر المنيو: المصمم، وتحته رقم الإصدار ووقت آخر تحديث بتوقيت بغداد
const IG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5.2"/><circle cx="12" cy="12" r="4.1"/><circle class="d" cx="17.3" cy="6.7" r="1.25"/></svg>';
const when = (d) => new Intl.DateTimeFormat({ ar: 'ar-IQ-u-nu-latn', en: 'en-GB', ku: 'ckb-IQ-u-nu-latn' }[lang], { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Baghdad' }).format(d);
const maker = () => `<div class="maker"><a href="${MAKER.url}" target="_blank" rel="noopener" aria-label="${t.madeBy}: ${MAKER.name} · Instagram @${MAKER.handle}"><small>${t.madeBy}</small><b lang="en" dir="ltr">${MAKER.name}</b><span dir="ltr">${IG}@${MAKER.handle}</span></a>${release ? `<p><span>${t.release} <bdi>${release.ver}</bdi></span><time datetime="${release.at.toISOString()}">${t.updated} ${when(release.at)}</time></p>` : ''}</div>`;
function render() {
  t = TXT[lang]; const R = document.documentElement; R.lang = lang === 'ku' ? 'ckb' : lang; R.dir = lang === 'en' ? 'ltr' : 'rtl'; document.title = t.title;
  $$('[data-t]').forEach((e) => { e.textContent = t[e.dataset.t]; });
  $('#langs').innerHTML = LANGS.filter((l) => l[0] !== lang).map(([k, s, n]) => `<button type="button" data-lang="${k}" aria-label="${n}" lang="${k === 'ku' ? 'ckb' : k}">${s}</button>`).join('');
  $('#foot').innerHTML = `<b dir="ltr">CHA i ENJOY</b><p>${t.addressText}</p><p>${t.open24}</p><p><a href="tel:+${SHOP.wa}" dir="ltr">${SHOP.phone}</a> <a href="${SHOP.map}" target="_blank" rel="noopener">${t.map}</a> <a href="https://www.instagram.com/${SHOP.instagram}" target="_blank" rel="noopener" dir="ltr">@${SHOP.instagram}</a></p><p><button type="button" class="btn ghost" data-say>${news.t.say}</button></p>${maker()}`;
  renderNav(); renderList(); renderBar(); acc.label();
}
document.addEventListener('click', (e) => {
  const x = (s) => e.target.closest(s); let b;
  if ((b = x('[data-quick]'))) { const on = !!b.closest('#cta'); put({ ...lineOf(b.dataset.quick), ...(on && xl ? { size: 'xl' } : {}) }, -1, on ? stage : b.closest('li')?.querySelector('img') ?? b); }
  else if ((b = x('[data-temp]'))) { const li = b.closest('li'), k = b.dataset.temp; if (b.getAttribute('aria-pressed') === 'true') return; const n = document.createElement('ul'); n.innerHTML = card(byId[k]); const c = n.firstChild; li.replaceWith(c); $(`[data-temp="${k}"]`, c).focus({ preventScroll: true }); if (!reduced) $('.shot img', c).animate([{ transform: 'rotate(-16deg) scale(.78)', opacity: 0.2 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.2,.9,.3,1.2)' }); }
  else if ((b = x('[data-open]'))) openDrink(b.dataset.open);
  else if ((b = x('[data-lang]'))) { lang = b.dataset.lang; db.set('lang', lang); render(); stage.relabel(); deck(stage.d, stage.cat); stage.measure(); $('#langs button')?.focus(); }
  else if ((b = x('[data-cat]'))) stage.open(b.dataset.cat);
  else if ((b = x('[data-at]'))) stage.step(+b.dataset.at);
  else if ((b = x('[data-item]'))) stage.step(stage.list.indexOf(byId[b.dataset.item]));
  else if ((b = x('[data-dept]'))) { if (b.dataset.dept !== dept) stage.show(inCat(mem[b.dataset.dept])[0]); }
  else if ((b = x('[data-show]'))) show(b.dataset.show);
  else if (x('[data-say]') || (x('#gymbar') && news.strip())) { e.preventDefault(); news.open('say'); }
  else if (x('#unsure')) openMood();
  else if ((b = x('[data-mood]'))) openMood(b.dataset.mood, +b.dataset.p || 0);
  else if (x('#prev') || x('#back')) stage.step(stage.i - 1);
  else if (x('#next') || x('#fwd')) stage.step(stage.i + 1);
  else if (x('#reb')) { cart = last; saveCart(); openCart(); }
  else if (x('#hint')) stage.play();
  else if (x('#cartbtn') || x('#cartbar')) openCart();
  else if (x('[data-close]')) x('dialog').close();
});
// أسهم الكيبورد تبدّل الصنف مثل السحب
document.addEventListener('keydown', (e) => { if (!/^Arrow(Left|Right)$/.test(e.key) || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || !onStage || $('dialog[open]') || e.target.closest?.('input,textarea,select')) return; e.preventDefault(); stage.step(stage.i + (e.key === 'ArrowRight' ? 1 : -1) * stage.rtl); });
$$('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) d.close(); }));
render(); stage.open('fresh_milk', FIRST); if (!scrollY && !seen()) stage.enter(); where(); addEventListener('scroll', where, { passive: true }); addEventListener('resize', where);
acc.ready.then(() => { stock(acc.shop?.off ?? []); setInterval(look, 25000); document.addEventListener('visibilitychange', look); }); fresh(() => !$('dialog[open]')); news.start();
