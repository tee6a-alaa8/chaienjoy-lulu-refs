// «شنو الجديد»: يطلع للزبون بانر بكارته، ومرة وحدة لكل إصدار يوصله إشعار حتى يفوت يشوف الجديد.
// لما ننزّل تحديث: نغيّر هذا الملف (الإصدار والنقاط)، وبعد النشر السيرفر يرسل الإشعار لكل الزبائن لوحده.
import { getDb, getSettings, setSetting } from './db.js';
import { broadcast } from './loyalty.js';

export const WHATS_NEW = Object.freeze({
  version: '1.5.0',
  title: 'كارت الوفاء صار أحلى ✨',
  items: [
    '🎄 أجواء الكريسمس وعائلة لولو يستقبلونك بدخولية جديدة كل مرة',
    '🪪 كارت الأختام ثلاثي الأبعاد: حرّكه بإصبعك',
    '💬 شخصيتك تحچي وياك وتشجعك تكمّل أختامك',
    '📸 ضيف حساب الانستا (اختياري): ستوري حلو يذكرنا = +5 نقاط',
    '⭐ رأيك يهمنا: قيّم وقول شنو تريدنا نضيف',
  ],
  push: '✨ {name}، نزل تحديث جديد لكارت الوفاء: أجواء الكريسمس، كارت أختام ثلاثي الأبعاد، وشخصية تحچي وياك 🎄 افتح كارتك وشوف الجديد!',
});

// بعد النشر: مرة وحدة لكل إصدار. أول تشغيل بقاعدة فاضية ما يرسل شي. وإذا فيها زبائن ولا مسجل إصدار سابق، يرسل (هذا اللي يصير أول مرة بعد النسخة 1.4)
export async function announceRelease() {
  const s = getSettings();
  if (s.announce_version === WHATS_NEW.version) return { sent: false, reason: 'same' };
  // أول تشغيل بقاعدة فاضية: ما نزعج أحد. وإذا فيها زبائن (أول نشر بعد ما استلموا النسخة القديمة): نعلمهم
  const first = !s.announce_version && !getDb().prepare('SELECT 1 FROM cards LIMIT 1').get();
  setSetting('announce_version', WHATS_NEW.version);
  if (first || s.announce_updates === false) return { sent: false, reason: first ? 'first-run' : 'off' };
  const r = await broadcast(WHATS_NEW.push, 'all', 'update', { whatsapp: false });
  return { sent: true, ...r };
}
