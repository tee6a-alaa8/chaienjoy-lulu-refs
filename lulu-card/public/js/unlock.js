// فتح الكود: الإشعارات والموقع شرط، بزر موافقة واحد. الموبايل يسأل «سماح» بعد ضغطة الزبون.
import { gx, howToHtml } from './common.js';

const S = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
const I = {
  bell: `<svg viewBox="0 0 24 24" ${S} aria-hidden="true"><path d="M6 9.6a6 6 0 0 1 12 0c0 5 2 6.4 2 6.4H4s2-1.4 2-6.4M10 19.4a2.2 2.2 0 0 0 4 0"/></svg>`,
  pin: `<svg viewBox="0 0 24 24" ${S} aria-hidden="true"><path d="M12 21s7-6.1 7-11.4A7 7 0 0 0 5 9.6C5 14.9 12 21 12 21Z"/><circle cx="12" cy="9.8" r="2.5"/></svg>`,
  ok: `<svg viewBox="0 0 24 24" ${S} stroke-width="2.6" aria-hidden="true"><path d="m5.5 12.6 4.3 4.3 8.7-9.4"/></svg>`,
  lock: `<svg viewBox="0 0 24 24" ${S} aria-hidden="true"><path class="shk" d="M8 10.4V7.8a4 4 0 0 1 8 0v2.6"/><rect x="5.4" y="10.4" width="13.2" height="10" rx="3" fill="currentColor" stroke="none"/><circle cx="12" cy="15.2" r="1.5" fill="#FFD27A" stroke="none"/></svg>`,
};
// رسمة كود وهمية مغبّشة (مو كود الزبون): تبين إن أكو شي جاهز ينتظر
const veil = (() => { let r = 7; let p = ''; for (let y = 0; y < 9; y++) for (let x = 0; x < 30; x++) { r = (r * 73 + 41) % 997; if (r % 5 < 2) p += `M${x} ${y}h1v1h-1z`; } return `<svg class="veil" viewBox="0 0 30 9" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="${p}" fill="#FFE9C4"/></svg>`; })();

const how = (kind, gender, o) => howToHtml(kind, gender, o).replace('شلون أفعّلها؟', kind === 'notify' ? 'شلون أفعّل الإشعارات؟' : 'شلون أفعّل الموقع؟');
const tile = (icon, title, text, on) => `<li class="${on ? 'on' : ''}"><span>${on ? I.ok : I[icon]}</span><b>${title}</b><small>${on ? 'جاهز' : text}</small></li>`;
export function tiles(gender, { notify, location, later = false }) {
  const g = gx(gender);
  return `<ul class="unl-t">${tile('bell', 'الإشعارات', later ? g('تكملها من أيقونة كارتك', 'تكمليها من أيقونة كارتچ') : g('كوبك المجاني وهداياك توصلك أول بأول', 'كوبچ المجاني وهداياچ توصلچ أول بأول'), notify)}${location === null ? '' : tile('pin', 'الموقع', g('قريب منا؟ نذكرك بختمك', 'قريبة منا؟ نذكرچ بختمچ'), location)}</ul>`;
}
const gift = (n, g) => (n > 0 ? `<p class="unl-g">🎁 ${g('وتربح', 'وتربحين')} <b class="num">${n}</b> نقطة هدية ⭐</p>` : '');

