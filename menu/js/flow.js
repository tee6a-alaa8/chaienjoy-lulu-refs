// رحلة الطلب، نفسها عند السيرفر وشاشة الكاشير وموبايل الزبون: جديد ← وافقنا (← ادفع، للطاولات والتوصيل اللي يدفع تحويل) ← يتحضّر ← جاهز ← استلم.
// وبأي وقت قبل الجاهز: صنف خلص؟ نقترح بديله ويختار الزبون (offer ← answer)، أو الكاشير يعدّل الطلب مباشرة (edit).
// دوال صافية بدون واجهة ولا قاعدة بيانات.
import { byId, isOff, face, sized, pic, SUGARS, EXTRAS, SHOP, TEMPS, tempOf, sizeOf, extraName, extrasOf, pickOf } from './data.js';
import * as O from './order.js';

export const OPEN = ['new', 'pay', 'making', 'ready'];
export const MAX_LINES = 30, MAX_FEE = 50000;
/** ليش الصنف مو متوفر. الزبون يشوفها بشاشته، والإنگليزي للي منيوه إنگليزي */
export const WHY = [
  { ar: 'خلص، وننتظر دفعة جديدة', en: 'It sold out and we are waiting for a new batch' },
  { ar: 'واحد من مكوناته ناقص', en: 'We are missing one of its ingredients' },
  { ar: 'جودته اليوم مو بالمستوى اللي يعجبنا', en: 'Today’s batch is not up to our standard' },
  { ar: 'جهاز تحضيره بالصيانة', en: 'The machine that makes it is being serviced' },
];
export const MAX_OPTS = 3;
export const REASONS = ['صنف خلص اليوم', 'خارج منطقة التوصيل', 'ضغط عالي هسه', 'ما كدرنا نتواصل وياك'];
export class FlowError extends Error { constructor(code, message, status = 409) { super(message); this.code = code; this.status = status; } }

const one = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
/** الخيارات بالعربي لسطر واحد: يقراها الكاشير بالضبط */
export function optsOf(l) {
  const d = byId[l.id], k = pickOf(d, l.pick);
  return [tempOf(d) === 'cold' ? TEMPS.cold.ar : '', sizeOf(d, l.size)?.ar ?? '', k ? (k.full ?? k).ar : '', d.food ? '' : SUGARS.find((s) => s.id === l.sugar).ar, ...EXTRAS.filter((e) => l.extras.includes(e.id)).map((e) => `+ ${extraName(e, d, 'ar')}`)].filter(Boolean);
}

/** سطر بالطلب مثل ما ينعرض. u = رقمه الثابت، يبقى نفسه حتى لو انحذف سطر قبله */
const show = (l, i) => ({ u: i + 1, id: l.id, img: pic(sized(face(byId[l.id], l.pick), l.size)), ar: byId[l.id].ar, dept: byId[l.id].food ?? 'drinks', qty: l.qty, unit: O.unitPrice(l), opts: optsOf(l), note: l.note });

