// Service worker لكارت لولو: يستلم الإشعارات ويفتح الكارت لما ينضغط الإشعار.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = { body: event.data && event.data.text() }; }
  const title = data.title || 'كارت لولو';
  const options = {
    body: data.body || '',
    icon: '/icons/icon-192.png',
    badge: '/icons/badge-96.png',
    lang: 'ar',
    dir: 'rtl',
    data: { url: data.url || '/', kind: data.kind || '' },
  };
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
  event.waitUntil(self.registration.showNotification(title, options));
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
