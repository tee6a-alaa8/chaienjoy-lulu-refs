// شلّة لولو: الكوب الكبير، الأصدقاء، السوالف بجمل وملصقات جاهزة، التحدي، ونتلاقى بالمحل
import { $, $$, api, esc, gx, toast, confirmDialog, confetti, charImg, fullCharImg } from './common.js';
import { drawCup, loadCup, art, partLayers } from './cup.js';
import { unlock, blip, play } from './sound.js';
import { drinkById } from '/shared/kitchen.js';
import { EMBLEMS, emblemOf, NAME_IDEAS, SAY, SAY_GROUPS, sayText, quickReplies, shortText, STICKERS, stickerByKey, stickerImg, MEET_TIMES, REPORT_REASONS, DROPS, dropsN, cleanInvite } from '/shared/shilla.js';

const params = new URLSearchParams(location.search); const token = params.get('t') || localStorage.getItem('lulu_card') || '';
const root = $('#s'); const live = $('#live');
const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const I = {
  back: svg('<path d="M9 5l7 7-7 7"/>'), more: svg('<circle cx="5" cy="12" r="1.600"/><circle cx="12" cy="12" r="1.600"/><circle cx="19" cy="12" r="1.600"/>'), plus: svg('<path d="M12 5v14M5 12h14"/>'), drop: svg('<path d="M12 3.500S5.500 10.700 5.500 14.700a6.500 6.500 0 0 0 13 0C18.500 10.700 12 3.500 12 3.500z"/>'),
  pin: svg('<path d="M12 21s7-6.300 7-11.500a7 7 0 0 0-14 0C5 14.700 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>'), target: svg('<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="4.500"/><circle cx="12" cy="12" r=".800"/>'), chat: svg('<path d="M4 5h16v11H11l-4.500 4v-4H4zM8 9h8M8 12h5"/>'), smile: svg('<circle cx="12" cy="12" r="8.500"/><path d="M8.500 14c.8 1.400 2 2 3.500 2s2.700-.6 3.500-2M9 9.500v.500M15 9.500v.500"/>'),
  add: svg('<circle cx="10" cy="8" r="3.600"/><path d="M3.500 20c.4-4 3-6 6.500-6s6.100 2 6.500 6M19 7v6M16 10h6"/>'), down: svg('<path d="M12 5v13M6.500 12.500 12 18l5.500-5.500"/>'),
  copy: svg('<path d="M9 9h10v11H9zM15 9V4H5v11h4"/>'), share: svg('<path d="M12 15V4M8 7.500 12 3.500l4 4M6 11H5v9h14v-9h-1"/>'), wa: svg('<path d="M4 20l1.300-4A8 8 0 1 1 8.300 19zM9 8.500c0 3.500 3 6.500 6.500 6.500l1-2-2.200-1.200-1 1c-1.200-.5-2-1.300-2.500-2.500l1-1L10.600 7z"/>'), crown: svg('<path d="M4 18h16M4.500 15 3.500 7l5 3.500L12 5l3.500 5.500 5-3.500-1 8z"/>'), heart: svg('<path d="M12 20S4 15 4 9.300A4.300 4.300 0 0 1 12 7a4.300 4.300 0 0 1 8 2.300C20 15 12 20 12 20z"/>'), check: svg('<path d="M5 12.500l4.500 4.500L19 7.500"/>'), edit: svg('<path d="M4 20h4L19 9l-4-4L4 16z"/>'), bell: svg('<path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15zM10 20.500h4"/>'), flag: svg('<path d="M6 21V4M6 5h11l-2.500 3.500L17 12H6"/>'), out: svg('<path d="M14 4H5v16h9M10 12h10M17 8.500l3.500 3.500-3.500 3.500"/>'), play: svg('<path d="M8 5.500v13l11-6.500z"/>'),
};
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let V = null, C = null, g = gx('m'), tab = params.get('tab') === 'cup' ? 'cup' : 'chat', tray = 'say', to = '', joinUrl = '', last = '', busy = false, dlg = null, timer = 0, cupNow = 0, raf = 0;
const cardUrl = () => `/card.html?t=${encodeURIComponent(token)}`; const playUrl = (d) => `/kitchen.html?t=${encodeURIComponent(token)}${d ? `&duel=${d.id}` : ''}`; // d: التحدي نفسه، حتى ينفتح هو بالضبط
// تحدي مفتوح ويا هذا الصديق (دوري أو دوره)
const duelWith = (id) => V.duels.find((d) => d.my && (d.my === 'a' ? d.b : d.a).id === id);
const face = (p, cls = '') => `<span class="fc ${cls}">${p?.char ? `<img src="${esc(charImg(p.char, p.stage || 0))}" alt="">` : `<b>${esc([...(p?.name || '؟')][0])}</b>`}</span>`;
const emb = (k, cls = '') => `<span class="em ${k === 'luna' || k === 'bunduq' ? 'pet' : ''} ${cls}"><img src="${emblemOf(k).img}" alt=""></span>`;
const time = (iso) => { const d = new Date(iso); const day = (x) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Baghdad' }).format(x); const t = new Intl.DateTimeFormat('ar-IQ-u-nu-latn', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Baghdad' }).format(d); return day(d) === day(new Date()) ? t : `${new Intl.DateTimeFormat('ar-IQ-u-nu-latn', { weekday: 'long', timeZone: 'Asia/Baghdad' }).format(d)} ${t}`; };
const inviteUrl = () => { const u = new URL(joinUrl || '/', location.href); u.search = ''; u.searchParams.set('shilla', V.code); if (C?.code) u.searchParams.set('ref', C.code); return u.href; };
const inviteText = () => `${g('تعال', 'تعالي')} لشلّتنا «${V.name}» بـ CHA i ENJOY 🧋\nنسولف سوية، نتحدى بعض بمطبخ لولو، ونربح نقاط لمشروب مجاني.\n${g('اضغط الرابط وادخل', 'اضغطي الرابط وادخلي')}:\n${inviteUrl()}\nرمز الدعوة: ${V.code}`;

async function act(name, body = {}) { const r = await api(`/card/${encodeURIComponent(token)}/shilla/${name}`, { method: 'POST', body }); if ('enabled' in r) V = r; return r; }
async function run(fn, btn) { if (busy) return null; busy = true; if (btn) btn.disabled = true; try { return await fn(); } catch (e) { toast(e.message, 'err'); return null; } finally { busy = false; if (btn?.isConnected) btn.disabled = false; } }

