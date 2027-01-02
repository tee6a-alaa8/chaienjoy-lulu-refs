// الشخصية الحية بأحسن شكل يقدر عليه الجهاز: فيلم حركتها الحقيقية بزيها الأصلي أو زي الرتبة الثانية، وبأي لون ونقشة،
// والمجسّم الخفيف إذا لابسة إكسسوار أو زي رتبة أعلى أو الجهاز بطيء. اللي يستخدمها ما يفرق عنده: نفس الأوامر للاثنين.
import { createPuppet, stillPic } from './puppet.js';
import { createFilm, filmOk, filmKey, canDress, poster, FAMILY, FILMS, RANK2 } from './film.js';
import { HEART } from './lips.js';

let broken = false; // فشل الفيلم مرة بهاي الزيارة = المجسّم لباقيها
export const asFilm = (o) => !broken && (o.stage === 0 ? FAMILY : o.stage === 1 ? RANK2 : []).includes(o.key) && !o.prop && ((!o.dye && !o.pat) || canDress(filmKey(o))) && filmOk(filmKey(o));

// أسماء الحركات اللي يعرفها المجسّم، ومقابلها بالأفلام
const AS = { wave: 'wave', nod: 'heart', hop: 'joy', dance: 'joy', spin: 'joy', wow: 'joy', laugh: 'joy', tickle: 'joy' };
// إيقاع كلام طبيعي (مقاطع ووقفات قصيرة) لما ماكو صوت نمشي وياه
const mumble = (t) => Math.max(0, .34 + .36 * Math.sin(t * 27) + .2 * Math.sin(t * 43 + 1)) * (Math.sin(t * 4.1 + .6) > -.72 ? 1 : .12);
function acting(f) {
  let live = null, gone = false; const talks = FILMS[f.key].includes('talk'); const at = { wave: -1e9, joy: -1e9 };
  const heart = () => (!talks || HEART[f.key] == null ? f.act('wave') : f.act('talk', { from: HEART[f.key] })).catch(() => {}); // باو ما يرفع إيده لصدره
  // تحچي بإيديها وفمها ويا الصوت، ومن يخلص الصوت تسد فمها وتكمل حركتها لحد ما تنزل إيدها طبيعي.
  // إذا جانت تلوّح من بدا الصوت، تبقى تلوّح وتحچي
  async function speak(fn) {
    live = fn; f.say(() => (live === fn ? fn() : null)); if (!talks || performance.now() - at.wave < 1500) return;
    while (!gone && live === fn && fn() != null) if (!(await f.act('talk').catch(() => false))) return;
  }
  return {
    film: true, key: f.key, get busy() { return f.busy; }, warm: f.warm,
    act(n) { let a = AS[n]; if (a && a !== 'heart' && !FILMS[f.key].includes(a)) a = 'wave'; if (!a || (live && live() != null)) return; if (a === 'heart') heart(); else { at[a] = performance.now(); f.act(a).catch(() => {}); } },
    voice(fn) { if (performance.now() - at.joy < 400) return; speak(fn); }, // الفرحة أقوى من الحچي
    talk(ms) { const t0 = performance.now(); speak(() => { const t = performance.now() - t0; return t < ms ? mumble(t / 1000) : null; }); }, // كلام مكتوب بدون صوت: الفم يمشي بإيقاع الحچي
    mood() {}, look() {}, set: (o) => f.wear(o), // نفس الشخصية بلون ونقشة ثانية: يتبدل فوراً وهي تتحرك
    destroy() { gone = true; live = null; f.destroy(); },
  };
}

// فيلم شخصية بلوحة جاهزة، بنفس أوامر المجسّم (الدخولية تحط لوحاتها بنفسها)
export const filmActor = async (canvas, key) => { const f = await createFilm(canvas, key); return Object.assign(acting(f), { warm: f.warm, film: f }); };
// يرسم الشخصية بمكانها ويرجّعها جاهزة. lost: الجهاز سحب كرت الشاشة منها
export async function createLiving(box, o, { lost = null } = {}) {
  const mount = async (make) => {
    const cv = document.createElement('canvas'); cv.style.cssText = 'position:absolute;opacity:0'; box.append(cv);
    try { const p = await make(cv); if (lost) cv.addEventListener('puppetlost', lost); cv.style.cssText = ''; box.replaceChildren(cv); return p; } catch (e) { cv.remove(); throw e; }
  };
  if (asFilm(o)) {
    if (!o.dye && !o.pat) box.replaceChildren(Object.assign(new Image(), { className: 'film', alt: '', src: poster(filmKey(o)) })); else box.replaceChildren();
    try { const f = await mount((cv) => createFilm(cv, filmKey(o), o)); setTimeout(() => f.warm(FILMS[f.key].filter((n) => n !== 'idle')).catch(() => {}), 400); return acting(f); } catch { broken = true; }
  }
  if (!o.dye) box.innerHTML = stillPic(o.key, o.stage); else box.replaceChildren();
  return mount((cv) => createPuppet(cv, o));
}
