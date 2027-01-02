// خريطة البرمجة (docs/code-map.md) تبقى صحيحة: كل ملف كود مكتوب بيها، وكل ملف مكتوب بيها موجود
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MAP = fs.readFileSync(path.join(ROOT, 'docs/code-map.md'), 'utf8');
// كل قسم وملفاته: حتى ملف باسم متكرر (kitchen.js) ينحسب بمكانه هو
const section = (title) => { const i = MAP.indexOf(title); assert.ok(i >= 0, `القسم «${title}» مو موجود`); const level = title.match(/^#+/)[0].length; const rest = MAP.slice(i + title.length); const end = rest.search(new RegExp(`\\n#{1,${level}} `)); return end < 0 ? rest : rest.slice(0, end); };
const names = (text) => new Set([...text.matchAll(/`([\w-]+\.js)`/g)].map((m) => m[1]));
const js = (dir) => fs.readdirSync(path.join(ROOT, dir)).filter((f) => f.endsWith('.js'));

const PLACES = [['src', '## السيرفر `src/`', /\n### /], ['src/routes', '### الواجهات `src/routes/`'], ['src/wallet', '### المحافظ `src/wallet/`'], ['src/shared', '### المشترك `src/shared/`'], ['public/js', '## الموبايل `public/js/`']];
for (const [dir, title, cut] of PLACES) {
  test(`الخريطة مطابقة لـ ${dir}`, () => {
    const text = section(title); const listed = names(cut ? text.slice(0, text.search(cut)) : text); const real = js(dir);
    assert.deepEqual(real.filter((f) => !listed.has(f)), [], 'ملفات موجودة وما مكتوبة بالخريطة');
    assert.deepEqual([...listed].filter((f) => !real.includes(f) && f !== 'sw.js'), [], 'ملفات مكتوبة بالخريطة وما موجودة');
  });
}

test('كل الملفات اللي يذكرها جدول «أريد أغيّر» والقواعد موجودة', () => {
  const paths = [...MAP.matchAll(/`((?:src|public|demo|test|docs|menu)\/[\w/.-]+\.(?:js|md|html))`/g)].map((m) => m[1]);
  assert.ok(paths.length > 20);
  for (const p of new Set(paths)) assert.ok(fs.existsSync(path.join(ROOT, p.startsWith('menu/') ? '..' : '', p)), p);
});

test('ما أكو ملف كود ما يستعمله أحد', () => {
  const all = ['src', 'src/routes', 'src/wallet', 'src/shared', 'public/js'].flatMap((d) => js(d).map((f) => `${d}/${f}`));
  const text = [...all, ...fs.readdirSync(path.join(ROOT, 'public')).filter((f) => /\.(html|js)$/.test(f)).map((f) => `public/${f}`)].map((f) => [f, fs.readFileSync(path.join(ROOT, f), 'utf8')]);
  const unused = all.filter((f) => f !== 'src/server.js' && !text.some(([k, t]) => k !== f && t.includes(`/${path.basename(f)}`)));
  assert.deepEqual(unused, []);
});
