// تنبيه Apple إن الكارت تغيّر: الآيفون يسحب النسخة الجديدة من سيرفرنا،
// وإذا تغيّر حقل "آخر خبر" يطلع إشعار بنصه (changeMessage).
// إشعارات Wallet تستخدم شهادة Pass Type ID نفسها، والـ payload فارغ.
import http2 from 'node:http2';
import { config, appleConfigured } from '../config.js';
import { getDb } from '../db.js';

let session = null;
let transport = null; // للاختبارات فقط

export function setApnsTransportForTests(fn) { transport = fn; }

// بعد ما تتغير الشهادة من لوحة التحكم: نسكّر الاتصال القديم حتى الجاي يستخدم الشهادة الجديدة
export function resetApnsSession() {
  try { session?.close(); } catch { /* ignore */ }
  session = null;
}

function getSession() {
  if (session && !session.closed && !session.destroyed) return session;
  session = http2.connect(config.apple.apnsHost, {
    cert: config.apple.signerCert,
    key: config.apple.signerKey,
    passphrase: config.apple.signerKeyPassphrase,
  });
  session.on('error', (e) => { console.warn('[apns] session error', e.message); session = null; });
  session.on('goaway', () => { session = null; });
  session.unref();
  return session;
}

function sendOne(pushToken) {
  return new Promise((resolve) => {
    let status = 0; let body = '';
    const req = getSession().request({
      ':method': 'POST',
      ':path': `/3/device/${pushToken}`,
      'apns-topic': config.apple.passTypeId,
      'apns-push-type': 'background',
      'apns-priority': '5',
      'content-type': 'application/json',
    });
    req.setEncoding('utf8');
    req.setTimeout(10000, () => { req.close(); resolve({ status: 0, body: 'timeout' }); });
    req.on('response', (h) => { status = h[':status']; });
    req.on('data', (d) => { body += d; });
    req.on('end', () => resolve({ status, body }));
    req.on('error', (e) => resolve({ status: 0, body: e.message }));
    req.end('{}');
  });
}

export async function pushPassUpdate(cardId) {
  if (!transport && !appleConfigured()) return 0;
  const db = getDb();
  const tokens = [...new Set(db.prepare('SELECT push_token FROM apple_regs WHERE card_id = ?').all(cardId).map((r) => r.push_token))];
  let ok = 0;
  for (const token of tokens) {
    const res = await (transport || sendOne)(token);
    if (res.status === 200) ok++;
    else if (res.status === 410 || (res.status === 400 && /BadDeviceToken/.test(res.body))) {
      db.prepare('DELETE FROM apple_regs WHERE push_token = ?').run(token);
    } else console.warn('[apns]', res.status, res.body);
  }
  return ok;
}

// الكارت بمحفظة آيفون واحد على الأقل (Apple تسجل الجهاز عدنا أول ما ينضاف)
export const appleSaved = (cardId) => Boolean(getDb().prepare('SELECT 1 FROM apple_regs WHERE card_id = ?').get(cardId));
