// شلّة لولو: القواعد والجمل والملصقات بمكان واحد. يستخدمها السيرفر، وصفحة الشلّة، والنسخة التجريبية.
// التواصل بجمل وملصقات جاهزة بس (بدون كتابة حرة)، واللي يبين للأصدقاء: الاسم الأول والشخصية والنتيجة.

export const SHILLA_MAX = 6;
export const DROPS = { visit: 5, duelWin: 3, duel: 1 }; // النجوم تنحسب 1 لـ 3 من أحسن جولة باليوم
export const DROPS_PER_MEMBER = 10; // الكوب الكبير يكبر ويا عدد الأصدقاء
export const DUEL_HOURS = 48;

export const SHILLA_DEFAULTS = { shilla_enabled: true, shilla_cup_points: 10, shilla_meet_points: 10, shilla_meet_need: 3 };
export function shillaSettings(s = {}) {
  const int = (v, a, b, d) => { const n = Math.trunc(Number(v)); return v !== '' && v != null && n >= a && n <= b ? n : d; };
  return {
    enabled: s.shilla_enabled !== false && s.game_enabled !== false,
    cupPoints: int(s.shilla_cup_points, 0, 50, 10), meetPoints: int(s.shilla_meet_points, 0, 50, 10), meetNeed: int(s.shilla_meet_need, 2, SHILLA_MAX, 3),
  };
}
export const cupGoal = (members) => DROPS_PER_MEMBER * Math.max(2, members);
export const dropsN = (n) => (n === 1 ? 'قطرة وحدة' : n === 2 ? 'قطرتين' : `${n} ${n <= 10 ? 'قطرات' : 'قطرة'}`);

// صورة الشلّة
export const EMBLEMS = [
  { key: 'luna', name: 'لونا', img: 'img/live/luna-0.webp' }, { key: 'bunduq', name: 'بندق', img: 'img/live/bunduq-0.webp' },
  { key: 'bobo', name: 'بوبل', img: 'img/kitchen/d-9.webp' }, { key: 'matcha', name: 'ماتشا الفراولة', img: 'img/kitchen/d-10.webp' },
  { key: 'mango', name: 'سموذي المانجو', img: 'img/kitchen/d-16.webp' }, { key: 'star', name: 'النجمة', img: 'img/star.webp' },
];
export const emblemOf = (k) => EMBLEMS.find((x) => x.key === k) || EMBLEMS[0];
export const NAME_IDEAS = ['شلّة السهر', 'ربع الجامعة', 'أبطال البوبل', 'شلّة الخميس', 'عائلة الكوب', 'نجوم المطبخ'];

