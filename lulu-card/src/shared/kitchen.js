// مطبخ لولو: قواعد اللعبة بمكان واحد. يستخدمها السيرفر، واللعبة بالموبايل، والنسخة التجريبية، حتى الحساب يطلع نفسه بكل مكان.
// اللعبة تبيّن تسلسل التحضير بس. المحل طلب ما تنكشف المقادير: رقم الميزان وهمي وعشوائي (kitchen.js)، وما ينكتب أي مقدار حقيقي بهذا الملف.
import { ymdPlus, ymdDiff } from './program.js';

// ---------- المكونات ----------
// how: شلون ينحط بالكوب (scoop = ملعقة عالميزان، pour = صب، coffee = جهاز القهوة، add = ينزل بالخلاط أو الشيكر أو البتشر بس)
export const INGREDIENTS = {
  espresso: { name: 'إسبريسو', how: 'coffee', c: '#3B1D0E' },
  water: { name: 'ماء', how: 'pour', c: '#CFE6EE' },
  ice: { name: 'ثلج', how: 'add', c: '#DDEFF6' },
  milk: { name: 'حليب', how: 'pour', c: '#FBF4E8' },
  laban: { name: 'لبن', how: 'pour', c: '#FDFBF4' },
  matcha: { name: 'ماتشا', how: 'pour', c: '#7BA23F' },
  choco: { name: 'شوكولاتة', how: 'pour', c: '#5A2E1A' },
  caramel: { name: 'صوص الكراميل', how: 'add', c: '#B4661C' },
  mix: { name: 'خلطة التوبنك', how: 'pour', c: '#E9A93C' },
  blacktea: { name: 'الشاي الأسود', how: 'pour', c: '#A8431A' },
  lemonjuice: { name: 'عصير الليمون', how: 'add', c: '#F4E38C' },
  chinatea: { name: 'الشاي الصيني', how: 'pour', c: '#CC4634' },
  pearl: { name: 'بوبل بالكراميل', how: 'scoop', c: '#4A2412' },
  corn: { name: 'ذرة', how: 'scoop', c: '#F2B632' },
  strawberry: { name: 'فراولة', how: 'scoop', c: '#C8202F' },
  mango: { name: 'قطع مانجو', how: 'scoop', c: '#F6A81C' },
  peach: { name: 'قطع خوخ', how: 'scoop', c: '#F0913B' },
  cocojelly: { name: 'جلي جوز الهند', how: 'scoop', c: '#E4EDF2' },
  sago: { name: 'ساغو', how: 'scoop', c: '#F1F1EC' },
  bobo: { name: 'بوبو بوبس', how: 'scoop', c: '#E2354B' },
  pomegranate: { name: 'حب الرمان', how: 'scoop', c: '#A9152B' },
  lemon: { name: 'ليمون', how: 'add', c: '#F3DC4A' },
  mint: { name: 'نعناع', how: 'add', c: '#3E8E41' },
  passion: { name: 'باشن فروت', how: 'add', c: '#E8A21C' },
  apricot: { name: 'مشمش', how: 'add', c: '#F09A3E' },
  banana: { name: 'موز', how: 'add', c: '#F6DE8D' },
  dragon: { name: 'فاكهة التنين', how: 'add', c: '#D81B60' },
  pistachio: { name: 'فستق حلبي', how: 'add', c: '#8FA84A' },
  pistacream: { name: 'كريمة فستق', how: 'add', c: '#B7C77A' },
  nuts: { name: 'جوز طبيعي', how: 'add', c: '#A9743F' },
  protstraw: { name: 'بروتين فراولة', how: 'add', c: '#F2A3B0' },
  protoreo: { name: 'بروتين اوريو', how: 'add', c: '#8D817A' },
};
// الجوز ينضاف بس للبروتين بلس، فالطلب باللعبة ينگال باسمه الكامل
export const callName = (d) => d.call || d.name;
export const ingName = (k) => INGREDIENTS[k]?.name || '';

