import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { contrast, inkOn, dusk, CREAM } from '../js/color.js';
import { DRINKS, FOOD, ITEMS, DEPTS, CATS, ING, EXTRAS, SUGARS, HOT_GROUPS, byId, inCat, catsOf, deptOf, pickOf, fromPrice, partsOf, allergensOf, extraName, extraPrice, extrasOf, SHOP, byKey, face, facesOf, keyOf, pic, sized, WAS, shelfOf, secOf, tempOf, ML, mlOf } from '../js/data.js';
import { SLOGAN } from '../js/slogans.js';
import { TXT, LANGS } from '../js/i18n.js';
import { MOODS, PAIR, NEXT, pairOf, forMood, forCart } from '../js/taste.js';
import * as O from '../js/order.js';
import * as V from '../js/voice.js';
import * as F from '../js/flow.js';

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
  hot: { caramel_ginger_milk_tea: 5000, corn_milk: 5000, hot_chocolate: 5000, hot_matcha_latte: 5500, hot_bubble_latte: 5500, hot_espresso: 2500, hot_chocolate_latte: 5500, hot_spanish_latte: 5000, hot_americano: 4000, hot_caramel_bubble_milk: 5500, hot_caramel_bubble_coffee: 6500, hot_bubble_milk_tea: [5500, 6500], black_tea: 2000, golden_flower_tea: 2000 },
};
// الحلويات وأسعارها مثل منيو الحلويات الرسمي، والدامبلنغ مثل ما وصلنا من المحل
const SWEETS = {
  cake: { london_cake: 5000, matilda_cake: 4000, chocolate_cake: 3000, blueberry_cake: 3500, lazy_cake: 3500, chinese_cake: 5000 },
  cheesecake: { san_sebastian: 5000, cheesecake_pistachio: 5000, cheesecake_chocolate: 5000, cheesecake_lotus: 5000 },
  layer: { layer_cake: 3000 },
  cookies: { pizza_cookie: 3500, butter_cookies: 3500 },
  dumplings: { dumpling_beef: 6000, dumpling_chicken: 5000 },
};
const line = (o) => O.cleanLine({ qty: 1, extras: [], ...o });

test('الأصناف والأسعار مطابقة لشاشات المحل', () => {
  assert.equal(DRINKS.length, 44);
  assert.deepEqual(catsOf('drinks').map((c) => c.id), Object.keys(BOARD));
  for (const [c, items] of Object.entries(BOARD)) {
    assert.deepEqual(DRINKS.filter((d) => d.cat === c).map((d) => d.id), Object.keys(items), c);
    for (const [id, pr] of Object.entries(items)) {
      const [a, b] = [pr].flat();
      assert.equal(byId[id].price, a, id); assert.equal(byId[id].xl, b, id);
    }
  }
  assert.deepEqual(EXTRAS.map((e) => [e.id, e.price]), [['coconut', 1000], ['bobo', 1000], ['bubble', 1000], ['sago', 1000], ['espresso', 1000], ['protein', 2000]]);
});

test('الحلويات والدامبلنغ: الأصناف والأسعار والخيارات مطابقة لمنيو المحل', () => {
  assert.deepEqual(CATS.map((c) => c.id), [...Object.keys(BOARD), ...Object.keys(SWEETS)]); assert.equal(FOOD.length, 15); assert.equal(ITEMS.length, 59);
  for (const [c, items] of Object.entries(SWEETS)) { assert.deepEqual(inCat(c).map((d) => d.id), Object.keys(items), c); for (const [id, pr] of Object.entries(items)) { assert.equal(byId[id].price, pr, id); assert.equal(byId[id].food, deptOf(c)); } }
  assert.deepEqual(byId.chinese_cake.opts.list.map((o) => o.price), [5000, 7000, 20000]); assert.deepEqual(FOOD.filter(fromPrice).map((d) => d.id), ['chinese_cake']);
  assert.deepEqual(FOOD.filter((d) => d.opts?.id === 'sauce').map((d) => d.id), ['dumpling_beef', 'dumpling_chicken']); assert.equal(pickOf(byId.dumpling_beef).id, 'both');
  assert.deepEqual(DEPTS.map((d) => d.id), [...new Set(CATS.map((c) => c.dept))]);
  for (const d of FOOD) { for (const l of ['ar', 'en', 'ku']) { assert.ok(d.desc[l], d.id + l); d.opts?.list.forEach((o) => assert.ok(o[l])); } assert.deepEqual(extrasOf(d), []); }
});

test('الأكل: سعر الخيار، بدون سكر ولا إضافات، والتوصيل المجاني ينحسب بالأكواب بس', () => {
  assert.deepEqual(line({ id: 'dumpling_beef', sugar: 'less', extras: ['bubble'], pick: 'zzz' }), { id: 'dumpling_beef', pick: 'both', extras: [], note: '', qty: 1 });
  assert.deepEqual(line({ id: 'london_cake', size: 'xl' }), { id: 'london_cake', extras: [], note: '', qty: 1 });
  assert.equal(O.unitPrice(line({ id: 'chinese_cake', pick: 'family' })), 20000); assert.equal(O.lineTotal(line({ id: 'chinese_cake', pick: 'small', qty: 2 })), 14000); assert.equal(O.unitPrice(line({ id: 'chinese_cake' })), 5000);
  let c = O.addLine([], { id: 'butter_cookies', pick: 'red' }); c = O.addLine(c, { id: 'butter_cookies', pick: 'ny' }); c = O.addLine(c, { id: 'butter_cookies', pick: 'red', qty: 4 });
  assert.equal(c.length, 2); assert.equal(c[0].qty, 5); assert.ok(!O.freeDelivery(c)); assert.equal(O.toFree(c), 5);
  c = O.addLine(c, { id: 'americano', qty: 5 }); assert.ok(O.freeDelivery(c)); assert.deepEqual(DEPTS.map((d) => O.deptCount(c, d.id)), [5, 6, 0]);
});

