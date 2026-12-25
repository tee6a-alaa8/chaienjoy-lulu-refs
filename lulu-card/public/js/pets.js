// لونا وبندق: حيوانات العائلة. واحد منهم يوگف يم الشخصية كل يوم، والاثنين بكارتهم الخاص ومسحة اليوم
import { $, api, esc, gx, toast } from './common.js';
import { createPuppet, stillPic } from './puppet.js';
import { calmDown } from './pace.js';
import { createFilm, filmOk, filmStill } from './film.js';
import { play, unlock, soundOn, preload } from './sound.js';

const live = {}; // المكان ← { cv, puppet, id }. اللوحة تبقى نفسها حتى لو الصفحة انرسمت من جديد
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
let awake = 0; let playing = false; // إذا لعب وياهم وهم نايمين، يصحون شوية
const asleepStage = (p) => (p.key === 'luna' ? 2 : 3) === p.stage;
const nowOf = (p) => (asleepStage(p) && Date.now() < awake ? { ...p, stage: 1 } : p);
const still = (p) => `img/live/${p.key}-${p.stage}.webp`;
const rnd = (a) => a[Math.floor(Math.random() * a.length)];
const daysLeft = (n) => (n === 1 ? 'نقطة صداقة وحدة' : n === 2 ? 'نقطتين صداقة' : `${n} ${n <= 10 ? 'نقاط' : 'نقطة'} صداقة`);

