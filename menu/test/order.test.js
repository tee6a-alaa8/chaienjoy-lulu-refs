import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { contrast, inkOn, dusk, CREAM } from '../js/color.js';
import { DRINKS, CATS, ING, EXTRAS, SUGARS, HOT_GROUPS, byId, inCat, allergensOf, extraName, extrasOf } from '../js/data.js';
import { SLOGAN } from '../js/slogans.js';
import { TXT } from '../js/i18n.js';
import { MOODS, NEXT, nextOf, forMood, forCart } from '../js/taste.js';
import * as O from '../js/order.js';

// الأسعار مثل ما مكتوبة على شاشات المحل (IMG_0304 و IMG_0305)
const BOARD = {
  fruit_tea: { passion_fruit_jasmine_tea: 6000, pomegranate_lemon_tea: 5500, mint_lemon_jasmine_tea: 5000, lemon_jasmine_green_tea: 5000, lemon_black_tea: 5500, yellow_peach_four_seasons: [5500, 6500] },
  fresh_milk: { strawberry_matcha: 6500, matcha_chocolate: 5500, mango_strawberry_milk: 6500, lemon_mint_yogurt: 5500 },
  smoothie: { mango_smoothie: 5500, strawberry_smoothie: 5500, chocolate_smoothie: 5500, yellow_peach_smoothie: 5500, lemon_smoothie: 5500, apricot_smoothie: 5500 },
  milkshake: { banana_dragonfruit_milkshake: 5500, pistachio_milkshake: 6500 },
  sago: { strawberry_sago: 6500, mango_sago: [6500, 7500] },
  coffee: { matcha_latte: 5500, bubble_latte: 5500, spanish_latte: 5000, americano: 4000, chocolate_latte: 5500 },
  bubble_milk: { caramel_bubble_milk: 5500, caramel_bubble_coffee: 6500, bubble_milk_tea: [5500, 6500] },
  protein: { strawberry_protein: 6500, oreo_protein: 6500 },
  hot: { hot_matcha_latte: 5500, hot_bubble_latte: 5500, hot_espresso: 2500, hot_chocolate_latte: 5500, hot_spanish_latte: 5000, hot_americano: 4000, hot_caramel_bubble_milk: 5500, hot_caramel_bubble_coffee: 6500, hot_bubble_milk_tea: [5500, 6500], black_tea: 2000, golden_flower_tea: 2000, hot_chocolate: 5000, corn_milk: 5000, caramel_ginger_milk_tea: 5000 },
};
const line = (o) => O.cleanLine({ qty: 1, extras: [], ...o });

test('الأصناف والأسعار مطابقة لشاشات المحل', () => {
  assert.equal(DRINKS.length, 44);
  assert.deepEqual(CATS.map((c) => c.id), Object.keys(BOARD));
  for (const [c, items] of Object.entries(BOARD)) {
    assert.deepEqual(inCat(c).map((d) => d.id), Object.keys(items), c);
    for (const [id, pr] of Object.entries(items)) {
      const [a, b] = [pr].flat();
      assert.equal(byId[id].price, a, id); assert.equal(byId[id].xl, b, id);
    }
  }
  assert.deepEqual(EXTRAS.map((e) => [e.id, e.price]), [['coconut', 1000], ['bobo', 1000], ['bubble', 1000], ['sago', 1000], ['espresso', 1000], ['protein', 2000]]);
});

