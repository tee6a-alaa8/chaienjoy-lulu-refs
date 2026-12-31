// الدخولية: التطبيق ينفتح مثل ما تدخل المحل الحقيقي. الواجهة بالليل وشاشتها شغّالة، الباب ينفتح والكاميرا تمشي لجوّا
// (الواجهة طبقة بيها فتحة باب، والمكان وراها من البداية، فالحركة وحدة بدون قطع)، والعائلة واگفة بالممر ترحّب،
// وبعدها نفس المكان يصير هو الواجهة الرئيسية (بدون صفحة فوك صفحة).
// تطلع مرة وحدة: لما ينفتح التطبيق. الرجوع من اللعبة أو الشلّة ما يعيدها (العلامة بـ sessionStorage، شوف card.html).
import { isXmas, startSnow } from './xmas.js';
import { createPuppet } from './puppet.js';
import { charImgPath } from '/shared/program.js';

const H = document.documentElement; const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const box = (e) => e.getBoundingClientRect();
export const launching = () => H.classList.contains('lx');

// ---------- المكان: الطابق الأرضي الحقيقي من زاوية الباب (المصطبة، الدرج وزهر الكرز، البار وشاشاته) ----------
// VP: نقطة التلاشي بصورة المكان، والأشياء كلها تكبر وتصغر منها. DOOR: مكانها ومقاسها بصورة الواجهة (من الموديل نفسه)
export const roomHtml = () => `<div class="rm" id="room"><img class="b sh" src="img/room/bar.webp" alt=""><img class="b so" src="img/room/bar-soft.webp" alt="">
  ${isXmas() ? `<span class="tr"><img src="img/room/tree.webp" alt="">${Array.from({ length: 12 }, (_, i) => `<i style="--n:${i}"></i>`).join('')}</span>` : ''}
  <span class="gs" id="guests"></span></div><i class="floor"></i><i class="gold"></i><i class="sd"></i><i class="tg"></i>`;