test('النكهات المصورة: كل نكهة وجه لحالها، والسلة صنف واحد ويا اختياره', () => {
  assert.deepEqual(facesOf(byId.butter_cookies).map((d) => [keyOf(d), pic(d), d.word.ar]), [['butter_cookies:double', 'cookie_double', 'دبل چوكليت'], ['butter_cookies:red', 'cookie_red', 'ريد ڤيلڤيت'], ['butter_cookies:ny', 'cookie_ny', 'نيويورك']]);
  assert.deepEqual(facesOf(byId.layer_cake).map(keyOf), ['layer_cake:chocolate', 'layer_cake:cloud', 'layer_cake:lotus', 'layer_cake:pistachio']); assert.deepEqual(facesOf(byId.london_cake), [byId.london_cake]);
  for (const d of FOOD.filter((x) => x.opts?.faces)) for (const x of facesOf(d)) { assert.equal(byKey[keyOf(x)], x); assert.equal(face(d, x.pick), x); assert.equal(x.price, d.price); assert.deepEqual(partsOf(d, x.pick), x.parts); for (const l of ['ar', 'en', 'ku']) assert.ok(x.word[l] && x.title[l] && x.desc[l], keyOf(x)); }
  // حساسية النكهة نفسها بس. وبدون اختيار تنحسب كل النكهات
  assert.ok(allergensOf(byId.layer_cake, [], 'pistachio').includes('nuts')); assert.ok(!allergensOf(byId.layer_cake, [], 'lotus').includes('nuts')); assert.ok(allergensOf(byId.layer_cake).includes('nuts'));
  // سلة قديمة بموبايل الزبون: كل لير كيك كان صنف لحاله
  assert.deepEqual(Object.keys(WAS), ['layer_chocolate', 'layer_cloud', 'layer_lotus', 'layer_pistachio']); assert.deepEqual(line({ id: 'layer_lotus', qty: 2 }), { id: 'layer_cake', pick: 'lotus', extras: [], note: '', qty: 2 });
  let c = O.addLine([], { id: 'layer_cake', pick: 'lotus' }); c = O.addLine(c, { id: 'layer_lotus' }); c = O.addLine(c, { id: 'layer_cake', pick: 'cloud' }); assert.deepEqual(c.map((l) => [l.pick, l.qty]), [['lotus', 2], ['cloud', 1]]); assert.equal(O.cartTotal(c), 9000);
});

test('حساسية الأكل: المكسرات والقمح، والصوص ينحسب حسب الاختيار', () => {
  for (const d of FOOD) assert.ok(allergensOf(d).includes('wheat'), d.id);
  for (const id of ['london_cake', 'chocolate_cake', 'lazy_cake', 'cheesecake_pistachio', 'cheesecake_chocolate', 'layer_cake', 'pizza_cookie']) assert.ok(allergensOf(byId[id]).includes('nuts'), id);
  assert.deepEqual(allergensOf(byId.dumpling_beef, [], 'both').sort(), ['egg', 'soy', 'wheat']); assert.deepEqual(allergensOf(byId.dumpling_beef, [], 'soy').sort(), ['soy', 'wheat']); assert.deepEqual(allergensOf(byId.dumpling_beef, [], 'spicy').sort(), ['egg', 'wheat']);
  assert.ok(!partsOf(byId.dumpling_beef, 'spicy').includes('soySauce')); assert.ok(!partsOf(byId.dumpling_beef, 'soy').includes('spicyMayo')); assert.deepEqual(partsOf(byId.dumpling_beef, 'both'), byId.dumpling_beef.parts); assert.deepEqual(partsOf(byId.americano), byId.americano.parts);
  for (const l of ['ar', 'en', 'ku']) for (const d of ITEMS) for (const a of allergensOf(d)) assert.ok(TXT[l].allergy[a], a);
});