// ---------- الجمل الجاهزة ----------
// [ولد|بنت] = جنس اللي دز الجملة. one = إذا موجهة لشخص، والصيغة بيها لجنس اللي توصله. {to} = اسمه
export const SAY = [
  { k: 'praise', g: 'cheer', t: 'عاشت الأيادي 👏', one: 'عاشت [إيدك|إيدچ] يا {to} 👏' },
  { k: 'congrats', g: 'cheer', t: 'ألف مبروك 🎉', one: 'ألف مبروك يا {to} 🎉' },
  { k: 'thanks', g: 'cheer', t: 'شكراً، ما قصرتوا 💛', one: 'شكراً يا {to}، ما [قصرت|قصرتي] 💛' },
  { k: 'miss', g: 'cheer', t: 'اشتقنالكم! وين هالغيبة؟', one: 'وينك يا {to}؟ اشتقنالك!', onef: 'وينچ يا {to}؟ اشتقنالچ!' },
  { k: 'luck', g: 'cheer', t: 'موفقين بالامتحانات 📚', one: '[موفق|موفقة] بالامتحانات يا {to} 📚' },
  { k: 'turn', g: 'play', t: 'يلا، دوركم باللعب! 🎮', one: '[دورك|دورچ] يا {to}! 🎮' },
  { k: 'fill', g: 'play', t: 'باقي شوية ويمتلي الكوب 🧋' },
  { k: 'win', g: 'play', t: 'هالأسبوع شلتنا الأولى 🏆' },
  { k: 'hard', g: 'play', t: 'نتيجتي قوية، منو يكسرها؟ 😎' },
  { k: 'here', g: 'meet', t: 'أني بالمحل، منو يجي؟ ☕' },
  { k: 'way', g: 'meet', t: 'أني بالطريق، 10 دقايق 🚗' },
  { k: 'paid', g: 'meet', t: 'اليوم الحساب عليّ 💳' },
  { k: 'pay', g: 'meet', t: 'منو يحاسب اليوم؟ 😄', one: 'اليوم الحساب [عليك|عليچ] يا {to} 😄' },
  { k: 'cant', g: 'meet', t: 'اليوم ما أگدر، غير يوم 🙏' },
  { k: 'crave', g: 'chat', t: '[مشتهي|مشتهية] بوبل هسه 🧋' },
  { k: 'coffee', g: 'chat', t: 'أحتاج قهوة وأصحصح ☕' },
  { k: 'haha', g: 'chat', t: 'ههههه قوية هاي 😂' },
  { k: 'morning', g: 'chat', t: 'صباح الخير يا حلوين ☀️' },
  { k: 'night', g: 'chat', t: 'تصبحون على خير 🌙' },
];
export const SAY_GROUPS = [['cheer', 'تشجيع'], ['play', 'لعب'], ['meet', 'طلعة'], ['chat', 'سوالف']];
export const sayByKey = (k) => SAY.find((x) => x.k === k) || null;
const fem = (text, g) => String(text).replace(/\[([^\]|]*)\|([^\]]*)\]/g, (_, m, f) => (g === 'f' ? f : m));
export function sayText(k, { from = 'm', to = null } = {}) {
  const x = sayByKey(k); if (!x) return '';
  if (to && x.one) return fem(to.gender === 'f' && x.onef ? x.onef : x.one, to.gender).replace('{to}', to.name);
  return fem(x.t, from);
}

// ---------- رد سريع: 3 ردود تناسب آخر رسالة من صديق ('s:' = ملصق) ----------
const QUICK = {
  praise: ['thanks', 's:luna-kiss', 's:omar-heart'], congrats: ['thanks', 's:luna-joy', 'paid'], thanks: ['s:omar-heart', 's:lulu-love', 'praise'], miss: ['way', 's:bunduq-run', 's:teta-kiss'], luck: ['thanks', 's:teta-pray', 'luck'],
  turn: ['hard', 's:leo-strong', 's:luna-sleepy'], fill: ['turn', 's:lulu-cheer', 's:leo-strong'], win: ['praise', 's:lulu-cheer', 's:bunduq-toast'], hard: ['praise', 's:lulu-dare', 's:bunduq-shock'],
  here: ['way', 'cant', 's:bunduq-run'], way: ['here', 's:omar-welcome', 's:bunduq-top'], paid: ['thanks', 's:luna-joy', 's:bunduq-clap'], pay: ['paid', 's:omar-pay', 's:luna-please'], cant: ['miss', 's:luna-pout', 's:bunduq-top'],
  crave: ['here', 'crave', 's:luna-please'], coffee: ['way', 's:bunduq-toast', 'coffee'], haha: ['s:leo-laugh', 's:luna-laugh', 's:teta-laugh'], morning: ['morning', 's:bunduq-hello', 'coffee'], night: ['night', 's:luna-sleepy', 's:teta-kiss'],
};
const QUICK_ANY = { sticker: ['haha', 's:luna-laugh', 's:lulu-love'], joined: ['s:omar-welcome', 's:bunduq-hello', 'turn'], cupfull: ['congrats', 's:luna-joy', 's:bunduq-toast'], met: ['s:bunduq-toast', 'paid', 's:lulu-love'], duelend: ['praise', 's:leo-strong', 's:lulu-dare'], first: ['morning', 'crave', 's:bunduq-hello'] };
// x = آخر رسالة بالشلّة. الموعد والتحدي عدهم أزرارهم، فما يحتاجون رد سريع
export function quickReplies(x, { from = 'm' } = {}) {
  // بداية السوالف، أو خبر ما ينرد عليه (واحد طلع، تغير الاسم، أو أني اللي دخلت)
  if (!x || (x.kind === 'sys' && (x.mine || !QUICK_ANY[x.key]))) return QUICK_ANY.first.map((k) => quickOf(k, from, null));
  if (x.mine || x.kind === 'meet' || x.kind === 'duel') return [];
  const list = x.kind === 'say' ? QUICK[x.key] : QUICK_ANY[x.kind === 'sys' ? x.key : x.kind]; const to = x.kind === 'say' && x.from?.id ? x.from : null;
  return (list || QUICK_ANY.sticker).map((k) => quickOf(k, from, to));
}
function quickOf(k, from, to) {
  if (k.startsWith('s:')) return { sticker: k.slice(2), text: stickerByKey(k.slice(2))?.t || '' };
  const one = Boolean(to && sayByKey(k)?.one); return { say: k, to: one ? to.id : '', text: sayText(k, { from, to: one ? to : null }) };
}
// سطر واحد يلخص الرسالة (لكارت الصفحة الرئيسية والتنبيه)
export const shortText = (x) => (x.kind === 'say' ? x.text : x.kind === 'sticker' ? `ملصق «${stickerByKey(x.key)?.t || ''}»` : x.kind === 'meet' ? `نتلاقى بالمحل ${x.meet?.when || ''}؟` : x.kind === 'duel' ? `تحدي بـ${x.duel?.drinkName || 'مطبخ لولو'}` : x.kind === 'duelend' ? 'خلص التحدي' : '');

