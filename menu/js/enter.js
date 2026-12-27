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
  newStart: (add) => call('/face/new/start', 'POST', add === true ? { add: true } : {}), newFinish: (shots) => call('/face/new', 'POST', shots), drop: () => call('/face/mine', 'DELETE'),
};
const store = { get: (k) => { try { return JSON.parse(localStorage.getItem(`chai.staff.${k}`)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(`chai.staff.${k}`, JSON.stringify(v)); } catch { /* تصفح خاص */ } } };
const buzz = (x) => { if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(x); };
const hello = (u) => (u.role === 'owner' ? 'هلا بصاحب المحل' : `هلا ${u.name}`);

/* ───── الشكل ───── */
const YES = '<path class="ok" d="m14.500 24.800 6.600 6.700 12.700-14.200"/>';
const GLYPH = '<svg class="en-g" viewBox="0 0 48 48" aria-hidden="true"><path d="M5 14v-4a5 5 0 0 1 5-5h4M34 5h4a5 5 0 0 1 5 5v4M43 34v4a5 5 0 0 1-5 5h-4M14 43h-4a5 5 0 0 1-5-5v-4"/><path d="M17.500 18v3.200M30.500 18v3.200M24.600 18.500v6.700c0 1.100-.7 1.700-1.900 1.700M17.800 31.200c3.600 3 8.800 3 12.400 0"/></svg>';
const KEYS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const PROMISE = '<ul class="en-ul"><li>مسحتين سريعتين من مكانين، وبعدها نجرّب الدخول سوا.</li><li>نحفظ قياسات وجهك كأرقام مشفّرة بسيرفر المحل، وما نحفظ أي صورة.</li><li>نستعملها حتى تدخل لحسابك بس، وتقدر تحذفها بأي وقت.</li><li>رمزك يبقى شغّال دائماً.</li></ul>';
let css; const styled = () => (css ??= new Promise((ok) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../css/enter.css', import.meta.url); l.onload = l.onerror = ok; document.head.append(l); setTimeout(ok, 2500); }));
const digits = (s) => s.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\D/g, '');

/* ───── الكاميرا: عدسة دائرية تكبّر على الوجه وحدها، وشبكة ثلاثية الأبعاد فوقه، وحلقة تكتمل ويا الحركة ───── */
const HINT = {
  none: 'خلّي وجهك قدام الكاميرا', far: 'قرّب شوية', near: 'بعّد شوية', centre: 'خلّي وجهك كله يطلع', look: 'شوف الكاميرا مباشرة', dark: 'الضوء قليل، وجّه وجهك للضوء', hold: 'ثبّت لحظة',
  front: 'خلّي وجهك قدام الكاميرا', right: 'دوّر وجهك شوية ليمينك', left: 'دوّر وجهك شوية ليسارك', circle: 'دوّر راسك ببطء بشكل دائرة', want: 'كمّل صوب الجهة اللي تنوّر', sent: 'لحظة، نتأكد…',
};
const lens = (sham) => `<div class="en-cam"><div class="en-lens">${sham ? GLYPH : '<video playsinline muted aria-label="صورتك من الكاميرا الأمامية"></video>'}</div><canvas class="en-net" aria-hidden="true"></canvas>${sham ? '' : GLYPH.replace('en-g', 'en-g en-off')}<svg class="en-g en-yes" viewBox="0 0 48 48" aria-hidden="true">${YES}</svg></div>`;
const FINAL = ['resting', 'none', 'phone', 'taken', 'shared', 'need_pin', 'unknown', 'unsure']; // ما تنفع وياهم إعادة المحاولة
const TICKS = 72, TAU = Math.PI * 2, SHOWN = Array.from({ length: 468 }, (_, i) => i).filter((i) => i % 2 === 0), mixed = (a, b, k) => a + (b - a) * k;
const LINES = [[10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109, 10], [33, 160, 158, 133, 153, 144, 33], [362, 385, 387, 263, 373, 380, 362], [70, 63, 105, 66, 107], [336, 296, 334, 293, 300], [168, 6, 197, 195, 5, 4], [98, 97, 2, 326, 327], [61, 40, 37, 0, 267, 270, 291, 321, 314, 17, 84, 91, 61]];
/** يرسم الشبكة والحلقة، ويحرّك صورة الكاميرا حتى يبقى الوجه بنص العدسة مهما كان بعده */
function painter(cam, video, eye) {
  const net = cam.querySelector('.en-net'), c = net.getContext('2d'), glow = new Float32Array(TICKS), reach = new Uint8Array(TICKS), view = { x: .5, y: .45, k: 1 }; let now = {}, seen = 0, id = 0, R = 0, ink = '#ffc857', dim = '#ffffff38', shown = 0, S = 0;
  const color = () => { const s = getComputedStyle(cam); ink = s.getPropertyValue('--ring').trim() || ink; dim = s.getPropertyValue('--rail').trim() || dim; };
  const frame = (t) => {
    id = requestAnimationFrame(frame); const box = cam.clientWidth, d = Math.min(2, devicePixelRatio || 1); if (!box) return;
    if (S !== box * d) { S = net.width = net.height = Math.round(box * d); S = box * d; color(); } if (!(Math.round(t / 16) % 30)) color();
    R = S / 2; const r = R * .8, { g, W, H, step, aim, got, want, p = 0 } = now, live = g?.n && t - seen < 500; c.clearRect(0, 0, S, S); shown = mixed(shown, live && step !== 'yes' ? 1 : 0, calm ? 1 : .16);
    if (video && W) { // العدسة تشوف مربع من الصورة: بالبداية النص، وبعدها يتبع الوجه
      const least = Math.min(W, H), wide = live ? Math.min(least, Math.max(g.tall * 1.5, 150)) : least, k = calm ? .5 : .14; view.k = mixed(view.k, least / wide, k); view.x = mixed(view.x, live ? g.cx : .5, k); view.y = mixed(view.y, live ? g.cy : .45, k);
      const side = least / view.k, x0 = Math.min(W - side, Math.max(0, view.x * W - side / 2)), y0 = Math.min(H - side, Math.max(0, view.y * H - side / 2)), q = box * .8 / side; view.x0 = x0; view.y0 = y0; view.side = side;
      video.style.width = `${W}px`; video.style.height = `${H}px`; video.style.transform = `translate(${box * .8 + x0 * q}px,${-y0 * q}px) scale(${-q},${q})`;
    }
    if (shown > .02 && g?.l && view.side) {
      const l = g.l, X = (i) => R + r - ((l[i].x * W - view.x0) / view.side) * 2 * r, Y = (i) => R - r + ((l[i].y * H - view.y0) / view.side) * 2 * r, beam = calm ? -9 : R - r + ((t / 1500) % 1.25) * 2 * r, zs = l[1].z, zd = Math.max(.02, (l[234].z + l[454].z) / 2 - zs), u = Math.max(1, S / 260);
      c.save(); c.beginPath(); c.arc(R, R, r, 0, TAU); c.clip(); c.lineJoin = 'round'; c.strokeStyle = ink;
      const web = (eye.mesh?.() ?? []); if (web.length) { c.lineWidth = u * .5; c.globalAlpha = .3 * shown; c.beginPath(); for (const [a, b] of web) { c.moveTo(X(a), Y(a)); c.lineTo(X(b), Y(b)); } c.stroke(); }
      c.lineWidth = u * 1.1; c.globalAlpha = .75 * shown; c.beginPath(); for (const w of LINES) w.forEach((i, n) => (n ? c.lineTo(X(i), Y(i)) : c.moveTo(X(i), Y(i)))); c.stroke();
      c.fillStyle = ink; for (const i of SHOWN) { const y = Y(i), close = 1 - Math.min(1, Math.max(0, (l[i].z - zs) / zd)), hot = Math.max(0, 1 - Math.abs(y - beam) / (r * .22)); c.globalAlpha = Math.min(1, .3 + close * .5 + hot * .6) * shown; const e = u * (.9 + close * 1.1 + hot * 1.5); c.fillRect(X(i) - e / 2, y - e / 2, e, e); }
      c.restore();
    }
    // الحلقة
    if (step === 'circle' && aim?.far > .8) { const a = Math.round(aim.angle / TAU * TICKS); for (let i = -4; i <= 4; i++) reach[(a + i + TICKS) % TICKS] = 1; }
    if (got) for (const s of got) for (let i = -4; i <= 4; i++) reach[(s * 9 + i + TICKS) % TICKS] = 1; if (step === 'front') reach.fill(0);
    c.lineCap = 'round'; for (let i = 0; i < TICKS; i++) {
      const a = i / TICKS * TAU, half = Math.abs(((i - 18 + TICKS + 36) % TICKS) - 36) / 36; let to = 0; // half: 0 من جوّه و1 فوق، حتى الحلقة تصعد من الجهتين
      if (step === 'yes') to = 1; else if (step === 'sent') to = calm ? 1 : .45 + .55 * Math.max(0, Math.cos((i / TICKS - t / 900) * TAU)); else if (step === 'circle') { to = reach[i]; if (want != null && Math.abs(((i - want * 9 + TICKS * 1.5) % TICKS) - TICKS / 2) <= 4) to = calm ? .7 : .35 + .35 * Math.sin(t / 160); } else if (step === 'right' || step === 'left') { const off = Math.abs(((i - (step === 'right' ? 0 : 36) + TICKS * 1.5) % TICKS) - TICKS / 2); to = off <= 9 ? (off <= 9 * Math.max(0, (p - .5) * 2) ? 1 : calm ? .5 : .3 + .3 * Math.sin(t / 170)) : 0; } else to = half <= p ? 1 : 0;
      glow[i] = mixed(glow[i], to, calm ? 1 : .22); const g1 = glow[i], from = R * .865, len = R * (.05 + .065 * g1); c.globalAlpha = 1; c.lineWidth = R * .017 * (1 + g1 * .55); c.strokeStyle = g1 > .5 ? ink : dim; c.beginPath(); c.moveTo(R + Math.cos(a) * from, R + Math.sin(a) * from); c.lineTo(R + Math.cos(a) * (from + len), R + Math.sin(a) * (from + len)); c.stroke(); if (g1 > .04 && g1 <= .5) { c.globalAlpha = g1 * 1.6; c.strokeStyle = ink; c.stroke(); }
    }
    c.globalAlpha = 1;
  };
  id = requestAnimationFrame(frame);
  return { show(x) { if (x.g?.n) seen = performance.now(); now = x.g?.n || !now.g ? { ...x } : { ...x, g: now.g, W: x.W ?? now.W, H: x.H ?? now.H }; }, clear() { now = { W: now.W, H: now.H }; reach.fill(0); }, stop() { cancelAnimationFrame(id); } };
}
/**
 * يفتح الكاميرا داخل box، ويكرر لحد ما ينجح أو يلغي. begin يجيب الخطوات، وsend يرسل الصور ويرجّع النتيجة، أو { again, steps } إذا باقي خطوة.
 * next({ steps, n, dark }) = شنو نگول بين خطوة وخطوة: { say, sub, title, rest }. يرجّع { ok: true, value }، أو { ok: false, why, message }.
 */
async function look(box, { title, sub = '', eye, begin, send, next = () => ({}), back = 'ادخل بالرمز', yes, bars = 0, wrap = box, stop }) {
  box.innerHTML = `<h1 class="en-h" tabindex="-1">${esc(title)}</h1>${bars ? `<div class="en-bars" aria-hidden="true">${'<i></i>'.repeat(bars)}</div>` : ''}${lens(eye !== camera)}<div class="en-tell"><p class="en-say big" role="status">نجهّز الكاميرا…</p><p class="en-sub">${esc(sub)}</p></div><button type="button" class="en-b1 main en-re" data-cam="again" hidden>جرّب مرة ثانية</button><div class="en-row"><button type="button" class="en-b2" data-cam="back">${back}</button></div>`;
  const $ = (s) => box.querySelector(s), video = $('video'), cam = $('.en-cam'), p = $('.en-say'), q = $('.en-sub'), re = $('.en-re'), h = $('.en-h'), art = painter(cam, video, eye); h.focus({ preventScroll: true });
  let halt = new AbortController(), over = false, off = null, again = null, was = null, quit, dark = false, held = 0; const gone = new Promise((r) => { quit = r; }), cancel = () => quit({ ok: false, why: 'back' }); stop?.(cancel);
  const say = (t, bad) => { if (p.textContent !== t) p.textContent = t; p.classList.toggle('bad', !!bad); }, bar = (n) => box.querySelectorAll('.en-bars i').forEach((b, i) => b.classList.toggle('on', i < n));
  const shut = () => { off?.(); off = null; wrap.classList.remove('lit'); };
  const hide = () => { if (document.visibilityState === 'hidden') halt.abort(); }; document.addEventListener('visibilitychange', hide);
  const tap = (e) => { const a = e.target.closest('[data-cam]')?.dataset.cam; if (!a) return; e.stopPropagation(); if (a === 'back') cancel(); else again?.(); }; box.addEventListener('click', tap);
  // النصيحة ما تتبدل أسرع من نص ثانية، حتى الواحد يلحق يقراها
  const on = (x) => { if (over) return; art.show(x); cam.dataset.step = x.step; dark = !!x.dark; wrap.classList.toggle('lit', dark); const now = performance.now(), t = HINT[x.hint ?? (x.want != null ? 'want' : x.step)]; if (p.textContent !== t && (now - held > 550 || x.step !== was)) { held = now; say(t); } if (x.step !== was) { if (was && x.step !== 'front') buzz(12); was = x.step; } if (x.got && x.got.length !== on.n) { on.n = x.got.length; if (on.n) buzz(6); } };
  const work = async () => {
    for (;;) {
      re.hidden = true; cam.classList.remove('off'); was = null; art.clear(); bar(0); h.textContent = title; q.textContent = sub; say('نجهّز الكاميرا…'); halt = new AbortController();
      try {
        const late = setTimeout(() => say('أول مرة ناخذ شوية وقت حتى نجهّز…'), 5000); let d; // الكاميرا والمحرّك والطلب سوا، حتى ما ننتظر واحد بعد واحد
        try { [, d] = await Promise.all([eye.open(video).then((c) => { if (over) c(); else off = c; }), eye.load().then(begin)]); } finally { clearTimeout(late); }
        for (let n = 1; ; n++) {
          const shots = await eye.scan(video, d.steps, { on, signal: halt.signal }), value = await send(shots); if (over) { shut(); return { ok: true, value }; }
          if (value?.again) { const x = next({ ...value, n, dark }) ?? {}; d = value; bar(x.bar ?? 0); if (x.title) h.textContent = x.title; if (x.sub !== undefined) q.textContent = x.sub; if (x.say) say(x.say); held = performance.now() + 700; was = null; art.clear(); if (x.rest) { cam.dataset.step = 'rest'; buzz(18); await Promise.race([wait(x.rest), gone]); if (over) { shut(); return { ok: false, why: 'back' }; } } continue; }
          shut(); bar(bars); cam.dataset.step = 'yes'; art.show({ step: 'yes' }); buzz(18); h.textContent = typeof yes === 'function' ? yes(value) : yes; say('تم'); q.textContent = ''; await wait(calm ? 350 : 800); return { ok: true, value };
        }
      } catch (e) {
        shut(); if (over) return { ok: false, why: 'back' }; cam.dataset.step = ''; cam.classList.add('off'); art.clear(); q.textContent = '';
        if (FINAL.includes(e.code)) return { ok: false, why: e.code, message: e.message };
        const paused = e.code === 'abort', arabic = /[\u0600-\u06ff]/.test(e.message); if (!paused) { console.warn('face:', e.code || e.name, e.message); buzz([30, 60, 30]); }
        say(paused ? 'توقفت الكاميرا' : arabic ? e.message : 'ما نزل محرّك الكاميرا. تأكد من النت وجرّب مرة ثانية', !paused); re.hidden = false; re.focus({ preventScroll: true });
        await new Promise((r) => { again = r; });
      }
    }
  };
  const r = await Promise.race([work(), gone]); over = true; halt.abort(); shut(); art.stop(); document.removeEventListener('visibilitychange', hide); box.removeEventListener('click', tap); return r;
}
/** التسجيل: مسحة، ومسحة ثانية من مكان ثاني، وبعدها تجربة دخول. add = مسحة زيادة وتجربة */
const film = (box, { io, eye, add = false, back, wrap, stop }) => {
  let rounds = 0; const need = add ? 1 : 2;
  return look(box, {
    title: add ? 'مسحة زيادة لوجهك' : 'المسحة الأولى', sub: add ? 'من مكان أو ضوء غير المرة السابقة' : 'مسحتين، وبعدها نجرّب الدخول', eye, wrap, back, stop, bars: need + 1, begin: () => { rounds = 0; return io.newStart(add); }, send: io.newFinish, yes: 'تسجّل وجهك',
    next: ({ steps }) => { rounds++; if (steps[0] !== 'circle') return { bar: need, title: 'هسه نجرّب الدخول', say: 'شوف الكاميرا عادي', sub: 'مثل ما راح تدخل كل يوم', rest: 1100 }; return rounds < need ? { bar: rounds, title: 'المسحة الثانية', say: 'غيّر مكانك شوية', sub: 'امشي خطوة، أو لف حتى يتغيّر الضوء عليك', rest: 2600 } : { bar: need, title: 'مسحة أخيرة حتى تصير أقوى', say: 'وجّه وجهك للضوء', sub: 'وقرّب شوية من الكاميرا', rest: 2600 }; },
  });
};

/** يرجّع بيانات الشخص بعد ما يدخل. إذا داخل أصلاً، يرجع على طول. swap = تبديل الموظف: الكاميرا تفتح مباشرة، والرجوع يرجّع null */
export async function enter({ min = 'cashier', title = 'دخول الكادر', io = net, eye = io.eye ?? camera, note = '', swap = false } = {}) {
  let me = await io.me().catch(() => ({ role: null })); const enough = (u) => RANK[u?.role] >= RANK[min];
  if (enough(me) && !swap) return me;
  await styled(); const seen = me.role && !swap ? me : null, face = me.face?.here && me.face.any && eye.supported();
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
      const send = async (s) => { const who = await io.finish(s); if (who.again) return who; if (!enough(who)) throw Object.assign(new Error(await wrong()), { code: 'role' }); return who; };
      const next = ({ dark }) => ({ title: 'خلّينا نشوفك مرة ثانية', say: dark ? 'وجّه وجهك للضوء' : 'قرّب شوية', sub: '' });
      paint(() => { run = look(box, { title: 'منو وياي؟', eye, wrap: root, begin: io.start, send, next, yes: hello, back: swap ? 'رجوع' : undefined }); }, 'cam');
      const r = await run; busy = false; if (r.ok) close(); else if (swap && r.why === 'back') { root.remove(); resolve(null); } else pinView(r.message);
    }

    /* الرمز */
    function pinView(er = '') {
      const sub = seen ? `أنت داخل بحساب ${seen.name}، وهذي الصفحة تحتاج حساب ${ROLE[min]}` : note || 'اكتب رمزك الخاص';
      paint(`<h1>${esc(title)}</h1><p class="en-say${er ? ' bad' : ''}" role="status">${esc(er || sub)}</p><form><div class="en-dots"><input id="en-pin" name="staff-pin" type="password" inputmode="none" maxlength="8" autocomplete="off" aria-label="رمزك الخاص"></div><div class="en-pad">${KEYS.map((n) => `<button type="button" data-k="${n}">${n}</button>`).join('')}<button type="button" data-k="C" aria-label="امسح رقم"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6-7 6-7Zm3 4.500 5 5m0-5-5 5"/></svg></button><button type="button" data-k="0">0</button><button class="go" aria-label="ادخل"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m6-6-6 6 6 6"/></svg></button></div></form>${face ? `<button type="button" class="en-b1" data-go="cam">${GLYPH}<span>ادخل ببصمة وجهك</span></button>` : ''}`, 'pin');
      const p = $('#en-pin'); p.focus({ preventScroll: true });
      p.oninput = () => { p.value = digits(p.value); };
      $('form').onsubmit = async (e) => {
        e.preventDefault(); if (busy) return; if (p.value.length < 4) { say('الرمز من 4 أرقام أو أكثر', true); return; } busy = true; box.classList.add('wait');
        try { const who = await io.pin(p.value); if (!enough(who)) throw new Error(await wrong()); busy = false; buzz(18); if (who.taught) await taught(who); after(who); } catch (x) { busy = false; box.classList.remove('wait'); p.value = ''; say(x.message, true); buzz([30, 60, 30]); if (!calm) $('.en-dots').animate([0, -9, 8, -6, 4, 0].map((n) => ({ transform: `translateX(${n}px)` })), 360); p.focus({ preventScroll: true }); }
      };
    }

    /* بعد الرمز: المالك أو المسؤول يسمح لهذا الموبايل مرة وحدة، وكل شخص يسجّل وجهه مرة وحدة */
    async function after(who) {
      const my = eye.supported() ? await io.mine().catch(() => null) : null; if (!my?.can) { close(); return; }
      if (my.here) { if ((my.face && !my.face.old) || store.get(`${my.face ? 'renew' : 'later'}.${who.role}.${who.id}`) > Date.now()) close(); else offer(who, my.face); } else if (RANK[who.role] > 1 && !store.get('mine')) ours(who); else close();
    }
    const card = (view, html, act) => {
      paint(`<div class="en-badge">${GLYPH}</div>${html}`, view); $('h1').focus({ preventScroll: true });
      box.onclick = async (e) => { const d = e.target.closest('[data-do]')?.dataset.do; if (!d || busy) return; busy = true; box.classList.add('wait'); try { await act(d); } catch (x) { say(x.message, true); } busy = false; box.classList.remove('wait'); };
    };
    /* ما عرفنا وجهه قبل شوية، ورمزه صحيح: السيرفر تعلّم شكله بهذا الضوء */
    const taught = async (who) => { paint(`<div class="en-badge ok">${GLYPH}</div><h1 tabindex="-1">${esc(hello(who))}</h1><p class="en-say" role="status">تعلّمنا وجهك بهذا الضوء. المرة الجاية خلّي وجهك قدام الكاميرا.</p>`, 'taught'); $('h1').focus({ preventScroll: true }); await wait(1900); };
    const ours = (who) => card('ours', `<h1 tabindex="-1">هذا موبايل المحل؟</h1><p class="en-say" role="status">شغّل عليه بصمة الوجه مرة وحدة، وبعدها كل موظف يسجّل وجهه بحسابه ويدخل بيه.</p><button type="button" class="en-b1 main" data-do="yes">نعم، شغّل بصمة الوجه هنا</button><div class="en-row"><button type="button" class="en-b2" data-do="no">لا، هذا جهازي الشخصي</button></div>`, async (d) => {
      if (d === 'no') { store.set('mine', 1); close(); return; } await io.phone(); offer(who);
    });
    const offer = (who, had) => card('offer', `<h1 tabindex="-1">${had ? 'جدّد بصمة وجهك' : 'سجّل بصمة وجهك'}</h1><p class="en-say" role="status">${had ? 'طوّرنا بصمة الوجه: أسرع، وتعرفك من بعيد وبالضوء القليل. جدّدها مرة وحدة.' : `المرة الجاية تدخل لحساب ${esc(who.role === 'owner' ? ROLE.owner : who.name)} بنظرة، بدون رمز.`}</p>${PROMISE}<button type="button" class="en-b1 main" data-do="on">${had ? 'موافق، جدّدها' : 'موافق، سجّل وجهي'}</button><div class="en-row"><button type="button" class="en-b2" data-do="later">مو هسه</button></div>`, async (d) => {
      if (d === 'later') { store.set(`${had ? 'renew' : 'later'}.${who.role}.${who.id}`, Date.now() + (had ? 2 : 14) * 864e5); close(); return; }
      let run; paint(() => { run = film(box, { io, eye, wrap: root, back: 'مو هسه' }); }, 'cam');
      const r = await run; if (r.ok || r.why === 'back') close(); else { offer(who, had); say(r.message, true); }
    });

    root.addEventListener('click', (e) => {
      e.stopPropagation(); /* الصفحة اللي وراه ما إلها علاقة بهذي الضغطات */ const b = e.target.closest('button'); if (!b) return; const p = $('#en-pin');
      if (b.dataset.go === 'cam') camView(); else if (b.dataset.go === 'pin') pinView();
      else if (b.dataset.k && p) { buzz(8); p.value = b.dataset.k === 'C' ? p.value.slice(0, -1) : (p.value + b.dataset.k).slice(0, 8); say(''); if (!PHONE) p.focus({ preventScroll: true }); }
    });
    if (swap && face) camView(); else if (face && !seen) faceView(); else pinView();
  });
}

