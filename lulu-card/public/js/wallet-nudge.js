// تذكير المحفظة: شاشة صغيرة تطلع بلحظة حلوة، وشريط بالرئيسية. الزر الثابت بـ «حسابي» يبقى مثل ما هو.
// الأندرويد: Google Wallet. الآيفون: Apple Wallet، وما يبين أي شي منه لحد ما ينضاف حساب المطورين بلوحة المالك (channels.apple).
// يطلع بس للي كارته بعده مو بالمحفظة، وما ينضاف شي إلا إذا الزبون ضغط ووافق بشاشة Google أو Apple.
import { esc, apiImg, isIOS } from './common.js';
import { brandIcon, logoLockup } from './art.js';
import { nudgeDue, nudgeCopy } from '/shared/wallet-nudge.js';

const DEMO = Boolean(globalThis.LULU_API_IMG); // بالتجربة يطلع بالكمبيوتر هم
const KEY = (t) => `lulu_wnudge_${t}`;
const read = (t) => { try { return JSON.parse(localStorage.getItem(KEY(t))) || {}; } catch { return {}; } };
const save = (t, m) => { try { localStorage.setItem(KEY(t), JSON.stringify(m)); } catch { /* تصفح خاص */ } };
export function walletKind(ch) {
  if (isIOS()) return ch?.apple && !ch.appleSaved ? 'apple' : null;
  return ch?.google && !ch.googleSaved && (/Android/i.test(navigator.userAgent) || DEMO) ? 'google' : null;
}

// أزرار Google الرسمية بالعربي: شكلها ولونها ما يتغيرون، وحولها 8dp فارغة، وارتفاعها 48dp أو أكثر (شروطهم)
export const googleBadge = (tok) => `<a class="gbadge" href="/wallet/google/${encodeURIComponent(tok)}" data-gsave><img src="img/google-wallet-ar.svg" alt="إضافة إلى Google Wallet" width="312" height="50"></a>`;
export const googleView = (url) => `<a class="gbadge" href="${esc(url)}" rel="noopener"><img src="img/google-wallet-view-ar.svg" alt="عرض في Google Wallet" width="303" height="50"></a>`;
// زر Apple الرسمي ينزل من Apple بعد الموافقة على شروطهم (README). لحد ذاك الوقت زر أسود بنفس القياس
export const APPLE_ICON = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8s2 .8 3.4.8c1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9 0 0-2.7-1-2.7-4.1zM13.9 4.9c.7-.9 1.2-2 1.1-3.2-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.1 1.2.1 2.3-.6 3-1.5z"/></svg>';
export const appleBadge = (tok) => `<a class="btn apple block wbtn" href="/wallet/pass/${encodeURIComponent(tok)}" data-asave>${APPLE_ICON} إضافة إلى Apple Wallet</a>`;

// كل فتحة للتطبيق = زيارة (مرة وحدة بالجلسة)
export function countVisit(tok) {
  try { if (sessionStorage.getItem('lulu_wv')) return; sessionStorage.setItem('lulu_wv', '1'); } catch { return; }
  const m = read(tok); m.visits = (m.visits || 0) + 1; save(tok, m);
}
export const due = (tok, moment) => nudgeDue(read(tok), moment);

const S = 'fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"';
const PIC = {
  bolt: `<svg viewBox="0 0 24 24" ${S} aria-hidden="true"><path d="M13 2.5 5 13.4h5.6L10 21.5l8.6-11.4h-5.8z"/></svg>`,
  cup: `<svg viewBox="0 0 24 24" ${S} aria-hidden="true"><path d="M14.6 2 13 6.6M5 8.6h14M6.4 6.6h11.2l.8 2-1.5 12a1.4 1.4 0 0 1-1.4 1.2H8.5a1.4 1.4 0 0 1-1.4-1.2l-1.5-12z"/><path d="M7.2 14.5h9.6"/></svg>`,
  pin: `<svg viewBox="0 0 24 24" ${S} aria-hidden="true"><path d="M12 21.4s7-6.2 7-11.6a7 7 0 1 0-14 0c0 5.4 7 11.6 7 11.6z"/><circle cx="12" cy="9.8" r="2.6"/></svg>`,
};
const pic = (card, tok, w) => apiImg(`/api/card/${encodeURIComponent(tok)}/wallet.png?w=${w}&v=${card.stamps}-${card.rewards}-${card.points?.points ?? 0}-${card.tier?.index ?? 0}-${card.avatar?.v || card.avatar?.key || ''}`);

// شريط الرئيسية: سطر واحد جوه الكارت
export function walletStrip(card, ch) {
  const kind = walletKind(ch); if (!kind) return '';
  const c = nudgeCopy(card, 'open', kind);
  return `<button type="button" class="wstrip" data-wn><span class="wpk" aria-hidden="true"><i></i><i></i><b>${brandIcon('star', 'currentColor', 15)}</b></span>
    <span class="tx"><b>${esc(c.strip)}</b><small>${esc(c.stripSub)}</small></span><span class="go">${card.gender === 'f' ? 'ضيفيه' : 'ضيفه'}</span></button>`;
}

// auto: طلع وحده (نحسبه حتى ما يتكرر). إذا الزبون فتحه من الشريط ما ينحسب عليه
export function openWallet(card, tok, { moment = 'open', auto = false, kind = 'google' } = {}) {
  if (document.querySelector('dialog.wn')) return;
  const c = nudgeCopy(card, moment, kind);
  const d = document.createElement('dialog'); d.className = 'wn'; d.setAttribute('aria-labelledby', 'wnT');
  d.innerHTML = `<div class="wn-sc" aria-hidden="true"><span class="ray"></span>
      <div class="wn-w"><span class="back"></span><span class="gh a"></span><span class="gh b"></span>
        <div class="cd"><img src="${esc(pic(card, tok, 640))}" alt="" width="640" height="503"><i></i></div>
        <span class="pk">${logoLockup({ size: 0.72 })}<em>${brandIcon('star', 'currentColor', 18)}</em></span></div></div>
    <div class="wn-tx"><h2 id="wnT" tabindex="-1" autofocus>${esc(c.title)}</h2><p>${esc(c.sub)}</p>
      <ul>${c.why.map(([k, t, s]) => `<li><span>${PIC[k]}</span><b>${esc(t)}</b><small>${esc(s)}</small></li>`).join('')}</ul>
      ${c.prize ? `<p class="prize">${brandIcon('star', 'currentColor', 17)}<b>${esc(c.prize)}</b></p>` : ''}
      ${kind === 'apple' ? appleBadge(tok) : googleBadge(tok)}<small class="ok">${esc(c.consent)}</small>
      <button type="button" class="later" value="later">${esc(c.later)}</button></div>
    <button type="button" class="x" value="later" aria-label="إغلاق"><svg viewBox="0 0 24 24" ${S} aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>`;
  if (auto) { const m = read(tok); m.n = (m.n || 0) + 1; m.at = Date.now(); save(tok, m); }
  document.body.append(d);
  d.addEventListener('click', (e) => {
    if (e.target.closest('[data-gsave],[data-asave]')) { d.classList.add('in'); setTimeout(() => d.close(), 900); return; }
    if (e.target === d || e.target.closest('button[value=later]')) d.close();
  });
  d.addEventListener('close', () => d.remove());
  d.showModal();
  requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add('on')));
}
