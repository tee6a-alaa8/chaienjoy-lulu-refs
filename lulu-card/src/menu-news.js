// إشعار «المنيو تحدّث»: ينرسل لأصحاب كارت الوفاء مرة وحدة لكل مفتاح (key)، بوقته المحدد، ويفتح المنيو نفسه مو الكارت.
// لتحديث جديد: نغيّر المفتاح والوقت والنص وننشر. بعد وقت until ما ينرسل نهائياً، حتى ما يوصل إشعار بنص الليل.
import { getDb, getSettings, setSetting } from './db.js';
import { broadcast } from './loyalty.js';

export const MENU_NEWS = Object.freeze({
  key: 'menu-2.10',
  at: '2026-12-28T20:30:00+03:00',
  until: '2026-12-28T22:30:00+03:00',
  title: 'منيو CHA i ENJOY تحدّث 🔥',
  body: 'هلا {name}! تحديث رهيب انضاف على المنيو 😍 قسم الأبطال للبروتين، أكواب تلفّوها بإيدكم، ومكوناتها تطلع قدّامكم. شوفوه واكتبولنا آراءكم 💬',
  url: '/menu/?new',
});

export async function announceMenu({ now = Date.now(), news = MENU_NEWS } = {}) {
  const s = getSettings();
  if (s.announce_menu === news.key) return { sent: false, reason: 'same' };
  if (!getDb().prepare('SELECT 1 FROM cards LIMIT 1').get()) return { sent: false, reason: 'no-customers' };
  const wait = Date.parse(news.at) - now;
  if (wait > 0) return { sent: false, reason: 'waiting', wait }; // ما ينحفظ شي: إذا السيرفر عاد التشغيل يبقى ينتظر
  if (now > Date.parse(news.until)) return { sent: false, reason: 'late' };
  if (s.announce_updates === false) return { sent: false, reason: 'off' };
  setSetting('announce_menu', news.key); // قبل الإرسال، حتى ما يتكرر لو السيرفر عاد التشغيل بنصه
  return { sent: true, ...await broadcast(news.body, 'all', 'update', { title: news.title, url: news.url }) };
}
