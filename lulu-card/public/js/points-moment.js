// لحظة النقاط: نجمة ذهبية ثلاثية الأبعاد تنزل من فوك الشاشة، تگول كم نقطة وليش، وبعدها تختفي لوحدها.
// ما تسكّر الكيبورد ولا توكف شغل الزبون، وتطلع حتى فوك الحوارات. وإذا ربح نقاط وهو مو بالتطبيق، تطلع أول ما يفتح.
import { esc } from './common.js';
import { blip } from './sound.js';
import { pointsLeft } from '/shared/program.js';

const mem = new Map(); const queue = []; let busy = false; let host = null; let skip = null;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((done) => { const t = setTimeout(done, ms); skip = () => { clearTimeout(t); done(); }; });
export const ptsWord = (n) => (n >= 2 && n <= 10 ? 'نقاط' : 'نقطة'); // بعد الرقم: 1 نقطة، 2 نقاط، 15 نقطة

function box() {
  if (host?.isConnected) return host;
  host = document.createElement('div'); host.className = 'pm-host'; host.setAttribute('role', 'status'); host.setAttribute('aria-live', 'polite');
  if ('popover' in HTMLElement.prototype) host.popover = 'manual';
  document.body.append(host); return host;
}
// g: { amount, why, note, from, to, per, stamp }   from/to: شريط الكوب قبل وبعد
export function pointsMoment(g) { if (!(g?.amount > 0)) return; queue.push(g); if (!busy) run(); }

let gate = null; // شاشة الترحيب مفتوحة: النجمة تنتظر لحد ما تنسد، حتى ما تطلع وراها
export const holdPoints = (p) => { gate = p; };
export const pointsBusy = () => busy;
async function run() {
  busy = true; await gate;
  while (queue.length) {
    // أكثر من 3 أسباب سوية: الباقي يتجمع بلحظة وحدة حتى ما نطوّل عليه
    if (queue.length > 3) { const rest = queue.splice(2); queue.push({ ...rest.at(-1), amount: rest.reduce((a, x) => a + x.amount, 0), why: [...new Set(rest.map((x) => x.why))].join(' · '), from: rest[0].from, stamp: rest.some((x) => x.stamp) }); }
    await one(queue.shift(), queue.length > 0);
  }
  busy = false; try { host?.hidePopover?.(); } catch { /* مو مفتوح */ }
}
async function one(g, more) {
  const h = box(); const bar = g.per ? `<span class="pm-bar"><i style="--w:${Math.min(100, ((g.stamp ? 0 : g.from ?? 0) / g.per) * 100)}%"></i></span>` : '';
  h.innerHTML = `<button type="button" class="pm${g.stamp ? ' full' : ''}" aria-label="${esc(`${g.amount} ${ptsWord(g.amount)}: ${g.why}`)}">
    <span class="pm-star" aria-hidden="true"><i class="rays"></i><i class="spin"></i>${Array.from({ length: 10 }, (_, i) => `<s style="--a:${i * 36}deg;--d:${(i % 3) * 60}ms"></s>`).join('')}</span>
    <span class="pm-tx"><b><bdi dir="ltr">+<em>0</em></bdi> ${ptsWord(g.amount)}</b><span class="pm-why">${esc(g.why)}</span>${g.note ? `<small>${esc(g.note)}</small>` : ''}${bar}</span></button>`;
  try { if (h.popover && !h.matches(':popover-open')) h.showPopover(); } catch { /* متصفح قديم: يطلع عادي */ }
  const el = h.firstElementChild; const num = el.querySelector('em'); el.addEventListener('click', () => skip?.(), { once: true });
  blip('star'); try { navigator.vibrate?.([14, 40, 22]); } catch { /* ما مدعوم */ }
  const t0 = performance.now(); const dur = calm() ? 1 : 750;
  (function tick(now) { const q = Math.min(1, (now - t0) / dur); num.textContent = Math.round(g.amount * (1 - (1 - q) ** 3)); if (q < 1 && el.isConnected) requestAnimationFrame(tick); })(t0);
  setTimeout(() => { const i = el.querySelector('.pm-bar i'); if (i) i.style.setProperty('--w', `${Math.min(100, ((g.to ?? 0) / g.per) * 100)}%`); }, 380);
  setTimeout(() => { if (el.isConnected && !calm()) blip('star'); }, 420);
  await wait(more ? 2400 : g.note ? 4200 : 3600);
  el.classList.add('out'); await wait(calm() ? 60 : 420); h.innerHTML = '';
}

// النقاط الجديدة من آخر مرة: card.gains = [{ id, amount, why }]. أول فتح بعد التحديث ما نعيد القديم
export function showGains(card, token, { label, fresh = false, g = (m) => m } = {}) {
  const list = card?.gains || []; const key = `lulu_gain_${token}`; let seen = mem.get(key) ?? null; try { seen = localStorage.getItem(key) ?? seen; } catch { /* تصفح خاص */ }
  const top = list.reduce((a, x) => Math.max(a, x.id), Number(seen) || 0);
  mem.set(key, String(top)); try { localStorage.setItem(key, String(top)); } catch { /* تصفح خاص */ }
  if (seen === null && !fresh) return 0;
  const news = list.filter((x) => x.id > (Number(seen) || 0)).sort((a, b) => a.id - b.id); if (!news.length || !card.points) return 0;
  const per = card.points.per; let at = card.points.points - news.reduce((a, x) => a + x.amount, 0); while (at < 0) at += per;
  news.forEach((x, i) => {
    const from = at; at += x.amount; const stamp = at >= per; if (stamp) at %= per; const last = i === news.length - 1; const left = per - at;
    pointsMoment({ amount: x.amount, why: label(x.why), from, to: stamp ? per : at, per, stamp, note: stamp ? `تعبّى الكوب! انضاف ${g('لكارتك', 'لكارتچ')} ختم هدية` : last ? `باقي ${pointsLeft(left)} على ختم هدية` : '' });
  });
  return news.length;
}