// ---------- الكوب الكبير: يتعبى بحركة ويا كل قطرة ----------
const WEEK_DRINKS = [16, 14, 19, 10, 15, 21];
function paintCup(cv) {
  const d = drinkById(WEEK_DRINKS[(V.cup.drink - 1) % 6]); const goal = V.cup.pct / 100; const ctx = cv.getContext('2d'); cancelAnimationFrame(raf);
  loadCup(d).then(() => art('heart-red')).then(() => {
    let from = calm() ? goal : cupNow, t0 = performance.now();
    const step = (t) => {
      if (!cv.isConnected) return; const k = calm() ? 1 : Math.min(1, (t - t0) / 1400); const e = 1 - (1 - k) ** 3; cupNow = from + (goal - from) * e; const wob = calm() ? 0 : Math.sin(t / 620) * .004 * (cupNow > .02 ? 1 : 0);
      ctx.clearRect(0, 0, cv.width, cv.height); const shut = V.cup.full && k === 1;
      drawCup(ctx, { drink: d, layers: partLayers(d, Math.max(0, cupNow + wob)), full: V.cup.full ? e : 0, closed: shut ? 1 : 0, lid: shut ? 1 : 0, heart: shut ? 'red' : null }, 0, 40, 1);
      raf = !calm() || k < 1 ? requestAnimationFrame(step) : 0;
    }; raf = requestAnimationFrame(step);
  }).catch(() => {});
}
// الأصدقاء يوگفون حول الكوب بشخصياتهم وملابسهم. الأماكن الفارغة دعوة لصديق
const SPOTS = ['r1', 'l1', 'r2', 'l2', 'r3', 'l3'];
const crew = () => { const m = V.members; const out = m.map((p, i) => `<button type="button" class="cw ${SPOTS[i]}${p.me ? ' me' : ''}" data-m="${esc(p.id)}" aria-label="${esc(p.name)}، ${esc(dropsN(p.drops))}"><img src="${esc(p.char ? fullCharImg(p.char, p.stage || 0) : 'img/live/luna-0.webp')}" alt="">${p.here ? '<i class="hr">بالمحل</i>' : ''}</button>`);
  if (m.length < 3) for (let i = m.length; i < 3; i++) out.push(`<button type="button" class="cw add ${SPOTS[i]}" data-a="invite" aria-label="${g('ادعُ', 'ادعي')} صديق"><span>${I.plus}</span></button>`); return out.join(''); };

