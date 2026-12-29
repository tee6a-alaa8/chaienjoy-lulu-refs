// بيانات المنيو: الأقسام والأسماء والأسعار نفس المنيو السابق وشاشات المحل.
// حتى تغيّر سعر: عدّل price (الحجم الكبير) أو xl (كبير جداً). خلص صنف؟ من شاشة الطلبات: «الأصناف»، بدون تعديل هنا

// توقيع المصمم بنهاية المنيو، نفسه بكارت الوفاء
export const MAKER = { name: 'Omar Alaa Al-layla', handle: 'omar.a.allayla', url: 'https://www.instagram.com/omar.a.allayla/' };

export const SHOP = {
  wa: '9647775997700',
  phone: '0777 599 7700',
  instagram: 'chaienjoy_mosul',
  map: 'https://maps.app.goo.gl/XVxUKbdBfa3AGNrH6',
  freeFrom: 5, // من 5 مشاريب التوصيل مجاني. الحلويات والدامبلنغ والإسبريسو (noFree) ما تنحسب
  tables: [1, 2, 3, 4, 5], // داخل، الطابق الثاني
  outside: [11, 12, 13, 14], // خارج، الجلسة الخارجية. أرقامها من 11 حتى الرقم وحده يبيّن إنها برّه
};

export const DEPTS = [
  { id: 'drinks', ar: 'المشاريب', en: 'Drinks', ku: 'خواردنەوەکان' },
  { id: 'sweets', ar: 'الحلويات', en: 'Sweets', ku: 'شیرینی' },
  { id: 'dumplings', ar: 'الدامبلنغ', en: 'Dumplings', ku: 'دەمپلینگ' },
];

export const CATS = [
  { dept: 'drinks', id: 'fruit_tea', ar: 'شاي الفواكه', en: 'Fruit tea', ku: 'چایی میوە' },
  { dept: 'drinks', id: 'fresh_milk', ar: 'فريش ميلك', en: 'Fresh milk', ku: 'فرێش میلک' },
  { dept: 'drinks', id: 'smoothie', ar: 'سموذي', en: 'Smoothie', ku: 'سموزی' },
  { dept: 'drinks', id: 'milkshake', ar: 'ميلك شيك', en: 'Milkshake', ku: 'میلک شەیک' },
  { dept: 'drinks', id: 'sago', ar: 'ساغو', en: 'Fresh sago', ku: 'ساگۆ' },
  { dept: 'drinks', id: 'coffee', ar: 'قهوة ولاتيه', en: 'Coffee', ku: 'قاوە و لاتێ' },
  { dept: 'drinks', id: 'bubble_milk', ar: 'بوبل ميلك', en: 'Bubble milk', ku: 'بەبڵ میلک' },
  { dept: 'drinks', id: 'protein', ar: 'بروتين', en: 'Protein shake', ku: 'پڕۆتین' },
  { dept: 'drinks', id: 'hot', ar: 'المشروبات الساخنة', en: 'Hot drinks', ku: 'خواردنەوە گەرمەکان' },
  { dept: 'sweets', id: 'cake', ar: 'كيك', en: 'Cakes', ku: 'کێک' },
  { dept: 'sweets', id: 'cheesecake', ar: 'تشيز كيك', en: 'Cheesecake', ku: 'چیزکێک' },
  { dept: 'sweets', id: 'layer', ar: 'لير كيك', en: 'Layer cake', ku: 'لەیەر کێک' },
  { dept: 'sweets', id: 'cookies', ar: 'كوكيز', en: 'Cookies', ku: 'کوکیز' },
  { dept: 'dumplings', id: 'dumplings', ar: 'الدامبلنغ', en: 'Dumplings', ku: 'دەمپلینگ' },
];

// تقسيم الساخن مثل شاشة المحل
export const HOT_GROUPS = [
  { id: 'milk', ar: 'حليب خاص', en: 'Special milk', ku: 'شیری تایبەت' },
  { id: 'tea', ar: 'شاي', en: 'Hot tea', ku: 'چای' },
];

export const EXTRAS = [
  { id: 'coconut', ar: 'كوكونات جلي', en: 'Coconut jelly', ku: 'جێلی ناریل', price: 1000 },
  { id: 'bobo', ar: 'بوبو بوبس', en: 'Bobo pops', ku: 'بۆبۆ پۆپس', price: 1000 },
  { id: 'bubble', ar: 'بوبل كراميل', en: 'Caramel bubble', ku: 'بەبڵی کارامێل', price: 1000 },
  { id: 'sago', ar: 'ساغو', en: 'Sago', ku: 'ساگۆ', price: 1000 },
  { id: 'espresso', ar: 'إسبريسو', en: 'Espresso', ku: 'ئێسپرێسۆ', price: 1000 },
  { id: 'protein', ar: 'بروتين', en: 'Protein', ku: 'پڕۆتین', price: 2000 },
];

// بقسم البروتين: «بروتين» الإضافي يصير «بروتين بلس»، وينضاف وياه الجوز، وبدون زيادة بالسعر
export const PROTEIN_PLUS = { ar: 'بروتين بلس ويا جوز', en: 'Protein Plus with walnuts', ku: 'پڕۆتین پلەس لەگەڵ گوێز' };

export const SUGARS = [
  { id: 'normal', ar: 'سكر اعتيادي', en: 'Regular sugar', ku: 'شەکری ئاسایی' },
  { id: 'less', ar: 'سكر قليل', en: 'Less sugar', ku: 'شەکری کەم' },
  { id: 'none', ar: 'بدون سكر', en: 'No sugar', ku: 'بێ شەکر' },
];

export const SIZES = [
  { id: 'big', ar: 'كبير', en: 'Large', ku: 'گەورە' },
  { id: 'xl', ar: 'كبير جداً', en: 'Extra large', ku: 'زۆر گەورە' },
];

