// تذكير المحفظة (Google Wallet للأندرويد، و Apple Wallet للآيفون أول ما يتفعل): شوكت يطلع للزبون وشنو يگول. قواعد صافية بدون متصفح حتى تنفحص بالاختبارات.
import { stampsWord, pointsN } from './program.js';

const DAY = 86400000;
// بعد كل «بعدين» ننتظر أكثر: يومين، 6 أيام، أسبوعين، وبعدها مرة بالشهر. نبقى نذكّر بس ما نزعج
export const GAPS = [2, 6, 14, 30];

// mem: { n: كم مرة طلع، at: آخر مرة، visits: كم زيارة }. moment: ready كوب مجاني | stamp ختم جديد | open فتح التطبيق
export function nudgeDue(mem, moment, now = Date.now()) {
  const m = mem || {}; const n = m.n || 0;
  if (!n) return moment !== 'open' || (m.visits || 0) >= 2; // أول مرة: بلحظة حلوة، أو من ثاني زيارة
  return now - (m.at || 0) >= GAPS[Math.min(n, GAPS.length) - 1] * DAY;
}

// النص حسب وين وصل الزبون، بصيغة الولد أو البنت. kind: google أندرويد | apple آيفون
export function nudgeCopy(card, moment = 'open', kind = 'google') {
  const gift = walletGift(card);
  const f = card.gender === 'f'; const g = (a, b) => (f ? b : a);
  const left = Math.max(1, (card.perReward || 10) - (card.stamps || 0));
  const me = ['photo', 'styled'].includes(card.avatar?.kind) ? g('صورتك', 'صورتچ') : g('شخصيتك', 'شخصيتچ'); // حسب شنو مختار على كارته
  const title = card.rewards > 0 ? g('كوبك المجاني جاهز، خلّيه بجيبك', 'كوبچ المجاني جاهز، خلّيه بجيبچ')
    : moment === 'stamp' ? g('ختمك وصل! خلّي كارتك بجيبك', 'ختمچ وصل! خلّي كارتچ بجيبچ')
      : card.stamps > 0 && left <= 3 ? `باقي ${stampsWord(left)} بس على المجاني!` : `${me} صارت كارت ${g('بمحفظتك', 'بمحفظتچ')}`;
  return {
    title,
    sub: `كارت ${g('إلك وحدك', 'إلچ وحدچ')}: ${me} ${g('واسمك ورتبتك، بمحفظة موبايلك', 'واسمچ ورتبتچ، بمحفظة موبايلچ')} ومجاناً`,
    why: [
      ['bolt', g('كودك حاضر', 'كودچ حاضر'), g('ورّيه للكاشير بثانية، بدون ما تدوّر الرابط', 'ورّيه للكاشير بثانية، بدون ما تدوّرين الرابط')],
      ['cup', g('يكبر وياك', 'يكبر وياچ'), 'كل ختم ورتبة جديدة تطلع عليه وحدها'],
      ['pin', g('يذكّرك يم المحل', 'يذكّرچ يم المحل'), g('حتى ما يفوتك ختمك', 'حتى ما يفوتچ ختمچ')],
    ],
    gift, prize: gift ? g(`وأول ما ينضاف، توصلك ${pointsN(gift)} هدية`, `وأول ما ينضاف، توصلچ ${pointsN(gift)} هدية`) : '',
    later: 'ذكّروني بعدين',
    consent: g(`ما ينضاف شي إلا بعد موافقتك بشاشة ${kind === 'apple' ? 'Apple' : 'Google'}`, `ما ينضاف شي إلا بعد موافقتچ بشاشة ${kind === 'apple' ? 'Apple' : 'Google'}`),
    strip: `${me} كارت ${g('بمحفظتك', 'بمحفظتچ')}`,
    stripSub: gift ? g(`ضيفه مرة، وخذ ${pointsN(gift)} هدية`, `ضيفيه مرة، وخذي ${pointsN(gift)} هدية`) : g('ضيفه مرة، ويتحدث وحده', 'ضيفيه مرة، ويتحدث وحده'),
  };
}
// كم نقطة ياخذ أول ما ينضاف الكارت للمحفظة (صفر إذا أخذها من قبل، أو صاحب المحل طفاها)
export function walletGift(card) { const w = card.points?.ways?.find((x) => x.key === 'wallet'); return w && !w.done ? w.value : 0; }

// ---------- إشعار التذكير (أندرويد، واللي كارته بعده مو بالمحفظة) ----------
// أول مرة بعد 3 أيام من التسجيل، بعدها أسبوعين، وبعدها مرة بالشهر. وباليوم الواحد عدد محدود حتى ما يوصل للكل سوية
export const PUSH_GAPS = [3, 14, 30];
export const PUSH_PER_DAY = 40;
export function walletPushDue(card, now = Date.now()) {
  const n = Number(card.wallet_n) || 0; const last = Date.parse(n ? card.wallet_at : card.created_at);
  return now - last >= PUSH_GAPS[Math.min(n, PUSH_GAPS.length - 1)] * DAY;
}
// {gift} «15 نقطة». كل جملة: [ولد، بنت]. إذا صاحب المحل طفى النقاط، التذكير ينطفي وياها
const PUSH = [
  ['{name}، خلّي كارتك بمحفظة Google وياك وين ما تروح 💛 ضغطة وحدة، وتوصلك {gift} هدية', '{name}، خلّي كارتچ بمحفظة Google وياچ وين ما تروحين 💛 ضغطة وحدة، وتوصلچ {gift} هدية'],
  ['الكاشير يشوف كودك بثانية يا {name} ⚡ ضيف كارتك لمحفظة Google، وخذ {gift} هدية', 'الكاشير يشوف كودچ بثانية يا {name} ⚡ ضيفي كارتچ لمحفظة Google، وخذي {gift} هدية'],
  ['{name}، شخصيتك تحب تسكن بمحفظتك 😄 ضيف كارتك لـ Google، و{gift} هدية علينا', '{name}، شخصيتچ تحب تسكن بمحفظتچ 😄 ضيفي كارتچ لـ Google، و{gift} هدية علينا'],
  ['كل ختم جديد يطلع بمحفظتك وحده يا {name} ☕ ضيف الكارت هسة، وتوصلك {gift} هدية', 'كل ختم جديد يطلع بمحفظتچ وحده يا {name} ☕ ضيفي الكارت هسة، وتوصلچ {gift} هدية'],
];
export const walletPush = (card, n = 0, gift = 15) => PUSH[n % PUSH.length][card.gender === 'f' ? 1 : 0].replace('{gift}', pointsN(gift));