// ---------- الشاشات ----------
const head = (title, { sub = '', more = false, em = '', who = false } = {}) => `<header class="sh"><a class="sic" href="${esc(cardUrl())}" aria-label="رجوع للكارت">${I.back}</a>${who ? `<button type="button" class="shw" data-a="people" aria-label="أصدقاء الشلّة">` : ''}${em}<div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${who ? '</button>' : ''}${who && V.members.length < V.max ? `<button type="button" class="sic" data-a="invite" aria-label="${g('ادعُ', 'ادعي')} صديق">${I.add}</button>` : ''}${more ? `<button type="button" class="sic" data-a="more" aria-label="خيارات الشلّة">${I.more}</button>` : ''}</header>`;
function draw() {
  root.dataset.view = V.joined && V.members.length > 1 && tab === 'chat' ? root.dataset.view || '' : ''; document.body.classList.toggle('chat', Boolean(V.joined && V.members.length > 1 && tab === 'chat'));
  if (!V.enabled) { root.innerHTML = `${head('شلّة لولو')}<div class="empty"><img src="img/stickers/luna-sleepy.webp" alt="" width="180" height="180"><h2>الشلّة ترتاح هسه</h2><p>${g('ارجع', 'ارجعي')} بعدين، نرتبها ${g('إلك', 'إلچ')}.</p><a class="sb" href="${esc(cardUrl())}">ارجع للكارت</a></div>`; return; }
  if (!V.joined) return start(); if (V.members.length < 2) return solo(); if (tab === 'chat') return chat(); cup();
}
// معاينة متحركة: بأربع لقطات يفهم الزبون شلون الشلّة تحچي
function peekChat() {
  const f = C.gender === 'f'; const A1 = f ? ['زينب', 'f', 'noor'] : ['أحمد', 'm', 'leo'], B1 = ['سارة', 'f', 'lulu']; const F = ([n, , ch]) => `<span class="fc"><img src="${esc(charImg(ch, 0))}" alt=""></span>`;
  return `<div class="pv" role="img" aria-label="مثال من سوالف الشلّة: جملة جاهزة، ملصق، موعد بالمحل، ورد"><div class="pvb"></div><ul aria-hidden="true">
    <li class="ms">${F(A1)}<div><b class="nm">${A1[0]}</b><p class="bu">${esc(sayText('crave', { from: A1[1] }))}</p></div></li>
    <li class="ms mine"><div><p class="bu">نتلاقى بالمحل اليوم الساعة 8؟</p></div></li>
    <li class="ms">${F(B1)}<div><b class="nm">${B1[0]}</b><p class="bu">جاية! ${esc(sayText('paid'))}</p></div></li>
    <li class="ms st"><img src="${stickerImg('bunduq-run')}" alt=""></li></ul></div>`;
}
function start() {
  const st = (n, i, t) => `<li><span>${i}<i>${n}</i></span><b>${t}</b></li>`; const s = (img, t, p) => `<li><img src="${img}" alt="" width="76" height="76" loading="lazy"><div><b>${t}</b><span>${p}</span></div></li>`;
  root.innerHTML = `${head('شلّة لولو')}<main class="st0">${peekChat()}
    <h2>${g('كروبك ويا أصدقائك', 'كروبچ ويا صديقاتچ')}</h2><p class="lead">تسولفون، تتحدون بعض، وتربحون نقاط سوية.</p>
    <ol class="s3">${st(1, I.edit, `سمّي الشلّة`)}${st(2, I.wa, `${g('دز', 'دزي')} الرابط بالواتساب`)}${st(3, I.chat, 'يدخلون وتسولفون')}</ol>
    <button type="button" class="sb" data-a="new">${g('سوّي شلّتك', 'سوّي شلّتچ')}</button><button type="button" class="sb line" data-a="code">وصلتني دعوة، عندي رمز</button>
    <h3 class="hh">شلون نحچي ويا بعض؟</h3>
    <ul class="how">${s('img/stickers/lulu-love.webp', 'جمل جاهزة', `ضغطة وحدة وتوصل، مثل «${esc(sayText('way'))}».`)}${s('img/stickers/luna-laugh.webp', 'ملصقات العائلة', `${STICKERS.length} ملصق: لونا وبندق ولولو وليو وعمر وتيتا.`)}${s('img/stickers/omar-welcome.webp', 'موعد بالمحل', `${g('اختار', 'اختاري')} الوقت، وكل واحد يرد: جاي لو ما أگدر.`)}${s('img/stickers/lulu-dare.webp', 'تحدي', 'نفس المشروب بمطبخ لولو، والنتيجة الأعلى تفوز.')}</ul>
    <h3 class="hh">وشنو نربح؟</h3>
    <ul class="how">${s('img/kitchen/d-16.webp', `كوب الشلّة: ${V.settings.cupPoints} نقاط`, 'اللعب والزيارات تعبّيه. إذا امتلى بالأسبوع، كل واحد شارك ياخذ النقاط.')}${s('img/stickers/bunduq-run.webp', `لمّة بالمحل: ${V.settings.meetPoints} نقاط`, `إذا ${V.settings.meetNeed} منكم اشتروا بنفس اليوم، كل واحد ياخذ النقاط مباشرة.`)}</ul>
    <p class="priv">من 2 لـ ${V.max} أشخاص، وبدعوة بس. ${g('أصدقاؤك يشوفون اسمك الأول وشخصيتك ونتيجتك بس. رقمك', 'صديقاتچ يشوفون اسمچ الأول وشخصيتچ ونتيجتچ بس. رقمچ')} ما يبين لأحد.</p></main>`;
}
// الشلّة انعملت وبعد ما بيها أحد: شاشة وحدة ومهمة وحدة، دز الدعوة
const inviteButtons = () => `<a class="sb wa" href="https://wa.me/?text=${encodeURIComponent(inviteText())}" target="_blank" rel="noopener" data-wa>${I.wa}${g('دزها', 'دزيها')} بالواتساب</a><div class="two"><button type="button" class="sb line" data-a="sharelink">${I.share}${g('شارك', 'شاركي')}</button><button type="button" class="sb line" data-a="copylink">${I.copy}${g('انسخ', 'انسخي')} الرابط</button></div>`;
const codeLine = () => `<div class="cdx"><span>أو يكتب هذا الرمز</span><b dir="ltr">${esc(V.code)}</b></div>`;
function solo() {
  const me = V.members[0];
  root.innerHTML = `${title()}<main class="so"><div class="soh">${me?.char ? `<img src="${esc(fullCharImg(me.char, me.stage || 0))}" alt="">` : ''}<span class="gh"></span><span class="gh"></span><p>${emb(V.emblem)}<b>«${esc(V.name)}» جاهزة</b></p></div>
    <ol class="ck"><li class="ok"><i>${I.check}</i><b>${g('سمّيت الشلّة', 'سمّيتي الشلّة')}</b></li><li class="now"><i>2</i><div><b>${g('ادعُ أصدقاءك', 'ادعي صديقاتچ')}</b><span>${g('دز', 'دزي')} الرابط، ويدخلون بضغطة. اللي ما عنده كارت يسجل أول.</span></div></li><li><i>3</i><b>أول واحد يدخل، تبدي السوالف</b></li></ol>
    ${inviteButtons()}${codeLine()}
    <p class="wtg" role="status"><i></i><i></i><i></i>ننتظر أول صديق، وراح تنفتح السوالف وحدها</p></main>`;
}
const tabs = () => `<div class="tabs" role="tablist"><button type="button" role="tab" aria-selected="${tab === 'chat'}" data-tab="chat">${I.chat}السوالف${V.unread && tab !== 'chat' ? `<i>${V.unread > 9 ? '9+' : V.unread}</i>` : ''}</button><button type="button" role="tab" aria-selected="${tab === 'cup'}" data-tab="cup">${I.drop}كوبنا <small dir="ltr">${V.cup.pct}%</small></button></div>`;
const hoursN = (n) => (n === 1 ? 'ساعة' : n === 2 ? 'ساعتين' : n <= 10 ? `${n} ساعات` : `${n} ساعة`);
const names = () => [...V.members].sort((a, b) => a.me - b.me).map((m) => (m.me ? g('إنت', 'إنتِ') : esc(m.name))).join('، ');
const title = () => head(esc(V.name), { sub: V.members.length === 1 ? 'باقي خطوة وحدة' : names(), more: true, who: V.members.length > 1, em: emb(V.emblem) });

