// تذكير المحفظة (Google Wallet للأندرويد، و Apple Wallet للآيفون أول ما يتفعل): شوكت يطلع للزبون وشنو يگول. قواعد صافية بدون متصفح حتى تنفحص بالاختبارات.
import { stampsWord } from './program.js';

const DAY = 86400000;
// بعد كل «بعدين» ننتظر أكثر: يومين، 6 أيام، أسبوعين، شهر. ما نزعج الزبون
export const GAPS = [2, 6, 14, 30];

// mem: { n: كم مرة طلع، at: آخر مرة، visits: كم زيارة }. moment: ready كوب مجاني | stamp ختم جديد | open فتح التطبيق
export function nudgeDue(mem, moment, now = Date.now()) {
  const m = mem || {}; const n = m.n || 0;
  if (!n) return moment !== 'open' || (m.visits || 0) >= 2; // أول مرة: بلحظة حلوة، أو من ثاني زيارة
  if (n >= GAPS.length && moment === 'open') return false; // گال «بعدين» أربع مرات: بعد بس باللحظات الحلوة
  return now - (m.at || 0) >= GAPS[Math.min(n, GAPS.length) - 1] * DAY;
}

// النص حسب وين وصل الزبون، بصيغة الولد أو البنت. kind: google أندرويد | apple آيفون
export function nudgeCopy(card, moment = 'open', kind = 'google') {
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
    later: 'ذكّروني بعدين',
    consent: g(`ما ينضاف شي إلا بعد موافقتك بشاشة ${kind === 'apple' ? 'Apple' : 'Google'}`, `ما ينضاف شي إلا بعد موافقتچ بشاشة ${kind === 'apple' ? 'Apple' : 'Google'}`),
    strip: `${me} كارت ${g('بمحفظتك', 'بمحفظتچ')}`,
    stripSub: g('ضيفه مرة، ويتحدث وحده', 'ضيفيه مرة، ويتحدث وحده'),
  };
}
