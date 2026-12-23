// لونا وبندق: حيوانات العائلة. واحد منهم يوگف يم الشخصية كل يوم، والاثنين بكارتهم الخاص ومسحة اليوم
import { $, api, esc, gx, toast } from './common.js';
import { createPuppet } from './puppet.js';
import { play, unlock, soundOn } from './sound.js';

const live = {}; // المكان ← { cv, puppet, id }. اللوحة تبقى نفسها حتى لو الصفحة انرسمت من جديد
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const still = (p) => `img/live/${p.key}-${p.stage}.webp`;
const rnd = (a) => a[Math.floor(Math.random() * a.length)];
const daysLeft = (n) => (n === 1 ? 'نقطة صداقة وحدة' : n === 2 ? 'نقطتين صداقة' : `${n} ${n <= 10 ? 'نقاط' : 'نقطة'} صداقة`);

export function hearts(box, n = 5) {
  if (calm()) return;
  for (let i = 0; i < n; i++) { const h = document.createElement('span'); h.className = 'hs-heart'; h.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 20.500S3.500 15.400 3.500 9.300A4.600 4.600 0 0 1 12 7a4.600 4.600 0 0 1 8.500 2.300c0 6.100-8.500 11.200-8.500 11.200z"/></svg>'; h.style.left = `${26 + Math.random() * 48}%`; h.style.animationDelay = `${i * 70}ms`; box.append(h); setTimeout(() => h.remove(), 1900); }
}

async function put(slot, p) {
  const box = $(`[data-pet="${slot}"]`); if (!box) return; const id = `${p.key}-${p.stage}`; const s = (live[slot] ||= {});
  box.dataset.key = p.key; box.dataset.stage = p.stage; box.setAttribute('aria-label', `${p.name}: ${gx(who)('العب', 'العبي')} ${p.key === 'luna' ? 'وياها' : 'وياه'}`);
  if (s.cv && s.puppet) { if (s.cv.parentNode !== box) box.replaceChildren(s.cv); if (s.id !== id) { s.id = id; await s.puppet.set({ key: p.key, stage: p.stage }).catch(() => flat(slot, p)); } return; }
  if (s.busy) return; s.busy = true; const cv = document.createElement('canvas'); box.replaceChildren(cv);
  try { s.puppet = await createPuppet(cv, { key: p.key, stage: p.stage }); s.cv = cv; s.id = id; cv.addEventListener('puppetlost', () => flat(slot, p)); if (cv.parentNode !== $(`[data-pet="${slot}"]`)) $(`[data-pet="${slot}"]`)?.replaceChildren(cv); } catch { flat(slot, p); }
  s.busy = false;
}
function flat(slot, p) { live[slot]?.puppet?.destroy(); live[slot] = {}; const box = $(`[data-pet="${slot}"]`); if (box) box.innerHTML = `<img src="${still(p)}" alt="">`; }

// صوت خفيف: لونا تموّي أو تگرگر، وبندق يصفّر
async function voice(key, puppet, soft) {
  if (!soundOn()) return puppet?.talk(700); const h = await play(key === 'bunduq' ? 'p-otter' : soft ? 'p-purr' : 'p-meow', { vol: .7 }); if (h && !soft) puppet?.voice(() => h.level()); else if (!h) puppet?.talk(700);
}

let last = null, who = 'm';
export function petsCard(c, g) {
  const p = c.kitchen?.enabled && c.kitchen.pet; if (!p) return ''; const pct = p.to == null ? 100 : Math.round(((p.love - p.from) / (p.to - p.from)) * 100);
  const lead = p.pets.find((x) => x.key === p.lead) || p.pets[0]; const other = p.pets.find((x) => x !== lead);
  return `<section class="pc" aria-labelledby="pcT" data-mood="${p.mood}">
    <div class="pc-sc"><i class="win" aria-hidden="true"></i><i class="rug" aria-hidden="true"></i>
      <button type="button" class="pc-p l" data-pet="luna"></button><button type="button" class="pc-p b" data-pet="bunduq"></button></div>
    <div class="pc-tx"><h2 id="pcT">لونا وبندق</h2><p>${esc(lead.line)} ${esc(other.line)}</p>
      <div class="pc-f"><span><b>${esc(p.levelName)}</b><small>${p.to == null ? 'أعلى مستوى، تعلموا كل الحركات' : `باقي ${daysLeft(p.to - p.love)} ويتعلمون: ${esc(p.nextTrick)}`}</small></span><i style="--v:${pct}%"></i></div>
      <button type="button" class="btn pc-c" id="petCare"${p.cared ? ' disabled' : ''}>${p.cared ? `${g('مسحت', 'مسحتي')} عليهم اليوم، ${g('ارجع', 'ارجعي')} باچر` : `${g('امسح', 'امسحي')} على راسهم`}</button>
      <small class="pc-n">الصداقة تكبر بالزيارة واللعب ومسحة كل يوم.</small></div></section>`;
}

export async function updatePets(c) {
  const p = c.kitchen?.enabled ? c.kitchen.pet : null; last = p; who = c.gender; const spot = $('[data-pet="home"]'); if (spot) spot.hidden = !p; if (!p) return;
  await Promise.all([put('home', p.pets.find((x) => x.key === p.lead)), put('luna', p.pets[0]), put('bunduq', p.pets[1])]);
}

export function petsClicks(root, ctx) {
  root.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-pet]'); const care = e.target.closest('#petCare'); if (!b && !care) return; unlock();
    if (b) { const s = live[b.dataset.pet]; const asleep = s?.puppet?.rig?.asleep; hearts(b, asleep ? 2 : 4); voice(b.dataset.key, s?.puppet, asleep); s?.puppet?.act(rnd(last?.acts || ['wave'])); return; }
    care.disabled = true;
    try {
      const was = last?.level; const r = await api(`/card/${encodeURIComponent(ctx.token)}/pets`, { method: 'POST', body: {} }); ctx.refresh(r.card);
      for (const k of ['luna', 'bunduq']) { const x = $(`[data-pet="${k}"]`); if (x) hearts(x, 6); live[k]?.puppet?.act(r.card.kitchen.pet.acts.at(-1)); } voice('luna', live.luna?.puppet, true);
      const n = r.card.kitchen.pet; toast(n.level > was ? `صرتوا «${n.levelName}»! لونا وبندق تعلموا: ${n.trick}` : n.to == null ? 'فرحوا بالمسحة هواي' : 'فرحوا بالمسحة، وصداقتكم كبرت نقطة', 'ok');
      const t = $('#pcT'); t?.setAttribute('tabindex', '-1'); t?.focus({ preventScroll: true });
    } catch (err) { care.disabled = false; toast(err.message, 'err'); }
  });
}

