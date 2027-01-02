// واجهة الزبون: مشهد الشخصية الحية (تحچي، تجاوب، تلبس)، وكارت مطبخ لولو، وشريط التنقل
import { tileUrl, inkOf, hexOf, rgbOf } from './fabric.js';
import { $, api, esc, gx, toast, charImg, fullCharImg } from './common.js';
import { logoLockup } from './art.js';
import { createLiving, asFilm } from './living.js';
import { filmKey } from './film.js';
import { lookOpts } from './look.js';
import { isXmas, xmasCharSrc } from './xmas.js';
import { unlock, say, blip, soundOn, setSound, warm } from './sound.js';
import { hearts } from './pets.js';
import { roomHtml, fitRoom, launching } from './launch.js';
import { drinkById, STYLES } from '/shared/kitchen.js';
import { dropsN } from '/shared/shilla.js';
import { starsN, posName } from '/shared/league.js';
import { characterByKey, MAKER } from '/shared/program.js';

const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
export const ICON = {
  home: svg('<path d="M4 11.2 12 4l8 7.2V20h-5.500v-5.500h-5V20H4z"/>'), star: svg('<path d="m12 3.500 2.6 5.500 6 .8-4.400 4.200 1.100 6L12 17.100 6.700 20l1.100-6-4.400-4.200 6-.8z"/>'),
  qr: svg('<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2.500v2.500H14zM18 18h2v2h-2zM18.500 14H20M14 19.500V20"/>'), cup: svg('<path d="M6 8h12l-1.300 12.500H7.300zM5 8h14M9 8l.700-3h4.600l.700 3M12 5V2.500"/>'),
  me: svg('<circle cx="12" cy="8" r="4"/><path d="M4.500 20.500c.7-4 3.700-6 7.500-6s6.800 2 7.500 6"/>'), hanger: svg('<path d="M12 9V7.700a2.200 2.200 0 1 0-2.200-2.200M12 9l8.700 6.600c1 .8.500 2.400-.8 2.400H4.100c-1.300 0-1.800-1.600-.8-2.400z"/>'),
  on: svg('<path d="M4 9.500v5h3.500L12 19V5L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>'), off: svg('<path d="M4 9.500v5h3.500L12 19V5L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5"/>'),
  chat: svg('<path d="M4 5h16v11H11l-4.500 4v-4H4zM8 9h8M8 12h5"/>'), lock: svg('<path d="M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3"/>'), close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  gift: svg('<path d="M4 11h16v9H4zM3 7.500h18V11H3zM12 7.500V20M12 7.500S7 7.500 7 5.200C7 2.800 11 3 12 7.500zM12 7.500s5 0 5-2.300C17 2.800 13 3 12 7.500z"/>'), next: svg('<path d="M15 5l-7 7 7 7"/>'), check: svg('<path d="M5 12.500l4.500 4.500L19 7.500"/>'),
  book: svg('<path d="M12 6.500C9.500 4.700 6.500 4.500 4 5v13.500c2.500-.5 5.500-.3 8 1.500 2.500-1.800 5.500-2 8-1.500V5c-2.500-.5-5.500-.3-8 1.500zM12 6.500V20"/>'), cupwin: svg('<path d="M7.500 4h9v5.500a4.500 4.500 0 0 1-9 0zM7.500 5.500H4.500c0 3 1 4.700 3.300 5M16.500 5.500h3c0 3-1 4.700-3.300 5M12 14v3.500M8.500 20h7M9.500 17.500h5"/>'), flag: svg('<path d="M6 21V4M6 5h11l-2.500 3.500L17 12H6"/>'),
  menu: svg('<path d="M6 3.500h12v17H6zM9 8h6M9 11.500h6M9 15h3.500"/>'), pin: svg('<path d="M12 21s6.500-6.200 6.500-11a6.500 6.500 0 0 0-13 0C5.500 14.800 12 21 12 21z"/><circle cx="12" cy="10" r="2.300"/>'), call: svg('<path d="M5 4h4l1.700 4.300-2.200 1.600a11.500 11.500 0 0 0 5.600 5.600l1.600-2.200L20 15v4c0 .8-.7 1.300-1.400 1.200C10.700 19.400 4.600 13.300 3.800 5.400 3.700 4.700 4.200 4 5 4z"/>'),
  card: svg('<path d="M3.500 5.500h17v13h-17z"/><circle cx="9" cy="10.700" r="2"/><path d="M5.800 16c.5-1.700 1.700-2.500 3.200-2.500s2.700.8 3.200 2.500M14.500 10h3.500M14.500 13.500h3.500"/>'), cam: svg('<path d="M7.500 3.500h9a4 4 0 0 1 4 4v9a4 4 0 0 1-4 4h-9a4 4 0 0 1-4-4v-9a4 4 0 0 1 4-4z"/><circle cx="12" cy="12" r="3.800"/><path d="M17 7h.01"/>'), crew: svg('<circle cx="9" cy="8.500" r="3.200"/><path d="M3 19c.5-3.400 2.800-5.200 6-5.200s5.500 1.800 6 5.200M15.500 5.800a3 3 0 0 1 0 5.600M17.500 14.300c2 .6 3.200 2.200 3.500 4.700"/>'),
};
const few = (n, one, two, f, many) => (n === 1 ? one : n === 2 ? two : n >= 3 && n <= 10 ? `${n} ${f}` : `${n} ${many}`);
const ptsN = (n) => few(n, 'نقطة وحدة', 'نقطتين', 'نقاط', 'نقطة');
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const rnd = (a) => a[Math.floor(Math.random() * a.length)];
const cupPic = (id) => `img/kitchen/d-${id}.webp`;
const dayLabel = (ymd) => new Intl.DateTimeFormat('ar-IQ-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${ymd}T12:00:00Z`));

let el = null, ctx = null, puppet = null, shown = '', topic = 0, answer = null, sheet = null, trying = null, idle = 0, taps = 0, building = false;
const card = () => ctx.state().card;
const G = () => gx(card().gender);
const charG = () => gx(ctx.state().brand.characters?.find((c) => c.key === card().character.key)?.gender || 'f');
const shillaUrl = (q = '') => `/shilla.html?t=${encodeURIComponent(ctx.token)}${q}`;
const kitchenUrl = (v = '') => `/kitchen.html?t=${encodeURIComponent(ctx.token)}${v ? `&v=${v}` : ''}`;

// وقت اليوم يغيّر إضاءة المشهد: صبح، عصر، ليل
const timeOf = (h = new Date().getHours()) => (h >= 5 && h < 11 ? 'morning' : h >= 11 && h < 17 ? 'day' : h >= 17 && h < 20 ? 'sunset' : 'night');

export function mountHome(root, c) {
  el = root; ctx = c;
  el.innerHTML = `<div class="hs-bg" aria-hidden="true">${roomHtml()}</div>
    <header class="hs-top"><div class="hs-logo">${logoLockup({ size: 0.86 })}</div><div class="hs-tools"><button class="hs-ic tx" type="button" data-h="wardrobe">${ICON.hanger}<span></span></button><button class="hs-ic" type="button" data-h="sound"></button></div></header>
    <div class="hs-hello"><div><h1 id="hsHello"></h1><p id="hsTier"></p></div><button type="button" class="hs-real" id="hsReal" data-h="sign" hidden></button></div>
    <button class="hs-char" id="hsChar" type="button"></button>
    <img class="hs-cup" id="hsCup" alt="" hidden>
    <button class="hs-pet" type="button" data-pet="home" hidden></button>
    <div class="hs-in"><div class="hs-say" id="hsSay"><div class="hs-bub"><p id="hsText" aria-live="polite"></p></div><div class="hs-re" id="hsRe"></div></div></div>`;
  el.addEventListener('click', onClick); fitRoom(); new ResizeObserver(() => { if (!launching()) fitRoom(); }).observe(el);
  el.addEventListener('pointermove', (e) => { const r = $('#hsChar').getBoundingClientRect(); puppet?.look((e.clientX - r.left - r.width / 2) / 150, (e.clientY - r.top - r.height * .28) / 190, 1500); });
  document.addEventListener('pointerdown', unlock, { passive: true });
  // حركة صغيرة لوحدها كل كم ثانية، حتى تبقى حيّة
  setInterval(() => { if (!puppet || document.hidden || calm() || sheet || Date.now() - idle < 11000 || el.offsetParent === null) return; idle = Date.now(); puppet.act(rnd(['nod', 'hop', 'wave', 'laugh', 'nod'])); }, 4000);
}

// توقيع عمر: شخصية حقيقية، صاحب المحل ومصمّم التطبيق
function openSign() {
  const c = characterByKey(card().character.key); const r = c?.real; if (!r) return;
  const d = document.createElement('dialog'); d.className = 'sign'; d.setAttribute('aria-labelledby', 'sgT');
  d.innerHTML = `<div class="sg-p"><img src="${esc(fullCharImg(c.key, 0))}" alt="" width="220" height="300"></div>
    <p class="sg-l">${esc(r.line)}</p><h2 id="sgT">${esc(r.title)}</h2><p class="sg-r">${esc(r.role)}</p><p class="sg-m">${esc(r.more)}</p>
    <div class="sg-b"><a class="btn gold" href="${esc(MAKER.url)}" target="_blank" rel="noopener"><span dir="ltr">@${esc(MAKER.handle)}</span></a><button type="button" class="btn ghost" value="x">${G()('ارجع', 'ارجعي')}</button></div>`;
  d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('button')) d.close(); }); d.addEventListener('close', () => { d.remove(); $('#hsReal')?.focus({ preventScroll: true }); });
  document.body.append(d); d.showModal(); puppet?.act('nod');
}

