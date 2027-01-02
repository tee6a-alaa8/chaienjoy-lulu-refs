// شاشة الطلبات للكاشير وصاحب المحل. صفحة وحدها، منفصلة عن صفحة الأختام، بنفس رمز الدخول.
import { enter, account, leave } from './enter.js';
import { staffShop as shop } from './shop.js';
import { Bell, ding } from './bell.js';
import { talkative } from './say.js';
import { Desk } from './desk.js';
import { setOff, unitOf, SHOP } from './data.js';
import { v } from './rev.js';
import * as F from './flow.js';
import { money, countFree, isOutside, tableAr } from './order.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), iqd = (n) => `${money(n)} د.ع`;
const demo = shop.mode === 'demo';
const LANES = [['new', 'جديد', 'ماكو طلب جديد', 'أول ما يوصل طلب، يرن الجرس وتطلع بطاقته هنا.'], ['pay', 'ننتظر الدفع', 'محد مطلوب منه دفع', 'الطاولات والتوصيل اللي يدفع تحويل ينتظرون هنا لحد ما يوصل المبلغ.'], ['making', 'يتحضّر', 'ماكو شي بالتحضير', 'الطلب يوصل هنا بعد الموافقة.'], ['ready', 'جاهز', 'ماكو طلب جاهز', 'الطلبات الجاهزة تبقى هنا لحد ما يستلمها الزبون.']];
const LATE = { new: 2, pay: 10, making: 15, ready: 10 };
let me = null, B = null, tab = 'new', shape = '', skew = 0, small = false, seen = null, lost = 0, view = 'board'; const draft = {};
const bell = new Bell();

const TYPE = (o) => (o.type === 'table' ? tableAr(o.table) : o.type === 'delivery' ? 'توصيل' : 'استلام');
// الطاولة: علامة ملوّنة قبل الرقم. الداخل بلون الخشب والخارج أخضر، حتى تنعرف من بعيد
const PLACE = (o) => (o.type === 'table' ? `<i class="zone ${isOutside(o.table) ? 'out' : 'ins'}">${isOutside(o.table) ? 'خارج' : 'داخل'}</i> <span class="nb">طاولة ${o.table}</span>` : TYPE(o));
const mins = (o) => Math.max(0, Math.floor((Date.now() + skew - (o.at[o.status] ?? o.at.new)) / 60000));
const ago = (m) => (m < 1 ? 'هسه' : m === 1 ? 'قبل دقيقة' : m === 2 ? 'قبل دقيقتين' : m < 11 ? `قبل ${m} دقايق` : m < 60 ? `قبل ${m} دقيقة` : `قبل ${Math.floor(m / 60)} س و${m % 60} د`);
const clock = (o) => { const m = mins(o); return `<time data-id="${o.id}" class="${m >= LATE[o.status] ? 'late' : ''}">${ago(m)}</time>`; };
const items = (o) => `<ul class="it">${o.lines.map((l) => `<li><b>${l.qty}</b><div><h4>${esc(l.ar)}</h4>${l.ask ? '<p class="red">غير متوفر، ننتظر الزبون</p>' : ''}${l.opts.length ? `<p>${l.opts.map(esc).join('، ')}</p>` : ''}${l.note ? `<p class="hot">${esc(l.note)}</p>` : ''}</div></li>`).join('')}</ul>${o.note ? `<p class="hot">ملاحظة الطلب: ${esc(o.note)}</p>` : ''}`;
const place = (o) => (o.address ? `<p class="adr"><small>العنوان</small>${esc(o.address)}</p>` : '');
const sum = (o) => `<p class="sum"><span>${o.type === 'table' ? (o.status === 'pay' ? 'يدفع عند الكاشير' : 'المجموع') : F.byTransfer(o) ? (o.at.paid ? 'واصل تحويل، لا تستلمون كاش' : 'تحويل على حساب المحل') : 'كاش عند الاستلام'}${o.fee?.amount ? `<br><small>وياه توصيل ${money(o.fee.amount)}</small>` : ''}</span><b>${iqd(F.total(o))}</b></p>`;

