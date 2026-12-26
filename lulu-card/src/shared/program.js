// منطق كارت الوفاء المشترك: الرتب، حالة النشاط، شخصيات عائلة لولو، نصوص التسويق، والواتساب.
// ملف بدون أي مكتبة: يستخدمه السيرفر، وصفحات المتصفح (/shared/program.js)، والنسخة التجريبية.
// قاعدة: كل كلام للزبون بصيغته — مؤنث للبنات (gender = 'f') ومذكر للولد (gender = 'm').

// ---------- شخصيات عائلة لولو (بالملابس الصينية) ----------
// كل شخصية إلها 5 أطوار (طور لكل رتبة): الصورة /img/chars/<key>.webp ثم <key>-1 … <key>-4.webp
// البنات يتطورن بطريق العنقاء 🦚، والولد بطريق التنين 🐉
export const CHARACTERS = [
  { key: 'lulu', name: 'لولو', gender: 'f', line: 'بقبعة الضفدع وجاكيت الحرير الأحمر' },
  { key: 'noor', name: 'نور', gender: 'f', line: 'بنت يونس وأخت زين، شابة أنيقة بالحجاب الكريمي وكوب البوبا' },
  { key: 'mom', name: 'ياسمين', gender: 'f', line: 'أم لولو، بالتشيباو العاجي وزهر البرقوق' },
  { key: 'teta', name: 'تيتا', gender: 'f', line: 'بجاكيت الفاوانيا الذهبي' },
  { key: 'mimi', name: 'شيف ميمي', gender: 'f', line: 'الباندا شيفة الحلويات بالوردي، شريكة شيف باو' },
  { key: 'lin', name: 'لين', gender: 'f', line: 'بنت يونس الصغيرة، بالحجاب الوردي وزهر البرقوق' },
  // عمر، أبو لولو: star يعطيه إطار ذهبي ودور المضيف بالدخولية واللعبة. real: سطر صغير إنه شخصية حقيقية
  { key: 'omar', name: 'عمر', gender: 'm', star: true, line: 'أبو لولو، يستقبل الضيوف بنفسه', real: { title: 'المهندس عمر', line: 'من الكوب إلى الشاشة، بتوقيعه', more: 'كل كوب ينقدّم بالمحل، وكل شاشة بهذا التطبيق، وراهم فكرة وحدة وتوقيع واحد.', role: 'صاحب المحل ومصمّم التطبيق' } },
  { key: 'dad', name: 'يونس', gender: 'm', line: 'عم لولو، بجاكيت تانغ الحريري' },
  { key: 'leo', name: 'ليو', gender: 'm', line: 'أخو لولو الكبير، بجاكيت التنين الأحمر' },
  { key: 'zain', name: 'زين', gender: 'm', line: 'ابن يونس، شاب أنيق بالجاكيت الصيني الأسود وكوب البوبا' },
  { key: 'jiddo', name: 'جدو', gender: 'm', line: 'زوج تيتا وحكيم العائلة، ويا إبريقه الطين' },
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
// 8 نقاط، 20 نقطة، 104 نقاط
export const pointsN = (n) => { const q = Math.abs(Number(n) || 0) % 100; return `${n} ${q >= 2 && q <= 10 ? 'نقاط' : 'نقطة'}`; };
// كم نقطة باقية: «باقي نقطة وحدة»، «باقي نقطتين»، «باقي 5 نقاط»
export const pointsLeft = (n) => (n === 1 ? 'نقطة وحدة' : n === 2 ? 'نقطتين' : pointsN(n));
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
const STAMP_PRAISE_M = ['اختيارك رائع 👌', 'ذوقك على أصوله ✨', 'كوب يليق بيك ☕', 'زبون يشرّف المكان 🌟', 'مشروبك أحلى بوجودك 💛', 'فنجانك مضبوط 👏', 'يا سلام على ذوقك 🍵', 'فخورين إنك ويانا 🏅', 'نورت المكان 🌟', 'تستاهل كل خير 💛', 'عائلة لولو تحييك 🏮'];
const STAMP_PRAISE_F = ['اختيارچ رائع 👌', 'ذوقچ على أصوله ✨', 'كوب يليق بيچ ☕', 'زبونة تشرّف المكان 🌟', 'مشروبچ أحلى بوجودچ 💛', 'فنجانچ مضبوط 👏', 'يا سلام على ذوقچ 🍵', 'فخورين إنچ ويانا 🏅', 'نورتي المكان 🌟', 'تستاهلين كل خير 💛', 'عائلة لولو تحييچ 🏮'];
export function stampMessage({ name, gender, left, reward, earned, rankUp, rankGift, giftUntil }) {
  const f = gender === 'f';
  const who = firstName(name);
  if (rankUp) {
    const perk = rankUp.perks?.[0];
    return `🎊 مبروك${who ? ` يا ${who}` : ''}! ${f ? 'صرتي' : 'صرت'} ${rankUp.emoji} ${rankUp.name} ${rankUp.zh}${rankGift ? `، وعائلة لولو ${f ? 'حطتلچ' : 'حطتلك'} كوب هدية${giftUntil ? ` (صالح لحد ${dayLabel(giftUntil)})` : ''}` : ''}${perk ? `. ${f ? 'تنفتحلچ' : 'تنفتحلك'}: ${perk}` : ''}`;
  }
  if (earned) return `مبروك${who ? ` يا ${who}` : ''} 🎉 ${reward} جاهز! ${f ? 'اختاري مشروبچ' : 'اختار مشروبك'} من المنيو وورّي الكارت للكاشير`;
  if (left === 1) return `ختم جديد ☕ باقي ختم واحد بس وبعدها ${reward} ${f ? 'إلچ' : 'إلك'} 🎁`;
  if (left === 2) return `ختم جديد ☕ باقي ختمين بس وبعدها ${reward} 🔥`;
  // باقي الأختام: جملة مدح بالمشروبات تتبدل حسب عدد الأختام، حتى ما تتكرر الجملة نفسها
  const praise = (f ? STAMP_PRAISE_F : STAMP_PRAISE_M)[Number(left) % STAMP_PRAISE_M.length];
  return `ختم جديد ☕ ${praise} باقي ${stampsWord(left)} وبعدها ${reward}`;
}

// سياق النصوص لكارت واحد: نستخدمه بالرسائل الجماعية والتلقائية ورسالة القرب
export function textContext(card, settings) {
  const per = Number(settings.stamps_per_reward);
  const info = tierInfo(card.cards_done || 0, card.stamps || 0, per, settings, card.gender);
  const left = per - (card.stamps || 0);
  return {
    name: card.name, gender: card.gender, reward: rewardName(settings, card.gender),
    left: stampsWord(left), tier: `${info.emoji} ${info.name}`, next: info.next ? `${info.next.emoji} ${info.next.name}` : `${info.emoji} ${info.name}`,
    points: pointsN(card.points || 0),
  };
}

// ---------- يوم الميلاد ----------
// جمل التهنئة: للولد جمل وللبنات جمل. كل زبون توصله جملة، وتتبدل كل سنة.
export const BIRTHDAY_TEXTS_M = [
  'كل عام وانت بخير يا {name} 🎂 عيد ميلادك ما تكمل فرحته إلا بكوب من إيدنا، ننتظرك بـ CHA i ENJOY ☕',
  '{name}، اليوم يومك 🎉 عائلة لولو كلها تگلك عيد ميلاد سعيد، وفرحتك تكمل يمنا بـ CHA i ENJOY 🏮',
  'سنة حلوة مثل مشروبك المفضل يا {name} 🎂 مر علينا بـ CHA i ENJOY حتى نكمل فرحة ميلادك سوا 💛',
  'عيد ميلاد سعيد يا {name} 🎈 عائلة لولو تتمنالك سنة كلها ضحك وطعم حلو، وأحلى احتفال يبدي من CHA i ENJOY ☕',
  'يا {name}، الشموع اليوم إلك 🕯️ والكوب الأحلى ينتظرك يمنا. عيد ميلادك يكمل بـ CHA i ENJOY 🎂',
  'كل سنة وانت أحلى يا {name} 💛 عيد ميلادك عيد إلنا هم، تعال كمّل فرحتك بـ CHA i ENJOY 🏮',
  '{name}، لولو حضّرت الشموع والكوب ينتظرك 🎂 عيد ميلادك ما يحلى إلا يمنا بـ CHA i ENJOY',
  'عيد ميلاد سعيد يا {name} 🌟 الله يحقق كل أمانيك، وتذكّر إن فرحة ميلادك تكمل بكوب من CHA i ENJOY ☕',
  'كل عام وانت بألف خير يا {name} 🎂 الله يطوّل بعمرك ويحققلك كل اللي تتمناه. فخورين إنك من عائلة CHA i ENJOY 💛',
  'يا {name}، اليوم انولد واحد من أحلى ناسنا 🎈 عيد ميلاد سعيد، وعائلة CHA i ENJOY كلها تنتظرك',
  '{name}، سنة جديدة من عمرك إن شاء الله كلها نجاح وراحة بال 🤲 كل عام وانت بخير من CHA i ENJOY',
  'عيد ميلاد سعيد يا {name} ✨ مكانك محجوز، والفرحة تكمل يمنا بـ CHA i ENJOY 🎂',
];
export const BIRTHDAY_TEXTS_F = [
  'كل عام وانتِ بخير يا {name} 🎂 عيد ميلادچ ما تكمل فرحته إلا بكوب من إيدنا، ننتظرچ بـ CHA i ENJOY ☕',
  '{name}، اليوم يومچ 🎉 عائلة لولو كلها تگلچ عيد ميلاد سعيد، وفرحتچ تكمل يمنا بـ CHA i ENJOY 🏮',
  'سنة حلوة مثل مشروبچ المفضل يا {name} 🎂 مري علينا بـ CHA i ENJOY حتى نكمل فرحة ميلادچ سوا 💛',
  'عيد ميلاد سعيد يا {name} 🎈 عائلة لولو تتمنالچ سنة كلها ضحك وطعم حلو، وأحلى احتفال يبدي من CHA i ENJOY ☕',
  'يا {name}، الشموع اليوم إلچ 🕯️ والكوب الأحلى ينتظرچ يمنا. عيد ميلادچ يكمل بـ CHA i ENJOY 🎂',
  'كل سنة وانتِ أحلى يا {name} 💛 عيد ميلادچ عيد إلنا هم، تعالي كمّلي فرحتچ بـ CHA i ENJOY 🏮',
  '{name}، لولو حضّرت الشموع والكوب ينتظرچ 🎂 عيد ميلادچ ما يحلى إلا يمنا بـ CHA i ENJOY',
  'عيد ميلاد سعيد يا {name} 🌸 الله يحقق كل أمانيچ، وتذكّري إن فرحة ميلادچ تكمل بكوب من CHA i ENJOY ☕',
  'كل عام وانتِ بألف خير يا {name} 🎂 الله يطوّل بعمرچ ويحققلچ كل اللي تتمنينه. فخورين إنچ من عائلة CHA i ENJOY 💛',
  'يا {name}، اليوم انولدت وحدة من أحلى ناسنا 🎈 عيد ميلاد سعيد، وعائلة CHA i ENJOY كلها تنتظرچ',
  '{name}، سنة جديدة من عمرچ إن شاء الله كلها نجاح وراحة بال 🤲 كل عام وانتِ بخير من CHA i ENJOY',
  'عيد ميلاد سعيد يا {name} ✨ مكانچ محجوز، والفرحة تكمل يمنا بـ CHA i ENJOY 🎂',
];

// ---------- إشعارات التذكير (توصل للموبايل وين ما يكون الزبون، مو بس قرب المحل) ----------
// 🥺 اشتقنالك: للي غاب. كل زبون توصله جملة، وتتبدل كل مرة.
export const WINBACK_TEXTS_M = [
  'اشتقنالك يا {name} 🥺 صارلك فترة ما مريت علينا، وكوبك المفضل بعده يسأل عليك. باقي {left} على كوبك المجاني ☕',
  '{name}، لولو تعد الأيام 🏮 مكانك بـ CHA i ENJOY فارغ بدونك. تعال اليوم وكمّل أختامك، باقي {left} بس 🎁',
  'القعدة ما صارت نفس الطعم بدونك يا {name} 💛 ارجعلنا هالأسبوع، وكوب الدفا ينتظرك',
  'يا {name}، عندنا مشروبات ما ذقتها بعد ✨ مر علينا وخلي ختمك الجاي يقربك لـ {next}',
  'وينك يا {name}؟ 👀 عائلة لولو اشتاقتلك. زيارة وحدة ترجعك على طريق كوبك المجاني، باقي {left}',
  '{name}، أحلى استراحة باليوم تنتظرك بـ CHA i ENJOY ☕ مفتحين 24 ساعة، تعال بأي وقت يناسبك',
  'يا {name}، انت مو زبون وبس، انت من أهل البيت 🏮 وأهل البيت ما يغيبون هواي. ننتظرك',
  'سألنا عنك اليوم يا {name} 💛 نتمنى تكون بألف خير، ومكانك محفوظ بـ CHA i ENJOY',
  '{name}، مشاغل الدنيا ما تخلص، بس نص ساعة إلك تستاهلها ☕ تعال ارتاح يمنا',
  'كارتك بعده يعد وياك يا {name} 🎁 باقي {left}، وما ضاع ولا ختم من تعبك',
  'فخورين بكل مرة زرتنا بيها يا {name} 🌟 خلي الزيارة الجاية قريبة، اشتقنا لسوالفك',
  'صار عدنا شي جديد يا {name} ✨ ونريد رأيك أول واحد. تعال ذوقه وگلّنا',
];
export const WINBACK_TEXTS_F = [
  'اشتقنالچ يا {name} 🥺 صارلچ فترة ما مريتي علينا، وكوبچ المفضل بعده يسأل عليچ. باقي {left} على كوبچ المجاني ☕',
  '{name}، لولو تعد الأيام 🏮 مكانچ بـ CHA i ENJOY فارغ بدونچ. تعالي اليوم وكمّلي أختامچ، باقي {left} بس 🎁',
  'القعدة ما صارت نفس الطعم بدونچ يا {name} 💛 ارجعيلنا هالأسبوع، وكوب الدفا ينتظرچ',
  'يا {name}، عندنا مشروبات ما ذقتيها بعد ✨ مري علينا وخلي ختمچ الجاي يقربچ لـ {next}',
  'وينچ يا {name}؟ 👀 عائلة لولو اشتاقتلچ. زيارة وحدة ترجعچ على طريق كوبچ المجاني، باقي {left}',
  '{name}، أحلى استراحة باليوم تنتظرچ بـ CHA i ENJOY ☕ مفتحين 24 ساعة، تعالي بأي وقت يناسبچ',
  'يا {name}، انتِ مو زبونة وبس، انتِ من أهل البيت 🏮 وأهل البيت ما يغيبون هواي. ننتظرچ',
  'سألنا عنچ اليوم يا {name} 💛 نتمنى تكونين بألف خير، ومكانچ محفوظ بـ CHA i ENJOY',
  '{name}، مشاغل الدنيا ما تخلص، بس نص ساعة إلچ تستاهلينها ☕ تعالي ارتاحي يمنا',
  'كارتچ بعده يعد وياچ يا {name} 🎁 باقي {left}، وما ضاع ولا ختم من تعبچ',
  'فخورين بكل مرة زرتينا بيها يا {name} 🌟 خلي الزيارة الجاية قريبة، اشتقنا لسوالفچ',
  'صار عدنا شي جديد يا {name} ✨ ونريد رأيچ أول وحدة. تعالي ذوقيه وگوليلنا',
];
// 🎯 قرّبت: باقيله ختم أو ختمين على الكوب المجاني
export const NUDGE_TEXTS_M = [
  '{name}، باقي {left} بس على {reward} 🎁 نشوفك اليوم؟',
  'قربت كلش يا {name} 🔥 {left} وبعدها {reward} ينتظرك ☕',
  'كوبك المجاني صار على بعد خطوة يا {name} 🎁 باقي {left} بس، لا تخليه ينتظر',
  '{name}، العد التنازلي بدا ⏳ {left} وتاخذ {reward}. مر علينا اليوم!',
  'الأبطال ما يوقفون قبل خط النهاية يا {name} 🐼 باقي {left} على {reward}',
  'شوف وين وصلت يا {name} 👏 باقي {left} بس، وفخورين بكل ختم جمعته ويانا',
  'يا {name}، {reward} دا يتجهز 🧋 باقي {left} وتذوق طعم الإنجاز',
  'مشيت أغلب الطريق يا {name} 🌟 باقي {left}، والأخيرة دائماً أحلى',
  '{name}، لو الأختام تحچي چان گالت: يلا تعال كمّلنا 😄 باقي {left}',
  'خطوة صغيرة وفرحة كبيرة يا {name} 🎁 {left} وبعدها {reward}',
];
export const NUDGE_TEXTS_F = [
  '{name}، باقي {left} بس على {reward} 🎁 نشوفچ اليوم؟',
  'قربتي كلش يا {name} 🔥 {left} وبعدها {reward} ينتظرچ ☕',
  'كوبچ المجاني صار على بعد خطوة يا {name} 🎁 باقي {left} بس، لا تخليه ينتظر',
  '{name}، العد التنازلي بدا ⏳ {left} وتاخذين {reward}. مري علينا اليوم!',
  'البطلات ما يوقفن قبل خط النهاية يا {name} 🏮 باقي {left} على {reward}',
  'شوفي وين وصلتي يا {name} 👏 باقي {left} بس، وفخورين بكل ختم جمعتيه ويانا',
  'يا {name}، {reward} دا يتجهز 🧋 باقي {left} وتذوقين طعم الإنجاز',
  'مشيتي أغلب الطريق يا {name} 🌟 باقي {left}، والأخيرة دائماً أحلى',
  '{name}، لو الأختام تحچي چان گالت: يلا تعالي كمّلينا 😄 باقي {left}',
  'خطوة صغيرة وفرحة كبيرة يا {name} 🎁 {left} وبعدها {reward}',
];

// ---------- جمل مدح بالمشروبات: للختم، وللتذكير، وللتشجيع ----------
export const DRINK_PRAISE_M = [
  'ذوقك رفيع يا {name} ☕ اللي يختار مشروبه بعناية يستاهل أحلى كوب. باقي {left} على {reward}',
  'يا {name}، أنت ما تشرب قهوة، أنت تصنع لحظتك 🌟 {left} وكوبك المجاني عندنا',
  'مشروبك اليوم قصة نجاح صغيرة يا {name} 🏆 كمّل، باقي {left} على {reward}',
  'كل رشفة معك لها طعم خاص يا {name} 🍵 زبون مثلك يخلي المكان أحلى. باقي {left}',
  'قهوتك ما تنتظر الصدفة يا {name} ☕ أنت تعرف شنو تحب، وإحنا نحب نخدمك. باقي {left} على {reward}',
  'اللي يعرف الطعم الأصيل يعرف قيمة الصبر يا {name} ✨ وصبرك قرّبك: باقي {left} على {reward}',
  'وجودك ويانا فخر يا {name} 🏅 وكل كوب نحضّره إلك نحضّره بحب. باقي {left}',
  'يا {name}، ذوقك صار مدرسة 😄 حتى شيف باو يسأل شنو تختار. باقي {left} على {reward}',
  'أحلى شي بشغلنا نشوفك مبتسم يا {name} 💛 باقي {left} على كوبك المجاني',
];
export const DRINK_PRAISE_F = [
  'ذوقچ رفيع يا {name} ☕ اللي تختار مشروبها بعناية تستاهل أحلى كوب. باقي {left} على {reward}',
  'يا {name}، أنتِ ما تشربين قهوة، أنتِ تصنعين لحظتچ 🌟 {left} وكوبچ المجاني عندنا',
  'مشروبچ اليوم قصة نجاح صغيرة يا {name} 🏆 كمّلي، باقي {left} على {reward}',
  'كل رشفة وياچ لها طعم خاص يا {name} 🍵 زبونة مثلچ تخلي المكان أحلى. باقي {left}',
  'قهوتچ ما تنتظر الصدفة يا {name} ☕ تعرفين شنو تحبين، وإحنا نحب نخدمچ. باقي {left} على {reward}',
  'اللي تعرف الطعم الأصيل تعرف قيمة الصبر يا {name} ✨ وصبرچ قرّبچ: باقي {left} على {reward}',
  'وجودچ ويانا فخر يا {name} 🏅 وكل كوب نحضّره إلچ نحضّره بحب. باقي {left}',
  'يا {name}، ذوقچ صار مدرسة 😄 حتى شيف ميمي تسأل شنو تختارين. باقي {left} على {reward}',
  'أحلى شي بشغلنا نشوفچ مبتسمة يا {name} 💛 باقي {left} على كوبچ المجاني',
];
export const drinkPraise = (s, card, seed) => pickPhrase(card.gender === 'f' ? DRINK_PRAISE_F : DRINK_PRAISE_M, `${card.id || card.code}:${seed}`);

// يختار جملة من القائمة: كل زبون جملة، وتتبدل حسب المناسبة (seed)
export function pickPhrase(list, seed) {
  const pool = (Array.isArray(list) ? list : []).filter((p) => String(p).trim());
  if (!pool.length) return '';
  let h = 0;
  for (const ch of String(seed)) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return pool[h % pool.length];
}
// قائمة الإعدادات للولد أو للبنت، وإذا فارغة القائمة الأصلية
export function phraseList(settings, key, gender, fallbackM, fallbackF) {
  const own = settings?.[`${key}_${gender === 'f' ? 'f' : 'm'}`];
  const list = (Array.isArray(own) ? own : []).filter((p) => String(p).trim());
  return list.length ? list : (gender === 'f' ? fallbackF : fallbackM);
}
export const winbackPhrase = (s, card, seed) => pickPhrase(phraseList(s, 'winback_texts', card.gender, WINBACK_TEXTS_M, WINBACK_TEXTS_F), `${card.id || card.code}:${seed}`);
// جمل التذكير: إذا صاحب المحل ما غيّرها نضيف إلها جمل مدح المشروبات حتى تتنوع أكثر
export function nudgePhrase(s, card, seed) {
  const f = card.gender === 'f';
  const base = phraseList(s, 'nudge_texts', card.gender, NUDGE_TEXTS_M, NUDGE_TEXTS_F);
  const untouched = JSON.stringify(base) === JSON.stringify(f ? NUDGE_TEXTS_F : NUDGE_TEXTS_M);
  return pickPhrase(untouched ? [...base, ...(f ? DRINK_PRAISE_F : DRINK_PRAISE_M)] : base, `${card.id || card.code}:${seed}`);
}

// ---------- واتساب المجموعات: نص واحد يوصل لكل واحد لحاله (قائمة بث من واتساب المحل) ----------
// بدون اسم، لأن نفس الرسالة تروح للكل. للبنات جمل وللشباب جمل، وتتبدل كل يوم.
export const GROUP_SEGMENTS = ['cooling', 'away', 'near_reward', 'rewards', 'new'];
export const GROUP_TEXTS = {
  cooling: {
    m: [
      'اشتقنالك 🥺 صارلك كم يوم ما مريت على CHA i ENJOY. كوبك المفضل ينتظرك، وكل زيارة تقربك لكوبك المجاني ☕',
      'لولو تسأل عليك 🏮 تعال هالأسبوع وكمّل أختامك، الكوب المجاني صار أقرب مما تتوقع 🎁',
      'استراحتك اليومية تنتظرك بـ CHA i ENJOY ☕ مفتحين 24 ساعة، مر علينا بأي وقت يناسبك',
    ],
    f: [
      'اشتقنالچ 🥺 صارلچ كم يوم ما مريتي على CHA i ENJOY. كوبچ المفضل ينتظرچ، وكل زيارة تقربچ لكوبچ المجاني ☕',
      'لولو تسأل عليچ 🏮 تعالي هالأسبوع وكمّلي أختامچ، الكوب المجاني صار أقرب مما تتوقعين 🎁',
      'استراحتچ اليومية تنتظرچ بـ CHA i ENJOY ☕ مفتحين 24 ساعة، مري علينا بأي وقت يناسبچ',
    ],
  },
  away: {
    m: [
      'وينك؟ 👀 عائلة لولو اشتاقتلك كلش. أختامك محفوظة بكارتك، وزيارة وحدة ترجعك على طريق الكوب المجاني ☕',
      'عندنا مشروبات ما ذقتها بعد ✨ ارجعلنا وجرّبها، وأختامك بعدها تنتظرك بـ CHA i ENJOY',
      'القعدة ما صارت نفس الطعم بدونك 💛 مكانك بعده محجوز، تعال اليوم وخلّي لولو تفرح 🏮',
      'انت من أهل البيت، وأهل البيت ما يغيبون هواي 🏮 نتمنى تكون بألف خير، وننتظرك',
      'فخورين بكل زيارة زرتنا بيها 🌟 خلي الجاية قريبة، اشتقنا لسوالفك',
    ],
    f: [
      'وينچ؟ 👀 عائلة لولو اشتاقتلچ كلش. أختامچ محفوظة بكارتچ، وزيارة وحدة ترجعچ على طريق الكوب المجاني ☕',
      'عندنا مشروبات ما ذقتيها بعد ✨ ارجعيلنا وجرّبيها، وأختامچ بعدها تنتظرچ بـ CHA i ENJOY',
      'القعدة ما صارت نفس الطعم بدونچ 💛 مكانچ بعده محجوز، تعالي اليوم وخلّي لولو تفرح 🏮',
      'انتِ من أهل البيت، وأهل البيت ما يغيبون هواي 🏮 نتمنى تكونين بألف خير، وننتظرچ',
      'فخورين بكل زيارة زرتينا بيها 🌟 خلي الجاية قريبة، اشتقنا لسوالفچ',
    ],
  },
  near_reward: {
    m: [
      'قربت كلش على كوبك المجاني 🔥 باقيلك ختم أو ختمين بس، نشوفك اليوم؟ ☕',
      'العد التنازلي بدا ⏳ كوبك المجاني صار على بعد خطوة، لا تخليه ينتظر 🎁',
      'الأبطال ما يوقفون قبل خط النهاية 🐼 كمّل أختامك وخذ كوبك المجاني من اختيارك',
      'شوف وين وصلت 👏 فخورين بكل ختم جمعته ويانا، والباقي خطوة',
    ],
    f: [
      'قربتي كلش على كوبچ المجاني 🔥 باقيلچ ختم أو ختمين بس، نشوفچ اليوم؟ ☕',
      'العد التنازلي بدا ⏳ كوبچ المجاني صار على بعد خطوة، لا تخليه ينتظر 🎁',
      'البطلات ما يوقفن قبل خط النهاية 🏮 كمّلي أختامچ وخذي كوبچ المجاني من اختيارچ',
      'شوفي وين وصلتي 👏 فخورين بكل ختم جمعتيه ويانا، والباقي خطوة',
    ],
  },
  rewards: {
    m: [
      'كوبك المجاني جاهز وينتظرك 🎁 مر علينا واختار مشروبك المفضل، بالعافية مقدماً ☕',
      'عندك هدية بكارت الوفاء 🏮 كوب مجاني من اختيارك ينتظرك بـ CHA i ENJOY',
      'تعبت وجمعت أختامك، وهسه وقت الفرحة 🎉 كوبك المجاني ينتظرك',
    ],
    f: [
      'كوبچ المجاني جاهز وينتظرچ 🎁 مري علينا واختاري مشروبچ المفضل، بالعافية مقدماً ☕',
      'عندچ هدية بكارت الوفاء 🏮 كوب مجاني من اختيارچ ينتظرچ بـ CHA i ENJOY',
      'تعبتي وجمعتي أختامچ، وهسه وقت الفرحة 🎉 كوبچ المجاني ينتظرچ',
    ],
  },
  new: {
    m: [
      'نورت عائلة CHA i ENJOY 🏮 كارتك جاهز وينتظر أختامك، وكل {per} = كوب مجاني من اختيارك ☕',
      'زيارتك الأولى كانت البداية بس ✨ تعال جرّب مشروب ثاني من المنيو، وكمّل طريقك للكوب المجاني 🎁',
      'لولو فرحت بيك 🐼 ارجعلنا هالأسبوع وخلي شخصيتك بالكارت تبدي تكبر ويا أختامك',
    ],
    f: [
      'نورتي عائلة CHA i ENJOY 🏮 كارتچ جاهز وينتظر أختامچ، وكل {per} = كوب مجاني من اختيارچ ☕',
      'زيارتچ الأولى كانت البداية بس ✨ تعالي جرّبي مشروب ثاني من المنيو، وكمّلي طريقچ للكوب المجاني 🎁',
      'لولو فرحت بيچ 🏮 ارجعيلنا هالأسبوع وخلي شخصيتچ بالكارت تبدي تكبر ويا أختامچ',
    ],
  },
};
// ملف أرقام (vCard) يفتحه الموبايل ويضيف الأرقام لجهات الاتصال: لقائمة البث، أو حتى الزبون يحفظ رقم المحل
const vEsc = (v) => String(v ?? '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
export function vcardEntry({ name, phone, org = '', note = '', url = '', address = '' }) {
  const lines = ['BEGIN:VCARD', 'VERSION:3.0', `FN:${vEsc(name)}`, `N:;${vEsc(name)};;;`, `TEL;TYPE=CELL:${String(phone || '').replace(/[^\d+]/g, '')}`];
  if (org) lines.push(`ORG:${vEsc(org)}`);
  if (address) lines.push(`ADR;TYPE=WORK:;;${vEsc(address)};;;;`);
  if (url) lines.push(`URL:${vEsc(url)}`);
  if (note) lines.push(`NOTE:${vEsc(note)}`);
  lines.push('END:VCARD');
  return `${lines.join('\r\n')}\r\n`;
}
export const shopVcard = (b) => vcardEntry({ name: `${b.name} ${b.chinese}`, phone: b.phoneIntl, org: b.name, address: b.address, url: b.instagramUrl, note: `${b.hours} · المنيو: ${b.menuUrl}` });
export const GROUP_GENDER_LABEL = { f: '👧 البنات', m: '👦 الشباب' };

// جمل المجموعة بالترتيب، تبدي من جملة اليوم (تتبدل كل يوم)
export function groupTexts(segment, gender, per = 10, now = Date.now()) {
  const list = (GROUP_TEXTS[segment] || GROUP_TEXTS.cooling)[gender === 'f' ? 'f' : 'm']
    .map((t) => t.replace(/\{per\}/g, stampsWord(per)));
  const start = Math.floor(now / 86400000) % list.length;
  return [...list.slice(start), ...list.slice(0, start)];
}

// هدية الميلاد: صاحب المحل يختارها (بدون، مشروب مجاني، خصم، أو هدية يكتبها) ويحدد كم يوم تبقى صالحة
export const BIRTHDAY_GIFT_TYPES = ['none', 'cup', 'discount', 'custom'];
export const birthdayGiftType = (s) => (BIRTHDAY_GIFT_TYPES.includes(s?.birthday_gift_type) ? s.birthday_gift_type : 'none');
export const giftDays = (s) => Math.min(30, Math.max(1, Math.trunc(Number(s?.birthday_gift_days)) || 7));
// اسم الهدية قبل صيغة الزبون: يمر على renderText
export function birthdayGiftLabel(s) {
  const t = birthdayGiftType(s);
  if (t === 'cup') return '{reward}';
  if (t === 'discount') return `خصم ${Math.trunc(Number(s.birthday_discount)) || 0}% على الطلب`;
  if (t === 'custom') return String(s.birthday_gift_text || '').trim() || 'هدية من CHA i ENJOY';
  return '';
}

const WEEKDAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const ymdDate = (ymd) => new Date(`${ymd}T00:00:00Z`);
export const ymdPlus = (ymd, days) => new Date(ymdDate(ymd).getTime() + days * 86400000).toISOString().slice(0, 10);
export const ymdDiff = (a, b) => Math.round((ymdDate(a) - ymdDate(b)) / 86400000);
// "الجمعة 19/12"
export function dayLabel(ymd) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(ymd || ''))) return '';
  const d = ymdDate(ymd);
  return `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()}/${d.getUTCMonth() + 1}`;
}
export const daysWord = (n) => (n === 1 ? 'يوم واحد' : n === 2 ? 'يومين' : n <= 10 ? `${n} أيام` : `${n} يوم`);
// كم باقي على انتهاء الهدية (الهدية تبقى لحد نهاية يومها بتوقيت بغداد)
export function timeLeftLabel(until, today) {
  const d = ymdDiff(until, today);
  if (d <= 0) return 'اليوم آخر يوم، لحد 12 بالليل';
  if (d === 1) return 'باچر آخر يوم';
  return `باقي ${daysWord(d + 1)}`;
}