// بالتسجيل: نفس الفكرة قبل ما ينولد الكود
export function joinUnlock(gender, perms, points, { iosWeb = false } = {}) {
  const g = gx(gender); const wait = perms && (perms.notify === 'pending' || perms.location === 'pending');
  const n = perms?.notify === 'granted'; const l = perms?.location === 'granted'; const all = n && l; const asked = perms && !wait; const half = asked && iosWeb && l && !n; // الآيفون: الإشعارات من الأيقونة بعد التسجيل
  const bad = asked && !all ? [!n && !iosWeb ? 'notify' : '', !l ? 'location' : ''].filter(Boolean) : [];
  return `<h3>${all ? g('تمام! كودك ينفتح أول ما تسجل', 'تمام! كودچ ينفتح أول ما تسجلين') : half ? g('تمام! كمّل تسجيلك وينفتح كودك', 'تمام! كمّلي تسجيلچ وينفتح كودچ') : g('افتح كودك الخاص', 'افتحي كودچ الخاص')}</h3>
    ${all || half ? '' : `<p>${g('بيه تجمع أختامك وتاخذ كوبك المجاني', 'بيه تجمعين أختامچ وتاخذين كوبچ المجاني')}</p>`}
    ${tiles(gender, { notify: n, location: l, later: half })}${all ? '' : gift(points, g)}
    ${all || half ? '' : `<button type="button" class="btn gold block" id="permsOk" ${wait ? 'disabled' : ''}>${wait ? '<span class="spinner" aria-hidden="true"></span> لحظة…' : asked ? g('جرّب مرة ثانية', 'جرّبي مرة ثانية') : g('أوافق وأفتح كودي', 'أوافق وأفتح كودي')}</button>
    <small class="unl-n">${asked ? g('كمّل تسجيلك، والكود ينتظرك لحد ما تفعّلهم', 'كمّلي تسجيلچ، والكود ينتظرچ لحد ما تفعّليهم')
    : iosWeb ? g('الموبايل يسألك: اضغط «سماح»', 'الموبايل يسألچ: اضغطي «سماح»') : g('الموبايل يسألك مرتين: اضغط «سماح»', 'الموبايل يسألچ مرتين: اضغطي «سماح»')}</small>`}
    ${bad.map((k) => how(k, gender)).join('')}`;
}

// بالكارت وبشاشة الترحيب: st من gateState
export function unlockBox(card, st, { denied = {}, tries = 0, id = 'gateT', noShop = false } = {}) {
  const g = gx(card.gender); const two = st.needN && st.needL; const v = card.points?.values || {}; const way = (k) => card.points?.ways?.find((w) => w.key === k);
  const pts = card.points ? (st.needN ? Number(v.notify) || 0 : 0) + (st.needL ? Number(v.location) || 0 : 0) + (way('welcome') && !way('welcome').done ? Number(way('welcome').value) || 0 : 0) : 0;
  const viaIcon = st.needN && st.iosNoPush;
  return `<div class="unl-top" aria-hidden="true">${veil}<span class="lk">${I.lock}</span></div>
    <h3 id="${id}">${two ? g('كودك جاهز، افتحه بضغطة', 'كودچ جاهز، افتحيه بضغطة') : g('باقي خطوة وحدة وينفتح كودك', 'باقي خطوة وحدة وينفتح كودچ')}</h3>
    <p>${g('وريه للكاشير، واجمع أختامك لكوبك المجاني', 'وريه للكاشير، واجمعي أختامچ لكوبچ المجاني')}</p>
    ${tiles(card.gender, { notify: !st.needN, location: noShop ? null : !st.needL })}${gift(pts, g)}
    ${viaIcon && !st.needL ? `<p class="unl-i">${g('بالآيفون الإشعارات تشتغل من أيقونة الكارت: ضيفها على شاشتك، وافتح الكارت منها، واضغط الزر هناك', 'بالآيفون الإشعارات تشتغل من أيقونة الكارت: ضيفيها على شاشتچ، وافتحي الكارت منها، واضغطي الزر هناك')}</p>` : ''}
    <button type="button" class="btn gold block" data-unlock>${viaIcon && !st.needL ? g('ضيف الأيقونة وافتح كودي', 'ضيفي الأيقونة وافتحي كودي') : 'أوافق وأفتح كودي'}</button>
    ${viaIcon && !st.needL ? '' : `<small class="unl-n">${two && !viaIcon ? g('الموبايل يسألك مرتين: اضغط «سماح»', 'الموبايل يسألچ مرتين: اضغطي «سماح»') : g('الموبايل يسألك: اضغط «سماح»', 'الموبايل يسألچ: اضغطي «سماح»')}</small>`}
    ${denied.notify ? how('notify', card.gender, { open: true }) : ''}${denied.location ? how('location', card.gender, { open: true }) : ''}
    ${(st.needN && !st.canPush) || tries >= 2 ? `<div class="note small">${g('ما اشتغلت؟ افتح الكارت بـ Chrome أو Safari العادي، مو التصفح الخفي ولا من داخل الانستا. أو گول للكاشير يساعدك 🙏', 'ما اشتغلت؟ افتحي الكارت بـ Chrome أو Safari العادي، مو التصفح الخفي ولا من داخل الانستا. أو گولي للكاشير يساعدچ 🙏')}</div>` : ''}`;
}