export async function updateHome(prev) {
  const c = card(); const g = G(); const me = charG(); const first = (c.name || '').trim().split(/\s+/)[0];
  el.dataset.time = timeOf(); $('#hsHello').textContent = first ? `${g('هلا بيك', 'هلا بيچ')} يا ${first}` : g('هلا بيك', 'هلا بيچ');
  $('#hsTier').innerHTML = `<span>${c.tier.emoji} ${esc(c.tier.name)}</span>`;
  el.classList.toggle('own', c.character.key === 'omar'); // عمر: هالة ذهبية ثلاثية الأبعاد وراه
  const real = characterByKey(c.character.key)?.real; const rl = $('#hsReal', el); rl.hidden = !real; rl.innerHTML = real ? `<b>${esc(real.title)}</b><small>${esc(real.line)}</small>` : ''; // سطر ذهبي صغير يم الترحيب
  const sb = $('[data-h="sound"]', el); sb.innerHTML = soundOn() ? ICON.on : ICON.off; sb.setAttribute('aria-label', soundOn() ? 'اطفي الصوت' : 'شغّل الصوت');
  el.dataset.char = c.character.key; // لولو وليو أطفال: طولهم بالمشهد أقصر من الكبار (home.css)
  const wb = $('[data-h="wardrobe"]', el); const fresh = c.kitchen?.wardrobe?.today && !c.kitchen.wardrobe.today.worn; wb.classList.toggle('new', Boolean(fresh)); wb.querySelector('span').textContent = fresh ? 'ستايل اليوم' : g('غيّر ملابسي', 'غيّري ملابسي'); $('#hsChar').setAttribute('aria-label', `${c.character.name}: ${g('اضغط حتى', 'اضغطي حتى')} ${me('يرد', 'ترد')} ${g('عليك', 'عليچ')}`);
  if (!answer) speak();
  await dress(); warm(c.character.key);
  if (prev) react(prev, c);
}
// شخصيتك تدخل المشهد ورا الدخولية وتسلّم
export const enter = () => { idle = Date.now(); setTimeout(() => puppet?.act('wave'), 520); };
// تحچي بصوتها: الجملة اللي تنسمع هي اللي تنكتب بالفقاعة، وبعدها ترجع السالفة
let airT = 0;
function voice(kind, act) {
  return say(card().character.key, kind, puppet, { act, line(text, ms) {
    if (kind === 'laugh' || sheet) return; const p = $('#hsText'); if (!p) return; const b = p.closest('.hs-bub'); p.textContent = text; b.classList.add('air'); clearTimeout(airT);
    airT = setTimeout(() => { b.classList.remove('air'); if (answer) p.textContent = answer.answer; else speak(); }, ms + 1100);
  } });
}
// اللي صار هسه (ختم، كوب، رتبة) ترد عليه الشخصية فوراً
function react(a, c) {
  const k = c.character.key;
  if (c.rewards > a.rewards) voice('win', 'dance'); else if (c.totalStamps > a.totalStamps) voice(k === 'lulu' ? 'stamp' : 'praise', 'hop'); else if (c.points && a.points && c.points.total > a.points.total) puppet?.act('wow');
}

