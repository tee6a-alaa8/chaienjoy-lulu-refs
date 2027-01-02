// «شنو الجديد»: يطلع للزبون بانر بكارته، ومرة وحدة لكل إصدار يوصله إشعار حتى يفوت يشوف الجديد.
// لما ننزّل تحديث: نغيّر هذا الملف (الإصدار والنقاط)، وبعد النشر السيرفر يرسل الإشعار لكل الزبائن لوحده.
import { getDb, getSettings, setSetting } from './db.js';
import { broadcast } from './loyalty.js';

export const WHATS_NEW = Object.freeze({
  version: '2.6.0',
  since: '2027-01-02T16:50:00+03:00', // الكارت الأقدم من هذا الوقت صاحبه يعرف الشكل القديم، فيطلعله الاحتفال
  title: 'دوري لولو 🏅',
  items: [
    '🏅 دوري لولو: كل أسبوع مجموعة صغيرة تتنافس، من السبت للجمعة',
    '⭐ كل زيارة وكل كوب وكل جولة بمطبخ لولو تصير نجوم',
    '🎁 الفايزين يربحون كل سبت إضافة مجانية أو نقاط، ويا مشروبهم الجاي',
    '✨ شخصيتكم صارت تتحرك مثل الأفلام: تلوّحلكم وتحچي وياكم وتفرح لكم',
    '🔔 الإشعار صار يوصلكم ويا واحد من عائلة لولو، ويسلّم عليكم أول ما تفتحون الكارت',
    '📈 أول المجموعة يصعدون للدوري الأعلى: برونزي، فضي، ذهبي. وزبون الشهر ياخذ كوب مجاني',
    '🧋 بطل المطبخ صار أعدل: أحسن 4 أيام بس تنحسب',
    '📲 اللي يحفظ كارته بمحفظة Google توصله نقاط هدية',
    '🙈 تكدرون تخفون اسمكم أو تختارون لقب، وتطفون إشعارات الدوري',
  ],
  push: '🏅 يا {name}، انفتح دوري لولو! كل كوب وكل جولة نجوم، والفايزين يربحون كل سبت. [شوف مجموعتك|شوفي مجموعتچ] ومنو الأول 👀',
});

// وقت الإشعار (بتوقيت بغداد): النسخة تنزل بهدوء، والإشعار ينتظر وقت الكشف. فاضي = مباشرة بعد النشر
export const ANNOUNCE_AT = '2027-01-02T17:00:00+03:00';

// بعد النشر: مرة وحدة لكل إصدار. أول تشغيل بقاعدة فاضية ما يرسل شي. وإذا فيها زبائن ولا مسجل إصدار سابق، يرسل (هذا اللي يصير أول مرة بعد النسخة 1.4)
export async function announceRelease({ now = Date.now(), at = ANNOUNCE_AT } = {}) {
  const s = getSettings();
  if (s.announce_version === WHATS_NEW.version) return { sent: false, reason: 'same' };
  // أول تشغيل بقاعدة فاضية: ما نزعج أحد. وإذا فيها زبائن (أول نشر بعد ما استلموا النسخة القديمة): نعلمهم
  const first = !s.announce_version && !getDb().prepare('SELECT 1 FROM cards LIMIT 1').get();
  const wait = first || !at ? 0 : Date.parse(at) - now;
  if (wait > 0) return { sent: false, reason: 'waiting', wait }; // ما ينحفظ شي، فإذا السيرفر عاد التشغيل يبقى ينتظر
  setSetting('announce_version', WHATS_NEW.version);
  if (first || s.announce_updates === false) return { sent: false, reason: first ? 'first-run' : 'off' };
  const r = await broadcast(WHATS_NEW.push, 'all', 'update', { whatsapp: false });
  return { sent: true, ...r };
}
