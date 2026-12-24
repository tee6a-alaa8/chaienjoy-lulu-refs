// مطبخ لولو: قواعد اللعبة بمكان واحد. يستخدمها السيرفر، واللعبة بالموبايل، والنسخة التجريبية، حتى الحساب يطلع نفسه بكل مكان.
// الوصفات من المحل (docs/kitchen-game.md). الأوزان للعرض بس، لأن الأوزان الحقيقية ما معروفة.
import { ymdPlus, ymdDiff } from './program.js';

// ---------- المكونات ----------
// how: شلون ينحط (scoop = ملعقة عالميزان، pour = صب، ice = ملقط ثلج، coffee = جهاز القهوة، blend = خلاط، jar = ينحط بجرة الخلاط)
export const INGREDIENTS = {
  espresso: { name: 'إسبريسو', how: 'coffee', c: '#3B1D0E' },
  water: { name: 'ماء', how: 'pour', c: '#CFE6EE' },
  ice: { name: 'ثلج', how: 'ice', c: '#DDEFF6' },
  milk: { name: 'حليب', how: 'pour', c: '#FBF4E8' },
  laban: { name: 'لبن', how: 'pour', c: '#FDFBF4' },
  matcha: { name: 'ماتشا', how: 'pour', c: '#7BA23F' },
  choco: { name: 'شوكولاتة', how: 'pour', c: '#5A2E1A' },
  icedtea: { name: 'آيس تي', how: 'pour', c: '#B5642A' },
  dragonsyrup: { name: 'شراب فاكهة التنين', how: 'pour', c: '#C2185B' },
  pearl: { name: 'بوبل بالكراميل', how: 'scoop', c: '#4A2412' },
  corn: { name: 'ذرة', how: 'scoop', c: '#F2B632' },
  strawberry: { name: 'فراولة', how: 'scoop', c: '#C8202F' },
  strawmash: { name: 'فراولة مهروسة', how: 'scoop', c: '#B3172A' },
  mango: { name: 'قطع مانجو', how: 'scoop', c: '#F6A81C' },
  peach: { name: 'قطع خوخ', how: 'scoop', c: '#F0913B' },
  cocojelly: { name: 'قطع جوز الهند', how: 'scoop', c: '#E4EDF2' },
  sago: { name: 'ساغو', how: 'scoop', c: '#F1F1EC' },
  bobo: { name: 'بوبو بوبس', how: 'scoop', c: '#E2354B' },
  lemon: { name: 'ليمون', how: 'scoop', c: '#F3DC4A' },
  mint: { name: 'نعناع', how: 'scoop', c: '#3E8E41' },
  smstraw: { name: 'سموذي فراولة', how: 'blend', c: '#E8536B' },
  smmango: { name: 'سموذي مانجو', how: 'blend', c: '#F7B733' },
  smpeach: { name: 'سموذي خوخ', how: 'blend', c: '#F5A35C' },
  smlemon: { name: 'سموذي ليمون', how: 'blend', c: '#F3E27A' },
  smapricot: { name: 'سموذي مشمش', how: 'blend', c: '#F09A3E' },
  banana: { name: 'موز', how: 'jar', c: '#F6DE8D' },
  dragon: { name: 'فاكهة التنين', how: 'jar', c: '#D81B60' },
  pistachio: { name: 'فستق طبيعي', how: 'jar', c: '#8FA84A' },
  pistacream: { name: 'كريمة فستق', how: 'jar', c: '#B7C77A' },
  nuts: { name: 'جوز طبيعي', how: 'jar', c: '#A9743F' },
  protstraw: { name: 'بروتين فراولة', how: 'jar', c: '#F2A3B0' },
  protoreo: { name: 'بروتين اوريو', how: 'jar', c: '#6B625E' },
};
export const ingName = (k) => INGREDIENTS[k]?.name || '';