/** طلب جديد من بيانات الزبون. السعر ينحسب هنا من المنيو، مو من موبايل الزبون */
export function create(input, { now = Date.now(), token } = {}) {
  const f = input?.form ?? {}, type = ['delivery', 'pickup', 'table'].includes(f.type) ? f.type : 'delivery', form = { ...f, type };
  const cart = (Array.isArray(input?.items) ? input.items.slice(0, MAX_LINES) : []).map(O.cleanLine).filter(Boolean);
  if (!cart.length) throw new FlowError('empty', 'السلة فارغة', 400);
  if (cart.length !== input.items.length) throw new FlowError('stale', 'المنيو تحدّث. حدّث الصفحة وراجع سلتك', 409);
  const bad = O.checkForm(form); if (bad.length) throw Object.assign(new FlowError('bad_form', 'أكو معلومة ناقصة بالطلب', 400), { fields: bad });
  const gone = cart.filter(O.isOut); if (gone.length) throw new FlowError('sold_out', `${gone.map((l) => byId[l.id].ar).join(' و')} صار غير متوفر هسه. بدّله من سلتك وارسل الطلب`);
  const late = Math.min(45 * 60000, Math.max(0, Math.round(Number(input.late)) || 0)); // انقطع نت الزبون ووصل الطلب متأخر: وقته من أول ما ضغط إرسال
  const ref = /^[A-Z]\d{4}$/.test(input.ref) ? input.ref : O.orderRef(new Date(now));
  return {
    token, ref, type, status: 'new', lang: input.lang === 'en' ? 'en' : 'ar',
    table: type === 'table' ? O.tableNo(form.table) : 0, name: one(form.name, 60), phone: O.iraqPhone(form.phone), address: type === 'delivery' ? one(form.address, 200) : '', note: one(form.note, 200),
    items: cart, lines: cart.map(show),
    cups: O.deptCount(cart, 'drinks'), sum: O.cartTotal(cart), pay: O.payOf(form),
    fee: type !== 'delivery' ? null : O.freeDelivery(cart) ? { mode: 'free', amount: 0 } : { mode: 'ask', amount: 0 },
    at: { new: now - late },
  };
}
export const total = (o) => o.sum + (o.fee?.amount ?? 0);
const over = (o) => ['rejected', 'cancelled'].includes(o.status);
/** الباقي على الزبون. بالناقص = المحل يرجّعله. إذا دفع والطلب تعدّل بعدها، يبقى الفرق بس */
export const owed = (o) => { if (feeDue(o) && !over(o)) return 0; const got = o.at.paid ? o.paid ?? total(o) : 0; return (over(o) ? 0 : total(o)) - got; };
/** الزبون دافع، وأجرة التوصيل بعدها ما انحددت: الفرق ينحسب بعد ما تتحدد */
export const feeDue = (o) => !!o.at.paid && o.fee?.mode === 'ask';
/** ننتظر الزبون يختار بديل */
export const asking = (o) => o.lines.some((l) => l.ask);
/** الصنف الناقص غلطنا إحنا، فالزبون يكدر يلغي ما دام ما دفع والباقي ما بدا يتحضّر */
export const mayCancel = (o) => o.status === 'new' || (asking(o) && !o.at.paid && (o.status === 'pay' || o.lines.length === 1));
export const EDITABLE = ['new', 'pay', 'making'];
export const isOpen = (o) => OPEN.includes(o.status);
/** توصيل يندفع تحويل على حساب المحل: ننتظر الأجرة، وبعدها وصول المبلغ، وبعدها التحضير */
export const byTransfer = (o) => o.pay === 'transfer';

