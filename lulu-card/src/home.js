// الموقع ممكن يكون إله أكثر من رابط: الدومين الرسمي (BASE_URL) والرابط القديم (OLD_URLS).
// البيانات وحدة، بس متصفح الزبون يحفظ الكارت والموافقات لكل رابط وحده، فكل زبون نرسله الرابط اللي متعود عليه.
import { config } from './config.js';

export const siteUrls = () => [config.baseUrl, ...config.oldUrls];
// من أي رابط جاي هذا الطلب؟ (بس من روابطنا المعروفة)
export const siteOf = (req) => siteUrls().find((u) => new URL(u).host === String(req.headers.host || '').toLowerCase()) || config.baseUrl;
// رابط الزبون: اللي سجل منه. الكروت اللي قبل هذا الحقل كلها من الرابط القديم
export const homeOf = (card) => (card?.home && siteUrls().includes(card.home) ? card.home : config.oldUrls[0] || config.baseUrl);
export const cardUrl = (card) => `${homeOf(card)}/c/${card.token}`;
// زبون قديم وصل للدومين الجديد: وين نلگى كارته المحفوظ؟
export const oldHomeFor = (req) => (config.oldUrls[0] && siteOf(req) !== config.oldUrls[0] ? config.oldUrls[0] : null);