async function dress(over = trying || {}) {
  const c = card(); const o = lookOpts(c, over); const id = JSON.stringify(o); const l = { ...(c.look || {}), ...over };
  const cup = $('#hsCup'); cup.hidden = l.prop !== 'cup' || (c.season?.kind === 'ramadan' && c.season.before); /* ماكو مشروب گدام صايم */ if (l.prop === 'cup') cup.src = cupPic(c.kitchen?.daily || 8);
  if (id === shown || building) return; building = true; shown = id; const box = $('#hsChar');
  try {
    const film = asFilm(o); const same = puppet && !!puppet.film === film && (!film || puppet.key === filmKey(o));
    if (same) await puppet.set(o); else {
      const fresh = !puppet; puppet?.destroy(); puppet = null;
      puppet = await createLiving(box, o, { lost: () => { puppet = null; shown = ''; flat(o); } });
      if (fresh) { idle = Date.now(); if (!launching()) setTimeout(() => puppet?.act('wave'), 700); }
    }
  } catch { puppet?.destroy(); puppet = null; flat(o); }
  building = false; if (JSON.stringify(lookOpts(card(), trying || {})) !== shown) dress();
}
const flat = (o) => { const n = o.stage === 'x' ? 0 : o.stage; $('#hsChar').innerHTML = `<img src="${esc(o.stage === 'x' ? xmasCharSrc(o.key) : fullCharImg(o.key, n))}" data-fb="${esc(charImg(o.key, n))}" alt="">`; };