// المكونات: a = تنبيه (milk حليب، nuts مكسرات، wheat قمح، egg بيض، soy صويا)، c = لون الخلفية من يطلع المكوّن
// how = وصف مو مكوّن: يطلع بالقصة وما ينكتب بقائمة المكونات
export const ING = {
  ice: { ar: 'ثلج', en: 'Ice', ku: 'سەهۆڵ', c: '#2f8fb8' },
  jasmine: { ar: 'شاي الياسمين', en: 'Jasmine tea', ku: 'چایی یاسەمین', c: '#dfe6a0' },
  tea: { ar: 'شاي', en: 'Tea', ku: 'چا', c: '#ab4f18' },
  blackTea: { ar: 'شاي أسود', en: 'Black tea', ku: 'چایی ڕەش', c: '#8c3a14' },
  goldenFlower: { ar: 'شاي صيني Golden Flower', en: 'Golden Flower Chinese tea', ku: 'چایی چینی Golden Flower', c: '#f2b705' },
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
  bubble: { ar: 'بوبل كراميل', en: 'Caramel bubble', ku: 'بەبڵی کارامێل', c: '#3b1d14' },
  coconut: { ar: 'كوكونات جلي', en: 'Coconut jelly', ku: 'جێلی ناریل', c: '#e9e6dc' },
  bobo: { ar: 'بوبو بوبس', en: 'Bobo pops', ku: 'بۆبۆ پۆپس', c: '#ff6f61' },
  sago: { ar: 'ساغو', en: 'Sago', ku: 'ساگۆ', c: '#efe3cf' },
  protein: { ar: 'بروتين', en: 'Protein', ku: 'پڕۆتین', c: '#e9c9a4', a: 'milk' },
  oreo: { ar: 'أوريو', en: 'Oreo', ku: 'ئۆرێۆ', c: '#26262b' }, // المحل: مشروب بروتين الأوريو بدون گلوتين وبدون صويا
  walnut: { ar: 'جوز', en: 'Walnuts', ku: 'گوێز', c: '#94592c', a: 'nuts' },
  corn: { ar: 'ذرة', en: 'Corn', ku: 'گەنمەشامی', c: '#ffc72c' },
  ginger: { ar: 'زنجبيل', en: 'Ginger', ku: 'زەنجەفیل', c: '#dba24a' },
  // الحلويات
  chocoCake: { ar: 'كيك چوكليت', en: 'Chocolate cake', ku: 'کێکی چۆکلێت', c: '#5a2f1c', a: ['wheat', 'milk'] },
  cocoaCake: { ar: 'كيك كاكاو', en: 'Cocoa cake', ku: 'کێکی کاکاو', c: '#5a2f1c', a: ['wheat', 'milk'] },
  saltedCaramel: { ar: 'كراميل مملّح', en: 'Salted caramel', ku: 'کارامیلی سوێر', c: '#d98324', a: 'milk' },
  hazelnutSauce: { ar: 'صوص البندق الأبيض', en: 'White hazelnut sauce', ku: 'سۆسی فندقی سپی', c: '#f0dfc0', a: ['nuts', 'milk'] },
  belgian: { ar: 'چوكليت بلجيكي', en: 'Belgian chocolate', ku: 'چۆکلێتی بەلجیکی', c: '#7a4326', a: 'milk' },
  belgianSauce: { ar: 'صوص بلجيكي', en: 'Belgian sauce', ku: 'سۆسی بەلجیکی', c: '#8a5230', a: 'milk' },
  nutella: { ar: 'نوتيلا', en: 'Nutella', ku: 'نوتێلا', c: '#6b3a1e', a: ['nuts', 'milk'] },
  cream: { ar: 'كريمة', en: 'Cream', ku: 'کرێم', c: '#f3ead8', a: 'milk' },
  cloudCream: { ar: 'كريمة مثل الغيم', en: 'Cloud cream', ku: 'کرێمی وەک هەور', c: '#f3ead8', a: 'milk' },
  violetCream: { ar: 'كريمة بنفسجية', en: 'Violet cream', ku: 'کرێمی وەنەوشەیی', c: '#c9b0d6', a: 'milk' },
  blueberry: { ar: 'بلوبيري', en: 'Blueberry', ku: 'بلوبێری', c: '#5f4a9c' },
  rose: { ar: 'ورد مجفف', en: 'Dried rose', ku: 'گوڵی وشککراوە', c: '#a32743' },
  chocolateBits: { ar: 'چوكليت', en: 'Chocolate', ku: 'چۆکلێت', c: '#5a2c1a', a: 'milk' },
  biscuit: { ar: 'قطع بسكت', en: 'Biscuit pieces', ku: 'پارچە بسکیت', c: '#d9a55a', a: 'wheat' },
  cotton: { ar: 'خفيفة مثل القطن', en: 'Light as cotton', ku: 'سووک وەک لۆکە', c: '#f6dd9a', a: ['wheat', 'egg', 'milk'], how: true },
  goldenTop: { ar: 'وجه ذهبي مخبوز', en: 'Golden baked top', ku: 'ڕووی زێڕینی برژاو', c: '#e09a2c', how: true },
  dutchCheese: { ar: 'جبن هولندي', en: 'Dutch cheese', ku: 'پەنیری هۆڵەندی', c: '#f6ebcf', a: 'milk' },
  biscuitBase: { ar: 'قاعدة بسكت', en: 'Biscuit base', ku: 'بنکەی بسکیت', c: '#c98d45', a: 'wheat' },
  pistachioSauce: { ar: 'صوص فستق', en: 'Pistachio sauce', ku: 'سۆسی فستق', c: '#8ea63a', a: 'nuts' },
  pistachioNut: { ar: 'فستق حلبي', en: 'Pistachio nuts', ku: 'فستقی حەڵەبی', c: '#a9bf4f', a: 'nuts' },
  darkSauce: { ar: 'صوص چوكليت غامق', en: 'Dark chocolate sauce', ku: 'سۆسی چۆکلێتی تۆخ', c: '#4a2413', a: 'milk' },
  chocoSauce: { ar: 'صوص چوكليت', en: 'Chocolate sauce', ku: 'سۆسی چۆکلێت', c: '#6b3a1e', a: 'milk' },
  hazelnut: { ar: 'بندق', en: 'Hazelnut', ku: 'فندق', c: '#e3c48c', a: 'nuts' },
  lotusSauce: { ar: 'صوص لوتس', en: 'Lotus sauce', ku: 'سۆسی لۆتس', c: '#c9762a', a: 'wheat' },
  lotusCrumbs: { ar: 'فتات بسكت لوتس', en: 'Lotus crumbs', ku: 'وردەی بسکیتی لۆتس', c: '#d18a3a', a: 'wheat' },
  cocoaBiscuit: { ar: 'فتات بسكت كاكاو', en: 'Cocoa biscuit crumbs', ku: 'وردەی بسکیتی کاکاو', c: '#4b3a34', a: 'wheat' },
  cookie: { ar: 'كوكيز', en: 'Cookie', ku: 'کوکی', c: '#d99a48', a: ['wheat', 'milk'] },
  almond: { ar: 'لوز', en: 'Almonds', ku: 'بادەم', c: '#ecd3a4', a: 'nuts' },
  redVelvet: { ar: 'عجينة ريد ڤيلڤيت', en: 'Red velvet dough', ku: 'ڕێد ڤێڵڤێت', c: '#8f2f2b', a: ['wheat', 'milk'] },
  newYork: { ar: 'عجينة زبدة ذهبية', en: 'Golden butter dough', ku: 'نیویۆرک', c: '#dcae5a', a: ['wheat', 'milk'] },
  doubleChoc: { ar: 'عجينة كاكاو', en: 'Cocoa dough', ku: 'دەبڵ چۆکلێت', c: '#6b4426', a: ['wheat', 'milk'] },
  // الدامبلنغ
  steamed: { ar: 'يستوي عالبخار', en: 'Steam cooked', ku: 'بە هەڵم دەکوڵێت', c: '#f3e6d2', how: true },
  dough: { ar: 'عجينة طرية', en: 'Soft dough', ku: 'هەویری نەرم', c: '#efd9b8', a: 'wheat' },
  beefFill: { ar: 'حشوة لحم بقري', en: 'Beef filling', ku: 'ناوپڕی گۆشت', c: '#a5532e' },
  chickenFill: { ar: 'حشوة دجاج', en: 'Chicken filling', ku: 'ناوپڕی مریشک', c: '#e0a860' },
  soySauce: { ar: 'صويا صوص', en: 'Soy sauce', ku: 'سۆسی سۆیا', c: '#3a1c10', a: ['soy', 'wheat'] },
  spicyMayo: { ar: 'سبايسي مايونيز', en: 'Spicy mayo', ku: 'مایۆنێزی توون', c: '#ef8a3c', a: 'egg' },
  whiteBelgian: { ar: 'چوكليت أبيض بلجيكي', en: 'Belgian white chocolate', ku: 'چۆکلێتی سپی بەلجیکی', c: '#f3e6cc', a: 'milk' },
  darkBelgian: { ar: 'دارك چوكليت بلجيكي', en: 'Belgian dark chocolate', ku: 'دارک چۆکلێتی بەلجیکی', c: '#4a2a1a', a: 'milk' },
  water: { ar: 'ماء', en: 'Water', ku: 'ئاو', c: '#9fc3d6' },
  creamCheese: { ar: 'جبن كريمي يذوب', en: 'Melting cream cheese', ku: 'پەنیری کرێمی', c: '#f3e2b8', a: ['milk', 'egg', 'wheat'] },
  caramelTop: { ar: 'وجه مكرمل', en: 'Caramelised top', ku: 'سەری کاراملی', c: '#7a3b1a', how: true },
};