test('كل صنف إله ثلاث لغات وصورة ومكونات معرّفة', () => {
  for (const d of ITEMS) {
    for (const k of ['ar', 'en', 'ku']) assert.ok(d[k], d.id + k);
    assert.ok(existsSync(new URL(`../img/c/${d.id}.webp`, import.meta.url)), 'صورة ' + d.id);
    assert.match(d.tint, /^#[0-9a-f]{6}$/);
    if (secOf(d) === 'hot') assert.ok(HOT_GROUPS.some((g) => g.id === d.g), d.id);
    assert.ok(d.parts.length && new Set(d.parts).size === d.parts.length, d.id); d.parts.forEach((i) => assert.ok(ING[i], i));
  }
});

test('كل صورة يطلبها المشهد موجودة: الصنف وصورته الصغيرة وظهر الكوب والمكونات', async () => {
  const names = (dir) => readdirSync(new URL('../img/' + dir, import.meta.url)).filter((x) => x.endsWith('.webp')).map((x) => x.replace('.webp', '')).sort(), ids = ITEMS.map((d) => d.id).sort();
  const own = ITEMS.filter((d) => d.xlImg).map((d) => d.xlImg), shots = [...ids, ...own, ...ITEMS.filter((d) => d.opts?.faces).flatMap((d) => d.opts.list.map((o) => o.img))].sort(), solid = shots.filter((x) => !own.includes(x) && !byId[x]?.opts?.faces && !(byId[x] && (!byId[x].food || byId[x].cat === 'dumplings')));
  assert.deepEqual(names('c/'), shots); assert.deepEqual(names('t/'), shots); assert.deepEqual(names('m/'), solid); for (const x of solid) assert.ok(existsSync(new URL(`../img/m/${x}.bin`, import.meta.url)), x); // كل حلوى إلها مجسّم
  assert.deepEqual(names('k/'), [...DRINKS.map((d) => d.id), ...own].sort());
  assert.deepEqual(names('l/'), ['berry', 'caramel', 'choco', 'coffee', 'jasmine', 'lotus', 'map', 'milk', 'pistachio', 'soy', 'spicy', 'tea', 'water']);
  assert.deepEqual(names('i/f/'), ['apricot', 'banana', 'coconut', 'corn', 'dragon', 'ginger', 'lemon', 'mango', 'mint', 'oreo', 'passion', 'peach', 'pistachio', 'pomegranate', 'protein', 'strawberry']);
  assert.deepEqual(names('i/'), ['biscuit', 'bits', 'bobo', 'bubble', 'cocoa', 'cookie', 'cream', 'cubes', 'dew', 'dump', 'grain', 'sago', 'sauce', 'steam', 'th', 'violet']);
  const has = (p) => existsSync(new URL('../img/' + p, import.meta.url)); for (const n of ['p', 'w']) for (const k of ['', '_far']) assert.ok(has(`b/corner_${n}${k}.webp`)); for (const n of ['d/box', 'd/bag']) assert.ok(has(`${n}.webp`), n);
  const { hasPiece } = await import('../js/scene.js'), { meta } = await import('../js/gl.js'); for (const d of ITEMS) for (const x of d.parts) assert.ok(hasPiece(x), d.id + ' ' + x); // كل مكوّن إله قطعة حقيقية تطير
  for (const d of DRINKS) { const m = meta(d.id); assert.ok(m && m.q > 0.3 && m.q < 1 && m.r > 0 && m.r < 0.45 && m.E.length === 128, d.id); }
});

test('الاقتراحات أصناف موجودة، وما تقترح نفس الكوب', () => {
  for (const m of MOODS) { assert.equal(new Set(m.d).size, m.d.length); m.d.forEach((id) => assert.ok(byKey[id] && !(byKey[id].opts?.faces && !byKey[id].key), id)); for (const l of ['ar', 'en', 'ku']) assert.ok(TXT[l].mood[m.id]); assert.equal(forMood(m.id, 1).length, 3); }
  for (const d of DRINKS) { assert.ok(byId[NEXT[d.id]] && !byId[NEXT[d.id]].food, d.id); assert.notEqual(NEXT[d.id], d.id); }
  for (const d of ITEMS.flatMap(facesOf)) { assert.ok(byKey[PAIR[keyOf(d)]], keyOf(d)); assert.notEqual(!!pairOf(d).food, !!d.food, d.id); } // المشروب ينقترح وياه أكل، والأكل مشروب
  assert.ok(forCart([line({ id: 'dumpling_beef' })]).some((d) => d.id === 'dumpling_chicken')); byId.dumpling_beef.soldOut = true; try { assert.ok(pairOf(byId.mint_lemon_jasmine_tea).food); assert.ok(!forMood('hungry').some((d) => d.id === 'dumpling_beef')); } finally { delete byId.dumpling_beef.soldOut; }
  const cart = [line({ id: 'strawberry_matcha' }), line({ id: 'caramel_bubble_coffee' })], s = forCart(cart).map((d) => d.id); assert.equal(new Set(s).size, 3); cart.forEach((l) => assert.ok(!s.includes(l.id)));
});

test('صور المحل المرسلة للمرجع ما موجودة داخل المنيو', () => {
  assert.ok(!existsSync(new URL('../img/r', import.meta.url)));
});

test('جملة تسويقية مختلفة لكل صنف بثلاث لغات', () => {
  const shown = [...ITEMS, ...ITEMS.flatMap(facesOf)].map(pic); assert.deepEqual(Object.keys(SLOGAN).sort(), [...new Set(shown)].sort());
  for (let l = 0; l < 3; l++) { const all = Object.values(SLOGAN).map((x) => x[l]); assert.equal(new Set(all).size, all.length); all.forEach((x) => assert.ok(x && x.length <= 42, x)); }
});

test('النصوص كاملة باللغات الثلاث', () => {
  const keys = (o) => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? keys(v).map((x) => k + '.' + x) : [k])).sort();
  for (const l of ['en', 'ku']) assert.deepEqual(keys(TXT[l]), keys(TXT.ar), l);
});

