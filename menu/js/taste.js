// الاقتراحات: شنو يناسب المزاج، وشنو يجرّب الزبون بعد هذا الكوب، وشنو إضافة تطيب وياه.
// كلها ذوق ومكونات حقيقية من data.js. ماكو أرقام مبيعات ولا «باقي قليل».
import { byId, DRINKS } from './data.js';

export const MOODS = [
  { id: 'fresh', c: '#c3d32f', d: ['mint_lemon_jasmine_tea', 'passion_fruit_jasmine_tea', 'lemon_mint_yogurt', 'pomegranate_lemon_tea', 'lemon_smoothie', 'lemon_jasmine_green_tea'] },
  { id: 'fruity', c: '#fbb829', d: ['mango_strawberry_milk', 'strawberry_sago', 'mango_smoothie', 'mango_sago', 'yellow_peach_four_seasons', 'strawberry_smoothie'] },
  { id: 'coffee', c: '#b8763f', d: ['caramel_bubble_coffee', 'spanish_latte', 'bubble_latte', 'chocolate_latte', 'americano', 'hot_spanish_latte'] },
  { id: 'sweet', c: '#e2ae6c', d: ['caramel_bubble_milk', 'pistachio_milkshake', 'chocolate_smoothie', 'banana_dragonfruit_milkshake', 'bubble_milk_tea', 'hot_chocolate'] },
  { id: 'matcha', c: '#a9c65a', d: ['strawberry_matcha', 'matcha_latte', 'matcha_chocolate', 'hot_matcha_latte'] },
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
  hot_matcha_latte: 'strawberry_matcha', hot_bubble_latte: 'hot_caramel_bubble_coffee', hot_espresso: 'spanish_latte', hot_chocolate_latte: 'chocolate_smoothie', hot_spanish_latte: 'caramel_bubble_coffee', hot_americano: 'hot_spanish_latte', hot_caramel_bubble_milk: 'corn_milk', hot_caramel_bubble_coffee: 'bubble_latte', hot_bubble_milk_tea: 'bubble_milk_tea',
  black_tea: 'caramel_ginger_milk_tea', golden_flower_tea: 'mint_lemon_jasmine_tea', hot_chocolate: 'matcha_chocolate', corn_milk: 'hot_caramel_bubble_milk', caramel_ginger_milk_tea: 'hot_chocolate',
};
const ok = (id) => byId[id] && !byId[id].soldOut;
export const nextOf = (d) => byId[ok(NEXT[d.id]) ? NEXT[d.id] : DRINKS.find((x) => x.cat !== d.cat && ok(x.id)).id];

/** ثلاث أكواب للمزاج، والصفحة تتبدل ويا كل ضغطة على «غيرهم» */
export function forMood(id, page = 0) { const l = MOODS.find((m) => m.id === id).d.filter(ok); return Array.from({ length: Math.min(3, l.length) }, (_, i) => byId[l[(page * 3 + i) % l.length]]); }

/** اقتراحات السلة: اللي يطيب ويا آخر اللي انضاف، وما يتكرر اللي موجود بالسلة */
export function forCart(cart, n = 3) {
  const has = new Set(cart.map((l) => l.id)), out = []; const add = (id) => { if (out.length < n && ok(id) && !has.has(id)) { has.add(id); out.push(byId[id]); } };
  for (const l of [...cart].reverse()) add(NEXT[l.id]); for (const l of [...cart].reverse()) add(NEXT[NEXT[l.id]]); for (const m of MOODS) add(m.d[0]); return out;
}