// parts: المكونات من فوك لجوه، وتطلع للزبون بنفس الترتيب.
// إضافة ما تصير على مشروب معين؟ ضيف بآخر سطره مثلاً { no: ['coconut'] } وتختفي من خياراته
// الآيس تي كله: بوبو بوبس وكوكونات جلي بس
// الحار كله، وبوبل الكراميل بارد وساخن: إسبريسو وبوبل بس
const HOT_NO = ['coconut', 'bobo', 'sago', 'protein'];
const NO_BY_CAT = { fruit_tea: ['bubble', 'sago', 'espresso', 'protein'], smoothie: ['espresso'], milkshake: ['espresso'], hot: HOT_NO };
const p = (id, ar, en, ku, price, cat, tint, parts, o = {}) => ({ id, ar, en, ku, price, cat, tint, parts, ...(NO_BY_CAT[cat] && { no: NO_BY_CAT[cat] }), ...o });

export const DRINKS = [
  p('passion_fruit_jasmine_tea', 'شاي الباشن فروت والياسمين', 'Passion Fruit Jasmine Tea', 'چایی پاشن فروت و یاسەمین', 6000, 'fruit_tea', '#f0a92e', ['ice', 'passion', 'lemon', 'jasmine'], { cup: 'xl' }),
  p('pomegranate_lemon_tea', 'شاي الرمان والليمون', 'Pomegranate Lemon Tea', 'چایی هەنار و لیمۆ', 5500, 'fruit_tea', '#d32f3f', ['ice', 'lemon', 'tea', 'pomegranate'], { cup: 'big' }),
  p('mint_lemon_jasmine_tea', 'شاي الياسمين والليمون بالنعناع', 'Mint Lemon Jasmine Tea', 'چایی یاسەمین و لیمۆ و نەعنا', 5000, 'fruit_tea', '#c3d32f', ['ice', 'mint', 'lemon', 'jasmine'], { best: true, cup: 'xl' }),
  p('lemon_jasmine_green_tea', 'شاي الياسمين والليمون', 'Lemon Jasmine Green Tea', 'چایی سەوزی یاسەمین و لیمۆ', 5000, 'fruit_tea', '#eac433', ['ice', 'lemon', 'jasmine'], { best: true, cup: 'xl' }),
  p('lemon_black_tea', 'شاي أسود بالليمون', 'Lemon Black Tea', 'چایی ڕەش بە لیمۆ', 5500, 'fruit_tea', '#c9713c', ['ice', 'lemon', 'blackTea'], { cup: 'xl' }),
  p('yellow_peach_four_seasons', 'ربيع الخوخ', 'Yellow Peach Tea', 'چایی خۆخی زەرد', 5500, 'fruit_tea', '#f36a2c', ['ice', 'tea', 'peach'], { xl: 6500 }),

  p('strawberry_matcha', 'ماتشا الفراولة', 'Strawberry Matcha', 'ماچای فراولە', 6500, 'fresh_milk', '#a9c65a', ['ice', 'matcha', 'milk', 'strawberry', 'bobo'], { no: ['espresso', 'protein'] }),
  p('matcha_chocolate', 'شوكولاتة ماتشا', 'Matcha Chocolate', 'شۆکۆلاتەی ماچا', 5500, 'fresh_milk', '#8fae4a', ['ice', 'matcha', 'milk', 'chocolate'], { no: ['protein', 'sago'] }),
  p('mango_strawberry_milk', 'مانجو و فراولة بالحليب', 'Mango Strawberry Milk', 'مانگۆ و فراولە بە شیر', 6500, 'fresh_milk', '#f9b233', ['ice', 'milk', 'mango', 'strawberry'], { no: ['espresso', 'protein'] }),
  p('lemon_mint_yogurt', 'ليمون و نعناع باللبن', 'Lemon Mint Yogurt', 'لیمۆ و نەعنا بە ماست', 5500, 'fresh_milk', '#cfdf8e', ['ice', 'mint', 'lemon', 'yogurt']),

  p('mango_smoothie', 'سموذي المانجو', 'Mango Smoothie', 'سموزی مانگۆ', 5500, 'smoothie', '#fbb829', ['ice', 'mango', 'bobo'], { best: true }),
  p('strawberry_smoothie', 'سموذي الفراولة', 'Strawberry Smoothie', 'سموزی فراولە', 5500, 'smoothie', '#f28a90', ['ice', 'strawberry', 'coconut'], { best: true }),
  p('chocolate_smoothie', 'سموذي الشوكولاتة', 'Chocolate Smoothie', 'سموزی شۆکۆلاتە', 5500, 'smoothie', '#b98468', ['ice', 'chocolate', 'milk']),
  p('yellow_peach_smoothie', 'سموذي الخوخ', 'Yellow Peach Smoothie', 'سموزی خۆخی زەرد', 5500, 'smoothie', '#fb9a62', ['ice', 'peach', 'bobo']),
  p('lemon_smoothie', 'سموذي الليمون', 'Lemon Smoothie', 'سموزی لیمۆ', 5500, 'smoothie', '#f0d94a', ['ice', 'lemon', 'bobo']),
  p('apricot_smoothie', 'سموذي المشمش', 'Apricot Smoothie', 'سموزی ئاڵوچە', 5500, 'smoothie', '#f9bd4e', ['ice', 'apricot', 'coconut']),

  p('banana_dragonfruit_milkshake', 'ميلك شيك الموز', 'Banana Milkshake', 'میلک شەیکی مۆز', 5500, 'milkshake', '#f39bb4', ['banana', 'milk', 'dragon']),
  p('pistachio_milkshake', 'ميلك شيك الفستق', 'Pistachio Milkshake', 'میلک شەیکی فستق', 6500, 'milkshake', '#b9cc6d', ['milk', 'pistachio']),

  p('strawberry_sago', 'ساغو الفراولة', 'Strawberry Sago', 'ساگۆی فراولە', 6500, 'sago', '#f58d8d', ['ice', 'strawberry', 'milk', 'sago'], { best: true }),
  p('mango_sago', 'ساغو المانجو', 'Mango Sago', 'ساگۆی مانگۆ', 6500, 'sago', '#fbb545', ['ice', 'mango', 'milk', 'sago'], { xl: 7500, best: true }),

  p('matcha_latte', 'لاتيه ماتشا', 'Matcha Latte', 'لاتێی ماچا', 5500, 'coffee', '#a3bd57', ['ice', 'matcha', 'milk', 'coffee'], { best: true }),
  p('bubble_latte', 'لاتيه ببل', 'Bubble Latte', 'لاتێی بەبڵ', 5500, 'coffee', '#cf9c6c', ['ice', 'espresso', 'milk', 'caramel', 'bubble'], { best: true }),
  p('spanish_latte', 'سبانيش لاتيه', 'Spanish Latte', 'سپانیش لاتێ', 5000, 'coffee', '#d2ab84', ['ice', 'espresso', 'milk']),
  p('americano', 'أمريكانو', 'Americano', 'ئەمریکانۆ', 4000, 'coffee', '#c4956a', ['ice', 'espresso', 'water']),
  p('chocolate_latte', 'لاتيه الشوكولاتة', 'Chocolate Latte', 'لاتێی شۆکۆلاتە', 5500, 'coffee', '#bd8a6a', ['ice', 'espresso', 'milk', 'chocolate'], { best: true }),

  p('caramel_bubble_milk', 'بوبل كراميل بالحليب', 'Caramel Bubble Milk', 'بەبڵ کاراملی بە شیر', 5500, 'bubble_milk', '#e2ae6c', ['ice', 'milk', 'caramel', 'bubble'], { best: true, no: HOT_NO }),
  p('caramel_bubble_coffee', 'بوبل كراميل بالقهوة', 'Caramel Bubble Coffee', 'بەبڵ کاراملی بە قاوە', 6500, 'bubble_milk', '#d08f54', ['ice', 'coffee', 'milk', 'caramel', 'bubble'], { best: true, no: HOT_NO }),
  p('bubble_milk_tea', 'شاي حليب بالبوبل', 'Bubble Milk Tea', 'چایی شیر بە بەبڵ', 5500, 'bubble_milk', '#f29bb0', ['blackTea', 'milk', 'bubble'], { xl: 6500, isNew: true }),

  p('strawberry_protein', 'طاقة بروتين فراولة', 'Strawberry Protein Energy', 'پڕۆتینی فراولە', 6500, 'protein', '#f3a58f', ['protein', 'strawberry'], { best: true }), // الجوز ينضاف بس ويا بروتين بلس، للفراولة والأوريو
  p('oreo_protein', 'طاقة بروتين اوريو', 'Oreo Protein Energy', 'پڕۆتینی ئۆرێۆ', 6500, 'protein', '#dcb795', ['oreo', 'protein', 'bobo'], { best: true }),

  // المحل: هذني الثلاثة أول المشروبات الساخنة
  p('caramel_ginger_milk_tea', 'شاي الحليب بالكراميل والزنجبيل', 'Caramel Ginger Milk Tea', 'چایی شیر بە کاراملی و زەنجەفیل', 5000, 'hot', '#dca266', ['ginger', 'blackTea', 'milk', 'caramel'], { g: 'milk', isNew: true }),
  p('corn_milk', 'حليب الذرة', 'Corn Milk', 'شیری گەنمەشامی', 5000, 'hot', '#f7cf58', ['milk', 'corn'], { g: 'milk', isNew: true }),
  p('hot_chocolate', 'هوت چوكليت', 'Hot Chocolate', 'هۆت شۆکۆلێت', 5000, 'hot', '#b57c5c', ['chocolate', 'milk'], { g: 'milk', isNew: true }),
  p('hot_matcha_latte', 'لاتيه ماتشا ساخن', 'Hot Matcha Latte', 'لاتێی ماچای گەرم', 5500, 'hot', '#a3bd57', ['matcha', 'milk', 'coffee'], { isNew: true }),
  p('hot_bubble_latte', 'لاتيه ببل ساخن', 'Hot Bubble Latte', 'لاتێی بەبڵی گەرم', 5500, 'hot', '#cf9c6c', ['espresso', 'milk', 'caramel', 'bubble'], { isNew: true }),
  p('hot_espresso', 'إسبريسو', 'Espresso', 'ئێسپرێسۆ', 2500, 'hot', '#c4956a', ['espresso'], { sec: 'coffee', mini: true, noFree: true, no: EXTRAS.map((e) => e.id), isNew: true }),
  p('hot_chocolate_latte', 'لاتيه الشوكولاتة ساخن', 'Hot Chocolate Latte', 'لاتێی شۆکۆلاتەی گەرم', 5500, 'hot', '#bd8a6a', ['espresso', 'milk', 'chocolate'], { isNew: true }),
  p('hot_spanish_latte', 'سبانيش لاتيه ساخن', 'Hot Spanish Latte', 'سپانیش لاتێی گەرم', 5000, 'hot', '#d2ab84', ['espresso', 'milk'], { isNew: true }),
  p('hot_americano', 'أمريكانو ساخن', 'Hot Americano', 'ئەمریکانۆی گەرم', 4000, 'hot', '#c4956a', ['espresso', 'water'], { isNew: true }),
  p('hot_caramel_bubble_milk', 'بوبل كراميل بالحليب ساخن', 'Hot Caramel Bubble Milk', 'بەبڵ کاراملی بە شیری گەرم', 5500, 'hot', '#e2ae6c', ['milk', 'caramel', 'bubble'], { cup: 'big', isNew: true }),
  p('hot_caramel_bubble_coffee', 'بوبل كراميل بالقهوة ساخن', 'Hot Caramel Bubble Coffee', 'بەبڵ کاراملی بە قاوەی گەرم', 6500, 'hot', '#d08f54', ['coffee', 'milk', 'caramel', 'bubble'], { cup: 'big', isNew: true }),
  p('hot_bubble_milk_tea', 'شاي حليب بالبوبل ساخن', 'Hot Bubble Milk Tea', 'چایی شیر بە بەبڵی گەرم', 5500, 'hot', '#f29bb0', ['blackTea', 'milk', 'bubble'], { cup: 'big', xl: 6500, xlImg: 'hot_bubble_milk_tea_xl', isNew: true }),
  p('black_tea', 'شاي أسود', 'Black Tea', 'چایی ڕەش', 2000, 'hot', '#cf7c48', ['blackTea'], { g: 'tea', isNew: true }),
  p('golden_flower_tea', 'شاي الزهرة الذهبية', 'Golden Flower Tea', 'چایی گوڵی زێڕین', 2000, 'hot', '#eebb3f', ['goldenFlower'], { g: 'tea', isNew: true }),
];

