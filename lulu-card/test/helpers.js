// تهيئة بيئة اختبار معزولة: قاعدة بيانات بالذاكرة + شهادات Apple تجريبية (موقّعة ذاتياً).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

export function makeTestCerts() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lulu-certs-'));
  const run = (...a) => execFileSync('openssl', a, { cwd: dir, stdio: 'ignore' });
  run('req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', 'wwdr.key', '-out', 'wwdr.pem', '-days', '2', '-subj', '/CN=Test WWDR');
  run('req', '-newkey', 'rsa:2048', '-nodes', '-keyout', 'signer.key', '-out', 'signer.csr', '-subj', '/CN=pass.test.lulu');
  run('x509', '-req', '-in', 'signer.csr', '-CA', 'wwdr.pem', '-CAkey', 'wwdr.key', '-CAcreateserial', '-out', 'signer.pem', '-days', '2');
  return dir;
}

export async function setup({ apple = false } = {}) {
  process.env.BASE_URL = 'https://lulu.test';
  process.env.STAFF_PIN = '111111';
  process.env.OWNER_PIN = '999999';
  process.env.SESSION_SECRET = 'test-secret';
  process.env.AUTOMATIONS = 'off';
  process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'lulu-data-')); // الصور بمجلد مؤقت
  if (apple) {
    const dir = makeTestCerts();
    process.env.APPLE_PASS_TYPE_ID = 'pass.test.lulu';
    process.env.APPLE_TEAM_ID = 'TEAM123456';
    process.env.APPLE_CERT_PATH = path.join(dir, 'signer.pem');
    process.env.APPLE_KEY_PATH = path.join(dir, 'signer.key');
    process.env.APPLE_WWDR_PATH = path.join(dir, 'wwdr.pem');
  }
  const db = await import('../src/db.js');
  db.openDb(':memory:');
  // نقاط الزيارة تعتمد على الساعة والأيام: نطفيها بالاختبارات العامة (إلها اختبارات خاصة)
  db.setSetting('points_values', { ...db.DEFAULT_SETTINGS.points_values, quiet: 0, streak: 0 });
  // شرط الإشعارات والموقع إله اختبار خاص (perms.test.js)؛ بالباقي الكروت ما فعّلت شي
  db.setSetting('require_perms', false);
  return db;
}

// يرجّع وقت آخر ختم للماضي حتى نتجاوز حماية "الختم المكرر"
export function ageLastStamp(db, cardId, seconds = 120) {
  db.getDb().prepare("UPDATE events SET at = ? WHERE card_id = ? AND type = 'stamp'")
    .run(new Date(Date.now() - seconds * 1000).toISOString(), cardId);
}

// بيانات تسجيل صحيحة (كل مرة رقم واتساب جديد)
let seq = 0;
export function person(o = {}) {
  seq += 1;
  return { name: 'زبونة', phone: `0770${String(seq).padStart(7, '0')}`, gender: 'f', consent: true, ...o };
}

// صورة صغيرة PNG كـ data URL للاختبارات
export async function tinyPng(w = 40, h = 30) {
  const { PNG } = (await import('pngjs')).default;
  const png = new PNG({ width: w, height: h });
  for (let i = 0; i < w * h; i++) png.data.set([200, (i * 7) % 255, 80, 255], i * 4);
  return `data:image/png;base64,${PNG.sync.write(png).toString('base64')}`;
}