// مفاجأة باللعبة: لونا أو بندق يطلعون عالكاونتر، ومسحة وحدة تزيد وقت الجولة. إذا ما انتبهلهم، يروحون لوحدهم
const SURPRISE = {
  luna: { stage: 1, call: (g) => g('مسحة وحدة وأخليك تكمّل!', 'مسحة وحدة وأخليچ تكمّلين!'), why: 'لونا رضت' },
  bunduq: { stage: 1, call: (g) => g('لگيت شي ضايع! تاخذه؟', 'لگيت شي ضايع! تاخذينه؟'), why: 'بندق ساعدك' },
};
export function petInKitchen(box, { g, key, onTap }) {
  const S = SURPRISE[key]; const b = document.createElement('button'); b.type = 'button'; b.className = `kpet ${key}`; b.setAttribute('aria-label', `${key === 'luna' ? 'لونا' : 'بندق'}: ${S.call(g)}`);
  b.innerHTML = `<span class="kpet-b">${esc(S.call(g))}</span><img src="${still({ key, stage: S.stage })}" alt="">`; box.append(b);
  let gone = false; const leave = (happy) => { if (gone) return; gone = true; b.disabled = true; b.classList.add(happy ? 'yay' : 'bye'); setTimeout(() => b.remove(), happy ? 1100 : 600); };
  voice(key, null, false); const t = setTimeout(() => leave(false), 5200);
  b.addEventListener('click', (e) => { e.stopPropagation(); if (gone) return; clearTimeout(t); unlock(); hearts(b, 7); voice(key, null, key === 'luna'); leave(true); onTap(key === 'bunduq' ? g('بندق ساعدك', 'بندق ساعدچ') : S.why); });
}