// ---------- الأصناف الـ 26 ----------
// lay: طبقات الكوب من تحت لفوك [المكوّن، سمك الطبقة من ارتفاع الكوب]
// mix: خلطة بالخلاط: المكونات تنحط بالجرة بالترتيب، وبعدها ينشغل الخلاط (out = لون الناتج)
// cup: coffee كوب القهوة الشفاف بغطا، cold الكوب الشفاف وينكبس، hot الكوب الأبيض المغلف
const d = (id, key, name, price, cup, cat, lay, extra = {}) => ({ id, key, name, price, cup, cat, lay, close: cup === 'cold' ? 'seal' : 'lid', ...extra });
export const DRINKS = [
  d(1, 'americano', 'أميركانو', 4000, 'coffee', 'coffee', [['espresso', 0.2], ['water', 0.42], ['ice', 0.18]]),
  d(2, 'spanish', 'سبانيش لاتيه', 5000, 'coffee', 'coffee', [['espresso', 0.22], ['milk', 0.4], ['ice', 0.18]]),
  d(3, 'matchalatte', 'لاتيه ماتشا', 5500, 'coffee', 'coffee', [['espresso', 0.22], ['milk', 0.34], ['matcha', 0.24]]),
  d(4, 'chocolatte', 'لاتيه الشوكولاتة', 5500, 'coffee', 'coffee', [['milk', 0.36], ['choco', 0.2], ['espresso', 0.24]]),
  d(5, 'bubblelatte', 'لاتيه ببل', 5500, 'coffee', 'coffee', [['milk', 0.36], ['pearl', 0.2], ['espresso', 0.24]]),
  d(6, 'hotchoco', 'هوت شوكليت', 5000, 'hot', 'milk', [['choco', 0.3], ['milk', 0.5]], { steam: true }),
  d(7, 'cornmilk', 'حليب الذرة', 5000, 'hot', 'milk', [['corn', 0.26], ['milk', 0.54]], { steam: true }),
  d(8, 'caramelmilk', 'بوبل كراميل بالحليب', 5500, 'cold', 'milk', [['pearl', 0.24], ['milk', 0.56]]),
  d(9, 'caramelcoffee', 'بوبل كراميل بالقهوة', 6500, 'cold', 'milk', [['pearl', 0.22], ['espresso', 0.22], ['milk', 0.36]]),
  d(10, 'matchastraw', 'ماتشا الفراولة', 6500, 'cold', 'fresh', [['strawberry', 0.2], ['cocojelly', 0.14], ['milk', 0.26], ['matcha', 0.2]]),
  d(11, 'matchachoco', 'شوكولاتة ماتشا', 5500, 'cold', 'fresh', [['milk', 0.32], ['choco', 0.22], ['matcha', 0.26]]),
  d(12, 'mangostraw', 'مانجو وفراولة بالحليب', 6500, 'cold', 'fresh', [['strawmash', 0.2], ['mango', 0.2], ['milk', 0.4]]),
  d(13, 'lemonmint', 'ليمون ونعناع باللبن', 5500, 'cold', 'fresh', [['lemon', 0.18], ['mint', 0.14], ['laban', 0.48]]),
  d(14, 'sagostraw', 'ساغو الفراولة', 6500, 'cold', 'sago', [['strawmash', 0.18], ['sago', 0.18], ['milk', 0.2], ['smstraw', 0.24]]),
  d(15, 'sagomango', 'ساغو المانجو', 6500, 'cold', 'sago', [['mango', 0.18], ['sago', 0.18], ['milk', 0.2], ['smmango', 0.24]]),
  d(16, 'smoothiemango', 'سموذي المانجو', 5500, 'cold', 'smoothie', [['mango', 0.18], ['bobo', 0.18], ['smmango', 0.44]]),
  d(17, 'smoothiestraw', 'سموذي الفراولة', 5500, 'cold', 'smoothie', [['cocojelly', 0.22], ['smstraw', 0.58]]),
  d(18, 'smoothiechoco', 'سموذي الشوكولاتة', 5500, 'cold', 'smoothie', [['mix', 0.8]], { mix: ['banana', 'choco', 'milk'], out: '#7A4A30' }),
  d(19, 'smoothiepeach', 'سموذي الخوخ', 5500, 'cold', 'smoothie', [['peach', 0.18], ['bobo', 0.18], ['smpeach', 0.44]]),
  d(20, 'smoothielemon', 'سموذي الليمون', 5500, 'cold', 'smoothie', [['bobo', 0.22], ['smlemon', 0.58]]),
  d(21, 'smoothieapricot', 'سموذي المشمش', 5500, 'cold', 'smoothie', [['bobo', 0.22], ['smapricot', 0.58]]),
  d(22, 'shakebanana', 'ميلك شيك الموز', 5500, 'cold', 'shake', [['bobo', 0.2], ['mix', 0.6]], { mix: ['banana', 'milk', 'dragon'], out: '#F0A6B8' }),
  d(23, 'shakepistachio', 'ميلك شيك الفستق', 6500, 'cold', 'shake', [['mix', 0.8]], { mix: ['pistachio', 'pistacream', 'milk'], out: '#C3CF93' }),
  d(24, 'proteinstraw', 'طاقة بروتين فراولة', 6500, 'cold', 'protein', [['bobo', 0.2], ['mix', 0.6]], { mix: ['nuts', 'protstraw', 'milk', 'mango'], out: '#F0A08C' }),
  d(25, 'proteinoreo', 'طاقة بروتين اوريو', 6500, 'cold', 'protein', [['bobo', 0.2], ['mix', 0.6]], { mix: ['banana', 'protoreo', 'milk'], out: '#B9ACA2' }),
  d(26, 'peachspring', 'ربيع الخوخ', 5500, 'cold', 'fresh', [['peach', 0.2], ['bobo', 0.16], ['icedtea', 0.28], ['dragonsyrup', 0.16]]),
];
export const CATEGORIES = { coffee: 'القهوة', milk: 'الحليب الخاص', fresh: 'الحليب الطازج والفواكه', sago: 'الساغو', smoothie: 'السموذي', shake: 'الميلك شيك', protein: 'البروتين' };
export const drinkById = (id) => DRINKS.find((x) => x.id === Number(id)) || null;
export const drinkByKey = (key) => DRINKS.find((x) => x.key === key) || null;