/** أجرة التوصيل: خانتها تطلع من أول ما يوصل الطلب، على شاشة الرنين وعلى البطاقة، لكل الحسابات */
const lacks = (o) => o.fee?.mode === 'ask', pricing = (o) => lacks(o) || (!!o.fee && draft[o.id] !== undefined);
/** «3» أو «2.5» يعني بالآلاف، لأن ماكو أجرة جوّه الـ 100 دينار */
const dinar = (s) => { const t = String(s ?? '').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٫/g, '.').replace(/[^\d.]/g, ''); if (!/\d/.test(t)) return ''; const n = parseFloat(t); return Math.round(n > 0 && n < 100 ? n * 1000 : n); };
function ship(o, k = 'fee') {
  if (!o.fee) return '';
  if (o.fee.mode !== 'ask' && draft[o.id] === undefined) return `<div class="box ok"><span>${o.fee.mode === 'gift' ? 'التوصيل هدية من المحل' : o.fee.mode === 'free' ? 'التوصيل مجاني' : `أجرة التوصيل ${iqd(o.fee.amount)}`}</span>${o.status === 'ready' || (o.at.paid && !o.fee.late) ? '' : `<button type="button" class="lk" data-refee="${o.id}">تغيير</button>`}</div>`;
  return `<div class="box need"><h4>أجرة التوصيل لهذا العنوان</h4>${o.fee.lost ? `<p>الطلب صار بيه ${countFree(o.lines)} من ${SHOP.freeFrom} مشاريب، فالتوصيل مو مجاني.${o.at.paid ? ' الفرق ويا الزبون يطلع بعد ما تحددون الأجرة.' : ''}</p>` : ''}<div class="chips">${[2000, 3000, 4000, 5000].map((n) => `<button type="button" data-fee="${n}" data-id="${o.id}">${money(n)}</button>`).join('')}</div>
    <form class="fee" data-fee-form="${o.id}"><input inputmode="decimal" autocomplete="off" id="${k}-${o.id}" aria-label="أجرة ثانية بالدينار" placeholder="مبلغ ثاني" value="${esc(draft[o.id] ?? '')}"><button class="btn">ثبّت</button></form>
    ${B.mayGift ? `<button type="button" class="btn gift" data-gift="${o.id}">هدية: توصيل مجاني</button>` : '<p>هدية التوصيل يحددها صاحب المحل.</p>'}</div>`;
}
const eta = (o) => `<div class="box"><h4>يجهز خلال كم دقيقة؟</h4><div class="chips">${[5, 10, 15, 20].map((n) => `<button type="button" data-eta="${n}" data-id="${o.id}" aria-pressed="${o.eta === n}">${n}</button>`).join('')}</div></div>`;
const linkOf = (o) => o.link && new URL(o.link, location.href).href;
const wa = (o, label) => (o.phone ? `<a class="btn wa" target="_blank" rel="noopener" href="${esc(F.replyLink(o, B.settings.transfer, linkOf(o)))}" data-wa="${o.id}">${label}</a>` : '');
const go = (o, a, label, how = '', cls = '') => `<button type="button" class="btn ${cls}" data-act="${a}" data-how="${how}" data-id="${o.id}">${label}</button>`;
/** اقترحنا بديل: ننتظر جواب الزبون من موبايله، أو نسجّل اختياره إذا حچوا وياه */
const waitFor = (o) => o.lines.filter((l) => l.ask).map((l) => `<div class="box ask"><h4>ننتظر الزبون يوافق على بديل «${esc(l.ar)}»</h4><p>السبب: ${esc(l.ask.why)}. الاقتراح انرسل ${ago(Math.max(0, Math.floor((Date.now() + skew - l.ask.at) / 60000)))}.</p>${wa(o, 'ارسل الاقتراح بالواتساب')}
    <h4>جاوبكم ووافق؟ اختاروا البديل</h4><div class="ans">${l.ask.opts.map((p, i) => { const g = F.gap(l, p); return `<button type="button" data-ans="${i}" data-u="${l.u}" data-at="${l.ask.at}" data-id="${o.id}"><img src="${v(`img/t/${p.img ?? p.id}.webp`)}" alt=""><span>${esc(p.ar)}${p.opts[0] ? `<small>${esc(p.opts[0])}</small>` : ''}</span><small class="num">${g ? (g > 0 ? `+${money(g)}` : `-${money(-g)}`) : 'نفس السعر'}</small></button>`; }).join('')}</div><h4>ما وافق؟</h4><div class="ans no"><button type="button" data-ans="drop" data-u="${l.u}" data-at="${l.ask.at}" data-id="${o.id}">${o.lines.length > 1 ? `احذفوا «${esc(l.ar)}» وكمّلوا باقي الطلب` : 'الغوا الطلب، ما بيه غير هذا الصنف'}</button></div>${o.lines.length > 1 && F.losesFree(o, l) !== null ? `<p>بدونه يصير ${F.losesFree(o, l)} من ${SHOP.freeFrom} مشاريب، والتوصيل ما يبقى مجاني.</p>` : ''}
    <button type="button" class="lk" data-act="unoffer" data-u="${l.u}" data-id="${o.id}">الصنف توفر؟ الغوا الاقتراح</button></div>`).join('');