export function hearts(box, n = 5) {
  if (calm()) return;
  for (let i = 0; i < n; i++) { const h = document.createElement('span'); h.className = 'hs-heart'; h.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 20.500S3.500 15.400 3.500 9.300A4.600 4.600 0 0 1 12 7a4.600 4.600 0 0 1 8.500 2.300c0 6.100-8.500 11.200-8.500 11.200z"/></svg>'; h.style.left = `${26 + Math.random() * 48}%`; h.style.animationDelay = `${i * 70}ms`; box.append(h); setTimeout(() => h.remove(), 1900); }
}

// صورتهم تطلع فوراً، والمجسّم الحي يتجهز لما يقرب منهم الزبون، مو كلهم وقت فتح الصفحة
const wants = new Map(); const near = 'IntersectionObserver' in window ? new IntersectionObserver((l) => l.forEach((e) => { const f = e.isIntersecting && wants.get(e.target); if (f) { near.unobserve(e.target); wants.delete(e.target); f(); } }), { rootMargin: '500px 0px' }) : null;
const reach = (box) => new Promise((ok) => { if (!near) return ok(); wants.set(box, ok); near.observe(box); });
// الصاحي يتحرك حركة حقيقية (فيلم)، والنايم مجسّم يتنفس. وإذا الجهاز ما يفتح الفيلم مرة، نبقى على المجسّم
let noFilm = false; const asFilm = (p) => !noFilm && !asleepStage(p) && filmOk(p.key);
const face = (p) => (asFilm(p) ? filmStill(p.key) : stillPic(p.key, p.stage));
// كل حركة: [المقطع، من ثانية لثانية]. الأسماء القديمة (hop وwave وغيرها) تتحول لأقرب حركة حقيقية
const MOVES = {
  luna: { ball: ['ball'], roll: ['ball', { from: 1.375 }], dance: ['dance'], step: ['dance', { to: 2.5 }], berry: ['berry'], cup: ['cup'], laugh: 'roll', tickle: 'roll', pounce: 'roll', wow: 'roll', munch: 'berry' },
  bunduq: { ball: ['ball'], cheer: ['dance', { to: 1.6 }], dance: ['dance'], step: ['dance', { to: 2.5 }], giggle: ['laugh', { to: 2.6 }], laugh: ['laugh'], tickle: 'giggle', pounce: 'cheer', wow: 'cheer', hop: 'cheer', munch: 'cheer' },
};
function acting(f) {
  const M = MOVES[f.key]; const act = (n, now, more) => { if (f.busy && !now) return Promise.resolve(false); let m = M[n] || M.step; if (typeof m === 'string') m = M[m]; return f.act(m[0], { ...m[1], ...more }).catch(() => false); };
  return { film: true, rig: { asleep: false }, act, warm: f.warm, destroy: f.destroy, look() {}, voice() {}, mood() {}, get busy() { return f.busy; } };
}
const WARM = { home: { luna: ['ball'], bunduq: ['dance'] }, card: { luna: ['ball', 'dance', 'berry', 'cup'], bunduq: ['ball', 'dance', 'laugh'] } };
async function put(slot, p0) {
  const p = nowOf(p0);
  const box = $(`[data-pet="${slot}"]`); if (!box) return; const film = asFilm(p); const id = film ? `${p.key}-film` : `${p.key}-${p.stage}`; let s = (live[slot] ||= {});
  if (s.puppet && s.id !== id && (s.puppet.film || film)) { s.puppet.destroy(); s = live[slot] = {}; box.innerHTML = face(p); }
  box.dataset.key = p.key; box.dataset.stage = p.stage; box.setAttribute('aria-label', `${p.name}: ${gx(who)('العب', 'العبي')} ${p.key === 'luna' ? 'وياها' : 'وياه'}`);
  if (s.cv && s.puppet) { if (s.cv.parentNode !== box) box.replaceChildren(s.cv); if (s.id !== id) { s.id = id; await s.puppet.set({ key: p.key, stage: p.stage }).catch(() => flat(slot, p)); } return; }
  if (!box.firstChild) box.innerHTML = face(p);
  if (s.busy) { if (s.box !== box) { s.box = box; if (near) { near.observe(box); wants.set(box, s.go); } } s.next = p0; return; }
  s.busy = true; s.box = box; await new Promise((ok) => { s.go = ok; reach(box).then(ok); }); await calmDown(); const cv = document.createElement('canvas'); cv.style.cssText = 'position:absolute;opacity:0'; (s.box.isConnected ? s.box : $(`[data-pet="${slot}"]`))?.append(cv);
  try {
    if (film) { const f = await createFilm(cv, p.key); s.puppet = acting(f); calmDown().then(() => f.warm(WARM[slot === 'home' ? 'home' : 'card'][p.key])); } else s.puppet = await createPuppet(cv, { key: p.key, stage: p.stage });
    s.cv = cv; s.id = id; cv.addEventListener('puppetlost', () => flat(slot, p)); cv.style.cssText = ''; $(`[data-pet="${slot}"]`)?.replaceChildren(cv);
  } catch { if (film) { noFilm = true; s.next = p0; } else flat(slot, p); }
  s.busy = false; if (s.next) { const q = s.next; s.next = null; if (live[slot] === s) put(slot, q); }
}
function flat(slot, p) { live[slot]?.puppet?.destroy(); live[slot] = {}; const box = $(`[data-pet="${slot}"]`); if (box) box.innerHTML = `<img src="${still(p)}" alt="">`; }

// صوت خفيف: لونا تموّي أو تگرگر، وبندق يصفّر
async function voice(key, puppet, soft) {
  if (!soundOn()) return; const h = await play(soft && key === 'luna' ? 'p-purr' : rnd(key === 'bunduq' ? ['p-otter', 'p-chirp', 'p-squeaks'] : ['p-meow', 'p-mews', 'p-meow']), { vol: .7, rate: .94 + Math.random() * .14 }); if (h && !soft) puppet?.voice(() => h.level());
}

let last = null, who = 'm';
const GAMES = [
  { k: 'ball', m: 'ارمي الكرة', f: 'ارمي الكرة', pic: '<img src="img/live/toy-ball.webp" alt="">' },
  { k: 'treat', m: 'انطيهم فراولة', f: 'انطيهم فراولة', pic: '<img src="img/live/toy-treat.webp" alt="">' },
  { k: 'tickle', m: 'دغدغهم', f: 'دغدغيهم', pic: '<img src="img/stickers/luna-laugh.webp" alt="">' },
  { k: 'dance', m: 'رگّصهم', f: 'رگّصيهم', pic: '<img src="img/stickers/bunduq-hello.webp" alt="">' },
  { k: 'peek', m: 'وين لونا؟', f: 'وين لونا؟', pic: '<img src="img/stickers/luna-joy.webp" alt="">' },
];
const PLAY_I = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.500 5.700v12.600a1 1 0 0 0 1.500.900l10-6.300a1 1 0 0 0 0-1.700L10 4.800a1 1 0 0 0-1.500.900z"/></svg>';
const LOCK_I = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10V8a5 5 0 0 1 10 0v2h.500A1.500 1.500 0 0 1 19 11.500v7a1.500 1.500 0 0 1-1.500 1.500h-11A1.500 1.500 0 0 1 5 18.500v-7A1.500 1.500 0 0 1 6.500 10zm2 0h6V8a3 3 0 0 0-6 0z"/></svg>';
// لحظة اليوم أول، بعدها المفتوحة، وبعدها المقفولة
const clipsOf = (p) => [...(p.clips || [])].sort((a, b) => (b.key === p.clip) - (a.key === p.clip) || b.open - a.open);
export function petsCard(c, g) {
  const p = c.kitchen?.enabled && c.kitchen.pet; if (!p) return ''; const pct = p.to == null ? 100 : Math.max(4, Math.round(((p.love - p.from) / (p.to - p.from)) * 100));
  const lead = p.pets.find((x) => x.key === p.lead) || p.pets[0]; const other = p.pets.find((x) => x !== lead);
  return `<section class="pc" aria-labelledby="pcT" data-mood="${p.mood}">
    <div class="pc-sc"><i class="win" aria-hidden="true"></i><i class="rug" aria-hidden="true"></i>
      <button type="button" class="pc-p l" data-pet="luna"></button><button type="button" class="pc-p b" data-pet="bunduq"></button><p class="pc-say" id="pcSay" role="status"></p></div>
    <div class="pc-go" role="group" aria-label="${g('العب', 'العبي')} ويا لونا وبندق">${GAMES.map((x) => `<button type="button" data-toy="${x.k}">${x.pic}<span>${g(x.m, x.f)}</span></button>`).join('')}</div>
    <div class="pc-tx"><h2 id="pcT">لونا وبندق</h2><p>${esc(lead.line)} ${esc(other.line)}</p>
      <div class="pc-f"><span><b>${esc(p.levelName)}</b><small>${p.to == null ? 'أعلى مستوى، تعلموا كل الحركات' : `باقي ${daysLeft(p.to - p.love)} ويتعلمون: ${esc(p.nextTrick)}`}</small></span><i style="--v:${pct}%"></i></div>
      <button type="button" class="btn pc-c" id="petCare"${p.cared ? ' disabled' : ''}>${p.cared ? `${g('مسحت', 'مسحتي')} عليهم اليوم، ${g('ارجع', 'ارجعي')} باچر` : `${g('امسح', 'امسحي')} على راسهم`}</button>
      <small class="pc-n">الصداقة تكبر بالزيارة واللعب ومسحة كل يوم.</small></div>
    <div class="pc-cl"><h3>لحظات لونا وبندق</h3><div class="pc-row">${clipsOf(p).map((x) => `<button type="button" data-clip="${x.key}"${x.open ? '' : ' class="no"'} aria-label="${esc(x.name)}${x.open ? '' : `، تنفتح بعد ${daysLeft(x.left)}`}"><img src="clips/${x.key}.webp" alt="" loading="lazy">${x.open ? PLAY_I : LOCK_I}${x.key === p.clip ? '<em>لحظة اليوم</em>' : ''}<span>${x.open ? esc(x.name) : `باقي ${daysLeft(x.left)}`}</span></button>`).join('')}</div></div></section>`;
}

export async function updatePets(c) {
  const p = c.kitchen?.enabled ? c.kitchen.pet : null; last = p; who = c.gender; const spot = $('[data-pet="home"]'); if (spot) spot.hidden = !p; if (!p) return;
  await Promise.all([put('home', p.pets.find((x) => x.key === p.lead)), put('luna', p.pets[0]), put('bunduq', p.pets[1])]);
}

export function petsClicks(root, ctx) {
  root.addEventListener('click', async (e) => {
    const toy = e.target.closest('[data-toy]'); const clip = e.target.closest('[data-clip]');
    if (toy) { unlock(); return playWith(toy.dataset.toy); }
    if (clip) { unlock(); return openClip(clip.dataset.clip, clip); }
    const b = e.target.closest('[data-pet]'); const care = e.target.closest('#petCare'); if (!b && !care) return; unlock();
    if (b) { const s = live[b.dataset.pet]; const asleep = s?.puppet?.rig?.asleep; hearts(b, asleep ? 2 : 4); voice(b.dataset.key, s?.puppet, asleep); s?.puppet?.act(rnd(s.puppet.film ? FREE[b.dataset.key] : [...(last?.acts || ['wave']), 'laugh', 'tickle'])); return; }
    care.disabled = true;
    try {
      const was = last?.level; const had = (last?.clips || []).filter((x) => x.open).length; const r = await api(`/card/${encodeURIComponent(ctx.token)}/pets`, { method: 'POST', body: {} }); ctx.refresh(r.card);
      for (const k of ['luna', 'bunduq']) { const x = $(`[data-pet="${k}"]`); if (x) hearts(x, 6); const u = live[k]?.puppet; if (u?.film) u.act('dance', true); else u?.act(r.card.kitchen.pet.acts.at(-1)); } voice('luna', live.luna?.puppet, true);
      const n = r.card.kitchen.pet; const fresh = n.clips.filter((x) => x.open)[had]; toast(fresh ? `انفتحت لحظة جديدة: «${fresh.name}»` : n.level > was ? `صرتوا «${n.levelName}»! لونا وبندق تعلموا: ${n.trick}` : n.to == null ? 'فرحوا بالمسحة هواي' : 'فرحوا بالمسحة، وصداقتكم كبرت نقطة', 'ok');
      const t = $('#pcT'); t?.setAttribute('tabindex', '-1'); t?.focus({ preventScroll: true });
    } catch (err) { care.disabled = false; toast(err.message, 'err'); }
  });
}

// ---------- نلعب وياهم ----------
const SAY = {
  ball: ['لونا: تسديدة قوية!', 'بندق: أني حارس المرمى!', 'لونا: مرة ثانية، مرة ثانية!', 'بندق: هاي چانت بوبل لو كرة؟'],
  treat: { luna: ['لونا: يمّي! أكو بعد؟', 'لونا: هاي أطيب من السمچ!'], bunduq: ['بندق: هاي حصتي أني!', 'بندق: أخبيلي وحدة لباچر!'], film: ['لونا: هاي تاج لو فراولة؟', 'بندق: وأني؟ خلّيلي وحدة!', 'لونا: ذبّها، أني حاضرة!'] },
  dance: ['لونا: شوفوا هاي الحركة!', 'بندق: هاي رگصتي أني!', 'لونا: واحد، اثنين، ولفّة!'],
  peek: ['بندق: وين راحت لونا؟', 'بندق: لونا؟ وين ضميتي روحچ؟'],
  tickle: ['بندق: كافي كافي، بطني!', 'لونا: لا مو يم الأذن!', 'بندق: أكدر أتحمل… لا ما أكدر!'],
  wake: ['لونا: ها؟ منو صحّاني؟', 'بندق: خمس دقايق بعد…'],
};
let sayT = 0; const tellPets = (t, side = false) => { const e = $('#pcSay'); if (!e) return; e.classList.toggle('r', side); e.textContent = t; e.classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => $('#pcSay')?.classList.remove('on'), 2600); };
const pup = (k) => live[k]?.puppet;
// شنو يسوون من كيفهم أو من تلمسهم
const FREE = { luna: ['roll', 'roll', 'step', 'dance'], bunduq: ['cheer', 'step', 'giggle', 'dance'] };
// كل لعبة مشهد كامل: الاثنين سوة بنفس اللحظة، والصوت يبدي ويا أول لقطة. [ملي ثانية، الصوت، القوة]
const SCENES = {
  ball: { acts: ['ball', 'ball'], snd: [[0, 'p-bounce', .8], [1180, 'p-boing', .6], [1750, 'p-bounce', .7], [2350, 'p-giggle', .75]] },
  treat: { acts: ['berry', 'ball'], snd: [[0, 'p-mews', .7], [1270, 'p-boing', .6], [1650, 'p-squeaks', .6]] },
  tickle: { acts: ['roll', 'giggle'], snd: [[0, 'p-giggle', .8], [420, 'p-squeaks', .6]] },
  dance: { acts: ['dance', 'dance'], snd: [[0, 'p-chirp', .7], [1250, 'p-mews', .6], [2600, 'p-squeaks', .55], [3900, 'p-meow', .6]] },
  peek: { acts: ['cup', 'laugh'], snd: [[120, 'p-slurp', .5], [1040, 'p-boing', .8], [1420, 'p-giggle', .75], [3100, 'p-meow', .6]] },
};
async function scene(k, sc) {
  const S = SCENES[k]; const box = sc.getBoundingClientRect(); const at = (s, x, y) => { const r = $(`[data-pet="${s}"]`).getBoundingClientRect(); return [r.left - box.left + r.width * x - 18, r.top - box.top + r.height * y]; };
  const toy = (src) => { const e = document.createElement('img'); e.className = 'toy'; e.alt = ''; e.src = `img/live/toy-${src}.webp`; sc.append(e); return e; };
  const ready = Promise.all([pup('luna').warm([MOVES.luna[S.acts[0]][0]]), pup('bunduq').warm([MOVES.bunduq[S.acts[1]][0]])]);
  tellPets(rnd(k === 'treat' ? SAY.treat.film : SAY[k]), k === 'peek');
  if (k === 'ball') { const e = toy('ball'); play('p-bounce', { vol: .7 }); await Promise.all([toss(e, [box.width / 2 - 18, box.height + 12], at('luna', .72, .5), { ms: 460, up: 46, spin: 420 }), ready]); e.remove(); } else await ready;
  const start = () => { for (const [ms, n, vol] of S.snd) setTimeout(() => play(n, { vol }), ms);
    if (k === 'treat') { const e = toy('treat'); const L = pup('luna'); /* الرمية تمشي على ساعة المقطع نفسه، فتوصل راسها بنفس اللقطة حتى لو تأخر الجهاز */ toss(e, at('luna', 1.5, -.75), at('luna', .47, .1), { ms: 700, up: 26, spin: 300, to: .92, clock: () => (L.now === null ? 1e9 : L.now * 1000 - 560) }).then(() => e.remove()); }
    if (k === 'peek') setTimeout(() => tellPets('لونا: بُوو! لگيتوني؟', true), 1100); };
  await Promise.all([pup('luna')?.act(S.acts[0], true, { start }), pup('bunduq')?.act(S.acts[1], true)]); for (const s of ['luna', 'bunduq']) { const b = $(`[data-pet="${s}"]`); if (b) hearts(b, 4); }
}
// ترمي شي بالمشهد من نقطة لنقطة بقوس
function toss(el, a, b, { ms = 620, up = 78, spin = 360, from = 1, to = 1, clock = null } = {}) {
  return new Promise((ok) => {
    const t0 = performance.now(); const f = (now) => {
      const ran = clock ? clock() : now - t0; const t = Math.max(0, Math.min(1, ran / ms)); if (clock) el.style.visibility = ran < 0 ? 'hidden' : ''; const x = a[0] + (b[0] - a[0]) * t; const y = a[1] + (b[1] - a[1]) * t - 4 * up * t * (1 - t);
      el.style.transform = `translate(${x}px,${y}px) rotate(${spin * t}deg) scale(${from + (to - from) * t})`; if (t < 1 && el.isConnected) requestAnimationFrame(f); else ok();
    }; requestAnimationFrame(f);
  });
}
let turn = 0;
async function playWith(k) {
  const sc = $('.pc-sc'); if (!sc || playing || !last) return; playing = true; preload(['p-bounce', 'p-giggle', 'p-munch', 'p-squeaks', 'p-boing', 'p-mews']);
  try {
    if (last.pets.some((x) => asleepStage(x)) && Date.now() > awake) { awake = Date.now() + 40000; play('p-yawn', { vol: .7 }); tellPets(rnd(SAY.wake)); await Promise.all(['luna', 'bunduq'].map((s, i) => put(s, last.pets[i]))); await wait(900); } else if (awake) awake = Date.now() + 40000;
    if (['luna', 'bunduq'].every((s) => pup(s)?.film)) return await scene(k, sc);
    if (k === 'dance' || k === 'peek') { tellPets(k === 'peek' ? 'لونا: بُوو! أني هنا!' : rnd(SAY.dance)); play('p-giggle', { vol: .7 }); for (const s of ['luna', 'bunduq']) { pup(s)?.act(k === 'peek' ? 'wow' : 'dance'); hearts($(`[data-pet="${s}"]`), 4); } return await wait(2400); }
    const box = sc.getBoundingClientRect(); const spot = (s) => { const r = $(`[data-pet="${s}"]`).getBoundingClientRect(); return [r.left - box.left + r.width / 2 - 17, r.top - box.top + r.height * .38]; };
    const L = spot('luna'), B = spot('bunduq'); const el = document.createElement('img'); el.className = 'toy'; el.alt = '';
    if (k === 'tickle') {
      tellPets(rnd(SAY.tickle)); play('p-giggle', { vol: .8 }); setTimeout(() => play('p-squeaks', { vol: .6 }), 380);
      for (const s of ['luna', 'bunduq']) { pup(s)?.act('tickle'); hearts($(`[data-pet="${s}"]`), 4); } await wait(1500); return;
    }
    if (k === 'treat') {
      const s = turn++ % 2 ? 'bunduq' : 'luna'; const o = s === 'luna' ? 'bunduq' : 'luna'; const at = s === 'luna' ? L : B; el.src = 'img/live/toy-treat.webp';
      for (const x of ['luna', 'bunduq']) pup(x)?.look(s === 'luna' ? .8 : -.8, -.9, 1100); pup(o)?.act('wow');
      if (!calm()) { sc.append(el); await toss(el, [at[0] + (s === 'luna' ? 70 : -70), -40], [at[0], at[1] + 6], { ms: 760, up: 16, spin: 260, to: .5 }); el.remove(); }
      play('p-munch', { vol: .85 }); pup(s)?.act('munch'); hearts($(`[data-pet="${s}"]`), 5); tellPets(rnd(SAY.treat[s])); await wait(700); pup(o)?.act('sad'); await wait(900); return;
    }
    el.src = 'img/live/toy-ball.webp'; if (calm()) { play('p-bounce'); tellPets(rnd(SAY.ball)); return; }
    let side = turn++ % 2; const at = [L, B]; const nm = ['luna', 'bunduq']; sc.append(el); let from = [box.width / 2 - 17, box.height + 10];
    for (let i = 0; i < 5; i++) {
      const s = nm[side]; const to = at[side]; pup(s)?.look(side ? .7 : -.7, -.8, 500); pup(nm[1 - side])?.look(side ? -.8 : .8, -.2, 700);
      setTimeout(() => pup(s)?.act('pounce'), 220); await toss(el, from, to, { ms: 560 + (i === 4 ? 120 : 0), up: 58 + (i % 2) * 22, spin: side ? -420 : 420 }); play('p-bounce', { vol: .8, rate: .92 + i * .06 }); from = to; side = 1 - side; if (i === 1) tellPets(rnd(SAY.ball));
    }
    const miss = nm[side]; await toss(el, from, [side ? -60 : box.width + 30, box.height - 60], { ms: 620, up: 40, spin: 700 }); el.remove(); play('p-boing', { vol: .7 }); pup(miss)?.act('wow'); await wait(260); play('p-giggle', { vol: .75 }); pup(nm[1 - side])?.act('laugh'); hearts($(`[data-pet="${nm[1 - side]}"]`), 5); await wait(500);
  } finally { document.querySelectorAll('.pc-sc .toy').forEach((x) => x.remove()); playing = false; }
}
// كل شوية يسوون شي من كيفهم: يباوعون على بعض وينطون
setInterval(() => {
  if (document.hidden || playing || calm() || !last) return; const k = rnd(['home', 'luna', 'bunduq']); const p = pup(k); if (!p) return;
  if (p.film) { p.act(rnd(FREE[k === 'home' ? $('[data-pet="home"]')?.dataset.key || 'luna' : k])); return; }
  if (k !== 'home') { p.look(k === 'luna' ? -.9 : .9, 0, 1500); pup(k === 'luna' ? 'bunduq' : 'luna')?.look(k === 'luna' ? .9 : -.9, 0, 1700); } setTimeout(() => p.act(rnd(['hop', 'nod', 'wave', 'laugh', 'pounce'])), 450);
}, 9500);

