// نسخة من قاعدة البيانات قبل أول تشغيل لكل إصدار جديد، بنفس القرص (DATA_DIR/backups).
// إذا التحديث بيه مشكلة، نرجع لها وما يضيع ختم. وهي غير النسخة الكاملة اللي ينزّلها المالك من اللوحة.
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { config } from './config.js';

const KEEP = 3;
const count = (file) => { const d = new DatabaseSync(file, { readOnly: true }); try { return d.prepare('SELECT COUNT(*) n FROM cards').get().n; } finally { d.close(); } };

/** يرجع مسار النسخة الجديدة، أو null إذا ما احتجنا (نفس الإصدار، أو قاعدة جديدة فارغة) */
export function snapshotBefore(version, dir = config.dataDir) {
  const live = path.join(dir, 'lulu-card.db'), out = path.join(dir, 'backups'), file = path.join(out, `before-${version}.db`), tmp = `${file}.part`;
  if (!fs.existsSync(live) || fs.existsSync(file)) return null;
  try {
    const n = count(live); if (!n) return null;
    fs.mkdirSync(out, { recursive: true }); fs.rmSync(tmp, { force: true });
    const d = new DatabaseSync(live); try { d.prepare('VACUUM INTO ?').run(tmp); } finally { d.close(); }
    if (count(tmp) !== n) throw new Error('النسخة ناقصة');
    fs.renameSync(tmp, file);
    const old = fs.readdirSync(out).filter((f) => /^before-.+\.db$/.test(f)).map((f) => path.join(out, f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs).slice(KEEP);
    for (const f of old) fs.rmSync(f, { force: true });
    return { file, customers: n };
  } catch (e) { fs.rmSync(tmp, { force: true }); console.warn('[snapshot]', e.message); return null; } // المحل ما يوكف بسبب نسخة احتياطية
}
