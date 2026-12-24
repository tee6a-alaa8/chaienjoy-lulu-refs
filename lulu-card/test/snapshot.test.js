// قبل كل إصدار جديد تنحفظ نسخة من البيانات، حتى نكدر نرجع
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { snapshotBefore } from '../src/snapshot.js';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lulu-snap-'));
const names = () => fs.readdirSync(path.join(dir, 'backups')).sort();

test('one copy before each new version, complete, and only the last three are kept', () => {
  assert.equal(snapshotBefore('1.0.0', dir), null); // ماكو قاعدة بعد
  const d = new DatabaseSync(path.join(dir, 'lulu-card.db')); d.exec('PRAGMA journal_mode = WAL; CREATE TABLE cards (id INTEGER, stamps INTEGER)');
  assert.equal(snapshotBefore('1.0.0', dir), null); // قاعدة فارغة
  d.exec('INSERT INTO cards VALUES (1, 7), (2, 9)'); // بعدها بملف WAL، ولازم تطلع بالنسخة
  const s = snapshotBefore('1.1.0', dir); assert.equal(s.customers, 2);
  assert.equal(snapshotBefore('1.1.0', dir), null); // نفس الإصدار: مرة وحدة
  d.exec('UPDATE cards SET stamps = 0'); d.close();
  const c = new DatabaseSync(s.file, { readOnly: true }); assert.deepEqual(c.prepare('SELECT stamps FROM cards ORDER BY id').all().map((x) => x.stamps), [7, 9]); assert.equal(c.prepare('PRAGMA integrity_check').get().integrity_check, 'ok'); c.close();
  for (const [i, v] of ['1.2.0', '1.3.0', '1.4.0'].entries()) { const f = snapshotBefore(v, dir).file; fs.utimesSync(f, new Date(), new Date(Date.now() + (i + 1) * 1000)); }
  assert.deepEqual(names(), ['before-1.2.0.db', 'before-1.3.0.db', 'before-1.4.0.db']);
});

test('a damaged file never stops the shop from opening', () => {
  const bad = fs.mkdtempSync(path.join(os.tmpdir(), 'lulu-snap-')); fs.writeFileSync(path.join(bad, 'lulu-card.db'), 'not a database');
  assert.equal(snapshotBefore('2.0.0', bad), null);
  assert.ok(!fs.existsSync(path.join(bad, 'backups', 'before-2.0.0.db')));
});