function cup() {
  const c = V.cup; const turn = V.duels.filter((d) => d.turn); const wait = V.duels.filter((d) => d.my && !d.turn); const lastMsg = V.msgs.filter((x) => x.kind !== 'sys' && !x.mine).at(-1); const max = Math.max(1, ...V.members.map((m) => m.drops));
  root.innerHTML = `${title()}${tabs()}<main class="cu">
    <section class="big"><div class="bg" aria-hidden="true"></div>${V.week.crown ? '<p class="crown">👑 شلّة الأسبوع الماضي</p>' : ''}<canvas id="cup" width="560" height="860" role="img" aria-label="كوب الشلّة ممتلي ${c.pct}%"></canvas>${crew()}
      <div class="lv"><div class="lvb" aria-hidden="true"><i style="--w:${c.pct}%"></i></div><p>${c.full ? `<b>امتلى الكوب! 🎉</b> ${c.mine ? `${g('إلك', 'إلچ')} ${c.points} نقاط، تنضاف بأول شراء` : `${g('شارك', 'شاركي')} الأسبوع الجاي حتى ${g('تاخذ', 'تاخذين')} النقاط هم`}` : `<b>باقي ${dropsN(c.left)}</b> ويمتلي، وكل واحد شارك ياخذ ${c.points} نقاط`}</p></div></section>
    ${turn.map((d) => duelTurn(d)).join('')}
    <div class="acts"><button type="button" data-a="duel">${I.target}<b>${g('تحدى', 'تحدي')} صديق</b></button><button type="button" data-a="meet">${I.pin}<b>نتلاقى بالمحل</b></button><button type="button" data-a="invite">${I.plus}<b>${g('ادعُ', 'ادعي')} صديق</b></button></div>
    ${lastMsg ? `<button type="button" class="lm" data-tab="chat">${face(lastMsg.from)}<span><b>${esc(lastMsg.from?.name || '')}</b><span>${esc(shortText(lastMsg))}</span></span>${lastMsg.kind === 'sticker' ? `<img src="${stickerImg(lastMsg.key)}" alt="" width="52" height="52">` : ''}<em>${g('رد', 'ردي')}</em></button>` : ''}
    <section class="bx"><h2>منو عبّى الكوب؟</h2><ul class="mem">${V.members.map((m) => `<li><button type="button" data-m="${esc(m.id)}">${face(m)}<span class="mn"><b>${esc(m.name)}${m.me ? ` (${g('إنت', 'إنتِ')})` : ''}${m.owner ? `<i class="own">${m.gender === 'f' ? 'مسؤولة' : 'مسؤول'} الشلّة</i>` : ''}</b><small>${m.today == null ? `بعد ما ${m.gender === 'f' ? 'لعبت' : 'لعب'} اليوم` : `${m.gender === 'f' ? 'جابت' : 'جاب'} ${m.today} باللعبة اليوم`}</small><span class="mb"><i style="width:${Math.round((m.drops / max) * 100)}%"></i></span></span><span class="md">${I.drop}<b>${m.drops}</b></span></button></li>`).join('')}</ul>
      <h3 class="eh">شلون نعبّيه؟</h3><ul class="earn"><li><b>+1</b>كل نجمة باللعبة</li><li><b>+${DROPS.visit}</b>كل زيارة للمحل</li><li><b>+${DROPS.duelWin}</b>الفوز بتحدي</li></ul><a class="sb line" href="${esc(playUrl())}">${I.play}${g('العب', 'العبي')} وعبّي قطرات</a></section>
    <section class="bx meet"><img src="img/stickers/bunduq-run.webp" alt="" width="92" height="92"><div><h2>${V.meet.here ? `${V.meet.here} من ${V.meet.need} بالمحل اليوم` : 'نتلاقى بالمحل'}</h2><p>إذا ${V.meet.need} منكم اشتروا بنفس اليوم، كل واحد ياخذ <b>${V.meet.points} نقاط</b> مباشرة.</p></div></section>
    ${wait.length ? `<section class="bx"><h2>تحديات تنتظر</h2>${wait.map((d) => `<p class="wt">${face(d.my === 'a' ? d.b : d.a, 'sm')}<span>${g('جبت', 'جبتي')} <b>${d.my === 'a' ? d.a.score : d.b.score}</b> بـ${esc(d.drinkName)}، وننتظر <b>${esc((d.my === 'a' ? d.b : d.a).name)}</b>. باقي ${hoursN(d.hours)}.</span></p>`).join('')}</section>` : ''}
    ${V.week.top.length ? `<section class="bx"><h2>شلّة الأسبوع</h2><ol class="top">${V.week.top.map((x) => `<li${x.me ? ' class="me"' : ''}><i>${x.position}</i>${emb(x.emblem)}<b>${esc(x.name)}</b><small>${x.avg} لكل شخص</small></li>`).join('')}</ol>${V.week.position > 3 ? `<p class="mu">شلّتكم بالمركز ${V.week.position} من ${V.week.of}.</p>` : ''}</section>` : ''}
  </main>`; paintCup($('#cup'));
}
const duelTurn = (d) => { const o = d.my === 'a' ? d.b : d.a; return `<a class="du" href="${esc(playUrl(d))}"><img class="dr" src="img/kitchen/d-${d.drink}.webp" alt="" width="66" height="92">${face(o)}<span><b>${o.score == null ? `تحدي ويا ${esc(o.name)}` : `${esc(o.name)} ${o.gender === 'f' ? 'جابت' : 'جاب'} ${o.score}، ${g('تكسرها؟', 'تكسريها؟')}`}</b><small>${esc(d.drinkName)} · باقي ${hoursN(d.hours)}</small></span><em>${g('العب', 'العبي')}</em></a>`; };