// ---------- الأصناف الـ 40 ----------
// الخطوات من «دليل طرق تحضير المشروبات» مال المحل، مرتبة حتى اللعب يمشي سلس:
//   مكوّن:.24       ينختار من البار، وبعده كميته بالضغط، ويوصل لهذا الارتفاع من الكوب (1 = الحافة). ارتفاع رسم من صورة المنيو، مو مقدار
//   مكوّن@.6        نفسها، بس ينصب بالشيكر (الرقم ارتفاعه بالشيكر)
//   +مكوّن          ينزل مباشرة بالوعاء (الخلاط أو الشيكر أو بتشر الحليب)
//   مكوّن~          صوص ينرسم على جدار الكوب بحركة دائرية (و:.12 إذا يتجمع منه بالقاع)
//   ~ice ~mash ~shake ~stir ~sprinkle ~art   حركات باليد: ثلج، هرس، رج، تحريك، رشّة، صبّة الحليب من البتشر
//   !blend !steam   جهاز بالضغط، و!dump ينصب الوعاء بالكوب لوحده
//   seal تغليف، serve تسليم بدون كبس، lid غطا
// art: اسم صورة الكوب بالمنيو. cup: cold كبير، coffee كوب القهوة، hot ورقي (style شكله). top: شنو ينرش بالآخر
export const FILL = 0.94; // الكوب المضبوط يوصل لهذا الارتفاع قبل التغليف
const VESSEL = [['~shake', 'shaker'], ['!dump', 'shaker'], ['!steam', 'pitcher'], ['!blend', 'blender']];
const d = (id, key, art, name, price, cup, cat, make, extra = {}) => {
  const vessel = VESSEL.find(([t]) => make.includes(t))?.[1] || null; const steps = []; const lay = []; let at = 0;
  const words = make.split(' '), twice = vessel === 'pitcher' ? words.indexOf('!blend') : -1; // ينخلط بالخلاط أول، وبعدها يتسخن بالبتشر
  for (const [i, w] of words.entries()) {
    const [, sign, ing, wavy, how, n] = w.match(/^([+~!]?)([a-z]+)(~?)(?:([:@])([.\d]+))?$/); const v = Number(n) || 0; const s = {};
    if (sign === '+') Object.assign(s, { pick: ing, tool: 'add', into: i < twice ? 'blender' : vessel });
    else if (sign) Object.assign(s, { tool: ing, auto: true }, ing === 'mash' && vessel === 'shaker' && { into: 'shaker' });
    else if (['seal', 'serve', 'lid'].includes(ing)) Object.assign(s, { tool: ing, auto: true });
    else Object.assign(s, { pick: ing, ing, tool: wavy ? 'drizzle' : INGREDIENTS[ing].how }, how === '@' && { into: 'shaker', to: v });
    if (how === ':') { s.h = Math.round((v - at) * FILL * 1000) / 1000; lay.push([s.ing || 'mix', at, v]); s.b = lay.length - 1; at = v; }
    if (s.tool === 'sprinkle') s.ing = extra.top;
    steps.push(s);
  }
  return { id, key, art, name, price, cup, cat, vessel, lay, steps, close: steps.at(-1).tool, ...extra };
};
export const DRINKS = [
  d(1, 'americano', 'americano', 'أمريكانو', 4000, 'coffee', 'coffee', 'espresso@.3 water@.62 +ice ~shake:1 seal'),
  d(2, 'spanish', 'spanish_latte', 'سبانيش لاتيه', 5000, 'coffee', 'coffee', 'milk:.59 ~ice espresso:1 seal'),
  d(3, 'matchalatte', 'matcha_latte', 'لاتيه ماتشا', 5500, 'coffee', 'coffee', 'espresso:.36 ~ice milk:.62 matcha:1 seal'),
  d(4, 'chocolatte', 'chocolate_latte', 'لاتيه الشوكولاتة', 5500, 'coffee', 'coffee', 'choco~:.26 milk:.64 ~ice espresso:1 seal'),
  d(5, 'bubblelatte', 'bubble_latte', 'لاتيه ببل', 5500, 'coffee', 'coffee', 'pearl:.33 milk:.68 ~ice espresso:1 seal'),
  d(6, 'hotchoco', 'hot_chocolate', 'هوت چوكليت', 5000, 'hot', 'milk', 'choco:.4 +milk !steam ~art:1 ~sprinkle serve', { style: 'cocoa', top: 'choco' }),
  d(7, 'cornmilk', 'corn_milk', 'حليب الذرة', 5000, 'hot', 'milk', '+corn +milk !blend !steam ~art:1 serve', { style: 'corn', mixed: 'cornmilk' }),
  d(8, 'caramelmilk', 'caramel_bubble_milk', 'بوبل كراميل بالحليب', 5500, 'cold', 'milk', 'pearl:.36 caramel~ milk:1 ~ice seal'),
  d(9, 'caramelcoffee', 'caramel_bubble_coffee', 'بوبل كراميل بالقهوة', 6500, 'cold', 'milk', 'pearl:.31 caramel~ milk:.74 ~ice espresso:1 seal'),
  d(10, 'matchastraw', 'strawberry_matcha', 'ماتشا الفراولة', 6500, 'cold', 'fresh', 'strawberry:.24 ~mash cocojelly:.34 ~ice milk:.62 matcha:1 seal'),
  d(11, 'matchachoco', 'matcha_chocolate', 'شوكولاتة ماتشا', 5500, 'cold', 'fresh', 'choco~:.26 milk:.58 ~ice matcha:1 seal'),
  d(12, 'mangostraw', 'mango_strawberry_milk', 'مانجو وفراولة بالحليب', 6500, 'cold', 'fresh', 'strawberry:.23 ~mash mango:.4 milk:1 ~ice seal'),
  d(13, 'lemonmint', 'lemon_mint_yogurt', 'ليمون ونعناع باللبن', 5500, 'cold', 'fresh', '+mint +ice +lemon laban@.66 ~shake:1 seal'),
  d(14, 'sagostraw', 'strawberry_sago', 'ساغو الفراولة', 6500, 'cold', 'sago', 'strawberry:.16 ~mash sago:.34 milk:.55 +strawberry +ice !blend:1 seal'),
  d(15, 'sagomango', 'mango_sago', 'ساغو المانجو', 6500, 'cold', 'sago', 'mango:.22 sago:.42 milk:.65 +mango +ice !blend:1 seal'),
  d(16, 'smoothiemango', 'mango_smoothie', 'سموذي المانجو', 5500, 'cold', 'smoothie', 'mango:.21 bobo:.38 +mango +mix +ice !blend:1 seal'),
  d(17, 'smoothiestraw', 'strawberry_smoothie', 'سموذي الفراولة', 5500, 'cold', 'smoothie', 'cocojelly:.25 +strawberry +mix +ice !blend:1 seal'),
  d(18, 'smoothiechoco', 'chocolate_smoothie', 'سموذي الشوكولاتة', 5500, 'cold', 'smoothie', 'choco~:.12 +banana +choco +milk +ice !blend:1 seal'),
  d(19, 'smoothiepeach', 'yellow_peach_smoothie', 'سموذي الخوخ', 5500, 'cold', 'smoothie', 'peach:.21 bobo:.4 +peach +mix +ice !blend:1 seal'),
  d(20, 'smoothielemon', 'lemon_smoothie', 'سموذي الليمون', 5500, 'cold', 'smoothie', 'bobo:.21 +lemon +mix +ice !blend:1 seal'),
  d(21, 'smoothieapricot', 'apricot_smoothie', 'سموذي المشمش', 5500, 'cold', 'smoothie', 'cocojelly:.2 +apricot +mix +ice !blend:1 seal', { bits: [0] }),
  d(22, 'shakebanana', 'banana_dragonfruit_milkshake', 'ميلك شيك الموز', 5500, 'cold', 'shake', 'bobo:.28 +banana +dragon +milk +ice !blend:1 seal'),
  d(23, 'shakepistachio', 'pistachio_milkshake', 'ميلك شيك الفستق', 6500, 'cold', 'shake', 'pistacream~ +pistachio +pistacream +milk +ice !blend:1 ~sprinkle serve', { top: 'pistachio' }),
  d(24, 'proteinstraw', 'strawberry_protein', 'طاقة بروتين فراولة', 6500, 'cold', 'protein', 'bobo:.19 +mango +milk +protstraw +ice !blend:1 ~sprinkle seal', { top: 'nuts', call: 'طاقة بروتين فراولة بلس' }),
  d(25, 'proteinoreo', 'oreo_protein', 'طاقة بروتين اوريو', 6500, 'cold', 'protein', 'bobo:.27 +banana +milk +protoreo +ice !blend:1 seal'),
  d(26, 'peachspring', 'yellow_peach_four_seasons', 'ربيع الخوخ', 5500, 'cold', 'tea', 'peach:.24 bobo:.43 chinatea@.62 ~shake:1 seal'),
  d(27, 'lemonjasmine', 'lemon_jasmine_green_tea', 'شاي الياسمين والليمون', 5000, 'cold', 'tea', '+lemon mix@.55 +lemonjuice ~shake:1 seal'),
  d(28, 'mintjasmine', 'mint_lemon_jasmine_tea', 'شاي الياسمين والليمون بالنعناع', 5000, 'cold', 'tea', '+mint +ice ~mash +lemon +lemonjuice mix@.62 !dump:1 seal'),
  d(29, 'pomegranatetea', 'pomegranate_lemon_tea', 'شاي الرمان والليمون', 5500, 'cold', 'tea', 'pomegranate:.23 +lemon mix@.6 ~shake:1 seal'),
  d(30, 'passiontea', 'passion_fruit_jasmine_tea', 'شاي الباشن فروت والياسمين', 6000, 'cold', 'tea', 'cocojelly:.17 +lemon +passion mix@.6 ~shake:1 seal'),
  d(31, 'blacklemon', 'lemon_black_tea', 'شاي أسود بالليمون', 5500, 'cold', 'tea', '+lemon +ice blacktea@.58 +lemonjuice ~shake:1 seal'),
  d(32, 'bubblemilk', 'bubble_milk_tea', 'شاي حليب بالبوبل', 5500, 'hot', 'milk', 'pearl:.4 milk:1 ~ice lid', { style: 'pink' }),
  d(33, 'hotamericano', 'hot_americano', 'أمريكانو ساخن', 4000, 'hot', 'hotcoffee', 'espresso:.5 +water !steam ~art:1 serve', { style: 'white' }),
  d(34, 'hotspanish', 'hot_spanish_latte', 'سبانيش لاتيه ساخن', 5000, 'hot', 'hotcoffee', 'espresso:.4 +milk !steam ~art:1 serve', { style: 'white' }),
  d(35, 'hotchocolatte', 'hot_chocolate_latte', 'لاتيه الشوكولاتة ساخن', 5500, 'hot', 'hotcoffee', 'espresso:.3 choco:.5 ~stir +milk !steam ~art:1 serve', { style: 'white' }),
  d(36, 'hotmatcha', 'hot_matcha_latte', 'لاتيه ماتشا ساخن', 5500, 'hot', 'hotcoffee', 'espresso:.25 matcha:.5 +milk !steam ~art:1 serve', { style: 'white' }),
  d(37, 'hotbubble', 'hot_bubble_latte', 'لاتيه ببل ساخن', 5500, 'hot', 'hotcoffee', 'pearl:.28 espresso:.5 +milk !steam ~art:1 serve', { style: 'white' }),
  d(38, 'hotcaramelmilk', 'hot_caramel_bubble_milk', 'بوبل كراميل بالحليب ساخن', 5500, 'hot', 'milk', 'pearl:.3 caramel~ +milk !steam ~art:1 serve', { style: 'pink' }),
  d(39, 'hotcaramelcoffee', 'hot_caramel_bubble_coffee', 'بوبل كراميل بالقهوة ساخن', 6500, 'hot', 'milk', 'pearl:.28 caramel~ espresso:.5 +milk !steam ~art:1 serve', { style: 'blue' }),
  d(40, 'hotbubblemilk', 'hot_bubble_milk_tea', 'شاي حليب بالبوبل ساخن', 5500, 'hot', 'milk', 'pearl:.32 +milk !steam ~art:1 serve', { style: 'pink' }),
];
export const CATEGORIES = { coffee: 'القهوة الباردة', hotcoffee: 'القهوة الحارة', milk: 'الحليب والبوبل', tea: 'شاي الفواكه', fresh: 'الحليب الطازج', sago: 'الساغو', smoothie: 'السموذي', shake: 'الميلك شيك', protein: 'البروتين' };
export const drinkById = (id) => DRINKS.find((x) => x.id === Number(id)) || null;
export const drinkByKey = (key) => DRINKS.find((x) => x.key === key) || null;

