// الدخولية: التطبيق ينفتح مثل ما تدخل المحل. الواجهة الحقيقية بالليل، الكاميرا تدخل من الباب،
// العائلة ترحّب من ورا البار، وبعدها نفس المكان يصير هو الواجهة الرئيسية (بدون صفحة فوك صفحة).
// تطلع مرة وحدة: لما ينفتح التطبيق. الرجوع من اللعبة أو الشلّة ما يعيدها (العلامة بـ sessionStorage، شوف card.html).
import { isXmas, startSnow } from './xmas.js';
import { createPuppet } from './puppet.js';
import { charImgPath } from '/shared/program.js';

const H = document.documentElement; const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const box = (e) => e.getBoundingClientRect();
export const launching = () => H.classList.contains('lx');

// ---------- المكان: بار CHA i ENJOY ثلاثي الأبعاد بطبقات (ورا، العائلة، الكاونتر) ----------
export const roomHtml = () => `<div class="rm" id="room"><img class="b sh" src="img/room/bar.webp" alt=""><img class="b so" src="img/room/bar-soft.webp" alt="">
  ${isXmas() ? `<span class="tr"><img src="img/room/tree.webp" alt="">${Array.from({ length: 12 }, (_, i) => `<i style="--n:${i}"></i>`).join('')}</span>` : ''}
  <span class="gs" id="guests"></span><img class="b fr sh" src="img/room/bar.webp" alt=""><img class="b fr so" src="img/room/bar-soft.webp" alt=""></div><i class="floor"></i><i class="gold"></i><i class="sd"></i><i class="tg"></i>`;
const FLOOR = 34;
let geo = null;
export function fitRoom() {
  const hs = $('#hs'), rm = $('#room'); if (!hs || !rm) return; const W = hs.clientWidth, h = hs.clientHeight; if (!W || !h) return;
  const RW = Math.max(W, (h - FLOOR) * 4 / 3), RH = RW * .75; const off = Math.min(RH * .2, Math.max(0, RH - (h - FLOOR))); const s = Math.min(1 - W / 2 / RW, Math.max(W / 2 / RW, .55));
  Object.assign(rm.style, { width: `${RW}px`, height: `${RH}px`, bottom: `${FLOOR - off}px`, left: `${W / 2 - s * RW}px`, transformOrigin: `${s * 100}% 0` });
  geo = { W, h, RW, RH, s, top: h - FLOOR + off - RH };
}