test('كل مشروب إله ثلاث لغات وصورة ومكونات معرّفة', () => {
  for (const d of DRINKS) {
    for (const k of ['ar', 'en', 'ku']) assert.ok(d[k], d.id + k);
    assert.ok(existsSync(new URL(`../img/c/${d.id}.webp`, import.meta.url)), 'صورة ' + d.id);
    assert.match(d.tint, /^#[0-9a-f]{6}$/);
    if (d.cat === 'hot') assert.ok(HOT_GROUPS.some((g) => g.id === d.g), d.id);
    assert.ok(d.parts.length && new Set(d.parts).size === d.parts.length, d.id); d.parts.forEach((i) => assert.ok(ING[i], i));
  }
});

test('لقطات اللفّة كاملة، وكل صورة يطلبها المشهد موجودة', async () => {
  const has = (p) => existsSync(new URL('../img/' + p, import.meta.url)), two = (k) => String(k).padStart(2, '0');
  const { FILMS } = await import('../js/film.js'); assert.deepEqual(readdirSync(new URL('../js/films/', import.meta.url)).map((f) => f.replace('.js', '')), FILMS);
  for (const id of FILMS) { const m = (await import(`../js/films/${id}.js`)).default; assert.ok(byId[id]); assert.ok(m.cup.every((v) => v >= 0 && v <= 1)); for (let k = 0; k < m.n; k++) assert.ok(has(`f/${id}/${String(k).padStart(3, '0')}.webp`), id + k); assert.ok(!has(`f/${id}/${String(m.n).padStart(3, '0')}.webp`)); }
  for (const n of ['milk', 'coffee', 'choco', 'caramel', 'tea', 'jasmine']) for (let k = 0; k < 24; k++) assert.ok(has(`l/${n}/f${two(k)}.webp`) && has(`l/${n}/b${two(k)}.webp`), n + k);
  for (const n of ['cubes', 'berry', 'berry_half', 'grain', 'bubble', 'bobo', 'sago']) assert.ok(has(`i/${n}.webp`), n);
});

test('الاقتراحات أصناف موجودة، وما تقترح نفس الكوب', () => {
  for (const m of MOODS) { assert.equal(new Set(m.d).size, m.d.length); m.d.forEach((id) => assert.ok(byId[id], id)); for (const l of ['ar', 'en', 'ku']) assert.ok(TXT[l].mood[m.id]); assert.equal(forMood(m.id, 1).length, 3); }
  for (const d of DRINKS) { assert.ok(byId[NEXT[d.id]], d.id); assert.notEqual(nextOf(d).id, d.id); }
  const cart = [line({ id: 'strawberry_matcha' }), line({ id: 'caramel_bubble_coffee' })], s = forCart(cart).map((d) => d.id); assert.equal(new Set(s).size, 3); cart.forEach((l) => assert.ok(!s.includes(l.id)));
});

test('صور المحل المرسلة للمرجع ما موجودة داخل المنيو', () => {
  assert.ok(!existsSync(new URL('../img/r', import.meta.url)));
});

test('جملة تسويقية مختلفة لكل مشروب بثلاث لغات', () => {
  assert.deepEqual(Object.keys(SLOGAN).sort(), DRINKS.map((d) => d.id).sort());
  for (let l = 0; l < 3; l++) { const all = Object.values(SLOGAN).map((x) => x[l]); assert.equal(new Set(all).size, DRINKS.length); all.forEach((x) => assert.ok(x && x.length <= 42, x)); }
});

test('النصوص كاملة باللغات الثلاث', () => {
  const keys = (o) => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? keys(v).map((x) => k + '.' + x) : [k])).sort();
  for (const l of ['en', 'ku']) assert.deepEqual(keys(TXT[l]), keys(TXT.ar), l);
});

test('ماتشا الفراولة: فوك ثلج بس', () => {
  assert.deepEqual(byId.strawberry_matcha.parts, ['ice', 'matcha', 'milk', 'strawberry']);
});

test('الجوز ينضاف بس ويا بروتين بلس', () => {
  for (const id of ['strawberry_protein', 'oreo_protein']) {
    assert.ok(!byId[id].parts.includes('walnut'));
    assert.ok(!allergensOf(byId[id]).includes('nuts'));
    assert.ok(allergensOf(byId[id], ['protein']).includes('nuts'));
  }
  assert.ok(!allergensOf(byId.americano, ['protein']).includes('nuts'));
  assert.match(O.waText([line({ id: 'oreo_protein', extras: ['protein'] })], { type: 'pickup' }), /بروتين بلس ويا جوز/);
});

test('الإضافات تنحسب لكل كوب، مو مرة وحدة للطلب', () => {
  const l = line({ id: 'yellow_peach_four_seasons', size: 'xl', extras: ['bubble', 'protein'], qty: 3 });
  assert.equal(O.unitPrice(l), 9500); assert.equal(O.lineTotal(l), 28500);
  assert.equal(O.unitPrice(line({ id: 'americano', size: 'xl' })), 4000);
});

test('السلة: دمج المتشابه وفصل المختلف والتعديل والحذف', () => {
  let c = O.addLine([], { id: 'strawberry_matcha', extras: ['bubble', 'sago'] });
  c = O.addLine(c, { id: 'strawberry_matcha', extras: ['sago', 'bubble'], qty: 2 });
  assert.equal(c.length, 1); assert.equal(c[0].qty, 3);
  c = O.addLine(c, { id: 'strawberry_matcha', sugar: 'none' });
  assert.equal(c.length, 2); assert.equal(O.cartCount(c), 4); assert.equal(O.toFree(c), 1); assert.ok(!O.freeDelivery(c));
  c = O.replaceLine(c, 1, { id: 'strawberry_matcha', extras: ['bubble', 'sago'], qty: 1 });
  assert.equal(c.length, 1); assert.ok(!O.freeDelivery(c));
  c = O.setQty(c, 0, 5); assert.ok(O.freeDelivery(c)); assert.equal(O.cartTotal(c), 5 * 8500);
  assert.equal(O.setQty(c, 0, 0).length, 0);
  assert.equal(O.cleanLine({ id: 'x' }), null); assert.equal(O.cleanLine(null), null);
  assert.deepEqual(O.cleanLine({ id: 'americano', extras: 'bad', sugar: 'zz', qty: 'NaN' }), { id: 'americano', size: 'big', sugar: 'normal', extras: [], note: '', qty: 1 });
});