// الخطوات اللي يسويها اللاعب: اختيار (pick)، وكمية بالضغط، وحركات باليد
export const AMOUNT = ['scoop', 'pour', 'coffee', 'blend', 'steam'];
export const MOVES = ['ice', 'mash', 'shake', 'drizzle', 'stir', 'sprinkle', 'art'];
export const stepsOf = (drink) => drink.steps;
export const pickSteps = (drink) => drink.steps.filter((s) => s.pick);
export const amountSteps = (drink) => drink.steps.filter((s) => AMOUNT.includes(s.tool));
export const moveSteps = (drink) => drink.steps.filter((s) => MOVES.includes(s.tool));

// ---------- الجولة ----------
export const ROUND_MS = 45000; // وقت الشغل بس: التنقل بين المحطات ما ينحسب
export const STAR_AT = [40, 65, 85];
export const starsFor = (score) => STAR_AT.filter((x) => score >= x).length;

// الصعوبة تزيد ويا النجوم: خيارات أكثر، حركة أسرع، ومنطقة «مضبوط» أضيق
export const difficulty = (stars) => levelRules(stars >= 40 ? 4 : stars >= 24 ? 3 : stars >= 12 ? 2 : stars >= 4 ? 1 : 0);
export function levelRules(level) {
  const lvl = Math.min(4, Math.max(0, Number(level) || 0));
  return { level: lvl, options: [3, 4, 4, 5, 6][lvl], speed: [1, 1.1, 1.2, 1.32, 1.45][lvl], win: [0.1, 0.09, 0.08, 0.07, 0.06][lvl], recipe: lvl >= 3 ? 'peek' : 'show' };
}
// مستوى المطبخ: لقب يكبر ويا النجوم، وكل مستوى أصعب وأحلى
export const LEVELS = [{ at: 0, name: '[متدرب|متدربة]' }, { at: 4, name: '[مساعد شيف|مساعدة شيف]' }, { at: 12, name: '[شيف|شيفة]' }, { at: 24, name: '[شيف أول|شيفة أولى]' }, { at: 40, name: 'أسطورة المطبخ' }];
export function levelOf(stars) { let i = 0; LEVELS.forEach((l, n) => { if (stars >= l.at) i = n; }); const next = LEVELS[i + 1] || null; return { i, name: LEVELS[i].name, from: LEVELS[i].at, to: next?.at ?? null, next: next?.name || null }; }
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// دقة الكمية: 1 = مضبوط. داخل المنطقة الخضرة كاملة، وبعدها تنزل لحد الصفر بفرق النص
export function accuracy(amount, win = 0.1) {
  const v = Number(amount);
  if (!Number.isFinite(v)) return 0;
  const diff = Math.abs(v - 1);
  return diff <= win ? 1 : clamp(1 - (diff - win) / (0.5 - win), 0, 1);
}
export const parMs = (drink) => 1500 + pickSteps(drink).length * 1500 + amountSteps(drink).length * 2000 + moveSteps(drink).length * 1500;
// أقل وقت ممكن فعلاً (أقل منه يعني النتيجة مو من لعب حقيقي)
export const minMs = (drink) => 200 * pickSteps(drink).length + 450 * amountSteps(drink).length + 250 * moveSteps(drink).length;

