// صورة الشخصية الحقيقية وهي لابسة كل ستايل، ترسمها لوحة مخفية وحدة وتنعرض بالخزانة بدل رسمة قطعة ملابس
import { createPuppet } from './puppet.js';
import { lookOpts } from './look.js';

const W = 152, H = 192; const done = new Map(); let turn = 0; let bad = false;
const idOf = (o) => [o.key, o.stage, o.dye, o.pat, o.prop].join('|');
const put = (box, pic) => { const c = document.createElement('canvas'); c.width = pic.width; c.height = pic.height; c.getContext('2d').drawImage(pic, 0, 0); c.className = 'lkp'; c.setAttribute('aria-hidden', 'true'); box.replaceChildren(c, ...box.querySelectorAll('.pp.cup')); };
// list: [{ box, look: { color, pat, prop } }] بالترتيب اللي يبين للزبون
export async function lookPics(card, list) {
  const mine = ++turn; const todo = [];
  for (const { box, look } of list) { const o = lookOpts(card, look); const id = idOf(o); if (done.has(id)) put(box, done.get(id)); else todo.push({ box, o, id }); }
  if (!todo.length || bad) return;
  const cv = document.createElement('canvas'); cv.style.cssText = `position:fixed;left:-900px;top:0;width:${W}px;height:${H}px;pointer-events:none`; document.body.append(cv); let p = null;
  try {
    p = await createPuppet(cv, { ...todo[0].o, still: true });
    for (const { box, o, id } of todo) {
      if (mine !== turn) return; await p.set({ dye: o.dye, pat: o.pat, prop: o.prop }); p.draw({ happy: .6, yaw: .05 });
      const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; c.getContext('2d').drawImage(cv, 0, 0); if (done.size > 40) done.delete(done.keys().next().value); done.set(id, c);
      if (box.isConnected) put(box, c); await new Promise((r) => requestAnimationFrame(r)); // وحدة بكل لقطة حتى الحركة تبقى ناعمة
    }
  } catch { bad = true; } finally { p?.destroy(); cv.remove(); }
}