// ---------- الكلام ----------
const drinkCard = (d) => `<a class="hs-dr" href="${esc(ctx.state().brand.menuUrl || '#')}" rel="noopener"><img src="${cupPic(d.id)}" alt="" width="42" height="59"><span><b>${esc(d.name)}</b><small>${d.price.toLocaleString('en')} دينار</small></span></a>`;
function speak() {
  const t = card().talk || []; if (!t.length) { $('#hsText').textContent = card().character.lines?.[0] || ''; $('#hsRe').innerHTML = ''; return; }
  const x = t[topic % t.length]; answer = null; $('#hsText').textContent = x.text; puppet?.mood(x.mood);
  $('#hsRe').innerHTML = x.replies.map((r, i) => `<button type="button" data-re="${i}">${esc(r.label)}</button>`).join('');
}
function reply(i) {
  const t = card().talk; const r = t[topic % t.length].replies[i]; if (!r) return; const g = G(); answer = r; blip('tap');
  const go = { play: g('ابدي اللعب', 'ابدي اللعب'), album: g('افتح الألبوم', 'افتحي الألبوم'), wardrobe: g('افتح الخزانة', 'افتحي الخزانة'), map: g('افتح الموقع', 'افتحي الموقع'), duel: g('العب التحدي', 'العبي التحدي'), looktoday: g('افتح الخزانة', 'افتحي الخزانة'), lookshot: g('صوّر لوكي', 'صوّري لوكي'), shilla: g('افتح الشلّة', 'افتحي الشلّة'), qr: g('افتح كودي', 'افتحي كودي') }[r.go];
  if (r.go === 'looktoday') wearToday();
  $('#hsText').textContent = r.answer;
  $('#hsRe').innerHTML = `${r.drink ? drinkCard(r.drink) : ''}${go ? `<button type="button" class="on" data-go="${r.go}">${go}</button>` : ''}<button type="button" class="q" data-h="topic">${g('سولفلي بعد', 'سولفيلي بعد')}</button>`;
  clearTimeout(airT); $('#hsText').closest('.hs-bub').classList.remove('air'); puppet?.act(rnd(['nod', 'hop', 'nod'])); idle = Date.now();
}
export function goTo(k) {
  if (k === 'shilla') location.href = shillaUrl(); else if (k === 'duel') location.href = card().shilla?.turn ? `${kitchenUrl()}&duel=${card().shilla.turn.id}` : shillaUrl(); else if (k === 'play') location.href = kitchenUrl(); else if (k === 'album' || k === 'week') location.href = kitchenUrl(k); else if (k === 'wardrobe' || k === 'looktoday') openWardrobe(); else if (k === 'lookshot') lookShot();
  else if (k === 'map') window.open(ctx.state().brand.mapsUrl, '_blank', 'noopener'); else if (k === 'qr') ctx.openCode();
}
function onClick(e) {
  const b = e.target.closest('button'); if (!b) return; unlock();
  if (b.dataset.re) return reply(+b.dataset.re);
  if (b.dataset.go) return goTo(b.dataset.go);
  const h = b.dataset.h; if (h === 'sign') return openSign();
  if (h === 'sound') { setSound(!soundOn()); b.innerHTML = soundOn() ? ICON.on : ICON.off; b.setAttribute('aria-label', soundOn() ? 'اطفي الصوت' : 'شغّل الصوت'); if (soundOn()) voice('hello', 'wave'); return; }
  if (h === 'wardrobe') return openWardrobe();
  if (h === 'topic') { topic++; speak(); puppet?.act('nod'); return; }
  if (b.id === 'hsChar') {
    // كل لمسة إلها حركة وصوت يناسبها: ترحيب، ضحكة، سؤال، دعوة للعب، ورقصة
    const T = [['hello', 'wave'], ['laugh', 'laugh'], ['chat', 'nod'], ['laugh', 'spin'], ['play', 'hop'], ['laugh', 'dance']]; const [kind, act] = T[taps++ % T.length]; idle = Date.now(); hearts(b);
    voice(kind, act).then((ms) => { if (!ms && !sheet && (kind === 'chat' || kind === 'play')) { topic++; speak(); } });
  }
}
// ---------- الخزانة ----------
const Q = [
  { q: ['شنو تحب تلبس بالطلعات؟', 'شنو تحبين تلبسين بالطلعات؟'], a: [['شي مريح وهادي', 'calm'], ['ألوان تضحك', 'fun'], ['أنيق ومرتب', 'classy'], ['شي يلفت النظر', 'bold']] },
  { q: ['أي مشروب يشبهك؟', 'أي مشروب يشبهچ؟'], a: [['حليب الذرة الدافي', 'calm'], ['ماتشا الفراولة', 'fun'], ['سبانيش لاتيه', 'classy'], ['دبل إسبريسو', 'bold']] },
  { q: ['وية الربع، انت…', 'وية الربع، انتِ…'], a: [['أسمع أكثر مما أحچي', 'calm'], ['أضحّك الكل', 'fun'], ['أرتب الطلعة', 'classy'], ['أقترح المغامرة', 'bold']] },
];
let quiz = null;
export function openWardrobe(tab = null) {
  const c = card(); if (!c.kitchen?.wardrobe) return; ctx.goTab('home'); scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' });
  if (!sheet) {
    sheet = document.createElement('section'); sheet.className = 'wd'; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-label', 'خزانة الملابس'); document.body.append(sheet); document.documentElement.classList.add('wd-on');
    sheet.addEventListener('click', onSheet); sheet.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeWardrobe(); }); requestAnimationFrame(() => sheet?.classList.add('in'));
  }
  quiz = null; sheet.dataset.cur = tab || sheet.dataset.cur || 'looks'; paintSheet(); $('[aria-selected="true"]', sheet)?.focus({ preventScroll: true });
}
export function closeWardrobe() { if (!sheet) return; const s = sheet; sheet = null; trying = null; dress(); s.classList.remove('in'); document.documentElement.classList.remove('wd-on'); setTimeout(() => s.remove(), 260); $('[data-h="wardrobe"]', el)?.focus({ preventScroll: true }); }
function paintSheet() {
  const c = card(); const g = G(); const w = c.kitchen.wardrobe; const l = { ...c.look, ...(trying || {}) }; const tab = sheet.dataset.cur; const key = c.character.key; const at = sheet.dataset.was === tab ? sheet.querySelector('.wd-items')?.scrollLeft || 0 : 0; sheet.dataset.was = tab;
  const tabs = [['looks', 'ستايلات'], ['color', 'اللون'], ['pat', 'النقشة'], ['prop', 'الإكسسوار'], ['outfit', 'الزي'], ['char', 'الشخصية'], ['style', g('ذوقك', 'ذوقچ')]];
  const item = (type, v, label, pic, open, on) => `<button type="button" class="wd-i${open ? '' : ' no'}" data-w="${type}" data-v="${esc(String(v))}" aria-pressed="${on}"${open ? '' : ` aria-label="${esc(label)}، مقفول"`}><span class="p">${pic}${open ? '' : `<i>${ICON.lock}</i>`}</span><b>${esc(label)}</b></button>`;
  let body = '';
  if (tab === 'looks') {
    const t = w.today; const have = w.looks.filter((x) => x.kept).length; const on = (x) => l.color === x.color && (l.pat || 'plain') === x.pat && (l.prop || 'none') === x.prop;
    const one = (x) => (x.kept ? `<button type="button" class="wd-i" data-w="wear" data-v="${x.key}" aria-pressed="${on(x)}"><span class="p" data-look="${x.key}">${garment(x, c.gender)}</span><b>${esc(x.name)}</b></button>`
      : `<button type="button" class="wd-i q" data-w="soon" aria-label="ستايل بعده مفاجأة"><span class="p"><em>؟</em></span><b>مفاجأة</b></button>`);
    const kept = w.looks.filter((x) => x.kept && x.key !== t.key); const left = w.looks.filter((x) => !x.kept && x.key !== t.key);
    body = `<button type="button" class="wd-day${t.worn ? ' done' : ''}" data-w="${t.worn ? 'shot' : 'today'}"><span class="p" data-look="${t.key}">${garment(t, c.gender)}</span><span class="tx"><small>${t.worn ? `${g('لابسه اليوم', 'لابسته اليوم')} ✓` : 'ستايل اليوم'}</small><b>${esc(t.name)}</b><i>${t.worn ? 'باچر ستايل جديد' : `${g('البسه ويبقى إلك', 'البسيه ويبقى إلچ')}`}</i><em>${t.worn ? g('صوّر لوكك', 'صوّري لوكچ') : g('البسه هسة', 'البسيه هسة')}</em></span></button>`
      + `<div class="wd-n"><b class="tnum">${have}</b><span>من ${w.looks.length}</span><small>${have < 7 ? `باقي ${7 - have} ${g('وينفتحلك', 'وينفتحلچ')} التطريز الذهبي` : have < w.looks.length ? `باقي ${w.looks.length - have} وتكمل الخزانة` : 'الخزانة كاملة 👑'}</small></div>` + kept.map(one).join('') + left.slice(0, 4).map(one).join('') + (left.length > 4 ? `<div class="wd-n"><b class="tnum">+${left.length - 4}</b><small>ستايلات ${g('تنتظرك', 'تنتظرچ')}</small></div>` : '');
  }
  if (tab === 'pat') body = w.pats.map((o) => item('pat', o.key, o.name, o.key === 'plain' ? '<span class="swc base"></span>' : `<span class="swc fab" style="${fabricCss(w.colors.find((x) => x.key === l.color)?.c, o.key)}"></span>`, o.open, (l.pat || 'plain') === o.key)).join('');
  if (tab === 'outfit') body = (isXmas() ? item('outfit', 'x', 'زي الكريسمس', `<img src="${esc(xmasCharSrc(key))}" alt="">`, true, l.outfit == null) : '') + w.outfits.map((o) => item('outfit', o.i, c.tiers[o.i]?.name || '', `<img src="${esc(fullCharImg(key, o.i))}" alt="" loading="lazy">`, o.open, (l.outfit ?? (isXmas() ? 'x' : c.character.stage)) === o.i)).join('');
  if (tab === 'color') body = w.colors.map((o) => item('color', o.key, o.name, `<span class="swc${o.c ? '' : ' base'}" style="--c:${o.c || 'transparent'}"></span>`, o.open, l.color === o.key)).join('');
  if (tab === 'prop') body = w.props.map((o) => item('prop', o.key, o.key === 'cup' ? g('صنف اليوم', 'صنف اليوم') : o.name, o.key === 'none' ? '<span class="swc none"></span>' : `<img src="${o.key === 'cup' ? cupPic(c.kitchen.daily || 8) : `img/live/wear/${o.key}.webp`}" alt="" loading="lazy">`, o.open, l.prop === o.key)).join('');
  if (tab === 'char') body = [...ctx.state().brand.characters].sort((a, b) => (a.gender === c.gender ? 0 : 1) - (b.gender === c.gender ? 0 : 1)).map((x) => item('char', x.key, x.name, `<img class="f" src="${esc(charImg(x.key, c.character.stage))}" alt="" loading="lazy">`, true, x.key === key)).join('');
  if (tab === 'style') {
    const st = STYLES.find((x) => x.key === c.look?.style);
    body = quiz ? `<div class="wd-q"><p>${quiz.n + 1} من ${Q.length}</p><h3>${g(...Q[quiz.n].q)}</h3><div>${Q[quiz.n].a.map(([t, k]) => `<button type="button" data-q="${k}">${t}</button>`).join('')}</div></div>`
      : st ? `<div class="wd-q"><h3>${g('ستايلك', 'ستايلچ')}: ${esc(st.name)}</h3><p>${esc(st.text)}. ${g('كل الألوان والإكسسوارات المفتوحة تكدر تبدلها بأي وقت.', 'كل الألوان والإكسسوارات المفتوحة تكدرين تبدليها بأي وقت.')}</p></div>`
        : `<div class="wd-q"><h3>${g('خليني ألبس مثل ذوقك', 'خليني ألبس مثل ذوقچ')}</h3><p>3 أسئلة سريعة، و${g('ينفتحلك', 'ينفتحلچ')} لون هدية.</p><div><button type="button" class="on" data-q="go">${g('يلا نبدي', 'يلا نبدي')}</button></div></div>`;
  }
  const lk = trying && locked(trying);
  sheet.innerHTML = `<div class="wd-h"><h2>خزانة ${esc(c.character.name)}</h2><button type="button" class="hs-ic" data-w="close" aria-label="سد الخزانة">${ICON.close}</button></div>
    <div class="wd-t" role="tablist">${tabs.map(([k, n]) => `<button type="button" role="tab" aria-selected="${k === tab}" data-t="${k}">${n}</button>`).join('')}</div>
    <div class="${tab === 'style' ? 'wd-style' : `wd-items${tab === 'looks' ? ' looks' : ''}`}">${body}</div>
    ${lk ? `<div class="wd-lock" role="status"><span>${ICON.lock}<span>${g('دا تجربه بس. حتى ينفتحلك', 'دا تجربيه بس. حتى ينفتحلچ')}: <b>${esc(lk.why)}</b></span></span>${lk.play ? `<button type="button" data-go="play">${g('العب وافتحه', 'العبي وافتحيه')}</button>` : ''}</div>` : ''}`;
  const it = sheet.querySelector('.wd-items'); if (it) { it.scrollLeft = at; if (!at) it.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }
  if (tab === 'looks') { const looks = [w.today, ...w.looks]; const list = [...sheet.querySelectorAll('[data-look]')].map((box) => { const x = looks.find((y) => y.key === box.dataset.look); return { box, look: { color: x.color, pat: x.pat, prop: x.prop } }; }); import('./look-pic.js').then((m) => m.lookPics(c, list)).catch(() => {}); }
}
function locked(o) {
  const c = card(); const w = c.kitchen.wardrobe;
  if ('outfit' in o) { if (o.outfit == null) return null; const x = w.outfits.find((y) => y.i === o.outfit); return x && !x.open ? { why: `رتبة ${c.tiers[o.outfit]?.name}`, play: false } : null; }
  const x = 'color' in o ? w.colors.find((y) => y.key === o.color) : 'pat' in o ? w.pats.find((y) => y.key === o.pat) : w.props.find((y) => y.key === o.prop); return x && !x.open ? { why: x.why, play: true } : null;
}
async function onSheet(e) {
  const b = e.target.closest('button'); if (!b) return; unlock();
  if (b.dataset.t) { trying = null; quiz = null; dress(); sheet.dataset.cur = b.dataset.t; paintSheet(); $(`[data-t="${b.dataset.t}"]`, sheet)?.focus({ preventScroll: true }); return; }
  if (b.dataset.go) return goTo(b.dataset.go);
  if (b.dataset.q) {
    if (b.dataset.q === 'go') quiz = { n: 0, got: [] }; else { quiz.got.push(b.dataset.q); quiz.n++; blip('tap'); }
    if (quiz.n >= Q.length) { const n = {}; quiz.got.forEach((k) => { n[k] = (n[k] || 0) + 1; }); const best = [...quiz.got].sort((x, y) => n[y] - n[x])[0]; quiz = null; await save({ style: best }); voice('praise', 'dance'); toast(`${G()('ستايلك', 'ستايلچ')} ${STYLES.find((x) => x.key === best).name}، وانفتح لون هدية`, 'ok'); sheet && (sheet.dataset.cur = 'color'); }
    if (sheet) { paintSheet(); $('.wd-q h3', sheet)?.setAttribute('tabindex', '-1'); $('.wd-q h3', sheet)?.focus({ preventScroll: true }); } return;
  }
  const t = b.dataset.w; if (!t) return; if (t === 'close') return closeWardrobe();
  if (t === 'today') { b.disabled = true; return wearToday(); }
  if (t === 'shot') return lookShot();
  if (t === 'soon') { blip('tap'); toast(G()('كل يوم ينكشف ستايل جديد، وينتظرك لحد 12 بالليل', 'كل يوم ينكشف ستايل جديد، وينتظرچ لحد 12 بالليل')); return; }
  if (t === 'wear') { trying = null; blip('tap'); await save({ wear: b.dataset.v }); puppet?.act('spin'); if (sheet) { paintSheet(); sheet.querySelector(`[data-w="wear"][data-v="${b.dataset.v}"]`)?.focus({ preventScroll: true }); } return; }
  if (t === 'char') { if (b.dataset.v === card().character.key) return; b.disabled = true; await ctx.setCharacter(b.dataset.v); warm(card().character.key); voice('hello', 'wave'); if (sheet) paintSheet(); return; }
  const v = t === 'outfit' ? (b.dataset.v === 'x' ? null : +b.dataset.v) : b.dataset.v; const o = { [t]: t === 'outfit' && !isXmas() && v === card().character.stage ? null : v }; blip('tap');
  if (locked({ [t]: v })) { trying = { [t]: v }; await dress(trying); puppet?.act('wow'); paintSheet(); return; }
  trying = null; await save(o); puppet?.act(rnd(['hop', 'spin', 'nod'])); if (sheet) paintSheet();
  sheet?.querySelector(`[data-w="${t}"][data-v="${b.dataset.v}"]`)?.focus({ preventScroll: true });
}
// ستايل اليوم: ينلبس بضغطة ويبقى بالخزانة، وباچر واحد غيره
export async function wearToday() {
  const g = G(); trying = null; const had = card().kitchen.wardrobe.looks.filter((x) => x.kept).length; await save({ today: true }); const w = card().kitchen.wardrobe; if (!w.today.worn) return; const n = w.looks.filter((x) => x.kept).length;
  puppet?.act('spin'); hearts($('#hsChar')); voice('praise', 'dance'); if (n > had) toast(n === w.looks.length ? `${g('كمّلت', 'كمّلتي')} الخزانة كلها! ${n} ستايل 👑` : `«${w.today.name}» صار ${g('إلك', 'إلچ')}. ${g('خزانتك', 'خزانتچ')} ${n} من ${w.looks.length}`, 'ok');
  updateHome(); if (sheet) { paintSheet(); sheet.querySelector('.wd-day')?.focus({ preventScroll: true }); }
}
// صورة ستوري باللوك الحالي: يشاركها الزبون مثل ما هي
export async function lookShot() { toast('نجهز الصورة…'); try { const m = await import('./look-story.js'); await m.shareLook(card(), G()); } catch { toast('ما كدرنا نجهز الصورة، جرّبوا مرة ثانية', 'err'); } }
// قطعة ملابس صغيرة بلون الستايل ونقشته
const fabricCss = (hex, pat) => { const c = hex ? rgbOf(hex) : [.72, .2, .16]; const u = tileUrl(pat, hexOf(inkOf(c, pat))); return `background-color:${hexOf(c)};background-image:linear-gradient(100deg,rgba(255,255,255,.26),transparent 34%,rgba(40,8,0,.24))${u ? `,url(&quot;${u}&quot;)` : ''}`; };
const garment = (x, gender) => { const hex = card().kitchen.wardrobe.colors.find((c) => c.key === x.color)?.c; return `<span class="gar ${gender === 'f' ? 'f' : 'm'}" style="${fabricCss(hex, x.pat)}"></span>${x.prop && x.prop !== 'none' ? `<img class="pp${x.prop === 'cup' ? ' cup' : ''}" src="${x.prop === 'cup' ? cupPic(card().kitchen.daily || 8) : `img/live/wear/${x.prop}.webp`}" alt="">` : ''}`; };
async function save(o) { try { const r = await api(`/card/${encodeURIComponent(ctx.token)}/look`, { method: 'PUT', body: o }); ctx.setCard(r.card); await dress(); const b = $('.bq'); if (b) { b.outerHTML = wardrobeCard(card(), G()); dressCard(); } } catch (err) { toast(err.message, 'err'); } }