// بارد وساخن اختيار بنفس المشروب: hot_x هو الساخن مال x. كل واحد يعرف أخوه (twin)، والاسم الكبير (word) يبقى نفسه والكوب يتبدل.
// بالسلة والواتساب والكاشير يبقون صنفين، حتى يبين بالضبط شنو يتحضّر. البارد هو اللي يطلع أول، والساخن من يختاره الزبون. mini: كوبه أصغر من البقية
export const TEMPS = { cold: { ar: 'بارد', en: 'Iced', ku: 'سارد' }, hot: { ar: 'ساخن', en: 'Hot', ku: 'گەرم' } };
for (const h of DRINKS) { const c = DRINKS.find((d) => h.id === 'hot_' + d.id); if (c) { c.twin = h.id; h.twin = c.id; h.sec = c.cat; h.word = c.word = { ar: c.ar, en: c.en, ku: c.ku }; } }
// سعة الأكواب بالمللتر مثل ما گالها المحل: كوب الإسبريسو، كوب القهوة (الورقي الأبيض والشفاف القصير)، الكبير، والكبير جداً
export const ML = { espresso: 100, coffee: 350, big: 520, xl: 650 };
export const mlOf = (d, size) => (d.food ? 0 : ML[d.xl && size === 'xl' ? 'xl' : d.mini ? 'espresso' : d.cup ?? (d.cat === 'coffee' || d.cat === 'hot' ? 'coffee' : 'big')]);
/** حجم الكوب بالاسم: للمشروب بحجمين، وللبارد اللي محدد حجمه الوحيد (cup: 'xl' كبير جداً، cup: 'big' كبير). غيرهم ما ينكتب */
export const sizeOf = (d, size) => (d.xl ? SIZES.find((s) => s.id === size) : d.cat !== 'hot' ? SIZES.find((s) => s.id === d.cup) ?? null : null);
/** بارد لو ساخن؟ فارغ إذا المشروب شكل واحد */
export const tempOf = (d) => (d.twin ? (d.cat === 'hot' ? 'hot' : 'cold') : '');