// ---------- السوالف ----------
function bubble(x, prev) {
  const gap = !prev || Date.parse(x.at) - Date.parse(prev.at) > 3600000 * 3 ? `<li class="tm">${esc(time(x.at))}</li>` : '';
  if (x.kind === 'sys') { const n = esc(x.name || ''); const f = x.from?.gender === 'f'; const T = { made: `${n} ${f ? 'سوّت' : 'سوّى'} الشلّة`, joined: `👋 ${n} ${f ? 'دخلت' : 'دخل'} الشلّة`, left: `${n} طلع من الشلّة`, removed: `${n} ما عاد بالشلّة`, renamed: `اسم الشلّة صار «${n}»`, cupfull: `🧋 امتلى كوب الشلّة! كل واحد شارك ياخذ ${x.points} نقاط`, met: `📍 ${(x.names || []).map(esc).join(' و')} بالمحل اليوم، +${x.points} نقاط لكل واحد` }; return `${gap}<li class="sy${x.key === 'cupfull' || x.key === 'met' ? ' gold' : ''}">${T[x.key] || ''}</li>`; }
  if (x.kind === 'duelend') { const d = x.duel; if (!d) return ''; const w = d.a.win ? d.a : d.b.win ? d.b : null; return `${gap}<li class="vs end"><p>${w ? `👑 ${esc(w.name)} ${w.gender === 'f' ? 'فازت' : 'فاز'} بالتحدي` : '🤝 تعادل'}</p>${vs(d)}</li>`; }
  const sent = x.mine && x.id === V.msgs.at(-1)?.id ? '<small class="sn">وصلت للشلّة ✓</small>' : '';
  const same = prev && prev.from?.id === x.from?.id && prev.kind !== 'sys' && prev.kind !== 'duelend' && !gap && !x.mine;
  const love = `<button type="button" class="lk${x.loved ? ' on' : ''}" data-heart="${x.id}" aria-pressed="${x.loved}" aria-label="قلب${x.hearts ? `، ${x.hearts}` : ''}">${I.heart}${x.hearts ? `<b>${x.hearts}</b>` : ''}</button>`;
  let body = '';
  if (x.kind === 'say') body = `<p class="bu${x.toMe ? ' tome' : ''}">${esc(x.text)}</p>`;
  if (x.kind === 'sticker') body = `<figure class="sk"><img src="${stickerImg(x.key)}" alt="" width="140" height="140"><figcaption>${esc(stickerByKey(x.key)?.t || '')}</figcaption></figure>`;
  if (x.kind === 'meet') { const m = x.meet; body = `<div class="mt"><p>${I.pin}<b>نتلاقى بـ CHA i ENJOY</b></p><strong>${esc(m.when)}</strong>${m.yes.length ? `<small>${m.yes.map(esc).join(' و')} ${m.yes.length > 1 ? 'جايين' : 'بالموعد'}</small>` : ''}${m.no.length ? `<small class="no">ما يگدر: ${m.no.map(esc).join(' و')}</small>` : ''}<div><button type="button" data-yes="${x.id}" aria-pressed="${m.my === 'yes'}">${g('جاي', 'جاية')}</button><button type="button" data-no="${x.id}" aria-pressed="${m.my === 'no'}">ما أگدر</button></div></div>`; }
  if (x.kind === 'duel') body = x.duel ? `<div class="vs"><p>${esc(x.duel.a.name)} ${x.duel.a.gender === 'f' ? 'تتحدى' : 'يتحدى'} ${esc(x.duel.b.name)}</p>${vs(x.duel)}${x.duel.turn ? `<a class="sb" href="${esc(playUrl(x.duel))}">${g('دورك، العب', 'دورچ، العبي')}</a>` : x.duel.done ? '' : x.duel.late ? '<small>انتهى وقت التحدي</small>' : `<small>باقي ${hoursN(x.duel.hours)}</small>`}</div>` : '';
  return `${gap}<li class="ms${x.mine ? ' mine' : ''}${same ? ' same' : ''}${x.id > drawn ? ' in' : ''}" data-id="${x.id}">${x.mine ? '' : same ? '<span class="fc ph"></span>' : face(x.from)}<div>${x.mine || same ? '' : `<b class="nm">${esc(x.from?.name || '')}</b>`}${body}${sent}</div>${love}</li>`;
}
const vs = (d) => { const s = (p) => `<span class="${p.win ? 'win' : ''}">${face(p)}<b>${esc(p.name)}</b><i>${p.score ?? '؟'}</i></span>`; return `<div class="vsr">${s(d.a)}<img src="img/kitchen/d-${d.drink}.webp" alt="${esc(d.drinkName)}" width="52" height="73">${s(d.b)}</div>`; };
const who = () => V.members.find((m) => m.id === to) || null;
function trayHtml() {
  const t = who(); const others = V.members.filter((m) => !m.me); const T = [['say', I.chat, 'جمل'], ['sticker', I.smile, 'ملصقات'], ['meet', I.pin, 'موعد'], ['duel', I.target, 'تحدي']];
  let body = '';
  if (tray === 'say') body = `${others.length ? `<div class="to" role="group" aria-label="لمنو؟"><span>${g('دز', 'دزي')} إلى</span><button type="button" data-to="" aria-pressed="${!to}">الكل</button>${others.map((m) => `<button type="button" data-to="${esc(m.id)}" aria-pressed="${to === m.id}">${face(m, 'xs')}${esc(m.name)}</button>`).join('')}</div>` : ''}<div class="says">${SAY_GROUPS.map(([k, n]) => { const l = SAY.filter((x) => x.g === k && (!t || x.one)); return l.length ? `<h3>${n}</h3>${l.map((x) => `<button type="button" data-say="${x.k}">${esc(sayText(x.k, { from: C?.gender, to: t }))}</button>`).join('')}` : ''; }).join('')}</div>`;
  if (tray === 'sticker') body = `<div class="stk">${STICKERS.map((x) => `<button type="button" data-sticker="${x.k}" aria-label="${esc(x.t)}"><img src="${stickerImg(x.k)}" alt="" width="78" height="78" loading="lazy"></button>`).join('')}</div>`;
  if (tray === 'meet') body = `<p class="tl">نتلاقى بـ CHA i ENJOY شوكت؟</p><div class="says">${MEET_TIMES.map((x) => `<button type="button" data-meet="${x.k}">${esc(x.t)}</button>`).join('')}</div>`;
  if (tray === 'duel') body = others.length ? `<p class="tl">${g('تتحدى', 'تتحدين')} منو؟</p><div class="pp">${others.map((m) => { const d = duelWith(m.id); return d?.turn ? `<a class="on" href="${esc(playUrl(d))}">${face(m)}<b>${esc(m.name)}</b><i>${g('دورك، العب', 'دورچ، العبي')}</i></a>` : `<button type="button" data-duel="${esc(m.id)}">${face(m)}<b>${esc(m.name)}</b>${d ? `<i class="w">${m.gender === 'f' ? 'ننتظر دورها' : 'ننتظر دوره'}</i>` : ''}</button>`; }).join('')}</div>` : `<p class="tl">${g('ادعُ', 'ادعي')} صديق أول، وبعدها ${g('تحداه', 'تحديه')}.</p><button type="button" class="sb" data-a="invite">${g('دز', 'دزي')} دعوة</button>`;
  return `<div class="tt" role="tablist" aria-label="${g('اختار', 'اختاري')} شنو ${g('تدز', 'تدزين')}">${T.map(([k, i, n]) => `<button type="button" role="tab" aria-selected="${tray === k}" data-tray="${k}">${i}${n}</button>`).join('')}</div><div class="tb">${body}</div>`;
}
// أول مرة: وين يضغط وشنو يصير
const hint = () => (V.msgs.some((x) => x.mine && x.kind !== 'sys') ? '' : `<li class="hn"><b>يلا نسولف!</b><span>${g('اضغط', 'اضغطي')} أي جملة أو ملصق من تحت، ويوصلهم إشعار حتى يردون.</span>${I.down}</li>`);
function quickHtml() {
  const l = V.msgs.at(-1); const q = quickReplies(l, { from: C?.gender }); if (!q.length) return ''; const n = l && !l.mine && l.kind !== 'sys' && l.from?.name;
  return `<span>${n ? `${g('رد', 'ردي')} على ${esc(n)}` : 'رد سريع'}</span>${q.map((x) => (x.sticker ? `<button type="button" class="qs1" data-sticker="${x.sticker}" aria-label="ملصق ${esc(x.text)}"><img src="${stickerImg(x.sticker)}" alt="" width="42" height="42"></button>` : `<button type="button" data-say="${x.say}" data-quick="${esc(x.to)}">${esc(x.text)}</button>`)).join('')}`;
}
let headNow = '';
let drawn = 0; // آخر رسالة انرسمت: الجديدة بس تدخل بحركة، والقديمة تبقى ثابتة وما ترمش
const requick = () => { const q = $('.qk'); if (!q) return; const h = quickHtml(); q.hidden = !h; if (q.dataset.h !== h) { q.dataset.h = h; q.innerHTML = h; q.scrollLeft = 0; } };
function chat() {
  const old = $('.th'); const stick = !old || old.scrollHeight - old.scrollTop - old.clientHeight < 90; const top = old?.scrollTop || 0; const list = V.msgs.map((x, i) => bubble(x, V.msgs[i - 1])).join('') + hint();
  if (old && root.dataset.view === 'chat') { old.innerHTML = list; $('.tabs').outerHTML = tabs(); const hd = title(); if (hd !== headNow) { headNow = hd; $('.sh').outerHTML = hd; } requick(); } else root.innerHTML = `${headNow = title()}${tabs()}<ul class="th" aria-label="سوالف الشلّة">${list}</ul><div class="tray"><div class="qk" role="group" aria-label="ردود سريعة" hidden></div><div class="trb">${trayHtml()}</div></div>`;
  requick(); drawn = Math.max(drawn, ...V.msgs.map((x) => x.id));
  root.dataset.view = 'chat'; const th = $('.th'); if (stick) { th.scrollTop = th.scrollHeight; $$('img', th).slice(-4).forEach((i) => i.addEventListener('load', () => { th.scrollTop = th.scrollHeight; }, { once: true })); } else th.scrollTop = top; markSeen();
}
const retray = () => { const t = $('.trb'); if (t) t.innerHTML = trayHtml(); };
let seenAt = 0; function markSeen() { const l = V.msgs.at(-1)?.id || 0; if (l > Math.max(seenAt, V.seen) && !document.hidden) { seenAt = l; V.unread = 0; api(`/card/${encodeURIComponent(token)}/shilla/seen`, { method: 'POST', body: {} }).catch(() => {}); } }