/** الزبون دافع والطلب تعدّل بعدها: الفرق بس */
const settle = (o) => { const d = o.at.paid ? F.owed(o) : 0; return d ? `<div class="box due"><h4>${d > 0 ? `باقي على الزبون ${iqd(d)}` : `نرجّع للزبون ${iqd(-d)}`}</h4><button type="button" class="btn line" data-act="settle" data-id="${o.id}">${d > 0 ? 'استلمنا الفرق' : 'رجّعنا الفرق'}</button></div>` : ''; };
const tools = (o) => (F.EDITABLE.includes(o.status) ? `<div class="two tool">${o.lines.some((l) => !l.ask) ? `<button type="button" class="btn line" data-miss="${o.id}">صنف غير متوفر</button>` : ''}<button type="button" class="btn line" data-edit="${o.id}">عدّل الطلب</button></div>` : '');
function acts(o) {
  if (F.asking(o)) return '';
  if (o.status === 'new') return go(o, 'accept', 'أوافق على الطلب') + (o.hush ? '<p class="hushed">تنبيه هذا الطلب موقوف. إذا محد رد عليه، يرجع يذكّركم بعد 5 دقايق.</p>' : `<button type="button" class="btn line" data-hush="${o.id}">وقّف تنبيه هذا الطلب</button>`);
  if (o.status === 'pay' && F.byTransfer(o)) return (o.fee.mode === 'ask' ? wa(o, 'اطلب الموقع بالواتساب') : `${B.settings.transfer?.number ? '' : '<p class="hot">رقم حساب المحل مو مضاف. صاحب المحل يضيفه من زر اسمه فوق.</p>'}${wa(o, 'ارسل المبلغ ورقم الحساب بالواتساب')}${go(o, 'paid', `وصل التحويل ${iqd(F.total(o))}، ابدوا التحضير`)}`) + `<button type="button" class="lk" data-act="cash" data-how="" data-id="${o.id}">الزبون يدفع كاش بدل التحويل</button>`;
  if (o.status === 'pay') return go(o, 'paid', `استلمت ${iqd(F.total(o))}، ابدوا التحضير`);
  if (o.status === 'making') {
    if (o.type === 'delivery') return (o.fee.mode === 'ask' ? wa(o, 'اطلب الموقع بالواتساب') : wa(o, 'أكد الحساب والعنوان بالواتساب') + go(o, 'ready', 'طلع للتوصيل'));
    return o.type === 'table' ? `<div class="two">${go(o, 'ready', 'جاهز، يستلمه', 'call')}${go(o, 'ready', 'نوصّله للطاولة', 'bring', 'line')}</div>` : go(o, 'ready', 'جاهز للاستلام') + wa(o, 'أكد الطلب بالواتساب');
  }
  return go(o, 'done', o.type === 'delivery' ? 'وصل للزبون' : 'استلمه الزبون') + wa(o, 'خبّر الزبون بالواتساب');
}
const loyal = (o) => (o.card ? `<p class="loy"><span>كارت وفاء: ${o.card.stamps} من ${o.card.per}${o.card.rewards ? `، ومجاني ${o.card.rewards}` : ''}</span>${o.type === 'delivery' ? '<span>التوصيل بدون ختم</span>' : `<a class="lk" href="/staff.html#card=${encodeURIComponent(o.card.code)}&order=${encodeURIComponent(o.ref)}&cups=${o.cups}">ضيف أختام الكارت</a>`}</p>` : ''); // الختم للمقهى والاستلام بس
const ticket = (o, isNew) => `<article class="tk${isNew ? ' in' : ''}" id="tk-${o.id}" aria-label="${esc(TYPE(o))} ${esc(o.ref)}"><div><header><h3>${PLACE(o)}</h3><span class="ref">${esc(o.ref)}</span><p class="nm">${esc(o.name)}${o.phone ? ` <a class="num" href="tel:${o.phone}">${o.phone}</a>` : ''}</p>${clock(o)}</header>
  <div class="in2">${o.said ? `<p class="said">الزبون ${esc(o.said.ar)}</p>` : ''}${place(o)}${pricing(o) ? ship(o) : ''}${items(o)}${sum(o)}${waitFor(o)}${settle(o)}${pricing(o) ? '' : ship(o)}${['pay', 'making'].includes(o.status) && !F.asking(o) ? eta(o) : ''}${loyal(o)}<div class="acts">${acts(o)}${tools(o)}</div>${o.status === 'ready' ? '' : `<button type="button" class="lk" data-no="${o.id}">ما نكدر ناخذه</button>`}</div></div></article>`;

function draw() {
  const by = Object.fromEntries(LANES.map(([k]) => [k, B.open.filter((o) => o.status === k)])), n = by.new.filter((o) => !F.asking(o)).length, focus = document.activeElement?.id, pos = document.activeElement?.selectionStart;
  $('#n-new').hidden = !n; $('#n-new').textContent = n; $('#n-new').setAttribute('aria-label', `${n} جديد`); document.title = `${n ? `(${n}) طلب جديد` : 'الطلبات'}، CHA i ENJOY`; navigator[n ? 'setAppBadge' : 'clearAppBadge']?.(n || undefined)?.catch?.(() => {});
  $('#tabs').innerHTML = LANES.map(([k, t]) => `<button type="button" data-tab="${k}" aria-pressed="${k === tab}" style="--k:var(--${k})"><b>${by[k].length}</b>${t}</button>`).join('');
  const off = Object.keys(B.stock ?? {}).length; $('#n-off').hidden = !off; $('#n-off').textContent = off; $('#n-off').setAttribute('aria-label', `${off} غير متوفر`); if (view === 'stock') desk.drawStock($('#stock'));
  const was = $('#past')?.open;
  const owe = B.open.filter((o) => lacks(o) && o.status !== 'new' && !F.asking(o)), hid = owe.find((o) => o.status !== tab || by[tab][0] !== o);
  $('#board').innerHTML = (hid ? `<button type="button" class="owe" data-goto="${hid.id}"><span>${owe.length > 1 ? `${owe.length} طلبات توصيل بعدها بدون أجرة` : `طلب ${esc(hid.name)} بعده بدون أجرة توصيل`}</span><b>حددوها</b></button>` : '') + LANES.map(([k, t, a, b]) => `<section class="lane${k === tab ? ' on' : ''}" style="--k:var(--${k})" aria-label="${t}"><h2>${t}<b>${by[k].length}</b></h2>${by[k].map((o) => ticket(o, seen && seen[o.id] !== o.status)).join('') || `<p class="none"><b>${a}</b>${b}</p>`}</section>`).join('')
    + (B.closed.length ? `<details class="past" id="past" ${was ? 'open' : ''}><summary>خلصت بآخر 12 ساعة: ${B.closed.length}</summary><ul>${B.closed.map((o) => `<li><span>${esc(o.ref)} · ${TYPE(o)} · ${esc(o.name)}</span><span>${o.status === 'done' ? iqd(F.total(o)) : o.status === 'rejected' ? `اعتذرنا${o.reason ? `: ${esc(o.reason)}` : ''}` : 'ألغاه الزبون'}${o.at.paid && F.owed(o) ? ` <button type="button" class="lk" data-act="settle" data-id="${o.id}">${F.owed(o) > 0 ? `استلمنا ${iqd(F.owed(o))}` : `رجّعنا للزبون ${iqd(-F.owed(o))}`}</button>` : ''}</span></li>`).join('')}</ul></details>` : '');
  seen = Object.fromEntries(B.open.map((o) => [o.id, o.status]));
  if (focus) { const f = document.getElementById(focus); f?.focus({ preventScroll: true }); if (pos != null) try { f?.setSelectionRange(pos, pos); } catch { /* مو حقل كتابة */ } }
}