// خيار واحد لكل صنف أكل. أول خيار هو الافتراضي، وprice يبدّل سعر الصنف. must = لازم الزبون يختار بنفسه
const SAUCE = { id: 'sauce', ar: 'الصوص', en: 'Sauce', ku: 'سۆس', list: [
  { id: 'both', ar: 'الصوصين', en: 'Both sauces', ku: 'هەردوو سۆسەکە', full: { ar: 'صويا صوص وسبايسي مايونيز', en: 'Soy sauce and spicy mayo', ku: 'سۆسی سۆیا و مایۆنێزی توون' } },
  { id: 'soy', ar: 'صويا صوص بس', en: 'Soy sauce only', ku: 'تەنها سۆسی سۆیا' },
  { id: 'spicy', ar: 'سبايسي مايونيز بس', en: 'Spicy mayo only', ku: 'تەنها مایۆنێزی توون' },
] };
// صنف واحد بنكهات مصورة (faces): كل نكهة تطلع وحدها على المسرح بصورتها ومكوناتها، وبالسلة تبقى نفس الصنف ويا اختيار الزبون.
// img اسم الصورة والمجسّم (img/c و img/t و img/m)، و title الاسم الكامل للنكهة، و word الاسم الكبير على المسرح إذا يختلف عن اسم النكهة. الوصف من منيو الحلويات المطبوع.
const FLAVOR = { id: 'flavor', must: true, faces: true, ar: 'أي نكهة؟', en: 'Which flavour?', ku: 'کام تام؟' };
const COOKIE = { ...FLAVOR, list: [
  { id: 'double', img: 'cookie_double', title: { ar: 'كوكيز دبل چوكليت', en: 'Double Chocolate Cookie', ku: 'کوکی دەبڵ چۆکلێت' }, ar: 'دبل چوكليت', en: 'Double chocolate', ku: 'دەبڵ چۆکلێت', tint: '#b07a55', parts: ['doubleChoc', 'belgian'], sub: { ar: 'چوكليت بلجيكي سويت', en: 'Sweet Belgian chocolate', ku: 'چۆکلێتی شیرینی بەلجیکی' },
    desc: { ar: 'كوكيز مخبوزة بالزبدة الحيوانية، عجينة كاكاو مع چوكليت بلجيكي سويت.', en: 'A cookie baked with real butter: cocoa dough with sweet Belgian chocolate.', ku: 'بە کەرەی ئاژەڵی برژاوە، هەویری کاکاو لەگەڵ چۆکلێتی شیرینی بەلجیکی.' } },
  { id: 'red', img: 'cookie_red', title: { ar: 'كوكيز ريد ڤيلڤيت', en: 'Red Velvet Cookie', ku: 'کوکی ڕێد ڤێڵڤێت' }, ar: 'ريد ڤيلڤيت', en: 'Red velvet', ku: 'ڕێد ڤێڵڤێت', tint: '#c4574d', parts: ['redVelvet', 'whiteBelgian'], sub: { ar: 'حشوة چوكليت أبيض بلجيكي', en: 'Belgian white chocolate filling', ku: 'ناوپڕی چۆکلێتی سپی بەلجیکی' },
    desc: { ar: 'كوكيز مخبوزة بالزبدة الحيوانية، بحشوة چوكليت أبيض بلجيكي.', en: 'A cookie baked with real butter, with a Belgian white chocolate filling.', ku: 'بە کەرەی ئاژەڵی برژاوە، بە ناوپڕی چۆکلێتی سپی بەلجیکی.' } },
  { id: 'ny', img: 'cookie_ny', title: { ar: 'كوكيز نيويورك', en: 'New York Cookie', ku: 'کوکی نیویۆرک' }, ar: 'نيويورك', en: 'New York', ku: 'نیویۆرک', tint: '#e0ac5c', parts: ['newYork', 'darkBelgian'], sub: { ar: 'حشوة دارك چوكليت بلجيكي', en: 'Belgian dark chocolate filling', ku: 'ناوپڕی دارک چۆکلێتی بەلجیکی' },
    desc: { ar: 'كوكيز مخبوزة بالزبدة الحيوانية، بحشوة دارك چوكليت بلجيكي.', en: 'A cookie baked with real butter, with a Belgian dark chocolate filling.', ku: 'بە کەرەی ئاژەڵی برژاوە، بە ناوپڕی دارک چۆکلێتی بەلجیکی.' } },
] };
const LAYER = { ...FLAVOR, list: [
  { id: 'chocolate', img: 'layer_chocolate', ar: 'چوكليت', en: 'Chocolate', ku: 'چۆکلێت', tint: '#c08e5f', parts: ['chocoCake', 'cream', 'chocoSauce', 'hazelnut', 'cocoaBiscuit'], word: { ar: 'لير كيك چوكليت', en: 'Chocolate Layer Cake', ku: 'لەیەر کێکی چۆکلێت' },
    desc: { ar: 'كيك چوكليت بطبقات من الكريمة، مع صوص چوكليت وبندق مجروش وفتات بسكت كاكاو. يُقدَّم في علبته الذهبية.', en: 'Chocolate cake layered with cream, with chocolate sauce, crushed hazelnut and cocoa biscuit crumbs. Served in its golden box.', ku: 'کێکی چۆکلێت بە چینی کرێم، لەگەڵ سۆسی چۆکلێت، فندقی وردکراو و وردەی بسکیتی کاکاو. لە قوتووە زێڕینەکەیدا.' } },
  { id: 'cloud', img: 'layer_cloud', ar: 'الغيمة', en: 'Cloud', ku: 'هەور', tint: '#e6d9b4', parts: ['chocoCake', 'cloudCream'], word: { ar: 'لير كيك الغيمة', en: 'Cloud Layer Cake', ku: 'لەیەر کێکی هەور' },
    desc: { ar: 'كيك چوكليت بطبقات من الكريمة، فوگه كريمة بيضاء منفوشة مثل الغيم. يُقدَّم في علبته الذهبية.', en: 'Chocolate cake layered with cream, topped with white cream fluffed like a cloud. Served in its golden box.', ku: 'کێکی چۆکلێت بە چینی کرێم، لەسەرەوەی کرێمی سپی وەک هەور. لە قوتووە زێڕینەکەیدا.' } },
  { id: 'lotus', img: 'layer_lotus', ar: 'لوتس', en: 'Lotus', ku: 'لۆتس', tint: '#dba04c', parts: ['chocoCake', 'cream', 'lotusSauce', 'lotusCrumbs', 'cocoaBiscuit'], word: { ar: 'لير كيك لوتس', en: 'Lotus Layer Cake', ku: 'لەیەر کێکی لۆتس' },
    desc: { ar: 'كيك چوكليت بطبقات من الكريمة، مع صوص لوتس وفتات لوتس وبسكت كاكاو. يُقدَّم في علبته الذهبية.', en: 'Chocolate cake layered with cream, with Lotus sauce, Lotus crumbs and cocoa biscuit. Served in its golden box.', ku: 'کێکی چۆکلێت بە چینی کرێم، لەگەڵ سۆسی لۆتس، وردەی لۆتس و بسکیتی کاکاو. لە قوتووە زێڕینەکەیدا.' } },
  { id: 'pistachio', img: 'layer_pistachio', ar: 'بستاشيو', en: 'Pistachio', ku: 'فستق', tint: '#b5c561', parts: ['chocoCake', 'cream', 'pistachioSauce', 'pistachioNut', 'cocoaBiscuit'], word: { ar: 'لير كيك بستاشيو', en: 'Pistachio Layer Cake', ku: 'لەیەر کێکی فستق' },
    desc: { ar: 'كيك چوكليت بطبقات من الكريمة، مع صوص فستق وقطع فستق وفتات بسكت كاكاو. يُقدَّم في علبته الذهبية.', en: 'Chocolate cake layered with cream, with pistachio sauce, pistachio pieces and cocoa biscuit crumbs. Served in its golden box.', ku: 'کێکی چۆکلێت بە چینی کرێم، لەگەڵ سۆسی فستق، پارچە فستق و وردەی بسکیتی کاکاو. لە قوتووە زێڕینەکەیدا.' } },
] };
const CHINESE = { id: 'size', ar: 'الحجم', en: 'Size', ku: 'قەبارە', list: [
  { id: 'piece', ar: 'قطعة', en: 'Piece', ku: 'پارچە', price: 5000 },
  { id: 'small', ar: 'قالب صغير', en: 'Small whole cake', ku: 'قاڵبی بچووک', price: 7000 },
  { id: 'family', ar: 'حجم عائلي', en: 'Family size', ku: 'قەبارەی خێزانی', price: 20000 },
] };