// ---------- السيناريوهات ----------
// cast: [الشخصية، المكان من الوسط (-1 يسار، 1 يمين)، الطول من ارتفاع المكان، القاعدة، صورة المشهد]. lines: [منو يحچي، الحركة، ولد، بنت]
const SCENES = [
  { id: 'hostx', x: 1, cast: [['omar', .16, .66, .97], ['bao', -.60, .47, .95], ['lulu', .80, .43, .92]], lines: [[0, 'wave', 'ميري كريسمس {name}! أني عمر، أبو لولو'], [2, 'hop', 'حتى بابا لبس قبعة بابا نويل!'], [0, 'nod', 'المحل محلك، وننتظرك اليوم', 'المحل محلچ، وننتظرچ اليوم']] },
  { id: 'tree', x: 1, cast: [['mom', .52, .60, .95], ['leo', -.62, .49, .94], ['lulu', -.04, .43, .92]], lines: [[0, 'wave', 'ميري كريسمس {name}! نورت بيتنا', 'ميري كريسمس {name}! نورتي بيتنا'], [2, 'hop', 'شوف الشجرة شلون تشعّ!', 'شوفي الشجرة شلون تشعّ!'], [0, 'nod', 'وكوب الوفاء ينتظرك', 'وكوب الوفاء ينتظرچ']] },
  { id: 'cocoa', x: 1, cast: [['bao', .10, .54, .97], ['teta', -.68, .50, .95], ['jiddo', .82, .53, .96]], lines: [[0, 'wave', 'هوت چوكليت سخن خصيصاً إلك يا {name}!', 'هوت چوكليت سخن خصيصاً إلچ يا {name}!'], [1, 'nod', 'البرد برّا، والدفى هنا'], [0, 'dance', 'اجمع أختامك وكوبك علينا', 'اجمعي أختامچ وكوبچ علينا']] },
  { id: 'gifts', x: 1, cast: [['mimi', .60, .53, .96], ['lulu', .02, .46, .93], ['leo', -.64, .49, .94]], lines: [[1, 'hop', '{name}! فتحنا الهدايا وخلّينا إلك وحدة', '{name}! فتحنا الهدايا وخلّينا إلچ وحدة'], [2, 'wave', 'كل 10 أختام، كوب مجاني'], [0, 'nod', 'وبالكريسمس أحلى بعد!']] },
  { id: 'host', cast: [['omar', .10, .66, .97], ['lulu', -.70, .44, .92], ['zain', .82, .58, .97]], lines: [[0, 'wave', 'هلا {name}! أني عمر، أبو لولو'], [1, 'hop', 'وأني لولو! نلعب سوية؟'], [0, 'nod', 'المحل محلك، وننتظرك اليوم', 'المحل محلچ، وننتظرچ اليوم']] },
  { id: 'welcome', cast: [['mom', -.62, .60, .95], ['lulu', .06, .46, .93], ['dad', .74, .62, .96]], lines: [[1, 'wave', 'هلا {name}! نورت المحل', 'هلا {name}! نورتي المحل'], [0, 'nod', 'عائلتك الثانية بالموصل', 'عائلتچ الثانية بالموصل'], [2, 'nod', 'شي حار لو بارد؟']] },
  { id: 'sweets', cast: [['mimi', .04, .52, .95, 'sweets-mimi'], ['leo', -.70, .49, .94, 'sweets-leo'], ['lin', .76, .55, .95, 'sweets-lin']], lines: [[0, 'wave', 'حلويات اليوم وصلت يا {name}!'], [1, 'hop', 'ثلاث كوكيز، وكلها إلي'], [2, 'nod', 'اختار حلوتك ويا مشروبك', 'اختاري حلوتچ ويا مشروبچ']] },
  { id: 'dumplings', cast: [['bao', -.06, .54, .97, 'dumplings-bao'], ['noor', -.76, .56, .95, 'dumplings-noor'], ['zain', .76, .58, .96, 'dumplings-zain']], lines: [[0, 'wave', 'دامبلنغ طازة من البخّار!'], [1, 'nod', 'ويا الصوص أطيب يا {name}'], [2, 'nod', 'وكوب قهوة، بصحتك', 'وكوب قهوة، بصحتچ']] },
  { id: 'warm', cast: [['teta', .62, .52, .95, 'tea-teta'], ['lulu', .0, .46, .93, 'tea-lulu'], ['jiddo', -.70, .53, .96, 'tea-jiddo']], lines: [[2, 'nod', 'أول كوب دافي إلك يا {name}', 'أول كوب دافي إلچ يا {name}'], [1, 'hop', 'وأني ويا البوبا! تعال جرّبه', 'وأني ويا البوبا! تعالي جرّبيه'], [0, 'nod', 'مشروباتنا الدافية تدفّي الگلب']] },
  { id: 'race', cast: [['leo', -.62, .50, .94], ['bao', .10, .53, .97], ['zain', .80, .58, .97]], lines: [[0, 'hop', 'سباق الأختام بدا!'], [2, 'nod', 'منو يوصل للقمة أول؟'], [1, 'wave', '{name}، يلا نبدي!']] },
];
export const sceneIds = () => SCENES.filter((s) => !!s.x === isXmas()).map((s) => s.id);
function pick(force) {
  const pool = SCENES.filter((s) => !!s.x === isXmas()); let i = 0, again = false;
  try { i = Number(localStorage.getItem('lulu_intro_i') || 0) % pool.length; localStorage.setItem('lulu_intro_i', String(i + 1)); const d = new Date().toDateString(); again = localStorage.getItem('lulu_intro_d') === d; localStorage.setItem('lulu_intro_d', d); } catch { /* تصفح خاص */ }
  const f = force && SCENES.find((s) => s.id === force); return { sc: f || pool[i], short: again && !f }; // ثاني فتحة بنفس اليوم أقصر
}

