// رقم الإصدار ووقت نزوله: يطلع بأسفل كل صفحة (حتى بكارت الزبون) حتى نتأكد إن النسخة الجديدة تحمّلت.
// الرقم من package.json (نرفعه ويا كل تحديث). وقت النزول ورمز الـ commit ينكتبون بملف build-info.json
// وقت البناء (Dockerfile). إذا الملف مو موجود (تشغيل على الجهاز) ناخذ وقت تشغيل السيرفر.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT } from './config.js';

const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

function buildInfo() {
  try {
    const b = JSON.parse(fs.readFileSync(path.join(ROOT, 'build-info.json'), 'utf8'));
    if (b && b.builtAt) return { builtAt: b.builtAt, commit: String(b.commit || ''), local: false };
  } catch { /* تشغيل على الجهاز */ }
  let commit = '';
  try { commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { /* بدون git */ }
  return { builtAt: new Date().toISOString(), commit, local: true };
}

const b = buildInfo();
const commit = b.commit.slice(0, 7);

// id يتغير ويا كل نشر (حتى لو نسينا نرفع الرقم): الصفحة المفتوحة تقارنه وتعرف إن نزلت نسخة جديدة
export const VERSION = Object.freeze({
  version: pkg.version,
  builtAt: b.builtAt,
  commit,
  local: b.local,
  id: `${pkg.version}+${commit || b.builtAt}`,
});