// ---------- شلّة لولو ----------
// ---------- دوري لولو: مكانه، وشگد باقي، وخطوة وحدة ----------
export function leagueCard(c, g) {
  const l = c.league; if (!l?.enabled) return ''; const url = `/league.html?t=${encodeURIComponent(ctx.token)}`;
  const pic = (p) => `<i class="${p.me ? 'me' : ''}"><img src="${esc(p.char ? charImg(p.char, p.stage || 0) : 'img/live/luna-0.webp')}" alt=""><small class="tnum">${p.pos}</small></i>`;
  const box = (cls, img, small, title, text, btn, side = '') => `<section class="lgc ${cls}" aria-labelledby="lgT"><a href="${esc(url)}"><img class="bd" src="${img}" alt="" width="259" height="280"><span class="tx"><small>${small}</small><b id="lgT">${title}</b><span>${text}</span></span>${side}<em>${btn}</em></a></section>`;
  if (l.result) return box('won', 'img/league/trophy.webp', 'دوري لولو', 'نتيجة الأسبوع طلعت!', g('شوف مركزك والمنصة', 'شوفي مركزچ والمنصة'), g('شوف النتيجة', 'شوفي النتيجة'));
  if (l.soon) return box('', l.level.img, 'جديد', 'دوري لولو', `يبدي ${esc(l.fromLabel)}. كل كوب وكل جولة نجوم، والفايزين يربحون كل سبت.`, 'شنو هذا؟');
  if (!l.in) return box('', l.level.img, `الدوري ${l.level.name}`, g('ادخل سباق الأسبوع', 'ادخلي سباق الأسبوع'), `أول كوب أو جولة بالمطبخ ${g('تدخلك', 'تدخلچ')}. الجائزة ${g('تنتظرك', 'تنتظرچ')} السبت.`, g('شوف الدوري', 'شوفي الدوري'));
  const n = l.next; return box('in', l.level.img, `الدوري ${l.level.name}`, l.me.pos === 1 ? `${g('إنت', 'إنتِ')} ${posName(1, c.gender)} 👑` : `المركز ${posName(l.me.pos)}`, n ? `باقي ${starsN(n.need)} ${g('وتعبر', 'وتعبرين')} ${esc(n.name)}. ${esc(n.step)}.` : l.n < 2 ? 'الباقين ينضمون ويا أول كوب أو جولة إلهم.' : `${g('خليك', 'خليچ')} فوق لحد الجمعة بالليل.`, g('شوف المنصة', 'شوفي المنصة'), `<span class="tp" aria-hidden="true">${l.top.map(pic).join('')}</span>`);
}