// الحلويات من منيو الحلويات الرسمي (كانون الأول 2026)، والدامبلنغ مثل ما وصلنا من المحل.
const f = (id, ar, en, ku, price, cat, tint, parts, desc, o = {}) => ({ id, ar, en, ku, price, cat, tint, parts, desc: { ar: desc[0], en: desc[1], ku: desc[2] }, food: CATS.find((c) => c.id === cat).dept, ...o });
export const FOOD = [
  f('london_cake', 'لندن كيك', 'London Cake', 'لەندەن کێک', 5000, 'cake', '#d39a62', ['chocoCake', 'saltedCaramel', 'hazelnutSauce', 'belgianSauce'], ['طبقات من الچوكليت الخاص مع الكراميل المملّح وصوص البندق الأبيض، مغلّفة بالصوص البلجيكي.', 'Layers of our chocolate cake with salted caramel and white hazelnut sauce, coated in Belgian sauce.', 'چینەکانی چۆکلێتی تایبەت لەگەڵ کارامیلی سوێر و سۆسی فندقی سپی، بە سۆسی بەلجیکی داپۆشراوە.'], { trend: true }),
  f('matilda_cake', 'ماتيلدا كيك', 'Matilda Cake', 'ماتیلدا کێک', 4000, 'cake', '#bd8357', ['chocoCake', 'belgian'], ['كيك چوكليت محشوّ بالچوكليت البلجيكي ومغطّى بطبقة كاملة منه، چوكليت في كل لقمة.', 'Chocolate cake filled with Belgian chocolate and covered in a full layer of it. Chocolate in every bite.', 'کێکی چۆکلێت بە چۆکلێتی بەلجیکی پڕکراوە و بە چینێکی تەواوی داپۆشراوە.']),
  f('chocolate_cake', 'كيك الچوكليت', 'Chocolate Cake', 'کێکی چۆکلێت', 3000, 'cake', '#b98d6b', ['cocoaCake', 'nutella', 'cream'], ['كيك كاكاو بطبقتين وحشوة نوتيلا، مزيّن بالكريمة.', 'Two layers of cocoa cake with a Nutella filling, topped with cream.', 'کێکی کاکاوی دوو چین بە ناوپڕی نوتێلا، بە کرێم ڕازاوەتەوە.']),
  f('blueberry_cake', 'بلوبيري كيك', 'Blueberry Cake', 'بلوبێری کێک', 3500, 'cake', '#bda2cc', ['blueberry', 'violetCream', 'rose'], ['نكهة بلوبيري مركّزة مع حبيبات البلوبيري، متوّجة بكريمة بنفسجية وورد مجفف.', 'Deep blueberry flavour with blueberry bits, crowned with violet cream and dried rose.', 'تامی چڕی بلوبێری لەگەڵ دەنکە بلوبێری، بە کرێمی وەنەوشەیی و گوڵی وشککراوە.'], { a: ['wheat'] }),
  f('lazy_cake', 'ليزي كيك', 'Lazy Cake', 'لەیزی کێک', 3500, 'cake', '#c69355', ['nutella', 'chocolateBits', 'biscuit'], ['نوتيلا وچوكليت مع قطع البسكت في قطعة واحدة كثيفة.', 'Nutella and chocolate with biscuit pieces in one dense slice.', 'نوتێلا و چۆکلێت لەگەڵ پارچە بسکیت لە یەک پارچەی چڕدا.']),
  f('chinese_cake', 'كيك صيني', 'Chinese Cake', 'کێکی چینی', 5000, 'cake', '#efb544', ['cotton', 'goldenTop'], ['كيكة هشّة بقوام فلفي خفيف كالقطن، ووجه ذهبي مخبوز.', 'A soft, fluffy cake as light as cotton, with a golden baked top.', 'کێکێکی نەرم و سووک وەک لۆکە، بە ڕوویەکی زێڕینی برژاو.'], { opts: CHINESE }),

  f('san_sebastian', 'سان سبستيان', 'San Sebastian', 'سان سێباستیان', 5000, 'cheesecake', '#cf8a4a', ['creamCheese', 'caramelTop', 'chocoSauce'], ['تشيز كيك بوجه مكرمل غامق وقلب كريمي يذوب من أول لقمة، مع لمسة صوص چوكليت.', 'Cheesecake with a dark caramelised top and a creamy heart that melts from the first bite, with a touch of chocolate sauce.', 'چیزکێک بە سەرێکی کاراملی تۆخ و ناوێکی کرێمی کە لە یەکەم لقمەوە دەتوێتەوە، لەگەڵ کەمێک سۆسی چۆکلێت.']),
  f('cheesecake_pistachio', 'تشيز كيك بستاشيو', 'Pistachio Cheesecake', 'چیزکێکی فستق', 5000, 'cheesecake', '#aebf52', ['biscuitBase', 'dutchCheese', 'pistachioSauce', 'pistachioNut', 'rose'], ['جبن هولندي عالي الجودة على قاعدة بسكت، مع صوص فستق ينساب على الأطراف، وفستق حلبي وورد مجفف.', 'High quality Dutch cheese on a biscuit base, with pistachio sauce running down the sides, pistachio nuts and dried rose.', 'پەنیری هۆڵەندی کوالێتی بەرز لەسەر بنکەی بسکیت، لەگەڵ سۆسی فستق، فستقی حەڵەبی و گوڵی وشککراوە.']),
  f('cheesecake_chocolate', 'تشيز كيك چوكليت', 'Chocolate Cheesecake', 'چیزکێکی چۆکلێت', 5000, 'cheesecake', '#b98257', ['biscuitBase', 'dutchCheese', 'darkSauce', 'hazelnut'], ['جبن هولندي عالي الجودة على قاعدة بسكت، مع صوص چوكليت غامق ينساب على الأطراف وحبة بندق.', 'High quality Dutch cheese on a biscuit base, with dark chocolate sauce running down the sides and a hazelnut.', 'پەنیری هۆڵەندی کوالێتی بەرز لەسەر بنکەی بسکیت، لەگەڵ سۆسی چۆکلێتی تۆخ و دەنکە فندقێک.']),
  f('cheesecake_lotus', 'تشيز كيك لوتس', 'Lotus Cheesecake', 'چیزکێکی لۆتس', 5000, 'cheesecake', '#d8913f', ['biscuitBase', 'dutchCheese', 'lotusSauce', 'lotusCrumbs'], ['جبن هولندي عالي الجودة على قاعدة بسكت، مع صوص لوتس ينساب على الأطراف وفتات بسكت لوتس.', 'High quality Dutch cheese on a biscuit base, with Lotus sauce running down the sides and Lotus crumbs.', 'پەنیری هۆڵەندی کوالێتی بەرز لەسەر بنکەی بسکیت، لەگەڵ سۆسی لۆتس و وردەی بسکیتی لۆتس.']),

  f('layer_cake', 'لير كيك', 'Layer Cake', 'لەیەر کێک', 3000, 'layer', '#dba04c', [...new Set(LAYER.list.flatMap((o) => o.parts))], ['كيك چوكليت بطبقات من الكريمة، يُقدَّم في علبته الذهبية. اختار نكهتك من الأربعة.', 'Chocolate cake layered with cream, served in its golden box. Pick one of four flavours.', 'کێکی چۆکلێت بە چینی کرێم، لە قوتووە زێڕینەکەیدا. یەکێک لە چوار تامەکە هەڵبژێرە.'], { opts: LAYER }),

  f('pizza_cookie', 'بيتزا كوكيز', 'Pizza Cookie', 'پیتزا کوکی', 3500, 'cookies', '#dd9540', ['cookie', 'almond', 'nutella'], ['كوكيز بحجم البيتزا مع اللوز وحشوة النوتيلا، تُقدَّم شرائح.', 'A cookie the size of a pizza, with almonds and a Nutella filling, served by the slice.', 'کوکییەک بە قەبارەی پیتزا، لەگەڵ بادەم و ناوپڕی نوتێلا، بە پارچە پێشکەش دەکرێت.'], { unit: 'slice' }),
  f('butter_cookies', 'كوكيز بالزبدة', 'Butter Cookies', 'کوکیزی کەرە', 3500, 'cookies', '#cf8159', [...new Set(COOKIE.list.flatMap((o) => o.parts))], ['مخبوزة بالزبدة الحيوانية: ريد ڤيلڤيت بحشوة چوكليت أبيض بلجيكي، نيويورك بحشوة دارك بلجيكي، ودبل چوكليت بلجيكي سويت.', 'Baked with real butter: red velvet with Belgian white chocolate, New York with Belgian dark chocolate, and sweet Belgian double chocolate.', 'بە کەرەی ئاژەڵی برژاوە: ڕێد ڤێڵڤێت بە چۆکلێتی سپی بەلجیکی، نیویۆرک بە دارکی بەلجیکی، و دەبڵ چۆکلێتی بەلجیکی.'], { unit: 'piece', opts: COOKIE }),

  f('dumpling_beef', 'دامبلنغ لحم', 'Beef Dumplings', 'دەمپلینگی گۆشت', 6000, 'dumplings', '#df9152', ['steamed', 'dough', 'beefFill', 'soySauce', 'spicyMayo'], ['8 قطع بعجينة طرية محشوة لحم بقري، تستوي عالبخار وتوصلك حارة ويا صوصين: صويا صوص وسبايسي مايونيز.', '8 pieces of soft dough filled with beef, steam cooked and served hot with two sauces: soy sauce and spicy mayo.', '8 پارچە لە هەویری نەرم بە ناوپڕی گۆشتی مانگا، بە هەڵم دەکوڵێت و بە گەرمی لەگەڵ دوو سۆس دێت: سۆسی سۆیا و مایۆنێزی توون.'], { opts: SAUCE, hot: true }),
  f('dumpling_chicken', 'دامبلنغ دجاج', 'Chicken Dumplings', 'دەمپلینگی مریشک', 5000, 'dumplings', '#e9b870', ['steamed', 'dough', 'chickenFill', 'soySauce', 'spicyMayo'], ['8 قطع بعجينة طرية محشوة دجاج، تستوي عالبخار وتوصلك حارة ويا صوصين: صويا صوص وسبايسي مايونيز.', '8 pieces of soft dough filled with chicken, steam cooked and served hot with two sauces: soy sauce and spicy mayo.', '8 پارچە لە هەویری نەرم بە ناوپڕی مریشک، بە هەڵم دەکوڵێت و بە گەرمی لەگەڵ دوو سۆس دێت: سۆسی سۆیا و مایۆنێزی توون.'], { opts: SAUCE, hot: true }),
];
export const ITEMS = [...DRINKS, ...FOOD];