// الخطوات اللي يسويها اللاعب: كل خطوة اختيار (pick) وبعدها كمية (tool)
export function stepsOf(drink) {
  const out = [];
  for (const [ing, h] of drink.lay) {
    if (ing === 'mix') {
      drink.mix.forEach((m) => out.push({ pick: m, tool: 'jar' }));
      out.push({ tool: 'blend', ing: 'mix', h, auto: true });
    } else out.push({ pick: ing, tool: INGREDIENTS[ing].how, ing, h });
  }
  if (drink.steam) out.push({ tool: 'steam', auto: true });
  out.push({ tool: drink.close, auto: true });
  return out;
}
export const pickSteps = (drink) => stepsOf(drink).filter((s) => s.pick);
export const amountSteps = (drink) => stepsOf(drink).filter((s) => ['scoop', 'pour', 'ice', 'coffee', 'blend', 'steam'].includes(s.tool));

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
export const parMs = (drink) => 1500 + pickSteps(drink).length * 1900 + amountSteps(drink).length * 2000;
// أقل وقت ممكن فعلاً (أقل منه يعني النتيجة مو من لعب حقيقي)
export const minMs = (drink) => 250 * pickSteps(drink).length + 450 * amountSteps(drink).length;

// log: { wrong: عدد الغلطات، amounts: [كمية كل خطوة كمية]، picks: كم مكوّن انحط صح }
export function scoreRound(drink, log = {}, ms = ROUND_MS, win = 0.1) {
  const picks = pickSteps(drink).length; const need = amountSteps(drink).length;
  const done = clamp(Math.trunc(Number(log.picks) || 0), 0, picks);
  const wrong = clamp(Math.trunc(Number(log.wrong) || 0), 0, 40);
  const amounts = (Array.isArray(log.amounts) ? log.amounts : []).slice(0, need);
  const complete = done === picks && amounts.length === need && ms <= ROUND_MS + 400;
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
// صنف اليوم: اللي اختاره صاحب المحل، وإذا ما اختار يتبدل لوحده كل يوم وما يتكرر قبل 26 يوم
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
  bao: ['امتحان الشيفات: {drink}، والميزان ما يجامل!', '{drink} مضبوط بالغرام، يلا يا [شيف|شيفة].'],
  lin: ['[تسويلي|تسويلي] {drink} ونسولف؟', 'سمعت {drink} مالكم يخبّل، أجربه؟'],
  zain: ['{drink}، بسيط ومضبوط.', 'مثل كل مرة: {drink}.'],
  mimi: ['{drink} ويا كيكة، شنو [رأيك|رأيچ]؟', 'أريد {drink} لونه يفتح النفس.'],
  jiddo: ['على [مهلك|مهلچ] وسوّي {drink} لجدو.', '{drink}، [وتذكر|وتذكري]: الترتيب قبل السرعة.'],
  lulu: ['يلااا، {drink} إلي!', 'المطبخ زحمة! نبدي بـ {drink}.'],
};
export const guestLine = (guest, ymd, turn = 0) => { const l = guest === 'omar' && opening(ymd, turn) ? OMAR_OPENING : GUEST_LINES[guest] || GUEST_LINES.lulu; return l[(dayNo(ymd) + turn) % l.length]; };

