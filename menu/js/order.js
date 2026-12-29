// منطق الطلب: حساب السعر لكل كوب، وترتيب السلة، ونص رسالة الواتساب. بدون واجهة حتى ينفحص لوحده.
import { byId, isOff, WAS, DEPTS, EXTRAS, SUGARS, SHOP, TEMPS, tempOf, sizeOf, extraName, extraPrice, extrasOf, pickOf } from './data.js';
import { hello, bye } from './voice.js';

export const money = (n) => new Intl.NumberFormat('en-US').format(n);
export const MAX_QTY = 50;

/** سطر سلة نظيف: يشيل أي خيار ما موجود بالمنيو (مثلاً سلة قديمة محفوظة بالموبايل) */
export function cleanLine(l) {
  if (WAS[l?.id]) l = { ...l, ...WAS[l.id] };
  const d = byId[l?.id];
  if (!d) return null;
  const note = String(l.note ?? '').trim().slice(0, 120), qty = Math.min(MAX_QTY, Math.max(1, Math.round(Number(l.qty)) || 1));
  if (d.food) return { id: d.id, ...(d.opts && { pick: pickOf(d, l.pick).id }), extras: [], note, qty }; // الأكل بدون سكر وإضافات
  const extras = extrasOf(d).filter((e) => Array.isArray(l.extras) && l.extras.includes(e.id)).map((e) => e.id);
  return {
    id: d.id,
    size: d.xl && l.size === 'xl' ? 'xl' : 'big',
    sugar: SUGARS.some((s) => s.id === l.sugar) ? l.sugar : 'normal',
    extras,
    note,
    qty,
  };
}
export const lineKey = (l) => [l.id, l.size, l.sugar, l.pick, l.extras.join('+'), l.note].join('|');

export function unitPrice(l) {
  const d = byId[l.id];
  return (pickOf(d, l.pick)?.price ?? (l.size === 'xl' && d.xl ? d.xl : d.price)) + EXTRAS.filter((e) => l.extras.includes(e.id)).reduce((s, e) => s + extraPrice(e, d), 0);
}
/** صنف بالسلة صار غير متوفر بعد ما انضاف: يبقى مبيّن حتى يتبدّل، وما ينحسب بالمجموع */
export const isOut = (l) => isOff(l.id, l.pick);
const live = (c) => c.filter((l) => !isOut(l));
export const lineTotal = (l) => unitPrice(l) * l.qty;
export const cartCount = (c) => c.reduce((s, l) => s + l.qty, 0);
/** عدد القطع من قسم واحد: drinks أو sweets أو dumplings */
export const deptCount = (c, dept) => c.reduce((s, l) => s + ((byId[l.id].food ?? 'drinks') === dept ? l.qty : 0), 0);
export const cartTotal = (c) => live(c).reduce((s, l) => s + lineTotal(l), 0);

/** يضيف للسلة، ونفس الكوب بنفس الخيارات يزيد عدده بدل ما يتكرر */
export function addLine(cart, line) {
  const l = cleanLine(line);
  if (!l) return cart;
  const i = cart.findIndex((x) => lineKey(x) === lineKey(l));
  if (i < 0) return [...cart, l];
  return cart.map((x, j) => (j === i ? { ...x, qty: Math.min(MAX_QTY, x.qty + l.qty) } : x));
}
/** الصنف المعدّل يبقى بمكانه بالقائمة. وإذا صار نفس صنف ثاني بالضبط، ينجمعون */
export function replaceLine(cart, index, line) {
  const rest = cart.filter((_, j) => j !== index), l = cleanLine(line);
  return !l || rest.some((x) => lineKey(x) === lineKey(l)) ? addLine(rest, line) : [...rest.slice(0, index), l, ...rest.slice(index)];
}
export function setQty(cart, index, qty) {
  return qty < 1 ? cart.filter((_, j) => j !== index) : cart.map((x, j) => (j === index ? { ...x, qty: Math.min(MAX_QTY, qty) } : x));
}