// سطر الهدية اللي ينضاف لرسالة التهنئة
export function birthdayGiftLine(s, until) {
  const label = birthdayGiftLabel(s);
  if (!label) return '';
  return `🎁 [هديتك|هديتچ]: ${label}، صالحة لحد ${dayLabel(until)}. [اعرضها|اعرضيها] للكاشير.`;
}

// جملة التهنئة لهذا الزبون هالسنة (كل زبون جملة، وتتبدل كل سنة)
export function birthdayPhrase(s, card, year) {
  const own = card.gender === 'f' ? s.birthday_texts_f : s.birthday_texts_m;
  const list = (Array.isArray(own) ? own : []).filter((p) => String(p).trim());
  const pool = list.length ? list : (card.gender === 'f' ? BIRTHDAY_TEXTS_F : BIRTHDAY_TEXTS_M);
  let h = 0;
  for (const ch of `${card.id || card.code || ''}:${year}`) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return pool[h % pool.length];
}
export function birthdayMessage(s, card, { year, until }) {
  return `${birthdayPhrase(s, card, year)} ${birthdayGiftLine(s, until)}`.trim();
}

// هدية الميلاد الفعّالة على الكارت (ما انستخدمت وما انتهت)
export function birthdayGiftOf(card, today) {
  if (!card?.bday_gift || card.bday_gift_used_at || !card.bday_gift_until || card.bday_gift_until < today) return null;
  return { text: card.bday_gift, until: card.bday_gift_until, untilLabel: dayLabel(card.bday_gift_until), left: timeLeftLabel(card.bday_gift_until, today), lastDay: card.bday_gift_until === today };
}