/* ───── الجرس ───── */
const ring = $('#ring'), loud = (b = B) => b.open.filter((o) => o.status === 'new' && !o.hush && !F.asking(o));
function drawRing() {
  const L = loud(), o = L[0];
  if (toastEl.parentNode === ring) document.body.append(toastEl);
  if (!o) { bell.stop(); small = false; if (ring.open) ring.close(); return; }
  bell.start(); if (small) { if (ring.open) ring.close(); return; }
  const pics = [...new Set(o.lines.map((l) => l.img ?? l.id))].slice(0, 3), more = L.length - 1;
  const el = document.activeElement, had = ring.contains(el), at = had && el.id.startsWith('call-') ? [el.id, el.selectionStart] : null; ring.innerHTML = `<div class="in3"><div class="call"><p>${o.said ? 'الزبون جاوب' : 'طلب جديد'}${more ? `، و${more === 1 ? 'واحد' : more} غيره ينتظر` : ''}</p><h2 id="ring-t" tabindex="-1">${PLACE(o)}</h2><span>${esc(o.name)}${o.phone ? ` · <span class="num">${o.phone}</span>` : ''} · <span class="num">${esc(o.ref)}</span></span>${pricing(o) ? '' : `<div class="pics">${pics.map((id) => `<img src="${v(`img/c/${id}.webp`)}" alt="">`).join('')}</div>`}</div>
    <div class="mid">${o.said ? `<p class="said">الزبون ${esc(o.said.ar)}</p>` : ''}${place(o)}${pricing(o) ? ship(o, 'call') : ''}${items(o)}${sum(o)}${pricing(o) ? '' : ship(o, 'call')}</div>
    <footer><button type="button" class="btn yes" data-act="accept" data-id="${o.id}">أوافق على الطلب</button><div class="two"><button type="button" data-no="${o.id}">ما نكدر ناخذه</button><button type="button" data-miss="${o.id}">صنف غير متوفر</button></div><div class="two"><button type="button" class="btn line" data-hush="${o.id}">وقّف التنبيه</button><button type="button" class="btn line" id="mini">باقي الطلبات</button></div></footer></div>`;
  if (!ring.open) { ring.showModal(); $('#ring-t').focus({ preventScroll: true }); ring.scrollTop = 0; } else if (had) { const f = at && document.getElementById(at[0]); (f ?? $('#ring-t')).focus({ preventScroll: true }); if (f) try { f.setSelectionRange(at[1], at[1]); } catch { /* مو حقل كتابة */ } }
}
ring.addEventListener('cancel', (e) => { e.preventDefault(); small = true; ring.close(); });
talkative(bell, () => loud());
bell.blocked = () => warn('الصوت مقفول بهذا المتصفح، والطلبات ما راح تنسمع.', 'شغّل الصوت', () => bell.unlock().then((ok) => { if (ok) { $('#warn').hidden = true; mode = ''; drawRing(); } }));
function warn(msg, label, fn) { const w = $('#warn'); w.hidden = !msg; w.innerHTML = msg ? `<span>${msg}</span>${label ? `<button type="button">${label}</button>` : ''}` : ''; if (label) $('button', w).onclick = fn; }