export const byId = Object.fromEntries(ITEMS.map((d) => [d.id, d]));
/* ───── غير متوفر مؤقتاً ─────
   المفتاح: americano لصنف كامل، أو butter_cookies:red لنكهة، أو chinese_cake:family لحجم. الكاشير يوقفه، ويبقى موقوف لحد ما يرجّعه */
/** الأجزاء اللي تنوقف وحدها: النكهات والأحجام. الصوصات لا */
export const subsOf = (d) => (d.opts && d.opts.id !== 'sauce' ? d.opts.list : []);
export const STOCK = ITEMS.flatMap((d) => (subsOf(d).length ? subsOf(d).map((o) => `${d.id}:${o.id}`) : [d.id]));
const OFF = new Set();
export const isOff = (id, pick) => OFF.has(id) || (!!pick && OFF.has(`${id}:${pick}`));
/** يحط قائمة الموقوف، ويرجع true إذا تغيّر شي */
export function setOff(keys = []) {
  const was = [...OFF].sort().join(), ok = keys.filter((k) => STOCK.includes(k)); OFF.clear(); ok.forEach((k) => OFF.add(k));
  for (const d of ITEMS) { const s = subsOf(d); d.soldOut = OFF.has(d.id) || (s.length > 0 && s.every((o) => isOff(d.id, o.id))); }
  for (const x of Object.values(FACES).flat()) x.soldOut = isOff(x.id, x.pick);
  return was !== ok.sort().join();
}

