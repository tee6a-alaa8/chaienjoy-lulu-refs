// كارت الوفاء – سيرفر CHA i ENJOY
import path from 'node:path';
import express from 'express';
import { config, ROOT, appleConfigured, googleConfigured } from './config.js';
import { openDb } from './db.js';
import { api } from './routes/api.js';
import { walletRouter } from './wallet/service.js';
import { vapidKeys } from './push.js';
import { pins } from './auth.js';
import { startScheduler } from './automations.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use((req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer', // رابط الكارت بيه سر، ما نريده يطلع لمواقع ثانية
      'Permissions-Policy': 'camera=(self), geolocation=()',
      'X-Frame-Options': 'SAMEORIGIN',
    });
    next();
  });

  app.use('/api', api);
  app.use('/wallet', walletRouter);

  // روابط قصيرة
  app.get('/c/:token', (req, res) => res.redirect(302, `/card.html?t=${encodeURIComponent(req.params.token)}`));
  app.get('/staff', (req, res) => res.redirect(302, '/staff.html'));
  app.get('/admin', (req, res) => res.redirect(302, '/admin.html'));
  app.get('/vendor/jsQR.js', (req, res) => res.sendFile(path.join(ROOT, 'node_modules/jsqr/dist/jsQR.js')));
  // منطق البرنامج المشترك (الرتب والنصوص) للمتصفح
  app.use('/shared', express.static(path.join(ROOT, 'src/shared'), { setHeaders: (res) => res.set('Cache-Control', 'no-cache') }));

  app.use(express.static(path.join(ROOT, 'public'), {
    extensions: ['html'],
    setHeaders(res, file) {
      if (file.endsWith('sw.js')) res.set('Cache-Control', 'no-cache');
      else if (file.endsWith('.html')) res.set('Cache-Control', 'no-cache');
      else res.set('Cache-Control', 'public, max-age=3600');
    },
  }));

  app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
    console.error(err);
    res.status(500).json({ error: 'server', message: 'صار خطأ بالسيرفر، جرّب مرة ثانية' });
  });
  return app;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(ROOT, 'src/server.js')) {
  openDb();
  vapidKeys();
  const p = pins();
  createApp().listen(config.port, () => {
    console.log(`كارت الوفاء شغّال على ${config.baseUrl} (port ${config.port})`);
    console.log(`  رمز الكاشير: ${config.staffPin ? '(من STAFF_PIN)' : p.cashier}   رمز صاحب المحل: ${config.ownerPin ? '(من OWNER_PIN)' : p.owner}`);
    console.log(`  Apple Wallet: ${appleConfigured() ? 'مفعّل' : 'مو مفعّل (شوف README)'}   Google Wallet: ${googleConfigured() ? 'مفعّل' : 'مو مفعّل'}   تحويل الصورة: ${config.falKey ? 'مفعّل' : 'مو مفعّل'}`);
  });
  startScheduler();
}
