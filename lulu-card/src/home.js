// الموقع ممكن يكون إله أكثر من رابط: الدومين الرسمي (BASE_URL) والرابط القديم (OLD_URLS).
// البيانات وحدة، بس متصفح الزبون يحفظ الكارت والموافقات لكل رابط وحده، فكل زبون نرسله الرابط اللي متعود عليه.
import crypto from 'node:crypto';
import { config } from './config.js';
import { secretSetting } from './db.js';

export const siteUrls = () => [config.baseUrl, ...config.oldUrls];
// من أي رابط جاي هذا الطلب؟ (بس من روابطنا المعروفة)
export const siteOf = (req) => siteUrls().find((u) => new URL(u).host === String(req.headers.host || '').toLowerCase()) || config.baseUrl;
// رابط الزبون: اللي سجل منه. الكروت اللي قبل هذا الحقل كلها من الرابط القديم
export const homeOf = (card) => (card?.home && siteUrls().includes(card.home) ? card.home : config.oldUrls[0] || config.baseUrl);
// رقم ثابت لقاعدة البيانات: الرابط القديم يتأكد منه إن الدومين الجديد نفس السيرفر قبل ما ينقل أي زبون
export const siteId = () => secretSetting('site_id', () => crypto.randomBytes(9).toString('hex'));
// زبون فاتح الرابط القديم: وين الدومين الرسمي؟ (null إذا هو أصلاً عليه)
export const newHomeFor = (req) => (siteOf(req) !== config.baseUrl ? config.baseUrl : null);
// صفحة الكارت: على الدومين الرسمي /card نظيفة، وعلى الرابط القديم تبقى /card.html (الأيقونات والإشعارات القديمة مربوطة بيها)
export const cardPath = (req) => (newHomeFor(req) ? '/card.html' : '/card');
// المنيو على نفس الرابط اللي الزبون فاتحه، حتى طلبه يبقى مربوط بكارته
export const menuFor = (req, url) => (url === `${config.baseUrl}/menu/` ? `${siteOf(req)}/menu/` : url);
// اختصارات الدومين: card.<الدومين> تصير <الدومين>/card، و menu. تصير /menu، وأي اسم جديد مثلهم. و www. تفتح الرئيسي
export function shortcutFor(req) {
  const main = new URL(config.baseUrl).host; const host = String(req.headers.host || '').toLowerCase();
  if (!/^(GET|HEAD)$/.test(req.method) || !host.endsWith(`.${main}`) || siteUrls().some((u) => new URL(u).host === host)) return null;
  const sub = host.slice(0, -main.length - 1); if (!/^[a-z0-9-]{1,30}$/.test(sub)) return null;
  const [p, q] = req.originalUrl.split(/\?(.*)/s); if (/^\/(api|wallet|wa)\//.test(p)) return null;
  return `${config.baseUrl}${p === '/' && sub !== 'www' ? `/${sub}` : p}${q ? `?${q}` : ''}`;
}
export const cardUrl = (card) => `${homeOf(card)}/c/${card.token}`;
// زبون قديم وصل للدومين الجديد: وين نلگى كارته المحفوظ؟
export const oldHomeFor = (req) => (config.oldUrls[0] && siteOf(req) !== config.oldUrls[0] ? config.oldUrls[0] : null);