test('أجوبة المحل: مكونات وإضافات وأكثر طلباً', () => {
  for (const id of ['matcha_latte', 'hot_matcha_latte']) assert.ok(partsOf(byId[id]).includes('coffee'), id); for (const l of ['ar', 'en', 'ku']) assert.doesNotMatch(TXT[l].allergyFood, /بيض|egg|هێلکە/);
  for (const d of inCat('fruit_tea')) assert.deepEqual(extrasOf(d).map((e) => e.id), ['coconut', 'bobo'], d.id); // الآيس تي: كوكونات جلي وبوبو بوبس بس
  const has = (id, ...x) => x.forEach((i) => assert.ok(byId[id].parts.includes(i), id + ' ' + i));
  has('strawberry_matcha', 'bobo'); has('hot_americano', 'espresso', 'water'); has('matcha_latte', 'coffee'); has('oreo_protein', 'bobo'); has('bubble_latte', 'caramel', 'bubble'); has('hot_bubble_latte', 'caramel', 'bubble'); has('strawberry_smoothie', 'coconut'); has('apricot_smoothie', 'coconut');
  assert.deepEqual(inCat('smoothie').filter((d) => allergensOf(d).includes('milk')).map((d) => d.id), ['chocolate_smoothie']);
  const best = DRINKS.filter((d) => d.best).map((d) => d.id).sort(); assert.equal(best.length, 13); assert.deepEqual([...MOODS[0].d].sort(), best); assert.equal(MOODS[0].id, 'best');
  for (const id of ['dumpling_beef', 'dumpling_chicken']) { assert.match(byId[id].desc.ar, /^8 قطع/); assert.match(byId[id].desc.en, /^8 pieces/); } assert.match(byId.dumpling_beef.desc.ar, /لحم بقري/);
  assert.deepEqual(LANGS.map((l) => l[0]), ['ar', 'en']); assert.equal(extraPrice(EXTRAS.find((e) => e.id === 'protein'), byId.mango_sago), 2000);
});

test('إضافات كل مشروب مثل قائمة المحل', () => {
  const of = (id) => extrasOf(byId[id]).map((e) => e.id).sort(), all = EXTRAS.map((e) => e.id).sort(), but = (...x) => all.filter((e) => !x.includes(e)), two = ['bubble', 'espresso'];
  for (const d of DRINKS.filter((x) => x.cat === 'hot')) assert.deepEqual(of(d.id), d.id === 'hot_espresso' ? [] : two, d.id); // الحار: إسبريسو وبوبل بس، والإسبريسو بدون أي إضافة
  const own = { caramel_bubble_milk: two, caramel_bubble_coffee: two, mango_strawberry_milk: but('espresso', 'protein'), strawberry_matcha: but('espresso', 'protein'), matcha_chocolate: but('protein', 'sago') };
  for (const d of DRINKS) if (!['hot', 'fruit_tea'].includes(d.cat)) assert.deepEqual(of(d.id), own[d.id] ?? (['smoothie', 'milkshake'].includes(d.cat) ? but('espresso') : all), d.id);
  for (const c of ['fruit_tea', 'smoothie', 'milkshake']) for (const d of inCat(c)) { assert.ok(!of(d.id).includes('espresso'), d.id); assert.deepEqual(O.cleanLine({ id: d.id, extras: ['espresso', 'bobo'] }).extras, ['bobo'], d.id); } // ومن السلال المحفوظة هم
  assert.deepEqual(byId.hot_americano.parts, ['espresso', 'water']); assert.deepEqual(byId.americano.parts, ['ice', 'espresso', 'water']); assert.deepEqual(byId.hot_espresso.parts, ['espresso']); assert.ok(byId.hot_espresso.mini, 'كوب الإسبريسو أصغر'); assert.equal(DRINKS.filter((d) => d.mini).length, 1);
  assert.deepEqual(O.cleanLine({ id: 'hot_americano', extras: ['protein', 'bubble', 'coconut'] }).extras, ['bubble']); // سلة محفوظة من قبل: الإضافة الممنوعة تنشال
});

test('المشروبات الساخنة تبدي بالثلاثة الجديدة، والسعات مثل ما گالها المحل', () => {
  assert.deepEqual(inCat('hot').slice(0, 3).map((d) => d.id), ['caramel_ginger_milk_tea', 'corn_milk', 'hot_chocolate']); assert.equal(HOT_GROUPS[0].id, byId.corn_milk.g); assert.deepEqual(inCat('hot').filter((d) => d.g === HOT_GROUPS[0].id).length, 3);
  assert.deepEqual(ML, { espresso: 100, coffee: 350, big: 520, xl: 650 });
  const at = (ml, size) => DRINKS.filter((d) => mlOf(d, size) === ml).map((d) => d.id).sort();
  assert.deepEqual(at(100), ['hot_espresso']); const only = ['lemon_black_tea', 'lemon_jasmine_green_tea', 'mint_lemon_jasmine_tea', 'passion_fruit_jasmine_tea']; // هذني يتقدمون «كبير جداً» بس
  assert.deepEqual(at(650), only); assert.deepEqual(at(650, 'xl'), [...DRINKS.filter((d) => d.xl).map((d) => d.id), ...only].sort()); assert.equal(at(650, 'xl').length, 8);
  { const l = line({ id: 'pomegranate_lemon_tea', size: 'xl' }); assert.equal(mlOf(byId[l.id], l.size), 520); assert.equal(mlOf(byId[l.id], 'xl'), 520); assert.equal(O.unitPrice(l), 5500); assert.ok(O.waText([l], { type: 'pickup' }, { ref: 'A' }).includes('*1 × شاي الرمان والليمون* (كبير)')); } // الرمان كبير بس
  for (const id of only) { assert.ok(!byId[id].xl, id); const l = line({ id, size: 'xl' }); assert.equal(O.unitPrice(l), byId[id].price, id); assert.ok(O.waText([l], { type: 'pickup' }, { ref: 'A' }).includes(`*1 × ${byId[id].ar}* (كبير جداً)`), id); }
  for (const d of DRINKS.filter((x) => x.cat === 'coffee')) assert.equal(mlOf(d), 350, d.id); for (const d of DRINKS.filter((x) => x.cat === 'hot')) if (d.id !== 'hot_espresso') assert.equal(mlOf(d), /^hot_(caramel_)?bubble_(milk|coffee)/.test(d.id) ? 520 : 350, d.id);
  for (const d of DRINKS) { if (!['coffee', 'hot'].includes(d.cat) && !only.includes(d.id)) assert.equal(mlOf(d, 'big'), 520, d.id); if (d.twin) assert.equal(mlOf(d), mlOf(byId[d.twin]), d.id); } for (const d of FOOD) assert.equal(mlOf(d), 0);
});

