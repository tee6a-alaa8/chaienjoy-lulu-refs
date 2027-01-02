// ضيف من عائلة لولو يطلع بشاشة صغيرة (التفعيل، الإشعار): حي ويتحرك إذا الموبايل يتحمل، وإلا صورته بنفس المكان
import { createLiving } from './living.js';
import { createFilm, filmOk, filmStill } from './film.js';
import { stillPic } from './puppet.js';

const isPet = (k) => k === 'luna' || k === 'bunduq';
const MOVE = { luna: 'dance', bunduq: 'dance' };
export function cameo(box, key, { first = 'wave' } = {}) {
  let live = null; let gone = false; let next = first; box.classList.add('cameo'); box.dataset.key = key;
  box.innerHTML = filmStill(key);
  (async () => {
    if (isPet(key)) {
      if (!filmOk(key)) { box.innerHTML = stillPic(key, 0); return; }
      const cv = document.createElement('canvas'); cv.style.cssText = 'position:absolute;opacity:0'; box.append(cv);
      const f = await createFilm(cv, key); if (gone) { f.destroy(); return; } cv.style.cssText = ''; box.replaceChildren(cv); live = { act: () => f.act(MOVE[key]).catch(() => {}), talk() {}, destroy: () => f.destroy() };
    } else live = await createLiving(box, { key, stage: 0 });
    if (gone) { live.destroy(); live = null; return; }
    if (next) { const n = next; setTimeout(() => live?.act(n), 260); }
  })().catch(() => { if (!gone) box.innerHTML = filmStill(key); });
  return { act(n) { next = n; live?.act(n); }, talk(ms) { live?.talk?.(ms); }, destroy() { gone = true; live?.destroy(); live = null; } };
}