// ---------- أكواب الهدية إلها مدة (يحددها صاحب المحل) ----------
// كوب الترقية، كوب الإمبراطور الشهري، هدية صاحب المحل، وجائزة السحب. كوب الأختام العشرة ما إله مدة.
export const GIFT_SOURCES = {
  rankup: { emoji: '🎊', m: 'كوب الترقية', f: 'كوب الترقية', days: 30 },
  monthly: { emoji: '👑', m: 'هدية الإمبراطور الشهرية', f: 'هدية الإمبراطورة الشهرية', days: 30 },
  owner: { emoji: '🎁', m: 'هدية من CHA i ENJOY', f: 'هدية من CHA i ENJOY', days: 14 },
  draw: { emoji: '🎉', m: 'جائزة السحب', f: 'جائزة السحب', days: 14 },
  champion: { emoji: '🏆', m: 'كوب بطل الأسبوع', f: 'كوب بطلة الأسبوع', days: 14 },
};
export const giftSource = (src) => (GIFT_SOURCES[src] ? src : 'owner');
export function giftCupDays(settings, src) {
  const k = giftSource(src);
  const n = Math.trunc(Number(settings?.[`gift_days_${k}`]));
  return n >= 1 && n <= 90 ? n : GIFT_SOURCES[k].days;
}
export const giftCupLabel = (src, gender) => { const g = GIFT_SOURCES[giftSource(src)]; return `${g.emoji} ${gender === 'f' ? g.f : g.m}`; };
// سطر الصلاحية اللي ينضاف لرسالة الهدية
export const giftValidLine = (until) => `⏳ صالح لحد ${dayLabel(until)}`;
// كوب هدية فعّال (ما انصرف، وما خلص وقته) كما يشوفه الزبون والكاشير
export function giftCupView(row, today, gender) {
  if (!row || row.used_at || row.expired_at || !row.until || row.until < today) return null;
  return { id: row.id, source: giftSource(row.source), label: giftCupLabel(row.source, gender), until: row.until, untilLabel: dayLabel(row.until), left: timeLeftLabel(row.until, today), lastDay: row.until === today };
}