test('بارد وساخن بنفس المشروب', () => {
  const cold = DRINKS.filter((d) => d.twin && tempOf(d) === 'cold'); assert.equal(cold.length, 8);
  for (const c of cold) { const h = byId[c.twin]; assert.equal(h.cat, 'hot', c.id); assert.equal(h.twin, c.id); assert.equal(tempOf(h), 'hot'); assert.equal(h.ar, c.ar + ' ساخن'); assert.equal(h.price, c.price, c.id); assert.equal(!!h.xl, !!c.xl, c.id); assert.ok(!h.parts.includes('ice'), c.id); for (const l of ['ar', 'en', 'ku']) { assert.equal(c.word[l], c[l]); assert.equal(h.word[l], c[l]); } }
  for (const d of DRINKS) if (!d.twin) assert.equal(tempOf(d), '', d.id);
  // كل مشروب مرة وحدة بكل المنيو: البارد يطلع أول، والساخن من زره. وقسم الساخن للي ينعمل ساخن بس
  const l = shelfOf('hot'); for (const d of l) assert.notEqual(tempOf(d), 'hot', d.id); for (const c of cold) assert.equal(secOf(byId[c.twin]), c.cat);
  assert.deepEqual(inCat('coffee').map((d) => d.id), ['matcha_latte', 'bubble_latte', 'spanish_latte', 'americano', 'chocolate_latte', 'hot_espresso']);
  assert.deepEqual(inCat('hot').map((d) => d.id), ['caramel_ginger_milk_tea', 'corn_milk', 'hot_chocolate', 'black_tea', 'golden_flower_tea']); assert.deepEqual(HOT_GROUPS.map((g) => g.id), ['milk', 'tea']);
  assert.equal(new Set(l.map((d) => (d.word ?? d).ar)).size, l.length); for (const m of MOODS) assert.equal(new Set(m.d.map((k) => (byKey[k].word ?? byKey[k]).ar + (byKey[k].pick ?? ''))).size, m.d.length, m.id);
  for (const d of FOOD) for (const x of facesOf(d)) assert.notEqual(tempOf(pairOf(x)), 'hot', keyOf(x));
  const t = O.waText([line({ id: 'matcha_latte' }), line({ id: 'hot_matcha_latte' }), line({ id: 'bubble_milk_tea', size: 'xl' })], { type: 'pickup' }, { ref: 'A' });
  for (const x of ['*1 × لاتيه ماتشا* (بارد)', '*1 × لاتيه ماتشا ساخن*\n', '*1 × شاي حليب بالبوبل* (بارد، كبير جداً)']) assert.ok(t.includes(x), x);
});

test('ماتشا الفراولة: فوك ثلج بس', () => {
  assert.deepEqual(byId.strawberry_matcha.parts, ['ice', 'matcha', 'milk', 'strawberry', 'bobo']);
});

test('الجوز ينضاف بس ويا بروتين بلس، للفراولة والأوريو', () => {
  for (const id of ['strawberry_protein', 'oreo_protein']) {
    const d = byId[id]; assert.ok(!d.parts.includes('walnut')); assert.ok(!allergensOf(d).includes('nuts')); assert.ok(allergensOf(d, ['protein']).includes('nuts'));
    for (const a of ['wheat', 'soy']) assert.ok(!allergensOf(d, ['protein']).includes(a), id + ' ' + a); // بدون گلوتين وبدون صويا مثل ما گال المحل
    assert.equal(O.unitPrice(line({ id, extras: ['protein'] })), 6500, 'بروتين بلس بدون زيادة'); assert.equal(O.unitPrice(line({ id, extras: ['protein', 'espresso'] })), 7500);
    assert.match(O.waText([line({ id, extras: ['protein'] })], { type: 'pickup' }), /بروتين بلس ويا جوز/); assert.doesNotMatch(O.waText([line({ id })], { type: 'pickup' }), /جوز/);
  }
  assert.ok(!allergensOf(byId.americano, ['protein']).includes('nuts')); assert.equal(O.unitPrice(line({ id: 'americano', extras: ['protein'] })), 6000);
});

