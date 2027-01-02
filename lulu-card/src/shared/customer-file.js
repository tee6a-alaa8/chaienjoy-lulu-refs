// ملف الزبون بلوحة المالك: السجل، رسالة رابط الكارت، وقواعد التصحيح. نفس القواعد بالسيرفر والنسخة التجريبية.
import { firstName, stampsWord, pointsN, cupsWord, waLink, genderize } from './program.js';

export const POINTS_WHY = {
  welcome: 'هدية الانضمام', notify: 'تفعيل الإشعارات', location: 'تفعيل الموقع', wallet: 'الكارت بمحفظة الموبايل 💳', birthday: 'يوم الميلاد', streak: 'زيارات الأسبوع', quiet: 'زيارة بساعات الهدوء', review: 'تقييم Google',
  review_old: 'تقييم Google', review_void: 'سحب نقاط التقييم', story: 'ستوري انستا', play: 'مطبخ لولو', shilla_meet: 'لمّة الشلّة', shilla_cup: 'كوب الشلّة', league: 'جائزة دوري لولو', gift: 'هدية',
};
const BONUS_WHY = { gift: 'هدية', referral: 'دعا صديق', points: 'تعبّت النقاط', rankup: 'ترقية الرتبة', monthly: 'هدية أول الشهر', champion: 'بطل مطبخ لولو', start: 'ختم البداية', draw: 'فاز بالسحب', owner: 'هدية المالك', birthday: 'هدية الميلاد' };
const MESSAGE_KIND = {
  stamp: 'خبر الختم', reward: 'الكوب المجاني جاهز', rankup: 'رتبة جديدة', points: 'خبر النقاط', gift: 'هدية', referral: 'دعوة صديق', redeem: 'بالعافية', welcome: 'الترحيب', birthday: 'تهنئة الميلاد', winback: '«اشتقنالك»',
  nudge: '«قرّبت»', wake: '«صحّي كارتك»', wallet: 'تذكير المحفظة', pride: '«فخورين بيك»', gift_lastday: 'آخر يوم للهدية', monthly: 'هدية أول الشهر', champion: 'بطل المطبخ', broadcast: 'عرض للكل', direct: 'رسالة خاصة', friday: 'تهنئة الجمعة', ramadan: 'رمضان', occasion: 'تهنئة مناسبة', exam: 'دعاء الامتحانات', shilla: 'الشلّة', league: 'دوري لولو', start: 'ختم البداية', feedback: 'رد على رسالته', name: 'الاسم', fix: 'تصحيح', update: 'خبر التحديث الجديد',
};
// كل سطر بالسجل: أيقونة، شنو صار، ومنو سوّاه. الأحدث أول
export function historyRows(events = [], messages = [], card = {}, limit = 60) {
  // الرسائل الجماعية محفوظة كقالب: نعرضها مثل ما وصلت لهذا الزبون
  const clean = (t) => genderize(String(t), card.gender || 'm').replaceAll('{name}', firstName(card.name) || '').replace(/\{\w+\}/g, '…').replace(/\s+/g, ' ').trim();
  const by = (e) => e.staff_name || ({ owner: 'المالك', cashier: 'الكاشير' }[e.staff] || '');
  const row = (e) => {
    const n = Math.abs(Number(e.amount) || 1);
    switch (e.type) {
      case 'join': return ['🎉', 'سجّل بالكارت'];
      case 'stamp': return ['☕', stampsWord(n)];
      case 'bonus': return ['🎁', `${/^(rankup|monthly|champion|owner|draw)$/.test(e.staff) ? 'كوب هدية' : `${stampsWord(n)} هدية`}${BONUS_WHY[e.staff] ? `: ${BONUS_WHY[e.staff]}` : ''}`];
      case 'reward': return ['🏆', `كمّل الكارت: ${cupsWord(n)} مجاني`.replace('أكواب مجاني', 'أكواب مجانية')];
      case 'prize': return ['🏅', 'استلم جائزته ويا شراء'];
      case 'redeem': return ['🥤', 'استلم كوبه المجاني'];
      case 'points': return [e.amount < 0 ? '➖' : '⭐', `${e.amount < 0 ? 'انسحبت' : 'انضافت'} ${pointsN(n)}: ${POINTS_WHY[e.staff] || e.staff || 'هدية'}`];
      case 'rankup': return ['👑', 'ارتفعت رتبته'];
      case 'gift_expired': return ['⌛', 'انتهى وقت كوب هدية'];
      case 'bday_gift': return ['🎂', 'وصلته هدية الميلاد'];
      case 'bday_used': return ['🎂', 'استلم هدية الميلاد'];
      case 'staff_cup': return ['🧑‍🍳', 'كوب موظف'];
      case 'name': return ['✏️', 'تعدّل الاسم'];
      case 'fix_stamp': return ['🛠️', `تصحيح: انسحب ${stampsWord(n)}`];
      case 'fix_points': return ['🛠️', `تصحيح: انسحبت ${pointsN(n)}`];
      case 'fix_cup': return ['🛠️', `تصحيح: انسحب ${cupsWord(n)} مجاني`];
      default: return null;
    }
  };
  const a = events.map((e) => { const r = row(e); return r && { at: e.at, icon: r[0], text: r[1], by: by(e), orderNo: e.order_no || null, note: e.note || null, kind: 'event' }; });
  const b = messages.map((m) => ({ at: m.at, icon: '🔔', text: MESSAGE_KIND[m.kind] || 'رسالة', by: '', orderNo: null, note: m.body && m.body !== m.kind ? clean(m.body).slice(0, 180) : null, kind: 'message' }));
  return [...a, ...b].filter(Boolean).sort((x, y) => (y.at > x.at ? 1 : y.at < x.at ? -1 : 0)).slice(0, limit);
}

