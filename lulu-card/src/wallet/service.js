// خدمة الويب اللي يحچي وياها الآيفون (PassKit Web Service):
// تسجيل الجهاز، شنو الكروت اللي تغيّرت، تنزيل آخر نسخة، وإلغاء التسجيل.
import express from 'express';
import { config, appleConfigured, googleConfigured } from '../config.js';
import { getDb, nowIso } from '../db.js';
import { getCardById, getCardByToken, grantPermission, walletGiftPoints } from '../loyalty.js';
import { shortSig } from '../auth.js';
import { buildPass } from './pass.js';
import { heroPng } from './face.js';
import { saveUrl, whenSaved } from './google.js';
import { refreshWallets } from '../notify.js';

// Google أكّدت إن الكارت صار بمحفظة الزبون: نقاط هدية مرة وحدة، والبطاقة تتحدث بيها
whenSaved((id) => { if (walletGiftPoints(id)) refreshWallets(getCardById(id)).catch(() => {}); });

export const walletRouter = express.Router();
walletRouter.use(express.json({ limit: '50kb' }));

function sendPass(res, card) {
  const buf = buildPass(card);
  res.set({
    'Content-Type': 'application/vnd.apple.pkpass',
    'Content-Disposition': `attachment; filename="cha-i-enjoy-${card.code}.pkpass"`,
    'Last-Modified': new Date(card.updated_ms).toUTCString(),
    'Cache-Control': 'no-store',
  });
  res.send(buf);
}

// زر "إضافة إلى Apple Wallet" بصفحة الكارت
walletRouter.get('/pass/:token', (req, res) => {
  if (!appleConfigured()) return res.status(503).json({ error: 'apple_not_configured', message: 'Apple Wallet بعده مو مفعّل' });
  const card = getCardByToken(req.params.token);
  if (!card) return res.status(404).json({ error: 'not_found' });
  sendPass(res, card);
});

// زر "إضافة إلى Google Wallet" (أندرويد)
walletRouter.get('/google/:token', async (req, res, next) => {
  if (!googleConfigured()) return res.status(503).json({ error: 'google_not_configured', message: 'Google Wallet بعده مو مفعّل' });
  const card = getCardByToken(req.params.token);
  if (!card) return res.status(404).json({ error: 'not_found' });
  try { res.set('Cache-Control', 'no-store').redirect(302, await saveUrl(card)); } catch (e) { next(e); }
});

// البطاقة الكاملة اللي يسحبها Google Wallet (رابط موقّع بدل سر الكارت)
walletRouter.get('/img/:id/:sig/hero.png', (req, res) => {
  const card = getCardById(req.params.id);
  if (!card || req.params.sig !== shortSig(card.id)) return res.sendStatus(404);
  res.type('image/png').set('Cache-Control', 'public, max-age=300').send(heroPng(card));
});

// التحقق: Authorization: ApplePass <token>
function authCard(req, res) {
  if (req.params.passTypeId !== config.apple.passTypeId) { res.sendStatus(401); return null; }
  const m = String(req.get('authorization') || '').match(/^ApplePass (.+)$/);
  const card = getCardById(req.params.serial);
  if (!m || !card || card.token !== m[1]) { res.sendStatus(401); return null; }
  return card;
}

walletRouter.post('/v1/devices/:deviceId/registrations/:passTypeId/:serial', (req, res) => {
  const card = authCard(req, res); if (!card) return;
  const pushToken = String(req.body?.pushToken || '');
  if (!/^[0-9a-fA-F]{32,200}$/.test(pushToken)) return res.sendStatus(400);
  const db = getDb();
  const existing = db.prepare('SELECT push_token FROM apple_regs WHERE device_id = ? AND card_id = ?').get(req.params.deviceId, card.id);
  if (existing) {
    if (existing.push_token !== pushToken) db.prepare('UPDATE apple_regs SET push_token = ? WHERE device_id = ? AND card_id = ?').run(pushToken, req.params.deviceId, card.id);
    return res.sendStatus(200);
  }
  db.prepare('INSERT INTO apple_regs (device_id, push_token, card_id, created_at) VALUES (?, ?, ?, ?)')
    .run(req.params.deviceId, pushToken, card.id, nowIso());
  // الكارت بالمحفظة = توصله التحديثات، ويطلع على شاشة القفل لما يكون قريب من المحل
  grantPermission(card, 'notify').then(() => grantPermission(getCardById(card.id), 'location')).then(() => walletGiftPoints(card.id)).catch(() => {});
  res.sendStatus(201);
});

walletRouter.get('/v1/devices/:deviceId/registrations/:passTypeId', (req, res) => {
  if (req.params.passTypeId !== config.apple.passTypeId) return res.sendStatus(404);
  const since = Number(req.query.passesUpdatedSince || 0) || 0;
  const rows = getDb().prepare(
    'SELECT c.id, c.updated_ms FROM apple_regs r JOIN cards c ON c.id = r.card_id WHERE r.device_id = ? AND c.updated_ms > ?',
  ).all(req.params.deviceId, since);
  if (!rows.length) return res.sendStatus(204);
  res.json({ serialNumbers: rows.map((r) => r.id), lastUpdated: String(Math.max(...rows.map((r) => r.updated_ms))) });
});

walletRouter.get('/v1/passes/:passTypeId/:serial', (req, res) => {
  const card = authCard(req, res); if (!card) return;
  const ims = Date.parse(req.get('if-modified-since') || '');
  // Last-Modified بدقة الثانية، فنقارن بالثواني
  if (Number.isFinite(ims) && Math.floor(card.updated_ms / 1000) <= Math.floor(ims / 1000)) return res.sendStatus(304);
  sendPass(res, card);
});

walletRouter.delete('/v1/devices/:deviceId/registrations/:passTypeId/:serial', (req, res) => {
  const card = authCard(req, res); if (!card) return;
  getDb().prepare('DELETE FROM apple_regs WHERE device_id = ? AND card_id = ?').run(req.params.deviceId, card.id);
  res.sendStatus(200);
});

walletRouter.post('/v1/log', (req, res) => {
  const logs = Array.isArray(req.body?.logs) ? req.body.logs.slice(0, 20) : [];
  for (const l of logs) console.warn('[wallet log]', String(l).slice(0, 500));
  res.sendStatus(200);
});
