// «شنو الجديد»: يطلع للزبون بانر بكارته، ومرة وحدة لكل إصدار يوصله إشعار حتى يفوت يشوف الجديد.
// لما ننزّل تحديث: نغيّر هذا الملف (الإصدار والنقاط)، وبعد النشر السيرفر يرسل الإشعار لكل الزبائن لوحده.
import { getSettings, setSetting } from './db.js';
import { broadcast } from './loyalty.js';

export const WHATS_NEW = Object.freeze({
  version: '1.5.0',
  title: 'كارت الوفاء صار أحلى ✨',
  items: [
    '🎄 أجواء الكريسمس وعائلة لولو يستقبلونك بدخولية جديدة كل مرة',
    '🪪 كارت الأختام ثلاثي الأبعاد: حرّكه بإصبعك',
    '💬 شخصيتك تحچي وياك وتشجعك تكمّل أختامك',
    '📸 ضيف حساب الانستا (اختياري) واربح نقاط ستوري',
    '⭐ رأيك يهمنا: قيّم وقول شنو تريدنا نضيف',
  ],
  push: '✨ {name}، نزل تحديث جديد لكارت الوفاء: أجواء الكريسمس، كارت أختام ثلاثي الأبعاد، وشخصية تحچي وياك 🎄 افتح كارتك وشوف الجديد!',
});

// بعد النشر: مرة وحدة لكل إصدار. أول تشغيل (ماكو إصدار سابق) ما يرسل شي حتى ما نزعج أحد
export async function announceRelease() {
  const s = getSettings();
  if (s.announce_version === WHATS_NEW.version) return { sent: false, reason: 'same' };
  const first = !s.announce_version;
  setSetting('announce_version', WHATS_NEW.version);
  if (first || s.announce_updates === false) return { sent: false, reason: first ? 'first-run' : 'off' };
  const r = await broadcast(WHATS_NEW.push, 'all', 'update', { whatsapp: false });
  return { sent: true, ...r };
}