// ---------- فتح الأصناف ----------
export const FREE_DRINKS = [8, 16, 1, 6, 12, 17]; // من البداية: واحد من كل نوع
const ORDER = [...FREE_DRINKS, ...DRINKS.map((x) => x.id).filter((id) => !FREE_DRINKS.includes(id))];
export const starsNeeded = (id) => Math.max(0, (ORDER.indexOf(Number(id)) - FREE_DRINKS.length + 1) * 2);
export const unlockOrder = () => ORDER.slice();

// ---------- الأسبوع: من السبت للجمعة ----------
export const weekStart = (ymd) => ymdPlus(ymd, -((new Date(`${ymd}T12:00:00Z`).getUTCDay() + 1) % 7));
export const weekEnd = (ymd) => ymdPlus(weekStart(ymd), 6);
// days: [{ card_id, ymd, best, at }] لأسبوع واحد. المجموع = أحسن درجة بكل يوم، والتعادل يفوز بيه اللي وصل للمجموع أول
export function weekBoard(days) {
  const m = new Map();
  for (const r of days) {
    if (!(r.best > 0)) continue;
    const x = m.get(r.card_id) || { cardId: r.card_id, total: 0, days: 0, at: '' };
    x.total += r.best; x.days++; if (r.at > x.at) x.at = r.at;
    m.set(r.card_id, x);
  }
  return [...m.values()].sort((a, b) => b.total - a.total || (a.at < b.at ? -1 : a.at > b.at ? 1 : 0)).map((x, i) => ({ ...x, position: i + 1 }));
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
// ستايل الزبون: 3 أسئلة سريعة تختار أول شكل يناسبه
export const STYLES = [
  { key: 'calm', name: 'هادئ', text: 'ألوان هادية وبسيطة', color: 'jade', prop: 'cup' },
  { key: 'fun', name: 'مرح', text: 'ألوان تضحك', color: 'rose', prop: 'cup' },
  { key: 'classy', name: 'فخم', text: 'أناقة وذهبي', color: 'base', prop: 'none' },
  { key: 'bold', name: 'جريء', text: 'قوي وما ينسى', color: 'royal', prop: 'none' },
];
const reached = (need, p) => Object.entries(need || {}).every(([k, v]) => (p[k] || 0) >= v);
// p.gift: لون الستايل اللي اختاره الزبون أول مرة، ينفتح هدية
export const isOpen = (item, p) => Boolean(item.free) || (p.gift && item.key === p.gift) || reached(item.need, p);
export function wardrobe(progress, rankIndex) {
  return {
    outfits: [0, 1, 2, 3, 4].map((i) => ({ i, open: i <= rankIndex })),
    colors: COLORS.map((x) => ({ key: x.key, name: x.name, c: x.c, open: isOpen(x, progress), why: x.why || '' })),
    props: PROPS.map((x) => ({ key: x.key, name: x.name, open: isOpen(x, progress), why: x.why || '' })),
  };
}
// اللوك المحفوظ يرجع لأقرب شي مفتوح إذا الخيار مقفول
export function cleanLook(look, progress, rankIndex) {
  const l = look && typeof look === 'object' ? look : {};
  const o = Number.isInteger(l.outfit) ? l.outfit : -1;
  const col = COLORS.find((x) => x.key === l.color); const pr = PROPS.find((x) => x.key === l.prop);
  return {
    outfit: o >= 0 && o <= rankIndex ? o : null, // null = زي الرتبة الحالية، ويتبدل لوحده ويا الترقية
    color: col && isOpen(col, progress) ? col.key : 'base',
    prop: pr && isOpen(pr, progress) ? pr.key : 'none',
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
