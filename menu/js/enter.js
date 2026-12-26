// دخول الكادر: شاشة وحدة للطلبات والأختام ولوحة المالك (كارت الوفاء يستعملها هم من /menu/js/enter.js).
// الرمز دائماً شغّال. وبعده كل شخص يربط وجهه أو بصمته بحسابه من موبايله، وثاني مرة يدخل بلمسة.
// الوجه والبصمة ما يطلعون من الموبايل: الموبايل يوقّع بمفتاح محفوظ عنده، والسيرفر يعرف منو صاحب المفتاح (lulu-card/src/passkeys.js).

const RANK = { cashier: 1, manager: 2, owner: 3 }, ROLE = { cashier: 'كاشير', manager: 'مسؤول المحل', owner: 'المالك' };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, wait = (ms) => new Promise((r) => setTimeout(r, ms));
const PHONE = /iPhone|iPad|Android/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1), DEV = PHONE ? 'الموبايل' : 'الجهاز';

/* ───── السيرفر ───── */
async function call(path, method = 'GET', body) {
  let r; try { r = await fetch(`/api/staff${path}`, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' }); } catch { throw Object.assign(new Error('ماكو اتصال. تأكد من النت وجرّب مرة ثانية'), { code: 'offline' }); }
  const d = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(d.message || 'صار خطأ، جرّب مرة ثانية'), { code: d.error }); return d;
}
const net = {
  me: () => call('/me'), pin: (pin) => call('/login', 'POST', { pin }), out: () => call('/logout', 'POST', {}),
  start: () => call('/passkey/start', 'POST', {}), finish: (response) => call('/passkey', 'POST', { response }),
  mine: () => call('/passkeys'), confirm: (pin) => call('/passkeys/confirm', 'POST', { pin }),
  newStart: () => call('/passkeys/start', 'POST', {}), newFinish: (response) => call('/passkeys', 'POST', { response, touch: PHONE }), drop: (id) => call(`/passkeys/${encodeURIComponent(id)}`, 'DELETE'),
};

/* ───── الموبايل: يطلب الوجه أو البصمة ───── */
const un = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)), en = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const pack = (c, response) => ({ id: c.id, rawId: en(c.rawId), type: c.type, authenticatorAttachment: c.authenticatorAttachment ?? undefined, clientExtensionResults: c.getClientExtensionResults(), response });
const device = {
  api: () => !!window.PublicKeyCredential && !!navigator.credentials,
  /** أكو قفل شاشة بوجه أو بصمة مفعّل؟ */
  ready: async () => device.api() && PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable().catch(() => false),
  async get(o, only) {
    const c = await navigator.credentials.get({ publicKey: { ...o, challenge: un(o.challenge), allowCredentials: only ? [{ type: 'public-key', id: un(only), transports: ['internal'] }] : [] } }), r = c.response;
    return pack(c, { clientDataJSON: en(r.clientDataJSON), authenticatorData: en(r.authenticatorData), signature: en(r.signature), userHandle: r.userHandle ? en(r.userHandle) : undefined });
  },
  async create(o) {
    const c = await navigator.credentials.create({ publicKey: { ...o, challenge: un(o.challenge), user: { ...o.user, id: un(o.user.id) }, excludeCredentials: (o.excludeCredentials ?? []).map((x) => ({ ...x, id: un(x.id) })) } }), r = c.response;
    return pack(c, { clientDataJSON: en(r.clientDataJSON), attestationObject: en(r.attestationObject), transports: r.getTransports?.() ?? [] });
  },
  /** المفتاح انشال من السيرفر: ينشال من الموبايل هم (المتصفحات الجديدة) */
  forget: (id) => { try { window.PublicKeyCredential?.signalUnknownCredential?.({ rpId: location.hostname, credentialId: id })?.catch?.(() => {}); } catch { /* متصفح قديم */ } },
};

/* ───── هذا الجهاز يتذكر آخر شخص (الاسم بس، بدون أي رمز) ───── */
const store = { get: (k) => { try { return JSON.parse(localStorage.getItem(`chai.staff.${k}`)); } catch { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(`chai.staff.${k}`) : localStorage.setItem(`chai.staff.${k}`, JSON.stringify(v)); } catch { /* تصفح خاص */ } } };
const known = () => store.get('who'), same = (a, b) => !!a && !!b && a.role === b.role && a.id === b.id;
const remember = (u, cred) => store.set('who', { id: u.id, role: u.role, name: u.name, cred });
const buzz = (x) => { if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(x); };
const hello = (u) => (u.role === 'owner' ? 'هلا بصاحب المحل' : `هلا ${u.name}`);

