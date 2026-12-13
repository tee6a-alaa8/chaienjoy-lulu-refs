// منطق كارت الوفاء المشترك: الرتب، حالة النشاط، شخصيات عائلة لولو، نصوص التسويق، والواتساب.
// ملف بدون أي مكتبة: يستخدمه السيرفر، وصفحات المتصفح (/shared/program.js)، والنسخة التجريبية.
// قاعدة: كل كلام للزبون بصيغته — مؤنث للبنات (gender = 'f') ومذكر للولد (gender = 'm').

// ---------- شخصيات عائلة لولو (بالملابس الصينية) ----------
// كل شخصية إلها 5 أطوار (طور لكل رتبة): الصورة /img/chars/<key>.webp ثم <key>-1 … <key>-4.webp
// البنات يتطورن بطريق العنقاء 🦚، والولد بطريق التنين 🐉
export const CHARACTERS = [
  { key: 'lulu', name: 'لولو', gender: 'f', line: 'بقبعة الضفدع وجاكيت الحرير الأحمر' },
  { key: 'noor', name: 'نور', gender: 'f', line: 'أخت زين، شابة أنيقة بالحجاب الكريمي وكوب البوبا' },
  { key: 'mom', name: 'أم لولو', gender: 'f', line: 'بالتشيباو العاجي وزهر البرقوق' },
  { key: 'teta', name: 'تيتا', gender: 'f', line: 'بجاكيت الفاوانيا الذهبي' },
  { key: 'mimi', name: 'شيف ميمي', gender: 'f', line: 'الباندا شيفة الحلويات بالوردي، شريكة شيف باو' },
  { key: 'lin', name: 'لين', gender: 'f', line: 'بنت عم لولو، بالحجاب الوردي وزهر البرقوق' },
  { key: 'dad', name: 'عمر', gender: 'm', line: 'أبو لولو، بجاكيت تانغ الحريري' },
  { key: 'leo', name: 'ليو', gender: 'm', line: 'أخو لولو الكبير، بجاكيت التنين الأحمر' },
  { key: 'zain', name: 'زين', gender: 'm', line: 'ابن عم لولو، شاب أنيق بالجاكيت الصيني الأسود وكوب البوبا' },
  { key: 'jiddo', name: 'جدو', gender: 'm', line: 'زوج تيتا وأستاذ الشاي، ويا إبريقه الطين' },
  { key: 'bao', name: 'شيف باو', gender: 'm', line: 'الباندا شيف المطبخ الصيني' },
];
export const characterByKey = (k) => CHARACTERS.find((c) => c.key === k) || null;
export const STAGES = 5;
// صورة الشخصية بطور معيّن (0 = البداية، 4 = الإمبراطور/الإمبراطورة)
export const charImgPath = (key, stage = 0) => {
  const k = characterByKey(key) ? key : 'lulu';
  const st = Math.max(0, Math.min(STAGES - 1, Math.trunc(Number(stage)) || 0));
  return `/img/chars/${k}${st ? `-${st}` : ''}.webp`;
};
// الشخصية الافتراضية حسب الجنس
// للولد: زين (شاب)، لأن أغلب الزبائن من عمر 18 إلى 34
export const defaultChar = (gender) => (gender === 'm' ? 'zain' : 'lulu');

// ---------- صانع البرنامج ----------
// سنة الميلاد: من 10 سنين لحد 90 سنة. التاريخ ينكتب YYYY-MM-DD (السنة اختيارية بالـ API)
export const birthYearRange = (now = new Date()) => ({ min: now.getFullYear() - 90, max: now.getFullYear() - 10 });
const leapYear = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
export function birthYearOf(input, now = new Date()) {
  const m = String(input ?? '').trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!m) return null;
  const y = Number(m[1]); const { min, max } = birthYearRange(now);
  if (y < min || y > max) return null;
  if (Number(m[2]) === 2 && Number(m[3]) === 29 && !leapYear(y)) return null;
  return y;
}
// العمر بالسنين (md = MM-DD)
export function ageOf(year, md, now = new Date()) {
  if (!year) return null;
  const [m, d] = String(md || '01-01').split('-').map(Number);
  const before = now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d);
  return now.getFullYear() - year - (before ? 1 : 0);
}

