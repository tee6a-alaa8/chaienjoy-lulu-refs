// مواسم الزبون: بانر الجمعة ورمضان والمناسبات فوق الكارت، وعداد الفطور، وزر إطفاء التهاني
import { $, api, esc, toast } from './common.js';
import { leftWord } from '/shared/occasions.js';

const ART = { lantern: 'img/season/lantern.webp', crescent: 'img/season/crescent.webp', gift: 'img/season/gift.webp', star: 'img/star.webp' };
// العداد يمشي على ساعة السيرفر (الباقي وقت الجلب)، حتى لو ساعة الموبايل غلط
let clock = null;
export function noteSeason(card) { const s = card?.season; clock = s?.kind === 'ramadan' && s.before ? { left: s.left, t: performance.now() } : null; }
const minutesLeft = () => (clock ? Math.max(0, Math.ceil(clock.left - (performance.now() - clock.t) / 60000)) : 0);
const leftText = () => { const m = minutesLeft(); return m > 0 ? leftWord(m) : 'حان وقت الفطور'; };

export function seasonBanner(card, g) {
  const s = card.season; if (!s) return '';
  const art = `<img class="sb-art sb-${esc(s.art)}" src="${ART[s.art] || ART.gift}" alt="" aria-hidden="true">`;
  const fasting = s.kind === 'ramadan' && s.before; const night = s.kind === 'ramadan' && !s.before;
  return `<section class="season s-${esc(s.kind)}" aria-label="${esc(s.title)}">${art}
    <div class="sb-in">
      <div class="sb-top"><h3>${esc(s.title)}</h3>${s.kind === 'ramadan' ? `<span class="sb-day">اليوم <b class="tnum">${s.day}</b> من رمضان</span>` : ''}</div>
      ${fasting ? `<div class="sb-iftar"><span>باقي على الفطور</span><b class="tnum" data-iftar>${esc(leftText())}</b><small>أذان المغرب بالموصل <b class="tnum">${esc(s.iftar)}</b> تقريباً، ${g('واعتمد على أذان منطقتك', 'واعتمدي على أذان منطقتچ')}.</small></div>` : ''}
      <p>${esc(s.text)}${/([.!؟]|\p{Extended_Pictographic}\uFE0F?)\s*$/u.test(s.text) ? '' : '.'}</p>
      ${s.hours && (fasting || night) ? `<small class="sb-hours">🕘 دوامنا برمضان: ${esc(s.hours)}</small>` : ''}
    </div></section>`;
}
setInterval(() => { const el = document.querySelector('[data-iftar]'); if (el) { const t = leftText(); if (el.textContent !== t) el.textContent = t; } }, 5000);

export function greetSection(card, g) {
  return `<section class="card greet"><div><h3 id="grT">🌙 ${g('تهاني الجمعة ورمضان والأعياد', 'تهاني الجمعة ورمضان والأعياد')}</h3>
    <p class="muted small" id="grP">${card.greetings ? g('توصلك تهنئة ودعاء بالمناسبات. تكدر تطفيها بأي وقت، وباقي الإشعارات تبقى.', 'توصلچ تهنئة ودعاء بالمناسبات. تكدرين تطفينها بأي وقت، وباقي الإشعارات تبقى.') : g('مطفية. شغّلها إذا تحب توصلك تهانينا.', 'مطفية. شغّليها إذا تحبين توصلچ تهانينا.')}</p></div>
    <button type="button" class="sw" role="switch" id="greetSw" aria-checked="${card.greetings ? 'true' : 'false'}" aria-labelledby="grT" aria-describedby="grP"><i></i></button></section>`;
}
export async function toggleGreet(token, on, g) {
  const r = await api(`/card/${encodeURIComponent(token)}/greetings`, { method: 'POST', body: { on } });
  toast(on ? g('تمام، توصلك تهانينا 💛', 'تمام، توصلچ تهانينا 💛') : g('طفيناها. تكدر ترجعها من هنا', 'طفيناها. تكدرين ترجعينها من هنا'), 'ok');
  return r.card;
}