export function shillaCard(c, g) {
  const s = c.shilla; if (!s?.enabled) return ''; const f = (m) => `<img src="${esc(m.char ? fullCharImg(m.char, m.stage || 0) : 'img/live/luna-0.webp')}" alt="" loading="lazy">`;
  if (!s.joined) return `<section class="shc new" aria-labelledby="shT"><a href="${esc(shillaUrl())}"><span class="crew" aria-hidden="true"><img src="img/stickers/leo-top.webp" alt=""><img src="img/stickers/lulu-cheer.webp" alt=""><img src="img/stickers/bunduq-toast.webp" alt=""></span>
    <span class="tx"><small>جديد</small><b id="shT">شلّة لولو</b><span>${g('كروب إلك ولأصدقائك: سولفوا، تحدوا بعض، واربحوا سوية.', 'كروب إلچ ولصديقاتچ: سولفوا، تحدوا بعض، واربحوا سوية.')}</span><em>${g('سوّي شلّتك', 'سوّي شلّتچ')}</em></span></a></section>`;
  const t = s.turn; const o = t && (t.my === 'a' ? t.b : t.a); const n = s.members.length;
  return `<section class="shc" aria-labelledby="shT"><a href="${esc(shillaUrl())}"><span class="crew n${Math.min(n, 4)}" aria-hidden="true">${s.members.slice(0, 4).map(f).join('')}</span>
    <span class="tx"><b id="shT">${esc(s.name)}</b><span>${n < 2 ? `${g('دز الرابط لأصدقائك', 'دزي الرابط لصديقاتچ')} حتى تبدي السوالف` : s.last ? `<q><strong>${esc(s.last.name)}:</strong> ${esc(s.last.text)}</q>` : s.full ? 'امتلى كوب الشلّة هالأسبوع! 🎉' : `باقي ${dropsN(s.left)} ويمتلي كوب الشلّة`}</span><i style="--v:${s.pct}%"></i><em>${s.unread ? `${s.unread > 1 ? `${s.unread > 9 ? '+9' : s.unread} سوالف جديدة` : 'سالفة جديدة'}` : n < 2 ? g('ادعُ أصدقاءك', 'ادعي صديقاتچ') : g('افتح السوالف', 'افتحي السوالف')}</em></span></a>
    ${t ? `<a class="ch" href="${esc(kitchenUrl())}&duel=${t.id}"><img src="${cupPic(t.drink)}" alt="" width="34" height="47"><span><b>${esc(o.name)} ${o.gender === 'f' ? 'تتحداك' : 'يتحداك'}</b><small>${o.score != null ? `${o.gender === 'f' ? 'جابت' : 'جاب'} ${o.score} بـ` : ''}${esc(t.drinkName)}</small></span><em>${g('العب', 'العبي')}</em></a>`.replace(/تحداك</, g('تحداك<', 'تحداچ<')) : ''}</section>`;
}

