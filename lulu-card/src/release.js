// «شنو الجديد»: يطلع للزبون بانر بكارته، ومرة وحدة لكل إصدار يوصله إشعار حتى يفوت يشوف الجديد.
// لما ننزّل تحديث: نغيّر هذا الملف (الإصدار والنقاط)، وبعد النشر السيرفر يرسل الإشعار لكل الزبائن لوحده.
import { getDb, getSettings, setSetting } from './db.js';
import { broadcast } from './loyalty.js';

export const WHATS_NEW = Object.freeze({
  version: '2.2.0',
  since: '2026-12-25T18:00:00+03:00', // الكارت الأقدم من هذا الوقت صاحبه يعرف الشكل القديم، فيطلعله الاحتفال
  title: 'مطبخ لولو وشلّة لولو 🧋',
  items: [
    '🧋 مطبخ لولو: 40 مشروب من المنيو، اهرسوا ورجّوا وصبّوا بإيدكم، وبكل جولة تحدي وميدالية',
    '🏠 واجهة جديدة أسهل: كل شي بمكانه، و«شنو أشرب اليوم؟» يختارلكم حسب المزاج',
    '👯 شلّة لولو: كروب إلكم ولأصدقائكم، تنعمل بخطوتين، وتسولفون وتتحدون بعض',
    '🏆 بطل واحد كل أسبوع، وجائزته كوب مجاني',
    '🐱 لونا وبندق صاروا حقيقيين: يلعبون بالكرة، يرگصون، ويضحكون من تلمسوهم. جربوا «وين لونا؟»',
    '💃 الشخصية تتحرك وتحچي، وكل واحد من العائلة صار إله صوته وكلامه',
    '🌙 تهنئة ودعاء جديد كل جمعة وبالمناسبات، وتنطفي من «حسابي» بأي وقت',
  ],
  push: '🎉 يا {name}، اليوم نحتفل! انفتح مطبخ لولو: [حضّر|حضّري] مشروب[ك|چ] بيد[ك|چ]، [والعب|والعبي] ويا شلّت[ك|چ]، وبطل الأسبوع ياخذ كوب مجاني 🧋',
});

// وقت الإشعار (بتوقيت بغداد): النسخة تنزل بهدوء، والإشعار ينتظر وقت الكشف. فاضي = مباشرة بعد النشر
export const ANNOUNCE_AT = '2026-12-25T20:30:00+03:00';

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