// اليوم كم من رمضان؟ 0 = مو رمضان، أو صاحب المحل ما وافق على التاريخ بعد
export const baghdadYmd = (now = Date.now()) => new Date(Number(now) + 3 * 3600000).toISOString().slice(0, 10);
export function ramadanDay(s, ymd = baghdadYmd()) {
  if (s?.ramadan_ok !== true || !/^\d{4}-\d{2}-\d{2}$/.test(s.ramadan_from || '')) return 0;
  const d = ymdDiff(ymd, s.ramadan_from) + 1; return d >= 1 && d <= (Number(s.ramadan_days) === 29 ? 29 : 30) ? d : 0;
}
// جمل القرب من المحل برمضان: ما نحچي عن مشروب گدام صايم بالنهار
export const RAMADAN_NEAR_M = ['رمضان كريم يا {name} 🌙 مكانك محفوظ يمنا بعد الفطور', 'يا {name}، الله يتقبّل صيامك 🤲 نشوفك بالسهرة إن شاء الله', 'أهلاً بجارنا {name} 🏮 بعد الفطور السهرة والسوالف يمنا'];
export const RAMADAN_NEAR_F = ['رمضان كريم يا {name} 🌙 مكانچ محفوظ يمنا بعد الفطور', 'يا {name}، الله يتقبّل صيامچ 🤲 نشوفچ بالسهرة إن شاء الله', 'أهلاً بجارتنا {name} 🏮 بعد الفطور السهرة والسوالف يمنا'];

