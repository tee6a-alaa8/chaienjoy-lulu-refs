// الشخصية الحية بأحسن شكل يقدر عليه الجهاز: فيلم حركتها الحقيقية إذا لابسة زيها الأصلي،
// والمجسّم الخفيف إذا مغيّرة ملابسها أو الجهاز بطيء. اللي يستخدمها ما يفرق عنده: نفس الأوامر للاثنين.
import { createPuppet, stillPic } from './puppet.js';
import { createFilm, filmOk, poster, FAMILY } from './film.js';
import { HEART } from './lips.js';

let broken = false; // فشل الفيلم مرة بهاي الزيارة = المجسّم لباقيها
export const asFilm = (o) => !broken && FAMILY.includes(o.key) && o.stage === 0 && !o.dye && !o.prop && filmOk(o.key);

// أسماء الحركات اللي يعرفها المجسّم، ومقابلها بالأفلام
const AS = { wave: 'wave', nod: 'heart', hop: 'joy', dance: 'joy', spin: 'joy', wow: 'joy', laugh: 'joy', tickle: 'joy' };
function acting(f) {
  let live = null, gone = false; const at = { wave: -1e9, joy: -1e9 };
  const heart = () => (HEART[f.key] == null ? f.act('wave') : f.act('talk', { from: HEART[f.key] })).catch(() => {}); // باو ما يرفع إيده لصدره
  // تحچي بإيديها وفمها ويا الصوت، ومن يخلص الصوت تسد فمها وتكمل حركتها لحد ما تنزل إيدها طبيعي.
  // إذا جانت تلوّح من بدا الصوت، تبقى تلوّح وتحچي
  async function speak(fn) {
    live = fn; f.say(() => (live === fn ? fn() : null)); if (performance.now() - at.wave < 1500) return;
    while (!gone && live === fn && fn() != null) if (!(await f.act('talk').catch(() => false))) return;
  }
  return {
    film: true, key: f.key, get busy() { return f.busy; }, warm: f.warm,
    act(n) { const a = AS[n]; if (!a || (live && live() != null)) return; if (a === 'heart') heart(); else { at[a] = performance.now(); f.act(a).catch(() => {}); } },
    voice(fn) { if (performance.now() - at.joy < 400) return; speak(fn); }, // الفرحة أقوى من الحچي
    talk(ms) { const end = performance.now() + ms; speak(() => (performance.now() < end ? 1 : null)); },
    mood() {}, look() {}, async set() {},
    destroy() { gone = true; live = null; f.destroy(); },
  };
}

// يرسم الشخصية بمكانها ويرجّعها جاهزة. lost: الجهاز سحب كرت الشاشة منها
export async function createLiving(box, o, { lost = null } = {}) {
  const mount = async (make) => {
    const cv = document.createElement('canvas'); cv.style.cssText = 'position:absolute;opacity:0'; box.append(cv);
    try { const p = await make(cv); if (lost) cv.addEventListener('puppetlost', lost); cv.style.cssText = ''; box.replaceChildren(cv); return p; } catch (e) { cv.remove(); throw e; }
  };
  if (asFilm(o)) {
    box.replaceChildren(Object.assign(new Image(), { className: 'film', alt: '', src: poster(o.key) }));
    try { const f = await mount((cv) => createFilm(cv, o.key)); setTimeout(() => f.warm(['wave', 'talk', 'joy']).catch(() => {}), 400); return acting(f); } catch { broken = true; }
  }
  if (!o.dye) box.innerHTML = stillPic(o.key, o.stage); else box.replaceChildren();
  return mount((cv) => createPuppet(cv, o));
}