const need = (o, list) => { if (!list.includes(o.status)) throw new FlowError('state', 'حالة الطلب تغيّرت، حدّثنا الشاشة إلك'); };
/** كل ضغطة زر عند الكاشير أو الزبون. ترجع طلب جديد وما تغيّر القديم */
export function act(o, action, data = {}, { who = '', now = Date.now() } = {}) {
  const n = structuredClone(o); const to = (s) => { n.status = s; n.at[s] = now; if (who) n.by = { ...n.by, [s]: who }; if (!isOpen(n)) n.lines.forEach((l) => { delete l.ask; }); };
  n.lines.forEach((l, i) => { l.u ??= i + 1; }); if (n.at.paid) n.paid ??= total(o); if (who) delete n.said; // طلبات من قبل هالتحديث
  if (['accept', 'paid', 'cash', 'ready', 'done'].includes(action) && asking(o)) throw new FlowError('asking', 'ننتظر الزبون يختار بديل الصنف الناقص. حلّوه أول');
  if (action === 'accept') { need(o, ['new']); n.at.accepted = now; if (who) n.by = { ...n.by, accepted: who }; to(o.type === 'table' || byTransfer(o) ? 'pay' : 'making'); }
  else if (action === 'paid') { need(o, ['pay']); if (o.fee?.mode === 'ask') throw new FlowError('fee_first', 'حددوا أجرة التوصيل أول، حتى الزبون يحوّل المبلغ الكامل'); n.at.paid = now; n.paid = total(o); to('making'); }
  else if (action === 'settle') { if (feeDue(o) && !over(o)) throw new FlowError('fee_first', 'حددوا أجرة التوصيل أول، وبعدها ينحسب الفرق'); if (!o.at.paid || !owed(n)) throw new FlowError('settle', 'ماكو فرق بالحساب'); n.paid = over(n) ? 0 : total(n); }
  else if (action === 'cash') { need(o, ['new', 'pay']); if (!byTransfer(o)) throw new FlowError('pay', 'هذا الطلب مو تحويل', 400); n.pay = 'cash'; if (o.status === 'pay') to('making'); }
  else if (action === 'ready') { need(o, ['making']); if (o.fee?.mode === 'ask') throw new FlowError('fee_first', 'حددوا أجرة التوصيل أو اهدوه أول'); n.how = o.type === 'delivery' ? 'road' : o.type === 'table' && data.how === 'bring' ? 'bring' : 'call'; to('ready'); }
  else if (action === 'done') { need(o, ['ready']); to('done'); }
  else if (action === 'reject') { need(o, OPEN); n.reason = one(data.reason, 80); to('rejected'); }
  else if (action === 'cancel') { if (!mayCancel(o)) need(o, []); to('cancelled'); }
  else if (action === 'offer') offer(n, data, who, now);
  else if (action === 'unoffer') { delete lineAt(n, data.u).ask; n.v = (n.v ?? 0) + 1; }
  else if (action === 'answer') answer(n, data, who, now, to);
  else if (action === 'edit') edit(n, data, who, now);
  else if (action === 'eta') { need(o, ['new', 'pay', 'making']); const m = Math.round(+data.minutes); if (!(m >= 1 && m <= 120)) throw new FlowError('eta', 'الوقت غلط', 400); n.eta = m; }
  else if (action === 'fee') {
    need(o, OPEN); if (o.type !== 'delivery') throw new FlowError('fee', 'هذا الطلب مو توصيل', 400); if (byTransfer(o) && o.at.paid && !o.fee.late) throw new FlowError('fee', 'المبلغ واصل تحويل، والأجرة ما تتغيّر بعده');
    const late = o.fee.late && { late: true };
    if (data.gift) n.fee = { mode: 'gift', amount: 0, by: who, ...late };
    else { const a = Math.round(+data.amount); if (!(a >= 0 && a <= MAX_FEE) || data.amount === '' || data.amount == null) throw new FlowError('fee', 'اكتبوا أجرة التوصيل رقم', 400); n.fee = { mode: a ? 'fee' : 'free', amount: a, by: who, ...late }; }
  } else throw new FlowError('action', 'عملية مو معروفة', 400);
  return n;
}

const lineAt = (n, u) => n.lines.find((l) => l.u === +u) ?? (() => { throw new FlowError('state', 'هذا الصنف مو بالطلب بعد، حدّثنا الشاشة إلك'); })();
const off = (l) => { throw new FlowError('sold_out', `${byId[l.id].ar} غير متوفر هسه. اختاروا غيره`); };
/** بعد كل تغيير بالأصناف: المجموع والأكواب، والتوصيل المجاني بس إذا الطلب بيه 5 مشاريب فعلاً، مهما كان سبب النقص. اللي ثبّته الكادر بإيده (هدية أو أجرة) يبقى.
    lost = كان مجاني ونزل عن 5. late = تغيّرت بعد الدفع، فالكاشير يحددها والفرق ينحسب */