export const MAKER = { name: 'Omar Alaa Al-layla', handle: 'omar.a.allayla', url: 'https://www.instagram.com/omar.a.allayla/' };

// ---------- الرتب: تنحسب من عدد الكروت اللي كمّلها الزبون (كل كارت = عدد أكواب الكارت) ----------
// رتب خاصة بالولد (طريق التنين 🐉) ورتب خاصة بالبنات (طريق العنقاء 🦚)، ونفس العتبات والمميزات
export const DEFAULT_TIERS = [
  { key: 'bud', min: 0, color: '#7FB069',
    m: 'بذرة الشاي', zhM: '茶芽', emojiM: '🌱', f: 'زهرة الشاي', zhF: '茶花', emojiF: '🌸',
    perks: ['{per} وبعدها كوب مجاني من [اختيارك|اختيارچ]', 'احتمالية الحصول على هدية في عيد [ميلادك|ميلادچ] 🎂'] },
  { key: 'leaf', min: 1, color: '#3E8E5A',
    m: 'فارس الشاي', zhM: '茶侠', emojiM: '🏮', f: 'لؤلؤة الشاي', zhF: '珍珠', emojiF: '🫧',
    perks: ['عروض خاصة [توصلك|توصلچ] قبل الكل', 'دخول السحوبات والمسابقات الشهرية'] },
  { key: 'jade', min: 3, color: '#1F8A78',
    m: 'أمير اليشم', zhM: '玉王子', emojiM: '💚', f: 'أميرة اليشم', zhF: '玉公主', emojiF: '💎',
    perks: ['ترقية حجم مجانية مرة بالشهر', 'كوب هدية أول ما [توصل|توصلين] للرتبة'] },
  { key: 'gold', min: 6, color: '#C8961E',
    m: 'التنين الذهبي', zhM: '金龙', emojiM: '🐉', f: 'العنقاء الذهبية', zhF: '金凤', emojiF: '🦚',
    perks: ['أولوية بالطلب وقت الزحمة', 'تذوق المشروبات الجديدة قبل نزولها'] },
  { key: 'emperor', min: 10, color: '#B3261E',
    m: 'إمبراطور الشاي', zhM: '茶皇', emojiM: '👑', f: 'إمبراطورة الشاي', zhF: '茶后', emojiF: '👑',
    perks: ['كوب مجاني كل شهر 👑', '[اسمك|اسمچ] على لوحة الأوفياء بالمحل'] },
];

export function tiersFrom(settings) {
  const custom = settings?.tiers;
  if (!Array.isArray(custom) || custom.length !== DEFAULT_TIERS.length) return DEFAULT_TIERS;
  return DEFAULT_TIERS.map((t, i) => ({ ...t, ...pick(custom[i], ['m', 'f', 'min', 'perks']) }));
}
const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o && o[k] !== undefined).map((k) => [k, o[k]]));

export const tierName = (tier, gender) => (gender === 'f' ? tier.f : tier.m);
export const tierEmoji = (tier, gender) => (gender === 'f' ? tier.emojiF : tier.emojiM) || tier.emoji || '';
export const tierZh = (tier, gender) => (gender === 'f' ? tier.zhF : tier.zhM) || tier.zh || '';
// الرتبة كما يشوفها هذا الزبون (اسمها، رمزها والحروف الصينية بصيغته)
export const tierView = (t, gender) => ({ key: t.key, name: tierName(t, gender), zh: tierZh(t, gender), emoji: tierEmoji(t, gender), color: t.color, min: t.min });

// القاعدة: الزبون يجمع per كوب (مدفوع)، والكوب رقم per+1 مجاني
export const freeCupNumber = (per) => Number(per) + 1;
// "اجمع 10 أختام وبعدها الكوب المجاني علينا 🎁"
export function offerLine(per, gender) {
  return `${gender === 'f' ? 'اجمعي' : 'اجمع'} ${stampsWord(Number(per))} وبعدها الكوب المجاني علينا 🎁`;
}
// ميزة الرتبة: {per} = "10 أختام"، {nth} = 11، و[مذكر|مؤنث]
export const fillPerk = (p, per, gender) => genderize(String(p).replace(/\{per\}/g, stampsWord(Number(per))).replace(/\{nth\}/g, freeCupNumber(per)), gender);