// ---------- لحظة فيديو ----------
function openClip(key, from) {
  const c = last?.clips?.find((x) => x.key === key); if (!c) return; const g = gx(who);
  if (!c.open) { from?.animate?.([{ transform: 'translateX(5px)' }, { transform: 'translateX(-5px)' }, { transform: 'none' }], 220); toast(`«${c.name}» تنفتح بعد ${daysLeft(c.left)}. ${g('العب وامسح', 'العبي وامسحي')} على راسهم كل يوم.`); return; }
  const d = document.createElement('dialog'); d.className = 'pc-v'; d.setAttribute('aria-label', c.name); const open = last.clips.filter((x) => x.open); const nx = open[(open.findIndex((x) => x.key === key) + 1) % open.length];
  d.innerHTML = `<video src="clips/${key}.mp4" poster="clips/${key}.webp" playsinline preload="auto" style="background:#2A110A url(clips/${key}.webp) center/cover"></video><div class="b"><h2>${esc(c.name)}</h2><button type="button" class="x" data-v="close" aria-label="سد">✕</button></div>
    <div class="r"><button type="button" class="btn" data-v="again">${g('شوفها', 'شوفيها')} مرة ثانية</button>${nx.key === key ? '' : `<button type="button" class="btn ghost" data-v="next">${esc(nx.name)}</button>`}<button type="button" class="btn ghost" data-v="share">${g('شاركها', 'شاركيها')}</button></div>`;
  document.body.append(d); const v = $('video', d); v.muted = !soundOn(); const go = () => { v.currentTime = 0; v.play().catch(() => { v.muted = true; v.play().catch(() => { v.controls = true; }); }); };
  let blob = null; const file = async () => (blob ||= await fetch(`clips/${key}.mp4`).then((r) => { if (!r.ok) throw new Error('clip'); return r.blob(); }));
  v.addEventListener('error', async () => { if (v.dataset.b) return; v.dataset.b = 1; try { v.src = URL.createObjectURL(new Blob([await file()], { type: 'video/mp4' })); go(); } catch { toast(`ما ${g('كدرت', 'كدرت')} أفتح المقطع. ${g('تأكد', 'تأكدي')} من الإنترنت`, 'err'); } });
  d.addEventListener('close', () => { v.pause(); d.remove(); from?.isConnected && from.focus({ preventScroll: true }); });
  d.addEventListener('click', async (e) => {
    if (e.target === d) return d.close(); const a = e.target.closest('[data-v]')?.dataset.v; if (!a) return; if (a === 'close') return d.close(); if (a === 'again') return go(); if (a === 'next') { d.close(); return openClip(nx.key, from); }
    const text = `لونا وبندق بـ CHA i ENJOY: ${c.name}`; try { const f = new File([await file()], `cha-i-enjoy-${key}.mp4`, { type: 'video/mp4' }); if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f], text }); else { const l = document.createElement('a'); l.href = URL.createObjectURL(f); l.download = f.name; l.click(); toast('انحفظ المقطع بالجهاز', 'ok'); } } catch (err) { if (err.name !== 'AbortError') toast('ما اشتغلت المشاركة، نجرب بعد شوية', 'err'); }
  });
  d.showModal(); $('[data-v="again"]', d).focus({ preventScroll: true }); if (!calm()) go(); else v.controls = true;
}