function tally(n) {
  n.v = (n.v ?? 0) + 1; n.sum = n.lines.reduce((s, l) => s + l.unit * l.qty, 0); n.cups = O.deptCount(n.items, 'drinks');
  if (!n.fee) return; const free = O.countFree(n.items) >= SHOP.freeFrom, late = n.at.paid && { late: true };
  if (free && !['gift', 'free'].includes(n.fee.mode)) n.fee = { mode: 'free', amount: 0, ...late };
  else if (!free && n.fee.mode === 'free' && !n.fee.by) n.fee = { mode: 'ask', amount: 0, lost: true, ...late };
}
/** إذا الزبون اختار هذا البديل (p)، أو كمّل بدونه (بدون p)، كم مشروب يبقى إذا يخسر التوصيل المجاني؟ null = ما يتغيّر شي */
export function losesFree(o, l, p) {
  if (o.fee?.mode !== 'free' || o.fee.by) return null; const left = O.countFree(o.lines.filter((x) => x !== l).concat(p ? [{ ...p, qty: l.qty }] : [])); return left < SHOP.freeFrom ? left : null;
}
/** البديل بنفس العدد والسكر والملاحظة، وبالإضافات اللي تنفع وياه */
const asSwap = (x, old) => { const d = byId[x?.id], same = d && !d.food === !byId[old.id]?.food; return O.cleanLine({ ...x, sugar: x?.sugar ?? old.sugar, extras: x?.extras ?? (d && !d.food ? old.extras.filter((e) => extrasOf(d).some((q) => q.id === e)) : []), note: same ? old.note : '', qty: old.qty }); };
/** نقترح على الزبون بدائل لصنف ناقص: u رقم السطر، why السبب، to من 1 إلى 3 أصناف */
function offer(n, data, who, now) {
  need(n, EDITABLE); const l = lineAt(n, data.u), old = n.items[n.lines.indexOf(l)], why = one(data.why, 80);
  if (!why) throw new FlowError('why', 'اختاروا السبب حتى الزبون يعرف', 400);
  const seen = new Set([O.lineKey(old)]), opts = (Array.isArray(data.to) ? data.to : []).slice(0, MAX_OPTS).map((x) => asSwap(x, old)).filter((x) => x && !seen.has(O.lineKey(x)) && seen.add(O.lineKey(x)));
  const bad = opts.find(O.isOut); if (bad) off(bad); if (!opts.length) throw new FlowError('opts', 'اختاروا بديل واحد على الأقل', 400);
  l.ask = { at: now, why, opts: opts.map((x) => ({ ...show(x, l.u - 1), item: x })), ...(who && { by: who }) }; n.v = (n.v ?? 0) + 1;
}
/** جواب الزبون: رقم البديل، أو drop يعني كمّل بدونه. الكاشير يكدر يجاوب بداله إذا حچوا بالتلفون */
function answer(n, data, who, now, to) {
  need(n, EDITABLE); const l = lineAt(n, data.u), i = n.lines.indexOf(l), k = l.ask; if (!k || (data.at && +data.at !== k.at)) throw new FlowError('state', 'الاقتراح تغيّر، شوف الجديد');
  const name = label(l), was = n.lines.map((x) => ({ ...x })); let said;
  if (data.pick === 'drop') {
    said = `ما وافق على البديل، انحذف «${name}»، وباقي الطلب مثل ما هو`; if (n.lines.length === 1) { n.reason = ''; to('cancelled'); return; }
    n.lines.splice(i, 1); n.items.splice(i, 1);
  } else {
    const p = k.opts[data.pick]; if (!p || !Number.isInteger(data.pick)) throw new FlowError('pick', 'اختار واحد من البدائل', 400); if (O.isOut(p.item)) off(p.item);
    const { item, ...line } = p; n.items[i] = { ...item, qty: l.qty }; n.lines[i] = { ...line, u: l.u, qty: l.qty }; said = `وافق على ${label(p)} بدل ${name}`;
  }
  n.edit = { at: now, diff: [...(n.edit?.ans ? n.edit.diff : []), ...changes(was, n.lines)], ans: true, ...(who && { by: who }) }; tally(n); if (!who) n.said = { at: now, ar: said }; // الزبون يشوف شنو تغيّر، سواء هو جاوب أو الكاشير سجّل جوابه
}
/** الكاشير يحفظ الطلب بعد التعديل: القائمة كاملة. السطر اللي ما تغيّر يبقى بسعره الأصلي */
function edit(n, data, who, now) {
  need(n, EDITABLE); if ((data.v ?? 0) !== (n.v ?? 0)) throw new FlowError('stale', 'الطلب تغيّر قبل ما تحفظون. شوفوه وعدّلوه من جديد');
  const L = Array.isArray(data.lines) ? data.lines : []; if (!L.length) throw new FlowError('empty', 'الطلب لازم يبقى بيه صنف واحد. حتى تلغوه: «ما نكدر ناخذه»', 400); if (L.length > MAX_LINES) throw new FlowError('many', 'الأصناف هواي', 400);
  const was = n.lines, had = n.items; let next = Math.max(0, ...was.map((l) => l.u)); const lines = [], items = [], used = new Set();
  for (const x of L) {
    const c = O.cleanLine(x), i = was.findIndex((l) => l.u === +x.u && !used.has(l.u)); if (!c) throw new FlowError('stale', 'أكو صنف مو موجود بالمنيو', 400);
    const old = i < 0 ? null : had[i]; if (old) used.add(was[i].u); const kept = old && old.id === c.id && old.pick === c.pick; if (!kept && O.isOut(c)) off(c);
    items.push(c); lines.push(old && O.lineKey(old) === O.lineKey(c) ? { ...was[i], qty: c.qty } : { ...show(c, 0), u: old ? was[i].u : ++next });
  }
  const diff = changes(was, lines); if (!diff.length) throw new FlowError('same', 'ما تغيّر شي بالطلب', 400);
  n.items = items; n.lines = lines; n.edit = { at: now, diff, ...(who && { by: who }) }; tally(n);
}
const label = (l) => [l.ar, ...l.opts.filter((x) => !SUGARS.some((s) => s.ar === x)).slice(0, 2)].join('، ');
/** شنو تغيّر، حتى الزبون يشوفه بسطر واضح: [نوعه، الصنف، العدد القديم، الجديد] */
export function changes(a, b) {
  const D = []; for (const x of a) { const y = b.find((l) => l.u === x.u); if (!y) D.push({ k: 'out', id: x.id, ar: label(x), qty: x.qty }); else if (y.id !== x.id) D.push({ k: 'swap', id: y.id, ar: label(y), from: label(x), was: x.id, qty: y.qty }); else if (y.opts.join() !== x.opts.join() || y.note !== x.note) D.push({ k: 'opts', id: y.id, ar: [y.ar, ...y.opts].join('، '), qty: y.qty }); else if (y.qty !== x.qty) D.push({ k: 'qty', id: y.id, ar: label(y), from: x.qty, qty: y.qty }); }
  for (const y of b) if (!a.some((l) => l.u === y.u)) D.push({ k: 'in', id: y.id, ar: label(y), qty: y.qty }); return D;
}