/* ───── تحديث كل 4 ثواني ───── */
async function pull(force) {
  try {
    const b = await shop.board(); skew = b.now - Date.now(); if (lost) { lost = 0; mode = ''; warn(''); if (!bell.ok) bell.blocked(); }
    const { now, ...rest } = b, s = JSON.stringify(rest); health(b.alarm); const fresh = B && loud(b).some((o) => !loud().some((x) => x.id === o.id)); const said = B && b.open.find((o) => o.said && o.status !== 'new' && B.open.some((x) => x.id === o.id && x.said?.at !== o.said.at));
    B = b; setOff(Object.keys(b.stock ?? {})); if (fresh) small = false; if (said) { ding().start(); toast(`${said.ref}: الزبون ${said.said.ar}`); }
    if (force || s !== shape) { shape = s; draw(); drawRing(); } else $$('time[data-id]').forEach((e) => { const o = B.open.find((x) => x.id === +e.dataset.id); if (o) { e.textContent = ago(mins(o)); e.classList.toggle('late', mins(o) >= LATE[o.status]); } });
  } catch (e) {
    if (e.status === 401) { location.reload(); return; }
    if (++lost === 2) warn('انقطع الاتصال. الطلبات الجديدة ما توصل لحد ما يرجع، ونحاول كل 4 ثواني.');
  }
}
const DONE = { fee: (o) => (o.fee.mode === 'gift' ? `انسجلت هدية التوصيل على ${o.ref}` : `انسجلت أجرة التوصيل على ${o.ref}`), eta: (o) => `بلّغنا الزبون: ${o.eta} دقيقة`, offer: () => 'وصل الاقتراح للزبون، وننتظر جوابه', unoffer: () => 'انلغى الاقتراح، والطلب مثل ما كان', answer: (o) => (o.status === 'cancelled' ? `${o.ref} انلغى` : `${o.ref}: انسجل جواب الزبون، كمّلوا الطلب`), edit: (o) => `${o.ref}: انحفظ التعديل والزبون يشوفه`, settle: (o) => `${o.ref}: الحساب مضبوط` };
async function act(id, action, data, b) {
  if (b) b.disabled = true;
  try {
    const old = B.open.find((x) => x.id === id), was = old?.status, typed = action === 'accept' && old && pricing(old) ? dinar(draft[id]) : ''; if (typed !== '') await shop.act(id, 'fee', { amount: typed }); // كتب الأجرة ووافق بدون «ثبّت»
    const o = await shop.act(id, action, data); if (was === 'new' && o.status !== 'new') still(); delete draft[id]; if (F.isOpen(o) && !['fee', 'eta', 'settle'].includes(action)) tab = o.status; await pull(true); if (o.status !== was && F.isOpen(o)) seek(id);
    const L = LANES.find((l) => l[0] === o.status); toast(DONE[action] ? DONE[action](o) : L && lacks(o) ? `${o.ref}: وافقنا، حددوا أجرة التوصيل` : L ? `${o.ref}: ${L[1]}` : o.status === 'done' ? `${o.ref} خلص، بالعافية` : `اعتذرنا عن ${o.ref}`);
  } catch (e) { toast(e.message, true); if (b) b.disabled = false; if (e.status === 409) await pull(true); return e; }
}
/** بعد الموافقة الشاشة تروح لنفس الطلب، مو لأقدم واحد بالقائمة */
function seek(id) { const t = document.getElementById(`tk-${id}`); if (!t) return; t.scrollIntoView({ block: 'start' }); t.classList.add('here'); setTimeout(() => t.classList.remove('here'), 2400); }
/** غير متوفر أو رجع متوفر، على المنيو كله */
async function stock(keys, off, quiet) {
  try { B.stock = await shop.stock(keys, off); } catch (e) { toast(e.message, true); throw e; }
  setOff(Object.keys(B.stock)); shape = ''; draw(); if (!quiet) toast(keys.length > 1 ? 'كل الأصناف رجعت متوفرة' : `${unitOf(keys[0]).ar} ${off ? 'صار غير متوفر بالمنيو' : 'رجع متوفر'}`);
}
let toastT; const toastEl = $('#toast'); function toast(m, bad) { const t = toastEl, host = $('dialog[open]') ?? document.body; if (t.parentNode !== host) host.append(t); clearTimeout(toastT); t.textContent = m; t.className = `toast on${bad ? ' bad' : ''}`; clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3200); }

