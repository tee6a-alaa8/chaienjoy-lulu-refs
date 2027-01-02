// شاشة التفعيل السريع: شخصية من العائلة توگف ويا الزبون، وزر واحد ينقله خطوة ورا خطوة (القواعد والكلام بـ shared/setup.js).
// تطلع بعد التسجيل، ولما يضغط «أوافق وأفتح كودي»، ولما يصحّي كارته النايم. الأوامر الحقيقية (الطلب من الموبايل) يمررها card.js.
import { esc, howToSteps, isIOS, confetti, toast } from './common.js';
import { setupSteps, stepText, setupSay, tapsLeft, isAsk } from '/shared/setup.js';
import { cameo } from './cameo.js';
import { outsideUrl, outName, copyText } from './device.js';
import { logoLockup } from './art.js';
import { blip, unlock as wakeSound } from './sound.js';

const S = 'fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"';
const I = {
  notify: `<svg viewBox="0 0 24 24" ${S} aria-hidden="true"><path d="M6 9.6a6 6 0 0 1 12 0c0 5 2 6.4 2 6.4H4s2-1.4 2-6.4M10 19.4a2.2 2.2 0 0 0 4 0"/></svg>`,
  location: `<svg viewBox="0 0 24 24" ${S} aria-hidden="true"><path d="M12 21s7-6.1 7-11.4A7 7 0 0 0 5 9.6C5 14.9 12 21 12 21Z"/><circle cx="12" cy="9.8" r="2.5"/></svg>`,
  icon: '<img src="/icons/icon-192.png" alt="" width="40" height="40">',
  open: `<svg viewBox="0 0 24 24" ${S} aria-hidden="true"><path d="M9 11.5V5.2a1.7 1.7 0 0 1 3.4 0v5M12.4 10.4a1.6 1.6 0 0 1 3.2 0v1M15.6 11.2a1.6 1.6 0 0 1 3.2 0V15a6 6 0 0 1-6 6h-1.2a5.6 5.6 0 0 1-4.4-2.2L4 14.7a1.6 1.6 0 0 1 2.5-2L9 15"/></svg>`,
  wa: `<svg viewBox="0 0 24 24" ${S} aria-hidden="true"><path d="M4 20l1.2-4A8 8 0 1 1 8.4 19z"/><path d="M9.2 9.4c0 3 2.4 5.4 5.4 5.4l.9-1.6-2-1-.9.9a5 5 0 0 1-1.9-1.9l.9-.9-1-2z"/></svg>`,
  browser: `<svg viewBox="0 0 24 24" ${S} aria-hidden="true"><circle cx="12" cy="12" r="8.6"/><path d="m15.4 8.6-2 4.8-4.8 2 2-4.8z"/></svg>`,
  ok: `<svg viewBox="0 0 24 24" ${S} stroke-width="2.6" aria-hidden="true"><path d="m5.5 12.6 4.3 4.3 8.7-9.4"/></svg>`,
};

// زر الموقع من كروم نفسه (كروم 144 وأحدث): يرجّع السماح بضغطة حتى لو الزبون رفضه قبل، بدون ما يدخل الإعدادات
const GEO = 'HTMLGeolocationElement' in globalThis;

