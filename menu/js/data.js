// بيانات المنيو: الأقسام والأسماء والأسعار نفس المنيو السابق وشاشات المحل.
// حتى تغيّر سعر: عدّل price (الحجم الكبير) أو xl (الاكسترا). خلص المشروب اليوم؟ ضيف soldOut: true

export const SHOP = {
  wa: '9647775997700',
  phone: '0777 599 7700',
  instagram: 'chaienjoy_mosul',
  map: 'https://maps.app.goo.gl/XVxUKbdBfa3AGNrH6',
  freeFrom: 5, // من 5 أكواب التوصيل مجاني
};

export const DEPTS = [
  { id: 'drinks', ar: 'المشاريب', en: 'Drinks', ku: 'خواردنەوەکان' },
  { id: 'sweets', ar: 'الحلويات', en: 'Sweets', ku: 'شیرینی' },
  { id: 'dumplings', ar: 'الدامبلنغ', en: 'Dumplings', ku: 'دەمپلینگ' },
];

export const CATS = [
  { id: 'fruit_tea', ar: 'شاي الفواكه', en: 'Fruit tea', ku: 'چایی میوە' },
  { id: 'fresh_milk', ar: 'فريش ميلك', en: 'Fresh milk', ku: 'فرێش میلک' },
  { id: 'smoothie', ar: 'سموذي', en: 'Smoothie', ku: 'سموزی' },
  { id: 'milkshake', ar: 'ميلك شيك', en: 'Milkshake', ku: 'میلک شەیک' },
  { id: 'sago', ar: 'ساغو', en: 'Fresh sago', ku: 'ساگۆ' },
  { id: 'coffee', ar: 'قهوة ولاتيه', en: 'Coffee', ku: 'قاوە و لاتێ' },
  { id: 'bubble_milk', ar: 'بوبل ميلك', en: 'Bubble milk', ku: 'بەبڵ میلک' },
  { id: 'protein', ar: 'بروتين', en: 'Protein shake', ku: 'پڕۆتین' },
  { id: 'hot', ar: 'المشروبات الساخنة', en: 'Hot drinks', ku: 'خواردنەوە گەرمەکان' },
];

// تقسيم الساخن مثل شاشة المحل
export const HOT_GROUPS = [
  { id: 'coffee', ar: 'قهوة', en: 'Coffee', ku: 'قاوە' },
  { id: 'bubble', ar: 'بوبل ميلك', en: 'Bubble milk', ku: 'بەبڵ میلک' },
  { id: 'tea', ar: 'شاي', en: 'Hot tea', ku: 'چای' },
  { id: 'milk', ar: 'حليب خاص', en: 'Special milk', ku: 'شیری تایبەت' },
];

export const EXTRAS = [
  { id: 'coconut', ar: 'جوز الهند', en: 'Coconut', ku: 'ناریل', price: 1000 },
  { id: 'bobo', ar: 'بوبو بوبس', en: 'Bobo pops', ku: 'بۆبۆ پۆپس', price: 1000 },
  { id: 'bubble', ar: 'بوبل (لؤلؤ)', en: 'Bubble', ku: 'بەبڵ (مرواری)', price: 1000 },
  { id: 'sago', ar: 'ساغو', en: 'Sago', ku: 'ساگۆ', price: 1000 },
  { id: 'espresso', ar: 'إسبريسو', en: 'Espresso', ku: 'ئێسپرێسۆ', price: 1000 },
  { id: 'protein', ar: 'بروتين', en: 'Protein', ku: 'پڕۆتین', price: 2000 },
];

// بقسم البروتين: «بروتين» الإضافي يصير «بروتين بلس»، وينضاف وياه الجوز
export const PROTEIN_PLUS = { ar: 'بروتين بلس ويا جوز', en: 'Protein Plus with walnuts', ku: 'پڕۆتین پلەس لەگەڵ گوێز' };

export const SUGARS = [
  { id: 'normal', ar: 'سكر اعتيادي', en: 'Regular sugar', ku: 'شەکری ئاسایی' },
  { id: 'less', ar: 'سكر قليل', en: 'Less sugar', ku: 'شەکری کەم' },
  { id: 'none', ar: 'بدون سكر', en: 'No sugar', ku: 'بێ شەکر' },
];

