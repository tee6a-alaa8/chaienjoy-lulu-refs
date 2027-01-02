// Service worker لكارت لولو: يستلم الإشعارات ويفتح الكارت لما ينضغط الإشعار.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

// ---------- الشخصية تلوّح جوّه الإشعار (أندرويد) ----------
// المتصفح يعرض أول لقطة بس من الصورة المتحركة، فنبدّل صورة نفس الإشعار لقطة ورا لقطة بلا صوت ولا اهتزاز (نفس الـ tag وبدون renotify).
// تتحرك سواء نزل الإشعار من أعلى الشاشة أو على شاشة القفل المضوّية، وتوگف على أحلى لقطة. الآيفون ما يعرض صورة بالإشعار أصلاً، فيوصله مثل ما هو.
// كروم يحسب كل تبديلة إشعار، ويوگّف إشعارات الموقع اللي يوصّل معدل 4 أو أكثر باليوم لواحد ما يفتحه. فعدنا حصة أسبوعية، واللي تخلص حصته توصله الصورة ثابتة.
const WAVE_MS = 400; const WEEK = 7 * 86400000; const STILL = ['stamp', 'points', 'reward', 'rankup', 'league'];
const canWave = () => /Android/.test(navigator.userAgent) && /Chrome\//.test(navigator.userAgent) && !navigator.connection?.saveData;
const note = async (k, v) => { try { const c = await caches.open('lulu-push'); if (v !== undefined) { await c.put(`/__${k}`, new Response(JSON.stringify(v))); return v; } const r = await c.match(`/__${k}`); return r ? await r.json() : null; } catch { return null; } };
async function waveFrames(shown) { // شنو اللقطات المسموحة هسة: الزبون اللي يفتح كارته إله تلويحتين، والغايب تلويحة وحدة
  const now = Date.now(); const opened = (await note('open')) || 0; const active = now - opened < 5 * 86400000;
  const log = ((await note('log')) || []).filter(([t]) => now - t < WEEK); const used = log.reduce((a, [, n]) => a + n, 0);
  let list = shown ? (active ? [2, 3, 4, 5, 2, 3, 4, 5, 1] : [2, 3, 4, 5, 1]) : []; if (used + 1 + list.length > (active ? 45 : 14)) list = [];
  await note('log', [...log, [now, 1 + list.length]]); return list;
}
async function wave(title, options, host, frames) {
  const url = (n, i = '') => `/img/push/${host}-${i}${n}.webp`; const all = [...new Set(frames)].flatMap((n) => [url(n), url(n, 'i')]);
  // كل اللقطات لازم تكون جاهزة قبل ما نبدي، حتى ما تتقطع بنص التلويحة
  const ok = await Promise.race([Promise.all(all.map((u) => fetch(u, { cache: 'force-cache' }).then((r) => r.ok && r.blob()))).then((a) => a.every(Boolean)), new Promise((r) => setTimeout(r, 4000, false))]).catch(() => false);
  if (!ok) return;
  for (const n of frames) {
    await new Promise((r) => setTimeout(r, WAVE_MS));
    if (!(await self.registration.getNotifications({ tag: options.tag })).length) return; // فتحه أو مسحه: ما نرجعه
    await self.registration.showNotification(title, { ...options, renotify: false, icon: url(n, 'i'), ...(options.image ? { image: url(n) } : {}) });
  }
}

self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = { body: event.data && event.data.text() }; }
  const title = data.title || 'كارت الوفاء · CHA i ENJOY';
  const options = {
    body: data.body || '',
    icon: data.icon || '/icons/icon-192.png',
    badge: '/icons/badge-96.png',
    lang: 'ar',
    dir: 'rtl',
    data: { url: data.url || '/', kind: data.kind || '' },
  };
  // صورة الشخصية تطلع كبيرة بالأندرويد
  if (data.image) options.image = data.image;
  if (data.action) options.actions = [{ action: 'open', title: data.action }];
  // إشعارات الأختام تحل محل بعض (حتى ما تتكدس)
  if (data.kind === 'stamp' || data.kind === 'reward') { options.tag = 'stamp'; options.renotify = true; }
  // رسالة جديدة لصاحب المحل أو الكاشير: صوت واهتزاز، وتبقى على الشاشة لحد ما ينضغط عليها
  if (data.sound) {
    options.silent = false;
    options.vibrate = [220, 90, 220, 90, 420];
    options.requireInteraction = true;
    options.tag = data.tag || 'staff-msg';
    options.renotify = true;
  } else {
    options.vibrate = [120, 60, 120];
  }
  // حالة طلب الزبون من المنيو: آخر حالة تحل محل اللي قبلها
  if (data.kind === 'order') { options.tag = data.tag || 'order'; options.renotify = true; options.silent = false; options.vibrate = [160, 80, 160, 80, 300]; }
  // تحديث جديد للتطبيق: الإشعار يفتح الكارت ويطلع بانر «شنو الجديد»
  if (data.kind === 'update') { options.tag = 'app-update'; options.renotify = true; }
  // (الختم والنقاط والرتبة إلهم احتفالهم داخل الكارت، فما تنزل إلهم شخصية فوقه)
  // الزبون فاتح كارته بهاللحظة: الشخصية تنزلله من أعلى الشاشة متحركة (hello.js)، والإشعار يوصل بلا صوت حتى ما يتكرر
  event.waitUntil((async () => {
    const seen = data.host && !['stamp', 'points', 'reward', 'rankup'].includes(data.kind) ? (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter((c) => c.visibilityState === 'visible' && /^\/(card|c\/)/.test(new URL(c.url).pathname)) : [];
    if (seen.length) { options.silent = true; delete options.vibrate; options.renotify = false; options.tag ||= 'hello'; }
    const live = data.host && !data.sound && !seen.length && !STILL.includes(data.kind) && canWave();
    if (live) { options.tag ||= `lulu-${Date.now()}`; options.timestamp = Date.now(); }
    await self.registration.showNotification(title, options);
    if (canWave()) { const frames = await waveFrames(live); if (frames.length) await wave(title, options, data.host, frames).catch(() => {}); }
    for (const c of seen) c.postMessage({ type: 'hello', kind: data.kind, host: data.host, body: data.body, tag: options.tag });
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const to = new URL(event.notification.data?.url || '/', self.location.origin);
  if (/^\/c\//.test(to.pathname)) to.searchParams.set('n', '1'); // جاي من إشعار: يشوف الموضوع مباشرة بدون الدخولية
  const url = to.href;
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    // الصفحة نفسها مفتوحة: نرجعلها مثل ما هي بدون ما نعيد تحميلها
    const same = all.find((c) => new URL(c.url).pathname === new URL(url).pathname);
    if (same && !new URL(url).search) return same.focus();
    // طلب جديد وصفحة الطلبات مو مفتوحة: نفتحها بصفحة وحدها، وما نلمس صفحة الأختام
    if (event.notification.data?.kind === 'staff-order') return self.clients.openWindow(url);
    for (const c of all) {
      if (c.url.startsWith(self.location.origin)) { await c.navigate(url).catch(() => {}); return c.focus(); }
    }
    return self.clients.openWindow(url);
  })());
});