// ---------- النوافذ ----------
function open(html, cls = '') { dlg?.close(); const d = document.createElement('dialog'); d.className = `sd ${cls}`; d.innerHTML = `<button type="button" class="sic x" data-a="close" aria-label="سد">${svg('<path d="M6 6l12 12M18 6L6 18"/>')}</button>${html}`; document.body.append(d); dlg = d; d.addEventListener('close', () => { d.remove(); if (dlg === d) dlg = null; }); d.addEventListener('click', (e) => { if (e.target === d) d.close(); else onClick(e); }); d.showModal(); return d; }
const embPick = (now) => `<div class="ep" role="radiogroup" aria-label="صورة الشلّة">${EMBLEMS.map((x) => `<label><input type="radio" name="em" value="${x.key}"${x.key === now ? ' checked' : ''}>${emb(x.key)}<span>${x.name}</span></label>`).join('')}</div>`;
const make = (edit = false) => open(`${edit ? '' : '<p class="stn">خطوة 1 من 2</p>'}<h2>${edit ? 'اسم الشلّة وصورتها' : g('شنو تسمّي شلّتك؟', 'شنو تسمّين شلّتچ؟')}</h2><form data-form="${edit ? 'edit' : 'make'}"><label class="fl" for="nm">اسم الشلّة</label><input class="input" id="nm" maxlength="24" autocomplete="off" placeholder="مثلاً: شلّة الخميس" value="${edit ? esc(V.name) : ''}">${edit ? '' : `<div class="ideas">${NAME_IDEAS.map((n) => `<button type="button" data-idea="${n}">${n}</button>`).join('')}</div>`}<p class="fl">صورتها</p>${embPick(edit ? V.emblem : 'luna')}<button class="sb">${edit ? g('احفظ', 'احفظي') : g('التالي: ادعُ أصدقاءك', 'التالي: ادعي صديقاتچ')}</button></form>`);
const codeBox = () => open(`<h2>${g('اكتب', 'اكتبي')} رمز الدعوة</h2><p class="mu">6 حروف وأرقام، وصلتك ويا رابط الدعوة.</p>`.replace('وصلتك', g('وصلك', 'وصلچ')) + `<form data-form="code"><label class="sr" for="cd">رمز الدعوة</label><input class="input code" id="cd" maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false" dir="ltr" placeholder="------"><button class="sb">${g('شوف', 'شوفي')} الشلّة</button></form>`);
const invite = () => { const left = V.max - V.members.length; return open(`${emb(V.emblem, 'xl')}<h2>${left ? `${g('ادعُ', 'ادعي')} ربعك لـ «${esc(V.name)}»`.replace('ربعك', g('ربعك', 'صديقاتچ')) : 'الشلّة كملت'}</h2><p class="mu">${left ? `باقي ${left === 1 ? 'مكان واحد' : left === 2 ? 'مكانين' : `${left} أماكن`}. ${g('دز', 'دزي')} الرابط، ويدخل بضغطة وحدة.` : `الحد ${V.max} أشخاص.`}</p>${left ? inviteButtons() + codeLine() : ''}`, 'inv'); };
// أصدقاء الشلّة: منو بيها وشنو سوّى اليوم
const people = () => open(`<h2>${esc(V.name)}</h2><p class="mu">${V.members.length === 2 ? 'شخصين' : `${V.members.length} أشخاص`}${V.members.length < V.max ? `، وبيها مكان لـ ${V.max - V.members.length}` : ''}</p><ul class="mem">${V.members.map((m) => `<li><button type="button" data-m="${esc(m.id)}">${face(m)}<span class="mn"><b>${esc(m.name)}${m.me ? ` (${g('إنت', 'إنتِ')})` : ''}${m.owner ? `<i class="own">${m.gender === 'f' ? 'مسؤولة' : 'مسؤول'} الشلّة</i>` : ''}</b><small>${m.here ? 'بالمحل اليوم' : m.today == null ? `بعد ما ${m.gender === 'f' ? 'لعبت' : 'لعب'} اليوم` : `${m.gender === 'f' ? 'جابت' : 'جاب'} ${m.today} باللعبة اليوم`}</small></span></button></li>`).join('')}</ul>${V.members.length < V.max ? `<button type="button" class="sb" data-a="invite">${I.add}${g('ادعُ', 'ادعي')} صديق</button>` : ''}`, 'ppl');
function member(id) {
  const m = V.members.find((x) => x.id === id); if (!m) return; if (m.me) return; const he = (a, b) => (m.gender === 'f' ? b : a);
  open(`<div class="mh">${m.char ? `<img src="${esc(fullCharImg(m.char, m.stage || 0))}" alt="">` : face(m, 'xl')}</div><h2>${esc(m.name)}</h2><p class="mu">${he('عبّى', 'عبّت')} ${m.drops ? dropsN(m.drops) : 'صفر'} هذا الأسبوع${m.here ? '، وهو بالمحل اليوم'.replace('وهو', he('وهو', 'وهي')) : ''}.</p><div class="qs">${['praise', 'turn', 'miss'].map((k) => `<button type="button" data-say="${k}" data-person="${esc(m.id)}">${esc(sayText(k, { from: C?.gender, to: m }))}</button>`).join('')}</div>${duelWith(m.id)?.turn ? `<a class="sb" href="${esc(playUrl(duelWith(m.id)))}">${I.target}${g('دورك، العب التحدي', 'دورچ، العبي التحدي')}</a>` : `<button type="button" class="sb" data-duel="${esc(m.id)}">${I.target}${g('تحداه', 'تحديه').replace('ه', he('ه', 'ها'))} بمشروب</button>`}${V.owner ? `<button type="button" class="sb line warn" data-kick="${esc(m.id)}">${g('طلّعه', 'طلّعيه').replace(/ه$/, he('ه', 'ها'))} من الشلّة</button>` : ''}`);
}
function duelPick(id) {
  const m = V.members.find((x) => x.id === id); if (!m) return; const f = m.gender === 'f'; const now = duelWith(id);
  if (now?.turn) { location.href = playUrl(now); return; }
  if (now) return open(`<h2>${g('لعبت دورك', 'لعبتي دورچ')} ويا ${esc(m.name)}</h2><div class="vs">${vs(now)}</div><p class="mu">ننتظر ${f ? 'دورها' : 'دوره'}، باقي ${hoursN(now.hours)}. من ${f ? 'تلعب' : 'يلعب'}، تطلع النتيجة هنا و${g('تكدر تتحداه', 'تكدرين تتحدينه').replace(/ه$/, f ? 'ها' : 'ه')} مرة ثانية.</p><button type="button" class="sb" data-say="turn" data-person="${esc(m.id)}">${esc(sayText('turn', { from: C?.gender, to: m }))}</button>`);
  open(`<h2>${g('تتحدى', 'تتحدين')} ${esc(m.name)} بشنو؟</h2><p class="mu">نفس المشروب، وكل واحد يلعب بوقته خلال يومين. التحدي ما ياخذ من محاولات اليوم. الفايز ${dropsN(DROPS.duelWin)}، والثاني قطرة وحدة.</p><div class="dp">${V.drinks.map((n) => drinkById(n)).filter(Boolean).map((d) => `<button type="button" data-with="${esc(m.id)}" data-drink="${d.id}"><img src="img/kitchen/d-${d.id}.webp" alt="" width="58" height="81" loading="lazy"><b>${esc(d.name)}</b></button>`).join('')}</div>`, `dpk${f ? ' f' : ''}`);
}
const more = () => open(`<h2>${esc(V.name)}</h2><div class="mn2"><button type="button" data-a="invite">${I.plus}${g('ادعُ', 'ادعي')} صديق</button>${V.owner ? `<button type="button" data-a="edit">${I.edit}${g('غيّر', 'غيّري')} الاسم والصورة</button><button type="button" data-a="newcode">${I.copy}رمز دعوة جديد</button>` : ''}<button type="button" data-a="mute" aria-pressed="${V.muted}">${I.bell}${V.muted ? `${g('شغّل', 'شغّلي')} إشعارات الشلّة` : `${g('اكتم', 'اكتمي')} إشعارات الشلّة`}</button><button type="button" data-a="report">${I.flag}تبليغ لصاحب المحل</button><button type="button" class="warn" data-a="leave">${I.out}${g('اطلع', 'اطلعي')} من الشلّة</button></div>`);
const report = () => open(`<h2>شنو المشكلة؟</h2><p class="mu">التبليغ يوصل لصاحب المحل بس، والشلّة ما تعرف.</p><form data-form="report">${REPORT_REASONS.map((r, i) => `<label class="rd"><input type="radio" name="why" value="${r.k}"${i ? '' : ' checked'}>${r.t}</label>`).join('')}${V.members.length > 1 ? `<label class="fl" for="ab">عن منو؟ (اختياري)</label><select class="input" id="ab"><option value="">بدون اسم</option>${V.members.filter((m) => !m.me).map((m) => `<option value="${esc(m.id)}">${esc(m.name)}</option>`).join('')}</select>` : ''}<button class="sb">${g('دز', 'دزي')} التبليغ</button></form>`);
async function peek(code) {
  const c = cleanInvite(code); if (!c) return toast('الرمز 6 حروف وأرقام', 'err');
  try { const p = await api(`/shilla/${c}`); open(`<div class="pk">${p.members.slice(0, 3).map((m) => (m.char ? `<img src="${esc(fullCharImg(m.char, m.stage || 0))}" alt="">` : face(m))).join('')}</div>${emb(p.emblem, 'xl')}<h2>${esc(p.name)}</h2><p class="mu">${p.members.map((m) => esc(m.name)).join('، ')}</p>${p.full ? '<p class="mu"><b>الشلّة كملت، ما بيها مكان.</b></p>' : `<button type="button" class="sb" data-join="${c}">${g('ادخل', 'ادخلي')} الشلّة</button><p class="priv">${g('أصدقاؤك يشوفون اسمك الأول وشخصيتك ونتيجتك بس.', 'صديقاتچ يشوفون اسمچ الأول وشخصيتچ ونتيجتچ بس.')}</p>`}`, 'pkd'); } catch (e) { toast(e.message, 'err'); }
}