// مفاجأة باللعبة: لونا أو بندق يطلعون عالكاونتر، ومسحة وحدة تزيد وقت الجولة. إذا ما انتبهلهم، يروحون لوحدهم
const SURPRISE = {
  luna: { stage: 1, call: (g) => g('مسحة وحدة وأخليك تكمّل!', 'مسحة وحدة وأخليچ تكمّلين!'), why: 'لونا رضت' },
  bunduq: { stage: 1, call: (g) => g('لگيت شي ضايع! تاخذه؟', 'لگيت شي ضايع! تاخذينه؟'), why: 'بندق ساعدك' },
};
// off(): يختفي فوراً لما تنفتح خطوة بيها أزرار من تحت، حتى ما يغطي شي. onGone: خلصت زيارته (انضغط أو راح وحده)
// الضيف يتجهز وقت بداية الجولة (مو بنص اللعب)، حتى يطلع عالكاونتر بحركته الحقيقية بلا أي توقف
export function readyPet(key) {
  const s = { key, film: null, off: false }; if (!filmOk(key) || noFilm) return s;
  const cv = document.createElement('canvas'); const n = key === 'luna' ? 'cup' : 'dance';
  createFilm(cv, key).then(async (f) => { await f.warm([n]); if (s.off) f.destroy(); else { cv.addEventListener('puppetlost', () => { s.film = null; }); s.cv = cv; s.act = n; s.film = f; } }).catch(() => {});
  s.drop = () => { s.off = true; s.film?.destroy(); s.film = null; }; return s;
}
export function petInKitchen(box, { g, key, onTap, onGone, ready = null }) {
  const S = SURPRISE[key]; const b = document.createElement('button'); b.type = 'button'; b.className = `kpet ${key}`; b.setAttribute('aria-label', `${key === 'luna' ? 'لونا' : 'بندق'}: ${S.call(g)}`);
  b.innerHTML = `<span class="kpet-b">${esc(S.call(g))}</span>${ready?.film ? '<span class="kf"></span>' : `<img src="${still({ key, stage: S.stage })}" alt="">`}`; box.append(b);
  if (ready?.film) { $('.kf', b).append(ready.cv); ready.film.act(ready.act, { from: key === 'luna' ? .55 : 0 }).catch(() => {}); }
  let gone = false; const leave = (happy) => { if (gone) return; gone = true; b.disabled = true; b.classList.add(happy ? 'yay' : 'bye'); setTimeout(() => b.remove(), happy ? 1100 : 600); onGone?.(); };
  voice(key, null, false); const t = setTimeout(() => leave(false), 5200);
  b.addEventListener('click', (e) => { e.stopPropagation(); if (gone) return; clearTimeout(t); unlock(); hearts(b, 7); voice(key, null, key === 'luna'); leave(true); onTap(key === 'bunduq' ? g('بندق ساعدك', 'بندق ساعدچ') : S.why); });
  return { off() { gone = true; clearTimeout(t); b.disabled = true; b.classList.add('off'); setTimeout(() => b.remove(), 200); } };
}
