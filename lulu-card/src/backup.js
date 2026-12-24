// نسخة احتياطية كاملة لصاحب المحل: قاعدة البيانات (الكروت والأختام والنقاط والإعدادات) وصور الزبائن وقائمة Excel، بملف zip واحد.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import zlib from 'node:zlib';
import { config } from './config.js';
import { getDb, randomToken } from './db.js';
import { localParts } from './time.js';
import { VERSION } from './version.js';

const LINK_MS = 2 * 60000;
const links = new Map(); // رابط تنزيل واحد، يشتغل مرة وحدة ولدقيقتين
export function newBackupLink() {
  for (const [k, t] of links) if (t < Date.now()) links.delete(k);
  const key = randomToken(18); links.set(key, Date.now() + LINK_MS); return key;
}
export function useBackupLink(key) { const t = links.get(key); links.delete(key); return Boolean(t && t > Date.now()); }

export const backupName = () => { const p = localParts(new Date()); return `cha-i-enjoy-backup-${p.ymd}.zip`; };

const README = (n) => `نسخة احتياطية من كارت الوفاء – CHA i ENJOY
الإصدار: ${VERSION.version}
وقت النسخة: ${new Date().toISOString()}

lulu-card.db   كل شي: الزبائن، الأختام، النقاط، الأكواب، الرسائل، الإعدادات
photos/        صور الزبائن (${n} ملف)
customers.csv  قائمة الزبائن لبرنامج Excel

للاسترجاع: يوقف السيرفر، ينحط lulu-card.db ومجلد photos بمجلد البيانات (DATA_DIR، بـ Railway هو /data)، وينشال أي ملف lulu-card.db-wal و lulu-card.db-shm قديم، ويشتغل السيرفر.

مهم: هذا الملف بيه أرقام الزبائن ومفاتيح التطبيق. احفظوه بمكان خاص ولا ترسلوه لأحد.
`;

// zip بدون ضغط (الصور مضغوطة أصلاً)، يطلع ملف بعد ملف حتى ما ياكل الذاكرة
export async function writeZip(out, entries) {
  const write = (b) => new Promise((res, rej) => {
    if (out.destroyed) { rej(new Error('closed')); return; }
    if (out.write(b)) { res(); return; }
    const done = () => { out.off('drain', ok); out.off('close', bad); }; const ok = () => { done(); res(); }; const bad = () => { done(); rej(new Error('closed')); };
    out.once('drain', ok); out.once('close', bad); // سدّ الصفحة بنص التنزيل
  });
  const d = new Date(); const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1); const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  const central = []; let at = 0;
  for await (const { name, data } of entries) {
    const n = Buffer.from(name, 'utf8'); const crc = zlib.crc32(data) >>> 0;
    const meta = Buffer.alloc(26); meta.writeUInt16LE(20, 0); meta.writeUInt16LE(0x0800, 2); meta.writeUInt16LE(0, 4); meta.writeUInt16LE(time, 6); meta.writeUInt16LE(date, 8);
    meta.writeUInt32LE(crc, 10); meta.writeUInt32LE(data.length, 14); meta.writeUInt32LE(data.length, 18); meta.writeUInt16LE(n.length, 22);
    await write(Buffer.concat([Buffer.from('PK\x03\x04', 'latin1'), meta, n])); await write(data);
    const tail = Buffer.alloc(14); tail.writeUInt32LE(at, 10);
    central.push(Buffer.concat([Buffer.from('PK\x01\x02', 'latin1'), Buffer.from([20, 0]), meta, tail.subarray(0, 14), n]));
    at += 30 + n.length + data.length;
  }
  const dir = Buffer.concat(central); const end = Buffer.alloc(22); end.write('PK\x05\x06', 0, 'latin1');
  end.writeUInt16LE(central.length, 8); end.writeUInt16LE(central.length, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(at, 16);
  await write(dir); await write(end);
}

export async function sendBackup(out, csv) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lulu-backup-')); const file = path.join(tmp, 'lulu-card.db');
  try {
    getDb().prepare('VACUUM INTO ?').run(file); // نسخة سليمة حتى لو الكاشير يختم بنفس اللحظة
    const dir = path.join(config.dataDir, 'photos'); const photos = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => fs.statSync(path.join(dir, f)).isFile()) : [];
    await writeZip(out, (function* files() {
      yield { name: 'README.txt', data: Buffer.from(README(photos.length)) };
      yield { name: 'lulu-card.db', data: fs.readFileSync(file) };
      yield { name: 'customers.csv', data: Buffer.from(csv) };
      for (const f of photos) { let data; try { data = fs.readFileSync(path.join(dir, f)); } catch { continue; } yield { name: `photos/${f}`, data }; } // انحذفت بنفس اللحظة
    }()));
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