// ---------- الملصقات (ثلاثية الأبعاد) ----------
export const STICKERS = [
  { k: 'luna-laugh', t: 'هههههه' }, { k: 'luna-kiss', t: 'أحبكم' }, { k: 'luna-pout', t: 'زعلانة منكم' }, { k: 'luna-joy', t: 'يااااي!' }, { k: 'luna-sleepy', t: 'نعست' }, { k: 'luna-please', t: 'تكفون!' },
  { k: 'bunduq-top', t: 'تمام!' }, { k: 'bunduq-clap', t: 'عاشت الأيادي' }, { k: 'bunduq-toast', t: 'بصحتكم' }, { k: 'bunduq-run', t: 'جاييكم!' }, { k: 'bunduq-shock', t: 'لاااا!' }, { k: 'bunduq-hello', t: 'هلا والله' },
  { k: 'lulu-love', t: 'قلبي وياكم' }, { k: 'lulu-dare', t: 'أتحداكم' }, { k: 'lulu-cheer', t: 'يلااا!' }, { k: 'leo-top', t: 'فخم' }, { k: 'leo-laugh', t: 'متت ضحك' }, { k: 'leo-strong', t: 'قدها وقدود' },
  { k: 'omar-welcome', t: 'نورتوا' }, { k: 'omar-heart', t: 'على راسي' }, { k: 'omar-pay', t: 'الحساب عليّ' }, { k: 'teta-kiss', t: 'فدوة لكم' }, { k: 'teta-laugh', t: 'يا ويلي' }, { k: 'teta-pray', t: 'الله يوفقكم' },
];
export const stickerByKey = (k) => STICKERS.find((x) => x.k === k) || null;
export const stickerImg = (k) => `img/stickers/${k}.webp`;

// ---------- موعد بالمحل ----------
export const MEET_TIMES = [
  { k: 'now', t: 'هسه' }, { k: 'today5', t: 'اليوم الساعة 5' }, { k: 'today8', t: 'اليوم الساعة 8 بالليل' },
  { k: 'tom5', t: 'باچر الساعة 5' }, { k: 'tom8', t: 'باچر الساعة 8 بالليل' }, { k: 'fri', t: 'الجمعة الساعة 6' },
];
export const meetByKey = (k) => MEET_TIMES.find((x) => x.k === k) || null;

export const REPORT_REASONS = [{ k: 'name', t: 'اسم الشلّة مو لائق' }, { k: 'annoy', t: 'واحد من الشلّة يزعجني' }, { k: 'other', t: 'شي ثاني' }];

// اسم الشلّة: حروف وأرقام بس (بدون روابط ولا أرقام هواتف)
export function cleanShillaName(s) {
  const t = String(s ?? '').replace(/[^\p{L}\p{M}\p{N} &'’-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 24).trim();
  return [...t].length >= 2 && !/\d{5,}/.test(t) && /\p{L}/u.test(t) ? t : null;
}
export const cleanInvite = (s) => { const t = String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return t.length === 6 ? t : null; };