// ---------- بطاقة الخزانة بالرئيسية: هسة، واليوم، وباچر ----------
export function wardrobeCard(c, g) {
  const w = c.kitchen?.wardrobe; if (!w?.today) return ''; const t = w.today; const have = w.looks.filter((x) => x.kept).length; const still = `<img class="st" src="${esc(fullCharImg(c.character.key, c.character.stage))}" alt="" loading="lazy">`;
  const side = (cls, box, label) => `<figure class="${cls}"><span class="nb">${box}</span><figcaption>${label}</figcaption></figure>`;
  return `<section class="bq${t.worn ? ' worn' : ''}" aria-labelledby="bqT">
    <div class="bq-h"><div><small>${t.worn ? g('لابسه اليوم', 'لابسته اليوم') : 'كل يوم ستايل جديد'}</small><h2 id="bqT">خزانة ${esc(c.character.name)}</h2></div><span class="bq-n"><b class="tnum">${have}</b> من ${w.looks.length}</span></div>
    <div class="bq-s" aria-hidden="true">
      ${t.worn ? side('mine', `<span class="p" data-look="base">${still}</span>`, 'زيّ الرتبة') : side('mine', `<span class="p" data-look="now">${still}</span>`, 'هسة')}
      ${side('day', `<span class="p" data-look="${t.key}">${garment(t, c.gender)}</span><i class="pod"></i>`, esc(t.name))}
      ${side('next', `<span class="p">${still}<em>؟</em></span>`, 'باچر')}
    </div>
    <div class="bq-d" role="img" aria-label="${have} من ${w.looks.length} ستايل بالخزانة">${w.looks.map((_, i) => `<i${i < have ? ' class="on"' : ''}${i === 6 ? ' data-g' : ''}></i>`).join('')}</div>
    <p>${have < 7 ? `باقي ${7 - have} ${g('وينفتحلك', 'وينفتحلچ')} التطريز الذهبي` : have < w.looks.length ? `باقي ${w.looks.length - have} وتكمل الخزانة` : 'الخزانة كاملة 👑'}</p>
    <div class="bq-b"><button type="button" class="main" data-x="${t.worn ? 'lookshot' : 'looktoday'}">${t.worn ? g('صوّر لوكك', 'صوّري لوكچ') : `${g('البس', 'البسي')} «${esc(t.name)}»`}</button><button type="button" data-x="wardrobe">${g('اختار على ذوقك', 'اختاري على ذوقچ')}</button></div></section>`;
}
// صور الشخصية الحقيقية داخل البطاقة: تنرسم أول ما توصل البطاقة للشاشة
let bqSee = null;
export function dressCard() {
  const box = $('.bq'); bqSee?.disconnect(); if (!box) return;
  const go = () => { const c = card(); const w = c.kitchen?.wardrobe; if (!w || !box.isConnected) return; const l = c.look || {}; const pick = { now: { color: l.color, pat: l.pat, prop: l.prop }, base: { color: 'base', pat: 'plain', prop: 'none' }, [w.today.key]: { color: w.today.color, pat: w.today.pat, prop: w.today.prop } };
    import('./look-pic.js').then((m) => m.lookPics(c, [...box.querySelectorAll('[data-look]')].map((b) => ({ box: b, look: pick[b.dataset.look] })))).catch(() => {}); };
  bqSee = new IntersectionObserver((e) => { if (e.at(-1).isIntersecting) { bqSee.disconnect(); setTimeout(go, 250); } }, { rootMargin: '120px' }); bqSee.observe(box);
}