// رسالة الواتساب للي ضيّع رابط كارته أو بدّل موبايله
export function linkMessage(card, url) {
  const f = card.gender === 'f'; const n = firstName(card.name);
  return `هلا${n ? ` ${n}` : ''} 💛 هذا رابط ${f ? 'كارتچ' : 'كارتك'} من CHA i ENJOY، وبيه كل ${f ? 'أختامچ ونقاطچ' : 'أختامك ونقاطك'}:\n${url}\n${f ? 'افتحيه واضغطي' : 'افتحه واضغط'} «أضف للشاشة الرئيسية» حتى ما يضيع مرة ثانية 🏮`;
}
export const linkWhatsApp = (card, url) => (card.phone ? waLink(card.phone, linkMessage(card, url)) : null);

// تصحيح غلط: شنو نسحب، وكم أكثر شي نكدر نسحب
export const FIX = { stamps: { col: 'stamps', event: 'fix_stamp', word: stampsWord }, points: { col: 'points', event: 'fix_points', word: pointsN }, cup: { col: 'rewards', event: 'fix_cup', word: (n) => (n === 1 ? 'كوب مجاني' : n === 2 ? 'كوبين مجانيين' : `${n} أكواب مجانية`) } };
export function checkFix(card, { what, count, why } = {}) {
  const k = FIX[what]; if (!k) return { error: 'اختاروا شنو تصححون: أختام، نقاط، أو كوب مجاني' };
  const n = Math.trunc(Number(count)); const max = Number(card[k.col]) || 0;
  if (!(n >= 1)) return { error: 'اكتبوا العدد (1 أو أكثر)' };
  if (n > max) return { error: max ? `أكثر شي تكدرون تسحبونه هسه: ${k.word(max)}` : 'ماكو شي ينسحب من هذا الكارت' };
  const reason = String(why || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  if (reason.length < 3) return { error: 'اكتبوا السبب، حتى يبقى بالسجل' };
  return { n, why: reason, k };
}
export function fixNotice(card, { k, n, why }) {
  const f = card.gender === 'f'; const she = k.col !== 'points';
  return `${firstName(card.name) || (f ? 'صديقتنا' : 'صديقنا')}، صحّحنا ${f ? 'كارتچ' : 'كارتك'}: ${she ? 'انسحب' : 'انسحبت'} ${k.word(n)}. السبب: ${why}. إذا ${f ? 'عندچ سؤال دزيلنا' : 'عندك سؤال دزلنا'} رسالة 💛`;
}
export const PAUSED_CASHIER = 'هذا الكارت موقوف مؤقتاً من المالك. ما ينضاف عليه ولا ينصرف منه شي، وخلّوا الزبون يتواصل ويا المالك.';
