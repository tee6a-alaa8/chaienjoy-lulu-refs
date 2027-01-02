// «شنو أكدر أسوي؟»: أربع أبواب واضحة، قائمة اليوم، «شنو أشرب اليوم؟»، وجولة تعريف بأول فتحة
import { $, esc, gx, confetti } from './common.js';
import { ICON } from './home.js';
import { blip, unlock } from './sound.js';
import { DRINKS, drinkById, ingName, isOpen } from '/shared/kitchen.js';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const cup = (id) => `img/kitchen/d-${id}.webp`;
const few = (n, one, two, f, many) => (n === 1 ? one : n === 2 ? two : n >= 3 && n <= 10 ? `${n} ${f}` : `${n} ${many}`);
const url = (p, tok) => `${p === 'kitchen' ? '/kitchen.html' : '/shilla.html'}?t=${encodeURIComponent(tok)}`;

// ---------- الأبواب الأربعة ----------
export function doorsCard(c, brand, g) {
  const p = c.points; const door = (attr, pic, t, s, tag = 'button type="button"') => `<${tag} class="dr" ${attr}><span class="pic">${pic}</span><b>${t}</b><small>${s}</small></${tag.split(' ')[0]}>`;
  return `<nav class="drs" aria-label="${g('شنو تكدر تسوي', 'شنو تكدرين تسوين')}">
    ${p ? door('data-tab="points"', '<img src="img/star.webp" alt="" width="64" height="64">', 'نقاطي ورتبتي', `${p.points} من ${p.per} نقطة`) : ''}
    ${door('data-x="picker"', `<img src="${cup(16)}" alt="" class="c"><img src="${cup(10)}" alt="" class="c m"><img src="${cup(2)}" alt="" class="c">`, 'شنو أشرب اليوم؟', g('نختارلك حسب مزاجك', 'نختارلچ حسب مزاجچ'))}
    ${door(`href="${esc(brand.menuUrl)}" rel="noopener"`, '<img src="img/kitchen/cup-coffee.webp" alt="" class="c m">', 'المنيو والطلب', g('اطلب أونلاين', 'اطلبي أونلاين'), 'a')}
    ${c.referralEnabled ? door('data-x="invite"', '<img src="img/stickers/leo-top.webp" alt="">', g('ادعُ صديقك', 'ادعي صديقتچ'), g('وتاخذ ختم هدية', 'وتاخذين ختم هدية')) : door('data-tab="me"', '<img src="img/stickers/lulu-love.webp" alt="">', 'حسابي', 'معلوماتي وإعداداتي')}</nav>`;
}

