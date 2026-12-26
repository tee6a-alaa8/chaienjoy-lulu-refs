// دخول الكادر: شاشة وحدة للطلبات والأختام ولوحة المالك (كارت الوفاء يستعملها هم من /menu/js/enter.js).
// على موبايل المحل المشترك كل شخص يدخل برمزه، أو ببصمة وجهه اللي سجّلها بحسابه على سيرفر المحل (lulu-card/src/faces.js).
// ماكو أي علاقة بقفل الموبايل: الكاميرا الأمامية تشوف منو واقف، والسيرفر يعرفه.
import * as camera from './face.js';

const RANK = { cashier: 1, manager: 2, owner: 3 }, ROLE = { cashier: 'كاشير', manager: 'مسؤول المحل', owner: 'المالك' };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, wait = (ms) => new Promise((r) => setTimeout(r, ms));
const PHONE = /iPhone|iPad|Android/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1), DEV = PHONE ? 'الموبايل' : 'الجهاز';

/* ───── السيرفر ───── */
async function call(path, method = 'GET', body) {
  const raw = body instanceof Uint8Array, headers = body ? { 'content-type': raw ? 'application/octet-stream' : 'application/json' } : {};
  let r; try { r = await fetch(`/api/staff${path}`, { method, headers, body: body ? (raw ? body : JSON.stringify(body)) : undefined, cache: 'no-store' }); } catch { throw Object.assign(new Error('ماكو اتصال. تأكد من النت وجرّب مرة ثانية'), { code: 'offline' }); }
  const d = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(d.message || 'صار خطأ، جرّب مرة ثانية'), { code: d.error || 'server' }); return d;
}
const net = {
  me: () => call('/me'), pin: (pin) => call('/login', 'POST', { pin }), out: () => call('/logout', 'POST', {}),
  start: () => call('/face/start', 'POST', {}), finish: (shots) => call('/face', 'POST', shots),
  mine: () => call('/face/mine'), confirm: (pin) => call('/face/confirm', 'POST', { pin }), phone: (pin) => call('/face/phone', 'POST', { pin }), dropPhone: (id) => call(`/face/phones/${encodeURIComponent(id)}`, 'DELETE'),
  newStart: () => call('/face/new/start', 'POST', {}), newFinish: (shots) => call('/face/new', 'POST', shots), drop: () => call('/face/mine', 'DELETE'),
};
const store = { get: (k) => { try { return JSON.parse(localStorage.getItem(`chai.staff.${k}`)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(`chai.staff.${k}`, JSON.stringify(v)); } catch { /* تصفح خاص */ } } };
const buzz = (x) => { if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(x); };
const hello = (u) => (u.role === 'owner' ? 'هلا بصاحب المحل' : `هلا ${u.name}`);

/* ───── الشكل ───── */
const YES = '<path class="ok" d="m14.500 24.800 6.600 6.700 12.700-14.200"/>';
const GLYPH = '<svg class="en-g" viewBox="0 0 48 48" aria-hidden="true"><path d="M5 14v-4a5 5 0 0 1 5-5h4M34 5h4a5 5 0 0 1 5 5v4M43 34v4a5 5 0 0 1-5 5h-4M14 43h-4a5 5 0 0 1-5-5v-4"/><path d="M17.500 18v3.200M30.500 18v3.200M24.600 18.500v6.700c0 1.100-.7 1.700-1.900 1.700M17.800 31.200c3.600 3 8.800 3 12.400 0"/></svg>';
const KEYS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const PROMISE = '<ul class="en-ul"><li>نحفظ قياسات وجهك كأرقام مشفّرة بسيرفر المحل، وما نحفظ أي صورة.</li><li>نستعملها حتى تدخل لحسابك بس، وتقدر تحذفها بأي وقت.</li><li>رمزك يبقى شغّال دائماً.</li></ul>';
let css; const styled = () => (css ??= new Promise((ok) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../css/enter.css', import.meta.url); l.onload = l.onerror = ok; document.head.append(l); setTimeout(ok, 2500); }));
const digits = (s) => s.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\D/g, '');

/* ───── الكاميرا: إطار بيضوي، وحلقة تكتمل ويا كل خطوة ───── */
const HINT = {
  none: 'خلّي وجهك بالإطار', two: 'شخص واحد بس قدام الكاميرا', far: 'قرّب شوية', near: 'بعّد شوية', centre: 'خلّي وجهك بنص الإطار', look: 'شوف الكاميرا مباشرة', dark: 'الضوء قليل، وجّه وجهك للضوء', hold: 'ثبّت وجهك',
  front: 'خلّي وجهك بالإطار', right: 'دوّر وجهك شوية ليمينك', left: 'دوّر وجهك شوية ليسارك', up: 'ارفع وجهك شوية', down: 'نزّل وجهك شوية', sent: 'لحظة…',
};
const oval = (c) => `<rect x="9" y="9" width="138" height="186" rx="69" pathLength="100" class="${c}"/>`;
const lens = (sham) => `<div class="en-cam"><div class="en-lens">${sham ? GLYPH : '<video playsinline muted aria-label="صورتك من الكاميرا الأمامية"></video>'}</div><svg class="en-ring" viewBox="0 0 156 204" aria-hidden="true"><defs><mask id="en-m" maskUnits="userSpaceOnUse" x="0" y="0" width="156" height="204">${oval('msk')}</mask></defs>${oval('off')}<g mask="url(#en-m)">${oval('lit')}</g></svg><i class="en-way" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg></i>${sham ? '' : GLYPH.replace('en-g', 'en-g en-off')}<svg class="en-g en-yes" viewBox="0 0 48 48" aria-hidden="true">${YES}</svg></div>`;
const FINAL = ['resting', 'none', 'phone', 'taken', 'shared', 'need_pin']; // ما تنفع وياهم إعادة المحاولة
/**
 * يفتح الكاميرا داخل box، ويكرر لحد ما ينجح أو يلغي. begin يجيب الخطوات، وsend يرسل الصور ويرجّع النتيجة.
 * يرجّع { ok: true, value }، أو { ok: false, why, message } إذا لغى أو ما تنفع الإعادة.
 */
async function look(box, { title, eye, begin, send, each = 1, back = 'ادخل بالرمز', yes, wrap = box, stop }) {
  box.innerHTML = `<h1 class="en-h" tabindex="-1">${esc(title)}</h1>${lens(eye !== camera)}<p class="en-say big" role="status">نجهّز الكاميرا…</p><button type="button" class="en-b1 main en-re" data-cam="again" hidden>جرّب مرة ثانية</button><div class="en-row"><button type="button" class="en-b2" data-cam="back">${back}</button></div>`;
  const $ = (s) => box.querySelector(s), video = $('video'), cam = $('.en-cam'), p = $('.en-say'), re = $('.en-re'), h = $('.en-h'); h.focus({ preventScroll: true });
  let halt = new AbortController(), over = false, off = null, again = null, was = null, quit; const gone = new Promise((r) => { quit = r; }), cancel = () => quit({ ok: false, why: 'back' }); stop?.(cancel);
  const say = (t, bad) => { if (p.textContent !== t) p.textContent = t; p.classList.toggle('bad', !!bad); }, ring = (n) => cam.style.setProperty('--p', Math.round(n * 1000) / 10);
  const shut = () => { off?.(); off = null; wrap.classList.remove('lit'); };
  const hide = () => { if (document.visibilityState === 'hidden') halt.abort(); }; document.addEventListener('visibilitychange', hide);
  const tap = (e) => { const a = e.target.closest('[data-cam]')?.dataset.cam; if (!a) return; e.stopPropagation(); if (a === 'back') cancel(); else again?.(); }; box.addEventListener('click', tap);
  const on = ({ step, hint, p: n, dark }) => { if (over) return; cam.dataset.step = hint ? 'fix' : step; ring(n); wrap.classList.toggle('lit', !!dark); say(HINT[hint ?? step]); if (step !== was) { if (was && step !== 'front') buzz(12); was = step; } };
  const work = async () => {
    for (;;) {
      re.hidden = true; cam.classList.remove('off'); was = null; ring(0); say('نجهّز الكاميرا…'); halt = new AbortController();
      try {
        const slow = setTimeout(() => say('أول مرة ناخذ شوية وقت حتى نجهّز…'), 5000);
        try { await Promise.all([eye.open(video).then((c) => { if (over) c(); else off = c; }), eye.load()]); } finally { clearTimeout(slow); }
        const d = await begin(); // الطلب مدته دقيقتين، فنطلبه بعد ما يجهز كل شي
        const shots = await eye.scan(video, d.steps, { each, on, signal: halt.signal }), value = await send(shots);
        shut(); if (over) return { ok: true, value }; cam.dataset.step = 'yes'; buzz(18); h.textContent = typeof yes === 'function' ? yes(value) : yes; say('تم'); await wait(calm ? 350 : 950); return { ok: true, value };
      } catch (e) {
        shut(); if (over) return { ok: false, why: 'back' }; cam.dataset.step = ''; cam.classList.add('off'); ring(0);
        if (FINAL.includes(e.code)) return { ok: false, why: e.code, message: e.message };
        const paused = e.code === 'abort', arabic = /[\u0600-\u06ff]/.test(e.message); if (!paused) { console.warn('face:', e.code || e.name, e.message); buzz([30, 60, 30]); }
        say(paused ? 'توقفت الكاميرا' : arabic ? e.message : 'ما نزل محرّك الكاميرا. تأكد من النت وجرّب مرة ثانية', !paused); re.hidden = false; re.focus({ preventScroll: true });
        await new Promise((r) => { again = r; });
      }
    }
  };
  const r = await Promise.race([work(), gone]); over = true; halt.abort(); shut(); document.removeEventListener('visibilitychange', hide); box.removeEventListener('click', tap); return r;
}

/** يرجّع بيانات الشخص بعد ما يدخل. إذا داخل أصلاً، يرجع على طول */
export async function enter({ min = 'cashier', title = 'دخول الكادر', io = net, eye = io.eye ?? camera, note = '' } = {}) {
  let me = await io.me().catch(() => ({ role: null })); const enough = (u) => RANK[u?.role] >= RANK[min];
  if (enough(me)) return me;
  await styled(); const seen = me.role ? me : null, face = me.face?.here && me.face.any && eye.supported();
  const root = document.createElement('section'); root.className = 'en'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', title);
  const art = (f) => new URL(`../img/b/${f}.webp`, import.meta.url).href;
  root.innerHTML = `<div class="en-ph" role="img" aria-label="CHA i ENJOY 茶乙己"><picture><source media="(min-aspect-ratio:1/1)" srcset="${art('corner_w')}"><img src="${art('corner_p')}" alt=""></picture></div><div class="en-sh"><div class="en-in"></div></div>`;
  document.body.append(root); const sheet = root.querySelector('.en-sh'), box = root.querySelector('.en-in'), $ = (s) => box.querySelector(s);
  const paint = (html, view) => { const h = sheet.offsetHeight; root.dataset.at = view; box.onclick = null; box.classList.remove('wait'); if (typeof html === 'string') box.innerHTML = html; else html(); if (h && !calm && innerWidth < innerHeight) sheet.animate([{ height: `${h}px` }, { height: `${sheet.offsetHeight}px` }], { duration: 420, easing: 'cubic-bezier(.22,1,.36,1)' }); };
  const say = (t, bad) => { const p = $('.en-say'); if (!p) return; p.textContent = t; p.classList.toggle('bad', !!bad); };

  return new Promise((resolve) => {
    let busy = false;
    const close = async () => { me = await io.me().catch(() => me); root.classList.add('bye'); if (!calm) await wait(380); root.remove(); resolve(me); };
    const wrong = async () => { await io.out().catch(() => {}); return `هذا الحساب ما يفتح هذي الصفحة. ادخل بحساب ${ROLE[min]}`; };

    /* بصمة الوجه */
    function faceView() {
      paint(`<h1 tabindex="-1">${esc(title)}</h1><button type="button" class="en-scan" data-go="cam" aria-label="ادخل ببصمة وجهك">${GLYPH}</button><p class="en-say" role="status">المس وخلّي وجهك قدام الكاميرا</p><button type="button" class="en-b1" data-go="pin">ادخل بالرمز</button>`, 'face');
      $('h1').focus({ preventScroll: true }); (window.requestIdleCallback ?? setTimeout)(() => eye.load().catch(() => {})); // المحرّك يجهز قبل ما يضغط
    }
    async function camView() {
      if (busy) return; busy = true; let run;
      const send = async (s) => { const who = await io.finish(s); if (!enough(who)) throw Object.assign(new Error(await wrong()), { code: 'role' }); return who; };
      paint(() => { run = look(box, { title: 'منو وياي؟', eye, wrap: root, begin: io.start, send, yes: hello }); }, 'cam');
      const r = await run; busy = false; if (r.ok) close(); else pinView(r.message);
    }

    /* الرمز */
    function pinView(er = '') {
      const sub = seen ? `أنت داخل بحساب ${seen.name}، وهذي الصفحة تحتاج حساب ${ROLE[min]}` : note || 'اكتب رمزك الخاص';
      paint(`<h1>${esc(title)}</h1><p class="en-say${er ? ' bad' : ''}" role="status">${esc(er || sub)}</p><form><div class="en-dots"><input id="en-pin" name="staff-pin" type="password" inputmode="none" maxlength="8" autocomplete="off" aria-label="رمزك الخاص"></div><div class="en-pad">${KEYS.map((n) => `<button type="button" data-k="${n}">${n}</button>`).join('')}<button type="button" data-k="C" aria-label="امسح رقم"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6-7 6-7Zm3 4.500 5 5m0-5-5 5"/></svg></button><button type="button" data-k="0">0</button><button class="go" aria-label="ادخل"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m6-6-6 6 6 6"/></svg></button></div></form>${face ? `<button type="button" class="en-b1" data-go="cam">${GLYPH}<span>ادخل ببصمة وجهك</span></button>` : ''}`, 'pin');
      const p = $('#en-pin'); p.focus({ preventScroll: true });
      p.oninput = () => { p.value = digits(p.value); };
      $('form').onsubmit = async (e) => {
        e.preventDefault(); if (busy) return; if (p.value.length < 4) { say('الرمز من 4 أرقام أو أكثر', true); return; } busy = true; box.classList.add('wait');
        try { const who = await io.pin(p.value); if (!enough(who)) throw new Error(await wrong()); busy = false; buzz(18); after(who); } catch (x) { busy = false; box.classList.remove('wait'); p.value = ''; say(x.message, true); buzz([30, 60, 30]); if (!calm) $('.en-dots').animate([0, -9, 8, -6, 4, 0].map((n) => ({ transform: `translateX(${n}px)` })), 360); p.focus({ preventScroll: true }); }
      };
    }

    /* بعد الرمز: المالك أو المسؤول يسمح لهذا الموبايل مرة وحدة، وكل شخص يسجّل وجهه مرة وحدة */
    async function after(who) {
      const my = eye.supported() ? await io.mine().catch(() => null) : null; if (!my?.can) { close(); return; }
      if (my.here) { if (my.face || store.get(`later.${who.role}.${who.id}`) > Date.now()) close(); else offer(who); } else if (RANK[who.role] > 1 && !store.get('mine')) ours(who); else close();
    }
    const card = (view, html, act) => {
      paint(`<div class="en-badge">${GLYPH}</div>${html}`, view); $('h1').focus({ preventScroll: true });
      box.onclick = async (e) => { const d = e.target.closest('[data-do]')?.dataset.do; if (!d || busy) return; busy = true; box.classList.add('wait'); try { await act(d); } catch (x) { say(x.message, true); } busy = false; box.classList.remove('wait'); };
    };
    const ours = (who) => card('ours', `<h1 tabindex="-1">هذا موبايل المحل؟</h1><p class="en-say" role="status">شغّل عليه بصمة الوجه مرة وحدة، وبعدها كل موظف يسجّل وجهه بحسابه ويدخل بيه.</p><button type="button" class="en-b1 main" data-do="yes">نعم، شغّل بصمة الوجه هنا</button><div class="en-row"><button type="button" class="en-b2" data-do="no">لا، هذا جهازي الشخصي</button></div>`, async (d) => {
      if (d === 'no') { store.set('mine', 1); close(); return; } await io.phone(); offer(who);
    });
    const offer = (who) => card('offer', `<h1 tabindex="-1">سجّل بصمة وجهك</h1><p class="en-say" role="status">ناخذ وجهك من خمس زوايا، والمرة الجاية تدخل لحساب ${esc(who.role === 'owner' ? ROLE.owner : who.name)} بدون رمز.</p>${PROMISE}<button type="button" class="en-b1 main" data-do="on">موافق، سجّل وجهي</button><div class="en-row"><button type="button" class="en-b2" data-do="later">مو هسه</button></div>`, async (d) => {
      if (d === 'later') { store.set(`later.${who.role}.${who.id}`, Date.now() + 14 * 864e5); close(); return; }
      let run; paint(() => { run = look(box, { title: 'خلّينا نحفظ وجهك', eye, wrap: root, begin: io.newStart, send: io.newFinish, each: 2, back: 'مو هسه', yes: 'تسجّل وجهك' }); }, 'cam');
      const r = await run; if (r.ok || r.why === 'back') close(); else { offer(who); say(r.message, true); }
    });

    root.addEventListener('click', (e) => {
      e.stopPropagation(); /* الصفحة اللي وراه ما إلها علاقة بهذي الضغطات */ const b = e.target.closest('button'); if (!b) return; const p = $('#en-pin');
      if (b.dataset.go === 'cam') camView(); else if (b.dataset.go === 'pin') pinView();
      else if (b.dataset.k && p) { buzz(8); p.value = b.dataset.k === 'C' ? p.value.slice(0, -1) : (p.value + b.dataset.k).slice(0, 8); say(''); if (!PHONE) p.focus({ preventScroll: true }); }
    });
    if (face && !seen) faceView(); else pinView();
  });
}

/** خروج، حتى يدخل الشخص اللي بعده */
export async function leave(io = net) { await io.out().catch(() => {}); location.reload(); }

/* ───── حسابي: بصمة وجهي، وموبايلات المحل ───── */
const when = (s) => { const d = new Date(s), n = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 864e5); return n <= 0 ? 'اليوم' : n === 1 ? 'البارحة' : new Intl.DateTimeFormat('ar-IQ-u-nu-latn', { day: 'numeric', month: 'long' }).format(d); };
export async function account({ io = net, eye = io.eye ?? camera } = {}) {
  await styled(); const me = await io.me(), d = document.createElement('dialog'); d.className = 'en-acc'; d.setAttribute('aria-label', 'حسابي'); document.body.append(d);
  let my = await io.mine(), err = '', sure = '', ask = '', halt = null; const $ = (s) => d.querySelector(s);
  const pin = (label) => `<form><label for="en-ap">${label}</label><div class="en-in2"><input id="en-ap" type="password" inputmode="numeric" maxlength="8" autocomplete="off"><button class="en-b1 main">تأكيد</button></div></form>`;
  const state = () => {
    if (!my.can) return '<p>أنت داخل بالرمز المشترك، وما بيه اسم شخص. اطلب من المالك رمز باسمك، وبعدها تقدر تسجّل وجهك.</p>';
    if (!eye.supported()) return '<p>هذا المتصفح ما يفتح الكاميرا. افتح الصفحة من Chrome أو Safari.</p>';
    if (ask === 'me') return pin('اكتب رمزك حتى نتأكد إنك صاحب الحساب');
    if (ask === 'phone') return pin('رمز المالك أو مسؤول المحل');
    if (!my.here) return `${my.face ? '<p class="on">وجهك مسجّل بحسابك.</p>' : ''}<p>بصمة الوجه تشتغل على موبايلات المحل المسموحة بس. المالك أو المسؤول يسمح لهذا ${DEV} برمزه، مرة وحدة.</p><button type="button" class="en-b1 main" data-a="phone">${GLYPH}<span>شغّل بصمة الوجه هنا</span></button>`;
    if (my.face) return `<p class="on">وجهك مسجّل، وتقدر تدخل بيه.</p><small>انسجّل ${when(my.face.at)}${my.face.usedAt ? `، وآخر دخول ${when(my.face.usedAt)}` : ''}</small><div class="en-row"><button type="button" class="en-b2" data-a="on">سجّله من جديد</button><button type="button" class="en-b2" data-a="drop">${sure === 'face' ? 'متأكد؟' : 'احذفه'}</button></div>`;
    return `${PROMISE}<button type="button" class="en-b1 main" data-a="on">${GLYPH}<span>موافق، سجّل وجهي</span></button>`;
  };
  const draw = () => {
    d.innerHTML = `<div><header><div><h2 tabindex="-1">${esc(me.role === 'owner' ? 'حساب المالك' : me.name)}</h2><p>${me.role === 'owner' ? 'كل الصلاحيات' : esc(ROLE[me.role])}</p></div><button type="button" class="en-x" data-a="x" aria-label="سد"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></header>
      <section><h3>بصمة الوجه</h3>${state()}<p class="bad" role="alert">${esc(err)}</p></section>
      ${my.phones?.length ? `<section><h3>موبايلات المحل المسموحة</h3><ul>${my.phones.map((x) => `<li><span><b>${esc(x.name)}${x.here ? ` <em>هذا ${DEV}</em>` : ''}</b><small>سمح له ${esc(x.by)}، ${when(x.at)}</small></span><button type="button" class="en-b2" data-del="${esc(x.id)}">${sure === x.id ? 'متأكد؟' : 'شيله'}</button></li>`).join('')}</ul></section>` : ''}
      <button type="button" class="en-b2 out" data-a="out">خروج من الحساب</button></div>`;
    const f = $('form'); if (!f) return; $('#en-ap').focus();
    f.onsubmit = async (e) => {
      e.preventDefault(); err = ''; const v = digits($('#en-ap').value), was = ask;
      try { if (was === 'phone') my = await io.phone(v); else { await io.confirm(v); my = await io.mine(); } ask = ''; if (was === 'me') { film(); return; } } catch (x) { err = x.message; } draw();
    };
  };
  async function film() {
    d.innerHTML = '<div class="en-film"></div>'; const r = await look($('.en-film'), { title: 'خلّينا نحفظ وجهك', eye, wrap: d, begin: io.newStart, send: io.newFinish, each: 2, back: 'رجوع', yes: 'تسجّل وجهك', stop: (f) => { halt = f; } }); halt = null;
    if (!d.open) return; if (!r.ok && r.message) err = r.message; my = await io.mine().catch(() => my); draw(); $('h2').focus();
  }
  draw(); d.showModal(); $('h2').focus();
  return new Promise((done) => {
    d.onclose = () => { halt?.(); d.remove(); done(); };
    d.onclick = async (e) => {
      e.stopPropagation(); if (e.target === d) { d.close(); return; } const b = e.target.closest('button'), a = b?.dataset.a, id = b?.dataset.del; if (!a && !id) return; err = '';
      const twice = (k) => { if (sure === k) { sure = ''; return true; } sure = k; draw(); d.querySelector(k === 'face' ? '[data-a=drop]' : `[data-del="${CSS.escape(k)}"]`)?.focus(); return false; };
      const change = async (fn) => { try { my = await fn(); } catch (x) { err = x.message; } draw(); };
      if (a === 'x') d.close(); else if (a === 'out') leave(io);
      else if (a === 'phone') { if (RANK[me.role] > 1 && my.fresh) change(() => io.phone()); else { ask = 'phone'; draw(); } }
      else if (a === 'on') { if (my.fresh) film(); else { ask = 'me'; draw(); } }
      else if (a === 'drop') { if (twice('face')) change(() => io.drop()); }
      else if (id && twice(id)) change(() => io.dropPhone(id));
    };
  });
}