// ctx: { card(), env(), ask(kind), addIcon(), waHref(), waDone(), points(kind), done(), asleep }
export function openSetup(ctx, { auto = false } = {}) {
  if (document.querySelector('dialog.su')) return null;
  const c0 = ctx.card(); const gender = c0.gender; const g = (m, f) => (gender === 'f' ? f : m); const first = (c0.name || '').trim().split(/\s+/)[0]; const br = outName();
  const plan = setupSteps(ctx.env()); if (!plan.length) return null;
  let busy = false; let denied = null; let skipped = new Set(); let gone = false; let last = '';
  const steps = () => setupSteps(ctx.env()).filter((k) => plan.includes(k) && !skipped.has(k)); // الخطوات اللي بدينا بيها بس، ما نزيدها بالنص
  const d = document.createElement('dialog'); d.className = `su${ctx.asleep ? ' zz' : ''}`; d.setAttribute('aria-labelledby', 'suT');
  d.innerHTML = `<div class="su-h"><i class="su-g" aria-hidden="true"></i>${logoLockup({ size: 0.72 })}<div class="su-c" aria-hidden="true"></div><h2 id="suT" tabindex="-1" autofocus></h2></div>
    <ol class="su-l"></ol><div class="su-f"></div>`;
  const say = (k) => { const t = setupSay(k, { gender, name: first, taps: tapsLeft(steps()), asleep: ctx.asleep, host: ctx.host }); if (t === last) return; last = t; const h = d.querySelector('#suT'); h.textContent = t; h.classList.remove('in'); void h.offsetWidth; h.classList.add('in'); host.talk(900 + t.length * 45); };
  const row = (k, now) => { const on = !now.includes(k); const t = stepText(k, gender, br); const p = ctx.points(k); const cur = now[0] === k || (isAsk(now[0]) && isAsk(k) && !on);
    return `<li class="${on ? 'on' : cur ? 'cur' : ''}"${cur ? ' aria-current="step"' : ''}><span class="ic">${on ? I.ok : I[k]}</span><div><b>${esc(t.title)}</b><small>${on ? g('جاهز', 'جاهز') : esc(t.why)}</small></div>${!on && p > 0 ? `<em class="num">+${p} ⭐</em>` : ''}</li>`; };
  function foot(now) {
    const k = now[0]; const t = k ? stepText(k, gender, br) : null;
    if (!k) return `<button type="button" class="btn gold block" data-su="close">${g('افتح كارتي', 'افتحي كارتي')} ✨</button>`;
    const later = `<button type="button" class="su-x" data-su="later">${k === 'wa' || k === 'icon' ? 'بعدين' : 'أكملها بعدين'}</button>`;
    if (busy) return `<button type="button" class="btn gold block" disabled><span class="spinner" aria-hidden="true"></span> ${g('الموبايل يسألك هسة…', 'الموبايل يسألچ هسة…')}</button>`;
    if (k === 'browser') return `<a class="btn gold block" data-su="out" href="${esc(outsideUrl(ctx.link()))}">${esc(t.button)}</a>
      <details class="su-d"><summary>${g('ما انفتح؟', 'ما انفتح؟')}</summary><ol>${(isIOS() ? [g('اضغط ••• بأعلى الشاشة', 'اضغطي ••• بأعلى الشاشة'), g('اختار «فتح في المتصفح»', 'اختاري «فتح في المتصفح»')] : [g('اضغط ⋮ بأعلى الشاشة', 'اضغطي ⋮ بأعلى الشاشة'), g('اختار «فتح في Chrome» أو «فتح في المتصفح»', 'اختاري «فتح في Chrome» أو «فتح في المتصفح»')]).map((x) => `<li>${x}</li>`).join('')}</ol><button type="button" class="btn ghost small" data-su="copy">${g('انسخ رابط كارتي', 'انسخي رابط كارتي')}</button></details>${later}`;
    if (k === 'open') return `<button type="button" class="btn ghost block" data-su="again">${g('وين ألگى الخطوات؟', 'وين ألگى الخطوات؟')}</button>${later}`;
    if (k === 'wa') return `<a class="btn wa block" data-su="wa" href="${esc(ctx.waHref())}" target="_blank" rel="noopener">${esc(t.button)}</a>${later}`;
    if (denied === 'location' && GEO) return `<div class="su-d geo"><b>${g('اضغط هنا وشغّل الموقع مباشرة', 'اضغطي هنا وشغّلي الموقع مباشرة')}</b><geolocation class="su-geo" accuracymode="precise" lang="ar"></geolocation><details><summary>${g('ما اشتغل؟ من الإعدادات', 'ما اشتغل؟ من الإعدادات')}</summary><ol>${howToSteps(denied, gender).map((x) => `<li>${x}</li>`).join('')}</ol></details></div><button type="button" class="btn ghost block" data-su="go">${g('شغّلته، كمّل', 'شغّلته، كمّلي')}</button>${later}`;
    if (denied) return `<div class="su-d op"><b>${denied === 'notify' ? g('شلون أشغّل الإشعارات', 'شلون أشغّل الإشعارات') : g('شلون أشغّل الموقع', 'شلون أشغّل الموقع')}</b><ol>${howToSteps(denied, gender).map((x) => `<li>${x}</li>`).join('')}</ol></div><button type="button" class="btn gold block" data-su="go">${g('شغّلتها، كمّل', 'شغّلتها، كمّلي')}</button>${later}`;
    return `<button type="button" class="btn gold block" data-su="go">${ctx.asleep ? g('صحّي كارتك', 'صحّي كارتچ') : esc(t.button)}</button>${later}`;
  }
  function paint() { if (gone) return; const now = steps(); d.querySelector('.su-l').innerHTML = plan.filter((k) => !skipped.has(k) || !now.includes(k)).map((k) => row(k, now)).join(''); d.querySelector('.su-f').innerHTML = foot(now); d.classList.toggle('fin', !now.length); d.classList.toggle('den', Boolean(denied)); }
  // وين وصلنا، وشنو تگول الشخصية
  let won = false;
  function settle() {
    const now = steps(); const k = now[0]; paint();
    if (!k) { say('done'); if (!won) { won = true; host.act('hop'); confetti(); blip('star'); } } else say(denied ? (denied === 'location' && GEO ? 'geo' : 'denied') : k === 'icon' ? (plan[0] === 'icon' ? 'icon1' : 'icon') : isAsk(k) ? 'start' : k);
  }
  async function go() {
    if (busy) return; const k = steps()[0]; if (!k) return;
    if (isAsk(k)) { // الإشعارات والموقع ورا بعض بنفس الضغطة. الطلب أول شي، حتى يبقى محسوب من ضغطة الزبون
      busy = true; denied = null; const before = steps().length; const p = ctx.ask(steps().filter(isAsk)); paint(); say('ask');
      const r = await p.catch(() => ({})); busy = false; if (gone) return;
      const left = steps().filter(isAsk); denied = left.find((x) => r?.[x] === 'denied') || null;
      if (steps().length < before) { host.act('joy'); blip('ok'); }
      if (left.length && !denied) toast(g('باقي شوية: اضغط الزر مرة ثانية واختار «سماح»', 'باقي شوية: اضغطي الزر مرة ثانية واختاري «سماح»'));
      settle(); return;
    }
    if (k === 'icon') { const ok = await ctx.addIcon(); if (gone) return; if (ok) host.act('joy'); else if (!plan.includes('open')) skipped.add('icon'); settle(); } // بالآيفون الأيقونة هي الطريق للإشعارات، فتبقى أول خطوة
  }
  d.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-su]'); if (!b) return; const a = b.dataset.su; wakeSound();
    if (a === 'go') go();
    else if (a === 'close') d.close();
    else if (a === 'again') ctx.addIcon({ guide: true });
    else if (a === 'copy') toast((await copyText(ctx.link())) ? g('انسخ الرابط ✓ الصقه بالمتصفح', 'انسخ الرابط ✓ الصقيه بالمتصفح') : ctx.link(), 'ok');
    else if (a === 'wa') { ctx.waDone(); setTimeout(settle, 400); }
    else if (a === 'later') { const k = steps()[0]; if (k === 'wa' || (k === 'icon' && !plan.includes('open'))) { skipped.add(k); settle(); } else d.close(); }
  });
  d.addEventListener('location', (e) => { if (e.target.localName === 'geolocation' && e.target.position && !busy) { denied = null; go(); } }, true);
  d.addEventListener('cancel', (e) => { if (busy) e.preventDefault(); });
  d.addEventListener('close', () => { gone = true; host.destroy(); d.remove(); ctx.done?.(); });
  document.body.append(d); const host = cameo(d.querySelector('.su-c'), ctx.host, { first: 'wave' });
  d.showModal(); const k0 = steps()[0];
  if (auto && (isAsk(k0) || k0 === 'icon')) go(); else settle();
  return { refresh: () => { if (!busy && !gone) { if (denied && !steps().includes(denied)) denied = null; settle(); } }, close: () => d.close() };
}
