// شكل الإشعار: عنوان لطيف حسب الموضوع، ومنو من عائلة لولو يوصّله، وزر.
// نفس الشخصية اللي بصورة الإشعار هي اللي تستقبل الزبون متحركة لما يضغط عليه (public/js/hello.js).
// t العنوان: [ولد، بنت]. ما يعيد كلام الرسالة حتى ما تطلع الجملة مرتين. who: الشخصيات اللي تناسب الموضوع، وتتبدل كل مرة.
const ALL = ['lulu', 'omar', 'noor', 'zain', 'bao', 'leo', 'mimi', 'lin'];
const LOOK = {
  friday: { t: ['من القلب إلك 🤍', 'من القلب إلچ 🤍'], who: ['teta', 'jiddo', 'mom', 'omar'] },
  ramadan: { t: ['عائلة لولو وياك برمضان 🌙', 'عائلة لولو وياچ برمضان 🌙'], who: ['jiddo', 'teta', 'mom', 'omar'] },
  occasion: { t: ['من عائلة CHA i ENJOY إلك 💛', 'من عائلة CHA i ENJOY إلچ 💛'], who: ['lulu', 'omar', 'mom', 'leo'] },
  exam: { t: ['قلوبنا وياك 📚', 'قلوبنا وياچ 📚'], who: ['noor', 'zain', 'lin'] },
  birthday: { t: ['اليوم يومك 🎂', 'اليوم يومچ 🎂'], who: ['mimi', 'lulu', 'bao'], a: ['شوف هديتك', 'شوفي هديتچ'] },
  pride: { t: ['كلمة حلوة إلك 💛', 'كلمة حلوة إلچ 💛'], who: ['omar', 'mom', 'teta'] },
  winback: { t: ['مكانك محفوظ يمنا ☕', 'مكانچ محفوظ يمنا ☕'], who: ['lulu', 'luna', 'leo', 'bunduq'] },
  nudge: { t: ['كوبك المجاني قريب 🎯', 'كوبچ المجاني قريب 🎯'], who: ['bao', 'leo', 'zain'] },
  gift_lastday: { t: ['هديتك تنتظرك ⏳', 'هديتچ تنتظرچ ⏳'], who: ['mimi', 'bao'], a: ['شوف هديتك', 'شوفي هديتچ'] },
  monthly: { t: ['هدية الشهر وصلت 👑', 'هدية الشهر وصلت 👑'], who: ['omar', 'bao'] },
  gift: { t: ['وصلتك هدية 🎁', 'وصلتچ هدية 🎁'], who: ['mimi', 'lulu', 'bao'] },
  reward: { t: ['مبروك، كوبك علينا 🎉', 'مبروك، كوبچ علينا 🎉'], who: ['bao', 'mimi', 'lulu'] },
  rankup: { t: ['ارتفعت رتبتك 👑', 'ارتفعت رتبتچ 👑'], who: ['omar', 'lulu'] },
  stamp: { t: ['ختم جديد إلك ☕', 'ختم جديد إلچ ☕'], who: ['lulu', 'leo', 'bao'] },
  points: { t: ['نقاط جديدة إلك ⭐', 'نقاط جديدة إلچ ⭐'], who: ['leo', 'lulu', 'zain'] },
  broadcast: { t: ['من عائلة CHA i ENJOY 🏮', 'من عائلة CHA i ENJOY 🏮'], who: ALL },
  direct: { t: ['رسالة خاصة إلك 💌', 'رسالة خاصة إلچ 💌'], who: ['omar'] },
  wake: { t: ['كارتك نايم 😴', 'كارتچ نايم 😴'], who: ['luna', 'bunduq'], a: ['صحّي كارتك', 'صحّي كارتچ'] },
  wallet: { t: ['كارتك بجيبك دايماً 💳', 'كارتچ بجيبچ دايماً 💳'], who: ['zain', 'noor'], a: ['ضيفه للمحفظة', 'ضيفيه للمحفظة'] },
  champion: { t: ['بطل مطبخ لولو 🏆', 'بطلة مطبخ لولو 🏆'], who: ['bao', 'mimi'] },
  league: { t: ['دوري لولو 🏅', 'دوري لولو 🏅'], who: ['leo', 'lulu', 'zain'] },
  shilla: { t: ['من شلّتك 💛', 'من شلّتچ 💛'] },
  setup: { who: ['omar'] },
  update: { t: ['وصل الجديد بكارتك ✨', 'وصل الجديد بكارتچ ✨'], who: ['omar'], a: ['شوف الجديد', 'شوفي الجديد'] },
};
export const HOSTS = ['lulu', 'leo', 'lin', 'mom', 'omar', 'dad', 'zain', 'noor', 'teta', 'jiddo', 'bao', 'mimi', 'luna', 'bunduq'];
// منو يوصّل هالرسالة؟ يتبدل ويا كل يوم ويختلف من زبون لزبون، بس ثابت بنفس الرسالة
export function hostFor(kind, seed = 0, now = Date.now()) {
  const who = LOOK[kind]?.who; if (!who) return null;
  const s = [...String(seed)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7); return who[(s + Math.floor((now + 10800000) / 86400000)) % who.length];
}
// كل شخصية إلها 5 لقطات تلويح، والأولى هي الأحلى. sw.js يبدّل بينها حتى تتحرك بالأندرويد
export const pushPic = (host, n = 1) => `/img/push/${host}-${n}.webp`;
export const pushIcon = (host, n = 1) => `/img/push/${host}-i${n}.webp`;
// العنوان والصورة والزر. الختم والنقاط: أيقونة الشخصية بس بدون صورة كبيرة (توصل هواي وما نريدها تاخذ الشاشة)
const SMALL = ['stamp', 'points', 'league'];
export function dressPush(kind, card, title) {
  const f = card.gender === 'f' ? 1 : 0; const x = LOOK[kind] || {}; const host = hostFor(kind, card.id || card.code);
  return {
    ...(title || x.t ? { title: title || x.t[f] } : {}),
    ...(host ? { host, icon: pushIcon(host), ...(SMALL.includes(kind) ? {} : { image: pushPic(host) }), action: (x.a || ['افتح كارتي', 'افتحي كارتي'])[f] } : {}),
  };
}
// الزر اللي جوّه التطبيق (نفس زر الإشعار)، و«تيتا تسلّم عليك»
// رسالة سلام ودعاء (مو عرض): الزر «تسلمون»، والشخصية ترد بحركة
export const helloThanks = (kind) => ['friday', 'ramadan', 'occasion', 'exam', 'pride'].includes(kind);
export const helloAction = (kind, gender) => LOOK[kind]?.a?.[gender === 'f' ? 1 : 0] || null;