// العبارة الحالية لرسالة القرب: قائمة للولد وقائمة للبنات (كلام وإطراء مختلف)، وتتبدل كل nearby_rotate_days يوم
export function nearbyList(settings, gender, now = Date.now()) {
  if (ramadanDay(settings, baghdadYmd(now))) return gender === 'f' ? RAMADAN_NEAR_F : RAMADAN_NEAR_M;
  const own = gender === 'f' ? settings.nearby_phrases_f : settings.nearby_phrases_m;
  const list = (Array.isArray(own) && own.length ? own : settings.nearby_phrases || []).filter((p) => String(p).trim());
  return list;
}
export function nearbyPhraseIndex(settings, now = Date.now(), gender = 'm') {
  const list = nearbyList(settings, gender, now);
  if (!list.length) return -1;
  const days = Math.max(1, Number(settings.nearby_rotate_days) || 3);
  return Math.floor(now / 86400000 / days) % list.length;
}
export function nearbyPhrase(settings, now = Date.now(), gender = 'm') {
  const list = nearbyList(settings, gender, now);
  const i = nearbyPhraseIndex(settings, now, gender);
  return i < 0 ? '' : list[i];
}

// مسافة تذكير القرب (متر) من إعدادات صاحب المحل. الافتراضي 50
export const nearRadius = (settings) => Math.min(500, Math.max(20, Math.trunc(Number(settings?.nearby_radius_m)) || 50));