test('رقم الموبايل العراقي بكل أشكاله', () => {
  for (const s of ['07775997700', '7775997700', '+964 777 599 7700', '009647775997700', '٠٧٧٧٥٩٩٧٧٠٠', '+964 0777 599 7700']) assert.equal(O.iraqPhone(s), '07775997700', s);
  for (const s of ['', '0777', '0123456789', '077759977001']) assert.equal(O.iraqPhone(s), '', s);
});

test('الحقول المطلوبة حسب نوع الطلب', () => {
  assert.deepEqual(O.checkForm({ type: 'delivery' }), ['name', 'phone', 'address']);
  assert.deepEqual(O.checkForm({ type: 'pickup', name: 'نور', phone: '07775997700' }), []);
  assert.deepEqual(O.checkForm({ type: 'table', name: 'نور', table: '٥' }), []);
  assert.deepEqual(O.checkForm({ type: 'table', name: 'نور', table: 'x' }), ['table']);
});

test('رسالة الواتساب كاملة وبالعربي', () => {
  const c = [line({ id: 'yellow_peach_four_seasons', sugar: 'less', extras: ['bubble'] }), line({ id: 'hot_chocolate', sugar: 'none', qty: 2, note: 'بدون\nغطا' })];
  const t = O.waText(c, { type: 'delivery', name: 'نور', phone: '٠٧٧٠١٢٣٤٥٦٧', address: 'حي\nالزهور' }, { lang: 'en', ref: 'A1230' });
  assert.equal(t, `طلب جديد من المنيو، رقم A1230
توصيل

1) 1 × ربيع الخوخ (كبير) = 6,500 د.ع
    سكر قليل، + بوبل (لؤلؤ)
2) 2 × هوت شوكليت = 10,000 د.ع
    بدون سكر
    ملاحظة: بدون غطا

عدد الأكواب: 3
المجموع: 16,500 د.ع
التوصيل: حسب المنطقة
الدفع: كاش عند الاستلام

الاسم: نور
الموبايل: 07701234567
العنوان: حي الزهور
لغة الزبون: English`);
  assert.match(O.waText(c, { type: 'table', name: 'نور', table: '٥' }, { ref: 'A' }), /داخل المحل، طاولة 5/);
  assert.equal(new URL(O.waLink(t)).searchParams.get('text'), t);
  assert.match(O.orderRef(new Date(2026, 0, 1, 9, 5), 0), /^A0905$/);
});

test('كل مكوّن إله لون، والكلام فوقه واضح', () => {
  for (const [k, i] of Object.entries(ING)) { assert.match(i.c, /^#[0-9a-f]{6}$/, k); assert.ok(contrast(i.c, inkOn(i.c)) >= 4.5, k); }
  for (const d of DRINKS) { assert.ok(contrast(d.tint, inkOn(d.tint)) >= 4.5, d.id); assert.ok(contrast(dusk(d.tint), CREAM) >= 7, d.id); }
});

test('الخيارات: 3 مستويات سكر و6 إضافات بأسعار شاشة المحل، والاكسترا لأربع مشاريب بس', () => {
  assert.deepEqual(SUGARS.map((s) => s.id), ['normal', 'less', 'none']);
  assert.deepEqual(Object.fromEntries(EXTRAS.map((e) => [e.id, e.price])), { coconut: 1000, bobo: 1000, bubble: 1000, sago: 1000, espresso: 1000, protein: 2000 });
  assert.deepEqual(Object.fromEntries(DRINKS.filter((d) => d.xl).map((d) => [d.id, d.xl])), { yellow_peach_four_seasons: 6500, mango_sago: 7500, bubble_milk_tea: 6500, hot_bubble_milk_tea: 6500 });
});

test('الإضافة الموجودة أصلاً بالمشروب تنكتب زيادة، والممنوعة تنشال', () => {
  const bubble = EXTRAS.find((e) => e.id === 'bubble');
  assert.equal(extraName(bubble, byId.bubble_latte, 'ar'), 'زيادة بوبل (لؤلؤ)');
  assert.equal(extraName(bubble, byId.americano, 'ar'), 'بوبل (لؤلؤ)');
  const d = byId.americano; d.no = ['sago'];
  try { assert.deepEqual(O.cleanLine({ id: 'americano', extras: ['sago', 'bubble'], qty: 1 }).extras, ['bubble']); assert.equal(extrasOf(d).length, 5); } finally { delete d.no; }
});