// [مذكر|مؤنث] ← الصيغة المناسبة (بدون باقي الفراغات {name}…)
export const genderize = (text, gender) => String(text ?? '').replace(/\[([^\]|]*)\|([^\]]*)\]/g, (_, m, f) => (gender === 'f' ? f : m));
// اسم الهدية بصيغة الزبون: "كوب مجاني من [اختيارك|اختيارچ]"
export const rewardName = (settings, gender) => genderize(settings?.reward_name, gender);

// رتبة الزبون والرتبة الجاية وكم باقي عليها
export function tierInfo(cardsDone, stamps, per, settings, gender) {
  const tiers = tiersFrom(settings);
  let index = 0;
  tiers.forEach((t, i) => { if (cardsDone >= t.min) index = i; });
  const fill = (t) => ({ ...t, perks: (t.perks || []).map((p) => fillPerk(p, per, gender)) });
  const tier = fill(tiers[index]);
  const next = tiers[index + 1] ? fill(tiers[index + 1]) : null;
  const cardsLeft = next ? Math.max(1, next.min - cardsDone) : 0;
  const cupsLeft = next ? (cardsLeft - 1) * per + (per - stamps) : 0;
  const span = next ? next.min - tier.min : 1;
  const progress = next ? Math.min(1, Math.max(0, (cardsDone - tier.min + stamps / per) / span)) : 1;
  return {
    ...tierView(tier, gender), index, stage: index, perks: tier.perks,
    next: next ? { ...tierView(next, gender), perks: next.perks } : null,
    cardsLeft, cupsLeft, progress,
  };
}

// ---------- حالة النشاط (حسب آخر زيارة وعدد الزيارات بآخر 30 يوم) ----------
export const STATUSES = {
  new: { label: 'جديد', emoji: '🆕', hint: 'انضم خلال أسبوعين' },
  regular: { label: 'دائم', emoji: '🔁', hint: '4 زيارات أو أكثر بآخر 30 يوم' },
  active: { label: 'نشيط', emoji: '🔥', hint: 'زار خلال آخر 14 يوم' },
  cooling: { label: 'يبتعد', emoji: '⚠️', hint: 'آخر زيارة من 15 إلى 30 يوم' },
  away: { label: 'غايب', emoji: '💤', hint: 'ما زار من أكثر من 30 يوم' },
};

export function activityStatus({ created_at: createdAt, last_visit_at: lastVisit, visits, visits30 = 0 }, now = Date.now()) {
  const days = (iso) => (iso ? (now - Date.parse(iso)) / 86400000 : Infinity);
  if (visits30 >= 4) return 'regular';
  const since = days(lastVisit);
  if (since <= 14) return visits <= 1 && days(createdAt) <= 14 ? 'new' : 'active';
  if (!lastVisit && days(createdAt) <= 14) return 'new';
  if (since <= 30) return 'cooling';
  return 'away';
}

// ---------- النصوص: {name} {left} {reward} {tier} {next} و [مذكر|مؤنث] ----------
export function firstName(name) {
  const n = String(name || '').trim().split(/\s+/)[0];
  return n || '';
}