// الزبون قريب من المحل؟ المسافة ضمن radius متر، ونسمح بخطأ الـ GPS لحد ربع المسافة بالكثير
// (50 م = لحد 62 م إذا الدقة ضعيفة). حتى يطلع من «قريب» لازم يبتعد 30 م زيادة، حتى ما يرمش التذكير على الحد.
export function nearVerdict(coords, shop, radius = 50, wasNear = false) {
  const R = 6371000; const rad = (x) => (x * Math.PI) / 180;
  const lat = Number(coords.latitude); const lng = Number(coords.longitude);
  const dLat = rad(shop.lat - lat); const dLng = rad(shop.lng - lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat)) * Math.cos(rad(shop.lat)) * Math.sin(dLng / 2) ** 2;
  const distance = 2 * R * Math.asin(Math.sqrt(h));
  const accuracy = Math.max(0, Number(coords.accuracy) || 0);
  const slack = Math.min(accuracy, radius / 4);
  const near = distance - slack <= radius + (wasNear ? 30 : 0);
  return { distance: Math.round(distance), accuracy: Math.round(accuracy), near };
}

// ---------- النقاط: تعبّي الكوب الجاي شوية شوية، ولما يتعبى ينضاف ختم هدية ----------
// once: تنحسب مرة وحدة بس لكل زبون
export const POINT_RULES = [
  { key: 'welcome', emoji: '🎉', once: true, label: 'هدية اكتمال التسجيل: الإشعارات والموقع مفعّلين' },
  { key: 'notify', emoji: '🔔', once: true, label: '[فعّل|فعّلي] الإشعارات' },
  { key: 'location', emoji: '📍', once: true, label: '[فعّل|فعّلي] الموقع حتى [نذكرك|نذكرچ] لما [تكون قريب|تكونين قريبة]' },
  { key: 'birthday', emoji: '🎂', once: true, label: '[ضيف|ضيفي] يوم [ميلادك|ميلادچ]' },
  { key: 'review', emoji: '✍️', once: true, label: '[اكتب|اكتبي] [رأيك|رأيچ] على Google، و[ارجع أكّد|ارجعي أكّدي] هنا' },
  { key: 'streak', emoji: '🔥', once: false, label: '{streak} زيارات بأسبوع واحد' },
  { key: 'quiet', emoji: '🌙', once: false, label: 'زيارة بساعات الهدوء ({quiet})' },
  { key: 'story', emoji: '📸', once: false, label: 'ستوري حلو واحترافي على الانستا يذكرنا: +5 (الكاشير أو صاحب المحل يشوفه ويقرر)' },
  { key: 'gift', emoji: '🎁', once: false, label: 'هدايا المحل: مسابقات ومناسبات' },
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
      ? `باقي ${pointsLeft(left)} بس ويتعبى الكوب ⭐ وينضاف ختم هدية!`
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
    lines.push(`فخورين ${g('إنك', 'إنچ')} ويانا 🏅 المكان يحلى ${g('بيك', 'بيچ')}`);
    lines.push(`أريد ${g('أشوفك', 'أشوفچ')} ${info.next.name} ${info.next.zh}! ${g('انت', 'انتِ')} سر قوتي 💛`);
    if (left <= 3) lines.push(`${left === 1 ? 'ختم واحد' : stampsWord(left)} بس على الكوب المجاني 🔥 لا ${g('توقف', 'توقفين')} هسه!`);
  } else {
    lines.push(`صرنا ${info.emoji} ${info.name} سوا! 👑 ${g('انت', 'انتِ')} من أوفى زبائن CHA i ENJOY`);
    lines.push(`كوب ${info.name} الشهري ${g('ينتظرك', 'ينتظرچ')} كل أول شهر 👑`);
  }
  if (points && points.points > 0) lines.push(`${g('عندك', 'عندچ')} ${pointsN(points.points)} ⭐ باقي ${points.left} ويتعبى كوب الهدية`);
  lines.push(`أنا ${charName}، و${me('مبسوط', 'مبسوطة')} ${g('لأنك', 'لأنچ')} ويانا بعائلة لولو 🐸`);
  return lines;
}
