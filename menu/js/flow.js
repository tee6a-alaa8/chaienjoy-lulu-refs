// رحلة الطلب، نفسها عند السيرفر وشاشة الكاشير وموبايل الزبون: جديد ← وافقنا (← ادفع، للطاولات والتوصيل اللي يدفع تحويل) ← يتحضّر ← جاهز ← استلم.
// دوال صافية بدون واجهة ولا قاعدة بيانات.
import { byId, SUGARS, SIZES, EXTRAS, SHOP, TEMPS, tempOf, extraName, pickOf } from './data.js';
import * as O from './order.js';

export const OPEN = ['new', 'pay', 'making', 'ready'];
export const MAX_LINES = 30, MAX_FEE = 50000;
export const REASONS = ['صنف خلص اليوم', 'خارج منطقة التوصيل', 'ضغط عالي هسه', 'ما كدرنا نتواصل وياك'];
export class FlowError extends Error { constructor(code, message, status = 409) { super(message); this.code = code; this.status = status; } }

const one = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
/** الخيارات بالعربي لسطر واحد: يقراها الكاشير بالضبط */
export function optsOf(l) {
  const d = byId[l.id], k = pickOf(d, l.pick);
  return [tempOf(d) === 'cold' ? TEMPS.cold.ar : '', d.xl ? SIZES.find((s) => s.id === l.size).ar : '', k ? (k.full ?? k).ar : '', d.food ? '' : SUGARS.find((s) => s.id === l.sugar).ar, ...EXTRAS.filter((e) => l.extras.includes(e.id)).map((e) => `+ ${extraName(e, d, 'ar')}`)].filter(Boolean);
}

/** طلب جديد من بيانات الزبون. السعر ينحسب هنا من المنيو، مو من موبايل الزبون */
export function create(input, { now = Date.now(), token } = {}) {
  const f = input?.form ?? {}, type = ['delivery', 'pickup', 'table'].includes(f.type) ? f.type : 'delivery', form = { ...f, type };
  const cart = (Array.isArray(input?.items) ? input.items.slice(0, MAX_LINES) : []).map(O.cleanLine).filter(Boolean);
  if (!cart.length) throw new FlowError('empty', 'السلة فارغة', 400);
  if (cart.length !== input.items.length) throw new FlowError('stale', 'المنيو تحدّث. حدّث الصفحة وراجع سلتك', 409);
  const bad = O.checkForm(form); if (bad.length) throw Object.assign(new FlowError('bad_form', 'أكو معلومة ناقصة بالطلب', 400), { fields: bad });
  const ref = /^[A-Z]\d{4}$/.test(input.ref) ? input.ref : O.orderRef(new Date(now));
  return {
    token, ref, type, status: 'new', lang: input.lang === 'en' ? 'en' : 'ar',
    table: type === 'table' ? O.tableNo(form.table) : 0, name: one(form.name, 60), phone: O.iraqPhone(form.phone), address: type === 'delivery' ? one(form.address, 200) : '', note: one(form.note, 200),
    items: cart, lines: cart.map((l) => ({ id: l.id, ar: byId[l.id].ar, dept: byId[l.id].food ?? 'drinks', qty: l.qty, unit: O.unitPrice(l), opts: optsOf(l), note: l.note })),
    cups: O.deptCount(cart, 'drinks'), sum: O.cartTotal(cart), pay: O.payOf(form),
    fee: type !== 'delivery' ? null : O.freeDelivery(cart) ? { mode: 'free', amount: 0 } : { mode: 'ask', amount: 0 },
    at: { new: now },
  };
}
export const total = (o) => o.sum + (o.fee?.amount ?? 0);
export const isOpen = (o) => OPEN.includes(o.status);
/** توصيل يندفع تحويل على حساب المحل: ننتظر الأجرة، وبعدها وصول المبلغ، وبعدها التحضير */
export const byTransfer = (o) => o.pay === 'transfer';

