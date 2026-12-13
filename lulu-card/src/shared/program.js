// منطق كارت الوفاء المشترك: الرتب، حالة النشاط، شخصيات عائلة لولو، نصوص التسويق، والواتساب.
// ملف بدون أي مكتبة: يستخدمه السيرفر، وصفحات المتصفح (/shared/program.js)، والنسخة التجريبية.
// قاعدة: كل كلام للزبون بصيغته — مؤنث للبنات (gender = 'f') ومذكر للولد (gender = 'm').

// ---------- شخصيات عائلة لولو (بالملابس الصينية) ----------
export const CHARACTERS = [
  { key: 'lulu', name: 'لولو', gender: 'f', line: 'بقبعة الضفدع وجاكيت الحرير الأحمر' },
  { key: 'mom', name: 'أم لولو', gender: 'f', line: 'بالتشيباو العاجي وزهر البرقوق' },
  { key: 'teta', name: 'تيتا', gender: 'f', line: 'بجاكيت الفاوانيا الذهبي' },
  { key: 'dad', name: 'أبو لولو', gender: 'm', line: 'بجاكيت تانغ الحريري' },
  { key: 'bao', name: 'شيف باو', gender: 'm', line: 'الباندا شيف المطبخ الصيني' },
];
export const characterByKey = (k) => CHARACTERS.find((c) => c.key === k) || null;

// ---------- الرتب: تنحسب من عدد الكروت اللي كمّلها الزبون (كل كارت = عدد أكواب الكارت) ----------
export const DEFAULT_TIERS = [
  { key: 'bud', m: 'برعم', f: 'برعم', zh: '茶芽', emoji: '🌱', color: '#7FB069', min: 0,
    perks: ['{per} وبعدها كوب مجاني من [اختيارك|اختيارچ]', 'هدية بيوم [ميلادك|ميلادچ] 🎂'] },
  { key: 'leaf', m: 'ورقة', f: 'ورقة', zh: '茶叶', emoji: '🍃', color: '#3E8E5A', min: 1,
    perks: ['عروض خاصة [توصلك|توصلچ] قبل الكل', 'دخول السحوبات والمسابقات الشهرية'] },
  { key: 'jade', m: 'يشم', f: 'يشم', zh: '翡翠', emoji: '💚', color: '#1F8A78', min: 3,
    perks: ['ترقية حجم مجانية مرة بالشهر', 'كوب هدية أول ما [توصل|توصلين] للرتبة'] },
  { key: 'gold', m: 'ذهبي', f: 'ذهبية', zh: '金茶', emoji: '🌟', color: '#C8961E', min: 6,
    perks: ['أولوية بالطلب وقت الزحمة', 'تذوق المشروبات الجديدة قبل نزولها'] },
  { key: 'emperor', m: 'إمبراطور الشاي', f: 'إمبراطورة الشاي', zh: '茶皇', emoji: '👑', color: '#B3261E', min: 10,
    perks: ['كوب مجاني كل شهر 👑', '[اسمك|اسمچ] على لوحة الأوفياء بالمحل'] },
];

export function tiersFrom(settings) {
  const custom = settings?.tiers;
  if (!Array.isArray(custom) || custom.length !== DEFAULT_TIERS.length) return DEFAULT_TIERS;
  return DEFAULT_TIERS.map((t, i) => ({ ...t, ...pick(custom[i], ['m', 'f', 'min', 'perks']) }));
}
const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o && o[k] !== undefined).map((k) => [k, o[k]]));

export const tierName = (tier, gender) => (gender === 'f' ? tier.f : tier.m);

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
    key: tier.key, index, name: tierName(tier, gender), zh: tier.zh, emoji: tier.emoji, color: tier.color, perks: tier.perks,
    next: next ? { key: next.key, name: tierName(next, gender), zh: next.zh, emoji: next.emoji, color: next.color, perks: next.perks, min: next.min } : null,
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
  };
}

// العبارة الحالية لرسالة القرب: تتبدل كل nearby_rotate_days يوم
export function nearbyPhraseIndex(settings, now = Date.now()) {
  const list = (settings.nearby_phrases || []).filter((p) => String(p).trim());
  if (!list.length) return -1;
  const days = Math.max(1, Number(settings.nearby_rotate_days) || 3);
  return Math.floor(now / 86400000 / days) % list.length;
}
export function nearbyPhrase(settings, now = Date.now()) {
  const list = (settings.nearby_phrases || []).filter((p) => String(p).trim());
  const i = nearbyPhraseIndex(settings, now);
  return i < 0 ? '' : list[i];
}
