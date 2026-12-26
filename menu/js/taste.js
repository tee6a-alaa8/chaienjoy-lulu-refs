// الاقتراحات: شنو يناسب المزاج، وشنو يجرّب الزبون بعد هذا الكوب، وشنو إضافة تطيب وياه.
// كلها ذوق ومكونات حقيقية من data.js. ماكو أرقام مبيعات ولا «باقي قليل».
import { byId, byKey, keyOf, facesOf, secOf, tempOf, DRINKS, FOOD, ITEMS } from './data.js';

export const MOODS = [
  // نفس الأصناف اللي عليها best بـ data.js، بترتيب يبيّن كل مرة ثلاث أصناف مختلفة
  { id: 'best', c: '#e0a45c', d: ['caramel_bubble_coffee', 'mango_sago', 'mint_lemon_jasmine_tea', 'matcha_latte', 'strawberry_smoothie', 'caramel_bubble_milk', 'bubble_latte', 'strawberry_sago', 'lemon_jasmine_green_tea', 'chocolate_latte', 'mango_smoothie', 'oreo_protein', 'strawberry_protein'] },
  { id: 'fresh', c: '#c3d32f', d: ['mint_lemon_jasmine_tea', 'passion_fruit_jasmine_tea', 'lemon_mint_yogurt', 'pomegranate_lemon_tea', 'lemon_smoothie', 'lemon_jasmine_green_tea'] },
  { id: 'fruity', c: '#fbb829', d: ['mango_strawberry_milk', 'strawberry_sago', 'mango_smoothie', 'mango_sago', 'yellow_peach_four_seasons', 'strawberry_smoothie'] },
  { id: 'coffee', c: '#b8763f', d: ['caramel_bubble_coffee', 'spanish_latte', 'bubble_latte', 'chocolate_latte', 'americano', 'hot_espresso'] },
  { id: 'sweet', c: '#e2ae6c', d: ['caramel_bubble_milk', 'pistachio_milkshake', 'chocolate_smoothie', 'banana_dragonfruit_milkshake', 'bubble_milk_tea', 'hot_chocolate'] },
  { id: 'matcha', c: '#a9c65a', d: ['strawberry_matcha', 'matcha_latte', 'matcha_chocolate'] },
  { id: 'hungry', c: '#e39a5c', d: ['dumpling_beef', 'dumpling_chicken', 'pizza_cookie'] },
  { id: 'dessert', c: '#d6a06e', d: ['london_cake', 'san_sebastian', 'cheesecake_pistachio', 'butter_cookies:red', 'blueberry_cake', 'layer_cake:lotus', 'matilda_cake', 'chinese_cake', 'cheesecake_chocolate', 'lazy_cake'] },
  { id: 'warm', c: '#dca266', d: ['caramel_ginger_milk_tea', 'hot_chocolate', 'corn_milk', 'hot_caramel_bubble_milk', 'golden_flower_tea', 'hot_bubble_milk_tea'] },
];