/** المشاريب اللي تنحسب للتوصيل المجاني: بدون إسبريسو، والحلويات والدامبلنغ ما تنحسب */
export const countFree = (lines) => lines.reduce((s, l) => s + (byId[l.id].food || byId[l.id].noFree ? 0 : l.qty), 0);
export const freeCups = (cart) => countFree(live(cart));
export const freeDelivery = (cart) => freeCups(cart) >= SHOP.freeFrom;
export const toFree = (cart) => Math.max(0, SHOP.freeFrom - freeCups(cart));

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
export const latinDigits = (s) => String(s ?? '').replace(/[٠-٩۰-۹]/g, (c) => { const i = AR_DIGITS.indexOf(c); return i < 0 ? FA_DIGITS.indexOf(c) : i; });

/** رقم موبايل عراقي بأي شكل ينكتب: 077..، 77..، +964..، 00964.. وترجع 07XXXXXXXXX، أو '' إذا غلط */
export function iraqPhone(s) {
  let n = latinDigits(s).replace(/\D/g, '');
  if (n.startsWith('00964')) n = n.slice(5); else if (n.startsWith('964')) n = n.slice(3);
  n = n.replace(/^0/, '');
  return /^7[3-9]\d{8}$/.test(n) ? '0' + n : '';
}

/** رقم طاولة موجودة (داخل لو خارج)، أو 0 */
export const TABLES = [...SHOP.tables, ...SHOP.outside];
export const tableNo = (v) => { const n = /^\d{1,2}$/.test(latinDigits(v).trim()) ? +latinDigits(v) : 0; return TABLES.includes(n) ? n : 0; };
export const isOutside = (n) => SHOP.outside.includes(Number(n));
/** اسم الطاولة للكاشير والإشعار: الكلمة قبل الرقم حتى ما يتخربط داخل ويا خارج */
export const tableAr = (n) => `${isOutside(n) ? 'خارج' : 'داخل'}، طاولة ${n}`;

/** يرجع أسماء الحقول الناقصة أو الغلط */
/** طريقة الدفع: التحويل للتوصيل بس. الطاولات تدفع عند الكاشير، والاستلام كاش */
export const payOf = (f) => (f.type === 'table' ? 'counter' : f.type === 'delivery' && f.pay === 'transfer' ? 'transfer' : 'cash');
export function checkForm(f) {
  const bad = [];
  if (String(f.name ?? '').trim().length < 2) bad.push('name');
  if (f.type !== 'table' && !iraqPhone(f.phone)) bad.push('phone');
  if (f.type === 'delivery' && String(f.address ?? '').trim().length < 5) bad.push('address');
  if (f.type === 'table' && !tableNo(f.table)) bad.push('table');
  return bad;
}

const UNIT_AR = { slice: 'شريحة', piece: 'قطعة' };
const ICON = { drinks: '🧋', sweets: '🍰', dumplings: '🥟' };
const LANG_AR = { en: 'English', ku: 'کوردی' };

/** رقم مرجعي قصير حتى المحل والزبون يحچون عن نفس الطلب */
export function orderRef(now = new Date(), rnd = Math.random()) {
  const p = (n) => String(n).padStart(2, '0');
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  return `${abc[Math.floor(rnd * abc.length) % abc.length]}${p(now.getHours())}${p(now.getMinutes())}`;
}

const cups = (n) => (n === 1 ? 'كوب واحد' : n === 2 ? 'كوبين' : n < 11 ? `${n} أكواب` : `${n} كوب`);
const COUNT = { drinks: cups, sweets: (n) => (n === 1 ? 'صنف حلويات واحد' : `${n} حلويات`), dumplings: (n) => (n === 1 ? 'علبة دامبلنغ' : n === 2 ? 'علبتين دامبلنغ' : `${n} علب دامبلنغ`) };