// ---------- التشغيل ----------
const T0 = performance.now();
let over = false, skipped = false, wake = null;
const nap = (ms) => (skipped ? Promise.resolve() : new Promise((ok) => { const t = setTimeout(ok, ms); wake = () => { clearTimeout(t); ok(); }; }));
function finish() { over = true; H.classList.remove('lx', 'in', 'out'); $('#lx')?.remove(); $('#guests')?.replaceChildren(); document.querySelectorAll('[data-lxi]').forEach((e) => { e.inert = false; delete e.dataset.lxi; }); fitRoom(); }
export function cancelLaunch() { if (launching()) finish(); }

// الدخول من الباب: ready = يخلص لما الواجهة تجهز. يرجع لما كلشي يصير بمكانه
export async function runLaunch({ name = '', gender = 'm', force = null, onReveal = null } = {}) {
  const lx = $('#lx'); if (!launching() || !lx) return; window.__lx = 1;
  const { sc, short } = pick(force); const first = String(name).trim().split(/\s+/)[0] || (gender === 'f' ? 'الغالية' : 'الغالي'); const fill = (l) => (gender === 'f' && l[3] ? l[3] : l[2]).replace('{name}', first);
  for (const e of document.querySelectorAll('main,nav.tb,footer.site,.hs-tools,.hs-in,.hs-char,.hs-pet')) { e.inert = true; e.dataset.lxi = 1; }
  lx.addEventListener('click', () => { skipped = true; wake?.(); });
  if (isXmas()) startSnow($('.fx', lx), { density: 1.3 });
  fitRoom(); const pups = [];
  try {
    // العائلة توگف ورا البار قبل ما ندخل
    const vh = innerHeight, k = Math.max(1, geo.W / geo.RW, (vh - 78) / geo.RH), top = Math.max(-.13 * k * geo.RH, Math.min(0, vh - 78 - k * geo.RH)), at = (z) => `translateY(${top - geo.top}px) scale(${z})`; const half = Math.min(.33, geo.W / 2 / (geo.RW * k));
    const rm = $('#room'); rm.style.transform = at(k); H.style.setProperty('--lxd', `${Math.max(120, vh - box($('main.wrap')).top + 60)}px`); $('.floor', $('#hs')).style.setProperty('--fd', `${vh - geo.h}px`);
    const gs = $('#guests'); gs.innerHTML = sc.cast.map(([key, u, h, base, img], i) => { const src = img ? charImgPath('lulu', 0).replace(/[^/]+$/, `scenes/${img}.webp`) : `img/live/${key}-${sc.x ? 'x' : 0}.webp`;
      return `<figure class="g${img ? ' sc' : ''}" data-i="${i}" style="--x:${((geo.s + u * half) * 100).toFixed(2)}%;--h:${h * 100}%;--b:${((1 - base) * 100).toFixed(2)}%;--d:${i * 170}ms;z-index:${Math.round(100 - h * 100)}"><span><img src="${src}" alt=""></span></figure>`; }).join('');
    const figs = [...gs.children]; const imgs = [...document.querySelectorAll('#room img')];
    const live = (async () => { // الشخصيات تتحرك وترمش عن جد (إذا الموبايل يتحمل)
      if ((navigator.hardwareConcurrency || 4) < 4 || navigator.connection?.saveData) return;
      for (const [i, c] of sc.cast.entries()) { if (c[4] || over || skipped) continue; const cv = document.createElement('canvas'); $('span', figs[i]).append(cv); try { pups[i] = await createPuppet(cv, { key: c[0], stage: sc.x ? 'x' : 0 }); if (over) { pups[i].destroy(); return; } figs[i].classList.add('lv'); } catch { cv.remove(); } await wait(30); }
    })();
    await Promise.race([Promise.all([...imgs.map((m) => m.decode().catch(() => {})), Promise.race([live, wait(1500)])]), wait(2600)]);
    await nap(Math.max(0, (short ? 750 : 1250) - (performance.now() - T0)));
    // من الباب لداخل المحل: حركة وحدة متصلة
    H.classList.add('in'); const push = short ? 620 : 900; const E = (e, f, o) => e.animate(f, { fill: 'both', ...o });
    E($('.fz', lx), [{ transform: 'scale(1.05)' }, { transform: 'scale(5.4)' }], { duration: push, easing: 'cubic-bezier(.6,.02,.86,.5)' });
    E($('.lt', lx), [{ opacity: 0 }, { opacity: 0, offset: .45 }, { opacity: 1 }], { duration: push });
    E($('.fc', lx), [{ opacity: 1 }, { opacity: 1, offset: .55 }, { opacity: 0 }], { duration: push + 420 });
    E(rm, [{ transform: at(k * .84) }, { transform: at(k) }], { duration: 1150, delay: push * .7, easing: 'cubic-bezier(.1,.7,.2,1)' });
    await nap(push * .86); gs.classList.add('up'); await nap(520);
    // يحچون وحد وحد. ماكو صوت قبل اللمسة، فالكلام مكتوب والحركة بالايد والراس بس
    const drift = E(rm, [{ transform: at(k) }, { transform: at(k * 1.045) }], { duration: 7000, easing: 'linear' }); const bub = $('.lb', lx); const lines = short ? sc.lines.slice(0, 1) : sc.lines;
    for (const l of lines) {
      if (skipped) break; const f = figs[l[0]]; const r = box(f); figs.forEach((x) => x.classList.toggle('on', x === f)); pups[l[0]]?.act(l[1]); for (const [i, p] of pups.entries()) if (p && i !== l[0]) p.look(Math.sign(r.left - box(figs[i]).left) * .8, -.1, 1700);
      bub.classList.remove('on'); bub.textContent = fill(l); const bw = Math.min(bub.offsetWidth, geo.W - 24), cx = r.left + r.width / 2, x = Math.min(geo.W - 12 - bw / 2, Math.max(12 + bw / 2, cx)); const R = box(rm); // الفقاعة على واجهة الكاونتر، حتى ما تغطي وجه أحد
      Object.assign(bub.style, { left: `${x}px`, top: `${Math.min(vh - bub.offsetHeight - 64, R.top + R.height * .80)}px` }); bub.style.setProperty('--t', `${Math.min(bw / 2 - 20, Math.max(20 - bw / 2, cx - x))}px`); void bub.offsetWidth; bub.classList.add('on');
      await nap(1250 + fill(l).length * 24);
    }
    bub.classList.remove('on'); figs.forEach((x) => x.classList.remove('on'));
    // نفس المكان يصير هو الواجهة: الكاميرا ترجع لمكانها، شخصيتك تدخل، والكارت يصعد
    if (skipped) $('.fc', lx).style.display = 'none';
    const now = getComputedStyle(rm).transform; drift.cancel(); H.classList.add('out'); gs.classList.remove('up'); const D = 950, O = { duration: D, easing: 'cubic-bezier(.3,.75,.15,1)' };
    E(rm, [{ transform: now }, { transform: 'none' }], O); setTimeout(() => onReveal?.(), 330); await wait(D + 60);
    rm.getAnimations().forEach((a) => a.cancel()); rm.style.transform = '';
  } catch (e) { console.warn('launch', e); } finally { finish(); pups.forEach((p) => p?.destroy()); }
}
addEventListener('resize', () => { if (!launching()) fitRoom(); });