/** الكوب اللي ينقترح بعد هذا، من صنف ثاني حتى الزبون يكتشف شي جديد */
export const NEXT = {
  passion_fruit_jasmine_tea: 'mango_sago', pomegranate_lemon_tea: 'strawberry_smoothie', mint_lemon_jasmine_tea: 'lemon_mint_yogurt', lemon_jasmine_green_tea: 'lemon_smoothie', lemon_black_tea: 'bubble_milk_tea', yellow_peach_four_seasons: 'yellow_peach_smoothie',
  strawberry_matcha: 'caramel_bubble_coffee', matcha_chocolate: 'matcha_latte', mango_strawberry_milk: 'strawberry_sago', lemon_mint_yogurt: 'mint_lemon_jasmine_tea',
  mango_smoothie: 'mango_sago', strawberry_smoothie: 'strawberry_matcha', chocolate_smoothie: 'chocolate_latte', yellow_peach_smoothie: 'yellow_peach_four_seasons', lemon_smoothie: 'passion_fruit_jasmine_tea', apricot_smoothie: 'mango_strawberry_milk',
  banana_dragonfruit_milkshake: 'strawberry_sago', pistachio_milkshake: 'spanish_latte', strawberry_sago: 'strawberry_matcha', mango_sago: 'mango_strawberry_milk',
  matcha_latte: 'strawberry_matcha', bubble_latte: 'caramel_bubble_coffee', spanish_latte: 'caramel_bubble_milk', americano: 'bubble_latte', chocolate_latte: 'matcha_chocolate',
  caramel_bubble_milk: 'bubble_latte', caramel_bubble_coffee: 'strawberry_matcha', bubble_milk_tea: 'caramel_ginger_milk_tea', strawberry_protein: 'strawberry_smoothie', oreo_protein: 'chocolate_smoothie',
  hot_matcha_latte: 'strawberry_matcha', hot_bubble_latte: 'hot_caramel_bubble_coffee', hot_espresso: 'spanish_latte', hot_chocolate_latte: 'chocolate_smoothie', hot_spanish_latte: 'caramel_bubble_coffee', hot_americano: 'hot_spanish_latte', hot_caramel_bubble_milk: 'corn_milk', hot_caramel_bubble_coffee: 'bubble_latte', hot_bubble_milk_tea: 'hot_caramel_bubble_milk',
  black_tea: 'caramel_ginger_milk_tea', golden_flower_tea: 'mint_lemon_jasmine_tea', hot_chocolate: 'matcha_chocolate', corn_milk: 'caramel_ginger_milk_tea', caramel_ginger_milk_tea: 'hot_chocolate',
};
/** شنو يطيب ويا هذا الكوب من الأكل. النعناع والمانجو والزنجبيل ويا الدامبلنغ من منشورات المحل نفسه */
export const PAIR = {
  passion_fruit_jasmine_tea: 'chinese_cake', pomegranate_lemon_tea: 'cheesecake_pistachio', mint_lemon_jasmine_tea: 'dumpling_beef', lemon_jasmine_green_tea: 'dumpling_chicken', lemon_black_tea: 'dumpling_beef', yellow_peach_four_seasons: 'chinese_cake',
  strawberry_matcha: 'cheesecake_pistachio', matcha_chocolate: 'layer_cake:pistachio', mango_strawberry_milk: 'chinese_cake', lemon_mint_yogurt: 'dumpling_beef',
  mango_smoothie: 'dumpling_chicken', strawberry_smoothie: 'blueberry_cake', chocolate_smoothie: 'butter_cookies:double', yellow_peach_smoothie: 'chinese_cake', lemon_smoothie: 'dumpling_chicken', apricot_smoothie: 'cheesecake_lotus',
  banana_dragonfruit_milkshake: 'pizza_cookie', pistachio_milkshake: 'layer_cake:pistachio', strawberry_sago: 'blueberry_cake', mango_sago: 'dumpling_chicken',
  matcha_latte: 'cheesecake_pistachio', bubble_latte: 'cheesecake_lotus', spanish_latte: 'london_cake', americano: 'matilda_cake', chocolate_latte: 'pizza_cookie',
  caramel_bubble_milk: 'layer_cake:lotus', caramel_bubble_coffee: 'lazy_cake', bubble_milk_tea: 'chinese_cake', strawberry_protein: 'butter_cookies:red', oreo_protein: 'layer_cake:cloud',
  hot_matcha_latte: 'layer_cake:cloud', hot_bubble_latte: 'cheesecake_lotus', hot_espresso: 'san_sebastian', hot_chocolate_latte: 'butter_cookies:ny', hot_spanish_latte: 'london_cake', hot_americano: 'chocolate_cake', hot_caramel_bubble_milk: 'layer_cake:lotus', hot_caramel_bubble_coffee: 'lazy_cake', hot_bubble_milk_tea: 'chinese_cake',
  black_tea: 'chinese_cake', golden_flower_tea: 'dumpling_chicken', hot_chocolate: 'butter_cookies:double', corn_milk: 'pizza_cookie', caramel_ginger_milk_tea: 'dumpling_beef',
  // ومن الأكل للكوب
  london_cake: 'spanish_latte', matilda_cake: 'americano', chocolate_cake: 'americano', blueberry_cake: 'strawberry_matcha', lazy_cake: 'caramel_bubble_coffee', chinese_cake: 'black_tea',
  san_sebastian: 'spanish_latte', cheesecake_pistachio: 'matcha_latte', cheesecake_chocolate: 'hot_espresso', cheesecake_lotus: 'bubble_latte', 'layer_cake:chocolate': 'chocolate_latte', 'layer_cake:cloud': 'matcha_latte', 'layer_cake:lotus': 'caramel_bubble_milk', 'layer_cake:pistachio': 'pistachio_milkshake',
  pizza_cookie: 'spanish_latte', 'butter_cookies:double': 'hot_chocolate', 'butter_cookies:red': 'spanish_latte', 'butter_cookies:ny': 'matcha_latte', dumpling_beef: 'mint_lemon_jasmine_tea', dumpling_chicken: 'mango_smoothie',
};
/** صحن ثاني بحشوة ثانية، حتى ما تصير حرب على آخر وحدة */
const TWIN = { dumpling_beef: 'dumpling_chicken', dumpling_chicken: 'dumpling_beef' };
const ok = (k) => byKey[k] && !byKey[k].soldOut;
/** مفتاح الوجه المعروض: الصنف اللي إله نكهات، بدون اختيار ينحسب بأول نكهة */
const at = (d) => keyOf(d.key ? d : facesOf(d)[0]);
/** بدائل لصنف خلص: نفس القسم والحرارة، وأقرب طعم وسعر. ترجع مفاتيح أوجه: butter_cookies:red */
export function swapsFor(l, n = 3) {
  const d = byId[l.id], me = at({ ...d, ...(d.opts?.faces && l.pick && { key: `${l.id}:${l.pick}` }) }), mine = byKey[me], side = d.food ?? 'drinks';
  const rank = (x) => (x.id === d.id ? 60 : 0) + (secOf(x) === secOf(d) ? 40 : 0) + (tempOf(x) === tempOf(d) ? 15 : 0) + 8 * x.parts.filter((p) => mine.parts.includes(p)).length - Math.abs(x.price - d.price) / 200;
  return ITEMS.filter((x) => (x.food ?? 'drinks') === side && !(x.id === d.id && !x.opts?.faces) && !x.mini).flatMap(facesOf).filter((x) => keyOf(x) !== me && !x.soldOut).map((x, i) => [rank(x), i, x]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, n).map((r) => r[2]);
}

