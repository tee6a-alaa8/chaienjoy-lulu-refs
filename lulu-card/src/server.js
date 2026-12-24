// كارت الوفاء – سيرفر CHA i ENJOY
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { config, ROOT, MENU_DIR, appleConfigured, googleConfigured, whatsappConfigured } from './config.js';
import { openDb, getDb } from './db.js';
import { seedStaff } from './staff.js';
import { announceRelease } from './release.js';
import { VERSION } from './version.js';
import { newHomeFor, siteId } from './home.js';
import { initWallets, walletStatus } from './wallet/setup.js';
import { api } from './routes/api.js';
import { orders } from './routes/orders.js';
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
    res.redirect(302, `/card.html?${q}`);
  });
  app.get(['/staff', '/cashier'], (req, res) => res.redirect(302, '/staff.html')); // حساب الكاشير: الطلبات والأختام
  // المنيو والطلبات: نفس السيرفر، حتى حساب الزبون والكاشير واحد
  if (MENU_DIR) {
    app.get('/orders', (req, res) => res.redirect(302, '/menu/cashier.html'));
    app.get('/m', (req, res) => res.redirect(302, '/menu/'));
    app.get(/^\/menu\/(test|tools|package\.json|README\.md)/, (req, res) => res.sendStatus(404));
    // الواتساب والانستا يحتاجون رابط الصورة كامل، فنحطه حسب عنوان هذا السيرفر
    const menuHtml = fs.readFileSync(path.join(MENU_DIR, 'index.html'), 'utf8').replace('content="img/share.jpg"', `content="${config.baseUrl}/menu/img/share.jpg"`).replace('<meta property="og:type"', `<meta property="og:url" content="${config.baseUrl}/menu/">\n<meta property="og:type"`);
    app.get(['/menu/', '/menu/index.html'], (req, res, next) => (req.path === '/menu' ? next() : res.set('Cache-Control', 'no-cache').type('html').send(menuHtml)));
    app.use('/menu', express.static(MENU_DIR, { setHeaders: (res, file) => res.set('Cache-Control', /\.(html|js|css)$/.test(file) ? 'no-cache' : 'public, max-age=604800') }));
  }
  app.get('/admin', (req, res) => res.redirect(302, '/admin.html'));
  app.get('/vendor/jsQR.js', (req, res) => res.sendFile(path.join(ROOT, 'node_modules/jsqr/dist/jsQR.js')));
  // منطق البرنامج المشترك (الرتب والنصوص) للمتصفح
  app.use('/shared', express.static(path.join(ROOT, 'src/shared'), { setHeaders: (res) => res.set('Cache-Control', 'no-cache') }));

  // الرابط القديم: صفحة الكارت والتسجيل تعرف وين الدومين الرسمي، وتنقل الزبون بهدوء إذا ينفع (public/js/move.js)
  app.get(['/', '/index.html', '/card.html', '/card'], (req, res, next) => {
    const to = newHomeFor(req); if (!to) return next();
    const html = fs.readFileSync(path.join(ROOT, 'public', req.path.startsWith('/card') ? 'card.html' : 'index.html'), 'utf8');
    res.set('Cache-Control', 'no-cache').type('html').send(html.replace('<head>', `<head>\n<script>window.LULU_MOVE=${JSON.stringify({ to, id: siteId() })}</script>`));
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
  openDb();
  seedStaff();
  vapidKeys();
  startOrderBell();
  const p = pins();
  createApp().listen(config.port, () => {
    console.log(`كارت الوفاء شغّال على ${config.baseUrl} (port ${config.port}) · الإصدار ${VERSION.version} · ${VERSION.builtAt}${VERSION.commit ? ` · ${VERSION.commit}` : ''}`);
    console.log(`  رمز الكاشير: ${config.staffPin ? '(من STAFF_PIN)' : p.cashier}   رمز صاحب المحل: ${config.ownerPin ? '(من OWNER_PIN)' : p.owner}`);
    const ws = walletStatus(); const from = (x) => (x.source === 'env' ? ' (من المتغيرات)' : x.source === 'dashboard' ? ' (من لوحة التحكم)' : '');
    console.log(`  Apple Wallet: ${appleConfigured() ? `مفعّل${from(ws.apple)}` : 'مو مفعّل (لوحة التحكم ← 📲 المحافظ)'}   Google Wallet: ${googleConfigured() ? `مفعّل${from(ws.google)}` : 'مو مفعّل'}   واتساب المحل: ${whatsappConfigured() ? 'مربوط' : 'مو مربوط'}   تحويل الصورة: ${config.falKey ? 'مفعّل' : 'مو مفعّل'}`);
  });
  startScheduler();
  // بطاقات المحفظة المحفوظة قبل تاخذ الشكل الجديد (بعد ما يخلص الإقلاع بشوية)
  setTimeout(() => refreshSavedCards().then((r) => (r.google || r.apple) && console.log(`[wallet] الشكل الجديد وصل: Google ${r.google} · Apple ${r.apple}`)).catch((e) => console.warn('[wallet] refresh', e.message)), 15000).unref();
  announceRelease().then((r) => r.sent && console.log(`[release] إشعار التحديث انرسل لـ ${r.audience} زبون`)).catch((e) => console.warn('[release]', e.message));
}