// log: { wrong: عدد الغلطات، amounts: [كمية كل خطوة كمية]، picks: كم مكوّن انحط صح، moves: كم حركة كملت }
export function scoreRound(drink, log = {}, ms = ROUND_MS, win = 0.1) {
  const picks = pickSteps(drink).length; const need = amountSteps(drink).length; const moves = moveSteps(drink).length;
  const done = clamp(Math.trunc(Number(log.picks) || 0), 0, picks);
  const wrong = clamp(Math.trunc(Number(log.wrong) || 0), 0, 40);
  const amounts = (Array.isArray(log.amounts) ? log.amounts : []).slice(0, need);
  const complete = done === picks && amounts.length === need && Math.trunc(Number(log.moves) || 0) >= moves && ms <= ROUND_MS + 400;
  const order = clamp(Math.round((40 * done) / picks) - wrong * 5, 0, 40);
  const amount = Math.round((40 * amounts.reduce((a, v) => a + accuracy(v, win), 0)) / need);
  const speed = complete ? Math.round(20 * clamp((ROUND_MS - ms) / (ROUND_MS - parMs(drink)), 0, 1)) : 0;
  const score = order + amount + speed;
  return { order, amount, speed, score, complete, stars: complete ? starsFor(score) : Math.min(1, starsFor(score)) };
}

// ---------- إعدادات صاحب المحل ----------
export const GAME_DEFAULTS = { game_enabled: true, game_tries: 3, game_points: [1, 3, 5], game_month_cap: 100, game_pending_days: 7, game_drink: '', game_champion: true };
export function gameSettings(s = {}) {
  const int = (v, a, b, dflt) => { const n = Math.trunc(Number(v)); return n >= a && n <= b ? n : dflt; };
  const p = Array.isArray(s.game_points) ? s.game_points : GAME_DEFAULTS.game_points;
  return {
    enabled: s.game_enabled !== false,
    tries: int(s.game_tries, 1, 10, 3),
    points: [0, 1, 2].map((i) => int(p[i], 0, 20, GAME_DEFAULTS.game_points[i])),
    monthCap: int(s.game_month_cap, 0, 500, 100),
    pendingDays: int(s.game_pending_days, 1, 30, 7),
    drink: drinkByKey(s.game_drink) ? s.game_drink : '',
    champion: s.game_champion !== false,
  };
}
export const pointsForStars = (stars, g) => (stars >= 1 ? g.points[stars - 1] : 0);

