// الكلام ويا الجرس: «عندكم طلب جديد! توصيل.» أو «… داخل الصالة، طاولة رقم ثلاثة.» أو «… الزبون يستلمه من المحل.»
// كل الجمل بملف واحد snd/orders.mp3 ملزوقة ورا بعض، وAT مكان كل جملة بيه (من tools/say-pack.py). ينزل مرة وحدة ويشتغل حتى إذا النت ضعف.
import { AT } from './say-at.js';
const BASE = globalThis.LULU_ORDER_SND ?? new URL('../snd/orders.mp3', import.meta.url).href;
let file = null, going = null; const made = {};
/** o: طلب واحد { type, table, said }. الطاولة الجديدة اللي ما مسجل رقمها تنگال بدون رقم */
export const sayKey = (o) => (!o ? null : o.said ? 'said' : o.type === 'delivery' ? 'delivery' : o.type === 'table' ? (AT[`t${o.table}`] ? `t${o.table}` : 'hall') : 'pickup');
export const loadSay = () => (going ??= fetch(BASE).then((r) => { if (!r.ok) throw new Error('say'); return r.blob(); }).then((b) => { file = b; }).catch(() => { going = null; }));
export function sayUrl(o) { const k = sayKey(o), a = AT[k]; if (!a) return null; if (!file) { loadSay(); return null; } return (made[k] ??= URL.createObjectURL(file.slice(a[0], a[1], 'audio/mpeg'))); }
/** جرس يحچي: list() ترجع الطلبات اللي تنتظر. يدگ، يگول الطلب، ويرجع يدگ. بعد أول مرتين يحچي مرة كل ثلاث دگات حتى ما يزعج */
export function talkative(bell, list) {
  loadSay(); let at = 0;
  bell.talk = (round) => { if (round > 2 && round % 3) return null; const L = list(); return L.length ? sayUrl(L[at++ % L.length]) : null; };
  return bell;
}