/** يطيب ويا: من المشروب للأكل، ومن الأكل للمشروب. خلص اليوم؟ ينقترح غيره من نفس الجهة */
export const pairOf = (d) => byKey[ok(PAIR[at(d)]) ? PAIR[at(d)] : (d.food ? DRINKS : FOOD).find((x) => ok(x.id))?.id];

/** ثلاث اقتراحات للمزاج، والصفحة تتبدل ويا كل ضغطة على «غيرهم» */
export function forMood(id, page = 0) { const l = MOODS.find((m) => m.id === id).d.filter(ok); return Array.from({ length: Math.min(3, l.length) }, (_, i) => byKey[l[(page * 3 + i) % l.length]]); }

/** اقتراحات السلة: اللي يطيب ويا آخر اللي انضاف، وما يتكرر اللي موجود بالسلة */
export function forCart(cart, n = 3) {
  const has = new Set(cart.flatMap((l) => [l.id, byId[l.id].twin])), out = [], of = (l) => PAIR[at({ ...byId[l.id], ...(byId[l.id].opts?.faces && { key: `${l.id}:${l.pick}` }) })]; const add = (k) => { const d = byKey[k], id = d?.id; if (out.length < n && ok(k) && !has.has(id)) { has.add(id); out.push(d); } };
  const last = [...cart].reverse(); for (const l of last.slice(0, 2)) add(of(l)); for (const l of last) if (TWIN[l.id]) add(TWIN[l.id]); if (!last.some((l) => byId[l.id].food === 'dumplings')) add('dumpling_beef'); for (const l of last) add(NEXT[l.id]); for (const l of [...cart].reverse()) add(NEXT[NEXT[l.id]]); for (const m of MOODS) add(m.d[0]); return out;
}