export const SIZES = [
  { id: 'big', ar: 'كبير', en: 'Large', ku: 'گەورە' },
  { id: 'xl', ar: 'اكسترا', en: 'Extra', ku: 'ئێکسترا' },
];

// المكونات: a = تنبيه (milk حليب، nuts مكسرات)، c = لون الخلفية من يطلع المكوّن
export const ING = {
  ice: { ar: 'ثلج', en: 'Ice', ku: 'سەهۆڵ', c: '#2f8fb8' },
  jasmine: { ar: 'شاي الياسمين', en: 'Jasmine tea', ku: 'چایی یاسەمین', c: '#dfe6a0' },
  tea: { ar: 'شاي', en: 'Tea', ku: 'چا', c: '#ab4f18' },
  blackTea: { ar: 'شاي أسود', en: 'Black tea', ku: 'چایی ڕەش', c: '#8c3a14' },
  goldenFlower: { ar: 'الزهرة الذهبية', en: 'Golden flower', ku: 'گوڵی زێڕین', c: '#f2b705' },
  passion: { ar: 'باشن فروت', en: 'Passion fruit', ku: 'پاشن فروت', c: '#8d2f6b' },
  pomegranate: { ar: 'رمان', en: 'Pomegranate', ku: 'هەنار', c: '#b3122f' },
  lemon: { ar: 'ليمون', en: 'Lemon', ku: 'لیمۆ', c: '#f7d716' },
  mint: { ar: 'نعناع', en: 'Mint', ku: 'نەعنا', c: '#23803f' },
  peach: { ar: 'خوخ', en: 'Peach', ku: 'خۆخ', c: '#ff8a4c' },
  apricot: { ar: 'مشمش', en: 'Apricot', ku: 'ئاڵوچە', c: '#ffab3d' },
  strawberry: { ar: 'فراولة', en: 'Strawberry', ku: 'فراولە', c: '#d3182f' },
  mango: { ar: 'مانجو', en: 'Mango', ku: 'مانگۆ', c: '#ffb01f' },
  banana: { ar: 'موز', en: 'Banana', ku: 'مۆز', c: '#ffdc4a' },
  dragon: { ar: 'دراكون فروت', en: 'Dragon fruit', ku: 'دراگۆن فروت', c: '#c71f6b' },
  pistachio: { ar: 'فستق', en: 'Pistachio', ku: 'فستق', c: '#a9bf4f', a: 'nuts' },
  matcha: { ar: 'ماتشا', en: 'Matcha', ku: 'ماچا', c: '#6f9a1f' },
  chocolate: { ar: 'شوكولاتة', en: 'Chocolate', ku: 'شۆکۆلاتە', c: '#5a2c1a' },
  milk: { ar: 'حليب', en: 'Milk', ku: 'شیر', c: '#f3e9d6', a: 'milk' },
  yogurt: { ar: 'لبن', en: 'Yogurt', ku: 'ماست', c: '#f1f0e2', a: 'milk' },
  espresso: { ar: 'إسبريسو', en: 'Espresso', ku: 'ئێسپرێسۆ', c: '#4a2413' },
  coffee: { ar: 'قهوة', en: 'Coffee', ku: 'قاوە', c: '#6b3a1e' },
  caramel: { ar: 'كراميل', en: 'Caramel', ku: 'کارامیل', c: '#d98324' },
  bubble: { ar: 'بوبل', en: 'Bubble', ku: 'بەبڵ', c: '#3b1d14' },
  bobo: { ar: 'بوبو بوبس', en: 'Bobo pops', ku: 'بۆبۆ پۆپس', c: '#ff6f61' },
  sago: { ar: 'ساغو', en: 'Sago', ku: 'ساگۆ', c: '#efe3cf' },
  protein: { ar: 'بروتين', en: 'Protein', ku: 'پڕۆتین', c: '#e9c9a4', a: 'milk' },
  oreo: { ar: 'أوريو', en: 'Oreo', ku: 'ئۆرێۆ', c: '#26262b' },
  walnut: { ar: 'جوز', en: 'Walnuts', ku: 'گوێز', c: '#94592c', a: 'nuts' },
  corn: { ar: 'ذرة', en: 'Corn', ku: 'گەنمەشامی', c: '#ffc72c' },
  ginger: { ar: 'زنجبيل', en: 'Ginger', ku: 'زەنجەفیل', c: '#dba24a' },
};