// ---------- كل يوم شي جديد ----------
const dayNo = (ymd) => Math.floor(Date.parse(`${ymd}T12:00:00Z`) / 86400000);
export function hash(str) { let h = 2166136261; for (const c of String(str)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
// صنف اليوم: اللي اختاره صاحب المحل، وإذا ما اختار يتبدل لوحده كل يوم وما يتكرر قبل ما تخلص كل الأصناف
export function drinkOfDay(ymd, g) {
  if (g?.drink) return drinkByKey(g.drink);
  return DRINKS[(dayNo(ymd) * 7 + 3) % DRINKS.length];
}
// ضيف اليوم: واحد من العائلة يطلب، ويختلف من زبون لزبون ومن يوم ليوم.
// السبت تبدي بطولة جديدة، وأول طلب بيها دائماً من عمر، أبو لولو
export const GUESTS = ['mom', 'omar', 'dad', 'teta', 'leo', 'noor', 'bao', 'lin', 'zain', 'mimi', 'jiddo', 'lulu'];
const opening = (ymd, turn) => turn === 0 && ymd === weekStart(ymd);
export const guestOfDay = (ymd, cardKey, turn = 0) => (opening(ymd, turn) ? 'omar' : GUESTS[(dayNo(ymd) + hash(cardKey) + turn * 5) % GUESTS.length]);
export const OMAR_OPENING = ['بطولة جديدة بدت! وأول طلب إلي: {drink}.', 'أسبوع جديد، ونبديه سوية بـ {drink}!'];
export const GUEST_LINES = {
  mom: ['[يمه|يمه] سوّيلي {drink}، وخليه مرتب.', 'اليوم مشتهية {drink}. [تكدر|تكدرين]؟'],
  omar: ['أني أذوگ كل صنف بنفسي. دور {drink}!', '{drink} لضيف عزيز، و[تعرف|تعرفين] شلون أحبه: مضبوط.'],
  dad: ['واحد {drink} من [إيدك|إيدچ]، والحساب عليّ!', '{drink} لو سمحت، والضيوف ينتظرون.'],
  teta: ['[حبيب|حبيبة] تيتا، {drink} بس لا [تستعجل|تستعجلين].', 'تيتا تريد {drink}، وعلى [ذوقك|ذوقچ].'],
  leo: ['[أتحداك|أتحداچ]: {drink} بأقل من 20 ثانية!', '{drink} بسرعة، عندي مباراة!'],
  noor: ['أريد {drink}، والطبقات تكون مرتبة.', 'خاطري بـ {drink} حلو للتصوير.'],
  bao: ['امتحان الشيفات: {drink}، والميزان ما يجامل!', '{drink} مضبوط ميّة بالميّة، يلا يا [شيف|شيفة].'],
  lin: ['[تسويلي|تسويلي] {drink} ونسولف؟', 'سمعت {drink} مالكم يخبّل، أجربه؟'],
  zain: ['{drink}، بسيط ومضبوط.', 'مثل كل مرة: {drink}.'],
  mimi: ['{drink} ويا كيكة، شنو [رأيك|رأيچ]؟', 'أريد {drink} لونه يفتح النفس.'],
  jiddo: ['على [مهلك|مهلچ] وسوّي {drink} لجدو.', '{drink}، [وتذكر|وتذكري]: الترتيب قبل السرعة.'],
  lulu: ['يلااا، {drink} إلي!', 'المطبخ زحمة! نبدي بـ {drink}.'],
};
export const guestLine = (guest, ymd, turn = 0) => { const l = guest === 'omar' && opening(ymd, turn) ? OMAR_OPENING : GUEST_LINES[guest] || GUEST_LINES.lulu; return l[(dayNo(ymd) + turn) % l.length]; };

// تلميح عن ضيف باچر: يشوّق بدون ما يگول الاسم
export const GUEST_HINT = { mom: 'ضيف باچر [يعرفك|يعرفچ] زين، ويحب الترتيب.', omar: 'ضيف باچر يذوگ كل صنف بنفسه.', dad: 'ضيف باچر عنده عزيمة كبيرة.', teta: 'ضيف باچر حنون، وما يحب الاستعجال.', leo: 'ضيف باچر يعشق التحدي والسرعة.', noor: 'ضيف باچر يحب الطبقات المرتبة.', bao: 'ضيف باچر شيف، وعينه على الكمية.', lin: 'ضيف باچر يعرف بالنكهات زين.', zain: 'ضيف باچر مستعجل على شغله.', mimi: 'ضيف باچر صغير، وطلبه كبير.', jiddo: 'ضيف باچر عنده سوالف حلوة.', lulu: 'ضيف باچر صاحبة المطبخ نفسها!' };

// ---------- فتح الأصناف ----------
export const FREE_DRINKS = [8, 16, 1, 6, 12, 17]; // من البداية: واحد من كل نوع
const ORDER = [...FREE_DRINKS, ...DRINKS.map((x) => x.id).filter((id) => !FREE_DRINKS.includes(id))];
export const starsNeeded = (id) => Math.max(0, (ORDER.indexOf(Number(id)) - FREE_DRINKS.length + 1) * 2);
export const unlockOrder = () => ORDER.slice();

// ---------- الأسبوع: من السبت للجمعة ----------
export const weekStart = (ymd) => ymdPlus(ymd, -((new Date(`${ymd}T12:00:00Z`).getUTCDay() + 1) % 7));
export const weekEnd = (ymd) => ymdPlus(weekStart(ymd), 6);
// days: [{ card_id, ymd, best, at }] لأسبوع واحد. المجموع = أحسن درجة بكل يوم، والتعادل يفوز بيه اللي وصل للمجموع أول
// top: كم يوم ينحسب من الأسبوع. ويا الدوري: أحسن 4 أيام بس، حتى اللي فاته يوم بعده يگدر يفوز، والتعادل للأسرع
export const BEST_DAYS = 4;
export function weekBoard(days, top = 7) {
  const m = new Map();
  for (const r of days) {
    if (!(r.best > 0)) continue;
    const x = m.get(r.card_id) || { cardId: r.card_id, list: [], at: '' };
    x.list.push(r); if (r.at > x.at) x.at = r.at;
    m.set(r.card_id, x);
  }
  return [...m.values()].map(({ list, ...x }) => {
    const l = list.sort((a, b) => b.best - a.best || (a.ms || 0) - (b.ms || 0)).slice(0, top);
    return { ...x, total: l.reduce((a, r) => a + r.best, 0), days: list.length, ms: l.reduce((a, r) => a + (r.ms || 0), 0) };
  }).sort((a, b) => b.total - a.total || (top < 7 ? a.ms - b.ms : 0) || (a.at < b.at ? -1 : a.at > b.at ? 1 : 0)).map((x, i) => ({ ...x, position: i + 1 }));
}
export function streakOf(days, today) {
  const set = new Set(days.map((r) => r.ymd));
  let n = 0; let at = set.has(today) ? today : ymdPlus(today, -1);
  while (set.has(at)) { n++; at = ymdPlus(at, -1); }
  return n;
}

// ---------- مهمة الأسبوع ----------
// كل أسبوع مهمة، والجائزة لون جديد لملابس الشخصية (ما تكلف المحل شي)
export const MISSIONS = [
  { key: 'visit2', goal: 2, text: '[زورنا|زورينا] مرتين هذا الأسبوع', of: (x) => x.visits },
  { key: 'perfect3', goal: 3, text: '[خذ|خذي] 3 نجوم بثلاث أصناف مختلفة', of: (x) => x.perfectDrinks },
  { key: 'days4', goal: 4, text: '[العب|العبي] أربع أيام هذا الأسبوع', of: (x) => x.playDays },
  { key: 'visitplay', goal: 1, text: '[اشترِ|اشتري] مشروب بيوم [لعبت|لعبتي] بيه', of: (x) => x.visitAndPlay },
  { key: 'newdrink', goal: 2, text: '[حضّر|حضّري] صنفين ما [جربتهم|جربتيهم] قبل', of: (x) => x.newDrinks },
  { key: 'score250', goal: 250, text: '[اجمع|اجمعي] 250 درجة بالأسبوع', of: (x) => x.weekTotal },
];
export const missionOfWeek = (ymd) => MISSIONS[Math.floor(dayNo(weekStart(ymd)) / 7) % MISSIONS.length];

// ---------- الملابس ----------
// الزي (0 لـ 4) ينفتح بالرتبة. الألوان بالنجوم والأيام المتتالية والمهمات. والإكسسوارات بالألبوم واللعب
export const COLORS = [
  { key: 'base', name: 'اللون الأصلي', c: null, free: true },
  { key: 'jade', name: 'يشم', c: '#2E8B6A', free: true },
  { key: 'rose', name: 'وردي', c: '#D9688F', need: { stars: 6 }, why: '6 نجوم' },
  { key: 'royal', name: 'أزرق ملكي', c: '#2F5DB3', need: { stars: 15 }, why: '15 نجمة' },
  { key: 'plum', name: 'بنفسجي', c: '#7B4BA6', need: { streak: 3 }, why: 'لعب 3 أيام متتالية' },
  { key: 'gold', name: 'ذهبي', c: '#C8932B', need: { streak: 7 }, why: 'لعب 7 أيام متتالية' },
  { key: 'mint', name: 'نعناعي', c: '#6DBFA8', need: { missions: 1 }, why: 'أول مهمة أسبوع' },
  { key: 'night', name: 'ليلي', c: '#30354A', need: { missions: 3 }, why: '3 مهمات أسبوع' },
  { key: 'blush', name: 'وردي بودر', c: '#EFA9BC', free: true },
  { key: 'sky', name: 'سماوي', c: '#7DB4E6', free: true },
  { key: 'cherry', name: 'كرزي', c: '#B4213A', free: true },
  { key: 'lilac', name: 'لافندر', c: '#B79BDD', free: true },
  { key: 'peach', name: 'خوخي', c: '#F2A27C', need: { stars: 3 }, why: '3 نجوم' },
  { key: 'ivory', name: 'عاجي', c: '#EADFC8', need: { stars: 4 }, why: '4 نجوم' },
  { key: 'olive', name: 'زيتي', c: '#6F7A3A', need: { stars: 8 }, why: '8 نجوم' },
  { key: 'black', name: 'أسود فخم', c: '#232021', need: { stars: 12 }, why: '12 نجمة' },
  { key: 'wine', name: 'عنابي', c: '#6E1B2E', need: { streak: 2 }, why: 'لعب يومين متتالية' },
  { key: 'teal', name: 'بترولي', c: '#1F6F78', need: { streak: 5 }, why: 'لعب 5 أيام متتالية' },
];
// النقشات تنرسم على قماش الملابس نفسه وتتحرك وياه (public/js/fabric.js)
export const PATTERNS = [
  { key: 'plain', name: 'سادة', free: true },
  { key: 'flower', name: 'ورد', free: true },
  { key: 'dots', name: 'منقّط', free: true },
  { key: 'stripe', name: 'مخطّط', free: true },
  { key: 'heart', name: 'قلوب', need: { stars: 5 }, why: '5 نجوم' },
  { key: 'check', name: 'كاروهات', need: { stars: 7 }, why: '7 نجوم' },
  { key: 'star', name: 'نجوم', need: { stars: 9 }, why: '9 نجوم' },
  { key: 'brand', name: 'نقشة CHA i ENJOY', need: { stickers: 1 }, why: 'أول ملصق بالألبوم' },
  { key: 'gold', name: 'تطريز ذهبي', need: { looks: 7 }, why: '7 ستايلات بالخزانة' },
];
export const PROPS = [
  { key: 'none', name: 'بدون', free: true },
  { key: 'cup', name: 'المشروب المفضل', free: true },
  { key: 'glasses', name: 'نظارة شمسية', need: { stars: 10 }, why: '10 نجوم' },
  { key: 'scarf', name: 'لفاف شتوي', need: { stickers: 1 }, why: 'أول ملصق بالألبوم' },
  { key: 'medal', name: 'ميدالية الشيف', need: { stars: 30 }, why: '30 نجمة' },
  { key: 'bow', name: 'فيونكة ذهبية', need: { stickers: 5 }, why: '5 ملصقات بالألبوم' },
  { key: 'crown', name: 'شارة البطل', need: { champion: 1 }, why: 'الفوز ببطل الأسبوع' },
];
// ستايل اليوم: كل يوم لوك كامل هدية للي يلبسه. لون ونقشة بس (ومشروبه)، حتى الشخصية تبقى بحركتها الحقيقية وهي لابسته؛
// الإكسسوارات إلها تبويبها، وتطلع على المجسّم الخفيف. اللي ينلبس يبقى بالخزانة للأبد، والباقي ينتظر دوره، فالمجموعة تكبر يوم ورا يوم
const DL = (key, name, color, pat, prop = 'none') => ({ key, name, color, pat, prop });
export const LOOKS = {
  f: [DL('garden', 'حديقة ورد', 'blush', 'flower'), DL('lavender', 'نسمة لافندر', 'lilac', 'plain'), DL('berry', 'فراولة', 'cherry', 'dots', 'cup'), DL('spring', 'ربيع الموصل', 'jade', 'flower'), DL('noir', 'أسود كلاسيك', 'black', 'plain'), DL('lovely', 'كلها حب', 'rose', 'heart'),
    DL('clouds', 'سما صافية', 'sky', 'flower'), DL('evening', 'سهرة ذهبية', 'gold', 'brand'), DL('candy', 'حلاوة', 'blush', 'stripe'), DL('peachy', 'خوخ وعصير', 'peach', 'dots', 'cup'), DL('princess', 'أميرة', 'royal', 'brand'), DL('warm', 'عنابي ودفا', 'wine', 'plain'), DL('fresh', 'نعناع منعش', 'mint', 'check'), DL('stars', 'ليلة نجوم', 'night', 'star')],
  m: [DL('campus', 'كاجوال الجامعة', 'sky', 'stripe'), DL('noir', 'أسود كلاسيك', 'black', 'plain'), DL('spring', 'ربيع الموصل', 'jade', 'brand'), DL('flannel', 'كاروهات الشتا', 'cherry', 'check'), DL('navy', 'كحلي ومرتّب', 'royal', 'stripe'), DL('warm', 'زيتي ودفا', 'olive', 'check'), DL('ivory', 'بسيط وأنيق', 'ivory', 'plain'),
    DL('evening', 'سهرة ذهبية', 'gold', 'brand'), DL('deep', 'بترولي هادي', 'teal', 'plain', 'cup'), DL('bordeaux', 'عنابي ملكي', 'wine', 'brand'), DL('summer', 'طلعة صيف', 'mint', 'stripe'), DL('bold', 'جريء ومميز', 'plum', 'check'), DL('match', 'يوم المباراة', 'jade', 'stripe', 'cup'), DL('stars', 'ليلة نجوم', 'night', 'star')],
};
export const looksOf = (gender) => LOOKS[gender === 'f' ? 'f' : 'm'];
export const keptLooks = (look, gender) => looksOf(gender).filter((x) => Array.isArray(look?.kept) && look.kept.includes(x.key));
// اللي لبسه اليوم يبقى هو ستايل اليوم. وإلا أول واحد بعده ما عنده، بدور يختلف من زبون لزبون
export function lookOfDay(look, gender, ymd, seed = '') {
  const l = looksOf(gender); if (look?.day === ymd) { const t = l.find((x) => x.key === look.dayKey); if (t) return { ...t, worn: true }; }
  let h = 0; for (const c of String(seed)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const at = (dayNo(ymd) + h) % l.length; const turn = [...l.slice(at), ...l.slice(0, at)]; const kept = new Set(look?.kept || []);
  return { ...(turn.find((x) => !kept.has(x.key)) || turn[0]), worn: false };
}
// ستايل الزبون: 3 أسئلة سريعة تختار أول شكل يناسبه
export const STYLES = [
  { key: 'calm', name: 'هادئ', text: 'ألوان هادية وبسيطة', color: 'jade', prop: 'cup' },
  { key: 'fun', name: 'مرح', text: 'ألوان تضحك', color: 'rose', prop: 'cup' },
  { key: 'classy', name: 'فخم', text: 'أناقة وذهبي', color: 'base', prop: 'none' },
  { key: 'bold', name: 'جريء', text: 'قوي وما ينسى', color: 'royal', prop: 'none' },
];
const reached = (need, p) => Object.entries(need || {}).every(([k, v]) => (p[k] || 0) >= v);
// p.gift: لون الستايل اللي اختاره الزبون أول مرة، ينفتح هدية
// p.own: قطع ستايلات اليوم اللي لبسها الزبون، تبقى إله
export const isOpen = (item, p, type = '') => Boolean(item.free) || (p.gift && item.key === p.gift) || Boolean(p.own?.[type]?.has(item.key)) || reached(item.need, p);
export const ownParts = (look, gender) => { const k = keptLooks(look, gender); return { color: new Set(k.map((x) => x.color)), pat: new Set(k.map((x) => x.pat)), prop: new Set(k.map((x) => x.prop)) }; };
export function wardrobe(progress, rankIndex) {
  return {
    outfits: [0, 1, 2, 3, 4].map((i) => ({ i, open: i <= rankIndex })),
    colors: COLORS.map((x) => ({ key: x.key, name: x.name, c: x.c, open: isOpen(x, progress, 'color'), why: x.why || '' })),
    pats: PATTERNS.map((x) => ({ key: x.key, name: x.name, open: isOpen(x, progress, 'pat'), why: x.why || '' })),
    props: PROPS.map((x) => ({ key: x.key, name: x.name, open: isOpen(x, progress, 'prop'), why: x.why || '' })),
  };
}
// اللوك المحفوظ يرجع لأقرب شي مفتوح إذا الخيار مقفول
export function cleanLook(look, progress, rankIndex) {
  const l = look && typeof look === 'object' ? look : {};
  const o = Number.isInteger(l.outfit) ? l.outfit : -1;
  const col = COLORS.find((x) => x.key === l.color); const pr = PROPS.find((x) => x.key === l.prop); const pt = PATTERNS.find((x) => x.key === l.pat);
  return {
    outfit: o >= 0 && o <= rankIndex ? o : null, // null = زي الرتبة الحالية، ويتبدل لوحده ويا الترقية
    color: col && isOpen(col, progress, 'color') ? col.key : 'base',
    pat: pt && isOpen(pt, progress, 'pat') ? pt.key : 'plain',
    prop: pr && isOpen(pr, progress, 'prop') ? pr.key : 'none',
    style: STYLES.some((x) => x.key === l.style) ? l.style : null,
  };
}

// ---------- حالة الزبون ----------
// كل شي ينحسب من الصفوف نفسها، بدون عدادات تنحفظ وتغلط.
// rounds: جولات الزبون [{ drink, ymd, score, stars, done_at }]، points: [{ id, ymd, points, until, taken_at }]
// stickers: [{ drink, n, first_at }]، visits: أيام زياراته هذا الأسبوع [ymd]، week: صفوف كل اللاعبين لهذا الأسبوع
export function progressOf({ rounds = [], stickers = [], missions = 0, champion = 0, today }) {
  const best = new Map();
  for (const r of rounds) if (r.done_at) best.set(r.drink, Math.max(best.get(r.drink) || 0, r.stars));
  const days = [...new Set(rounds.filter((r) => r.done_at).map((r) => r.ymd))].map((ymd) => ({ ymd }));
  let run = 0; let top = 0; let prev = null; // أطول سلسلة أيام: اللون اللي انفتح ما ينقفل
  for (const { ymd } of days.sort((a, b) => (a.ymd < b.ymd ? -1 : 1))) { run = prev && ymdDiff(ymd, prev) === 1 ? run + 1 : 1; top = Math.max(top, run); prev = ymd; }
  return { best, stars: [...best.values()].reduce((a, b) => a + b, 0), streak: top, streakNow: streakOf(days, today), stickers: stickers.length, missions, champion };
}
// محاولات اليوم: تنحسب من تكمل. الجولة اللي انقطعت ما تنحسب، لحد مرتين باليوم. والتحدي إله دوره وما ياخذ محاولة
export const FREE_BREAKS = 2;
export function triesOf(rounds, day, total) {
  const list = rounds.filter((r) => r.ymd === day && !r.duel); const done = list.filter((r) => r.done_at).length; const broken = list.length - done;
  return { total, left: Math.max(0, total - done - Math.max(0, broken - FREE_BREAKS)), spare: Math.max(0, FREE_BREAKS - broken), started: list.length };
}
export function dailyBest(rounds) {
  const m = new Map();
  for (const r of rounds) {
    if (!r.done_at || r.duel) continue; // جولة التحدي تنحسب للتحدي بس، مو لنقاط اليوم ولا لبطل الأسبوع
    const x = m.get(r.ymd);
    if (!x || r.score > x.best) m.set(r.ymd, { ymd: r.ymd, best: r.score, stars: Math.max(r.stars, x?.stars || 0), at: r.done_at });
    else if (r.stars > x.stars) x.stars = r.stars;
  }
  return m;
}
export const pendingOf = (points, today) => points.filter((p) => !p.taken_at && p.points > 0 && p.until >= today).sort((a, b) => (a.until < b.until ? -1 : 1));
// نقاط الشهر اللي تنحسب بالحد: المتفعلة والمعلقة (اللي راح وقتها ما تنحسب)
export const monthUsed = (points, today) => points.filter((p) => p.ymd.slice(0, 7) === today.slice(0, 7) && (p.taken_at || p.until >= today)).reduce((a, p) => a + p.points, 0);

// كم نقطة لازم تصير نقاط اليوم بعد هالجولة: أحسن محاولة بس، وضمن حد الشهر
export function dayPoints({ rounds, points, today, g }) {
  const stars = dailyBest(rounds).get(today)?.stars || 0;
  const mine = points.find((p) => p.ymd === today);
  const want = pointsForStars(stars, g);
  const room = Math.max(0, g.monthCap - (monthUsed(points, today) - (mine && (mine.taken_at || mine.until >= today) ? mine.points : 0)));
  return Math.min(want, room);
}
export function missionState({ rounds, visits, today, week }) {
  const from = weekStart(today); const to = weekEnd(today);
  const inWeek = rounds.filter((r) => r.done_at && r.ymd >= from && r.ymd <= to);
  const before = new Set(rounds.filter((r) => r.done_at && r.ymd < from).map((r) => r.drink));
  const playDays = new Set(inWeek.map((r) => r.ymd));
  const v = visits.filter((x) => x >= from && x <= to);
  const data = {
    visits: v.length, playDays: playDays.size, visitAndPlay: v.some((x) => playDays.has(x)) ? 1 : 0,
    perfectDrinks: new Set(inWeek.filter((r) => r.stars === 3).map((r) => r.drink)).size,
    newDrinks: new Set(inWeek.filter((r) => !before.has(r.drink)).map((r) => r.drink)).size,
    weekTotal: week,
  };
  const m = missionOfWeek(today); const have = Math.min(m.goal, m.of(data));
  return { key: m.key, text: m.text, goal: m.goal, have, done: have >= m.goal, week: from };
}

// ---------- لونا البزونة وبندق القندس، حيوانات العائلة ----------
// مزاجهم ينحسب من آخر لعب وآخر زيارة. ما يمرضون ولا يزعلون: بس ينامون وينتظرون.
// الصداقة تكبر بالزيارة واللعب ومسحة وحدة كل يوم، وكل مستوى يتعلمون بيه حركة جديدة
export const PETS = [{ key: 'luna', name: 'لونا' }, { key: 'bunduq', name: 'بندق' }];
export const PET_LEVELS = [
  { at: 0, name: 'تعارف', act: 'wave', trick: 'تحية' },
  { at: 6, name: 'أصدقاء', act: 'hop', trick: 'نطة' },
  { at: 20, name: 'ربع ما يفترقون', act: 'spin', trick: 'فرّة' },
  { at: 50, name: 'عائلة وحدة', act: 'dance', trick: 'رگصة' },
];
// لحظات لونا وبندق: مقاطع قصيرة تنفتح ويا نقاط الصداقة
export const PET_CLIPS = [
  { key: 'ball', at: 0, name: 'مباراة البوبل' }, { key: 'straw', at: 3, name: 'سرقة الفراولة' }, { key: 'cup', at: 7, name: 'مفاجأة بالكوب' },
  { key: 'juggle', at: 13, name: 'بهلوان المطبخ' }, { key: 'chef', at: 21, name: 'شيف بندق' }, { key: 'dance', at: 34, name: 'رگصة العائلة' },
];
const PET_STAGE = { love: [0, 0], play: [1, 1], sleep: [2, 3], wait: [0, 2] };
const rotate = (l, n) => l[((n % l.length) + l.length) % l.length];
export function petState({ rounds = [], visits = 0, lastVisitDays = null, today, hour = 12, care = null }) {
  const days = new Set(rounds.filter((r) => r.done_at).map((r) => r.ymd));
  const lastPlay = [...days].sort().pop() || null;
  const away = Math.min(lastPlay ? ymdDiff(today, lastPlay) : 99, lastVisitDays ?? 99);
  const love = days.size + (care ? Math.max(0, visits - (care.v ?? visits)) * 2 + care.n : 0);
  let level = 0; PET_LEVELS.forEach((l, i) => { if (love >= l.at) level = i; });
  const next = PET_LEVELS[level + 1] || null;
  const mood = hour < 6 ? 'sleep' : lastVisitDays === 0 ? 'love' : days.has(today) ? 'play' : away >= 4 && away < 99 ? 'wait' : 'calm';
  const n = ymdDiff(today, '2026-01-01'); // كل يوم وضعية وملابس مختلفة
  const [a, b] = PET_STAGE[mood] || [n % 2, n % 3];
  return {
    mood, love, level, levelName: PET_LEVELS[level].name, from: PET_LEVELS[level].at, to: next?.at ?? null, trick: PET_LEVELS[level].trick, nextTrick: next?.trick || null,
    acts: PET_LEVELS.slice(0, level + 1).map((l) => l.act), cared: care?.d === today, lead: PETS[n % 2].key,
    clips: PET_CLIPS.map((c) => ({ key: c.key, name: c.name, open: love >= c.at, left: Math.max(0, c.at - love) })), clip: rotate(PET_CLIPS.filter((c) => love >= c.at), n).key,
    pets: [{ ...PETS[0], stage: a, line: pickLine('luna', mood, a, n) }, { ...PETS[1], stage: b, line: pickLine('bunduq', mood, b, n) }],
  };
}
// مسحة اليوم: مرة وحدة باليوم تنحسب. الزيارات تنحسب من أول مسحة، حتى الكل يبدي التعارف من أوله
export const careFor = (care, today, visits = 0) => (care?.d === today ? care : { d: today, n: (care?.n || 0) + 1, v: care?.v ?? visits });
const PET_LINES = {
  luna: {
    love: ['لونا شمّت ريحة المحل علي[ك|چ] وتگرگر!', 'لونا فرحانة بزيارت[ك|چ] اليوم.'],
    play: ['لونا لگت حبة بوبل چبيرة وما تريد ترجعها.', 'لونا [تراقبك وإنت تحضّر|تراقبچ وإنتِ تحضّرين] وتهز ذيلها.'],
    sleep: ['ششش، لونا تحلم بالحليب.', 'لونا نايمة ومتلفلفة بذيلها.'],
    wait: ['لونا گاعدة عالباب [تنتظرك|تنتظرچ].', 'لونا اشتاقتل[ك|چ].'],
    calm: [['لونا رافعة إيدها، تريد مسحة.', 'لونا تسلّم علي[ك|چ].'], ['لونا تريد [تلعب وياك|تلعب وياچ].', 'لونا دا تدحرج حبة بوبل بالمطبخ.']],
  },
  bunduq: {
    love: ['بندق دا يشرب فراولة بالحليب ويحتفل بزيارت[ك|چ].', 'بندق فرحان، اليوم [زرتنا|زرتينا]!'],
    play: ['بندق لبس الصدرية ويريد [يساعدك|يساعدچ] بالمطبخ.', 'بندق يگول: [إنت|إنتِ] الشيف وأني المساعد.'],
    sleep: ['بندق ما ينام إلا وكوبه بإيده.', 'بندق نايم على ظهره، ولا همّه.'],
    wait: ['بندق يسأل عن[ك|چ] كل يوم.', 'بندق حاجزل[ك|چ] مكان يمه.'],
    calm: [['بندق لگى مشروبه المفضل: فراولة وبوبل.', 'بندق لابس شاله ودفيان.'], ['بندق لابس الصدرية وجاهز للشغل.', 'بندق يسلّم من بعيد.'], ['بندق لابس پاپيونه الذهبي، اليوم عنده طلعة.', 'بندق مرتب نفسه [إلك|إلچ].']],
  },
};
function pickLine(key, mood, stage, n) { let l = PET_LINES[key][mood]; if (mood === 'calm') l = l[stage]; return l[n % l.length]; }