const FLOOR = 34, VP = [.465, .455], DOOR = { x: .3873, y: .7006, h: .2335, l: .0773, r: .0727, t: .0741, b: .0874 };
let geo = null;
export function fitRoom() {
  const hs = $('#hs'), rm = $('#room'); if (!hs || !rm) return; const W = hs.clientWidth, h = hs.clientHeight; if (!W || !h) return;
  const RW = Math.max(W, (h - FLOOR) * 4 / 3), RH = RW * .75; const off = Math.min(RH * .2, Math.max(0, RH - (h - FLOOR))); const s = Math.min(1 - W / 2 / RW, Math.max(W / 2 / RW, .5));
  Object.assign(rm.style, { width: `${RW}px`, height: `${RH}px`, bottom: `${FLOOR - off}px`, left: `${W / 2 - s * RW}px`, transformOrigin: `${VP[0] * 100}% ${VP[1] * 100}%` });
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
function finish() { over = true; H.classList.remove('lx', 'in', 'out'); $('#lx')?.remove(); const g = $('#guests'); if (g) { g.replaceChildren(); g.classList.remove('bye'); g.getAnimations().forEach((a) => a.cancel()); } if ($('#room')) $('#room').style.transform = ''; document.querySelectorAll('[data-lxi]').forEach((e) => { e.inert = false; delete e.dataset.lxi; }); fitRoom(); }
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
    // المكان ينحط ورا فتحة الباب من البداية، والعائلة واگفة بالممر تنتظر. at(x, y, z): نقطة التلاشي تصير على (x, y) من الشاشة والمكان بحجم z
    const vh = innerHeight, k = Math.max(1, geo.W / geo.RW, (vh - FLOOR) / geo.RH), top = Math.max(-.13 * k * geo.RH, Math.min(0, vh - FLOOR - k * geo.RH)); const half = Math.min(.30, .84 * geo.W / 2 / (geo.RW * k)), vis = Math.min(1, (vh - FLOOR - top) / (k * geo.RH)); // vis: الظاهر من ارتفاع المكان (الشاشة العريضة تقص تحت)
    const hr = box($('#hs')), v0 = [hr.left + geo.W / 2 + (VP[0] - geo.s) * geo.RW, hr.top + geo.top + VP[1] * geo.RH], v1 = [hr.left + geo.W / 2 + (VP[0] - geo.s) * geo.RW * k, top + VP[1] * geo.RH * k];
    const at = (x, y, z) => `translate(${(x - v0[0]).toFixed(1)}px,${(y - v0[1]).toFixed(1)}px) scale(${z.toFixed(4)})`;
    const fz = $('.fz', lx), Z0 = 1.05, fw = fz.offsetWidth, fh = fz.offsetHeight, dx = innerWidth / 2 + (DOOR.x - .5) * fw, dy = vh / 2 + (DOOR.y - .5) * fh, z0 = DOOR.h * fh * Z0 / geo.RH;
    const rm = $('#room'); rm.style.transform = at(dx, dy, z0); H.style.setProperty('--lxd', `${Math.max(120, vh - box($('main.wrap')).top + 60)}px`); $('.floor', $('#hs')).style.setProperty('--fd', `${vh - geo.h}px`);
    const gs = $('#guests'); gs.innerHTML = sc.cast.map(([key, u, h, base, img], i) => { const src = img ? charImgPath('lulu', 0).replace(/[^/]+$/, `scenes/${img}.webp`) : `img/live/${key}-${sc.x ? 'x' : 0}.webp`;
      return `<figure class="g${img ? ' sc' : ''}" data-i="${i}" style="--x:${((geo.s + u * half) * 100).toFixed(2)}%;--h:${(h * vis * 100).toFixed(2)}%;--b:${((1 - base * vis) * 100).toFixed(2)}%;--d:${i * 170}ms;z-index:${Math.round(100 - h * 100)}"><span><img src="${src}" alt=""></span></figure>`; }).join('');
    const figs = [...gs.children]; const imgs = [...document.querySelectorAll('#room img')];
    const live = (async () => { // الشخصيات تتحرك وترمش عن جد (إذا الموبايل يتحمل)
      if ((navigator.hardwareConcurrency || 4) < 4 || navigator.connection?.saveData) return;
      for (const [i, c] of sc.cast.entries()) { if (c[4] || over || skipped) continue; const cv = document.createElement('canvas'); $('span', figs[i]).append(cv); try { pups[i] = await createPuppet(cv, { key: c[0], stage: sc.x ? 'x' : 0 }); if (over) { pups[i].destroy(); return; } figs[i].classList.add('lv'); } catch { cv.remove(); } await wait(30); }
    })();
    await Promise.race([Promise.all([...imgs.map((m) => m.decode().catch(() => {})), Promise.race([live, wait(1500)])]), wait(2600)]);
    $('.bh', fz)?.remove(); // المكان الحقيقي صار جاهز ورا الباب
    const em = $('.ho em', fz); if (em) { em.innerHTML = `<small>${gender === 'f' ? 'نوّرتي المحل' : 'نوّرت المحل'}</small><b>يا ${esc(first)}</b>`; setTimeout(() => em.classList.add('on'), Math.max(0, (short ? 420 : 1150) - (performance.now() - T0))); } // اسم الزبون على شاشة الواجهة
    await nap(Math.max(short ? 420 : 700, (short ? 1050 : 2100) - (performance.now() - T0)));
    // من الباب لداخل المحل: الدرفتين تنفتح، والكاميرا تمشي. القريب يكبر أسرع من البعيد، مثل المشي الحقيقي
    H.classList.add('in'); const push = short ? 1050 : 1500, E = (e, f, o) => e.animate(f, { fill: 'both', ...o }); const F = 1.12 / Z0 * Math.max(v1[0] / (DOOR.l * fw), (innerWidth - v1[0]) / (DOOR.r * fw), v1[1] / (DOOR.t * fh), (vh - v1[1]) / (DOOR.b * fh)), R = k / z0; // لحد ما إطار الباب يطلع من الشاشة كله
    const N = 26, fr = [], rr = [], gg = [];
    for (let i = 0; i <= N; i++) { const t = i / N, e = t * t * (3 - 2 * t), f = F ** (e ** 1.05), r = Math.min(k, z0 * (f ** -3 + (R * 1.02) ** -3) ** (-1 / 3)), q = Math.min(1, Math.log(r / z0) / Math.log(R)), x = dx + (v1[0] - dx) * q, y = dy + (v1[1] - dy) * q;
      fr.push({ transform: `translate(${(x - dx).toFixed(1)}px,${(y - dy).toFixed(1)}px) scale(${(Z0 * f).toFixed(4)})` }); rr.push({ transform: at(x, y, i === N ? k : r) }); gg.push({ transform: `scale(${(.60 + .40 * q ** 2).toFixed(4)})` }); }
    const gs2 = E($('#guests'), gg, { duration: push }); E(fz, fr, { duration: push }); E(rm, rr, { duration: push });
    await nap(push + 60); $('.fc', lx).style.display = 'none'; gs2.finish(); await nap(120);
    // يحچون وحد وحد. ماكو صوت قبل اللمسة، فالكلام مكتوب والحركة بالايد والراس بس
    const drift = E(rm, [{ transform: at(...v1, k) }, { transform: at(...v1, k * 1.035) }], { duration: 7000, easing: 'linear' }); const bub = $('.lb', lx); const lines = short ? sc.lines.slice(0, 1) : sc.lines;
    for (const l of lines) {
      if (skipped) break; const f = figs[l[0]]; const r = box(f); figs.forEach((x) => x.classList.toggle('on', x === f)); pups[l[0]]?.act(l[1]); for (const [i, p] of pups.entries()) if (p && i !== l[0]) p.look(Math.sign(r.left - box(figs[i]).left) * .8, -.1, 1700);
      bub.classList.remove('on'); bub.textContent = fill(l); const bw = Math.min(bub.offsetWidth, geo.W - 24), cx = r.left + r.width / 2; let x = Math.min(geo.W - 12 - bw / 2, Math.max(12 + bw / 2, cx)); // الفقاعة فوگ راس اللي يحچي، وإذا أكو أحد أطول يمّه تصعد فوگ راسه، حتى ما تغطي وجه أحد
      const head = Math.min(...figs.map(box).filter((b, i) => i === l[0] || (b.right - b.width * .22 > x - bw / 2 && b.left + b.width * .22 < x + bw / 2)).map((b) => b.top + b.height * .04)); const top = Math.max(14, head - bub.offsetHeight - 14);
      const hl = $('.hs-hello>div'), hb = hl && box(hl); if (hb?.width && top < hb.bottom + 6 && x + bw / 2 > hb.left - 10 && x - bw / 2 < hb.right + 10 && hb.left - 12 - bw >= 12) x = Math.min(x, hb.left - 12 - bw / 2); // الشاشة العريضة: الترحيب بالاسم يبقى مقروء
      Object.assign(bub.style, { left: `${x}px`, top: `${top}px` }); bub.style.setProperty('--t', `${Math.min(bw / 2 - 20, Math.max(20 - bw / 2, cx - x))}px`); void bub.offsetWidth; bub.classList.add('on');
      await nap(1250 + fill(l).length * 24);
    }
    bub.classList.remove('on'); figs.forEach((x) => x.classList.remove('on'));
    // نفس المكان يصير هو الواجهة: الكاميرا ترجع لمكانها، شخصيتك تدخل، والكارت يصعد
    if (skipped) $('.fc', lx).style.display = 'none';
    const now = getComputedStyle(rm).transform; drift.cancel(); H.classList.add('out'); gs.classList.add('bye'); const D = 950, O = { duration: D, easing: 'cubic-bezier(.3,.75,.15,1)' };
    E(rm, [{ transform: now }, { transform: 'none' }], O); setTimeout(() => onReveal?.(), 330); await wait(D + 60);
    rm.getAnimations().forEach((a) => a.cancel()); rm.style.transform = '';
  } catch (e) { console.warn('launch', e); } finally { finish(); pups.forEach((p) => p?.destroy()); }
}
addEventListener('resize', () => { if (!launching()) fitRoom(); });