export function renderText(text, ctx = {}) {
  const f = ctx.gender === 'f';
  return String(text || '')
    .replace(/\[([^\]|]*)\|([^\]]*)\]/g, (_, m, fem) => (f ? fem : m))
    .replace(/\{name\}/g, firstName(ctx.name) || (f ? 'صديقتنا' : 'صديقنا'))
    .replace(/\{left\}/g, ctx.left ?? '')
    .replace(/\{reward\}/g, ctx.reward ?? '')
    .replace(/\{tier\}/g, ctx.tier ?? '')
    .replace(/\{next\}/g, ctx.next ?? '')
    .replace(/\{points\}/g, ctx.points ?? '')
    .replace(/\s+([،.!؟])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

const cupsWord = (n) => (n === 1 ? 'كوب واحد' : n === 2 ? 'كوبين' : n <= 10 ? `${n} أكواب` : `${n} كوب`);
export { cupsWord };
export const stampsWord = (n) => (n === 1 ? 'ختم واحد' : n === 2 ? 'ختمين' : n <= 10 ? `${n} أختام` : `${n} ختم`);

// سطر التقدم التسويقي: كم ختم باقي، وبعد آخر ختم الكوب المجاني
export function progressLine({ stamps, per, rewards = 0, gender, reward }) {
  const f = gender === 'f';
  const left = per - stamps;
  if (rewards > 0) return `${f ? 'عندچ' : 'عندك'} ${rewards > 1 ? `${rewards} أكواب مجانية` : reward} جاهز 🎉 ${f ? 'ورّي الكارت للكاشير واختاري مشروبچ' : 'ورّي الكارت للكاشير واختار مشروبك'}`;
  if (stamps === 0) return `أول ختم يبدي الحكاية ☕ ${offerLine(per, gender)}`;
  if (left === 1) return `ختم واحد بس ${f ? 'وتكملين' : 'وتكمل'} ${stampsWord(per)} 🔥 وبعدها الكوب المجاني ${f ? 'إلچ' : 'إلك'} 🎁`;
  if (left === 2) return `ختمين بس ${f ? 'وتكملين' : 'وتكمل'} ${stampsWord(per)}، وبعدها الكوب المجاني علينا 🎁`;
  if (left <= per / 2) return `${f ? 'صرتي' : 'صرت'} بنص الطريق! باقي ${stampsWord(left)} بس وبعدها الكوب المجاني ✨`;
  return `باقي ${stampsWord(left)} وبعدها ${f ? 'يصيرلچ' : 'يصيرلك'} كوب مجاني، كل زيارة ${f ? 'تقرّبچ' : 'تقرّبك'} 🐸`;
}

// سطر الرتبة: شنو تربح لما تكمل
export function tierLine(info, gender) {
  if (!info.next) return gender === 'f' ? 'وصلتي لأعلى رتبة 👑 شكراً لأنچ من أوفى زبائن CHA i ENJOY' : 'وصلت لأعلى رتبة 👑 شكراً لأنك من أوفى زبائن CHA i ENJOY';
  const perk = info.next.perks?.[0];
  const f = gender === 'f';
  return `باقي ${stampsWord(info.cupsLeft)} ${f ? 'وتصيرين' : 'وتصير'} ${info.next.emoji} ${info.next.name}${perk ? `، ${f ? 'وتنفتحلچ' : 'وتنفتحلك'}: ${perk}` : ''}`;
}

// ---------- أرقام الواتساب ----------
// يقبل 07xxxxxxxxx أو 7xxxxxxxxx أو +9647xxxxxxxxx أو رقم دولي بـ +، ويرجع +9647xxxxxxxxx
export function normalizePhone(input) {
  if (!input) return null;
  let d = String(input).replace(/[٠-٩]/g, (c) => '٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[۰-۹]/g, (c) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(c));
  const plus = d.trim().startsWith('+') || d.trim().startsWith('00');
  d = d.replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (/^07[3-9]\d{8}$/.test(d)) return `+964${d.slice(1)}`;
  if (/^7[3-9]\d{8}$/.test(d)) return `+964${d}`;
  if (/^9647[3-9]\d{8}$/.test(d)) return `+${d}`;
  if (plus && /^[1-9]\d{7,14}$/.test(d) && !d.startsWith('964')) return `+${d}`;
  return null;
}

// للعرض: +9647701234567 ← 0770 123 4567
export function prettyPhone(p) {
  if (!p) return '';
  const m = String(p).match(/^\+964(7\d{2})(\d{3})(\d{4})$/);
  return m ? `0${m[1]} ${m[2]} ${m[3]}` : p;
}

export const waLink = (phone, text = '') => `https://wa.me/${String(phone || '').replace(/\D/g, '')}${text ? `?text=${encodeURIComponent(text)}` : ''}`;

// ---------- رسائل الإشعارات (نفسها بالسيرفر والنسخة التجريبية) ----------
// ctx: { name, gender, left, reward, tierInfo }
export function stampMessage({ name, gender, left, reward, earned, rankUp, rankGift }) {
  const f = gender === 'f';
  const who = firstName(name);
  if (rankUp) {
    const perk = rankUp.perks?.[0];
    return `🎊 مبروك${who ? ` يا ${who}` : ''}! ${f ? 'صرتي' : 'صرت'} ${rankUp.emoji} ${rankUp.name} ${rankUp.zh}${rankGift ? `، وعائلة لولو ${f ? 'حطتلچ' : 'حطتلك'} كوب هدية` : ''}${perk ? `. ${f ? 'تنفتحلچ' : 'تنفتحلك'}: ${perk}` : ''}`;
  }
  if (earned) return `مبروك${who ? ` يا ${who}` : ''} 🎉 ${reward} جاهز! ${f ? 'اختاري مشروبچ' : 'اختار مشروبك'} من المنيو وورّي الكارت للكاشير`;
  if (left === 1) return `ختم جديد ☕ باقي ختم واحد بس وبعدها ${reward} ${f ? 'إلچ' : 'إلك'} 🎁`;
  if (left === 2) return `ختم جديد ☕ باقي ختمين بس وبعدها ${reward} 🔥`;
  return `ختم جديد ☕ باقي ${stampsWord(left)} وبعدها ${reward}`;
}

// سياق النصوص لكارت واحد: نستخدمه بالرسائل الجماعية والتلقائية ورسالة القرب
export function textContext(card, settings) {
  const per = Number(settings.stamps_per_reward);
  const info = tierInfo(card.cards_done || 0, card.stamps || 0, per, settings, card.gender);
  const left = per - (card.stamps || 0);
  return {
    name: card.name, gender: card.gender, reward: rewardName(settings, card.gender),
    left: stampsWord(left), tier: `${info.emoji} ${info.name}`, next: info.next ? `${info.next.emoji} ${info.next.name}` : `${info.emoji} ${info.name}`,
    points: `${card.points || 0} نقطة`,
  };
}

// العبارة الحالية لرسالة القرب: قائمة للولد وقائمة للبنات (كلام وإطراء مختلف)، وتتبدل كل nearby_rotate_days يوم
export function nearbyList(settings, gender) {
  const own = gender === 'f' ? settings.nearby_phrases_f : settings.nearby_phrases_m;
  const list = (Array.isArray(own) && own.length ? own : settings.nearby_phrases || []).filter((p) => String(p).trim());
  return list;
}
export function nearbyPhraseIndex(settings, now = Date.now(), gender = 'm') {
  const list = nearbyList(settings, gender);
  if (!list.length) return -1;
  const days = Math.max(1, Number(settings.nearby_rotate_days) || 3);
  return Math.floor(now / 86400000 / days) % list.length;
}
export function nearbyPhrase(settings, now = Date.now(), gender = 'm') {
  const list = nearbyList(settings, gender);
  const i = nearbyPhraseIndex(settings, now, gender);
  return i < 0 ? '' : list[i];
}

// ---------- النقاط: تعبّي الكوب الجاي شوية شوية، ولما يتعبى ينضاف ختم هدية ----------
// once: تنحسب مرة وحدة بس لكل زبون
export const POINT_RULES = [
  { key: 'welcome', emoji: '🎉', once: true, label: 'هدية الانضمام' },
  { key: 'notify', emoji: '🔔', once: true, label: '[فعّل|فعّلي] الإشعارات' },
  { key: 'location', emoji: '📍', once: true, label: '[فعّل|فعّلي] الموقع حتى [نذكرك|نذكرچ] لما [تكون قريب|تكونين قريبة]' },
  { key: 'birthday', emoji: '🎂', once: true, label: '[ضيف|ضيفي] يوم [ميلادك|ميلادچ]' },
  { key: 'review', emoji: '✍️', once: true, label: 'تقييم وتعليق على Google (ورّيه للكاشير)' },
  { key: 'streak', emoji: '🔥', once: false, label: '{streak} زيارات بأسبوع واحد' },
  { key: 'quiet', emoji: '🌙', once: false, label: 'زيارة بساعات الهدوء ({quiet})' },
  { key: 'gift', emoji: '🎁', once: false, label: 'هدايا المحل: مسابقات، ستوري وتاك، ومناسبات' },
];
export const pointRule = (k) => POINT_RULES.find((r) => r.key === k) || null;
// "من 2 لـ 5 العصر"
export function hoursLabel(from, to) {
  const h = (x) => { const n = ((Number(x) % 24) + 24) % 24; const v = n % 12 || 12; return `${v}`; };
  const part = (x) => { const n = ((Number(x) % 24) + 24) % 24; return n < 5 ? 'بالليل' : n < 12 ? 'الصبح' : n < 16 ? 'الظهر' : n < 19 ? 'العصر' : 'المسا'; };
  return `من ${h(from)} لـ ${h(to)} ${part(to)}`;
}
export function pointsInfo({ points = 0, gender, settings }) {
  const per = Math.max(10, Number(settings?.points_per_stamp) || 100);
  const vals = settings?.points_values || {};
  const p = Math.max(0, Math.min(per, Number(points) || 0));
  const left = per - p;
  const f = gender === 'f';
  const line = p === 0
    ? `كل ${per} نقطة ${f ? 'تعبّيلچ' : 'تعبّيلك'} كوب وينضاف ختم هدية ⭐`
    : left <= per * 0.25
      ? `باقي ${left} نقطة بس ويتعبى الكوب ⭐ وينضاف ختم هدية!`
      : `${f ? 'جمعتي' : 'جمعت'} ${p} من ${per} نقطة ⭐ باقي ${left} وينضاف ختم هدية`;
  return { points: p, per, left, fill: p / per, line, values: vals };
}

// ---------- كلام الشخصية (تفاعلي): تشجع الزبون يكمّل حتى تتطور ----------
// info = tierInfo(...)، left = الأختام الباقية على الكوب المجاني
export function characterLines({ info, gender, left, rewards = 0, charName = 'لولو', charGender, points }) {
  const f = gender === 'f';
  const g = (m, fem) => (f ? fem : m);
  // كلام الشخصية عن نفسها يتبع جنس الشخصية، وكلامها ويا الزبون يتبع جنس الزبون
  const me = (m, fem) => ((charGender || gender) === 'f' ? fem : m);
  const lines = [];
  if (rewards > 0) lines.push(`${g('كوبك', 'كوبچ')} المجاني جاهز! ${g('روح', 'روحي')} للكاشير ${g('واختار', 'واختاري')} اللي ${g('تحبه', 'تحبينه')} 🎁`);
  if (info.next) {
    lines.push(`باقي ${stampsWord(info.cupsLeft)} و${g('تصير', 'تصيرين')} ${info.next.emoji} ${info.next.name}، وأنا أتطور ${g('وياك', 'وياچ')}! ${g('ساعدني', 'ساعديني')} 🥺`);
    lines.push(`كل ختم يخليني ألمع أكثر ✨ ${g('تعال', 'تعالي')} اليوم ونقرّب سوا`);
    lines.push(`أريد ${g('أشوفك', 'أشوفچ')} ${info.next.name} ${info.next.zh}! ${g('انت', 'انتِ')} سر قوتي 💛`);
    if (left <= 3) lines.push(`${left === 1 ? 'ختم واحد' : stampsWord(left)} بس على الكوب المجاني 🔥 لا ${g('توقف', 'توقفين')} هسه!`);
  } else {
    lines.push(`صرنا ${info.emoji} ${info.name} سوا! 👑 ${g('انت', 'انتِ')} من أوفى زبائن CHA i ENJOY`);
    lines.push(`كوب ${info.name} الشهري ${g('ينتظرك', 'ينتظرچ')} كل أول شهر 👑`);
  }
  if (points && points.points > 0) lines.push(`${g('عندك', 'عندچ')} ${points.points} نقطة ⭐ باقي ${points.left} ويتعبى كوب الهدية`);
  lines.push(`أنا ${charName}، و${me('مبسوط', 'مبسوطة')} ${g('لأنك', 'لأنچ')} ويانا بعائلة لولو 🐸`);
  return lines;
}