test('الإضافات تنحسب لكل كوب، مو مرة وحدة للطلب', () => {
  const l = line({ id: 'mango_sago', size: 'xl', extras: ['bubble', 'protein'], qty: 3 });
  assert.equal(O.unitPrice(l), 10500); assert.equal(O.lineTotal(l), 31500);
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
  for (const n of ['1', '2', '3', '4', '5']) assert.deepEqual(O.checkForm({ type: 'table', name: 'نور', table: n }), []); for (const n of ['', '0', '6', '55', '-1', '1.5']) assert.deepEqual(O.checkForm({ type: 'table', name: 'نور', table: n }), ['table'], n); assert.equal(SHOP.tables, 5);
  assert.deepEqual(O.checkForm({ type: 'table', name: 'نور', table: 'x' }), ['table']);
});

test('رسالة الواتساب كاملة وبالعربي: كل صنف بعدده وسعره، وبعدين المجموع', () => {
  const c = [line({ id: 'yellow_peach_four_seasons', sugar: 'less', extras: ['bobo', 'bubble'] }), line({ id: 'hot_chocolate', sugar: 'none', qty: 2, note: 'بدون\nغطا' })];
  const now = new Date('2026-12-23T17:19:00Z'), t = O.waText(c, { type: 'delivery', name: 'نور', phone: '٠٧٧٠١٢٣٤٥٦٧', address: 'حي\nالزهور' }, { lang: 'en', ref: 'A1230', now });
  const [title, say] = V.hello('A1230', now); assert.ok(V.HELLO.evening.some((h) => h[0] === title));
  const rule = '─'.repeat(12);
  assert.equal(t, `*CHA i ENJOY 茶乙己*
✨ *${title}*
${say}

🧾 *طلب جديد رقم A1230*
${rule}
🧋 *1 × ربيع الخوخ* (كبير)
▫️ سكر قليل
▫️ إضافة بوبو بوبس
السعر: *6,500 د.ع*

🧋 *2 × هوت چوكليت*
▫️ بدون سكر
▫️ ملاحظة: بدون غطا
السعر: 2 × 5,000 = *10,000 د.ع*
${rule}
💰 *الحساب*
العدد: 3 أكواب
مجموع الطلب: *16,500 د.ع*
سعر التوصيل: *ينضاف بعد ما نتأكد من منطقتك*
حتى تدفع حسب منطقتك وبس، ونبلغك بالسعر قبل ما يطلع الطلب.
الدفع: كاش عند الاستلام
${rule}
🛵 *توصيل*
الاسم: نور
الموبايل: 07701234567
العنوان: حي الزهور
لغة الزبون: English
📍 ارسل موقعك (اللوكيشن) بعد هاي الرسالة، ويوصلك طلبك أسرع.

${V.bye('A1230', now)}`);
  const tb = O.waText(c, { type: 'table', name: 'نور', table: '٥' }, { ref: 'A' }); assert.ok(tb.includes('🪑 *داخل المحل، الطابق الثاني، طاولة 5*\nالاسم: نور')); assert.ok(tb.includes('مجموع الطلب: *16,500 د.ع*\nالدفع: عند الكاشير قبل التحضير')); assert.ok(!t.includes('الكاشير')); assert.ok(!/توصيل/.test(tb));
  assert.match(O.waText([line({ id: 'yellow_peach_four_seasons', size: 'xl' })], { type: 'pickup' }, { ref: 'A' }), /ربيع الخوخ\* \(كبير جداً\)\n[^]*السعر: \*6,500 د\.ع\*[^]*🛍️ \*استلام من المحل\*/);
  assert.match(O.waText([line({ id: 'americano', qty: 5 })], { type: 'delivery' }, { ref: 'A' }), /سعر التوصيل: \*مجاني\*/);
  assert.equal(new URL(O.waLink(t)).searchParams.get('text'), t);
  assert.match(O.orderRef(new Date(2026, 0, 1, 9, 5), 0), /^A0905$/);
});

test('رسالة الواتساب للأكل: النكهة والحجم والصوص والعدد لكل قسم', () => {
  const t = O.waText([line({ id: 'dumpling_chicken', qty: 2 }), line({ id: 'dumpling_beef', pick: 'soy' }), line({ id: 'butter_cookies', pick: 'double' }), line({ id: 'chinese_cake', pick: 'family' }), line({ id: 'pizza_cookie' }), line({ id: 'americano' })], { type: 'pickup', name: 'نور', phone: '07701234567' }, { ref: 'B1' });
  for (const x of ['🥟 *2 × دامبلنغ دجاج*\n▫️ صويا صوص وسبايسي مايونيز\nالسعر: 2 × 5,000 = *10,000 د.ع*', '🥟 *1 × دامبلنغ لحم*\n▫️ صويا صوص بس\nالسعر: *6,000 د.ع*', '🍰 *1 × كوكيز بالزبدة* (قطعة)\n▫️ دبل چوكليت\nالسعر: *3,500 د.ع*', '🍰 *1 × كيك صيني* (حجم عائلي)\nالسعر: *20,000 د.ع*', '🍰 *1 × بيتزا كوكيز* (شريحة)\nالسعر: *3,500 د.ع*\n\n🧋 *1 × أمريكانو* (بارد)\n▫️ سكر اعتيادي\nالسعر: *4,000 د.ع*', 'العدد: كوب واحد + 3 حلويات + 3 علب دامبلنغ\nمجموع الطلب: *47,000 د.ع*']) assert.ok(t.includes(x), x + '\n' + t);
});