/** اللي يشوفه الزبون: بدون أسماء الموظفين. وحساب التحويل يطلعله بس من يصير وقت الدفع */
export function forCustomer(o, acct) { const { by, id, key, card, said, ...n } = structuredClone(o); if (n.fee) delete n.fee.by; delete n.edit?.by; n.lines.forEach((l) => delete l.ask?.by); if (byTransfer(n) && n.status === 'pay' && n.fee.mode !== 'ask' && acct?.number) n.transfer = acct; else delete n.transfer; return n; }

const m = (x) => `${O.money(x)} د.ع`;
/** حساب المحل للتحويل، مثل ما كتبه صاحب المحل بشاشة الطلبات */
export const acctLines = (a) => (a?.number ? [`${a.label ? `${a.label}: ` : 'رقم الحساب: '}*${a.number}*`, ...(a.name ? [`باسم: ${a.name}`] : [])] : []);
/** فرق سعر البديل عن الصنف الأصلي، بكل العدد */
export const gap = (l, p) => (p.unit - l.unit) * l.qty;
const gapAr = (n) => (n ? (n > 0 ? `زيادة ${money(n)}` : `أقل ${money(-n)}`) : 'نفس السعر');
const { money } = O;
/** الفرق إذا الزبون دافع من قبل والطلب تعدّل */
const dueAr = (n) => (n > 0 ? `باقي عليك *${m(n)}* كاش عند الاستلام.` : `إلك عدنا *${m(-n)}*، نرجّعها ويا الطلب.`);
/** رد المحل على الزبون بالواتساب، مكتوب جاهز حسب حالة الطلب. acct = حساب المحل للتحويل، link = رابط متابعة الطلب */
export function reply(o, acct, link) {
  const hi = `هلا ${o.name}، وياك CHA i ENJOY 茶乙己`, ref = `طلب *${o.ref}*`;
  if (o.status === 'rejected') return `${hi}\nنعتذر منك، ${ref} ما كدرنا نكمله${o.reason ? `: ${o.reason}` : ''}.\nالمرة الجاية نعوضها إن شاء الله.`;
  if (asking(o)) {
    let i = 0; const L = [hi, `بخصوص ${ref}:`]; for (const l of o.lines.filter((x) => x.ask)) L.push('', `*${label(l)}* غير متوفر هسه: ${l.ask.why}.`, 'نقترح عليك بداله:', ...l.ask.opts.map((p) => `${++i}. *${label(p)}*، ${m(p.unit * l.qty)} (${gapAr(gap(l, p))})`));
    if (o.lines.some((l) => l.ask && losesFree(o, l) !== null)) L.push('', `التوصيل المجاني من ${SHOP.freeFrom} مشاريب. إذا نقص العدد، تنضاف أجرة التوصيل حسب منطقتك.`);
    return [...L, '', ...(link ? ['اختار بضغطة وحدة من هنا:', link, ''] : []), `${link ? 'أو رد' : 'رد'} علينا برقم البديل اللي يعجبك. ${o.lines.length > 1 ? 'وإذا ما يعجبك أي بديل، اكتب *بدونه*، نحذفه ونكمل باقي طلبك.' : 'وإذا ما يعجبك أي بديل، اكتب *الغيه*.'}`].join('\n');
  }
  const due = o.at.paid ? owed(o) : 0;
  if (o.status === 'ready') return `${hi}\n${o.how === 'road' ? `${ref} طلع من عدنا وجاي عليك.` : `${ref} جاهز، ينتظرك على الكاونتر.`}\n${due ? dueAr(due) : byTransfer(o) ? 'المبلغ واصلنا بالتحويل، ما عليك شي عند الاستلام.' : `المبلغ: *${m(total(o))}* كاش`}\nبالعافية مقدماً.`;
  const L = [hi, o.edit ? `هذا ${ref} بعد التعديل:` : `وصلنا ${ref}، وشكراً لهذا الاختيار الحلو.`, ''];
  L.push(...o.lines.map((l) => `${l.qty} × ${l.ar}`), '', `مجموع الطلب: ${m(o.sum)}`);
  if (o.fee) {
    if (o.fee.mode === 'gift') L.push('التوصيل: *هدية منا إلك*');
    else if (o.fee.mode === 'free') L.push('التوصيل: مجاني');
    else if (o.fee.mode === 'fee') L.push(`التوصيل: ${m(o.fee.amount)}`);
    else if (o.fee.lost) L.push(`التوصيل المجاني من ${SHOP.freeFrom} مشاريب، وطلبك صار بيه ${O.countFree(o.lines)}، فتنضاف أجرة التوصيل حسب منطقتك.`);
    if (o.fee.mode !== 'ask') L.push(`*الكلي: ${m(total(o))}* ${byTransfer(o) ? (o.at.paid ? 'واصلنا بالتحويل' : 'تحويل على حساب المحل') : 'كاش عند الاستلام'}`);
    L.push('', `العنوان: ${o.address}`, o.fee.mode === 'ask' ? 'حتى نحدد أجرة التوصيل بالضبط، دزلنا موقعك من الواتساب أو أقرب نقطة دالة.' : byTransfer(o) && !o.at.paid ? [...acctLines(acct), 'حوّل المبلغ ودزلنا صورة الوصل هنا، ونبدي نحضّر طلبك على طول.'].join('\n') : 'إذا العنوان كامل ومضبوط، رد علينا بكلمة *تم* ويطلعلك الطلب.');
  } else L.push('الدفع كاش عند الاستلام. نرسلك من يجهز.');
  if (due) L.push('', dueAr(due));
  return L.join('\n');
}
/** رابط واتساب لموبايل الزبون */
export const replyLink = (o, acct, link) => (o.phone ? `https://wa.me/964${o.phone.slice(1)}?text=${encodeURIComponent(reply(o, acct, link))}` : '');
export const shopTables = O.TABLES;
export const tableAr = O.tableAr;
export const phoneOk = (p) => !!O.iraqPhone(p);