// ---------- اليوم إلك ----------
const sameDay = (iso, ymd) => { try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Baghdad' }).format(new Date(iso)) === ymd; } catch { return false; } };
export function todayList(c, tok, g) {
  const k = c.kitchen, s = c.shilla, L = [];
  if (k?.enabled) {
    const played = k.tries.left < k.tries.total; const d = drinkById(k.daily);
    L.push({ k: 'play', done: played, pic: cup(d.id), t: played ? g('لعبت اليوم', 'لعبتي اليوم') : `${g('سوّي', 'سوّي')} ${d.name}`, s: k.tries.left ? `مطبخ لولو · باقي ${few(k.tries.left, 'محاولة وحدة', 'محاولتين', 'محاولات', 'محاولة')}` : 'باچر صنف جديد', go: g('العب', 'العبي'), href: url('kitchen', tok) });
  }
  if (s?.enabled) {
    const o = s.turn && (s.turn.my === 'a' ? s.turn.b : s.turn.a);
    L.push(!s.joined ? { k: 'shilla', pic: 'img/stickers/lulu-cheer.webp', t: g('سوّي شلّة وية أصدقائك', 'سوّي شلّة وية صديقاتچ'), s: 'سوالف وتحديات وكوب مشترك', go: g('ابدي', 'ابدي'), href: url('shilla', tok) }
      : s.turn ? { k: 'shilla', pic: cup(s.turn.drink), t: `${esc(o.name)} ${o.gender === 'f' ? 'تتحداك' : 'يتحداك'}`.replace('تحداك', g('تحداك', 'تحداچ')), s: esc(s.turn.drinkName), go: g('رد', 'ردي'), href: `${url('kitchen', tok)}&duel=${s.turn.id}` }
        : { k: 'shilla', done: !s.unread, pic: 'img/stickers/lulu-cheer.webp', t: s.unread ? `سوالف جديدة بـ «${esc(s.name)}»` : `«${esc(s.name)}»`, s: s.unread ? g('أصدقاؤك ينتظرون ردك', 'صديقاتچ ينتظرون ردچ') : 'قريت كل السوالف'.replace('قريت', g('قريت', 'قريتي')), go: g('افتح', 'افتحي'), href: url('shilla', tok) });
  }
  if (k?.enabled && k.pet) L.push({ k: 'pets', done: k.pet.cared, pic: 'img/stickers/luna-please.webp', t: k.pet.cared ? 'لونا وبندق فرحانين' : `${g('امسح', 'امسحي')} على لونا وبندق`, s: k.pet.cared ? `${g('ارجعلهم', 'ارجعيلهم')} باچر` : 'مسحة وحدة تكبر صداقتكم', go: g('روحلهم', 'روحيلهم'), x: 'pets' });
  const got = (c.history || []).some((h) => (h.type === 'stamp' || h.type === 'redeem') && sameDay(h.at, k?.today || new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Baghdad' }).format(new Date())));
  L.push({ k: 'visit', done: got, pic: 'img/kitchen/cup-coffee.webp', t: got ? g('زرتنا اليوم', 'زرتينا اليوم') : g('مر علينا وخذ ختمك', 'مري علينا وخذي ختمچ'), s: got ? 'نورتوا المحل' : 'كل مشروب ختم · مفتحين 24 ساعة', go: 'كودي', x: 'code' });
  return L;
}
export function todayCard(c, tok, g) {
  const L = todayList(c, tok, g); const n = L.filter((x) => x.done).length; const all = n === L.length;
  return `<section class="td${all ? ' all' : ''}" aria-labelledby="tdT"><header><div><h2 id="tdT">${all ? g('كملت يومك!', 'كملتي يومچ!') : 'اليوم إلك'.replace('إلك', g('إلك', 'إلچ'))}</h2><p>${all ? 'باچر صنف جديد ومفاجآت ثانية' : g('أشياء تسويها اليوم بالكارت', 'أشياء تسوينها اليوم بالكارت')}</p></div><span class="ring" style="--v:${Math.round(n / L.length * 100)}" role="img" aria-label="خلص ${n} من ${L.length}"><b>${n}<i>/${L.length}</i></b></span></header>
    <ul>${L.map((x) => { const tag = x.href ? `a href="${esc(x.href)}"` : `button type="button" data-x="${x.x}"`; return `<li class="${x.done ? 'ok' : ''}"><${tag}><span class="pic"><img src="${esc(x.pic)}" alt="" loading="lazy"></span><span class="tx"><b>${x.t}</b><small>${x.s}</small></span>${x.done ? `<em class="ck" aria-label="تم">${ICON.check}</em>` : `<em>${x.go}</em>`}</${tag.split(' ')[0]}></li>`; }).join('')}</ul></section>`;
}
// أول ما يكمل كل شي باليوم: فرحة مرة وحدة
export function cheerDay(c, tok, g, cheer) {
  const L = todayList(c, tok, g); if (!L.every((x) => x.done)) return; const key = `lulu_day_${tok}`, d = c.kitchen?.today || new Date().toDateString();
  try { if (localStorage.getItem(key) === d) return; localStorage.setItem(key, d); } catch { return; } confetti(); cheer?.();
}

// ---------- شنو أشرب اليوم؟ ----------
const MOOD = [
  ['wake', 'أصحصح', [1, 2, 3, 4, 5, 9, 33, 34, 35, 36, 37], cup(2)], ['warm', 'شي دافي', [6, 7, 33, 34, 35, 36, 37, 38, 39, 40], cup(6)], ['fresh', 'منعش وبارد', [13, 16, 19, 20, 21, 26, 27, 28, 29, 30, 31], cup(20)],
  ['fruit', 'فاكهة وحليب', [10, 12, 14, 15, 17], cup(14)], ['treat', 'حلو يدلّل', [8, 11, 18, 22, 23, 32, 38], cup(18)], ['power', 'طاقة للتمرين', [24, 25], cup(24)],
];
export function openPicker(card, brand, tok) {
  const g = gx(card.gender); const d = document.createElement('dialog'); d.className = 'pk'; d.setAttribute('aria-labelledby', 'pkT'); let last = 0, timer = 0, mood = null;
  const ask = () => { d.innerHTML = `<button type="button" class="x" data-p="close" aria-label="سد">${ICON.close}</button><h2 id="pkT">شنو أشرب اليوم؟</h2><p>${g('اختار مزاجك', 'اختاري مزاجچ')}، وعائلة لولو ${g('تختارلك', 'تختارلچ')} من المنيو.</p>
    <div class="md">${MOOD.map(([k, t, , p]) => `<button type="button" data-m="${k}"><img src="${p}" alt=""><b>${t}</b></button>`).join('')}</div><button type="button" class="btn block" data-m="any">${g('فاجئني', 'فاجئيني')}</button>`; };
  const spin = (k) => {
    mood = k; const ids = (MOOD.find((m) => m[0] === k)?.[2] || DRINKS.map((x) => x.id)); const pool = ids.filter((i) => i !== last); const win = pool[Math.floor(Math.random() * pool.length)]; last = win; const all = DRINKS.map((x) => x.id); const N = calm() ? 0 : 22;
    const strip = [...Array.from({ length: N }, () => all[Math.floor(Math.random() * all.length)]), win]; const x = drinkById(win);
    d.innerHTML = `<button type="button" class="x" data-p="close" aria-label="سد">${ICON.close}</button><h2 id="pkT">${N ? 'خل نشوف…' : esc(x.name)}</h2><div class="reel"><div class="st" style="--n:${N}">${strip.map((i) => `<img src="${cup(i)}" alt="">`).join('')}</div><i class="gl"></i></div><div class="rs"></div>`;
    const st = $('.st', d); let t = 0; const show = () => {
      d.classList.add('win'); blip('star'); $('#pkT', d).textContent = x.name; const ing = [...new Set(x.lay.map(([i]) => ingName(i)))].slice(0, 4).join(' · ');
      $('.rs', d).innerHTML = `<p class="in">${esc(ing)}</p><p class="pr"><b>${x.price.toLocaleString('en')}</b> دينار</p><a class="btn gold block" href="${esc(brand.menuUrl)}" rel="noopener">${g('اطلبه أونلاين', 'اطلبيه أونلاين')}</a>
        <div class="two">${card.kitchen?.enabled && isOpen(x, card.kitchen.stars) ? `<a class="btn ghost" href="${esc(`${url('kitchen', tok)}&drink=${x.id}`)}">${g('سوّيه باللعبة', 'سوّيه باللعبة')}</a>` : ''}<button type="button" class="btn ghost" data-m="${k}">${g('غيرها', 'غيرها')}</button></div><button type="button" class="linkbtn" data-p="back">مزاج ثاني</button>`; $('.rs a', d)?.focus({ preventScroll: true });
    };
    d.classList.remove('win'); if (!N) return show();
    // بكرة تدور وتبطئ لحد ما توگف على الصنف، وتكة ويا كل كوب يمر
    const w = 132, D = 2300, t0 = performance.now(); let seen = 0; cancelAnimationFrame(timer);
    const f = (now) => { t = Math.min(1, (now - t0) / D); const e = 1 - (1 - t) ** 3.4; const p = e * N; st.style.transform = `translateX(${-p * w}px)`; if (Math.floor(p + .5) !== seen) { seen = Math.floor(p + .5); blip('tick'); } if (t < 1 && d.isConnected) timer = requestAnimationFrame(f); else if (d.isConnected) show(); }; timer = requestAnimationFrame(f);
  };
  ask(); d.addEventListener('click', (e) => { unlock(); if (e.target === d) return d.close(); const b = e.target.closest('button'); if (!b) return; if (b.dataset.p === 'close') return d.close(); if (b.dataset.p === 'back') { d.classList.remove('win'); return ask(); } if (b.dataset.m) spin(b.dataset.m); });
  d.addEventListener('close', () => { cancelAnimationFrame(timer); d.remove(); $('[data-x="picker"]')?.focus({ preventScroll: true }); }); document.body.append(d); d.showModal(); return mood;
}

// ---------- جولة التعريف: ست خطوات، كل وحدة تأشر على مكانها ----------
const TOUR = 'lulu_tour';
export const tourSeen = () => { try { return localStorage.getItem(TOUR) === '1'; } catch { return true; } };
export function openTour(card, { img, onEnd } = {}) {
  const g = gx(card.gender); try { localStorage.setItem(TOUR, '1'); } catch { /* تصفح خاص */ }
  const S = [
    ['#hsChar', `أني ${card.character.name}`, g('اضغط عليّ بأي وقت، وأحچي وياك.', 'اضغطي عليّ بأي وقت، وأحچي وياچ.')],
    ['.ccard', g('هذا كارتك', 'هذا كارتچ'), `كل مشروب ختم. وبعد ${card.perReward} أختام، الكوب المجاني علينا.`],
    ['.bq', g('خزانتي بإيدك', 'خزانتي بإيدچ'), g('كل يوم ستايل جديد: البسه ويبقى إلك، أو اختار اللون والنقشة على ذوقك.', 'كل يوم ستايل جديد: البسيه ويبقى إلچ، أو اختاري اللون والنقشة على ذوقچ.')],
    ['#tabs [data-code]', g('كودك للكاشير', 'كودچ للكاشير'), g('ورّيه للكاشير ويا كل طلب، وينضاف ختمك.', 'ورّيه للكاشير ويا كل طلب، وينضاف ختمچ.')],
    ['#tabs [data-n="play"]', g('هنا تلعب وتربح', 'هنا تلعبين وتربحين'), g('سوّي مشروب اليوم بمطبخ لولو، واجمع نقاط لكارتك.', 'سوّي مشروب اليوم بمطبخ لولو، واجمعي نقاط لكارتچ.')],
    ['#tabs [data-n="shilla"]', g('وهنا شلّتك', 'وهنا شلّتچ'), g('دز رابط لأصدقائك، سولفوا، وتحدوا بعض.', 'دزي رابط لصديقاتچ، سولفوا، وتحدوا بعض.')],
  ].filter(([s]) => $(s));
  let i = 0; const d = document.createElement('dialog'); d.className = 'tour'; d.setAttribute('aria-labelledby', 'toT'); document.body.append(d);
  const put = () => {
    const [sel, t, p] = S[i]; const el = $(sel); if (!el) return d.close(); el.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = el.getBoundingClientRect(); const pad = sel.startsWith('#tabs') ? 4 : 8; const low = r.top + r.height / 2 > innerHeight / 2;
    const T = Math.max(6, r.top - pad - (el.classList.contains('mid') ? 22 : 0)), B = Math.min(innerHeight - 4, r.bottom + pad);
    d.innerHTML = `<i class="hole" style="left:${r.left - pad}px;top:${T}px;width:${r.width + pad * 2}px;height:${B - T}px"></i><div class="say ${low ? 'up' : 'down'}" style="${low ? `bottom:${innerHeight - T + 16}px` : `top:${B + 16}px`}"><img src="${esc(img)}" alt=""><div><h2 id="toT">${esc(t)}</h2><p>${esc(p)}</p><div class="ft"><span aria-hidden="true">${S.map((_, n) => `<i class="${n === i ? 'on' : ''}"></i>`).join('')}</span><button type="button" class="linkbtn" data-t="skip">تخطي</button><button type="button" class="btn small" data-t="next">${i === S.length - 1 ? g('يلا نبدي', 'يلا نبدي') : 'التالي'}</button></div></div></div>`;
    $('[data-t="next"]', d).focus({ preventScroll: true, focusVisible: false });
  };
  const rs = () => put(); addEventListener('resize', rs);
  d.addEventListener('click', (e) => { unlock(); const b = e.target.closest('[data-t]'); if (b?.dataset.t === 'skip') return d.close(); blip('tap'); if (++i >= S.length) d.close(); else put(); });
  d.addEventListener('close', () => { removeEventListener('resize', rs); d.remove(); scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' }); onEnd?.(); }); d.showModal(); put();
}
