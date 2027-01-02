// صندوق الكود المقفول بصفحة الكارت: إما أول مرة («افتح كودك»)، أو كارت نايم لأن الإشعارات أو الموقع انطفوا.
// الضغطة تفتح شاشة التفعيل السريع (setup.js)، وهي اللي تطلب من الموبايل وتشرح.
import { gx } from './common.js';
import { stillPic } from './puppet.js';
import { sleepCopy } from '/shared/wake.js';

const S = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
const I = {
  bell: `<svg viewBox="0 0 24 24" ${S} aria-hidden="true"><path d="M6 9.6a6 6 0 0 1 12 0c0 5 2 6.4 2 6.4H4s2-1.4 2-6.4M10 19.4a2.2 2.2 0 0 0 4 0"/></svg>`,
  pin: `<svg viewBox="0 0 24 24" ${S} aria-hidden="true"><path d="M12 21s7-6.1 7-11.4A7 7 0 0 0 5 9.6C5 14.9 12 21 12 21Z"/><circle cx="12" cy="9.8" r="2.5"/></svg>`,
  ok: `<svg viewBox="0 0 24 24" ${S} stroke-width="2.6" aria-hidden="true"><path d="m5.5 12.6 4.3 4.3 8.7-9.4"/></svg>`,
  lock: `<svg viewBox="0 0 24 24" ${S} aria-hidden="true"><path class="shk" d="M8 10.4V7.8a4 4 0 0 1 8 0v2.6"/><rect x="5.4" y="10.4" width="13.2" height="10" rx="3" fill="currentColor" stroke="none"/><circle cx="12" cy="15.2" r="1.5" fill="#FFD27A" stroke="none"/></svg>`,
};
// رسمة كود وهمية مغبّشة (مو كود الزبون): تبين إن أكو شي جاهز ينتظر
const veil = (() => { let r = 7; let p = ''; for (let y = 0; y < 9; y++) for (let x = 0; x < 30; x++) { r = (r * 73 + 41) % 997; if (r % 5 < 2) p += `M${x} ${y}h1v1h-1z`; } return `<svg class="veil" viewBox="0 0 30 9" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="${p}" fill="#FFE9C4"/></svg>`; })();
const tile = (icon, title, text, on) => `<li class="${on ? 'on' : ''}"><span>${on ? I.ok : I[icon]}</span><b>${title}</b><small>${on ? 'جاهز' : text}</small></li>`;

// النايم كل يوم واحد: لونا أو بندق غافين على الكود
const dayNo = () => Math.floor((Date.now() + 10800000) / 86400000);
export const sleeper = (d = dayNo()) => (d % 2 ? 'bunduq' : 'luna');

// الزر المختصر فوگ شريط الأزرار (card.js: paintWake)
export function wakePill(card, st) {
  const g = gx(card.gender); const both = st.needN && st.needL; const what = both ? 'الإشعارات والموقع' : st.needN ? 'الإشعارات' : 'الموقع';
  const t = st.off.length ? [g('كارتك نايم', 'كارتچ نايم'), `${what} ${both ? 'مطفيين' : st.needN ? 'مطفية' : 'مطفي'}`, 'صحّيه'] : [g('كودك بعده مقفول', 'كودچ بعده مقفول'), `باقي ${what}`, g('افتحه', 'افتحيه')];
  return `<span class="wk-p" aria-hidden="true">${st.off.length ? stillPic(sleeper(), sleeper() === 'luna' ? 2 : 3) : I.lock}</span><span class="wk-t"><b>${t[0]}</b><small>${t[1]}</small></span><span class="wk-b">${t[2]}</span>`;
}

// st من gateState: needN / needL الناقص، off اللي كان شغّال وانطفى
export function unlockBox(card, st, { id = 'gateT', noShop = false } = {}) {
  const g = gx(card.gender); const two = st.needN && st.needL;
  const tiles = `<ul class="unl-t">${tile('bell', 'الإشعارات', st.off.length ? 'مطفية' : g('كوبك المجاني وهداياك توصلك أول بأول', 'كوبچ المجاني وهداياچ توصلچ أول بأول'), !st.needN)}${noShop ? '' : tile('pin', 'الموقع', st.off.length ? 'مطفي' : g('قريب منا؟ نذكرك بختمك', 'قريبة منا؟ نذكرچ بختمچ'), !st.needL)}</ul>`;
  if (st.off.length) { const c = sleepCopy(card.gender, st.off, dayNo()); const who = sleeper();
    return `<div class="unl-top zz" aria-hidden="true">${veil}<span class="zp">${stillPic(who, who === 'luna' ? 2 : 3)}</span><i>z</i><i>z</i><i>z</i></div>
    <h3 id="${id}">${c.title} 😴</h3><p>${c.line}</p>${tiles}<p class="unl-i">${c.safe}</p>
    <button type="button" class="btn gold block" data-unlock>${c.button}</button>`; }
  const v = card.points?.values || {}; const way = (k) => card.points?.ways?.find((w) => w.key === k);
  const pts = card.points ? (st.needN ? Number(v.notify) || 0 : 0) + (st.needL ? Number(v.location) || 0 : 0) + (way('welcome') && !way('welcome').done ? Number(way('welcome').value) || 0 : 0) : 0;
  return `<div class="unl-top" aria-hidden="true">${veil}<span class="lk">${I.lock}</span></div>
    <h3 id="${id}">${two ? g('كودك جاهز، افتحه بضغطة', 'كودچ جاهز، افتحيه بضغطة') : g('باقي خطوة وحدة وينفتح كودك', 'باقي خطوة وحدة وينفتح كودچ')}</h3>
    <p>${g('وريه للكاشير، واجمع أختامك لكوبك المجاني', 'وريه للكاشير، واجمعي أختامچ لكوبچ المجاني')}</p>
    ${tiles}${pts > 0 ? `<p class="unl-g">🎁 ${g('وتربح', 'وتربحين')} <b class="num">${pts}</b> نقطة هدية ⭐</p>` : ''}
    <button type="button" class="btn gold block" data-unlock>أوافق وأفتح كودي</button>`;
}
