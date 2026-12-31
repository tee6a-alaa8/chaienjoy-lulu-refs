// صفحة دوري لولو: المنصة، والخطوة الجاية بجملة وحدة، وتبويبات المطبخ والشلّة، وحفلة السبت
import { $, api, esc, gx, toast, confetti, charImg, fullCharImg } from './common.js';
import { unlock, blip, play, preload } from './sound.js';
import { shareStory } from './league-story.js';
import { starsN, posName, NICKS, nickName, STAR } from '/shared/league.js';
import { emblemOf } from '/shared/shilla.js';
import { drinkById, BEST_DAYS } from '/shared/kitchen.js';

const params = new URLSearchParams(location.search); const token = params.get('t') || localStorage.getItem('lulu_card') || '';
const root = $('#l'); const live = $('#live'); const T = encodeURIComponent(token);
const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const I = {
  back: svg('<path d="M9 5l7 7-7 7"/>'), close: svg('<path d="M6 6l12 12M18 6L6 18"/>'), play: svg('<path d="M8 5.500v13l10.500-6.500z"/>'), cup: svg('<path d="M6 8h12l-1.300 12.500H7.300zM5 8h14M9 8l.700-3h4.600l.700 3"/>'), share: svg('<path d="M12 15V4M8 7.500 12 3.500l4 4M6 11H5v9h14v-9h-1"/>'),
  gift: svg('<path d="M4 11h16v9H4zM3 7.500h18V11H3zM12 7.500V20M12 7.500S7 7.500 7 5.200C7 2.800 11 3 12 7.500zM12 7.500s5 0 5-2.300C17 2.800 13 3 12 7.500z"/>'), friends: svg('<circle cx="9" cy="8.500" r="3.300"/><path d="M3 19.500c.4-3.600 2.700-5.500 6-5.500s5.600 1.900 6 5.500M15.500 5.700a3 3 0 0 1 0 5.700M17.500 14.300c2 .7 3.200 2.400 3.500 5"/>'), next: svg('<path d="M15 5l-7 7 7 7"/>'),
};
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const cardUrl = `/card.html?t=${T}`, kitchenUrl = `/kitchen.html?t=${T}`, shillaUrl = `/shilla.html?t=${T}`;
const STARP = '<img src="img/league/star.webp" alt="">';
let V = null, g = gx('m'), tab = ['kitchen', 'shilla'].includes(params.get('tab')) ? params.get('tab') : 'me', last = '', climbed = 0, first = true, open = false, timer = 0;

const src = (p) => esc(p?.char ? fullCharImg(p.char, p.stage || 0) : 'img/live/luna-0.webp');
const face = (p) => `<span class="fc">${p.char ? `<img src="${esc(charImg(p.char, p.stage || 0))}" alt="" loading="lazy">` : '<b>؟</b>'}</span>`;
const row = (x) => `<li class="${x.me ? 'me' : ''}"><span class="n tnum">${x.pos}</span>${face(x)}<span class="who">${esc(x.name)}${x.me ? ` <small>(${g('إنت', 'إنتِ')})</small>` : ''}</span><span class="st tnum">${x.stars}${STARP}</span></li>`;
const day = (ymd) => new Intl.DateTimeFormat('ar-IQ-u-nu-latn', { day: 'numeric', month: 'numeric', timeZone: 'UTC' }).format(new Date(`${ymd}T12:00:00Z`));
const few = (n, one, two, f, many) => (n === 1 ? one : n === 2 ? two : n <= 10 ? `${n} ${f}` : `${n} ${many}`);
function leftText(end) {
  const s = Math.max(0, Math.floor((end - Date.now()) / 1000)); const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  return d ? `باقي ${few(d, 'يوم', 'يومين', 'أيام', 'يوم')}${h ? ` و${few(h, 'ساعة', 'ساعتين', 'ساعات', 'ساعة')}` : ''}` : h ? `باقي ${few(h, 'ساعة', 'ساعتين', 'ساعات', 'ساعة')}${m ? ` و${few(m, 'دقيقة', 'دقيقتين', 'دقايق', 'دقيقة')}` : ''}` : `باقي ${few(Math.max(1, m), 'دقيقة', 'دقيقتين', 'دقايق', 'دقيقة')}`;
}
const clock = () => { const c = $('#clock'); if (c && V?.endsAt) { c.textContent = leftText(V.endsAt); c.classList.toggle('hot', V.endsAt - Date.now() < 86400000); } };

