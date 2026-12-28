// كارت الوفاء – سيرفر CHA i ENJOY
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import express from 'express';
import { config, ROOT, MENU_DIR, appleConfigured, googleConfigured, whatsappConfigured } from './config.js';
import { openDb, getDb, getSetting } from './db.js';
import { snapshotBefore } from './snapshot.js';
import { seedStaff } from './staff.js';
import { announceRelease } from './release.js';
import { announceMenu } from './menu-news.js';
import { VERSION } from './version.js';
import { newHomeFor, siteId, cardPath, shortcutFor } from './home.js';
import { initWallets, walletStatus } from './wallet/setup.js';
import { api } from './routes/api.js';
import { alarmHttp, alarmUpgrade } from './alarm.js';
import { orders } from './routes/orders.js';
import { signin } from './routes/signin.js';
import { startOrderBell } from './orders.js';
import { walletRouter } from './wallet/service.js';
import { welcomeRouter } from './routes/welcome.js';
import { refreshSavedCards } from './wallet/refresh.js';
import { vapidKeys } from './push.js';
import { pins } from './auth.js';
import { startScheduler } from './automations.js';
import { verifyWebhook, validSignature, handleWebhook } from './whatsapp.js';

export function createApp() {
  initWallets(); // المحافظ اللي انفعّلت من لوحة صاحب المحل (إذا البيئة ما مفعّلتها)
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use((req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer', // رابط الكارت بيه سر، ما نريده يطلع لمواقع ثانية
      'Permissions-Policy': 'camera=(self), geolocation=(self)', // الموقع: حتى نذكّر الزبون لما يكون قريب من المحل
      'X-Frame-Options': 'SAMEORIGIN',
    });
    next();
  });

  // فحص الاستضافة (Railway وغيرها): السيرفر شغّال وقاعدة البيانات تجاوب
  app.get('/healthz', (req, res) => {
    try { getDb().prepare('SELECT 1').get(); res.json({ ok: true, version: VERSION.version, builtAt: VERSION.builtAt, commit: VERSION.commit }); } catch { res.status(503).json({ ok: false }); }
  });

  // card. و menu. و www. اختصارات للدومين الرسمي (تحويل مؤقت 302، حتى نكدر نغيّره بأي وقت)
  app.use((req, res, next) => { const to = shortcutFor(req); return to ? res.redirect(302, to) : next(); });

  // Webhook الواتساب (Meta): التأكيد، ورسائل الزبائن (إيقاف/تشغيل) وحالة الرسائل. الجسم الخام حتى نتأكد من التوقيع
  app.get('/wa/webhook', (req, res) => {
    const challenge = verifyWebhook(req.query);
    return challenge === null ? res.sendStatus(403) : res.type('text/plain').send(challenge);
  });
  app.post('/wa/webhook', express.raw({ type: '*/*', limit: '1mb' }), (req, res, next) => {
    const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.from('');
    if (!validSignature(raw, req.get('x-hub-signature-256'))) return res.sendStatus(401);
    let payload;
    try { payload = JSON.parse(raw.toString('utf8')); } catch { return res.sendStatus(400); }
    handleWebhook(payload).then(() => res.sendStatus(200)).catch(next);
  });

  app.use(alarmHttp); // منبّه الطلبات للموبايل الصامت
  app.use('/api', signin); // بصمة الوجه للكادر
  app.use('/api', orders); // طلبات المنيو
  app.use('/api', api);
  app.use('/wallet', walletRouter);
  app.use('/w', welcomeRouter); // بطاقة الترحيب اللي ينحط رابطها برسالة الواتساب

  // روابط قصيرة
  app.get('/c/:token', (req, res) => {
    // نخلي الخيارات الثانية (مثل ?scene= أو ?nointro=) ويا الرابط
    const q = new URLSearchParams();
    q.set('t', req.params.token);
    for (const [k, v] of Object.entries(req.query)) if (k !== 't' && typeof v === 'string' && /^[a-z]{1,12}$/.test(k)) q.set(k, v.slice(0, 40));
    res.redirect(302, `${cardPath(req)}?${q}`);
  });
  app.get(['/staff', '/cashier'], (req, res) => res.redirect(302, '/staff.html')); // حساب الكاشير: الطلبات والأختام
  // المنيو والطلبات: نفس السيرفر، حتى حساب الزبون والكاشير واحد
  if (MENU_DIR) {
    app.get('/orders', (req, res) => res.redirect(302, '/menu/cashier.html'));
    app.get('/m', (req, res) => res.redirect(302, '/menu/'));
    app.get(/^\/menu\/(test|tools|package\.json|README\.md)/, (req, res) => res.sendStatus(404));
    // الواتساب والانستا يحتاجون رابط الصورة كامل، فنحطه حسب عنوان هذا السيرفر
    const menuHtml = fs.readFileSync(path.join(MENU_DIR, 'index.html'), 'utf8').replace('content="img/share.jpg"', `content="${config.baseUrl}/menu/img/share.jpg"`).replace('<meta property="og:type"', `<meta property="og:url" content="${config.baseUrl}/menu/">\n<meta property="og:type"`);
    // رقم نسخة على كل صورة (من محتواها)، حتى التعديل يوصل لكل الموبايلات فوراً، والصور اللي ما تغيرت تبقى محفوظة وسريعة
    const list = (d) => fs.readdirSync(path.join(MENU_DIR, d), { recursive: true }).map(String).sort().map((f) => path.join(MENU_DIR, d, f)).filter((f) => fs.statSync(f).isFile());
    const hash = (dirs) => { const h = createHash('sha256'); for (const f of dirs.flatMap(list)) h.update(f.slice(MENU_DIR.length)).update(fs.readFileSync(f)); return h.digest('hex').slice(0, 10); };
    const imgRev = hash(['img']), appRev = createHash('sha256').update(imgRev + hash(['js', 'css']) + menuHtml).digest('hex').slice(0, 10);
    const menuVer = JSON.parse(fs.readFileSync(path.join(MENU_DIR, 'package.json'), 'utf8')).version; // إصدار المنيو ووقت نزوله يطلعون بآخر الصفحة
    const stamp = (s) => s.replace(/(img\/[\w/-]+\.(?:webp|png|jpg))(?=["')\s])/g, `$1?v=${imgRev}`).replace('<html ', `<html data-img="${imgRev}" data-app="${appRev}" data-ver="${menuVer}" data-built="${VERSION.builtAt}" `);
    const read = (f) => fs.readFileSync(path.join(MENU_DIR, f), 'utf8');
    for (const [urls, type, text] of [[['/menu/', '/menu/index.html'], 'html', menuHtml], [['/menu/cashier.html'], 'html', read('cashier.html')], [['/menu/css/menu.css'], 'css', read('css/menu.css')], [['/menu/css/cashier.css'], 'css', read('css/cashier.css')]]) {
      const body = stamp(text); app.get(urls, (req, res, next) => (req.path === '/menu' ? next() : res.set('Cache-Control', 'no-cache').type(type).send(body)));
    }
    // محرّك الكاميرا لبصمة الوجه: محفوظ مضغوط (2.7 ميغا بدل 13.8)، وينزل مرة وحدة على موبايل المحل
    app.get('/menu/vendor/face/vision_wasm_internal.wasm', (req, res) => res.set({ 'Content-Type': 'application/wasm', 'Content-Encoding': 'br', 'Cache-Control': req.query.v ? 'public, max-age=31536000, immutable' : 'no-cache' }).sendFile(path.join(MENU_DIR, 'vendor/face/vision_wasm_internal.wasm.br'), { cacheControl: false }));
    app.use('/menu', express.static(MENU_DIR, { setHeaders: (res, file) => res.set('Cache-Control', /\.(woff2)$/.test(file) ? 'public, max-age=604800' : /[?&]v=/.test(res.req.originalUrl) ? 'public, max-age=31536000, immutable' : 'no-cache') }));
  }
  app.get('/favicon.ico', (req, res) => res.redirect(302, '/icons/favicon-32.png'));
  app.get('/admin', (req, res) => res.redirect(302, '/admin.html'));
  app.get('/vendor/jsQR.js', (req, res) => res.sendFile(path.join(ROOT, 'node_modules/jsqr/dist/jsQR.js')));
  // منطق البرنامج المشترك (الرتب والنصوص) للمتصفح
  app.use('/shared', express.static(path.join(ROOT, 'src/shared'), { setHeaders: (res) => res.set('Cache-Control', 'no-cache') }));

  // الرابط القديم: صفحة الكارت والتسجيل تعرف وين الدومين الرسمي، وتنقل الزبون بهدوء إذا ينفع (public/js/move.js)
  app.get(['/', '/index.html', '/card.html', '/card'], (req, res, next) => {
    const to = newHomeFor(req); const has = typeof req.query.t === 'string' && req.query.t; const search = req.originalUrl.slice(req.path.length);
    // /card بدون رقم كارت: التسجيل، وإذا الكارت محفوظ بالموبايل ينفتح وحده. وويا الرقم: الكارت نفسه
    if (req.path === '/card/' || (!to && req.path === '/card.html')) return res.redirect(302, `/card${search}`);
    if (!to && req.path !== '/card') return next();
    const file = path.join(ROOT, 'public', req.path === '/card.html' || (req.path === '/card' && has) ? 'card.html' : 'index.html');
    res.set('Cache-Control', 'no-cache'); if (!to) return res.sendFile(file);
    res.type('html').send(fs.readFileSync(file, 'utf8').replace('<head>', `<head>\n<script>window.LULU_MOVE=${JSON.stringify({ to, id: siteId() })}</script>`));
  });

  app.use(express.static(path.join(ROOT, 'public'), {
    extensions: ['html'],
    setHeaders(res, file) {
      // الصفحات وملفات الكود (js/css) يتأكد منها المتصفح كل مرة (رد 304 خفيف إذا ما تغيّرت)،
      // حتى كل نسخة جديدة توصل لكل الزبائن أول ما يفتحون الكارت. الصور والخطوط تبقى مخزّنة.
      if (/\.(html|js|mjs|css|webmanifest|json)$/.test(file)) res.set('Cache-Control', 'no-cache');
      else res.set('Cache-Control', 'public, max-age=86400');
    },
  }));

  app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
    console.error(err);
    res.status(500).json({ error: 'server', message: 'صار خطأ بالسيرفر، جرّبوا مرة ثانية' });
  });
  return app;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(ROOT, 'src/server.js')) {
  const snap = snapshotBefore(VERSION.version); // قبل ما يتغير أي شي بالقاعدة
  openDb();
  if (snap) console.log(`[snapshot] نسخة من بيانات ${snap.customers} زبون قبل الإصدار ${VERSION.version}: ${snap.file}`);
  seedStaff();
  vapidKeys();
  startOrderBell();
  const had = { staff: getSetting('staff_pin'), owner: getSetting('owner_pin') }; const p = pins();
  // الرمز ينطبع أول مرة ينولد بيها بس، حتى ما يبقى مكشوف بسجل السيرفر بكل تشغيل
  const shown = (env, name, old, pin) => (env ? `(من ${name})` : old ? '(محفوظ، ما ينطبع)' : pin);
  const server = createApp().listen(config.port, () => {
    console.log(`كارت الوفاء شغّال على ${config.baseUrl} (port ${config.port}) · الإصدار ${VERSION.version} · ${VERSION.builtAt}${VERSION.commit ? ` · ${VERSION.commit}` : ''}`);
    console.log(`  رمز الكاشير: ${shown(config.staffPin, 'STAFF_PIN', had.staff, p.cashier)}   رمز صاحب المحل: ${shown(config.ownerPin, 'OWNER_PIN', had.owner, p.owner)}`);
    const ws = walletStatus(); const from = (x) => (x.source === 'env' ? ' (من المتغيرات)' : x.source === 'dashboard' ? ' (من لوحة التحكم)' : '');
    console.log(`  Apple Wallet: ${appleConfigured() ? `مفعّل${from(ws.apple)}` : 'مو مفعّل (لوحة التحكم ← 📲 المحافظ)'}   Google Wallet: ${googleConfigured() ? `مفعّل${from(ws.google)}` : 'مو مفعّل'}   واتساب المحل: ${whatsappConfigured() ? 'مربوط' : 'مو مربوط'}   تحويل الصورة: ${config.falKey ? 'مفعّل' : 'مو مفعّل'}`);
  });
  server.on('upgrade', alarmUpgrade);
  startScheduler();
  // بطاقات المحفظة المحفوظة قبل تاخذ الشكل الجديد (بعد ما يخلص الإقلاع بشوية)
  setTimeout(() => refreshSavedCards().then((r) => (r.google || r.apple) && console.log(`[wallet] الشكل الجديد وصل: Google ${r.google} · Apple ${r.apple}`)).catch((e) => console.warn('[wallet] refresh', e.message)), 15000).unref();
  const tellNews = (announce, what) => announce().then((r) => {
    if (r.wait) setTimeout(tellNews, Math.min(r.wait + 1000, 30 * 60 * 1000), announce, what).unref();
    else if (r.sent) console.log(`[release] ${what} انرسل لـ ${r.audience} زبون، ووصل لـ ${r.delivered}`);
  }).catch((e) => console.warn('[release]', e.message));
  tellNews(announceRelease, 'إشعار التحديث');
  tellNews(announceMenu, 'إشعار المنيو');
}
