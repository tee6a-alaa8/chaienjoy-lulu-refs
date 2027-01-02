// مطبخ لولو: لعبة تحضير المشروب. القواعد بـ /shared/kitchen.js والنتيجة يحسبها السيرفر
import { $, $$, api, esc, gx, confetti, fullCharImg, charImg } from './common.js';
import { DRINKS, INGREDIENTS, CATEGORIES, MOVES, drinkById, stepsOf, amountSteps, accuracy, scoreRound, ingName, callName, ROUND_MS, hash, GUESTS, levelOf, starsNeeded, unlockOrder, minMs } from '/shared/kitchen.js';
import { genderize } from '/shared/program.js';
import { posName } from '/shared/league.js';
import { createStage, stageArt, inTub } from './kitchen-stage.js';
import { drawCup, fullLayers, loadCup, art, HEARTS } from './cup.js';
import { pointsMoment } from './points-moment.js';
import { petInKitchen, readyPet } from './pets.js';
import { createPuppet } from './puppet.js';
import { createLiving, asFilm } from './living.js';
import { unlock, play as snd, say, blip, preload, warm, soundOn, setSound } from './sound.js';

const params = new URLSearchParams(location.search); const token = params.get('t') || '';
const ui = $('#ui'); const root = $('#k'); const stage = createStage($('#stage'), { flat: params.has('flat') });
let st = null, card = null, brand = {}, g = gx('m'), run = null, puppet = null, chosen = null, duel = null, visit = 0, born = 0, loop = null, holdKey = false;
const cardUrl = () => `/card.html?t=${encodeURIComponent(token)}`; const crewUrl = () => `/shilla.html?t=${encodeURIComponent(token)}&tab=chat`;
// اللي جاي من تحدي يرجع لشلّته، والباقي للكارت
const toCrew = () => Boolean(duel || run?.duel); const outText = () => (toCrew() ? 'رجوع للشلّة' : 'رجوع للكارت');
const seen = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* تصفح خاص */ } } };
const buzz = (n) => { try { navigator.vibrate?.(n); } catch { /* ما مدعوم */ } };
const tell = (t) => { $('#live').textContent = t; };
const after = (ms, fn) => { const v = visit; setTimeout(() => { if (v === visit) fn(); }, ms); };
const pts = (n) => (n === 1 ? 'نقطة' : n === 2 ? 'نقطتين' : n <= 10 ? `${n} نقاط` : `${n} نقطة`);
const deg = (n) => (n === 1 ? 'درجة وحدة' : n === 2 ? 'درجتين' : n <= 10 ? `${n} درجات` : `${n} درجة`);
const SEC = ROUND_MS / 1000;
const starsN = (n) => (n === 1 ? 'نجمة' : n === 2 ? 'نجمتين' : n <= 10 ? `${n} نجوم` : `${n} نجمة`);
const dayName = (ymd) => new Intl.DateTimeFormat('ar-IQ-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${ymd}T12:00:00Z`));
const thumb = (id) => `img/kitchen/d-${id}.webp`;
const svg = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${extra}>${d}</svg>`;
const I = {
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>'), exit: svg('<path d="M14 4H6v16h8M11 12h10M17.5 8.500L21 12l-3.500 3.500"/>'), back: svg('<path d="M9 5l7 7-7 7"/>'), next: svg('<path d="M15 5l-7 7 7 7"/>', ' style="width:18px;height:18px"'), pause: svg('<path d="M9 5v14M15 5v14"/>'), check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'), x: svg('<path d="M7 7l10 10M17 7L7 17"/>'),
  on: svg('<path d="M4 9.5v5h3.5L12 19V5L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>'), off: svg('<path d="M4 9.5v5h3.5L12 19V5L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5"/>'), clock: svg('<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 2M9.5 2.5h5"/>'),
  hand: svg('<path d="M9 11.5V5.2a1.7 1.7 0 0 1 3.4 0V11l5 .9a2.4 2.4 0 0 1 2 2.7l-.6 3.6a3.4 3.4 0 0 1-3.4 2.8h-3.2a4 4 0 0 1-3.2-1.6L5.2 15a1.6 1.6 0 0 1 2.4-2.1z"/>'), pin: svg('<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.4"/>'), share: svg('<path d="M12 15V4M8 7.500L12 3.500l4 4M5 12v7h14v-7"/>'), lock: svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  gift: svg('<path d="M4 11h16v9H4zM3 7.500h18V11H3zM12 7.500V20M12 7.500S7 7.5 7 5.200C7 2.8 11 3 12 7.500zM12 7.500s5 0 5-2.300C17 2.8 13 3 12 7.500z"/>'),
};
const star = (on) => `<svg viewBox="0 0 48 48" aria-hidden="true" class="${on ? 'in' : ''}"><defs><linearGradient id="sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE9A8"/><stop offset=".5" stop-color="#FFC246"/><stop offset="1" stop-color="#E8901A"/></linearGradient></defs><path d="M24 4.500l5.9 12.3 13.5 1.8-9.9 9.3 2.5 13.400L24 34.8 12 41.300l2.5-13.4-9.9-9.3 13.5-1.800z" fill="${on ? 'url(#sg)' : 'light-dark(#E3D3BC,#4a3220)'}" stroke="${on ? '#B96C0C' : 'light-dark(#CDB797,#6b4a30)'}" stroke-width="2" stroke-linejoin="round"/>${on ? '<path d="M24 9l4 8.6-13.5 3.9 5.5-3.700z" fill="#fff" opacity=".5"/>' : ''}</svg>`;
const starRow = (n) => `<span class="st" role="img" aria-label="${n ? starsN(n) : 'بدون نجوم'}">${[0, 1, 2].map((i) => star(i < n)).join('')}</span>`;
const soundBtn = () => `<button class="kic" data-a="sound" aria-label="الصوت" aria-pressed="${soundOn()}">${soundOn() ? I.on : I.off}</button>`;
const head = (title, sub = '', act = 'lobby') => `<header class="khead"><button class="kic" data-a="${act}" aria-label="رجوع">${I.back}</button><div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div></header>`;

// ---------- التنقل ----------
function show(html, { scene = false, page = !scene } = {}) {
  visit++; loop?.stop(); loop = null; coachOut(); guest?.drop?.(); guest = null; puppet?.destroy(); puppet = null; ui.innerHTML = `<div class="kv${page ? ' page' : ''}">${html}</div>`;
  if (scene) stage.start(); else stage.stop(); fit(true);
}
// حدود المشهد: بين التعليمات والشريط السفلي
function fit(now) {
  const y0 = root.getBoundingClientRect().top; const a = $('[data-top]', ui), b = $('.ksheet', ui); if (!b) return;
  stage.frame(a ? a.getBoundingClientRect().bottom - y0 + 8 : 70, b.hidden ? root.clientHeight : b.getBoundingClientRect().top - y0 + 6, now === true); if (b.hidden) placePicks();
}
new ResizeObserver(fit).observe(root);
// لولو واگفة ورا الميزان: تباوع عالكوب، تفرح ويا المضبوط، وتحچي بصوتها، وكلامها ينكتب بفقاعة
let coach = null, coachWait = null;
function makeCoach() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return null; if (coachWait) return coachWait;
  const gl = stage.gl(); if (!gl) return null; // تنرسم ويا المشهد نفسه، مو بلوحة ثانية: هذا كان سبب التقطيع
  const mine = (coachWait = createPuppet(null, { key: 'lulu', stage: 0, host: gl }).then((p) => { if (coachWait !== mine) return null; coach = p; if (run) stage.s.coach = p; return p; }).catch(() => { if (coachWait === mine) coachWait = null; return null; })); return mine;
}
stage.onlost = () => { coach = null; coachWait = null; stage.s.coach = null; }; stage.onback = () => { if (run) coachIn(); };
function coachIn() { makeCoach(); if (coach) stage.s.coach = coach; }
function coachOut() { stage.s.coach = null; $('.ksayb', root)?.remove(); }
const talk = (kind, act) => say('lulu', kind, coach, { act, line(t, ms) {
  if (!coach || !run || !stage.s.coach) return; $('.ksayb', root)?.remove(); const b = document.createElement('p'); b.className = 'ksayb'; b.textContent = t; const [x, y, W, q] = stage.s.coachAt || [70, root.clientHeight - 170, 90, 0]; root.append(b); const far = q < .5; b.style.left = `${Math.max(8, far ? x + W * .22 : x - b.offsetWidth / 2)}px`; b.style.top = `${Math.max($('[data-top]', ui)?.getBoundingClientRect().bottom - root.getBoundingClientRect().top + 4 || 0, far ? y - 6 : y - b.offsetHeight + 8)}px`; setTimeout(() => b.remove(), Math.max(1300, ms + 350));
} });
// ضيوف المطبخ: بزيهم الأصلي ويا حركتهم الحقيقية، وإذا الجهاز ما يشغّلها يلبسون زي المناسبات
const wear = (key) => (asFilm({ key, stage: 0 }) ? 0 : 2);
async function person(el, key, stg = 2, look = null) {
  const v = visit; el.dataset.key = key;
  try { const p = await createLiving(el, { key, stage: look?.outfit ?? stg, dye: look?.dye || null }, { lost: () => flat(el, key, stg) }); if (v !== visit) { p.destroy(); return null; } puppet = p; return p; } catch { if (v === visit) flat(el, key, stg); return null; }
}
const flat = (el, key, stg) => { el.innerHTML = `<img src="${esc(fullCharImg(key, stg))}" data-fb="${esc(charImg(key, stg))}" alt="">`; };

// ---------- الطلب ----------
// vs: التحدي اللي ضغط عليه بالضبط. إله دوره، وما ياخذ من محاولات اليوم
function lobby(id = chosen || st.daily, vs = null) {
  run = null; duel = vs; chosen = id; const d = drinkById(id); const left = st.tries.left; const isDay = !vs && id === st.daily; const guest = vs?.char || (isDay ? st.guest.key : guestFor(d));
  if (!vs && !left && !lobby.practice) return done();
  Object.assign(stage.s, { drink: null, mode: 'idle', heart: null }); const quest = (lobby.quest = questFor(d));
  const line = vs ? (vs.score == null ? `تحدي ويا ${esc(vs.name)}! أحسن نتيجة تفوز.` : `${esc(vs.name)} ${vs.gender === 'f' ? 'جابت' : 'جاب'} ${vs.score}! ${g('تكسرها؟', 'تكسريها؟')}`) : isDay ? esc(st.guest.line.replace('{drink}', callName(d))) : `${g('سوّيلي', 'سوّيلي')} ${esc(callName(d))}، ${g('أعرف إيدك', 'أعرف إيدچ')} حلوة!`;
  show(`<div class="khud"><button class="kic out" data-a="card" aria-label="${outText()}">${I.back}<span>${vs ? 'الشلّة' : 'الكارت'}</span></button>
    <div class="kpill">${vs ? `<span>${left ? 'التحدي ما ياخذ من محاولاتك' : 'التحدي ما يحتاج محاولة'}</span>`.replace('محاولاتك', g('محاولاتك', 'محاولاتچ')) : left ? `<span>${left === 1 ? 'آخر محاولة اليوم' : `${g('باقيلك', 'باقيلچ')} ${left === 2 ? 'محاولتين' : left > 10 ? `${left} محاولة` : `${left} محاولات`}`}</span>${st.tries.total > 5 ? '' : `<span class="kdots" style="margin-inline-start:auto" aria-hidden="true">${Array.from({ length: st.tries.total }, (_, i) => `<i class="${i < left ? '' : 'off'}"></i>`).join('')}</span>`}` : 'تدريب، بدون نقاط'}</div>${soundBtn()}</div>
    <div class="kbub" data-top>${line}</div>
    <div class="kduo"><img class="drk" src="${thumb(id)}" alt="${esc(callName(d))}"><button class="who" data-a="tap" aria-label="${vs ? esc(vs.name) : 'ضيف اليوم'}"></button></div>
    <section class="ksheet"><div class="krow"><h1>${esc(callName(d))} ${vs ? '<span class="ktag">تحدي</span>' : isDay ? '<span class="ktag">صنف اليوم</span>' : ''}</h1>${vs ? `<span class="klink" style="cursor:default">باقي ${hoursN(vs.hours)}</span>` : `<button class="klink" data-a="drinks">${g('غيّر', 'غيّري')} المشروب ${I.next}</button>`}</div>
      <ol class="krec">${recipe(d).map((x) => `<li${x.wide ? ' class="w"' : ''}><i style="background:${x.c}"></i>${esc(x.t)}</li>`).join('')}</ol>
      <p class="kquest">${MEDAL}<span><b>تحدي هالجولة</b>${esc(QUEST[quest].t(d))}</span><em dir="ltr">${medals()}</em></p>
      <button class="kbtn" data-a="start">${vs ? g('ابدأ التحدي', 'ابدي التحدي') : left ? g('ابدأ التحضير', 'ابدي التحضير') : g('ابدأ التدريب', 'ابدي التدريب')}</button>
      <div class="krow kmore"><button class="klink" data-a="how">شلون ألعب؟</button><button class="klink" data-a="week">الترتيب</button><button class="klink" data-a="album">الألبوم</button></div></section>`, { scene: true });
  lobby.guest = guest; person($('.who', ui), guest, wear(guest)).then((p) => { if (p) after(500, () => p.act('wave')); });
}
// مستوى المطبخ وشكد باقي للجاي، وشنو أول مشروب ينفتح
const nextDrink = () => unlockOrder().map((id) => ({ id, need: starsNeeded(id) })).find((x) => x.need > st.stars && !st.drinks.find((y) => y.id === x.id)?.open) || null;
function levelBar(L, from = st.stars) {
  const n = nextDrink(); const pct = (s) => (L.to == null ? 100 : Math.max(4, Math.min(100, ((s - L.from) / (L.to - L.from)) * 100)));
  return `<div class="klv" role="img" aria-label="${esc(genderize(L.name, card.gender))}، ${starsN(st.stars)}"><img src="img/star.webp" alt="" width="26" height="26"><div><b>${esc(genderize(L.name, card.gender))}</b><span>${n ? `${starsN(n.need - st.stars)} وينفتح ${esc(drinkById(n.id).name)}` : L.to != null ? `${starsN(L.to - st.stars)} و${g('تصير', 'تصيرين')} ${esc(genderize(L.next, card.gender))}` : 'كل المشروبات مفتوحة'}</span><u><i style="--w:${pct(from)}%" data-w="${pct(st.stars)}"></i></u></div></div>`;
}
const hoursN = (n) => (n === 1 ? 'ساعة' : n === 2 ? 'ساعتين' : n <= 10 ? `${n} ساعات` : `${n} ساعة`);
const guestFor = (d) => GUESTS[hash(`${st.today}${d.key}`) % GUESTS.length];
// الاسم بأل التعريف: «صبّي الحليب»
const THE = { espresso: 'الإسبريسو', water: 'الماء', ice: 'الثلج', milk: 'الحليب', laban: 'اللبن', matcha: 'الماتشا', choco: 'الشوكولاتة', caramel: 'الكراميل', mix: 'خلطة التوبنك', blacktea: 'الشاي الأسود', chinatea: 'الشاي الصيني', pistacream: 'كريمة الفستق', pearl: 'البوبل بالكراميل', corn: 'الذرة', strawberry: 'الفراولة', mango: 'قطع المانجو', peach: 'قطع الخوخ', cocojelly: 'جلي جوز الهند', sago: 'الساغو', bobo: 'البوبو بوبس', pomegranate: 'حب الرمان', pistachio: 'الفستق', nuts: 'الجوز' };
const the = (k) => THE[k] || ingName(k);
const DO = { ice: 'ثلج', mash: 'هرس', shake: 'رج', stir: 'تحريك', sprinkle: 'رشّة', art: 'صبّة الحليب', blend: 'خلط', steam: 'تبخير', dump: 'صب', seal: 'تغليف', serve: 'تسليم', lid: 'غطا' };
const stepName = (s, d = run?.d) => (s.pick ? ingName(s.pick) : s.tool === 'sprinkle' ? `رشّة ${ingName(s.ing)}` : s.tool === 'art' && d?.key === 'hotamericano' ? 'صبّة الماء' : DO[s.tool]);
const INTO = { shaker: 'بالشيكر', blender: 'بالخلاط', pitcher: 'بالبتشر' };
// وصفة مختصرة لشاشة الطلب: اللي ينزل بنفس الوعاء ينكتب بسطر واحد
function recipe(d) {
  const out = []; for (const x of d.steps) { if (x.tool === 'dump') continue; const last = out.at(-1); if (x.tool === 'add' && last?.into === x.into) { last.names.push(short(ingName(x.pick))); continue; } out.push(x.tool === 'add' ? { into: x.into, names: [short(ingName(x.pick))], c: INGREDIENTS[x.pick].c } : { names: [short(stepName(x, d))], c: x.pick ? INGREDIENTS[x.pick].c : x.tool === 'ice' ? '#DDEFF6' : MOVES.includes(x.tool) ? '#FFC46B' : ['seal', 'serve', 'lid'].includes(x.tool) ? '#2F9E62' : '#E9E1D6' }); }
  return out.map((x) => ({ t: x.into ? `${INTO[x.into]}: ${x.names.join(' + ')}` : x.names[0], c: x.c, wide: x.into && x.names.length > 1 }));
}

// ---------- كل جولة تحدي صغير مختلف، وميدالية ----------
// الميداليات تنحفظ على هذا الموبايل، وما إلها علاقة بالنقاط. كل 5 تفتح قلب ذهبي للكوب
const QUEST = {
  gold: { ok: () => true, t: () => g('اضبط الخطوة الذهبية', 'اضبطي الخطوة الذهبية'), won: (r) => r.goldHit },
  clean: { ok: () => true, t: () => 'ولا غلطة وحدة بالاختيار', won: (r) => r.wrong === 0 },
  run4: { ok: (d) => d.steps.length >= 6, t: () => '4 مضبوطات ورا بعض', won: (r) => r.top >= 4 },
  fast: { ok: () => true, t: (d) => `${g('خلّص', 'خلّصي')} قبل ${fastFor(d)} ثانية`, won: (r) => r.ms <= fastFor(r.d) * 1000 },
  exact: { ok: (d) => amountSteps(d).length >= 2, t: () => 'مرتين مضبوط بالكمية', won: (r) => r.amounts.filter((x) => accuracy(x, r.rules.win) === 1).length >= 2 },
};
const fastFor = (d) => Math.round(12 + d.steps.length * 1.9);
const medals = () => Math.max(0, Math.trunc(Number(seen.get('lulu_medals'))) || 0); const GOLD_AT = 5;
const questFor = (d) => { const keys = Object.keys(QUEST).filter((k) => QUEST[k].ok(d)); const n = Math.trunc(Number(seen.get('lulu_quest_n'))) || 0; return keys[(n + hash(`${st.today}${card.id || token}`)) % keys.length]; };
const MEDAL = '<svg viewBox="0 0 32 40" class="kmedal" aria-hidden="true"><path d="M9 2h5l3 11h-6zM23 2h-5l-3 11h6z" fill="#C4402B"/><circle cx="16" cy="25" r="12" fill="#E8A02C"/><circle cx="16" cy="24" r="11" fill="#FFCB55"/><path d="M16 16.500l2.300 4.900 5.300.7-3.900 3.700 1 5.300-4.700-2.600-4.700 2.600 1-5.300-3.900-3.700 5.300-.7z" fill="#fff" opacity=".92"/></svg>';

// ---------- الجولة ----------
async function begin() {
  unlock(); const d = drinkById(chosen); const btn = $('[data-a=start]', ui); btn.disabled = true; btn.textContent = 'نجهّز المكونات…';
  const steps = stepsOf(d).slice(); const v = visit; preload(['k-milk', 'k-ice', 'k-blender', 'k-steam', 'k-coffee', 'k-seal', 'k-shake', 'k-mash', 'k-stir', 'k-bell']); warm('lulu'); makeCoach();
  try {
    await Promise.all([stage.load(stageArt(d)), document.fonts?.load('700 20px Tajawal')]); if (v !== visit) return;
    const practice = !duel && !st.tries.left; const r = practice ? { round: null, difficulty: st.difficulty } : await api(`/card/${token}/kitchen/start`, { method: 'POST', body: { drink: d.id, ...(duel && { duel: duel.id }) } }); if (v !== visit) return;
    pet = null; run = { t0: performance.now(), d, steps, rules: r.difficulty, round: r.round, practice, duel, free: r.free, i: -1, ms: 0, moves: 0, quest: lobby.quest || questFor(d), gold: goldStep(steps), picks: 0, wrong: 0, amounts: [], over: false, paused: false, last: 99, bad: new Set(), combo: 0, top: 0, bonus: 0, before: st.stars };
    const at = steps.map((x, i) => (x.pick && i ? i : -1)).filter((i) => i > 0); run.petAt = st.stars && at.length ? at[Math.floor(Math.random() * at.length)] : -1; // مفاجأة لونا أو بندق: مرة بالجولة
  } catch (e) { return e.status === 0 ? offline() : e.body?.error === 'no_tries' ? refresh().then(done) : e.body?.error === 'duel_gone' ? refresh().then(gone) : fail(e); }
  guard();
  Object.assign(stage.s, { drink: d, layers: [], mode: 'idle', on: 'cup', items: [], vlay: [], mixed: 0, mash: 0, whole: d.steps.some((x) => x.tool === 'mash' && !x.into) ? 1 : 0, ice: 0, sauce: null, topped: null, dump: null, b: null, full: 0, opts: [], from: null, heart: null, closed: 0, lid: 0, close: 0, v: 0, active: false, cx: .5, rays: false, hand: { x: 0, y: 0, on: false }, win: run.rules.win });
  show(`<div class="khud"><button class="kic" data-a="pause" aria-label="${g('وقّف', 'وقّفي')} شوية">${I.pause}</button><div class="kpill" role="timer" aria-label="الوقت الباقي">${I.clock.replace('<svg', '<svg width="20" height="20"')}<span class="ktime"><i></i></span><span class="ksec">${SEC} ثانية</span></div>${soundBtn()}</div>
    <div class="ksteps"><img src="${thumb(d.id)}" alt=""><div class="kmain"><b>${esc(callName(d))}</b><ol class="kchips"></ol></div><span class="kguest"><img src="${esc(charImg(lobby.guest || 'lulu', 2))}" alt=""></span></div>
    <div class="kban" data-top role="status"><b></b><span></span></div><div class="kgap"></div><section class="ksheet"></section><div class="kpicks"></div><div class="kcombo" hidden></div>`, { scene: true });
  if (run.petAt > -1) guest = readyPet(Math.random() < .5 ? 'luna' : 'bunduq'); // بعد show لأنها تمسح ضيف الشاشة السابقة
  stage.fresh(); coachIn(); talk('start', 'wave'); next();
}
const banner = (a, b, kind = '', at = banner.at) => { const el = $('.kban', ui); if (!el) return; banner.at = at; el.className = `kban ${kind}`; el.dataset.at = at || ''; el.children[0].textContent = a; el.children[1].textContent = b; if (kind === 'bad') { void el.offsetWidth; el.classList.add('shake'); } fit(); };
function chips() {
  const el = $('.kchips', ui); const many = run.steps.length > 5; const gold = (i) => (i === run.gold ? ' gold' : ''); const peek = run.rules.recipe === 'peek';
  el.innerHTML = run.steps.map((s, i) => { const ok = i < run.i, now = i === run.i; const hide = peek && s.pick && !ok; return `<li class="${gold(i).trim()} ${ok ? (run.bad.has(i) ? 'bad' : 'ok') : now ? 'now' : ''}"><i>${ok ? (run.bad.has(i) ? I.x : I.check) : hide ? '؟' : i + 1}</i>${many ? '' : esc(hide ? '' : short(stepName(s)))}</li>`; }).join('');
}
function short(n) { return n.replace(/^قطع /, '').replace('بوبل بالكراميل', 'بوبل').replace('شراب فاكهة التنين', 'شراب التنين').replace('خلطة التوبنك', 'الخلطة').replace('عصير الليمون', 'عصير ليمون').replace('صوص الكراميل', 'كراميل').replace('جلي جوز الهند', 'جلي').replace('كريمة فستق', 'كريمة الفستق').replace(/^صبّة .*/, 'صبّة'); }
// خطوة ذهبية وحدة بكل جولة: كمية إذا انضبطت تزيد الوقت
const goldStep = (steps) => { const at = steps.map((x, i) => (AMOUNT.includes(x.tool) ? i : -1)).filter((i) => i >= 0); return at.length ? at[Math.floor(Math.random() * at.length)] : -1; };
const AMOUNT = ['scoop', 'pour', 'coffee', 'blend', 'steam'];
const cur = () => run.steps[run.i];
function next() {
  if (run.over) return; run.i++; const s = cur(); stage.s.v = 0; stage.s.active = false; if (!s) return finish(true); chips();
  if (s.tool === 'dump') return pourOut(s, run.d.vessel); if (s.pick) return pickView(s); return toolView(s);
}
// 1) اختيار المكوّن
const PIC = (k) => (k === 'espresso' ? 'm-coffee' : inTub(k) ? `tub-${k}` : `jug-${k}`);
// اللي ينزلون بنفس الوعاء ورا بعض ينفتحون سوية، وينختارون بأي ترتيب
const chainAt = (i) => { let n = i; while (run.steps[n]?.tool === 'add' && run.steps[n].into === run.steps[i].into) n++; return n - i; };
function pickView(s) {
  const many = s.tool === 'add' ? chainAt(run.i) : 1; const want = run.steps.slice(run.i, run.i + many).map((x) => x.pick); const n = Math.min(6, Math.max(run.rules.options, want.length + (run.rules.level < 2 ? 1 : 2))); const mine = [...new Set(run.steps.filter((x) => x.pick && !want.includes(x.pick)).map((x) => x.pick))]; const rest = Object.keys(INGREDIENTS).filter((k) => !want.includes(k) && !mine.includes(k)); const mix = (a) => a.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const opts = mix([...want, ...mix(mine).slice(0, Math.max(0, n - want.length - 1)), ...mix(rest)].slice(0, n)); const peek = run.rules.recipe === 'peek'; const where = s.tool === 'add' ? s.into : s.into || 'cup';
  Object.assign(stage.s, { mode: 'bar', on: where === 'blender' ? 'cup' : where, jarPick: where === 'blender', ing: s.pick, opts: opts.map((k) => ({ k, t: 0 })), hint: null, from: null, shown: null, active: false, v: 0 }); run.opts = opts; run.many = many; const step = run.i;
  pickBan(); 
  tell(peek ? `الخطوة ${run.i + 1}` : `الخطوة ${run.i + 1}: ${ingName(s.pick)}`);
  $('.ksheet', ui).innerHTML = ''; $('.ksheet', ui).hidden = true; $('.kpicks', ui).innerHTML = opts.map((k) => `<button class="ktub${inTub(k) ? '' : ' jug'}" data-pick="${k}" aria-label="${esc(ingName(k))}">${inTub(k) ? '' : `<img src="img/kitchen/${PIC(k)}.webp" alt="">`}<span>${esc(TAG[k] || ingName(k))}</span></button>`).join(''); fit();
  if (document.documentElement.dataset.kb) $('[data-pick]', ui).focus();
  hintSoon(step);
  if (run.petAt > -1 && run.petAt <= run.i && !pet) after(700, () => { const r = run; if (r && r.i === step && r.opts && !r.lock && !r.over && !pet) pet = petInKitchen($('.kpicks', ui), { g, key: guest?.key || 'luna', ready: guest, onTap: (why) => bonus(2000, why), onGone: () => { r.petAt = -1; } }); });
}
// أول المستويات: إذا احتار، العلبة الصح تلمع
function hintSoon(step) { if (run.rules.level < 2) after(3600, () => { if (run && run.i === step && run.opts && !run.lock && !run.over) { const k = cur().pick; stage.s.hint = k; $(`[data-pick="${k}"]`, ui)?.classList.add('hint'); } }); }
function pickBan() {
  const s = cur(); const peek = run.rules.recipe === 'peek'; const left = run.many; const names = run.steps.slice(run.i, run.i + left).map((x) => short(ingName(x.pick)));
  if (s.tool === 'add' && left > 1) return banner(peek ? `شنو ينزل ${INTO[s.into]}؟` : names.join(' + '), peek ? `باقي ${left === 2 ? 'اثنين' : left}، بأي ترتيب` : `كلهم ${INTO[s.into]}، بأي ترتيب`, '', 'التوبنك');
  banner(peek ? `الخطوة ${run.i + 1}: شنو ${g('تحط', 'تحطين')}؟` : `هسه: ${ingName(s.pick)}`, peek ? g('تذكر الترتيب', 'تذكري الترتيب') : s.tool === 'add' || s.into ? `${g('خذه', 'خذيه')}، وينزل ${INTO[s.into]}` : inTub(s.pick) ? g('خذه من البار', 'خذيه من البار') : g('خذه من الرف الفوقاني', 'خذيه من الرف الفوقاني'), '', 'التوبنك');
}
// لونا وبندق مكانهم الكاونتر بس: أول ما تنفتح خطوة بيها زر من تحت يروحون، وإذا ما لحگ الزبون عليهم يرجعون بالاختيار الجاي
let pet = null; let guest = null; // guest: الضيف المتجهز لهاي الجولة
function petAway() { pet?.off(); pet = null; if (run && run.petAt > -1 && run.petAt <= run.i) run.petAt = run.steps.findIndex((x, i) => i > run.i && x.pick); }
const TAG = { pistachio: 'فستق', cocojelly: 'جلي', mango: 'مانجو', peach: 'خوخ', bobo: 'بوبو بوبس', pearl: 'بوبل', chinatea: 'شاي صيني', dragon: 'فاكهة التنين', mix: 'خلطة التوبنك', lemonjuice: 'عصير ليمون', blacktea: 'شاي أسود', caramel: 'كراميل', pomegranate: 'رمان' };
// الأزرار الشفافة تنحط بالضبط فوك العلب المرسومة
function placePicks() {
  if (!run?.opts) return; for (const o of stage.spots(run.opts)) { const b = $(`.kpicks [data-pick="${o.k}"]`, ui); if (!b) continue; const grow = Math.max(0, (48 - o.h) / 2); Object.assign(b.style, { left: `${o.x}px`, top: `${o.y - grow}px`, width: `${o.w}px`, height: `${o.h + grow * 2}px` }); }
}
function clearPicks() { run.opts = null; const el = $('.kpicks', ui); el.querySelectorAll('.ktub').forEach((b) => b.remove()); $('.ksheet', ui).hidden = false; }
// الحماس: كل خطوة مضبوطة ورا بعض تكبر العداد، وكل 3 تعطي ثواني زيادة
function streak(ok) {
  const el = $('.kcombo', ui); const guest = $('.kguest', ui); if (guest) { guest.classList.remove('up', 'no'); void guest.offsetWidth; guest.classList.add(ok ? 'up' : 'no'); }
  if (!ok) { if (run.combo > 1 && el) { el.classList.add('off'); after(300, () => { el.hidden = true; }); } run.combo = 0; return; }
  run.combo++; run.top = Math.max(run.top, run.combo); if (run.combo < 2 || !el) return;
  el.hidden = false; el.className = `kcombo${run.combo >= 6 ? ' hot2' : run.combo >= 3 ? ' hot' : ''}`; el.innerHTML = `<b dir="ltr">×${run.combo}</b><span>${run.combo >= 6 ? 'نار!' : run.combo >= 3 ? 'حماس!' : g('كمّل', 'كمّلي')}</span>`; void el.offsetWidth; el.classList.add('hit');
  if (run.combo % 3 === 0) after(260, () => bonus(2000, `${run.combo} مضبوطات ورا بعض`));
}
function bonus(ms, why) {
  if (!run || run.over || run.bonus >= 8000) return; const n = Math.min(ms, run.ms); if (n < 300) return; run.bonus += n; run.ms -= n; blip('star', 4); buzz(14);
  const el = document.createElement('div'); el.className = 'kbonus'; el.innerHTML = `<b>${ms >= 3000 ? '+3 ثواني' : '+ ثانيتين'}</b><span>${esc(why)}</span>`; $('.kpill', ui)?.append(el); setTimeout(() => el.remove(), 1700);
}
function pick(k, el) {
  const s = cur(); if (!run || run.over || run.lock || run.paused || !s?.pick || !run.opts) return;
  const at0 = run.steps.slice(run.i, run.i + run.many).findIndex((x) => x.pick === k);
  if (at0 < 0) { if (el.classList.contains('used')) return; run.wrong++; run.bad.add(run.i); streak(false); const o = stage.s.opts.find((x) => x.k === k); if (o) o.out = true; el.classList.add('no'); el.disabled = true; stage.shake(); blip('bad'); buzz([30, 40, 30]); if (run.wrong === 1) talk('wrong', 'sad'); else coach?.act('sad'); banner(`مو ${ingName(k)}!`, `${run.rules.recipe === 'peek' ? `${g('جرّب', 'جرّبي')} غيره` : `نريد ${ingName(s.pick)}`} · ناقص 5 درجات`, 'bad'); tell(`غلط، مو ${ingName(k)}`); return; }
  if (at0) { const [x] = run.steps.splice(run.i + at0, 1); run.steps.splice(run.i, 0, x); } const now = cur(); // بأي ترتيب: اللي انضغط يصير هو الخطوة
  run.picks++; el.classList.add('yes'); if (!run.bad.has(run.i)) streak(true); blip('ok', Math.min(8, run.combo)); buzz(12); stage.s.hint = null; stage.kick.pick(); coach?.act('nod');
  const r = el.getBoundingClientRect(), q = root.getBoundingClientRect(); const at = { x: r.left - q.left + r.width / 2, y: r.top - q.top + r.height / 2 };
  if (now.tool !== 'add') { run.lock = true; return after(150, () => { run.lock = false; stage.s.from = at; clearPicks(); toolView(now); }); }
  const mine = run; stage.toss(k, at); after(330, () => { if (run !== mine) return; const S = stage.s; S.items = [...S.items, k]; if (now.into === 'shaker' && !SOLIDS.has(k)) S.vlay = [...S.vlay, { ing: k, h: .1 }]; });
  if (run.many > 1) { run.many--; el.disabled = true; el.classList.add('used'); const o = stage.s.opts.find((x) => x.k === k); if (o) o.out = true; run.i++; chips(); pickBan(); hintSoon(run.i); return; }
  run.lock = true; clearPicksOnly(); after(560, () => { run.lock = false; next(); });
}
const SOLIDS = new Set(['ice', 'lemon', 'mint', 'passion', 'pomegranate']);
function clearPicksOnly() { run.opts = null; $('.kpicks', ui).querySelectorAll('.ktub').forEach((b) => b.remove()); }
// 2) الكمية: ضغطة مطوّلة
const AT = { scoop: 'الميزان', pour: 'الصب', coffee: 'القهوة', blend: 'الخلاط', steam: 'البخار', ice: 'الثلج', mash: 'الهرس', shake: 'الشيكر', drizzle: 'الصوص', stir: 'التحريك', sprinkle: 'اللمسة الحلوة', art: 'صبّة الباريستا' };
const TOOL = {
  scoop: { t: 1.3, say: (n) => [`${g('حط', 'حطي')} ${n}`, g('وقّف من الرقم يصير أخضر', 'وقّفي من الرقم يصير أخضر')], b: g => [g('اضغط وخلّ إصبعك', 'اضغطي وخلّي إصبعچ'), g('شيله بالأخضر', 'شيليه بالأخضر')], m: ['ناقص', 'مضبوط', 'هواي'] },
  pour: { t: 1.55, snd: 'k-milk', say: (n) => [`${g('صب', 'صبّي')} ${n}`, g('وقّف عند الخط', 'وقّفي عند الخط')], b: g => [g('اضغط وصب', 'اضغطي وصبّي'), g('شيل إصبعك عند الخط', 'شيلي إصبعچ عند الخط')], m: ['ناقص', 'على الخط', 'يفيض'] },
  coffee: { t: 1.45, snd: 'k-coffee', say: () => [`${g('نزّل', 'نزّلي')} الإسبريسو`, g('وقّف عند الخط', 'وقّفي عند الخط')], b: g => [g('اضغط حتى تنزل القهوة', 'اضغطي حتى تنزل القهوة'), g('شيل إصبعك عند الخط', 'شيلي إصبعچ عند الخط')], m: ['ناقص', 'على الخط', 'يفيض'] },
  blend: { t: 1.7, snd: 'k-blender', say: () => [g('اخلط', 'اخلطي'), g('وقّف من يصير ناعم', 'وقّفي من يصير ناعم')], b: g => [g('اضغط حتى يشتغل', 'اضغطي حتى يشتغل'), g('شيل إصبعك من يصير ناعم', 'شيلي إصبعچ من يصير ناعم')], m: ['خشن', 'ناعم', 'سايح'] },
  steam: { t: 1.75, snd: 'k-steam', say: () => [stage.s.items.at(-1) === 'cornmilk' ? g('سخّن حليب الذرة', 'سخّني حليب الذرة') : stage.s.items.at(-1) === 'water' ? g('بخّر الماء', 'بخّري الماء') : g('بخّر الحليب', 'بخّري الحليب'), g('وقّف من الرقم يصير أخضر', 'وقّفي من الرقم يصير أخضر')], b: g => [g('اضغط حتى يسخن', 'اضغطي حتى يسخن'), g('شيل إصبعك بالأخضر', 'شيلي إصبعچ بالأخضر')], m: ['بارد', 'حار ومضبوط', 'يفور'] },
};
const WHAT = { scoop: ['ناقص شوية', 'زايد شوية'], pour: ['ناقص شوية', 'عبر الخط'], coffee: ['ناقص شوية', 'عبر الخط'], blend: ['بعده خشن', 'ساح زايد'], steam: ['بعده بارد', 'فار شوية'] };
const TOP = 1.5;
// الخطوة تنفتح على المحطة مالتها. s.into = 'shaker': الكمية تنزل بالشيكر بدل الكوب
const vfill = () => stage.s.vlay.reduce((a, l) => a + l.h, 0);
function toolView(s) {
  if (run.over) return; petAway(); if (['seal', 'serve', 'lid'].includes(s.tool)) return closeView(s); if (MOVES.includes(s.tool)) return moveView(s);
  $('.ksayb', root)?.remove(); const T = TOOL[s.tool]; const w = run.rules.win; let [a, b] = T.say(the(s.ing)); const [c, e] = T.b(g); const gold = run.i === run.gold; const target = s.into === 'shaker' ? Math.max(.12, s.to - vfill()) : s.h || .2;
  Object.assign(stage.s, { mode: s.tool, on: s.into === 'shaker' ? 'shaker' : 'cup', ing: s.ing || null, b: s.b ?? null, shown: null, v: 0, target, win: w, active: false, fake: 45 + Math.floor(Math.random() * 11) * 5 }); $('.ksheet', ui).hidden = false; if (gold) { b = 'مضبوطة = 3 ثواني زيادة'; blip('star', 7); } banner(a, b, gold ? 'gold' : '', gold ? 'الخطوة الذهبية' : AT[s.tool]); tell(`${a}. ${b}`); const tight = ((1 - w) / TOP) * 100;
  $('.ksheet', ui).innerHTML = `<div class="kgauge" aria-hidden="true"><div class="kbar" style="--v:0"><span class="fill"></span><span class="zone" style="inset-inline-start:${tight}%;width:${(2 * w / TOP) * 100}%"></span><span class="pin"></span></div><div class="kmarks"><span class="a">${T.m[0]}</span><span class="m" style="inset-inline-start:${100 / TOP}%">${T.m[1]}</span><span class="z">${T.m[2]}</span></div></div>
    <button class="kbtn khold${gold ? ' gold' : ''}" data-hold>${I.hand}<span>${c}<small>${e}</small></span></button>`; fit(); if (document.documentElement.dataset.kb) $('[data-hold]', ui).focus();
}
// ---------- الحركات باليد: ما بيها غلط، بس متعة ----------
// tap: كم ضغطة. drag: كم بكسل يتحرك الإصبع (والضغطة هم تنفع، حتى اللي ما يكدر يسحب)
const MOVE = {
  ice: { tap: 3, snd: 'k-ice', t: () => [g('حط الثلج', 'حطي الثلج'), g('اضغط لحد ما يمتلي الشريط', 'اضغطي لحد ما يمتلي الشريط')], b: () => g('اضغط', 'اضغطي') },
  mash: { tap: 5, snd: 'k-mash', t: (s) => [s.into ? g('اهرس النعناع والثلج', 'اهرسي النعناع والثلج') : g('اهرس الفراولة', 'اهرسي الفراولة'), g('اضغط بسرعة!', 'اضغطي بسرعة!')], b: () => g('اهرس', 'اهرسي') },
  sprinkle: { tap: 4, snd: 'k-stir', t: (s) => [`${g('رش', 'رشّي')} ${the(s.ing)}`, g('اضغط وخليه ينزل', 'اضغطي وخليه ينزل')], b: () => g('رش', 'رشّي') },
  shake: { drag: 1150, snd: 'k-shake', t: () => [g('رج الشيكر!', 'رجّي الشيكر!'), g('اسحب إصبعك يمين ويسار', 'اسحبي إصبعچ يمين ويسار')], b: () => g('رج', 'رجّي'), hint: 'lr' },
  drizzle: { drag: 900, t: (s) => [`${g('لف', 'لفّي')} ${the(s.ing)} على الكوب`, g('حرّك إصبعك بدائرة', 'حرّكي إصبعچ بدائرة')], b: () => g('لف', 'لفّي'), hint: 'round' },
  stir: { drag: 900, snd: 'k-stir', t: () => [g('حرّك القهوة ويا الشوكولاتة', 'حرّكي القهوة ويا الشوكولاتة'), g('لف إصبعك بدائرة', 'لفّي إصبعچ بدائرة')], b: () => g('حرّك', 'حرّكي'), hint: 'round' },
  art: { drag: 820, snd: 'k-milk', t: () => [stage.s.items.at(-1) === 'water' ? g('صب الماء الحار', 'صبّي الماء الحار') : g('ارسم بالحليب', 'ارسمي بالحليب'), g('اسحب يمين ويسار على مهلك', 'اسحبي يمين ويسار على مهلچ')], b: () => g('صب', 'صبّي'), hint: 'lr' },
};
function moveView(s) {
  const M = MOVE[s.tool]; $('.ksayb', root)?.remove(); const [a, b] = M.t(s); const inShaker = s.into === 'shaker' || s.tool === 'shake';
  Object.assign(stage.s, { mode: s.tool, on: inShaker ? 'shaker' : 'cup', ing: s.pick || s.ing || null, b: s.b ?? null, target: s.h || 0, shown: null, v: 0, active: false, hand: { x: 0, y: 0, on: false } }); run.move = { s, M, last: null, at: 0, n: 0 }; $('.ksheet', ui).hidden = false; banner(a, b, '', AT[s.tool]); tell(`${a}. ${b}`);
  $('.ksheet', ui).innerHTML = `<button class="kges ${M.hint || 'tap'}" data-ges aria-label="${esc(a)}"><span class="kgesb"><i></i></span><em aria-hidden="true">${I.hand}</em><b>${M.b()}</b></button>`; fit(); if (document.documentElement.dataset.kb) $('[data-ges]', ui).focus();
}
const moving = () => run && !run.over && !run.paused && !run.lock && !stage.moving() && run.move && cur() === run.move.s ? run.move : null;
function advance(m, d) {
  const S = stage.s; if (S.v >= 1) return; S.v = Math.min(1, S.v + d); const k = S.v; $('.kgesb i', ui)?.style.setProperty('transform', `scaleX(${k})`); if (m.s.tool === 'mash') { if (m.s.into) S.mash = k; else S.whole = 1 - k; }
  if (k >= 1) moveDone(m);
}
function gesture(kind, x, y) {
  const m = moving(); const S = stage.s; const w = root.clientWidth, h = root.clientHeight; const hand = (on) => { S.hand = { x: Math.max(-1, Math.min(1, x / w * 2 - 1)), y: Math.max(-1, Math.min(1, y / h * 2 - 1)), on }; };
  if (kind === 'up') { S.hand = { ...S.hand, on: false }; if (run?.move) run.move.last = null; hush(); return; } if (!m) return;
  if (kind === 'down') { if (m.s.pick || !m.M.tap) hand(true); m.last = [x, y]; if (m.M.tap) beat(m); else { advance(m, .06); noise(m); } return; }
  if (!m.last || m.M.tap) return; const d = Math.hypot(x - m.last[0], y - m.last[1]); m.last = [x, y]; hand(true); advance(m, d / m.M.drag);
}
// ضغطة وحدة من حركات الضغط
function beat(m) {
  const now = performance.now(); if (now - m.at < 85) return; m.at = now; m.n++; stage.kick.tap(m.s.tool === 'ice' ? 2 : m.s.tool === 'sprinkle' ? 6 : 1); buzz(9); if (m.M.snd) snd(m.M.snd, { vol: .75, rate: .94 + m.n * .05 }); else blip('tap');
  if (m.s.tool === 'ice') after(230, () => { stage.s.ice = Math.min(5, stage.s.ice + 2); stage.kick.land(.6); }); if (m.s.tool === 'sprinkle') after(300, () => { stage.s.topped = { key: m.s.ing, n: Math.min(24, (stage.s.topped?.n || 0) + 7) }; });
  advance(m, 1 / m.M.tap + .001);
}
let purr = null; const hush = () => { purr?.stop?.(); purr = null; noise.tag = null; };
async function noise(m) { if (!m.M.snd || purr) return; const tag = (noise.tag = {}); const h = await snd(m.M.snd, { loop: true, vol: .8 }); if (noise.tag !== tag || !stage.s.hand.on) h?.stop(); else purr = h; }
function moveDone(m) {
  const { s } = m; const S = stage.s; run.lock = true; run.move = null; run.moves++; hush(); streak(true); blip('star', Math.min(9, run.combo)); buzz([12, 26, 12]); pop([g('عاشت إيدك!', 'عاشت إيدچ!'), 'حلو!', 'يخبّل!', 'تمام!'][run.moves % 4], 'good'); tell('تمام'); coach?.act(['hop', 'laugh', 'nod'][run.moves % 3]); stage.glint();
  if (s.tool === 'shake') { S.mixed = 1; return after(420, () => pourOut(s, 'shaker')); }
  if (s.tool === 'mash') { if (s.into) S.mash = 1; else S.whole = 0; }
  if (s.h && s.tool !== 'shake') { S.layers = [...S.layers, { ing: s.tool === 'art' ? 'mix' : s.ing, h: s.h, b: s.b }]; if (s.tool === 'art') S.items = []; } if (s.tool === 'drizzle') S.sauce = { key: s.ing, v: 1 };
  S.v = 0; S.target = 0; after(s.tool === 'ice' || s.tool === 'sprinkle' ? 430 : 300, go);
}
const go = () => { if (!run) return; run.lock = false; next(); };
const WAIT = ['الترتيب عليكم، والمقادير سر المحل', 'السر بالمقدار، وهذا عدنا بس', 'الطعم الحقيقي ينتظركم بالمحل'];
// الشيكر أو جرة الخلاط ينصبون بالكوب: لحظة نتفرج عليها، ووقتها ما ينحسب
function pourOut(s, from) { run.lock = true; run.dump = s; $('.ksheet', ui).innerHTML = `<p class="kwait"><img src="${thumb(run.d.id)}" alt=""><span>${WAIT[(run.i + run.moves) % WAIT.length]}</span></p>`; Object.assign(stage.s, { mode: 'dump', on: 'cup', dump: from, ing: 'mix', b: s.b, target: s.h, v: 0, shown: null, active: false }); banner(g('شوف الطبقات!', 'شوفي الطبقات!'), 'ينصب بالكوب', '', 'الصبّة'); snd('k-milk', { vol: .8 }).then((h) => after(900, () => h?.stop())); }

async function hold(on) {
  if (run) run.press = on && stage.moving(); // ضغط والكاميرا بعدها تمشي: يبدي أول ما توصل
  const s = run && cur(); if (!s || run.over || run.paused || run.lock || (on && stage.moving()) || !TOOL[s.tool] || !$('[data-hold]', ui)) return; if (on === stage.s.active) return;
  stage.s.active = on; $('[data-hold]', ui).classList.toggle('on', on);
  if (on) { buzz(8); const n = TOOL[s.tool].snd; const tag = {}; hold.tag = tag; if (n) { const h = await snd(n, { loop: true, vol: .8 }); if (hold.tag !== tag || !stage.s.active) h?.stop(); else loop = h; } return; }
  hold.tag = null; loop?.stop(); loop = null; const v = stage.s.v;
  if (v < .5) { run.short = true; banner('بعده قليل', g('كمّل، ارجع اضغط', 'كمّلي، ارجعي اضغطي')); return; }
  commit(s, v);
}
function commit(s, v) {
  const gold = run.i === run.gold;
  run.lock = true; stage.s.active = false; hold.tag = null; loop?.stop(); loop = null; run.amounts.push(Math.round(v * 1000) / 1000); const acc = accuracy(v, run.rules.win); const good = acc === 1; const near = acc >= .6;
  const word = good ? ['مضبوط!', 'بالضبط!', g('عاشت إيدك!', 'عاشت إيدچ!')][run.amounts.length % 3] : WHAT[s.tool][v < 1 ? 0 : 1]; pop(word, good ? 'good' : near ? 'mid' : ''); tell(word); if (good || !near) streak(good); blip(good ? 'star' : near ? 'ok' : 'bad', good ? Math.min(9, run.combo) : 0); buzz(good ? [14, 30, 14] : 20);
  const hits = run.amounts.filter((x) => accuracy(x, run.rules.win) === 1).length; if (good) stage.kick.good(gold || run.combo >= 3); else stage.kick.miss(v > 1); if (gold && good) { run.goldHit = true; after(320, () => { bonus(3000, 'الخطوة الذهبية'); snd('k-bell', { vol: .7 }); }); }
  if (good && hits === 2) { talk('ok', 'hop'); run.chat = performance.now() + 900; } else coach?.act(good ? ['hop', 'laugh', 'spin'][hits % 3] : near ? 'nod' : v > 1 ? 'wow' : 'sad');
  const S = stage.s; if (s.tool === 'blend' && !s.h) return after(run.chat > performance.now() ? 900 : 480, () => { S.items = [run.d.mixed]; go(); }); if (s.tool === 'blend') { S.v = 0; return after(run.chat > performance.now() ? 900 : 380, () => pourOut(s, 'blender')); }
  const h = S.target * Math.min(1.3, v); if (s.into === 'shaker') S.vlay = [...S.vlay, { ing: s.ing, h }]; else if (s.h) S.layers = [...S.layers, { ing: s.ing, h, b: s.b }];
  if (s.tool !== 'steam') S.shown = v; S.v = 0; S.target = 0; S.from = null; after(run.chat > performance.now() ? 900 : 380, go);
}
function pop(t, kind) { const el = document.createElement('div'); el.className = `kpop ${kind}`; el.textContent = t; $('.kgap', ui)?.append(el); setTimeout(() => el.remove(), 850); }
// 3) التغليف أو الغطا
function closeView(s) {
  const seal = s.tool === 'seal', lid = s.tool === 'lid'; const T = seal ? `${g('غلّف', 'غلّفي')} الكوب` : lid ? `${g('حط', 'حطي')} الغطا` : `${g('قدّم', 'قدّمي')} الطلب`;
  Object.assign(stage.s, { mode: s.tool, on: 'cup', close: 0, ing: null, v: 0, target: 0 }); $('.ksheet', ui).hidden = false; banner(`آخر خطوة، ${T}`, seal ? g('اضغط الزر الأخضر مرة وحدة', 'اضغطي الزر الأخضر مرة وحدة') : g('اضغط مرة وحدة', 'اضغطي مرة وحدة'), '', seal ? 'التغليف' : lid ? 'الغطا' : 'التسليم'); tell(`آخر خطوة، ${T}`);
  $('.ksheet', ui).innerHTML = `<button class="kgo" data-a="close" aria-label="${T}">${I.check}</button><p>${seal ? T : `${g('سلّم', 'سلّمي')} الطلب`}</p>`; fit(); if (document.documentElement.dataset.kb) $('[data-a=close]', ui).focus();
}
function closeCup() { const s = run && cur(); if (!s || run.over || run.lock || stage.moving() || !['seal', 'serve', 'lid'].includes(s.tool)) return; const seal = s.tool === 'seal'; run.lock = true; run.over = true; coach?.act('wow'); after(seal ? 820 : 420, () => stage.kick.close()); blip('ok'); buzz(25); snd(seal ? 'k-seal' : 'k-bell', { vol: seal ? 1 : .8 }); run.closing = seal ? 1.15 : .6; $('.kgo', ui).disabled = true; }
// 4) اللمسة الأخيرة: قلب الكوب على ذوق الزبون، بدون وقت ولا درجات
const HEART = { gold: ['ذهبي', '#F2B53A'], red: ['أحمر', '#D92B2B'], pink: ['وردي', '#F487A8'], yellow: ['أصفر', '#F7C43B'], green: ['أخضر', '#3FA96B'] };
// غطا القهوة ينزل وحده: لحظة نتفرج عليها
function capView() { Object.assign(stage.s, { mode: 'top', ing: null, heart: null }); run.capping = true; banner('الغطا وصار جاهز!', 'نفس غطا قهوتنا بالمحل', '', 'اللمسة الأخيرة'); tell('آخر لمسة: الغطا'); $('.ksheet', ui).innerHTML = `<p class="kwait"><img src="${thumb(run.d.id)}" alt=""><span>${WAIT[2]}</span></p>`; fit(); }
function heartView() {
  Object.assign(stage.s, { mode: 'top', ing: null, heart: null }); run.capping = true; const m = medals(); banner(g('اختار قلب كوبك', 'اختاري قلب كوبچ'), 'الوقت وگف، وهاي على ذوقك'.replace('ذوقك', g('ذوقك', 'ذوقچ')), '', 'اللمسة الأخيرة'); tell('آخر لمسة: لون القلب');
  $('.ksheet', ui).innerHTML = `<div class="khearts">${HEARTS.map((k) => `<button data-heart="${k}" aria-label="قلب ${HEART[k][0]}"><img src="img/kitchen/heart-${k}.webp" alt=""></button>`).join('')}<button data-heart="gold" ${m >= GOLD_AT ? '' : 'class="lock" disabled'} aria-label="القلب الذهبي${m >= GOLD_AT ? '' : `، ينفتح بـ ${GOLD_AT} ميداليات`}"><img src="img/kitchen/heart-gold.webp" alt="">${m >= GOLD_AT ? '' : `<small dir="ltr">${m}/${GOLD_AT}</small>`}</button></div>`; fit(); $('.khud', ui).classList.remove('low');
  if (document.documentElement.dataset.kb) $('[data-heart]', ui).focus(); const r = run; after(9000, () => { if (run === r && !r.heart) heart(HEART[seen.get('lulu_heart')] && (seen.get('lulu_heart') !== 'gold' || medals() >= GOLD_AT) ? seen.get('lulu_heart') : 'red'); });
}
function heart(k) { if (!run || run.heart || !HEART[k]) return; run.heart = k; seen.set('lulu_heart', k); Object.assign(stage.s, { heart: k, heartT: 0 }); $(`[data-heart="${k}"]`, ui)?.classList.add('on'); after(270, () => { blip('star', 5); buzz([10, 30, 16]); }); after(900, () => finish(true)); }

stage.tick = (dt) => {
  if (!run || run.paused) return; const S = stage.s;
  if (run.capping) { S.lid = Math.min(1, S.lid + dt / .42); if (S.lid >= 1) { run.capping = false; stage.kick.close(); blip('tap'); if (run.d.cup === 'coffee') { stage.kick.good(true); after(720, () => finish(true)); } } }
  if (run.closing) { S.close = Math.min(1, S.close + dt / run.closing); if (S.close >= 1) { run.closing = 0; S.full = 1; S.closed = run.d.close === 'serve' ? 0 : 1; run.i++; chips(); if (run.d.close !== 'seal') stage.kick.good(true); after(run.d.close === 'seal' ? 260 : 700, () => (run.d.close !== 'seal' ? finish(true) : run.d.cup === 'cold' ? heartView() : capView())); } }
  if (run.dump && !stage.moving()) { S.v = Math.min(1, S.v + dt / 1.25); if (S.v >= 1) { const x = run.dump; run.dump = null; Object.assign(S, { layers: [...S.layers, { ing: 'mix', h: x.h, b: x.b }], items: [], vlay: [], mixed: 0, mash: 0, dump: null, v: 0, target: 0, mode: 'idle' }); stage.kick.land(1); after(120, go); } return; }
  if (S.hand.on && run.move && !run.move.M.tap && moving()) advance(run.move, dt * .16);
  if (run.over || stage.moving() || run.lock || run.chat > performance.now()) return; if (run.press) hold(true); run.ms += dt * 1000; // التنقل بين المحطات ما ينحسب من الوقت
  if (S.active) { S.v += dt / TOOL[S.mode].t * run.rules.speed; $('.kbar', ui)?.style.setProperty('--v', Math.min(1, S.v / TOP)); if (S.v >= TOP) { $('[data-hold]', ui)?.classList.remove('on'); commit(cur(), TOP); } }
  const left = Math.max(0, ROUND_MS - run.ms); if (Math.abs(left - (run.shown ?? 1e9)) > 90) { run.shown = left; const bar = $('.ktime i', ui); if (bar) bar.style.transform = `scaleX(${left / ROUND_MS})`; } const sec = Math.ceil(left / 1000);
  if (sec !== run.last) { run.last = sec; const el = $('.ksec', ui); if (el) el.textContent = `${sec} ثانية`; if (sec <= 8) { $('.khud', ui).classList.add('low'); if (sec === 8) talk('hurry', 'wow'); else blip('tick'); } }
  if (left <= 0) { run.over = true; run.ms = ROUND_MS; S.active = false; hold.tag = null; loop?.stop(); loop = null; finish(false); }
};
function pause(on = true) { if (!run || run.over || run.paused === on) return; if (on && stage.s.active) hold(false); if (on) gesture('up'); run.paused = on; $('.kpause', ui)?.remove(); if (!on) return; const el = document.createElement('div'); el.className = 'kpause'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'اللعبة واقفة'); el.innerHTML = `<h2>${g('ارتاح', 'ارتاحي')} شوية</h2><p>الوقت واقف</p><button class="kbtn gold" data-a="resume">${g('كمّل', 'كمّلي')} التحضير</button>${run.amounts.length && !run.dump ? `<button class="kbtn line" data-a="quit">${g('سلّم', 'سلّمي')} النتيجة هسه</button>` : ''}<button class="kbtn line" data-a="card">${I.exit} ${outText()}</button><small>${run.practice ? `هذا تدريب، ما يروح ${g('عليك', 'عليچ')} شي.` : run.duel ? `إذا ${g('طلعت', 'طلعتي')}، التحدي يبقى ${g('ينتظرك', 'ينتظرچ')}.` : run.free ? `إذا ${g('طلعت', 'طلعتي')} هسه، ما تنحسب ${g('عليك', 'عليچ')} محاولة.` : `إذا ${g('طلعت', 'طلعتي')}، تنحسب محاولة من محاولات اليوم.`}</small>${window.LULU_API_IMG && stage.pace.fps ? `<small>سرعة الرسم على هذا الجهاز: ${stage.pace.fps} لقطة بالثانية</small>` : ''}`; // السرعة تبين بالنسخة التجريبية بس
  ui.firstElementChild.append(el); $('[data-a=resume]', el).focus(); }
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

// ---------- النتيجة ----------
async function finish(full) {
  const r = run; r.over = true; const log = { picks: r.picks, wrong: r.wrong, amounts: r.amounts, moves: r.moves }; if (full && !r.over2) { r.over2 = true; r.medal = QUEST[r.quest].won(r); seen.set('lulu_quest_n', (Math.trunc(Number(seen.get('lulu_quest_n'))) || 0) + 1); if (r.medal) { r.medalAt = medals() + 1; seen.set('lulu_medals', r.medalAt); } } const slow = performance.now() - r.t0 > minMs(r.d) ? minMs(r.d) : 0; const ms = Math.round(Math.min(Math.max(r.ms, slow), ROUND_MS)); // الجهاز البطيء عدّاده يتأخر، فما نظلم اللي لعب صدگ
  const local = scoreRound(r.d, log, ms, r.rules.win); if (!full) local.complete = false;
  if (r.practice) return result({ ...local, practice: true }); tell('نحسب النتيجة');
  const v = visit; let res; try { res = await api(`/card/${token}/kitchen/finish`, { method: 'POST', body: { round: r.round, log, ms } }); } catch (e) { if (v !== visit) return; r.over = true; return result({ ...local, unsaved: true, msg: e.message, retry: e.status === 0 || e.status >= 500 }); }
  st = res.state; if (r.duel) duel = null; if (v === visit) result(res);
}
function result(R) {
  const d = run.d; const three = R.stars === 3; clearPicksOnly(); Object.assign(stage.s, { mode: 'done', on: 'cup', ice: R.complete ? 0 : stage.s.ice, whole: R.complete ? 0 : stage.s.whole, rays: R.stars > 0, cx: .3, v: 0, active: false }); result.last = R;
  const title = !R.complete ? (run.quit ? 'الكوب بعده ناقص' : 'خلص الوقت!') : three ? g('شغل شيفات!', 'شغل شيفات!') : R.stars === 2 ? 'حلو هواي!' : R.stars === 1 ? 'بداية حلوة!' : g('جرّب مرة ثانية', 'جرّبي مرة ثانية');
  const weak = [['order', 40, `${g('ركز', 'ركزي')} على ترتيب المكونات`], ['amount', 40, `${g('شيل إصبعك', 'شيلي إصبعچ')} أول ما يوصل الأخضر`], ['speed', 20, 'أسرع شوية وتوصل للنجمة الجاية']].sort((a, b) => R[a[0]] / a[1] - R[b[0]] / b[1])[0]; const left = st.tries.left;
  const tip = three ? (R.newRecord ? `أول مرة ${g('تاخذ', 'تاخذين')} 3 نجوم بهذا المشروب` : 'ترتيب وشغل شيفات') : !R.complete ? `${g('كمّل', 'كمّلي')} كل الخطوات${run.quit ? ' حتى تزيد الدرجة' : ' قبل ما يخلص الوقت'}` : weak[2]; const p = st.pending;
  const notes = [];
  if (R.unsaved) notes.push(`<div class="knote" role="alert">${I.clock}<div><b>النتيجة ما انحفظت</b>${esc(R.msg || '')}</div></div>`);
  else if (R.practice) notes.push(`<div class="knote">${I.gift}<div><b>هذا تدريب، بدون نقاط</b>محاولات النقاط ترجع الساعة 12 بالليل.</div></div>`);
  else if (R.gained) notes.push(`<div class="knote"><span class="big">+${R.gained}</span><div><b>${pts(p.points)} تنتظر ${g('زيارتك', 'زيارتچ')}</b>${g('اشترِ', 'اشتري')} أي مشروب لحد ${dayName(p.until)} وتنضاف ${g('لكارتك', 'لكارتچ')}.</div></div>`);
  else if (R.capped) notes.push(`<div class="knote">${I.gift}<div><b>${g('وصلت', 'وصلتي')} حد نقاط اللعب لهذا الشهر</b>النجوم والملابس والترتيب بعدها تنحسب.</div></div>`);
  else if (R.challenge) { if (!R.duel) notes.push(`<div class="knote">${I.clock}<div><b>خلص وقت التحدي</b>${g('سوّي', 'سوّي')} تحدي جديد من الشلّة.</div></div>`); }
  else if (R.stars) notes.push(`<div class="knote">${I.gift}<div>نقاط اليوم تنحسب من أحسن محاولة ${g('إلك', 'إلچ')}، وهاي ما غيرتها.</div></div>`);
  if (R.duel) { const o = R.duel; const f = o.gender === 'f'; const won = o.theirs != null && o.mine > o.theirs; const tie = o.mine === o.theirs;
    notes.unshift(`<a class="knote duel" href="${esc(crewUrl())}"><span class="big">${o.theirs == null ? '🎯' : won ? '👑' : tie ? '🤝' : '💪'}</span><div><b>${o.theirs == null ? `نتيجتك وصلت لـ${esc(o.name)}`.replace('نتيجتك', g('نتيجتك', 'نتيجتچ')) : won ? `${g('فزت', 'فزتي')} على ${esc(o.name)}!` : tie ? `تعادل ويا ${esc(o.name)}` : `${esc(o.name)} ${f ? 'فازت' : 'فاز'} هالمرة`}</b>${o.theirs == null ? `ننتظر ${f ? 'دورها' : 'دوره'}` : `<bdi dir="ltr">${o.mine} : ${o.theirs}</bdi>`} · ${g('شوف', 'شوفي')} الشلّة</div></a>`); }
  if (R.race && !R.practice) notes.unshift(`<a class="knote duel" href="/league.html?t=${encodeURIComponent(token)}"><span class="big">${R.race.pos === 1 ? '👑' : '🏅'}</span><div><b>${R.race.pos === 1 ? g('إنت الأول بدوري لولو', 'إنتِ الأولى بدوري لولو') : `المركز ${posName(R.race.pos)} بدوري لولو`}</b>${R.race.line ? esc(R.race.line) : `${g('عندك', 'عندچ')} ${starsN(R.race.stars)} هذا الأسبوع. ${g('شوف المنصة', 'شوفي المنصة')}`}</div></a>`);
  const news = [...(R.opened || []).slice(0, 2).map((x) => `مشروب جديد: ${esc(drinkById(x).name)}`), ...(R.wear || []).slice(0, 2).map((x) => `${x.kind === 'color' ? 'لون ملابس جديد' : 'إكسسوار جديد'}: ${esc(x.name)}`)]; if (news.length) notes.push(`<div class="knote">${I.gift}<div><b>انفتح ${g('إلك', 'إلچ')}</b>${news.join(' · ')}</div></div>`);
  show(`<div class="khud" data-top><button class="kic out" data-a="card" aria-label="${outText()}">${I.back}<span>${toCrew() ? 'الشلّة' : 'الكارت'}</span></button><span style="flex:1"></span>${R.stars ? `<button class="kic" data-a="share" aria-label="${g('شارك', 'شاركي')} النتيجة">${I.share}</button>` : ''}${soundBtn()}</div>
    <div class="kduo res"><span style="width:44%"></span><button class="who" data-a="tap" aria-label="الضيف"></button></div>
    <section class="ksheet kres"><div class="kstars" role="img" aria-label="${R.stars ? starsN(R.stars) : 'بدون نجوم'}">${[0, 1, 2].map((i) => star(i < R.stars)).join('')}</div>
      <h1 tabindex="-1">${title}</h1><p class="sub">${tip} · <b>${R.score}</b> من 100</p>
      <ul class="kbars">${[['الترتيب', R.order, 40], ['الكمية', R.amount, 40], ['السرعة', R.speed, 20]].map(([n, a, m]) => `<li>${n}<b><bdi dir="ltr">${a}/${m}</bdi></b><u><i style="width:${(a / m) * 100}%"></i></u></li>`).join('')}</ul>${medalRow()}${R.practice ? '' : nextCard()}${notes.join('')}
      ${R.unsaved && R.retry ? '<button class="kbtn" data-a="resend">نحفظها مرة ثانية</button>' : R.challenge ? `<button class="kbtn" data-a="card">${toCrew() ? g('شوف الشلّة', 'شوفي الشلّة') : 'رجوع للكارت'}</button>` : `<button class="kbtn" data-a="${left || R.practice ? 'again' : 'done'}">${left ? `${g('العب', 'العبي')} مرة ثانية (${left === 1 ? 'باقي محاولة' : `باقي ${left}`})` : R.practice ? `${g('تدرب', 'تدربي')} مرة ثانية` : 'شنو بعد؟'}</button>`}
      ${orderRow(d)}<div class="ktwo">${R.challenge ? `<button class="kbtn line" data-a="again">${left ? `${g('العب', 'العبي')} محاولاتك (${left})`.replace('محاولاتك', g('محاولاتك', 'محاولاتچ')) : g('تدرب', 'تدربي')}</button><button class="kbtn line" data-a="home">${I.exit} رجوع للكارت</button>` : `<button class="kbtn line" data-a="drinks">مشروب ثاني</button><button class="kbtn line" data-a="card">${I.exit} رجوع للكارت</button>`}</div></section>`, { scene: true });
  after(900, () => { const i = $('.klv i, .knext i', ui); if (i) i.style.setProperty('--w', `${i.dataset.w}%`); }); if (R.gained) after(R.stars * 280 + 500, () => pointsMoment({ amount: R.gained, why: `${starsN(R.stars)} بمطبخ لولو`, note: `تنضاف ${g('لكارتك', 'لكارتچ')} بأول مشروب ${g('تشتريه', 'تشترينه')}` }));
  $$('.kstars .in', ui).forEach((el, i) => { el.style.animationDelay = `${.25 + i * .28}s`; after(300 + i * 280, () => { blip('star'); buzz(12); }); }); $('.kres h1', ui).focus({ preventScroll: true });
  if (three) { confetti(root); after(700, () => { confetti(root); }); } const who = lobby.guest || 'lulu';
  person($('.who', ui), who, wear(who)).then((x) => after(R.stars * 280 + 250, () => { if (!three) x?.act(R.stars === 2 ? 'hop' : R.stars ? 'nod' : 'sad'); if (three) say(who, 'praise', x, { act: 'dance' }); else if (!R.stars) say('lulu', 'low'); }));
}
// ميدالية الجولة: انربحت لو باقي عليها
function medalRow() { if (!run.over2) return ''; const n = medals(); return `<p class="kquest${run.medal ? ' won' : ''}">${MEDAL}<span><b>${run.medal ? `${g('ربحت', 'ربحتي')} ميدالية!` : 'الميدالية بالجولة الجاية'}</b>${run.medal && run.medalAt === GOLD_AT ? `انفتح القلب الذهبي ${g('لكوبك', 'لكوبچ')}` : run.medal && n < GOLD_AT ? `باقي ${GOLD_AT - n} وينفتح القلب الذهبي` : esc(QUEST[run.quest].t(run.d))}</span><em dir="ltr">${n}</em></p>`; }
// أقرب جائزة: صورة المشروب الجاي وشكد باقي. إذا انفتح كلشي، المستوى الجاي
function nextCard() { const n = nextDrink(); if (!n) return levelBar(levelOf(st.stars), run.before); const from = Math.max(0, n.need - 2); const pct = (x) => Math.max(6, Math.min(100, ((x - from) / (n.need - from)) * 100)); const d = drinkById(n.id); return `<div class="knext"><img src="${thumb(n.id)}" alt=""><div><b>${starsN(n.need - st.stars)} وينفتح</b><span>${esc(d.name)}</span><u><i style="--w:${pct(run.before)}%" data-w="${pct(st.stars)}"></i></u></div></div>`; }
// بعد اللعب: نفس المشروب من المنيو، وباچر شنو ينتظره
const orderRow = (d) => (brand.menuUrl ? `<a class="korder" href="${esc(brand.menuUrl)}" rel="noopener"><img src="${thumb(d.id)}" alt=""><span><b>${g('جرّبه', 'جرّبيه')} من إيدنا هالمرة</b>${esc(d.name)} · ${d.price.toLocaleString('en')} دينار</span><em>${g('اطلبه', 'اطلبيه')}</em></a>` : '');
const tomorrow = () => { const d = st.next && drinkById(st.next.drink); return d ? `<div class="ktom"><img src="${thumb(d.id)}" alt=""><div><b>باچر صنف جديد وضيف جديد</b>${esc(genderize(st.next.hint, card.gender))}</div></div>` : ''; };
// صورة ستوري جاهزة للمشاركة: الكوب والنجوم واسم المحل
async function share() {
  const R = result.last; const d = run.d; const c = document.createElement('canvas'); c.width = 1080; c.height = 1920; const x = c.getContext('2d'); const wall = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = 'img/kitchen/m-bar-blur.webp'; }); await loadCup(d); if (run.heart) await art(`heart-${run.heart}`); await Promise.all([document.fonts?.load('800 80px Tajawal'), document.fonts?.load('700 64px Quicksand')]);
  const q = Math.max(1080 / wall.width, 1920 / wall.height); x.drawImage(wall, (1080 - wall.width * q) / 2, 1920 - wall.height * q, wall.width * q, wall.height * q); const sh = x.createLinearGradient(0, 0, 0, 1920); sh.addColorStop(0, 'rgba(50,10,5,.75)'); sh.addColorStop(.4, 'rgba(50,10,5,0)'); sh.addColorStop(1, 'rgba(30,8,3,.55)'); x.fillStyle = sh; x.fillRect(0, 0, 1080, 1920);
  drawCup(x, { drink: d, layers: fullLayers(d), full: 1, closed: d.close === 'serve' ? 0 : 1, lid: 1, heart: run.heart || null, top: d.top ? stage.s.topped : null }, 540 - 280 * 1.32, 1640 - 746 * 1.32, 1.32); x.textAlign = 'center'; x.direction = 'rtl'; x.fillStyle = '#FFE3BC'; x.font = '700 54px Tajawal'; x.fillText(g('سويته بنفسي بمطبخ لولو', 'سويته بنفسي بمطبخ لولو'), 540, 290); x.fillStyle = '#FFF8EE'; x.font = '800 96px Tajawal'; x.fillText(d.name, 540, 400, 960);
  for (let i = 0; i < 3; i++) { x.save(); x.translate(540 + (i - 1) * 150, 505 - (i === 1 ? 16 : 0)); x.scale(2.7, 2.7); x.translate(-24, -24); const p = new Path2D('M24 4.5l5.9 12.3 13.5 1.8-9.9 9.3 2.5 13.400L24 34.8 12 41.300l2.5-13.4-9.9-9.3 13.5-1.800z'); x.fillStyle = i < R.stars ? '#FFC246' : 'rgba(255,240,220,.25)'; x.fill(p); x.restore(); }
  x.fillStyle = '#FFF8EE'; x.font = '700 64px Quicksand'; x.direction = 'ltr'; x.fillText('CHA i ENJOY', 540, 1770); const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', .92)); const file = new File([blob], 'lulu-kitchen.jpg', { type: 'image/jpeg' });
  try { if (navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file] }); } catch (e) { if (e.name === 'AbortError') return; } const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

// ---------- الصفحات ----------
function howto() {
  const row = (img, n, t, p) => `<div class="kbox khow"><span>${img ? `<img src="img/kitchen/${img}.webp" alt="">` : '<div class="kbar" style="--v:.67;width:78px" aria-hidden="true"><i class="fill"></i><i class="zone" style="inset-inline-start:52%;width:30%"></i><i class="pin"></i></div>'}</span><div><b>${n}. ${t}</b><p>${p}</p></div></div>`;
  show(`${head(`شلون ${g('تلعب', 'تلعبين')}؟`, `مشروب كامل بـ ${SEC} ثانية`)}<div class="kbody2">${row('tub-mango', 1, `${g('اختار', 'اختاري')} المكوّن`, `اسمه مكتوب فوق. ${g('خذه', 'خذيه')} من بار التوبنك.`)}${row('jug-milk', 2, g('اضغط وخلّ إصبعك', 'اضغطي وخلّي إصبعچ'), `الكمية تزيد طول ما ${g('إنت ضاغط', 'إنتِ ضاغطة')}.`)}${row('', 3, g('شيل إصبعك بالأخضر', 'شيلي إصبعچ بالأخضر'), 'من المؤشر يوصل الأخضر، الكمية مضبوطة.')}${row('m-shaker', 4, g('رج، اهرس، ورش', 'رجّي، اهرسي، ورشّي'), `حركات بإصبعك مثل شيفات المحل. ما بيها غلط، بس متعة.`.replace('إصبعك', g('إصبعك', 'إصبعچ')))}${row('heart-gold', 5, g('اربح ميدالية', 'اربحي ميدالية'), `بكل جولة تحدي صغير. كل ${GOLD_AT} ميداليات تفتح القلب الذهبي ${g('لكوبك', 'لكوبچ')}.`)}
    <button class="kbtn" data-a="howok">فهمت، نبدي</button><button class="kbtn line" data-a="rules">النقاط والقوانين</button></div>`);
}
function rules() {
  const [a, b, c] = st.pointsFor; show(`${head('النقاط والقوانين')}<div class="kbody2"><div class="kbox"><h2>النقاط</h2><ul class="krules"><li>نجمة = ${pts(a)}، نجمتين = ${pts(b)}، 3 نجوم = ${pts(c)}.</li><li>${st.tries.total} محاولات باليوم، وتنحسب أحسن وحدة.</li><li>إذا انقطعت الجولة قبل ما تكمل، ما تنحسب محاولة (لحد مرتين باليوم).</li><li>تحدي الشلّة إله دوره، وما ياخذ من المحاولات ولا ينطي نقاط.</li><li>النقاط تنتظر ${st.pendingDays} أيام، وتنضاف من ${g('تشتري', 'تشترين')} والكاشير يحط الختم.</li><li>الحد ${st.month.cap} نقطة بالشهر، و100 نقطة = ختم.</li></ul></div>
    <div class="kbox"><h2>الدرجة من 100</h2><ul class="krules"><li>40 للترتيب، وكل غلطة تنقص 5.</li><li>40 للكمية المضبوطة.</li><li>20 للسرعة.</li><li>من 40 نجمة، من 65 نجمتين، ومن 85 ثلاث نجوم.</li></ul></div>
    ${st.week.on ? `<div class="kbox"><h2>بطل الأسبوع</h2><ul class="krules"><li>من السبت للجمعة، نجمع أحسن درجة من كل يوم${st.week.days < 7 ? `، وتنحسب أحسن ${st.week.days} أيام بس` : ''}.</li><li>الأول ياخذ كوب مجاني${st.week.buy ? ' ويا مشروب مدفوع' : ''}. إذا تعادلوا، يفوز ${st.week.days < 7 ? 'الأسرع' : 'اللي وصل أول'}.</li><li>موظفين المحل ما يدخلون بالترتيب.</li></ul></div>` : ''}<p class="muted" style="margin:0">اللعبة بيها مشروبات من المنيو وترتيب تحضيرها بس. أرقام الميزان للعب وتتغير كل مرة، والمقادير الحقيقية سر المحل.</p></div>`);
}
function drinks(cat = 'all') {
  const list = DRINKS.filter((d) => cat === 'all' || d.cat === cat); const map = new Map(st.drinks.map((x) => [x.id, x])); const day = drinkById(st.daily);
  show(`${head(`${g('اختار', 'اختاري')} المشروب`, st.stars ? `${g('عندك', 'عندچ')} ${starsN(st.stars)}، وكل نجمتين تفتح مشروب` : 'كل نجمتين تفتح مشروب جديد')}<div class="kbody2">${duelRows()}
    <button class="kbox khow" data-drink="${day.id}" style="width:100%;text-align:start;cursor:pointer;color:inherit;background:var(--sun);border-color:var(--sun-line)"><span><img src="${thumb(day.id)}" alt=""></span><div><span class="ktag">صنف اليوم</span><b>${esc(day.name)}</b><p>يتبدل كل يوم الساعة 12 بالليل</p></div></button>
    <div class="kcats" role="group" aria-label="التصنيف">${[['all', 'الكل'], ...Object.entries(CATEGORIES)].map(([k, n]) => `<button data-cat="${k}" aria-pressed="${k === cat}">${esc(n)}</button>`).join('')}</div>
    <div class="kgrid">${list.map((d) => { const x = map.get(d.id); return `<button class="kd${x.open ? '' : ' lock'}${d.id === st.daily ? ' day' : ''}" ${x.open ? `data-drink="${d.id}"` : `data-lock="${x.need}"`}><img src="${thumb(d.id)}" alt="" loading="lazy"><span>${esc(d.name)}</span>${x.open ? starRow(x.stars) : `<span class="need">${I.lock} ${starsN(x.need)}</span>`}</button>`; }).join('')}</div></div>`);
}
function album() {
  const map = new Map(st.drinks.map((x) => [x.id, x])); const { have, total } = st.album;
  show(`${head('ألبوم المنيو', `${have} من ${total} ملصق`)}<div class="kbody2"><div class="kbox"><div class="kprog" role="img" aria-label="${have} من ${total}"><i style="width:${(have / total) * 100}%"></i></div><p style="margin:10px 0 0">${have ? 'كل مشروب جديد يختاره الكاشير وية الختم، ينفتح ملصقه هنا.' : `${g('اشترِ', 'اشتري')} أي مشروب و${g('گول', 'گولي')} للكاشير «ضيفه للألبوم»، ويطلع أول ملصق.`}</p></div>
    <div class="kgrid">${DRINKS.map((d) => { const n = map.get(d.id).sticker; return `<div class="kd${n ? ' day' : ' empty'}"><img src="${thumb(d.id)}" alt="" loading="lazy"><span>${esc(d.name)}</span>${n ? `<span class="ktag" style="position:static">${n > 1 ? `${n} مرات` : 'عندك'}</span>`.replace('عندك', g('عندك', 'عندچ')) : ''}</div>`; }).join('')}</div></div>`);
}
function week() {
  const w = st.week; const c = st.champion; const m = st.mission;
  show(`${head('بطل الأسبوع', w.on ? `ينتهي ${dayName(w.to)} الساعة 12 بالليل` : 'المسابقة واقفة هسه')}<div class="kbody2">
    ${c ? `<div class="knote" style="margin:0"><img class="own-av" src="${esc(charImg('omar', 0))}" alt="" width="52" height="52"><div><b>${c.me ? g('إنت بطل الأسبوع الفات!', 'إنتِ بطلة الأسبوع الفات!') : `${c.gender === 'f' ? 'بطلة' : 'بطل'} الأسبوع الفات: ${esc(c.name)}`}</b>${c.score} درجة وكوب مجاني. مبروك من عمر وكل العائلة.</div></div>` : ''}
    <div class="kbox"><h2>الترتيب هسه</h2>${w.top.length ? `<ol class="klist">${w.top.map((x) => `<li class="${x.me ? 'me' : ''}"><span class="n">${x.position}</span>${x.char ? `<img src="${esc(charImg(x.char, 0))}" alt="">` : ''}<span>${esc(x.name)}${x.me ? ` (${g('إنت', 'إنتِ')})` : ''}</span><span class="g">${x.total}</span></li>`).join('')}</ol>` : `<p class="muted" style="margin:0">بعد ما لعب أحد هذا الأسبوع. ${g('كن', 'كوني')} الأول${g('', 'ى')}!</p>`}
      ${w.staff ? '<p class="muted" style="margin:10px 0 0">موظفين المحل يلعبون، بس ما يدخلون بالترتيب.</p>' : w.me && w.me.position > 1 ? `<p style="margin:10px 0 0">${g('إنت', 'إنتِ')} بالمركز ${w.me.position}، ${w.me.gap ? `باقيل${g('ك', 'چ')} ${deg(w.me.gap)} و${g('تصعد', 'تصعدين')} مركز` : `متعادل${g('', 'ة')} ويا اللي ${g('گدامك', 'گدامچ')}`}.</p>` : ''}</div>
    <div class="kbox"><h2>مهمة الأسبوع</h2><p style="margin:0 0 8px">${esc(m.text)}</p><div class="kprog" role="img" aria-label="${Math.min(m.have, m.goal)} من ${m.goal}"><i style="width:${Math.min(1, m.have / m.goal) * 100}%"></i></div><p class="muted" style="margin:6px 0 0">${m.done ? 'كملت، وانفتح لون ملابس جديد.' : `${Math.min(m.have, m.goal)} من ${m.goal}. الجائزة: لون ملابس جديد ${g('لشخصيتك', 'لشخصيتچ')}.`}</p></div>
    <button class="kbtn" data-a="lobby">${st.tries.left ? g('العب هسه', 'العبي هسه') : 'رجوع'}</button></div>`);
}
function done() {
  run = null; const p = st.pending; const b = st.best;
  show(`${head('خلصت محاولات اليوم', 'ترجع الساعة 12 بالليل', 'card')}<div class="kbody2">${duelRows()}
    ${tomorrow()}
    ${b ? `<div class="kbox khow"><span><img src="${thumb(chosen || st.daily)}" alt=""></span><div><p style="margin:0">أحسن محاولة اليوم</p><b style="font-size:24px">${b.score} من 100</b><span class="kd" style="display:inline-flex;border:0;padding:0;background:none">${starRow(b.stars)}</span></div></div>` : ''}
    ${p.points ? `<div class="kbox"><h2>${pts(p.points)} تنتظر ${g('زيارتك', 'زيارتچ')}</h2><ul class="klist">${p.items.map((x) => `<li><span class="ktag">+${x.points}</span><span>${g('اشترِ', 'اشتري')} لحد ${dayName(x.until)}</span></li>`).join('')}</ul><p style="margin:8px 0 0">أول ما الكاشير يحط ختم الشراء، تنضاف كلها ${g('لكارتك', 'لكارتچ')}.</p></div>
    <a class="kbtn" href="${esc(brand.mapsUrl)}" target="_blank" rel="noopener">${I.pin} ${g('شوف', 'شوفي')} الطريق للمحل</a>` : ''}
    <button class="kbtn line" data-a="practice">${g('تدرب', 'تدربي')} بدون نقاط</button><div class="ktwo" style="margin:0"><button class="kbtn line" data-a="week">بطل الأسبوع</button><button class="kbtn line" data-a="album">ألبوم المنيو</button></div></div>`);
}
// التحديات المفتوحة: كل وحدة بزرها، وتنلعب بأي وقت
const duelRows = () => st.duels.map((x) => `<button class="kbox khow kvs" data-duel="${x.id}"><span><img src="${thumb(x.drink)}" alt=""></span><div><span class="ktag">تحدي</span><b>${esc(x.name)}${x.score == null ? '' : ` ${x.gender === 'f' ? 'جابت' : 'جاب'} ${x.score}`}</b><p>${esc(drinkById(x.drink).name)}<br>باقي ${hoursN(x.hours)}</p></div><em>${g('العب', 'العبي')}</em></button>`).join('');
// التحدي انلعب أو خلص وقته (مثلاً فتح إشعار قديم)
function gone() { duel = null; show(`${head('التحدي', '', 'card')}<div class="kbody2"><div class="kbox"><h2>هذا التحدي خلص</h2><p style="margin:0">${g('لعبت دورك بيه، أو انتهى وقته. شوف النتيجة بالشلّة.', 'لعبتي دورچ بيه، أو انتهى وقته. شوفي النتيجة بالشلّة.')}</p></div>${duelRows()}<button class="kbtn" data-a="crew">${g('شوف', 'شوفي')} الشلّة</button><button class="kbtn line" data-a="lobby">${g('العب', 'العبي')} مطبخ لولو</button></div>`); }
function offline() { show(`${head('ماكو إنترنت', '', 'card')}<div class="kbody2"><div class="kbox"><h2>المحاولة ما انحسبت</h2><p style="margin:0">${g('تأكد', 'تأكدي')} من الاتصال و${g('جرّب', 'جرّبي')} مرة ثانية.</p></div><button class="kbtn" data-a="retry">${g('جرّب', 'جرّبي')} مرة ثانية</button></div>`); }
function fail(e) { show(`${head('مطبخ لولو', '', 'card')}<div class="kbody2"><div class="kbox"><h2>${esc(e.message)}</h2></div><button class="kbtn" data-a="card">رجوع للكارت</button></div>`); }
const refresh = async () => { st = await api(`/card/${token}/kitchen`); };

// ---------- الضغطات ----------
const ACT = {
  // أول ثانية: الضغطة الثانية على «العب» بالكارت توصل هنا، فما نخليها تطلعه من اللعبة
  card() { if (performance.now() - born < 900) return; location.href = toCrew() ? crewUrl() : cardUrl(); }, crew() { location.href = crewUrl(); }, home() { location.href = cardUrl(); }, lobby() { lobby(chosen || st.daily, duel); }, start: begin, how: howto, rules, album: () => album(), week, drinks: () => drinks(), done, close: closeCup, pause: () => pause(true), resume: () => pause(false), quit() { run.quit = true; run.paused = false; $('.kpause', ui)?.remove(); run.over = true; finish(false); }, share: () => share().catch(() => { }),
  howok() { seen.set('lulu_kitchen_how', '1'); lobby(chosen || st.daily, duel); }, again() { if (run?.practice || (run?.duel && !st.tries.left)) lobby.practice = true; lobby(run?.duel ? st.daily : run?.d.id); }, practice() { lobby.practice = true; lobby(st.drinks.find((x) => x.id === chosen)?.open ? chosen : st.daily); }, retry() { boot(); }, resend() { const r = run; r.over = false; finish(result.last.complete); },
  sound(el) { setSound(!soundOn()); unlock(); el.innerHTML = soundOn() ? I.on : I.off; el.setAttribute('aria-pressed', soundOn()); }, tap() { unlock(); const w = lobby.guest || 'lulu'; say(w, 'laugh', puppet, { act: ['laugh', 'tickle', 'hop'][Math.floor(Math.random() * 3)] }); },
};
ui.addEventListener('click', (e) => {
  const t = e.target.closest('[data-a],[data-pick],[data-drink],[data-duel],[data-cat],[data-lock],[data-heart]'); if (!t) return; unlock();
  if (t.dataset.heart) return heart(t.dataset.heart);
  if (t.dataset.duel) { const x = st.duels.find((y) => y.id === Number(t.dataset.duel)); blip('tap'); return x ? lobby(x.drink, x) : gone(); }
  if (t.dataset.pick) return pick(t.dataset.pick, t); if (t.dataset.drink) { blip('tap'); return lobby(Number(t.dataset.drink)); } if (t.dataset.cat) { const y = ui.firstElementChild.scrollTop; drinks(t.dataset.cat); ui.firstElementChild.scrollTop = y; return; }
  if (t.dataset.lock) { blip('bad'); tell(`ينفتح بـ ${starsN(Number(t.dataset.lock))}`); t.animate?.([{ transform: 'translateX(5px)' }, { transform: 'translateX(-5px)' }, { transform: 'none' }], 200); return; } ACT[t.dataset.a]?.(t);
});
const spot = (e) => { const q = root.getBoundingClientRect(); return [e.clientX - q.left, e.clientY - q.top]; }; let finger = null;
ui.addEventListener('pointerdown', (e) => { document.documentElement.removeAttribute('data-kb'); if (e.target.closest('[data-ges]') && !e.button) { e.preventDefault(); unlock(); finger = e.pointerId; gesture('down', ...spot(e)); return; } const h = e.target.closest('[data-hold]'); if (!h || e.button) return; e.preventDefault(); unlock(); try { h.setPointerCapture(e.pointerId); } catch { /* مؤشر انتهى */ } hold(true); });
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) ui.addEventListener(ev, (e) => { if (e.target.closest?.('[data-hold]')) hold(false); });
ui.addEventListener('contextmenu', (e) => { if (e.target.closest('[data-hold],[data-ges]')) e.preventDefault(); });
// الكيبورد: المسافة ضغطة مطوّلة، وEnter يشغّل ويوقّف
addEventListener('keydown', (e) => { document.documentElement.dataset.kb = '1'; if (e.key === 'Escape' && run && !run.over) return pause(!run.paused); if (e.target.closest?.('[data-ges]')) { if (e.key !== ' ' && e.key !== 'Enter') return; e.preventDefault(); unlock(); const m = moving(); if (m) { if (m.M.tap) { if (!e.repeat) beat(m); } else advance(m, .09); } return; } if (!e.target.closest?.('[data-hold]') || e.repeat) { if (e.repeat && e.target.closest?.('[data-hold]')) e.preventDefault(); return; } if (e.key === ' ') { e.preventDefault(); unlock(); holdKey = true; hold(true); } else if (e.key === 'Enter') { e.preventDefault(); unlock(); hold(!stage.s.active); } });
addEventListener('keyup', (e) => { if (e.key === ' ' && holdKey) { holdKey = false; hold(false); } });
// يضغط عالمشهد نفسه حتى يصب، ويدوّر الكوب بإصبعه بشاشة النتيجة. وميلان الموبايل يحرك الكاميرا
let grip = null; const onUi = (t) => t.closest?.('button,a,.ksheet,.kres,.kbody2,.khud,.kpause,.kpicks,.who');
root.addEventListener('pointerdown', (e) => { if (e.button || onUi(e.target)) return; unlock(); if (run?.move) { e.preventDefault(); finger = e.pointerId; gesture('down', ...spot(e)); return; } if (stage.s.mode === 'done') { grip = { x: e.clientX, id: e.pointerId, turn: true }; return; } if (run && !run.over && $('[data-hold]', ui)) { e.preventDefault(); grip = { id: e.pointerId }; hold(true); } });
addEventListener('pointermove', (e) => { if (finger === e.pointerId) { gesture('move', ...spot(e)); return; } if (e.pointerType === 'mouse' || grip) { const r = root.getBoundingClientRect(); stage.aim((e.clientX - r.left) / r.width * 2 - 1, (e.clientY - r.top) / r.height * 2 - 1); } if (grip?.turn && e.pointerId === grip.id) { stage.turn((e.clientX - grip.x) * .012); grip.x = e.clientX; } });
for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, (e) => { if (finger === e.pointerId) { finger = null; gesture('up'); return; } if (!grip || e.pointerId !== grip.id) return; if (grip.turn) stage.drop(); else hold(false); grip = null; });
let lean = null; addEventListener('deviceorientation', (e) => { if (e.gamma == null || grip) return; lean ||= { g: e.gamma, b: e.beta }; lean.g += (e.gamma - lean.g) * .01; lean.b += (e.beta - lean.b) * .01; stage.aim((e.gamma - lean.g) / 18, (e.beta - lean.b) / 22); });
root.addEventListener('pointerup', (e) => { if (stage.s.mode !== 'seal' || !run || run.over) return; const r = root.getBoundingClientRect(); if (stage.hit(e.clientX - r.left, e.clientY - r.top)) { unlock(); closeCup(); } });

async function boot() {
  if (!token) { location.replace('/'); return; }
  try { const [k, c] = await Promise.all([api(`/card/${token}/kitchen`), api(`/card/${token}`)]); st = k; card = c.card; brand = c.brand; g = gx(card.gender); } catch (e) { return e.status === 0 ? offline() : fail(e); }
  if (!st.enabled) return fail({ message: 'المطبخ مسكّر هسه، نرجع قريباً' });
  const v = params.get('v'); if (v === 'album') return album(); if (v === 'week') return week(); if (v === 'drinks') return drinks(); const want = Number(params.get('drink')); if (st.drinks.find((x) => x.id === want)?.open) chosen = want;
  // العدّاد يبدي من تنرسم الشاشة فعلاً، حتى بالموبايل البطيء
  born = Infinity; const shown = () => { if (born === Infinity) born = performance.now(); }; requestAnimationFrame(() => requestAnimationFrame(shown)); setTimeout(shown, 5000); const vs = Number(params.get('duel')); if (vs) { duel = st.duels.find((x) => x.id === vs) || null; if (!duel) return gone(); chosen = duel.drink; }
  if (!seen.get('lulu_kitchen_how')) return howto(); lobby(chosen || st.daily, duel);
}
// زر الرجوع مال الموبايل أو سحبة الحافة بنص الجولة: توكف اللعبة، ما تطلعه. وبره الجولة يرجع طبيعي
function guard() { if (!history.state?.k) history.pushState({ k: 1 }, ''); }
addEventListener('popstate', () => { if (run && !run.over) { guard(); pause(true); return; } location.replace(toCrew() ? crewUrl() : cardUrl()); });
window.addEventListener('pageshow', (e) => { if (e.persisted) boot(); });
boot();