/** خروج، حتى يدخل الشخص اللي بعده */
export async function leave(io = net) { await io.out().catch(() => {}); location.reload(); }

/* ───── حسابي: بصمة وجهي، وموبايلات المحل ───── */
const POWER = { 1: 'متوسطة', 2: 'قوية', 3: 'قوية جداً' };
const when = (s) => { const d = new Date(s), n = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 864e5); return n <= 0 ? 'اليوم' : n === 1 ? 'البارحة' : new Intl.DateTimeFormat('ar-IQ-u-nu-latn', { day: 'numeric', month: 'long' }).format(d); };
export async function account({ io = net, eye = io.eye ?? camera } = {}) {
  await styled(); const me = await io.me(), d = document.createElement('dialog'); d.className = 'en-acc'; d.setAttribute('aria-label', 'حسابي'); document.body.append(d);
  let my = await io.mine(), err = '', sure = '', ask = '', halt = null, add = false; const $ = (s) => d.querySelector(s);
  const pin = (label) => `<form><label for="en-ap">${label}</label><div class="en-in2"><input id="en-ap" type="password" inputmode="numeric" maxlength="8" autocomplete="off"><button class="en-b1 main">تأكيد</button></div></form>`;
  const state = () => {
    if (!my.can) return '<p>أنت داخل بالرمز المشترك، وما بيه اسم شخص. اطلب من المالك رمز باسمك، وبعدها تقدر تسجّل وجهك.</p>';
    if (!eye.supported()) return '<p>هذا المتصفح ما يفتح الكاميرا. افتح الصفحة من Chrome أو Safari.</p>';
    if (ask === 'me') return pin('اكتب رمزك حتى نتأكد إنك صاحب الحساب');
    if (ask === 'phone') return pin('رمز المالك أو مسؤول المحل');
    if (!my.here) return `${my.face ? '<p class="on">وجهك مسجّل بحسابك.</p>' : ''}<p>بصمة الوجه تشتغل على موبايلات المحل المسموحة بس. المالك أو المسؤول يسمح لهذا ${DEV} برمزه، مرة وحدة.</p><button type="button" class="en-b1 main" data-a="phone">${GLYPH}<span>شغّل بصمة الوجه هنا</span></button>`;
    if (my.face) return `<p class="on">وجهك مسجّل، وتقدر تدخل بيه.</p>${my.face.old ? '<p>بصمتك من النظام القديم. جدّدها مرة وحدة: تصير أسرع، وتعرفك من بعيد وبالضوء القليل.</p>' : `<div class="en-pow"><span>قوة البصمة: <b>${POWER[my.face.power]}</b></span><i aria-hidden="true">${[1, 2, 3].map((n) => `<b${n <= my.face.power ? ' class="lit"' : ''}></b>`).join('')}</i></div>${my.face.power < 3 ? '<p>مسحة زيادة من مكان أو ضوء ثاني تقوّيها.</p>' : ''}`}<small>انسجّل ${when(my.face.at)}${my.face.usedAt ? `، وآخر دخول ${when(my.face.usedAt)}` : ''}</small>
      <button type="button" class="en-b1${my.face.old || my.face.power < 3 ? ' main' : ''}" data-a="${my.face.old ? 'on' : 'add'}">${GLYPH}<span>${my.face.old ? 'جدّد بصمة وجهي' : 'قوّيها بمسحة زيادة'}</span></button><div class="en-row">${my.face.old ? '' : '<button type="button" class="en-b2" data-a="on">سجّله من جديد</button>'}<button type="button" class="en-b2" data-a="drop">${sure === 'face' ? 'متأكد؟' : 'احذفه'}</button></div>`;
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
      try { if (was === 'phone') my = await io.phone(v); else { await io.confirm(v); my = await io.mine(); } ask = ''; if (was === 'me') { shoot(); return; } } catch (x) { err = x.message; } draw();
    };
  };
  async function shoot() {
    d.innerHTML = '<div class="en-film"></div>'; const r = await film($('.en-film'), { io, eye, wrap: d, add, back: 'رجوع', stop: (f) => { halt = f; } }); halt = null;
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
      else if (a === 'on' || a === 'add') { add = a === 'add'; if (my.fresh) shoot(); else { ask = 'me'; draw(); } }
      else if (a === 'drop') { if (twice('face')) change(() => io.drop()); }
      else if (id && twice(id)) change(() => io.dropPhone(id));
    };
  });
}