// المنصة: أول ثلاثة. المكان الفاضي ينتظر صاحبه
const stage = (top) => `<div class="stg"><img src="img/league/podium.webp" alt="" width="1080" height="439">${[3, 2, 1].map((n) => { const p = top.find((x) => x.pos === n); return p ? `<p class="pl p${n}"><img src="${src(p)}" alt=""></p>` : `<p class="pl no p${n}"><span>؟</span></p>`; }).join('')}${top.map((p) => `<p class="nm p${p.pos}${p.me ? ' me' : ''}"><b>${p.me ? g('إنت', 'إنتِ') : esc(p.name)}</b><span class="tnum">${starsN(p.stars)}</span></p>`).join('')}</div>`;
const podium = (top) => `<section class="pod${first ? ' in' : ''}" aria-label="منصة الدوري"><div class="bg"></div><p class="clock" id="clock"></p>${stage(top).replace('</div>', '')}</div></section>`;

const head = () => { const l = V.level; return `<header class="lh"><a class="lic" href="${esc(cardUrl)}" aria-label="رجوع للكارت">${I.back}</a><div><h1>دوري لولو</h1><p>${V.soon ? `يبدي ${esc(V.fromLabel)}` : `الدوري ${l.name} · لحد الجمعة بالليل`}</p></div><img src="${l.img}" alt="ميدالية الدوري ${l.name}" width="259" height="280"></header>`; };
const tabs = () => (V.soon ? '' : `<nav class="ltabs" role="tablist">${[['me', g('مجموعتي', 'مجموعتي')], ['kitchen', 'المطبخ'], ['shilla', 'الشلّة']].filter(([k]) => k === 'me' || V[k === 'kitchen' ? 'kitchen' : 'shillas']?.enabled).map(([k, t]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${tab === k}">${t}</button>`).join('')}</nav>`);
const goBtn = (way) => (way === 'game' ? `<a class="lb" href="${esc(kitchenUrl)}">${I.play}${g('العب جولة', 'العبي جولة')}</a>` : `<a class="lb" href="${esc(V.menu)}">${I.cup}${g('شوف المنيو واطلب', 'شوفي المنيو واطلبي')}</a>`);

function earnBox() {
  const t = V.today || {}; const q = V.quiet;
  return `<section class="bx"><h2>شلون ${g('تجمع', 'تجمعين')} نجوم؟</h2><ul class="earn">
    <li class="${t.visit ? 'ok' : ''}"><span class="v tnum">${STAR.visit}${STARP}</span><b>${g('زورنا', 'زورينا')}</b><small>${t.visit ? 'أخذتها اليوم ✓'.replace('أخذتها', g('أخذتها', 'أخذتيها')) : 'كل يوم تشتري بيه'.replace('تشتري', g('تشتري', 'تشترين'))}</small></li>
    <li><span class="v tnum">${STAR.stamp}${STARP}</span><b>كل كوب</b><small>لحد ${STAR.stampsDay} أكواب باليوم</small></li>
    <li class="${t.round === 3 ? 'ok' : ''}"><span class="v tnum">3${STARP}</span><b>مطبخ لولو</b><small>${t.round ? `${g('أحسن جولة إلك', 'أحسن جولة إلچ')} اليوم: ${t.round}` : 'أحسن جولة باليوم'}</small></li></ul>
    ${q ? `<div class="dbl"><i>×2</i><span><b>${q.now ? 'هسه وقت النجوم الدبل!' : 'نجوم دبل'}</b> ${q.now ? 'اشتروا هسه، ' : ''}الشراء ${esc(q.label)} نجومه مضاعفة.</span></div>` : ''}</section>`.replace('اشتروا هسه، ', g('اشتر هسه، ', 'اشتري هسه، '));
}
function prizeBox() {
  const r = V.rewards?.filter((x) => x.prize) || []; const w = [g('للأول', 'للأولى'), g('للثاني', 'للثانية'), g('للثالث', 'للثالثة')];
  return `<section class="bx"><h2>جوائز كل سبت</h2>${r.length ? `<ul class="prz">${r.map((x) => `<li><span class="m tnum">${x.pos}</span><span><b>${x.pos === 1 ? 'إضافة مجانية بمشروبك'.replace('بمشروبك', g('بمشروبك', 'بمشروبچ')) : x.prize}</b><small>${x.pos === 1 ? 'ببل، كوكونات، بوبو بوبس أو ساغو' : `${g('تنضاف لكارتك', 'تنضاف لكارتچ')} ${w[x.pos - 1]}`}</small></span></li>`).join('')}</ul><p class="fine">الجائزة تنعطى ويا شراء خلال ${V.days === 7 ? 'أسبوع' : `${V.days} يوم`}.</p>` : `<ul class="prz"><li><span class="m">👑</span><span><b>التاج والمنصة وستوري باسم الفايز</b><small>كل سبت الساعة 10</small></span></li></ul>`}
    ${V.upTo ? `<div class="rise"><img src="${V.upTo.img}" alt=""><span><b>${V.up === 1 ? 'المركز الأول' : `أول ${V.up === 2 ? 'اثنين' : V.up}`}</b> ${V.up === 1 ? 'يصعد' : 'يصعدون'} للدوري ${V.upTo.name}</span></div>` : ''}</section>`;
}
function monthBox() {
  const m = V.month; if (!m) return ''; const lead = m.top[0];
  return `<section class="bx"><div class="mon"><img src="img/league/trophy.webp" alt="" width="360" height="472"><div><h2>زبون الشهر</h2><p class="mu">أكثر واحد يجمع نجوم لحد ${day(m.to)} يربح كوب مجاني ويا مشروب مدفوع.</p></div></div>
    ${lead ? `<ol class="rows" style="margin-top:10px">${m.top.map(row).join('')}${m.me && m.me.pos > 3 ? row({ pos: m.me.pos, stars: m.me.stars, me: true, name: V.prefs.shown, ...meFace() }) : ''}</ol>` : ''}
    ${m.last ? `<p class="fine">${m.last.gender === 'f' ? 'زبونة' : 'زبون'} الشهر الماضي: <b>${esc(m.last.name)}</b> 👑</p>` : ''}</section>`;
}
const meFace = () => { const p = [...(V.top || []), ...(V.near || [])].find((x) => x.me); return p ? { char: p.char, stage: p.stage } : {}; };
function setBox() {
  const p = V.prefs; return `<details class="bx set" id="set"${open ? ' open' : ''}><summary>اسمي وإشعاراتي بالدوري${I.next}</summary>
    <p class="mu">${g('يطلع اسمك الأول وشخصيتك بس. ما يطلع رقمك ولا صورتك.', 'يطلع اسمچ الأول وشخصيتچ بس. ما يطلع رقمچ ولا صورتچ.')} ${g('وإذا تحب، اختار لقب:', 'وإذا تحبين، اختاري لقب:')}</p>
    <div class="nicks" role="group" aria-label="اللقب"><button type="button" data-nick="" aria-pressed="${!p.nick}">اسمي الأول</button>${NICKS.map((n) => `<button type="button" data-nick="${n.key}" aria-pressed="${p.nick === n.key}">${esc(nickName(n.key, V.gender))}</button>`).join('')}</div>
    <label class="sw"><span>${g('أخفي اسمي وشخصيتي', 'أخفي اسمي وشخصيتي')}<small>${g('تطلع للباقين «ضيف لولو»', 'تطلعين للباقين «ضيف لولو»')}</small></span><input type="checkbox" role="switch" data-pref="hide" ${p.hide ? 'checked' : ''}></label>
    <label class="sw"><span>إشعارات الدوري<small>لما أحد ${g('يعبرك', 'يعبرچ')}، ولما تطلع النتيجة</small></span><input type="checkbox" role="switch" data-pref="mute" ${p.mute ? '' : 'checked'}></label></details>`;
}
const lastBtn = () => (V.last ? `<button type="button" class="lb line" data-a="cer">${I.gift}نتيجة الأسبوع الماضي</button>` : '');

function mine() {
  if (V.soon) return `<div class="lw"><section class="bx start"><img src="img/league/trophy.webp" alt="" width="360" height="472"><h2>دوري لولو يبدي ${esc(V.fromLabel)}</h2><p class="mu">كل أسبوع مجموعة من 20، وكل كوب وكل جولة بالمطبخ نجوم. والفايزين يصعدون المنصة ويربحون كل سبت.</p></section></div>`;
  if (!V.in) return `${podium([])}<div class="lw"><section class="bx go"><h2>${g('مكانك فاضي هذا الأسبوع', 'مكانچ فاضي هذا الأسبوع')}</h2><p>أول كوب، أو جولة وحدة بمطبخ لولو، ${g('تدخلك', 'تدخلچ')} الدوري ${V.level.name}.</p><div class="two"><a class="lb" href="${esc(kitchenUrl)}">${I.play}${g('العب', 'العبي')}</a><a class="lb line" href="${esc(V.menu)}">${I.cup}المنيو</a></div></section>${lastBtn()}${earnBox()}${setBox()}</div>`;
  const n = V.next, me = V.me; const lead = n ? `باقي <em>${starsN(n.need)}</em> ${g('وتعبر', 'وتعبرين')} ${esc(n.name)}` : V.n < 2 ? `${g('إنت أول واحد وصل', 'إنتِ أول وحدة وصلت')} هذا الأسبوع` : `${g('إنت بالقمة، خليك فوق', 'إنتِ بالقمة، خليچ فوق')} 👑`;
  return `${podium(V.top)}<div class="lw">
    <section class="bx go"><p class="place" style="margin:0"><span>${g('إنت', 'إنتِ')} <b>${me.pos === 1 ? posName(1, V.gender) : `بالمركز ${posName(me.pos)}`}</b> من ${V.n}</span>${climbed > 0 ? `<span class="up">▲ ${climbed}</span>` : ''}</p><h2>${lead}</h2><p>${n ? esc(n.step) : V.n < 2 ? 'الباقين ينضمون ويا أول كوب أو جولة إلهم.' : 'كل كوب وكل جولة تبعّدك عن اللي وراك.'.replace('تبعّدك', g('تبعّدك', 'تبعّدچ')).replace('وراك', g('وراك', 'وراچ'))}</p>${goBtn(n?.way || 'game')}</section>
    ${V.near.length ? `<section class="bx"><h2>${g('مكانك بالمجموعة', 'مكانچ بالمجموعة')}</h2><ol class="rows">${V.near.map(row).join('')}</ol></section>` : ''}
    ${earnBox()}${prizeBox()}${lastBtn()}${monthBox()}${setBox()}</div>`;
}
function kitchen() {
  const k = V.kitchen, w = k.week; const d = drinkById(k.daily); const days = Array.from({ length: Math.min(w.days, BEST_DAYS) }, (_, i) => k.days[i]);
  return `<div class="lw"><section class="bx" style="text-align:center"><h2>بطل مطبخ لولو</h2><p class="mu" style="margin-bottom:12px">${w.days < 7 ? `أحسن ${w.days} أيام من أسبوعك بس تنحسب، فإذا فاتك يوم تكدر تعوض.`.replace('أسبوعك', g('أسبوعك', 'أسبوعچ')).replace('فاتك يوم تكدر تعوض', g('فاتك يوم تكدر تعوض', 'فاتچ يوم تكدرين تعوضين')) : 'مجموع أحسن جولة بكل يوم.'}</p>
    <ul class="daysb">${days.map((x, i) => (x ? `<li class="tnum">${x}<small>${i ? '' : 'أحسن يوم'}</small></li>` : `<li class="no">+<small>يوم فاضي</small></li>`)).join('')}</ul>
    <a class="lb" href="${esc(kitchenUrl)}">${I.play}${k.tries ? `${g('العب', 'العبي')} ${esc(d.name)}` : g('تدرب بالمطبخ', 'تدربي بالمطبخ')}</a></section>
    <section class="bx"><h2>ترتيب الأسبوع</h2>${w.top.length ? `<ol class="rows">${w.top.map((x) => `<li class="${x.me ? 'me' : ''}"><span class="n tnum">${x.position}</span>${face(x)}<span class="who">${esc(x.name)}</span><span class="st tnum">${x.total}</span></li>`).join('')}</ol>${w.me && w.me.position > 5 ? `<p class="fine">${g('إنت', 'إنتِ')} بالمركز ${w.me.position} من ${w.players}. باقي ${w.me.gap + 1} درجة على اللي ${g('گدامك', 'گدامچ')}.</p>` : ''}` : `<p class="mu">محد لعب بعد هذا الأسبوع. ${g('إنت تبدي؟', 'إنتِ تبدين؟')}</p>`}
    ${w.on ? `<p class="fine">البطل يربح كوب مجاني${w.buy ? ' ويا مشروب مدفوع' : ''}${w.days < 7 ? '، وإذا تعادل اثنين يفوز الأسرع' : ''}.</p>` : ''}${k.champion ? `<p class="fine">${k.champion.gender === 'f' ? 'بطلة' : 'بطل'} الأسبوع الماضي: <b>${esc(k.champion.name)}</b> 🏆</p>` : ''}</section></div>`;
}
const drop = (n) => few(n, 'قطرة', 'قطرتين', 'قطرات', 'قطرة');
function shilla() {
  const s = V.shillas; const em = (k) => `<span class="fc em"><img src="${esc(emblemOf(k).img)}" alt=""></span>`; const r = (x) => `<li class="${x.me ? 'me' : ''}"><span class="n tnum">${x.position}</span>${em(x.emblem)}<span class="who">${esc(x.name)}</span><span class="st tnum">${x.avg}</span></li>`;
  const lead = !s.joined ? g('سوّي شلّتك وادخلوا السباق سوية', 'سوّي شلّتچ وادخلوا السباق سوية') : s.alone ? 'شلّتك تنتظر أول صديق'.replace('شلّتك', g('شلّتك', 'شلّتچ')).replace('صديق', g('صديق', 'صديقة')) : s.me ? (s.me.position === 1 ? 'شلّتكم الأولى 👑' : `باقي ${drop(s.need)} للشخص وتعبرون اللي گدامكم`) : 'أول كوب أو جولة منكم تدخلكم السباق';
  return `<div class="lw"><section class="bx" style="text-align:center">${s.joined ? `<div style="display:flex;justify-content:center;margin-bottom:6px"><span class="fc em" style="width:72px;height:72px;border-radius:50%;background:var(--sun)"><img src="${esc(emblemOf(s.emblem).img)}" alt=""></span></div>` : ''}<h2>${s.joined ? esc(s.name) : 'شلّة الأسبوع'}</h2><p class="mu" style="margin-bottom:14px">${lead}</p><a class="lb" href="${esc(shillaUrl)}">${I.friends}${s.joined ? 'ادخلوا للشلّة' : g('سوّي شلّتك', 'سوّي شلّتچ')}</a></section>
    <section class="bx"><h2>أقوى الشلل هذا الأسبوع</h2>${s.top.length ? `<ol class="rows">${s.top.map(r).join('')}${s.me && s.me.position > 3 ? r(s.me) : ''}</ol><p class="fine">الرقم معدل القطرات للشخص، حتى الشلّة الصغيرة تكدر تفوز.</p>` : '<p class="mu">بعد ماكو شلل بالسباق هذا الأسبوع.</p>'}</section></div>`;
}

function draw() {
  g = gx(V.gender);
  if (!V.enabled) { root.innerHTML = `<header class="lh"><a class="lic" href="${esc(cardUrl)}" aria-label="رجوع للكارت">${I.back}</a><div><h1>دوري لولو</h1></div></header><div class="lw"><section class="bx start"><img src="img/stickers/luna-sleepy.webp" alt="" width="180" height="180"><h2>الدوري يرتاح هسه</h2><a class="lb" href="${esc(cardUrl)}">${g('ارجع لكارتك', 'ارجعي لكارتچ')}</a></section></div>`; return; }
  if (tab !== 'me' && !V[tab === 'kitchen' ? 'kitchen' : 'shillas']?.enabled) tab = 'me';
  root.innerHTML = `${head()}${tabs()}${tab === 'kitchen' ? kitchen() : tab === 'shilla' ? shilla() : mine()}`; first = false; clock();
}
function take(v) {
  const s = JSON.stringify(v); if (s === last) return; last = s; V = v;
  if (V.in) { const k = 'lulu_lg'; let o = {}; try { o = JSON.parse(localStorage.getItem(k) || '{}'); } catch { /* فاضي */ } climbed = o.w === V.week && o.p > V.me.pos ? o.p - V.me.pos : climbed; if (climbed && live) live.textContent = `صعدت للمركز ${posName(V.me.pos)}`; try { localStorage.setItem(k, JSON.stringify({ w: V.week, p: V.me.pos })); } catch { /* تصفح خاص */ } }
  open = Boolean($('#set')?.open); const y = scrollY; draw(); if (y) scrollTo(0, y);
}
const load = async () => take(await api(`/card/${T}/league`));

// ---------- حفلة السبت ----------
function ceremony(r) {
  const d = document.createElement('dialog'); d.className = 'cer'; d.setAttribute('aria-labelledby', 'cerT'); const p = r.prize; const top = r.top; const won = r.pos <= 3; const f = V.gender === 'f'; const me = { name: V.prefs.shown, gender: V.gender, ...(top.find((x) => x.me) || meFace()) };
  if (!me.char) { me.char = f ? 'noor' : 'zain'; me.stage = 0; } me.name = V.prefs.shown;
  const move = r.move > 0 ? `${g('صعدت', 'صعدتي')} للدوري ${r.next.name}! 🎉` : r.move < 0 ? `${g('رجعت', 'رجعتي')} للدوري ${r.next.name}، والرجعة أحلى 💪` : `${g('باقي', 'باقية')} بالدوري ${r.next.name}`;
  d.innerHTML = `<div class="in"><div class="bg"></div><i class="beam a"></i><i class="beam b"></i><button type="button" class="lic x" data-c="x" aria-label="إغلاق">${I.close}</button>
    <div class="t"><h2 id="cerT" tabindex="-1" autofocus>${won ? (r.pos === 1 ? g('إنت بطل الدوري!', 'إنتِ بطلة الدوري!') : `مبروك المركز ${posName(r.pos)}!`) : 'فايزين دوري لولو'}</h2><p>الدوري ${r.level.name} · ${r.of < 11 ? `${r.of} مشتركين` : `${r.of} مشترك`}</p></div>${stage(top)}
    <div class="card2"><div class="lv"><img src="${r.next.img}" alt="" width="259" height="280"><span><b>${won ? move : `${g('إنت', 'إنتِ')} بالمركز ${posName(r.pos)} بـ ${starsN(r.stars)}`}</b>${won ? `${starsN(r.stars)} بأسبوع واحد` : move}</span></div>
      ${p ? `<div class="tick">${I.gift}<span><b>${p.kind === 'addon' ? 'إضافة مجانية' : p.text}</b>${p.kind === 'points' ? `تنضاف ويا ${g('شراءك', 'شراءچ')} الجاي لحد ${esc(p.untilLabel)}` : `ويا ${g('مشروبك', 'مشروبچ')} الجاي لحد ${esc(p.untilLabel)}. ${g('ورّي الكود للكاشير', 'ورّي الكود للكاشير')}`}</span></div>` : ''}
      ${won || r.move > 0 ? `<div class="two"><button type="button" class="lb" data-c="share">${I.share}${g('شاركها ستوري', 'شاركيها ستوري')}</button><button type="button" class="lb line" data-c="x">أسبوع جديد</button></div>` : `<button type="button" class="lb" data-c="x">${g('يلا نبدي أسبوع جديد', 'يلا نبدي أسبوع جديد')}</button>`}</div></div>`;
  document.body.append(d); d.showModal(); preload(['lulu-win']); let done = false; const T0 = calm() ? 0 : 1;
  const party = () => { if (done || !d.isConnected) return; done = true; confetti(d); play('lulu-win', { vol: .9 }); setTimeout(() => d.isConnected && won && confetti(d), 1100); };
  const at = [[750, 'tick'], [1450, 'ok'], [2250, 'star']].filter(([, k], i) => top.some((x) => x.pos === 3 - i)).map(([ms, k]) => setTimeout(() => blip(k), ms * T0)); at.push(setTimeout(party, 2500 * T0));
  d.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-c]'); unlock();
    if (!b) { at.forEach(clearTimeout); d.classList.add('now'); party(); return; }
    if (b.dataset.c === 'x') return d.close(); b.disabled = true; try { await shareStory(r, me, f); } catch { toast('ما كدرنا نجهز الصورة، جربوا مرة ثانية', 'err'); } finally { b.disabled = false; }
  });
  d.addEventListener('close', () => { at.forEach(clearTimeout); d.remove(); if (V.result) api(`/card/${T}/league/seen`, { method: 'POST', body: {} }).then(() => load()).catch(() => {}); });
}

document.addEventListener('pointerdown', unlock, { passive: true });
root.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-tab]'); if (t) { tab = t.dataset.tab; blip('tap'); draw(); scrollTo(0, 0); return; }
  if (e.target.closest('[data-a=cer]') && V.last) return ceremony(V.last);
  const n = e.target.closest('[data-nick]'); if (n) { try { take(await api(`/card/${T}/league/prefs`, { method: 'POST', body: { nick: n.dataset.nick || null } })); await load(); } catch (err) { toast(err.message, 'err'); } }
});
root.addEventListener('change', async (e) => {
  const k = e.target.dataset.pref; if (!k) return; const on = e.target.checked;
  try { await api(`/card/${T}/league/prefs`, { method: 'POST', body: { [k]: k === 'mute' ? !on : on } }); await load(); toast('انحفظ ✓'); } catch (err) { e.target.checked = !on; toast(err.message, 'err'); }
});
const tick = () => { clearTimeout(timer); if (document.visibilityState === 'visible') { clock(); if (!document.querySelector('dialog[open]')) load().catch(() => {}); } timer = setTimeout(tick, 12000); };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') tick(); });

if (!token) location.replace('/'); else load().then(() => { timer = setTimeout(tick, 12000); if (V.result) ceremony(V.result); }).catch((e) => { root.innerHTML = `<p class="lload" role="alert">${esc(e.message || 'ما وصلنا للسيرفر')}<br><a class="lb" style="margin:18px auto 0;max-width:260px" href="${esc(cardUrl)}">رجوع للكارت</a></p>`; });
