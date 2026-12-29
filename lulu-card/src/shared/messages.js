// رسائل كارت الوفاء: شنو ينكتب بكل إشعار (ختم، كوب، ترقية، تذكير، ميلاد). نفسها بالسيرفر والنسخة التجريبية.
// الجمل بملف lines.js. هذا الملف للسيرفر والتجربة ولوحة المالك، وصفحة الزبون ما تحمّله حتى تبقى خفيفة.
import * as T from './lines.js';
import { firstName, renderText, stampsWord, dayLabel, phraseList, birthdayGiftLine } from './program.js';

export {
  BIRTHDAY_TEXTS_M, BIRTHDAY_TEXTS_F, WINBACK_TEXTS_M, WINBACK_TEXTS_F, NUDGE_TEXTS_M, NUDGE_TEXTS_F, NEARBY_M, NEARBY_F, turnPhrase,
} from './lines.js';

// turn: كم مرة زارنا (كل زيارة جملة جديدة)، id: الزبون (كل واحد يبدي من مكان)
export function stampMessage({ name, gender, left, reward, earned, rankUp, rankGift, giftUntil, id = '', turn = 0 }) {
  const f = gender === 'f';
  const who = firstName(name);
  const line = (m, w, salt = '') => T.turnPhrase(f ? w : m, id, turn, salt);
  if (rankUp) {
    const perk = rankUp.perks?.[0];
    return `🎊 مبروك${who ? ` يا ${who}` : ''}! ${f ? 'صرتي' : 'صرت'} ${rankUp.emoji} ${rankUp.name} ${rankUp.zh}${rankGift ? `، وعائلة لولو ${f ? 'حطتلچ' : 'حطتلك'} كوب هدية${giftUntil ? ` (صالح لحد ${dayLabel(giftUntil)})` : ''}` : ''}${perk ? `. ${f ? 'تنفتحلچ' : 'تنفتحلك'}: ${perk}` : ''}. ${line(T.RANK_CHEER_M, T.RANK_CHEER_F)}`;
  }
  const say = (t) => renderText(who ? t : t.replace(/ يا \{name\}/g, ''), { name, gender, reward, left: stampsWord(left) });
  if (earned) return say(line(T.EARNED_M, T.EARNED_F));
  const open = line(T.STAMP_OPEN_M, T.STAMP_OPEN_F, 'o');
  if (left === 1) return say(`${open} ${line(T.STAMP_ONE_M, T.STAMP_ONE_F)}`);
  if (left === 2) return say(`${open} ${line(T.STAMP_TWO_M, T.STAMP_TWO_F)}`);
  // باقي الأختام: افتتاحية + كلمة حلوة + كم باقي. كل وحدة تدور لحالها، فما تتكرر نفس الرسالة
  return say(`${open} ${line(T.STAMP_PRAISE_M, T.STAMP_PRAISE_F)} ${line(T.STAMP_TAIL_M, T.STAMP_TAIL_F, 't')}`);
}

// nth: كم رسالة من هذا النوع وصلته قبل. كل مرة الجملة اللي بعدها، فما تتكرر عليه قبل ما تخلص القائمة
export const winbackPhrase = (s, card, nth = 0) => T.turnPhrase(phraseList(s, 'winback_texts', card.gender, T.WINBACK_TEXTS_M, T.WINBACK_TEXTS_F), card.id || card.code, nth);
export const nudgePhrase = (s, card, nth = 0) => T.turnPhrase(phraseList(s, 'nudge_texts', card.gender, T.NUDGE_TEXTS_M, T.NUDGE_TEXTS_F), card.id || card.code, nth);
// بالعافية بعد الكوب المجاني، وخبر الصديق اللي جاي بدعوته
export const redeemLine = (card, nth = 0) => T.turnPhrase(card.gender === 'f' ? T.REDEEM_F : T.REDEEM_M, card.id || card.code, nth);
export const referralLine = (card, nth = 0) => T.turnPhrase(card.gender === 'f' ? T.REFERRAL_F : T.REFERRAL_M, card.id || card.code, nth);
export const lastDayLine = (card, nth = 0) => T.turnPhrase(card.gender === 'f' ? T.LASTDAY_F : T.LASTDAY_M, card.id || card.code, nth);

// جملة التهنئة لهذا الزبون هالسنة (كل زبون جملة، وكل سنة الجملة اللي بعدها)
export function birthdayPhrase(s, card, year) {
  return T.turnPhrase(phraseList(s, 'birthday_texts', card.gender, T.BIRTHDAY_TEXTS_M, T.BIRTHDAY_TEXTS_F), card.id || card.code || '', year);
}
export function birthdayMessage(s, card, { year, until }) {
  return `${birthdayPhrase(s, card, year)} ${birthdayGiftLine(s, until)}`.trim();
}