/* ───── النوافذ الصغيرة ───── */
const sheet = $('#sheet');
function openSheet(html) { sheet.classList.remove('wide'); sheet.innerHTML = `<div>${html}<button type="button" class="btn line" data-close>سد</button></div>`; if (!sheet.open) sheet.showModal(); $('h2', sheet).focus({ preventScroll: true }); }
sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.close(); });
const desk = new Desk({ sheet, board: () => B, stock, toast, closed() {}, act: async (id, a, d) => { const e = await act(id, a, d); if (e) throw e; } });
/** الطلبات أو الأصناف: نفس الصفحة، فالجرس يبقى يشتغل بالاثنين */
function show(to) {
  view = to; for (const a of $$('[data-view]')) { if (a.dataset.view === to) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
  $('#stock').hidden = to !== 'stock'; $('#board').hidden = to === 'stock'; $('#tabs').hidden = to === 'stock'; if (to === 'stock') desk.drawStock($('#stock')); scrollTo(0, 0);
}
const refuse = (id) => openSheet(`<h2 id="sheet-t" tabindex="-1">شنو السبب؟</h2><p>الزبون يشوفه بشاشته بكلام محترم.</p>${F.EDITABLE.includes(B.open.find((o) => o.id === +id)?.status) ? `<button type="button" class="btn" data-miss="${id}">صنف واحد ناقص؟ اقترحوا بديل</button>` : ''}${F.REASONS.map((r) => `<button type="button" class="btn line" data-why="${esc(r)}" data-id="${id}">${r}</button>`).join('')}`);
/** حساب المحل للتحويل: صاحب المحل بس يكتبه، والزبون يشوفه بعد ما تتحدد الأجرة */
const bank = (a = {}) => `<form id="bank"><h3>حساب المحل للتحويل</h3><p>يطلع للزبون اللي يختار تحويل، بعد ما تتحدد أجرة التوصيل.</p>${[['label', 'نوع الحساب', 'مثلاً: زين كاش', ''], ['number', 'الرقم', 'رقم المحفظة أو الكارت', 'inputmode="numeric" dir="ltr"'], ['name', 'الاسم على الحساب', '', '']].map(([k, l, p, x]) => `<label for="bk-${k}">${l}</label><input id="bk-${k}" name="${k}" value="${esc(a?.[k])}" placeholder="${p}" maxlength="60" autocomplete="off" ${x}>`).join('')}<button class="btn">احفظ الحساب</button></form>`;
async function openMe() {
  const boss = me.role !== 'cashier', S = B.settings, s = boss ? await shop.summary().catch(() => null) : null;
  openSheet(`<h2 id="sheet-t" tabindex="-1">${esc(me.name)}</h2>
    <button type="button" class="link" id="mine"><span>بصمة الوجه<small>سجّل وجهك، وادخل بيه بدل الرمز</small></span></button>
    ${demo ? '' : `<button type="button" class="link${B.alarm?.on ? ' on' : ''}" id="alarm"><span>المنبّه، يرن حتى بالصامت<small>${B.alarm?.on ? linked(B.alarm.on) : 'مو مربوط بعد. اضغطوا وفعّلوه.'}</small></span></button>`}
    ${s ? `<div class="stat"><div><b>${s.orders}</b>طلب بآخر 24 ساعة</div><div><b>${money(s.sum)}</b>دينار</div><div><b>${s.gifts.length}</b>توصيل هدية</div></div>${s.gifts.length ? `<p>${s.gifts.map((g) => `${esc(g.ref)} إلى ${esc(g.name)}، من ${esc(g.by)}`).join('<br>')}</p>` : ''}` : ''}
    ${boss ? `<label class="set"><span>استقبال الطلبات من المنيو<small>إذا طفيته، المنيو يرسل بالواتساب بس.</small></span><input type="checkbox" id="s-open" ${S.open ? 'checked' : ''}></label>` : ''}
    ${me.role === 'owner' ? `<div><p class="set"><span>منو يكدر يهدي توصيل مجاني؟</span></p><div class="chips">${[['cashier', 'كل الكادر'], ['manager', 'المسؤول وفوق'], ['owner', 'بس أنا']].map(([k, t]) => `<button type="button" data-giftby="${k}" aria-pressed="${S.giftBy === k}">${t}</button>`).join('')}</div></div>${bank(S.transfer)}${demo ? '' : '<a class="btn line" href="tables.html" target="_blank">كروت QR للطاولات</a>'}` : ''}
    <button type="button" class="btn line" id="try">اسمع نغمة الطلب الجديد</button><button type="button" class="btn line" id="out">تبديل الموظف</button>`);
}

/* ───── المنبّه: يرن حتى لو الموبايل بالصامت وهالصفحة مسدودة ───── */
const android = /Android/i.test(navigator.userAgent); let watch, mode = 'ok';
const linked = (n) => (n ? `متصل هسه: ${n === 1 ? 'موبايل واحد' : n === 2 ? 'موبايلين' : `${n} موبايلات`}` : 'ماكو موبايل متصل بعد');
/** زر «وقّف التنبيه»: يسكّت هذا الطلب بس على كل الأجهزة، ويبقى ينتظر. إذا أكو غيره بعده ما انشاف، يطلع هو ويكمل الرنين */
async function hush(b) { b.disabled = true; try { await shop.hush(+b.dataset.hush || undefined); bell.stop(); await pull(true); still(); toast(loud().length ? 'وقف تنبيه هذا الطلب. وأكو غيره ينتظر' : 'وقف التنبيه. الطلب بعده ينتظر جوابكم'); } catch (e) { b.disabled = false; toast(e.message, true); } }
/** نسخة ntfy القديمة ما تسكت وحدها: ننطيهم زر يفتح صفحتها ويسكت الصوت بنفس اللحظة. من ينضغط مرة، نعرف إن هذا الموبايل هو اللي يرن، وبعدها تنفتح وحدها ويا كل موافقة أو وقف */
let silence = '', stuck = 0;
function still() { if (B.alarm?.old && android && silence && localStorage.getItem('chai.rings')) { location.href = silence; return; } if (B.alarm?.old) { stuck = Date.now() + 60000; mode = ''; health(B.alarm); } }
async function openAlarm() {
  let A; try { A = await shop.alarm(); } catch (e) { toast(e.message, true); return; }
  openSheet(`<h2 id="sheet-t" tabindex="-1">المنبّه، حتى بالصامت</h2>
    <p>وضع السكون يكتم إشعارات المتصفح. هذا المنبّه يطلع بصوت «المنبّه» مال الموبايل نفسه، حتى والشاشة مقفولة، ويوقف أول ما أحد يوافق على الطلب أو يعتذر عنه.</p>
    <button type="button" class="btn" data-hush>وقّف كل التنبيهات هسه</button>
    ${A.old ? `<div class="old"><b>تطبيق ntfy بالموبايل نسخته قديمة</b><p>من توافقون على الطلب يختفي الإشعار بس الصوت يبقى يرن. هذا عطل بالتطبيق، وانحل بالنسخة 1.26.0.</p><a class="btn line" href="${esc(A.app)}" target="_blank" rel="noopener">حدّثوه من Google Play</a>${android ? `<a class="btn line" href="${esc(A.silence)}">بعده يرن؟ سكّتوه من هنا</a>` : ''}<p>1.26.0 بعدها جديدة، ويمكن تتأخر بـ Google Play. لحد ما توصل: من توافقون من نفس الموبايل اللي يرن واضغطتوا «سكّته» مرة، تنفتح صفحة ntfy وحدها ويسكت، وترجعون بزر الرجوع. ومن غير موبايل: افتحوا ntfy واضغطوا على «طلبات CHA i ENJOY».</p></div>` : ''}
    <p class="link${A.on ? ' on' : ''}" id="al-on" role="status">${linked(A.on)}</p>
    <ol class="steps">
      <li><b>نزّلوا تطبيق ntfy</b><span>مجاني من Google Play، وما يحتاج حساب.</span><a class="btn line" href="${esc(A.app)}" target="_blank" rel="noopener">افتح Google Play</a></li>
      <li><b>اربطوه بالمحل</b><span>من نفس الموبايل. إذا طلب إذن الإشعارات، وافقوا.</span><a class="btn" href="${esc(A.link)}">اربط المنبّه</a></li>
      <li><b>خلّوه يرن بلا توقف</b><span>داخل ntfy: النقاط الثلاث فوق، بعدها الإعدادات، وشغّلوا هذا الخيار:</span><code dir="ltr">Keep alerting for highest priority</code><span>وإذا طلع تنبيه عن البطارية، اضغطوا «إصلاح الآن».</span></li>
      <li><b>ارفعوا صوت المنبّه</b><span>من إعدادات الصوت بالموبايل: صوت «المنبّه» للأخير، مو صوت الرنين.</span></li>
      <li><b>جرّبوه</b><span>اضغطوا الزر، واقفلوا الشاشة، وخلّوا الموبايل صامت. يرن بعد 10 ثواني.</span><button type="button" class="btn" id="al-test">جرّب المنبّه</button></li>
    </ol>
    ${me.role === 'owner' && A.used ? '<button type="button" class="btn line" id="al-reset">افصل كل الموبايلات وابدأ من جديد</button>' : ''}`);
  clearInterval(watch); watch = setInterval(async () => { const p = $('#al-on'); if (!sheet.open || !p) return clearInterval(watch); const n = (await shop.alarm().catch(() => A)).on; p.textContent = linked(n); p.classList.toggle('on', n > 0); }, 3000);
}
/** يراقب المنبّه: إذا كان مربوط وانقطع أكثر من 3 دقايق نبلّغ الكاشير، وإذا بعده ما مربوط بأندرويد نذكّره مرة وحدة */
function health(a) {
  if (!a || lost || !bell.ok) return; const now = !a.old ? (a.used && !a.on && a.off > 180000 ? 'bad' : android && !a.used && !localStorage.getItem('chai.alarm') ? 'ask' : 'ok') : stuck > Date.now() ? 'stuck' : 'old';
  if (a.old && android && !silence) shop.alarm().then((x) => { silence = x.silence; }, () => {});
  if (now === mode) return; mode = now;
  if (now === 'stuck') warn(android ? 'الموبايل بعده يرن؟' : 'الموبايل بعده يرن؟ افتحوا ntfy بيه واضغطوا على «طلبات CHA i ENJOY».', android ? 'سكّته' : 'ليش؟', () => { if (android && silence) { localStorage.setItem('chai.rings', '1'); location.href = silence; } else openAlarm(); });
  else if (now === 'old') warn('تطبيق ntfy بالموبايل قديم، فما يسكت وحده بعد الموافقة.', 'الحل', openAlarm);
  else if (now === 'bad') warn('منبّه الموبايل مو متصل. افتحوا تطبيق ntfy وتأكدوا من النت.', 'شوف', openAlarm);
  else if (now === 'ask') warn('إذا الموبايل بالصامت، ما تنسمع الطلبات. فعّلوا المنبّه.', 'فعّله', () => { localStorage.setItem('chai.alarm', '1'); warn(''); openAlarm(); });
  else warn('');
}

/* ───── الأزرار ───── */
document.addEventListener('click', (e) => {
  const x = (s) => e.target.closest(s); let b;
  if ((b = x('[data-act]'))) act(+b.dataset.id, b.dataset.act, { how: b.dataset.how, u: b.dataset.u }, b);
  else if ((b = x('[data-ans]'))) act(+b.dataset.id, 'answer', { u: +b.dataset.u, at: +b.dataset.at, pick: b.dataset.ans === 'drop' ? 'drop' : +b.dataset.ans }, b);
  else if ((b = x('[data-miss]'))) desk.miss(b.dataset.miss);
  else if ((b = x('[data-edit]'))) desk.edit(b.dataset.edit);
  else if ((b = x('[data-view]'))) { e.preventDefault(); show(b.dataset.view); }
  else if ((b = x('[data-fee]'))) act(+b.dataset.id, 'fee', { amount: +b.dataset.fee }, b);
  else if ((b = x('[data-gift]'))) act(+b.dataset.gift, 'fee', { gift: true }, b);
  else if ((b = x('[data-refee]'))) { draft[b.dataset.refee] = ''; draw(); drawRing(); }
  else if ((b = x('[data-goto]'))) { const id = +b.dataset.goto; tab = B.open.find((o) => o.id === id)?.status ?? tab; draw(); seek(id); }
  else if ((b = x('[data-eta]'))) act(+b.dataset.id, 'eta', { minutes: +b.dataset.eta }, b);
  else if ((b = x('[data-no]'))) refuse(b.dataset.no);
  else if ((b = x('[data-why]'))) { sheet.close(); act(+b.dataset.id, 'reject', { reason: b.dataset.why }); }
  else if ((b = x('[data-tab]'))) { tab = b.dataset.tab; draw(); scrollTo(0, 0); }
  else if ((b = x('[data-wa]')) && demo) { e.preventDefault(); openSheet(`<h2 id="sheet-t" tabindex="-1">الرسالة اللي توصل للزبون</h2><p>بالموقع الحقيقي ينفتح واتساب الزبون وهي مكتوبة جاهزة.</p><pre>${esc(((o) => F.reply(o, B.settings.transfer, linkOf(o)))(B.open.find((o) => o.id === +b.dataset.wa)))}</pre>`); }
  else if ((b = x('[data-giftby]'))) shop.settings({ giftBy: b.dataset.giftby }).then(() => pull(true)).then(openMe, (er) => toast(er.message, true));
  else if (x('#stamps') && demo) { e.preventDefault(); toast('صفحة الأختام هي صفحة كارت الوفاء الموجودة، وما تنفتح بنسخة التجربة.'); }
  else if ((b = x('[data-hush]'))) hush(b);
  else if (x('#mini')) { small = true; ring.close(); }
  else if (x('#me')) openMe();
  else if (x('#alarm')) openAlarm();
  else if ((b = x('#al-test'))) { b.disabled = true; shop.alarmTest().then((r) => { toast(r.on ? 'اقفلوا الشاشة هسه، يرن بعد 10 ثواني' : 'ماكو موبايل متصل. سوّوا الخطوة 1 و2 أول', !r.on); setTimeout(() => { b.disabled = false; }, r.on ? 12000 : 0); }, (er) => { b.disabled = false; toast(er.message, true); }); }
  else if (x('#al-reset')) shop.alarmReset().then(openAlarm, (er) => toast(er.message, true));
  else if (x('#try')) bell.unlock(2600);
  else if (x('#out')) leave(shop.access);
  else if (x('#mine')) { sheet.close(); account({ io: shop.access }); }
  else if (x('[data-close]')) sheet.close();
});
document.addEventListener('change', (e) => { if (e.target.id === 's-open') shop.settings({ open: e.target.checked }).then(() => { toast(e.target.checked ? 'المنيو يستقبل طلبات' : 'استقبال الطلبات متوقف'); pull(true).then(badge); }, (er) => { e.target.checked = !e.target.checked; toast(er.message, true); }); });
document.addEventListener('input', (e) => { const m = /^(?:fee|call)-(\d+)$/.exec(e.target.id); if (m) draft[m[1]] = e.target.value; });
document.addEventListener('submit', (e) => { if (e.target.id !== 'bank') return; e.preventDefault(); shop.settings({ transfer: Object.fromEntries(new FormData(e.target)) }).then((S) => { toast(S.transfer?.number ? 'انحفظ حساب التحويل' : 'انشال حساب التحويل'); pull(true); }, (er) => toast(er.message, true)); });
document.addEventListener('submit', (e) => { const f = e.target.closest('[data-fee-form]'); if (!f) return; e.preventDefault(); act(+f.dataset.feeForm, 'fee', { amount: dinar($('input', f).value) }); });

/* ───── الدخول، وتشغيل الصوت (المتصفح يحتاج ضغطة) ───── */
const gate = $('#gate');
function begin() {
  return new Promise((done) => {
    gate.hidden = false; gate.innerHTML = `<div><span class="cjk"></span><h1>جاهزين نستقبل؟</h1><p>خلّوا هذي الشاشة مفتوحة. كل طلب جديد يرن لحد ما أحد يوافق عليه.</p><button type="button" class="btn" id="go">شغّل الجرس وابدأ</button><p>تسمعون النغمة ثانيتين، حتى تتأكدون الصوت عالي.</p></div>`;
    $('#go').onclick = async (e) => { e.currentTarget.disabled = true; awake(); const ok = bell.unlock(1900), push = shop.notifyStaff(me.vapidPublicKey).catch(() => ({ ok: false })); await ok; done(); push.then((r) => { if (r.reason === 'denied') toast('إشعارات المتصفح مقفولة. المنبّه يوصّلكم الطلبات بدالها.', true); if (r.reason === 'ios') toast('حتى يرن الآيفون وهو مقفول: مشاركة، ثم إضافة إلى الشاشة الرئيسية، وافتحوها من هناك.'); }); };
  });
}
let lock; async function awake() { try { lock = await navigator.wakeLock?.request('screen'); } catch { /* البطارية ضعيفة */ } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && me) { if (!lock || lock.released) awake(); pull(); tidy(); } });
/** الإشعارات القديمة تنشال لأن الشاشة مفتوحة */
const tidy = () => navigator.serviceWorker?.getRegistration('/').then((r) => r?.getNotifications()).then((l) => l?.filter((n) => n.data?.kind === 'staff-order').forEach((n) => n.close())).catch(() => {});
function badge() { const b = $('#me'); b.innerHTML = `<i></i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 12a4.6 4.6 0 1 0 0-9.2 4.6 4.6 0 0 0 0 9.2Zm0 2.2c-4.6 0-8.4 2.6-8.4 5.8V21h16.8v-1c0-3.2-3.8-5.8-8.4-5.8Z"/></svg><span>${esc(me.name)}</span>`; b.classList.toggle('off', !B?.settings.open); b.setAttribute('aria-label', `${me.name}، ${B?.settings.open ? 'الاستقبال شغّال' : 'الاستقبال متوقف'}. افتح الإعدادات`); }

me = await enter({ title: 'شاشة الطلبات', io: shop.access, note: demo ? 'تجربة: اكتب أي 4 أرقام' : '' });
await begin(); gate.hidden = true; gate.innerHTML = '';
for (const s of ['#hd', '#tabs', '#board']) $(s).hidden = false; $('#demo').hidden = !demo;
await pull(true); if (B) badge(); if (!bell.ok) bell.blocked(); if (B && !B.open.some((o) => o.status === 'new')) { const f = LANES.find(([k]) => B.open.some((o) => o.status === k)); if (f) { tab = f[0]; draw(); } }
if (location.hash === '#stock') show('stock');
tidy(); setInterval(pull, 4000);