// ---------- مطبخ لولو ----------
export function kitchenCard(c, g) {
  const k = c.kitchen; if (!k?.enabled) return ''; const d = drinkById(k.daily); const left = k.tries.left; const m = k.mission; const p = k.pending;
  const pct = (a, b) => Math.round(Math.min(1, a / b) * 100);
  return `<section class="kc" aria-labelledby="kcT">
    <a class="kc-main" href="${esc(kitchenUrl())}"><img src="${cupPic(d.id)}" alt="" width="300" height="420">
      <span class="kc-tx"><small>صنف اليوم</small><b id="kcT">${esc(d.name)}</b><span>${left ? g('تكدر تسويه بـ 3 نجوم؟', 'تكدرين تسوينه بـ 3 نجوم؟') : g('خلصت محاولاتك اليوم. باچر صنف جديد.', 'خلصت محاولاتچ اليوم. باچر صنف جديد.')}</span>
      <em>${left ? `${g('العب هسه', 'العبي هسه')}<i>${left === 1 ? 'آخر محاولة' : left === 2 ? 'محاولتين' : `${left} محاولات`}</i>` : g('تدرب بدون نقاط', 'تدربي بدون نقاط')}</em></span></a>
    ${p.points ? `<div class="kc-p${p.lastDay ? ' last' : ''}">${ICON.gift}<span><b>${ptsN(p.points)} ${g('تنتظر زيارتك', 'تنتظر زيارتچ')}</b><small>${p.lastDay ? `${ptsN(p.lastDay)} تنتهي اليوم` : `${g('اشترِ أي مشروب', 'اشتري أي مشروب')} لحد ${dayLabel(p.until)} وتنضاف`}</small></span></div>` : ''}
    <div class="kc-t">
      <a href="${esc(kitchenUrl('week'))}">${ICON.cupwin}<b>${k.week?.me ? `المركز ${k.week.me.position}` : 'بطل المطبخ'}</b><small>${k.week?.me ? `من ${k.week.players}` : 'الفوز كوب مجاني'}</small></a>
      <a href="${esc(kitchenUrl('album'))}">${ICON.book}<b>${k.album.have} من ${k.album.total}</b><small>ألبوم المنيو</small><i style="--v:${pct(k.album.have, k.album.total)}%"></i></a>
      ${m ? `<div>${m.done ? ICON.check : ICON.flag}<b>${m.done ? 'كملت المهمة' : `${m.have} من ${m.goal}`}</b><small>${esc(m.text)}</small><i style="--v:${pct(m.have, m.goal)}%"></i></div>` : ''}
    </div>
    ${k.champion ? `<p class="kc-c"><img src="${esc(charImg('omar', 0))}" alt="" width="40" height="40" loading="lazy"><span>${k.champion.me ? g('إنت بطل الأسبوع الماضي!', 'إنتِ بطلة الأسبوع الماضي!') : `${k.champion.gender === 'f' ? 'بطلة' : 'بطل'} الأسبوع الماضي: <b>${esc(k.champion.name)}</b>`} <small>مبروك من عمر وكل العائلة</small></span></p>` : ''}
  </section>`;
}
