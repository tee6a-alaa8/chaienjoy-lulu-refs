// «شنو الجديد»: يطلع للزبون بانر بكارته، ومرة وحدة لكل إصدار يوصله إشعار حتى يفوت يشوف الجديد.
// لما ننزّل تحديث: نغيّر هذا الملف (الإصدار والنقاط)، وبعد النشر السيرفر يرسل الإشعار لكل الزبائن لوحده.
import { getDb, getSettings, setSetting } from './db.js';
import { broadcast } from './loyalty.js';

export const WHATS_NEW = Object.freeze({
  version: '1.6.0',
  title: 'انفتح مطبخ لولو 🧋',
  items: [
    '🧋 مطبخ لولو: 26 مشروب من المنيو، والجولة 30 ثانية، وكل نجمة بيها نقاط',
    '🏆 بطل واحد كل أسبوع، وجائزته كوب مجاني',
    '💃 الشخصية صارت تتحرك وتحچي، وملابسها وألوانها على ذوقك',
    '🐱 لونا وبندق: بزونة وقندس يستقبلونك كل يوم',
    '👑 عمر، صاحب المحل، صار وية العائلة ويرحب بيك بنفسه',
  ],
  push: '🧋 {name}، انفتح مطبخ لولو! [حضّر|حضّري] مشروبك بـ 30 ثانية [واربح|واربحي] نقاط، وبطل الأسبوع ياخذ كوب مجاني 🏆',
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
