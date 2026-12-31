// دوري لولو: القواعد والنصوص (بلا تخزين). نفسها بالسيرفر وبالتجربة وبصفحة الزبون.
// رقم واحد بس للزبون: «نجوم». زيارة = 10، كل ختم = 10 (لحد 3 باليوم)، وأحسن جولة باليوم = من نجمة لـ 3.
import { genderize, ymdPlus } from './program.js';
import { weekStart } from './kitchen.js';

export const LEVELS = [
  { key: 'bronze', name: 'البرونزي', img: 'img/league/bronze.webp' },
  { key: 'silver', name: 'الفضي', img: 'img/league/silver.webp' },
  { key: 'gold', name: 'الذهبي', img: 'img/league/gold.webp' },
];
export const levelOf = (i) => LEVELS[Math.max(0, Math.min(LEVELS.length - 1, Number(i) || 0))];
export const GROUP_MAX = 20; // مجموعة تنشاف بشاشة وحدة
export const GROUP_MIX = 8; // المجموعة الجديدة تتعبى لحد 8 قبل ما نفرّق حسب النشاط
export const STAR = { visit: 10, stamp: 10, stampsDay: 3 };

// الكلفة بالدينار (كلفة المواد، مو سعر البيع): المالك يعدلها، والسقف بالشهر يحمي المحل
export const LEAGUE_DEFAULTS = {
  league_enabled: true, league_from: '', league_prizes: true, league_points_2: 20, league_points_3: 10, league_prize_days: 7,
  league_quiet_double: true, league_push: true, league_month: true, prize_with_purchase: true, prize_cap: 25000, cost_cup: 1600, cost_addon: 300, price_cup: 5300,
};
const int = (v, lo, hi, d) => { const n = Math.trunc(Number(v)); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
export function leagueSettings(s = {}) {
  const D = LEAGUE_DEFAULTS;
  return {
    enabled: s.league_enabled !== false, from: s.league_from || '', prizes: s.league_prizes !== false, points: [0, int(s.league_points_2, 0, 100, D.league_points_2), int(s.league_points_3, 0, 100, D.league_points_3)],
    days: int(s.league_prize_days, 1, 30, D.league_prize_days), quietDouble: s.league_quiet_double !== false, push: s.league_push !== false, month: s.league_month !== false, withPurchase: s.prize_with_purchase !== false,
    cap: int(s.prize_cap, 0, 10_000_000, D.prize_cap), costCup: int(s.cost_cup, 0, 100000, D.cost_cup), costAddon: int(s.cost_addon, 0, 100000, D.cost_addon), priceCup: int(s.price_cup, 0, 1000000, D.price_cup),
    perCup: Math.max(1, (Number(s.points_per_stamp) || 100) * (Number(s.stamps_per_reward) || 10)), cupDays: int(s.gift_days_champion, 1, 90, 14),
    quiet: quietHours(s),
  };
}
// «ساعات الهدوء» من إعدادات المالك: نجومها دبل
export function quietHours(s) { const a = Number(s.quiet_from); const b = Number(s.quiet_to); return s.quiet_from !== '' && s.quiet_to !== '' && Number.isFinite(a) && Number.isFinite(b) && a !== b ? { from: a, to: b } : null; }
export const inQuiet = (q, hour) => Boolean(q) && (q.from < q.to ? hour >= q.from && hour < q.to : hour >= q.from || hour < q.to);
const h12 = (h) => `${h % 12 || 12} ${h < 5 ? 'الفجر' : h < 12 ? 'الصبح' : h < 15 ? 'الظهر' : h < 18 ? 'العصر' : 'المسا'}`;
export const quietLabel = (q) => (q ? `من ${h12(q.from)} لـ ${h12(q.to)}` : '');

export const leagueWeek = (ymd) => { const from = weekStart(ymd); return { from, to: ymdPlus(from, 6) }; };
// أول سبت بعد (أو يوم) التشغيل: الأسبوع اللي بنصه يكمل بالقواعد القديمة
export const firstSaturday = (ymd) => (weekStart(ymd) === ymd ? ymd : ymdPlus(weekStart(ymd), 7));
export const endsAt = (to) => Date.parse(`${ymdPlus(to, 1)}T00:00:00+03:00`);

// نجوم كل زبون من سجلين: الأختام (شراء بس) وأحسن جولة باليوم
// stamps: [{card_id, ymd, hour, n, at}] (التصحيح ييجي n سالب)، rounds: [{card_id, ymd, stars, at}]
export function starsOf(stamps, rounds, g) {
  const m = new Map(); const get = (id) => { if (!m.has(id)) m.set(id, { cardId: id, stars: 0, visits: 0, cups: 0, game: 0, double: 0, at: '' }); return m.get(id); };
  const days = new Map();
  for (const r of stamps) {
    const k = `${r.card_id}|${r.ymd}`; const d = days.get(k) || { id: r.card_id, n: 0, quiet: 0, at: '' };
    d.n += r.n; if (r.n > 0 && g.quietDouble && inQuiet(g.quiet, r.hour)) d.quiet += r.n; if (r.at > d.at) d.at = r.at;
    days.set(k, d);
  }
  const worth = (n) => (n > 0 ? STAR.visit + STAR.stamp * Math.min(STAR.stampsDay, n) : 0);
  for (const d of days.values()) {
    if (d.n <= 0) continue;
    const x = get(d.id); const extra = worth(Math.min(d.n, d.quiet)); x.stars += worth(d.n) + extra; x.double += extra; x.visits++; x.cups += Math.min(STAR.stampsDay, d.n); if (d.at > x.at) x.at = d.at;
  }
  for (const r of rounds) { if (!(r.stars > 0)) continue; const x = get(r.card_id); const n = Math.min(3, r.stars); x.stars += n; x.game += n; if (r.at > x.at) x.at = r.at; }
  return m;
}
// الترتيب: الأكثر نجوم. وإذا تعادلوا، اللي وصل أول
export const order = (list) => list.slice().sort((a, b) => b.stars - a.stars || (a.at < b.at ? -1 : a.at > b.at ? 1 : 0) || (a.seat ?? 0) - (b.seat ?? 0)).map((x, i) => ({ ...x, pos: i + 1 }));

// المجموعة الصغيرة إلها نفس العدالة: الصعود والنزول والجوائز حسب عدد المشتركين
export const upCount = (n, level) => (level >= LEVELS.length - 1 ? 0 : Math.min(5, Math.ceil(n / 4)));
export const downCount = (n, level) => (level > 0 && n >= 10 ? 3 : 0);
export const prizeCount = (n) => (n >= 9 ? 3 : n >= 6 ? 2 : n >= 3 ? 1 : 0);
export const moveOf = (pos, n, level) => (pos <= upCount(n, level) ? 1 : pos > n - downCount(n, level) ? -1 : 0);
export function prizeOf(pos, n, g, on = true) {
  if (!on || !g.prizes || pos > prizeCount(n)) return null;
  return pos === 1 ? { kind: 'addon', amount: 1 } : g.points[pos - 1] > 0 ? { kind: 'points', amount: g.points[pos - 1] } : null;
}
export const prizeCost = (p, g) => (!p ? 0 : p.kind === 'addon' ? g.costAddon : p.kind === 'cup' ? g.costCup : Math.round((p.amount / g.perCup) * g.costCup));
export const groupCost = (g) => (g.prizes ? [1, 2, 3].reduce((a, pos) => a + prizeCost(prizeOf(pos, 9, g), g), 0) : 0);

// ---------- النصوص ----------
export const starsN = (n) => (n === 1 ? 'نجمة وحدة' : n === 2 ? 'نجمتين' : n >= 3 && n <= 10 ? `${n} نجوم` : `${n} نجمة`);
export const POS = ['', 'الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر'];
const POS_F = ['', 'الأولى', 'الثانية', 'الثالثة', 'الرابعة', 'الخامسة', 'السادسة', 'السابعة', 'الثامنة', 'التاسعة', 'العاشرة'];
export const posName = (n, gender) => (gender === 'f' ? POS_F : POS)[n] || `رقم ${n}`;
export const ADDON_TEXT = 'إضافة مجانية ويا [مشروبك|مشروبچ]';
export const pointsN = (n) => (n === 1 ? 'نقطة وحدة' : n === 2 ? 'نقطتين' : n % 100 >= 3 && n % 100 <= 10 ? `${n} نقاط` : `${n} نقطة`);
export const prizeText = (p) => (!p ? '' : p.kind === 'addon' ? 'إضافة مجانية' : p.kind === 'cup' ? 'كوب مجاني' : pointsN(p.amount));
export const PRIZE_SOURCE = { league: '🏆 دوري لولو', champion: '🧋 بطل المطبخ', month: '👑 زبون الشهر' };
export const ADDONS = 'ببل، كوكونات، بوبو بوبس أو ساغو';

// أقصر طريق للمركز الأعلى: جملة وحدة يفهمها الكل
// visited: زارنا اليوم (الزيارة تنحسب مرة باليوم)، cupsLeft: كم ختم بعد ينحسب اليوم، lastDay: اليوم آخر يوم بالسباق
export function nextStep({ need, roundLeft = 0, quiet = null, hour = 0, double = false, visited = false, cupsLeft = 3, lastDay = false }) {
  if (need <= roundLeft) return { way: 'game', text: 'جولة حلوة بالمطبخ تكفي' };
  if (visited) {
    if (need <= STAR.stamp && cupsLeft > 0) return { way: 'shop', text: 'كوب ثاني اليوم يكفي' };
    if (need <= STAR.visit + STAR.stamp && !lastDay) return { way: 'shop', text: 'كوب واحد باچر يكفي' };
  } else if (need <= STAR.visit + STAR.stamp) return { way: 'shop', text: 'كوب واحد من المحل يكفي' };
  if (!visited && double && quiet && hour < quiet.to && need <= 2 * (STAR.visit + STAR.stamp)) return { way: 'shop', text: `كوب واحد ${quietLabel(quiet)} يكفي، نجومه دبل` };
  const k = Math.ceil(need / (STAR.visit + STAR.stamp));
  return { way: 'shop', text: `${k === 2 ? 'زيارتين' : k <= 10 ? `${k} زيارات` : `${k} زيارة`} و[توصل|توصلين]` };
}

// اسم الزبون گدام غيره (بالدوري وبمطبخ لولو): اللقب، أو الاسم الأول، أو مخفي
export const publicName = (c) => (!c || c.league_hide ? 'ضيف لولو' : nickName(c.league_nick, c.gender) || String(c.name || '').trim().split(/\s+/)[0] || 'صديق لولو');
// ألقاب جاهزة بدل الاسم (بدون كتابة حرة، حتى ما يطلع كلام مو لطيف گدام الكل)
export const NICKS = [
  { key: 'matcha', m: 'ملك الماتشا', f: 'ملكة الماتشا' }, { key: 'coffee', m: 'عاشق القهوة', f: 'عاشقة القهوة' }, { key: 'stars', m: 'صيّاد النجوم', f: 'صيّادة النجوم' },
  { key: 'bubble', m: 'بطل الببل', f: 'بطلة الببل' }, { key: 'night', m: 'سهران الموصل', f: 'سهرانة الموصل' }, { key: 'mango', m: 'سلطان المانجو', f: 'سلطانة المانجو' },
  { key: 'fast', m: 'الأسرع', f: 'الأسرع' }, { key: 'quiet', m: 'المنافس الهادئ', f: 'المنافسة الهادئة' },
];
export const nickName = (key, gender) => { const n = NICKS.find((x) => x.key === key); return n ? (gender === 'f' ? n.f : n.m) : ''; };

// الإشعارات: {name} الاسم، {who} المنافس، {pos} المركز، {gap} النجوم، {step} الخطوة، {level} الدوري
export const PUSH = {
  up: ['[صعدت|صعدتي] للمركز {pos} بدوري لولو 🏆 باقي {gap} على اللي [گدامك|گدامچ].', 'المركز {pos} صار [إلك|إلچ] 🔥 {gap} بس و[تصعد|تصعدين] واحد بعد.', '[عاشت إيدك|عاشت إيدچ]! المركز {pos} بدوري لولو، و{gap} على اللي فوكه ⭐'],
  first: ['[إنت|إنتِ] {pos} بدوري لولو هسه 👑 [خليك|خليچ] فوك لحد الجمعة!', 'محد [گدامك|گدامچ]! المركز {pos} [إلك|إلچ] 👑'],
  passed: ['{who} [سبقك|سبقچ] 👀 {gap} بس و[ترجع|ترجعين] [لمكانك|لمكانچ]: {step}.', '{name}، {who} أخذ [مكانك|مكانچ] بدوري لولو! باقي {gap} بس: {step} 💪', 'المنافسة حامية يا {name} 🔥 {who} صار [گدامك|گدامچ] هسه. باقي {gap}: {step}.'],
  last: ['الدوري يخلص الليلة 12 ⏳ [إنت|إنتِ] بالمركز {pos}، وباقي {gap} على اللي [گدامك|گدامچ]. {step}.', 'آخر ساعات يا {name}! {gap} بس و[تاخذ|تاخذين] مركز أعلى 🏆 {step}.'],
  hold: ['الدوري يخلص الليلة 12 ⏳ [إنت|إنتِ] {pos}! [حافظ|حافظي] على [مركزك|مركزچ] 👑'],
  win: ['مبروك يا {name}! 🏆 [طلعت|طلعتي] {pos} بدوري لولو. {prize}', '{name}، كل العائلة [تصفگلك|تصفگلچ] 👏 المركز {pos} [إلك|إلچ]. {prize}'],
  rise: ['مبروك يا {name}! [صعدت|صعدتي] للدوري {level} 🎉 منافسين جدد [ينتظرونك|ينتظرونچ] هذا الأسبوع.', '{name}، [صرت|صرتي] بالدوري {level} 🌟 [شوف|شوفي] [مجموعتك|مجموعتچ] الجديدة.'],
  month: ['👑 {name}، [إنت زبون الشهر|إنتِ زبونة الشهر] بـ {gap}! {prize}'],
};
// {who} يحچي عن منافس: ولد «سبقك»، بنت «سبقتك»
const VERBS = [[/سبقك/g, 'سبقتك'], [/سبقچ/g, 'سبقتچ'], [/ أخذ /g, ' أخذت '], [/ صار /g, ' صارت ']];
export function pushText(kind, vars, { gender, turn = 0, whoGender = 'm' } = {}) {
  const list = PUSH[kind]; let t = genderize(list[Math.abs(turn) % list.length], gender);
  if (whoGender === 'f') for (const [a, b] of VERBS) t = t.replace(a, b);
  return genderize(t.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? ''), gender).replace(/\s+/g, ' ').replace(/ ([.,،])/g, '$1').trim();
}
export const winPrize = (p, dayText) => (!p ? 'التاج [إلك|إلچ] هذا الأسبوع 👑' : p.kind === 'points' ? `${pointsN(p.amount)} تنضاف ويا [شراءك|شراءچ] الجاي، لحد ${dayText}.` : p.kind === 'cup' ? `كوب مجاني ويا مشروب مدفوع، لحد ${dayText} ☕` : `إضافة مجانية ويا [مشروبك|مشروبچ]، لحد ${dayText} 🧋`);

// بطل مطبخ لولو. buy: الكوب ينصرف ويا مشروب مدفوع (من أول أسبوع بالدوري)
export function championText(card, score, untilLabel, buy = false) {
  const f = card.gender === 'f'; const name = String(card.name || '').trim().split(/\s+/)[0];
  return `🏆 ${name}، ${f ? 'إنتِ بطلة' : 'إنت بطل'} مطبخ لولو هذا الأسبوع بـ ${score} درجة! ${f ? 'كوبچ المجاني صار بكارتچ' : 'كوبك المجاني صار بكارتك'}${buy ? `، وينصرف ويا مشروب مدفوع. ${f ? 'جيبي صديقة وياچ' : 'جيب صديق وياك'} 💛` : '.'} ${untilLabel}`;
}