// parts: المكونات من فوك لجوه، وتطلع للزبون بنفس الترتيب.
// إضافة ما تصير على مشروب معين؟ ضيف بآخر سطره مثلاً { no: ['coconut'] } وتختفي من خياراته
const p = (id, ar, en, ku, price, cat, tint, parts, o = {}) => ({ id, ar, en, ku, price, cat, tint, parts, ...o });

export const DRINKS = [
  p('passion_fruit_jasmine_tea', 'شاي الباشن فروت والياسمين', 'Passion Fruit Jasmine Tea', 'چایی پاشن فروت و یاسەمین', 6000, 'fruit_tea', '#f0a92e', ['ice', 'passion', 'lemon', 'jasmine']),
  p('pomegranate_lemon_tea', 'شاي الرمان والليمون', 'Pomegranate Lemon Tea', 'چایی هەنار و لیمۆ', 5500, 'fruit_tea', '#d32f3f', ['ice', 'lemon', 'tea', 'pomegranate']),
  p('mint_lemon_jasmine_tea', 'شاي الياسمين والليمون بالنعناع', 'Mint Lemon Jasmine Tea', 'چایی یاسەمین و لیمۆ و نەعنا', 5000, 'fruit_tea', '#c3d32f', ['ice', 'mint', 'lemon', 'jasmine'], { isNew: true }),
  p('lemon_jasmine_green_tea', 'شاي الياسمين والليمون', 'Lemon Jasmine Green Tea', 'چایی سەوزی یاسەمین و لیمۆ', 5000, 'fruit_tea', '#eac433', ['ice', 'lemon', 'jasmine']),
  p('lemon_black_tea', 'شاي أسود بالليمون', 'Lemon Black Tea', 'چایی ڕەش بە لیمۆ', 5500, 'fruit_tea', '#c9713c', ['ice', 'lemon', 'blackTea']),
  p('yellow_peach_four_seasons', 'ربيع الخوخ', 'Yellow Peach Tea', 'چایی خۆخی زەرد', 5500, 'fruit_tea', '#f36a2c', ['ice', 'tea', 'peach'], { xl: 6500 }),

  p('strawberry_matcha', 'ماتشا الفراولة', 'Strawberry Matcha', 'ماچای فراولە', 6500, 'fresh_milk', '#a9c65a', ['ice', 'matcha', 'milk', 'strawberry']),
  p('matcha_chocolate', 'شوكولاتة ماتشا', 'Matcha Chocolate', 'شۆکۆلاتەی ماچا', 5500, 'fresh_milk', '#8fae4a', ['ice', 'matcha', 'milk', 'chocolate']),
  p('mango_strawberry_milk', 'مانجو و فراولة بالحليب', 'Mango Strawberry Milk', 'مانگۆ و فراولە بە شیر', 6500, 'fresh_milk', '#f9b233', ['ice', 'milk', 'mango', 'strawberry']),
  p('lemon_mint_yogurt', 'ليمون و نعناع باللبن', 'Lemon Mint Yogurt', 'لیمۆ و نەعنا بە ماست', 5500, 'fresh_milk', '#cfdf8e', ['ice', 'mint', 'lemon', 'yogurt']),

  p('mango_smoothie', 'سموذي المانجو', 'Mango Smoothie', 'سموزی مانگۆ', 5500, 'smoothie', '#fbb829', ['ice', 'mango', 'bobo']),
  p('strawberry_smoothie', 'سموذي الفراولة', 'Strawberry Smoothie', 'سموزی فراولە', 5500, 'smoothie', '#f28a90', ['ice', 'strawberry']),
  p('chocolate_smoothie', 'سموذي الشوكولاتة', 'Chocolate Smoothie', 'سموزی شۆکۆلاتە', 5500, 'smoothie', '#b98468', ['ice', 'chocolate']),
  p('yellow_peach_smoothie', 'سموذي الخوخ', 'Yellow Peach Smoothie', 'سموزی خۆخی زەرد', 5500, 'smoothie', '#fb9a62', ['ice', 'peach', 'bobo']),
  p('lemon_smoothie', 'سموذي الليمون', 'Lemon Smoothie', 'سموزی لیمۆ', 5500, 'smoothie', '#f0d94a', ['ice', 'lemon', 'bobo']),
  p('apricot_smoothie', 'سموذي المشمش', 'Apricot Smoothie', 'سموزی ئاڵوچە', 5500, 'smoothie', '#f9bd4e', ['ice', 'apricot']),

  p('banana_dragonfruit_milkshake', 'ميلك شيك الموز', 'Banana Milkshake', 'میلک شەیکی مۆز', 5500, 'milkshake', '#f39bb4', ['banana', 'milk', 'dragon']),
  p('pistachio_milkshake', 'ميلك شيك الفستق', 'Pistachio Milkshake', 'میلک شەیکی فستق', 6500, 'milkshake', '#b9cc6d', ['milk', 'pistachio']),

  p('strawberry_sago', 'ساغو الفراولة', 'Strawberry Sago', 'ساگۆی فراولە', 6500, 'sago', '#f58d8d', ['ice', 'strawberry', 'milk', 'sago']),
  p('mango_sago', 'ساغو المانجو', 'Mango Sago', 'ساگۆی مانگۆ', 6500, 'sago', '#fbb545', ['ice', 'mango', 'milk', 'sago'], { xl: 7500 }),

  p('matcha_latte', 'لاتيه ماتشا', 'Matcha Latte', 'لاتێی ماچا', 5500, 'coffee', '#a3bd57', ['ice', 'matcha', 'milk']),
  p('bubble_latte', 'لاتيه ببل', 'Bubble Latte', 'لاتێی بەبڵ', 5500, 'coffee', '#cf9c6c', ['ice', 'espresso', 'milk', 'bubble'], { isNew: true }),
  p('spanish_latte', 'سبانيش لاتيه', 'Spanish Latte', 'سپانیش لاتێ', 5000, 'coffee', '#d2ab84', ['ice', 'espresso', 'milk']),
  p('americano', 'أمريكانو', 'Americano', 'ئەمریکانۆ', 4000, 'coffee', '#c4956a', ['ice', 'espresso']),
  p('chocolate_latte', 'لاتيه الشوكولاتة', 'Chocolate Latte', 'لاتێی شۆکۆلاتە', 5500, 'coffee', '#bd8a6a', ['ice', 'espresso', 'milk', 'chocolate']),

  p('caramel_bubble_milk', 'بوبل كراميل بالحليب', 'Caramel Bubble Milk', 'بەبڵ کاراملی بە شیر', 5500, 'bubble_milk', '#e2ae6c', ['ice', 'milk', 'caramel', 'bubble']),
  p('caramel_bubble_coffee', 'بوبل كراميل بالقهوة', 'Caramel Bubble Coffee', 'بەبڵ کاراملی بە قاوە', 6500, 'bubble_milk', '#d08f54', ['ice', 'coffee', 'milk', 'caramel', 'bubble'], { best: true }),
  p('bubble_milk_tea', 'شاي حليب بالبوبل', 'Bubble Milk Tea', 'چایی شیر بە بەبڵ', 5500, 'bubble_milk', '#f29bb0', ['blackTea', 'milk', 'bubble'], { xl: 6500, isNew: true }),

  p('strawberry_protein', 'طاقة بروتين فراولة', 'Strawberry Protein Energy', 'پڕۆتینی فراولە', 6500, 'protein', '#f3a58f', ['protein', 'strawberry']),
  p('oreo_protein', 'طاقة بروتين اوريو', 'Oreo Protein Energy', 'پڕۆتینی ئۆرێۆ', 6500, 'protein', '#dcb795', ['oreo', 'protein']),

  p('hot_matcha_latte', 'لاتيه ماتشا ساخن', 'Hot Matcha Latte', 'لاتێی ماچای گەرم', 5500, 'hot', '#a3bd57', ['matcha', 'milk'], { g: 'coffee', isNew: true }),
  p('hot_bubble_latte', 'لاتيه ببل ساخن', 'Hot Bubble Latte', 'لاتێی بەبڵی گەرم', 5500, 'hot', '#cf9c6c', ['espresso', 'milk', 'bubble'], { g: 'coffee', isNew: true }),
  p('hot_espresso', 'إسبريسو', 'Espresso', 'ئێسپرێسۆ', 2500, 'hot', '#c4956a', ['espresso'], { g: 'coffee', isNew: true }),
  p('hot_chocolate_latte', 'لاتيه الشوكولاتة ساخن', 'Hot Chocolate Latte', 'لاتێی شۆکۆلاتەی گەرم', 5500, 'hot', '#bd8a6a', ['espresso', 'milk', 'chocolate'], { g: 'coffee', isNew: true }),
  p('hot_spanish_latte', 'سبانيش لاتيه ساخن', 'Hot Spanish Latte', 'سپانیش لاتێی گەرم', 5000, 'hot', '#d2ab84', ['espresso', 'milk'], { g: 'coffee', isNew: true }),
  p('hot_americano', 'أمريكانو ساخن', 'Hot Americano', 'ئەمریکانۆی گەرم', 4000, 'hot', '#c4956a', ['espresso'], { g: 'coffee', isNew: true }),
  p('hot_caramel_bubble_milk', 'بوبل كراميل بالحليب ساخن', 'Hot Caramel Bubble Milk', 'بەبڵ کاراملی بە شیری گەرم', 5500, 'hot', '#e2ae6c', ['milk', 'caramel', 'bubble'], { g: 'bubble', isNew: true }),
  p('hot_caramel_bubble_coffee', 'بوبل كراميل بالقهوة ساخن', 'Hot Caramel Bubble Coffee', 'بەبڵ کاراملی بە قاوەی گەرم', 6500, 'hot', '#d08f54', ['coffee', 'milk', 'caramel', 'bubble'], { g: 'bubble', isNew: true }),
  p('hot_bubble_milk_tea', 'شاي حليب بالبوبل ساخن', 'Hot Bubble Milk Tea', 'چایی شیر بە بەبڵی گەرم', 5500, 'hot', '#f29bb0', ['blackTea', 'milk', 'bubble'], { g: 'bubble', xl: 6500, isNew: true }),
  p('black_tea', 'شاي أسود', 'Black Tea', 'چایی ڕەش', 2000, 'hot', '#cf7c48', ['blackTea'], { g: 'tea', isNew: true }),
  p('golden_flower_tea', 'شاي الزهرة الذهبية', 'Golden Flower Tea', 'چایی گوڵی زێڕین', 2000, 'hot', '#eebb3f', ['goldenFlower'], { g: 'tea', isNew: true }),
  p('hot_chocolate', 'هوت شوكليت', 'Hot Chocolate', 'هۆت شۆکۆلێت', 5000, 'hot', '#b57c5c', ['chocolate', 'milk'], { g: 'milk', isNew: true }),
  p('corn_milk', 'حليب الذرة', 'Corn Milk', 'شیری گەنمەشامی', 5000, 'hot', '#f7cf58', ['milk', 'corn'], { g: 'milk', isNew: true }),
  p('caramel_ginger_milk_tea', 'شاي الحليب بالكراميل والزنجبيل', 'Caramel Ginger Milk Tea', 'چایی شیر بە کاراملی و زەنجەفیل', 5000, 'hot', '#dca266', ['ginger', 'blackTea', 'milk', 'caramel'], { g: 'milk', isNew: true }),
];

export const byId = Object.fromEntries(DRINKS.map((d) => [d.id, d]));
export const inCat = (c) => DRINKS.filter((d) => d.cat === c);

/** تنبيهات الحليب والمكسرات حسب المكونات والإضافات */
export function allergensOf(d, extras = []) {
  const s = new Set(d.parts.map((i) => ING[i].a).filter(Boolean));
  if (extras.includes('protein')) { s.add('milk'); if (d.cat === 'protein') s.add('nuts'); }
  return [...s];
}
const MORE = { ar: 'زيادة ', en: 'More ', ku: 'زیادە ' };
/** الإضافات المسموحة لهذا المشروب */
export const extrasOf = (d) => EXTRAS.filter((e) => !d.no?.includes(e.id));
/** إذا الإضافة موجودة أصلاً بالمشروب تنكتب «زيادة بوبل» حتى ما يتخربط الزبون ولا الكادر */
export const extraName = (e, d, lang) => (e.id === 'protein' && d?.cat === 'protein' ? PROTEIN_PLUS[lang] : d?.parts.includes(e.id) ? MORE[lang] + (lang === 'en' ? e.en.toLowerCase() : e[lang]) : e[lang]);