test('الكلام يتبدل حسب الوقت والطلب، وما ينعاد نفس الشي كل مرة', () => {
  const day = (h) => new Date(Date.UTC(2026, 11, 23, h - 3, 30)); // بغداد = UTC+3
  for (const [h, k] of [[2, 'night'], [8, 'morning'], [14, 'noon'], [20, 'evening']]) { assert.equal(V.shopHour(day(h)), h); const seen = new Set(Array.from({ length: 40 }, (_, i) => V.hello(`A${1000 + i * 37}`, day(h))[0])); assert.deepEqual([...seen].sort(), V.HELLO[k].map((x) => x[0]).sort()); }
  const weeks = new Set(Array.from({ length: 12 }, (_, i) => V.bye('A1000', new Date(+day(20) + i * 6048e5)))); assert.ok(weeks.size >= 4);
  assert.deepEqual(V.hello('A1', day(20)), V.hello('A1', day(20)));
  for (const l of ['ar', 'en']) for (const [status, how] of [['new'], ['pay'], ['making'], ['ready', 'call'], ['ready', 'bring'], ['ready', 'road'], ['done'], ['rejected'], ['cancelled']]) assert.equal(V.say({ ref: 'A1', status, how, at: { new: 1 } }, l).length, 2);
});

test('رحلة الطلب: الطاولة تدفع أول، والتوصيل ما يطلع قبل ما تتحدد أجرته', () => {
  const form = { type: 'table', table: 3, name: 'نور' }, items = [{ id: 'hot_matcha_latte', qty: 1 }], mk = (o = {}) => F.create({ items, form: { ...form, ...o }, ref: 'T1003' }, { token: 't' });
  let o = mk(); for (const [a, s] of [['accept', 'pay'], ['paid', 'making'], ['ready', 'ready'], ['done', 'done']]) { o = F.act(o, a); assert.equal(o.status, s); } assert.equal(o.how, 'call');
  o = F.act(mk({ type: 'delivery', phone: '07701234567', address: 'الزهور' }), 'accept', {}, { who: 'علاء' }); assert.throws(() => F.act(o, 'ready'), /أجرة التوصيل/); assert.match(F.reply(o), /دزلنا موقعك/);
  const g = F.act(o, 'fee', { gift: true }, { who: 'علاء' }); assert.match(F.reply(g), /هدية منا إلك\*\n\*الكلي: 5,500/); assert.equal(F.forCustomer(g).fee.by, undefined); assert.equal(F.forCustomer(g).by, undefined);
  const p = F.act(o, 'fee', { amount: 3000 }); assert.equal(F.total(p), 8500); assert.equal(F.act(p, 'ready').how, 'road'); assert.match(F.replyLink(p), /^https:\/\/wa\.me\/9647701234567\?text=/);
  assert.throws(() => F.act(o, 'cancel'), F.FlowError); assert.throws(() => F.create({ items: [...items, { id: 'gone' }], form }), /المنيو تحدّث/); assert.throws(() => F.act(mk(), 'fee', { gift: true }), F.FlowError);
  assert.equal(mk({ type: 'delivery', phone: '07701234567', address: 'الزهور' }).fee.mode, 'ask'); assert.equal(F.create({ items: [{ id: 'americano', qty: 5 }], form: { type: 'delivery', name: 'نور', phone: '07701234567', address: 'الزهور' } }).fee.mode, 'free');
});

test('الدفع: كاش أو تحويل للتوصيل بس، والتحويل ينتظر الأجرة وبعدها المبلغ', () => {
  const items = [{ id: 'hot_matcha_latte', qty: 1 }], form = { type: 'delivery', name: 'نور', phone: '07701234567', address: 'حي الزهور', pay: 'transfer' }, acct = { label: 'زين كاش', number: '07700000000', name: 'المحل' };
  const mk = (o = {}) => F.create({ items, form: { ...form, ...o }, ref: 'T1003' }, { token: 't' });
  assert.deepEqual([mk().pay, mk({ pay: 'cash' }).pay, mk({ pay: undefined }).pay, mk({ pay: 'x' }).pay, mk({ type: 'pickup' }).pay, mk({ type: 'table', table: 2 }).pay], ['transfer', 'cash', 'cash', 'cash', 'cash', 'counter']);
  assert.equal(F.act(mk({ pay: 'cash' }), 'accept').status, 'making');
  let o = F.act(mk(), 'accept'); assert.equal(o.status, 'pay'); assert.throws(() => F.act(o, 'paid'), /أجرة التوصيل/); assert.equal(F.forCustomer(o, acct).transfer, undefined);
  o = F.act(o, 'fee', { amount: 3000 }); assert.deepEqual(F.forCustomer(o, acct).transfer, acct); assert.equal(F.forCustomer(o).transfer, undefined);
  assert.match(F.reply(o, acct), /\*الكلي: 8,500 د\.ع\* تحويل على حساب المحل[^]*زين كاش: \*07700000000\*\nباسم: المحل/); assert.ok(!F.reply(o, acct).includes('كاش عند الاستلام'));
  const c = F.act(o, 'cash'); assert.equal(c.pay, 'cash'); assert.equal(c.status, 'making'); assert.equal(o.pay, 'transfer'); assert.throws(() => F.act(c, 'cash'), F.FlowError);
  o = F.act(o, 'paid'); assert.equal(o.status, 'making'); assert.throws(() => F.act(o, 'fee', { amount: 1000 }), /واصل تحويل/); assert.equal(F.forCustomer(o, acct).transfer, undefined);
  assert.match(F.reply(F.act(o, 'ready')), /واصلنا بالتحويل، ما عليك شي/);
  const cart = [O.cleanLine(items[0])], ref = { ref: 'A1' }; assert.match(O.waText(cart, form, ref), /الدفع: \*تحويل على حساب المحل\*/); assert.match(O.waText(cart, { ...form, pay: 'cash' }, ref), /الدفع: كاش عند الاستلام/); assert.match(O.waText(cart, { ...form, type: 'pickup' }, ref), /الدفع: كاش عند الاستلام/);
});