// ---------- الأوامر ----------
const post = (body, btn) => run(async () => { await act('post', body); blip('ok'); if (tab === 'chat') { chat(); const th = $('.th'); th.scrollTo({ top: th.scrollHeight, behavior: calm() ? 'auto' : 'smooth' }); } }, btn);
const A = {
  close: () => dlg?.close(), new: () => make(), edit: () => make(true), code: codeBox, invite, more, report, people,
  duel: () => { const o = V.members.filter((m) => !m.me); if (o.length === 1) duelPick(o[0].id); else { tab = 'chat'; tray = 'duel'; draw(); } }, meet: () => { tab = 'chat'; tray = 'meet'; draw(); },
  sharelink: async () => { try { if (navigator.share) return await navigator.share({ text: inviteText() }); } catch (e) { if (e.name === 'AbortError') return; } A.copylink(); },
  copylink: async () => { try { await navigator.clipboard.writeText(inviteText()); toast(g('انتسخت الدعوة، الصقها لصديقك', 'انتسخت الدعوة، الصقيها لصديقتچ'), 'ok'); } catch { toast(`رمز الدعوة: ${V.code}`); } },
  newcode: () => run(async () => { await act('edit', { code: true }); invite(); toast('الرمز القديم ما يشتغل بعد', 'ok'); }),
  mute: () => run(async () => { await act('mute', { on: !V.muted }); dlg?.close(); toast(V.muted ? 'انكتمت إشعارات الشلّة' : 'اشتغلت إشعارات الشلّة', 'ok'); }),
  leave: async () => { dlg?.close(); if (await confirmDialog(`${g('تطلع', 'تطلعين')} من «${V.name}»؟`, 'النقاط اللي ربحتوها تبقى. حتى ترجع تحتاج دعوة جديدة.'.replace('ترجع تحتاج', g('ترجع تحتاج', 'ترجعين تحتاجين')), { ok: g('إي، اطلع', 'إي، اطلع') })) await run(async () => { await act('leave'); root.dataset.view = ''; tab = 'chat'; draw(); window.scrollTo(0, 0); }); },
};
async function onClick(e) {
  const b = e.target.closest('button,a'); if (!b || b.disabled) return; unlock(); const d = b.dataset;
  if (d.a && A[d.a]) return A[d.a]();
  if (d.tab) { tab = d.tab; root.dataset.view = ''; dlg?.close(); draw(); return void window.scrollTo(0, 0); }
  if (d.tray) { tray = d.tray; return retray(); } if ('to' in d) { to = d.to; return retray(); }
  if (d.idea) { const i = $('#nm'); i.value = d.idea; return; }
  if (d.say) { const p = 'quick' in d ? d.quick : d.person || to; await post({ kind: 'say', key: d.say, ...(p && { to: p }) }, b); if (d.person) { dlg?.close(); toast('وصلت 👌', 'ok'); } return; }
  if (d.sticker) { const r = post({ kind: 'sticker', key: d.sticker }, b); const s = d.sticker.startsWith('luna') ? 'p-chirp' : d.sticker.startsWith('bunduq') ? 'p-squeaks' : null; if (s) play(s, { vol: .6 }); return r; }
  if (d.meet) return post({ kind: 'meet', key: d.meet }, b);
  if (d.heart) return run(async () => { await act('heart', { id: Number(d.heart) }); chat(); });
  if (d.yes || d.no) return run(async () => { await act('rsvp', { id: Number(d.yes || d.no), yes: Boolean(d.yes) }); chat(); }, b);
  if (d.duel) return duelPick(d.duel);
  if (d.drink) return run(async () => { let r; try { r = await act('duel', { to: d.with, drink: Number(d.drink) }); } catch (x) { dlg?.close(); throw x; } dlg?.close(); location.href = playUrl({ id: r.duelId }); }, b);
  if (d.m) return member(d.m);
  if (d.kick) { const m = V.members.find((x) => x.id === d.kick); dlg?.close(); if (await confirmDialog(`${g('تطلّع', 'تطلّعين')} ${m.name} من الشلّة؟`, 'رمز الدعوة يتغير، وما يرجع إلا بدعوة جديدة.')) await run(async () => { await act('remove', { id: d.kick }); draw(); }); return; }
  if (d.join) return run(async () => { await act('join', { code: d.join }); dlg?.close(); tab = 'chat'; tray = 'say'; root.dataset.view = ''; draw(); confetti(); blip('star'); toast(`${g('هلا بيك', 'هلا بيچ')} بـ «${V.name}»`, 'ok'); }, b);
}
document.addEventListener('submit', (e) => {
  const f = e.target.closest('[data-form]'); if (!f) return; e.preventDefault(); const btn = $('.sb', f); const em = $('input[name=em]:checked', f)?.value;
  ({ make: () => run(async () => { await act('create', { name: $('#nm').value, emblem: em }); dlg?.close(); tab = 'chat'; draw(); window.scrollTo(0, 0); confetti(); blip('star'); }, btn), edit: () => run(async () => { await act('edit', { name: $('#nm').value, emblem: em }); dlg?.close(); root.dataset.view = ''; draw(); }, btn), code: () => peek($('#cd').value), report: () => run(async () => { await api(`/card/${encodeURIComponent(token)}/shilla/report`, { method: 'POST', body: { reason: $('input[name=why]:checked', f).value, about: $('#ab')?.value || null } }); dlg?.close(); toast('وصل التبليغ لصاحب المحل، شكراً', 'ok'); }, btn) })[f.dataset.form]?.();
});
root.addEventListener('click', onClick);