/** بطاقة الطلب اللي توصل للواتساب. دائماً بالعربي حتى الكادر يقراها، والعنوان والخاتمة يتبدلون (voice.js) */
export function waText(cart, form, { lang = 'ar', ref = orderRef(), now = new Date(), trial = false, lost = false } = {}) {
  const one = (s) => String(s ?? '').replace(/\s+/g, ' ').trim(), iqd = (n) => `${money(n)} د.ع`;
  const [title, line] = hello(ref, now), del = form.type === 'delivery', tab = form.type === 'table', rule = '────────────';
  const out = [...(trial ? ['🧪 *تجربة، مو طلب حقيقي*', ''] : lost ? ['📌 *للكاشير:* هذا الطلب ممكن ما طلع بصفحة الطلبات. تأكدوا من رقمه هناك.', ''] : []), '*CHA i ENJOY 茶乙己*', `✨ *${title}*`, line, '', `🧾 *طلب جديد رقم ${ref}*`, rule];
  cart.forEach((l, i) => {
    const d = byId[l.id], pick = pickOf(d, l.pick), more = [tempOf(d) === 'cold' ? TEMPS.cold.ar : '', sizeOf(d, l.size) ? sizeOf(d, l.size).ar : d.unit ? UNIT_AR[d.unit] : pick?.price ? pick.ar : ''].filter(Boolean), size = more.length ? ` (${more.join('، ')})` : ''; // الساخن مكتوب باسمه
    if (i) out.push(''); out.push(`${ICON[d.food ?? 'drinks']} *${l.qty} × ${d.ar}*${size}`);
    if (pick && !pick.price) out.push(`▫️ ${(pick.full ?? pick).ar}`);
    if (!d.food) out.push(`▫️ ${SUGARS.find((s) => s.id === l.sugar).ar}`, ...EXTRAS.filter((e) => l.extras.includes(e.id)).map((e) => `▫️ إضافة ${extraName(e, d, 'ar')}`));
    if (l.note) out.push(`▫️ ملاحظة: ${one(l.note)}`);
    out.push(l.qty > 1 ? `السعر: ${l.qty} × ${money(unitPrice(l))} = *${iqd(lineTotal(l))}*` : `السعر: *${iqd(lineTotal(l))}*`);
  });
  out.push(rule, '💰 *الحساب*', `العدد: ${DEPTS.map((d) => [d.id, deptCount(cart, d.id)]).filter(([, n]) => n).map(([k, n]) => COUNT[k](n)).join(' + ')}`, `مجموع الطلب: *${iqd(cartTotal(cart))}*`);
  if (del) out.push(...(freeDelivery(cart) ? ['سعر التوصيل: *مجاني*، هدية طلبك'] : ['سعر التوصيل: *ينضاف بعد ما نتأكد من منطقتك*', 'حتى تدفع حسب منطقتك وبس، ونبلغك بالسعر قبل ما يطلع الطلب.']));
  out.push(`الدفع: ${{ counter: 'عند الكاشير قبل التحضير', cash: 'كاش عند الاستلام', transfer: '*تحويل على حساب المحل*، نرسلك رقم الحساب ويا المبلغ الكامل' }[payOf(form)]}`, rule);
  out.push(tab ? `${isOutside(tableNo(form.table)) ? '🌿 *خارج المحل، الجلسة الخارجية' : '🪑 *داخل المحل، الطابق الثاني'}، طاولة ${tableNo(form.table)}*` : del ? '🛵 *توصيل*' : '🛍️ *استلام من المحل*', `الاسم: ${one(form.name)}`);
  if (iraqPhone(form.phone)) out.push(`الموبايل: ${iraqPhone(form.phone)}`);
  if (del) out.push(`العنوان: ${one(form.address)}`);
  if (one(form.note)) out.push(`ملاحظات: ${one(form.note)}`);
  if (LANG_AR[lang]) out.push(`لغة الزبون: ${LANG_AR[lang]}`);
  if (del) out.push('📍 ارسل موقعك (اللوكيشن) بعد هاي الرسالة، ويوصلك طلبك أسرع.');
  out.push('', bye(ref, now));
  return out.join('\n');
}
export const waLink = (text) => `https://wa.me/${SHOP.wa}?text=${encodeURIComponent(text)}`;