/** القسم اللي ينلگى بيه الصنف. المشروب اللي ينعمل بارد وساخن إله مكان واحد: قسم البارد، والساخن يطلع من زر «ساخن» */
export const secOf = (d) => d.sec ?? d.cat;
export const inCat = (c) => ITEMS.filter((d) => secOf(d) === c && tempOf(d) !== 'hot');
/** أوجه الصنف: كل نكهة مصورة وجه لحالها (butter_cookies:red)، والباقين وجه واحد هو الصنف نفسه */
const FACES = Object.fromEntries(FOOD.filter((d) => d.opts?.faces).map((d) => [d.id, d.opts.list.map((o) => ({ ...d, key: `${d.id}:${o.id}`, pick: o.id, img: o.img, tint: o.tint, parts: o.parts, desc: o.desc, word: o.word ?? { ar: o.ar, en: o.en, ku: o.ku }, title: o.title ?? o.word }))]));
export const facesOf = (d) => FACES[d.id] ?? [d];
/** الصنف بوجه النكهة المختارة */
export const face = (d, pick) => facesOf(d).find((x) => x.pick === pick) ?? d;
/** كل الأصناف والأوجه باسمها: byId مع butter_cookies:red وأخواتها */
export const byKey = { ...byId, ...Object.fromEntries(Object.values(FACES).flat().map((d) => [d.key, d])) };
export const keyOf = (d) => d.key ?? d.id;
/** اسم ملف الصورة والمجسّم */
export const pic = (d) => d.img ?? d.id;
/** «كبير جداً» إله كوب خاص بالمحل (xlImg)؟ يطلع هو بدل الكوب العادي وين ما ينعرض هذا الحجم */
export const sized = (d, size) => (size === 'xl' && d.xlImg ? { ...d, img: d.xlImg } : d);
/** أصناف قديمة صارت نكهات بصنف واحد: السلال المحفوظة بموبايلات الزبائن تبقى تشتغل */
/** صنف واحد من مفتاحه (americano أو butter_cookies:red أو chinese_cake:small): اسمه الكامل وصورته وسعره، لشاشة الكاشير */
export const unitOf = (k) => { const [id, pick] = String(k).split(':'), d = byId[id]; if (!d) return null; const x = face(d, pick), o = pick && !x.key ? pickOf(d, pick) : null; return { key: k, id, pick, d, img: pic(x), ar: [(x.title ?? x).ar, o?.ar].filter(Boolean).join('، '), price: o?.price ?? d.price, side: d.food ?? 'drinks', cat: secOf(d) }; };
export const WAS = Object.fromEntries(LAYER.list.map((o) => [o.img, { id: 'layer_cake', pick: o.id }]));
export const catsOf = (dept) => CATS.filter((c) => c.dept === dept);
export const deptOf = (cat) => CATS.find((c) => c.id === cat).dept;
/** الرف اللي يسحب عليه الزبون: القسم كله رف واحد. المشاريب من أول شاي لآخر مشروب حار، والحلويات من أول كيكة لآخر كوكيز */
export const shelfOf = (cat) => catsOf(deptOf(cat)).flatMap((c) => inCat(c.id)).flatMap(facesOf);
/** الخيار اللي اختاره الزبون لصنف الأكل، أو أول خيار متوفر */
export const pickOf = (d, id) => d.opts && (d.opts.list.find((x) => x.id === id) ?? d.opts.list.find((x) => !isOff(d.id, x.id)) ?? d.opts.list[0]);
/** أقل سعر للصنف يختلف حسب الحجم؟ نكتب «من» */
export const fromPrice = (d) => !!d.xl || !!d.opts?.list.some((x) => x.price);

/** مكونات الطلب نفسه: مكونات النكهة المختارة بس، والصوص اللي ما ينختار ما ينحسب */
export const partsOf = (d, pick) => { if (d.opts?.faces && pick) return pickOf(d, pick).parts; const skip = d.opts?.id === 'sauce' ? { soy: 'spicyMayo', spicy: 'soySauce' }[pick] : ''; return d.parts.filter((i) => i !== skip); };
/** تنبيهات الحساسية حسب المكونات والإضافات */
export function allergensOf(d, extras = [], pick) {
  const s = new Set([...(d.a ?? []), ...partsOf(d, pick).flatMap((i) => ING[i].a ?? [])]);
  if (extras.includes('protein')) { s.add('milk'); if (d.cat === 'protein') s.add('nuts'); }
  return [...s];
}
const MORE = { ar: 'زيادة ', en: 'More ', ku: 'زیادە ' };
/** الإضافات المسموحة لهذا المشروب */
export const extrasOf = (d) => (d.food ? [] : EXTRAS.filter((e) => !d.no?.includes(e.id)));
/** سعر الإضافة لهذا المشروب: بروتين بلس بدون زيادة على مشروبات البروتين */
export const extraPrice = (e, d) => (e.id === 'protein' && d.cat === 'protein' ? 0 : e.price);
/** إذا الإضافة موجودة أصلاً بالمشروب تنكتب «زيادة بوبل» حتى ما يتخربط الزبون ولا الكادر */
export const extraName = (e, d, lang) => (e.id === 'protein' && d?.cat === 'protein' ? PROTEIN_PLUS[lang] : d?.parts.includes(e.id) ? MORE[lang] + (lang === 'en' ? e.en.toLowerCase() : e[lang]) : e[lang]);