test('كل مكوّن إله لون، والكلام فوقه واضح', () => {
  for (const [k, i] of Object.entries(ING)) { assert.match(i.c, /^#[0-9a-f]{6}$/, k); assert.ok(contrast(i.c, inkOn(i.c)) >= 4.5, k); }
  for (const d of ITEMS) { assert.ok(contrast(d.tint, inkOn(d.tint)) >= 4.5, d.id); assert.ok(contrast(dusk(d.tint), CREAM) >= 7, d.id); }
});

test('الخيارات: 3 مستويات سكر و6 إضافات بأسعار شاشة المحل، والاكسترا لأربع مشاريب بس', () => {
  assert.deepEqual(SUGARS.map((s) => s.id), ['normal', 'less', 'none']);
  assert.deepEqual(Object.fromEntries(EXTRAS.map((e) => [e.id, e.price])), { coconut: 1000, bobo: 1000, bubble: 1000, sago: 1000, espresso: 1000, protein: 2000 });
  assert.deepEqual(Object.fromEntries(DRINKS.filter((d) => d.xl).map((d) => [d.id, d.xl])), { yellow_peach_four_seasons: 6500, mango_sago: 7500, bubble_milk_tea: 6500, hot_bubble_milk_tea: 6500 });
});

test('الإضافة الموجودة أصلاً بالمشروب تنكتب زيادة، والممنوعة تنشال', () => {
  const bubble = EXTRAS.find((e) => e.id === 'bubble');
  assert.equal(extraName(bubble, byId.bubble_latte, 'ar'), 'زيادة بوبل كراميل');
  assert.equal(extraName(bubble, byId.americano, 'ar'), 'بوبل كراميل');
  const d = byId.americano; d.no = ['sago'];
  try { assert.deepEqual(O.cleanLine({ id: 'americano', extras: ['sago', 'bubble'], qty: 1 }).extras, ['bubble']); assert.equal(extrasOf(d).length, 5); } finally { delete d.no; }
});
test('قسم المشاريب رف واحد: الـ 44 كلهم ينوصلون بالسحب (36 مكان، 8 منهم بارد وساخن)، وكل صنف مشاريبه جنب بعضها', () => {
  for (const c of catsOf('drinks')) { const l = shelfOf(c.id), at = l.flatMap((d, i) => (secOf(d) === c.id ? [i] : [])); assert.equal(l.length, 36); assert.equal(new Set(l.flatMap((d) => [d.id, d.twin ?? d.id])).size, DRINKS.length); assert.equal(at.length, inCat(c.id).length); assert.equal(at.at(-1) - at[0], at.length - 1, c.id); }
});
test('قسم الحلويات رف واحد: كل الأصناف وكل النكهات تطلع بالسحب، من أي قسم تفتحه', () => {
  const all = catsOf('sweets').flatMap((c) => inCat(c.id)).reduce((n, d) => n + (d.opts?.faces ? d.opts.list.length : 1), 0);
  for (const c of catsOf('sweets')) { const l = shelfOf(c.id); assert.equal(l.length, all, c.id); assert.ok(l.some((d) => d.cat === c.id)); assert.equal(new Set(l.map((d) => d.key ?? d.id)).size, all); }
  assert.equal(all, 18);
});

test('مشاريب البوبل الحارة بالكوب الكبير، والحجم الكبير جداً يطلع بكوبه الخاص', async () => {
  const { default: CUPS } = await import('../js/cups.js'); const { readFileSync } = await import('node:fs'); const has = (k, id) => existsSync(new URL(`../img/${k}/${id}.webp`, import.meta.url));
  for (const id of ['hot_caramel_bubble_milk', 'hot_caramel_bubble_coffee']) assert.equal(CUPS[id].q, CUPS.hot_bubble_milk_tea.q, `${id}: نفس شكل الكوب الكبير، مو كوب القهوة`);
  const own = DRINKS.filter((d) => d.xlImg); assert.ok(own.some((d) => d.id === 'hot_bubble_milk_tea'));
  for (const d of own) {
    assert.ok(d.xl > d.price, d.id); assert.ok(CUPS[d.xlImg], d.xlImg); for (const k of ['c', 't', 'k']) assert.ok(has(k, d.xlImg), `img/${k}/${d.xlImg}`);
    assert.equal(pic(sized(d, 'xl')), d.xlImg); assert.equal(pic(sized(d, 'big')), d.id); assert.equal(sized(d, 'xl').id, d.id, 'المشروب نفسه يبقى بالطلب');
  }
  const plain = byId.mango_sago; assert.equal(sized(plain, 'xl'), plain);
  assert.match(readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), /thumb\(shown\(l\)\)/, 'السلة تعرض كوب الحجم المختار');
});