const need = (o, list) => { if (!list.includes(o.status)) throw new FlowError('state', 'حالة الطلب تغيّرت، حدّثنا الشاشة إلك'); };
/** كل ضغطة زر عند الكاشير أو الزبون. ترجع طلب جديد وما تغيّر القديم */
export function act(o, action, data = {}, { who = '', now = Date.now() } = {}) {
  const n = structuredClone(o); const to = (s) => { n.status = s; n.at[s] = now; if (who) n.by = { ...n.by, [s]: who }; };
  if (action === 'accept') { need(o, ['new']); n.at.accepted = now; if (who) n.by = { ...n.by, accepted: who }; to(o.type === 'table' || byTransfer(o) ? 'pay' : 'making'); }
  else if (action === 'paid') { need(o, ['pay']); if (o.fee?.mode === 'ask') throw new FlowError('fee_first', 'حددوا أجرة التوصيل أول، حتى الزبون يحوّل المبلغ الكامل'); n.at.paid = now; to('making'); }
  else if (action === 'cash') { need(o, ['new', 'pay']); if (!byTransfer(o)) throw new FlowError('pay', 'هذا الطلب مو تحويل', 400); n.pay = 'cash'; if (o.status === 'pay') to('making'); }
  else if (action === 'ready') { need(o, ['making']); if (o.fee?.mode === 'ask') throw new FlowError('fee_first', 'حددوا أجرة التوصيل أو اهدوه أول'); n.how = o.type === 'delivery' ? 'road' : o.type === 'table' && data.how === 'bring' ? 'bring' : 'call'; to('ready'); }
  else if (action === 'done') { need(o, ['ready']); to('done'); }
  else if (action === 'reject') { need(o, OPEN); n.reason = one(data.reason, 80); to('rejected'); }
  else if (action === 'cancel') { need(o, ['new']); to('cancelled'); }
  else if (action === 'eta') { need(o, ['new', 'pay', 'making']); const m = Math.round(+data.minutes); if (!(m >= 1 && m <= 120)) throw new FlowError('eta', 'الوقت غلط', 400); n.eta = m; }
  else if (action === 'fee') {
    need(o, OPEN); if (o.type !== 'delivery') throw new FlowError('fee', 'هذا الطلب مو توصيل', 400); if (byTransfer(o) && o.at.paid) throw new FlowError('fee', 'المبلغ واصل تحويل، والأجرة ما تتغيّر بعده');
    if (data.gift) n.fee = { mode: 'gift', amount: 0, by: who };
    else { const a = Math.round(+data.amount); if (!(a >= 0 && a <= MAX_FEE) || data.amount === '' || data.amount == null) throw new FlowError('fee', 'اكتبوا أجرة التوصيل رقم', 400); n.fee = { mode: a ? 'fee' : 'free', amount: a, by: who }; }
  } else throw new FlowError('action', 'عملية مو معروفة', 400);
  return n;
}

/** اللي يشوفه الزبون: بدون أسماء الموظفين. وحساب التحويل يطلعله بس من يصير وقت الدفع */
export function forCustomer(o, acct) { const { by, id, key, card, ...n } = structuredClone(o); if (n.fee) delete n.fee.by; if (byTransfer(n) && n.status === 'pay' && n.fee.mode !== 'ask' && acct?.number) n.transfer = acct; else delete n.transfer; return n; }

const m = (x) => `${O.money(x)} د.ع`;
/** حساب المحل للتحويل، مثل ما كتبه صاحب المحل بشاشة الطلبات */
export const acctLines = (a) => (a?.number ? [`${a.label ? `${a.label}: ` : 'رقم الحساب: '}*${a.number}*`, ...(a.name ? [`باسم: ${a.name}`] : [])] : []);
/** رد المحل على الزبون بالواتساب، مكتوب جاهز حسب حالة الطلب. acct = حساب المحل للتحويل */
export function reply(o, acct) {
  const hi = `هلا ${o.name}، وياك CHA i ENJOY 茶乙己`, ref = `طلب *${o.ref}*`;
  if (o.status === 'rejected') return `${hi}\nنعتذر منك، ${ref} ما كدرنا نكمله${o.reason ? `: ${o.reason}` : ''}.\nالمرة الجاية نعوضها إن شاء الله.`;
  if (o.status === 'ready') return `${hi}\n${o.how === 'road' ? `${ref} طلع من عدنا وجاي عليك.` : `${ref} جاهز، ينتظرك على الكاونتر.`}\n${byTransfer(o) ? 'المبلغ واصلنا بالتحويل، ما عليك شي عند الاستلام.' : `المبلغ: *${m(total(o))}* كاش`}\nبالعافية مقدماً.`;
  const L = [hi, `وصلنا ${ref}، وشكراً لهذا الاختيار الحلو.`, ''];
  L.push(...o.lines.map((l) => `${l.qty} × ${l.ar}`), '', `مجموع الطلب: ${m(o.sum)}`);
  if (o.fee) {
    if (o.fee.mode === 'gift') L.push('التوصيل: *هدية منا إلك*');
    else if (o.fee.mode === 'free') L.push('التوصيل: مجاني');
    else if (o.fee.mode === 'fee') L.push(`التوصيل: ${m(o.fee.amount)}`);
    if (o.fee.mode !== 'ask') L.push(`*الكلي: ${m(total(o))}* ${byTransfer(o) ? (o.at.paid ? 'واصلنا بالتحويل' : 'تحويل على حساب المحل') : 'كاش عند الاستلام'}`);
    L.push('', `العنوان: ${o.address}`, o.fee.mode === 'ask' ? 'حتى نحدد أجرة التوصيل بالضبط، دزلنا موقعك من الواتساب أو أقرب نقطة دالة.' : byTransfer(o) && !o.at.paid ? [...acctLines(acct), 'حوّل المبلغ ودزلنا صورة الوصل هنا، ونبدي نحضّر طلبك على طول.'].join('\n') : 'إذا العنوان كامل ومضبوط، رد علينا بكلمة *تم* ويطلعلك الطلب.');
  } else L.push('الدفع كاش عند الاستلام. نرسلك من يجهز.');
  return L.join('\n');
}
/** رابط واتساب لموبايل الزبون */
export const replyLink = (o, acct) => (o.phone ? `https://wa.me/964${o.phone.slice(1)}?text=${encodeURIComponent(reply(o, acct))}` : '');
export const shopTables = SHOP.tables;
export const phoneOk = (p) => !!O.iraqPhone(p);