// ---------- التحديث: السوالف كل 4 ثواني، والكوب كل 15 ----------
async function tick() {
  clearTimeout(timer); timer = setTimeout(tick, tab === 'chat' || V?.members?.length === 1 ? 4000 : 15000); if (document.hidden || busy || !V?.joined) return;
  try { const r = await api(`/card/${encodeURIComponent(token)}/shilla`); const id = JSON.stringify(r); if (busy || id === last) return; const was = V.msgs.at(-1)?.id || 0; const full = V.cup?.full; const alone = V.members.length < 2; last = id; V = r; if (!V.joined) { dlg?.close(); root.dataset.view = ''; return draw(); } if (alone && V.members.length > 1) { const p = V.members.find((m) => !m.me); dlg?.close(); tab = 'chat'; tray = 'say'; draw(); confetti(); blip('star'); return toast(`${p.name} ${p.gender === 'f' ? 'دخلت' : 'دخل'} الشلّة! ${g('سلّم', 'سلّمي')} ${p.gender === 'f' ? 'عليها' : 'عليه'} 👋`, 'ok'); } if (dlg && tab !== 'chat') return; draw();
    const n = V.msgs.filter((x) => x.id > was && !x.mine && x.kind !== 'sys').at(-1); if (n) { live.textContent = `${n.from?.name || ''}: ${shortText(n)}`; if (tab === 'chat') blip('tap'); } if (!full && V.cup.full) { confetti(); blip('star'); } } catch { /* النت راجع بعد شوية */ }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
(async () => {
  if (!token) { location.href = '/'; return; }
  try {
    const [s, v] = await Promise.all([api(`/card/${encodeURIComponent(token)}`), api(`/card/${encodeURIComponent(token)}/shilla`)]); C = s.card; joinUrl = s.joinUrl; g = gx(C.gender); V = v; last = JSON.stringify(v); draw();
    const j = params.get('join'); if (j) { history.replaceState(null, '', `${location.pathname}?t=${encodeURIComponent(token)}`); if (V.joined && V.code === cleanInvite(j)) toast(`${g('إنت', 'إنتِ')} بهاي الشلّة أصلاً`); else if (V.joined) toast(`${g('إنت', 'إنتِ')} بشلّة «${V.name}». ${g('اطلع', 'اطلعي')} منها أول حتى ${g('تدخل', 'تدخلين')} الجديدة.`); else peek(j); }
    timer = setTimeout(tick, 4000);
  } catch (e) { root.innerHTML = `<div class="empty"><h2>${e.status === 404 ? 'ما لگينا الكارت' : 'ما گدرنا نفتح الشلّة'}</h2><p>${esc(e.message)}</p><a class="sb" href="${esc(token ? cardUrl() : '/')}">رجوع</a></div>`; }
})();