/* ───── الشكل ───── */
const GLYPH = `<svg class="en-g" viewBox="0 0 48 48" aria-hidden="true"><g class="br"><path d="M5 14v-4a5 5 0 0 1 5-5h4M34 5h4a5 5 0 0 1 5 5v4M43 34v4a5 5 0 0 1-5 5h-4M14 43h-4a5 5 0 0 1-5-5v-4"/></g><g class="fc"><path d="M17.5 18v3.2M30.5 18v3.2M24.6 18.5v6.7c0 1.1-.7 1.7-1.9 1.7M17.8 31.2c3.6 3 8.8 3 12.4 0"/></g><g class="fp"><path d="M13.6 27.5c.7-1.6 1-3 1-5.300C14.600 16.800 18.600 13 24 13s9.400 3.800 9.400 9.200c0 2.700-.2 5-.7 7.200M18.300 33.500c.9-2.900 1.400-6.300 1.400-10.700 0-2.900 1.700-4.900 4.300-4.900s4.300 2 4.300 4.900c0 5-.6 8.900-1.900 12.500M24 22.800c0 5-.5 8.700-1.900 12.300"/></g><path class="ok" d="m14.500 24.800 6.600 6.700 12.700-14.200"/></svg>`;
const KEYS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const pinPad = (id = 'en-pin') => `<div class="en-dots"><input id="${id}" name="staff-pin" type="password" inputmode="none" maxlength="8" autocomplete="off" aria-label="رمزك الخاص"></div>`;
let css; const styled = () => (css ??= new Promise((ok) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../css/enter.css', import.meta.url); l.onload = l.onerror = ok; document.head.append(l); setTimeout(ok, 2500); }));
const digits = (s) => s.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\D/g, '');

/** يرجّع بيانات الشخص بعد ما يدخل. إذا داخل أصلاً، يرجع على طول */
export async function enter({ min = 'cashier', title = 'دخول الكادر', io = net, dev = io.device ?? device, note = '' } = {}) {
  let me = await io.me().catch(() => ({ role: null })); const enough = (u) => RANK[u?.role] >= RANK[min];
  if (enough(me)) return me;
  await styled(); const seen = me.role ? me : null, bio = dev.api() && me.bio === true;
  const root = document.createElement('section'); root.className = 'en'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-labelledby', 'en-t');
  const art = (f) => new URL(`../img/b/${f}.webp`, import.meta.url).href;
  root.innerHTML = `<div class="en-ph" role="img" aria-label="CHA i ENJOY 茶乙己"><picture><source media="(min-aspect-ratio:1/1)" srcset="${art('corner_w')}"><img src="${art('corner_p')}" alt=""></picture></div><div class="en-sh"><div class="en-in"></div></div>`;
  document.body.append(root); const sheet = root.querySelector('.en-sh'), box = root.querySelector('.en-in'), $ = (s) => box.querySelector(s);
  const paint = (html, view) => { const h = sheet.offsetHeight; root.dataset.at = view; box.innerHTML = html; if (h && !calm && innerWidth < innerHeight) sheet.animate([{ height: `${h}px` }, { height: `${sheet.offsetHeight}px` }], { duration: 420, easing: 'cubic-bezier(.22,1,.36,1)' }); };
  const say = (t, bad) => { const p = $('.en-say'); if (!p) return; p.textContent = t; p.classList.toggle('bad', !!bad); };

  return new Promise((resolve) => {
    let opts, busy = false, timer;
    const fetchOpts = () => { clearTimeout(timer); opts = io.start().then((d) => d.options).catch((er) => ({ er })); timer = setTimeout(fetchOpts, 4 * 60000); };
    const close = async () => { clearTimeout(timer); me = await io.me().catch(() => me); root.classList.add('bye'); if (!calm) await wait(380); root.remove(); resolve(me); };
    const wrong = async () => { await io.out().catch(() => {}); return `هذا الحساب ما يفتح هذي الصفحة. ادخل بحساب ${ROLE[min]}`; };

    /* الوجه أو البصمة */
    function bioView(auto) {
      const k = known(); fetchOpts();
      paint(`<h1 id="en-t" tabindex="-1">${esc(hello(k))}</h1><button type="button" class="en-scan" aria-label="ادخل بالوجه أو البصمة"><i></i>${GLYPH}</button><p class="en-say" role="status">المس وادخل بالوجه أو البصمة</p><div class="en-row"><button type="button" class="en-b2" data-go="pin">ادخل بالرمز</button><button type="button" class="en-b2" data-go="other">${k.role === 'owner' ? 'حساب ثاني' : `مو ${esc(k.name)}؟`}</button></div>`, 'bio');
      $('#en-t').focus({ preventScroll: true }); if (auto) scan(k.cred, true);
    }
    async function scan(only, auto) {
      if (busy) return; busy = true; root.classList.add('scan'); say(PHONE ? 'شوف الموبايل أو حط إصبعك' : 'كمّل من نافذة الجهاز'); let res;
      const o = await opts; if (o.er) { busy = false; root.classList.remove('scan'); say(o.er.message, true); fetchOpts(); return; }
      try { res = await dev.get(o, only); } catch (e) { busy = false; root.classList.remove('scan'); fetchOpts(); say(auto ? 'المس وادخل بالوجه أو البصمة' : 'ما كملت. جرّب مرة ثانية، أو ادخل برمزك', !auto); return; }
      try { const who = await io.finish(res); if (!enough(who)) throw new Error(await wrong()); remember(who, res.id); root.classList.replace('scan', 'done'); $('#en-t').textContent = hello(who); say('تم الدخول'); buzz(18); await wait(calm ? 300 : 750); close(); } catch (e) {
        busy = false; root.classList.remove('scan'); if (e.code === 'unknown') { dev.forget(res.id); if (known()?.cred === res.id) store.set('who', null); }
        if (e.code === 'unknown' || e.code === 'stopped') pinView(e.message); else { fetchOpts(); say(e.message, true); }
      }
    }

    /* الرمز */
    function pinView(er = '') {
      const sub = seen ? `أنت داخل بحساب ${seen.name}، وهذي الصفحة تحتاج حساب ${ROLE[min]}` : note || 'اكتب رمزك الخاص';
      if (bio) fetchOpts();
      paint(`<h1 id="en-t">${esc(title)}</h1><p class="en-say${er ? ' bad' : ''}" role="status">${esc(er || sub)}</p><form>${pinPad()}<div class="en-pad">${KEYS.map((n) => `<button type="button" data-k="${n}">${n}</button>`).join('')}<button type="button" data-k="C" aria-label="امسح رقم"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6-7 6-7Zm3 4.500 5 5m0-5-5 5"/></svg></button><button type="button" data-k="0">0</button><button class="go" aria-label="ادخل"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m6-6-6 6 6 6"/></svg></button></div></form>${bio ? `<button type="button" class="en-b1" data-go="scan">${GLYPH}<span>ادخل بالوجه أو البصمة</span></button>` : ''}`, 'pin');
      const p = $('#en-pin'); p.focus({ preventScroll: true });
      p.oninput = () => { p.value = digits(p.value); };
      $('form').onsubmit = async (e) => {
        e.preventDefault(); if (busy) return; if (p.value.length < 4) { say('الرمز من 4 أرقام أو أكثر', true); return; } busy = true; box.classList.add('wait');
        try { const who = await io.pin(p.value); if (!enough(who)) throw new Error(await wrong()); busy = false; box.classList.remove('wait'); buzz(18); after(who); } catch (x) { busy = false; box.classList.remove('wait'); p.value = ''; say(x.message, true); buzz([30, 60, 30]); if (!calm) $('.en-dots').animate([0, -9, 8, -6, 4, 0].map((x) => ({ transform: `translateX(${x}px)` })), 360); p.focus({ preventScroll: true }); }
      };
    }

    /* بعد الرمز: نعرض عليه يربط وجهه أو بصمته، مرة وحدة */
    async function after(who) {
      me = await io.me().catch(() => me); const k = known(); let my = null;
      if (bio && !store.get('shared') && !(store.get('later') > Date.now())) my = await io.mine().catch(() => null);
      const here = same(k, who) && my?.devices.some((d) => d.id === k.cred); if (my?.can && !here && await dev.ready()) offer(who); else close();
    }
    function offer(who) {
      let next = io.newStart().then((d) => d.options).catch((er) => ({ er }));
      paint(`<div class="en-badge">${GLYPH}</div><h1 id="en-t" tabindex="-1">ادخل المرة الجاية بلمسة</h1><p class="en-say" role="status">نربط وجهك أو بصمتك بحساب ${esc(who.role === 'owner' ? ROLE.owner : who.name)}، على هذا ${DEV} بس.</p><ul class="en-ul"><li>وجهك وبصمتك يبقون داخل ${DEV}، وما يوصلون للموقع.</li><li>أي وجه أو بصمة محفوظة بهذا ${DEV} تفتح حسابك، ففعّله على جهازك الشخصي بس.</li><li>رمزك يبقى شغّال دائماً.</li></ul><button type="button" class="en-b1 main" data-do="on">فعّله، هذا ${DEV} إلي</button><div class="en-row"><button type="button" class="en-b2" data-do="shared">هذا جهاز المحل</button><button type="button" class="en-b2" data-do="later">مو هسه</button></div>`, 'offer');
      $('#en-t').focus({ preventScroll: true });
      box.onclick = async (e) => {
        const d = e.target.closest('[data-do]')?.dataset.do; if (!d || busy) return;
        if (d === 'shared') { store.set('shared', 1); close(); return; } if (d === 'later') { store.set('later', Date.now() + 7 * 864e5); close(); return; }
        busy = true; box.classList.add('wait'); const r = await link(io, dev, who, await next); busy = false; box.classList.remove('wait');
        if (r.ok) { root.classList.add('done'); paint(`<div class="en-badge">${GLYPH}</div><h1 id="en-t" tabindex="-1">تفعّل</h1><p class="en-say" role="status">المرة الجاية ادخل بالوجه أو البصمة.</p>`, 'fin'); $('#en-t').focus({ preventScroll: true }); await wait(1300); close(); } else { say(r.message, true); next = io.newStart().then((x) => x.options).catch((er) => ({ er })); }
      };
    }

    root.addEventListener('click', (e) => {
      e.stopPropagation(); /* الصفحة اللي وراه ما إلها علاقة بهذي الضغطات */ const b = e.target.closest('button'); if (!b) return; const p = $('#en-pin');
      if (b.matches('.en-scan')) scan(known()?.cred); else if (b.dataset.go === 'scan') { if (known()?.cred) bioView(true); else scan(); } else if (b.dataset.go) { if (b.dataset.go === 'other') store.set('who', null); pinView(); }
      else if (b.dataset.k && p) { buzz(8); p.value = b.dataset.k === 'C' ? p.value.slice(0, -1) : (p.value + b.dataset.k).slice(0, 8); say(''); if (!PHONE) p.focus({ preventScroll: true }); }
    });
    let left = false; try { left = sessionStorage.getItem('chai.staff.left'); sessionStorage.removeItem('chai.staff.left'); } catch { /* تصفح خاص */ }
    if (bio && known()?.cred && !seen) bioView(!left && document.visibilityState === 'visible'); else pinView();
  });
}

/** يربط هذا الجهاز بحساب الشخص. الخيارات تنجاب قبل الضغطة، لأن الآيفون يريد الطلب بنفس لحظة اللمس */
async function link(io, dev, who, options) {
  if (options.er) return { message: options.er.message };
  let res; try { res = await dev.create(options); } catch (e) {
    if (e?.name === 'InvalidStateError') { remember(who, options.excludeCredentials?.[0]?.id); return { ok: true }; }
    return { message: 'ما كملت. جرّب مرة ثانية، أو فعّله بعدين من حسابك' };
  }
  try { const r = await io.newFinish(res); remember(who, res.id); store.set('shared', null); return { ok: true, ...r }; } catch (e) { dev.forget(res.id); return { message: e.message }; }
}

/** خروج: المرة الجاية ما نطلب الوجه وحدنا */
export async function leave(io = net) { try { sessionStorage.setItem('chai.staff.left', '1'); } catch { /* تصفح خاص */ } await io.out().catch(() => {}); location.reload(); }

/* ───── حسابي: أجهزتي، وتفعيل الوجه أو البصمة ───── */
const when = (s) => { const d = new Date(s), n = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 864e5); return n <= 0 ? 'اليوم' : n === 1 ? 'البارحة' : new Intl.DateTimeFormat('ar-IQ-u-nu-latn', { day: 'numeric', month: 'long' }).format(d); };
export async function account({ io = net, dev = io.device ?? device } = {}) {
  await styled(); const me = await io.me(), d = document.createElement('dialog'); d.className = 'en-acc'; d.setAttribute('aria-labelledby', 'en-at'); document.body.append(d);
  let my, ready, err = '', sure = '', next, ask = false; const $ = (s) => d.querySelector(s);
  const load = async () => { [my, ready] = await Promise.all([io.mine(), dev.ready()]); };
  const here = () => { const k = known(); return same(k, me) ? my.devices.find((x) => x.id === k.cred) : null; };
  const state = () => {
    if (me.bio !== true) return `<p>الوجه والبصمة يشتغلون من العنوان الرسمي بس.</p><a class="en-b1 main" href="${esc(me.bio)}${esc(location.pathname)}">افتح ${esc(new URL(me.bio).host)}</a>`;
    if (!my.can) return '<p>أنت داخل بالرمز المشترك، وما بيه اسم شخص. اطلب من المالك رمز باسمك، وبعدها تقدر تربط وجهك أو بصمتك.</p>';
    if (here()) return `<p class="on">مفعّل على هذا ${DEV}. تقدر تدخل بلمسة.</p>`;
    if (!ready) return `<p>${dev.api() ? `شغّل قفل الشاشة بالوجه أو البصمة من إعدادات ${DEV}، وارجع هنا.` : 'هذا المتصفح ما يدعم الوجه والبصمة. افتح الصفحة من Safari أو Chrome.'}</p>`;
    if (ask) return `<form><label for="en-ap">اكتب رمزك حتى نتأكد إنك صاحب الحساب</label><div class="en-in2"><input id="en-ap" type="password" inputmode="numeric" maxlength="8" autocomplete="off"><button class="en-b1 main">تأكيد</button></div></form>`;
    return `<p>أي وجه أو بصمة محفوظة بهذا ${DEV} تفتح حسابك، ففعّله على جهازك الشخصي بس.</p><button type="button" class="en-b1 main" data-a="on">${GLYPH}<span>فعّله على هذا ${DEV}</span></button>`;
  };
  const draw = () => {
    const h = here(); d.innerHTML = `<div><header><div><h2 id="en-at" tabindex="-1">${esc(me.role === 'owner' ? 'حساب المالك' : me.name)}</h2><p>${me.role === 'owner' ? 'كل الصلاحيات' : esc(ROLE[me.role])}</p></div><button type="button" class="en-x" data-a="x" aria-label="سد"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></header>
      <section><h3>الدخول بالوجه أو البصمة</h3>${state()}<p class="bad" role="alert">${esc(err)}</p></section>
      ${my.devices.length ? `<section><h3>الأجهزة المربوطة بحسابك</h3><ul>${my.devices.map((x) => `<li><span><b>${esc(x.device)}${x === h ? ` <em>هذا ${DEV}</em>` : ''}</b><small>انربط ${when(x.at)}${x.usedAt ? `، وآخر دخول ${when(x.usedAt)}` : ''}</small></span><button type="button" class="en-b2" data-del="${esc(x.id)}">${sure === x.id ? 'متأكد؟' : 'شيله'}</button></li>`).join('')}</ul><p class="tip">ضاع موبايلك؟ شيله من هنا${me.role === 'owner' ? '' : '، وخبّر المالك حتى يغيّر رمزك'}.</p></section>` : ''}
      <button type="button" class="en-b2 out" data-a="out">خروج من الحساب</button></div>`;
    if (ready && my.can && my.fresh && !h && me.bio === true) next ??= io.newStart().then((x) => x.options).catch((er) => ({ er }));
    const f = $('form'); if (f) { $('#en-ap').focus(); f.onsubmit = async (e) => { e.preventDefault(); err = ''; try { await io.confirm(digits($('#en-ap').value)); ask = false; next = null; await load(); } catch (x) { err = x.message; } draw(); }; }
  };
  await load(); draw(); d.showModal(); $('#en-at').focus();
  return new Promise((done) => {
    d.onclose = () => { d.remove(); done(); };
    d.onclick = async (e) => {
      e.stopPropagation(); if (e.target === d) { d.close(); return; } const b = e.target.closest('button'); if (!b) return; const a = b.dataset.a; err = '';
      if (a === 'x') d.close(); else if (a === 'out') leave(io);
      else if (a === 'on') { if (!my.fresh) { ask = true; draw(); return; } b.disabled = true; const r = await link(io, dev, me, await next); next = null; if (!r.ok) err = r.message; await load().catch((x) => { err = x.message; }); draw(); }
      else if (b.dataset.del) { const id = b.dataset.del; if (sure !== id) { sure = id; draw(); d.querySelector(`[data-del="${CSS.escape(id)}"]`)?.focus(); return; } sure = ''; try { my = { ...my, ...(await io.drop(id)) }; dev.forget(id); if (known()?.cred === id) store.set('who', null); } catch (x) { err = x.message; } draw(); }
    };
  });
}
