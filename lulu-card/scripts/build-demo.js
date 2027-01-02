// يبني نسخة تجريبية تشتغل بالمتصفح بدون سيرفر (dist-demo/): نفس الصفحات، والـ API من demo/engine.js.
// التشغيل: npm run demo
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import * as esbuild from 'esbuild';
import { DEFAULT_SETTINGS } from '../src/db.js';
import { BRAND } from '../src/config.js';
import { VERSION } from '../src/version.js';
import { ITEMS } from '../../menu/js/data.js';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const pub = path.join(root, 'public');
const out = path.join(root, 'dist-demo');
const menuDir = path.resolve(root, '../menu');
const menuVer = JSON.parse(fs.readFileSync(path.join(menuDir, 'package.json'), 'utf8')).version;
const LIVE_MENU = 'https://chaienjoy-lulu-refs-production.up.railway.app/menu/'; // بالتجربة المنيو نسخة وياها، بس بطاقة الاتصال لازم بيها الرابط الحقيقي
const read = (p) => fs.readFileSync(p, 'utf8');

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'js'), { recursive: true });

// 1) بيانات تجريبية: نشغّل scripts/seed-demo.js بقاعدة مؤقتة ونحولها لـ JSON
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lulu-demo-'));
execFileSync(process.execPath, ['--disable-warning=ExperimentalWarning', 'scripts/seed-demo.js'], {
  cwd: root, env: { ...process.env, DATA_DIR: tmp, AUTOMATIONS: 'off' }, stdio: 'inherit',
});
const db = new DatabaseSync(path.join(tmp, 'lulu-card.db'));
const now = Date.now();
const ago = (iso) => (iso ? Math.max(0, now - Date.parse(iso)) : null);
const inWallet = (i) => i % 5 === 0 || i % 5 === 2;
const seed = {
  brand: { ...BRAND, menuUrl: 'menu.html' },
  settings: {
    ...DEFAULT_SETTINGS,
    ...Object.fromEntries(db.prepare('SELECT key, value FROM settings').all().map(({ key, value }) => [key, JSON.parse(value)])),
  },
  cards: db.prepare('SELECT * FROM cards ORDER BY rowid').all().map((c, i) => {
    const { last_visit_at: lv, created_at: ca, offer_at: oa, notice_at: na, tier_at: ta, consent_at: cs, updated_ms: um, ...rest } = c;
    return {
      ...rest, last_visit_ago: ago(lv), created_ago: ago(ca), offer_ago: ago(oa), notice_text: null, notice_ago: null,
      tier_at: ta, consent_at: cs, wallet: inWallet(i), push: !inWallet(i) && i % 4 === 1,
    };
  }),
  events: db.prepare('SELECT card_id, type, amount, staff, at FROM events ORDER BY id').all()
    .map((e) => ({ card_id: e.card_id, type: e.type, amount: e.amount, staff: e.staff, ago: ago(e.at) })),
  messages: db.prepare('SELECT kind, body, segment, audience, delivered, at FROM messages ORDER BY id').all()
    .map((m) => ({ kind: m.kind, body: m.body, segment: m.segment, audience: m.audience, delivered: m.delivered, ago: ago(m.at) })),
  waMessages: db.prepare('SELECT card_id, kind, body, variant, mode, status, error, at FROM wa_messages ORDER BY id').all()
    .map((m) => ({ card_id: m.card_id, kind: m.kind, body: m.body, variant: m.variant, mode: m.mode, status: m.status, error: m.error, ago: ago(m.at) })),
  feedback: db.prepare('SELECT card_id, kind, audience, body, status, reply, done_by, at, done_at FROM feedback ORDER BY id').all()
    .map(({ at: a, done_at: d, ...f }) => ({ ...f, ago: ago(a), done_ago: ago(d) })),
};
db.close();
fs.rmSync(tmp, { recursive: true, force: true });

// الصفحات تستورد /shared/program.js (بالسيرفر ينخدم من src/shared): هنا ينحط داخل الحزمة
const sharedPlugin = {
  name: 'shared',
  setup(build) { build.onResolve({ filter: /^\/shared\// }, (args) => ({ path: path.join(root, 'src', args.path) })); build.onResolve({ filter: /^\/menu\/js\// }, (args) => ({ path: path.join(menuDir, args.path.slice(6)) })); },
};

// الصور والأصوات. صفحة التجربة تتحمل 512 ملف، فالملفات اللي يطلبها الكود بس (مو الـ HTML) تنلزق ورا بعض بملفات أقل،
// والبديل (mock.js) يقص كل وحدة من مكانها: [الملف، البداية، الطول]
for (const dir of ['img', 'icons', 'snd', 'clips']) fs.cpSync(path.join(pub, dir), path.join(out, dir), { recursive: true });
for (const f of ['icon-512.png', 'maskable-512.png', 'wallet-logo.png', 'wallet-wide.png']) fs.rmSync(path.join(out, 'icons', f)); // للتنصيب والمحفظة بس، التجربة ما تطلبها
fs.rmSync(path.join(out, 'img/push'), { recursive: true }); // صور إشعار الموبايل الحقيقي، والتجربة إشعارها مرسوم بالصفحة
const PACK = {};
function pack(target, files) {
  const parts = []; let at = 0;
  for (const f of files) { const b = fs.readFileSync(path.join(out, f)); PACK[f] = [target, at, b.length]; parts.push(b); at += b.length; fs.rmSync(path.join(out, f)); }
  fs.writeFileSync(path.join(out, target), Buffer.concat(parts));
}
const inDir = (dir, re) => fs.readdirSync(path.join(out, dir)).filter((f) => re.test(f)).sort().map((f) => `${dir}/${f}`);
pack('snd/all.mp3', inDir('snd', /\.mp3$/));
// الشخصيات من رتبة 1 لـ 4 تنطلب من محرك الحركة بس، فصورتها تنزل ويا خرائطها بملف واحد (رتبة 0 والكريسمس يستعملها الـ HTML هم)
const maps = (m) => [...(/\/(?!luna|bunduq)[a-z]+-[1-4]\.m\.webp$/.test(m) ? [m.replace('.m.webp', '.webp')] : []), m, m.replace('.m.webp', '.d.webp')].filter((f) => fs.existsSync(path.join(out, f)));
for (const m of inDir('img/live', /^(?!luna|bunduq)[a-z]+-2\.m\.webp$/)) pack(m.replace('2.m.webp', '234.maps.webp'), ['-2.', '-3.', '-4.'].map((n) => m.replace('-2.', n)).filter((f) => fs.existsSync(path.join(out, f))).flatMap(maps)); // الرتب العالية سوة (عدد ملفات التجربة محدود)
for (const m of inDir('img/live', /\.m\.webp$/)) pack(m.replace('.m.webp', '.maps.webp'), maps(m));
// أفلام العائلة: كل شخصية بملف واحد (الصورة الأولى وحركاتها الأربعة)
for (const p of inDir('clips/family', /\.webp$/)) { const k = path.basename(p, '.webp'); pack(`clips/family/${k}.mp4`, [`clips/family/${k}-idle.mp4`, p, ...['wave', 'talk', 'joy'].map((n) => `clips/family/${k}-${n}.mp4`).filter((f) => fs.existsSync(path.join(out, f)))]); }
for (const [name, re] of [['bits', /^bit-/], ['pours', /^(pour|sauce)-/], ['top', /^(g|e|hc)-|^(lid|film|clid|cpaper|print)\.webp$/]]) pack(`img/kitchen/all-${name}.webp`, inDir('img/kitchen', re)); // الصحون والأباريق يطلبها الـ HTML، فتبقى ملفات
const fills = inDir('img/kitchen', /^f-/); for (let i = 0; i < fills.length; i += 7) pack(`img/kitchen/fill-${i / 7}.webp`, fills.slice(i, i + 7));
// أفلام لونا وبندق: الحركة الهادية للاثنين بملف (تنزل أول شي)، وحركات كل واحد بملف
for (const [name, re] of [['idle', /-idle\.mp4$/], ['luna-moves', /^luna-(?!idle|moves).*\.mp4$/], ['bunduq-moves', /^bunduq-(?!idle|moves).*\.mp4$/]]) pack(`clips/pets/${name}.mp4`, inDir('clips/pets', re));

// كلام الطلب الجديد عند الكاشير والمالك (mock.js يگول لـ say.js وين مكانه)
fs.mkdirSync(path.join(out, 'menu/snd'), { recursive: true }); fs.copyFileSync(path.join(menuDir, 'snd/orders.mp3'), path.join(out, 'menu/snd/orders.mp3'));

// صور المنيو: كل ثمن أكواب متجاورة ويا كتابتهم بملف واحد (المنيو يجهّز الجيران سوة)، والصغار والمكونات والسوائل كل مجموعة بملف
const MENU_SKIP = /^(share\.jpg|b\/orders-|tables(\/|$))/; // كروت الطاولات للطباعة، مو للتجربة
fs.cpSync(path.join(menuDir, 'img'), path.join(out, 'menu/img'), { recursive: true, filter: (p) => !MENU_SKIP.test(path.relative(path.join(menuDir, 'img'), p)) });
const has = (f) => fs.existsSync(path.join(out, f));
const CUPS = 8; for (let i = 0; i < ITEMS.length; i += CUPS) pack(`menu/img/cups-${i / CUPS}.webp`, ITEMS.slice(i, i + CUPS).flatMap(({ id }) => [`menu/img/c/${id}.webp`, `menu/img/k/${id}.webp`]).filter(has));
pack('menu/img/thumbs.webp', inDir('menu/img/t', /\.webp$/)); pack('menu/img/fruit.webp', [...inDir('menu/img/i/f', /\.webp$/), 'menu/img/p/squad.webp']); pack('menu/img/liquid.webp', inDir('menu/img/l', /\.webp$/));
pack('menu/img/flavours.webp', inDir('menu/img/c', /\.webp$/)); // نكهات الحلويات اللي مو أصناف وحدها
const sharp = inDir('menu/img/h', /\.webp$/); for (let i = 0; i < sharp.length; i += 20) pack(`menu/img/sharp-${i / 20}.webp`, sharp.slice(i, i + 20)); // الأكواب بالدقة العالية (تنطلب وقت التقريب بس)
const cakes = inDir('menu/img/m', /\.bin$/); for (let i = 0; i < cakes.length; i += 9) pack(`menu/img/cakes-${i / 9}.bin`, cakes.slice(i, i + 9).flatMap((f) => [f, f.replace('.bin', '.webp')]).filter(has)); // المجسّم وصورته سوة
pack('menu/img/bits.webp', inDir('menu/img/i', /^(?!th\.).*\.webp$/)); // th تستعملها الألوان (CSS)

// 2) المحرك + البديل عن fetch
const buildMock = (dir, isPublic) => esbuild.build({
  entryPoints: [path.join(root, 'demo/mock.js')],
  bundle: true, format: 'iife', platform: 'browser', target: 'es2020', minify: true, legalComments: 'none',
  outfile: path.join(dir, 'js/demo-mock.js'), define: { __PUBLIC__: String(isPublic), __SEED__: JSON.stringify(seed), __PACK__: JSON.stringify(PACK), __DEMO_VERSION__: JSON.stringify({ ...VERSION, id: `${VERSION.version}+demo` }) }, plugins: [sharedPlugin],
});
await buildMock(out, false);

// 3) الصور، والـ CSS مع الخطوط داخله (حتى ما تحتاج طلبات خطوط من مصدر ثاني)
fs.mkdirSync(path.join(out, 'css'));
for (const f of ['kitchen.css', 'home.css', 'shilla.css', 'league.css', 'wallet.css']) fs.copyFileSync(path.join(pub, 'css', f), path.join(out, 'css', f));
for (const f of ['kitchen.css', 'home.css', 'shilla.css', 'league.css', 'wallet.css']) if (/url\(["']?\//.test(read(path.join(pub, 'css', f)))) throw new Error(`build-demo: رابط صورة مطلق بـ ${f}، وما يفتح داخل صفحة التجربة`);
fs.writeFileSync(path.join(out, 'css/theme.css'), read(path.join(pub, 'css/theme.css'))
  .replace(/url\(\.\.\/fonts\/([^)]+)\)/g, (_, f) => `url(data:font/woff2;base64,${fs.readFileSync(path.join(pub, 'fonts', f)).toString('base64')})`));

// تبديل لازم يصير: إذا تغيّر الأصل، البناء يوگف بدل ما تطلع تجربة خربانة
function swap(code, from, to) { if (code.split(from).length !== 2) throw new Error(`build-demo: ما لگيت «${from}» مرة وحدة`); return code.replace(from, () => to); }

// المسارات المطلقة (/card.html) تصير نسبية، لأن التجربة ما تنفتح من جذر الموقع
function relativize(code) {
  return code
    .replace(/(location\.(?:href\s*=\s*|replace\())(['"`])\/\2/g, '$1$2join.html$2')
    .replace(/href=(\\?["'])\/\1/g, 'href=$1join.html$1')
    .replace(/(["'`])\/(?:menu\/cashier\.html|cashier(?=\1))/g, '$1orders.html')
    .replace(/(["'`(=])\/(card|staff|admin|poster|kitchen|shilla|league)\.html/g, '$1$2.html')
    .replace(/(["'`])\/(img|icons|css)\//g, '$1$2/');
}

// حارس: رابط مطلق يبقى بالكود ينفتح بالتجربة «not found»، فالبناء يوگف ويگول وين
function noAbsolute(name, code) {
  const bad = code.match(/.{0,50}["'`(=]\/(?:\$\{[^}]*\}\.html|(?:card|staff|admin|poster|kitchen|shilla|league|index)\.html|(?:snd|img|css|icons)\/).{0,40}/g);
  if (bad) throw new Error(`build-demo: رابط مطلق بـ ${name}:\n${bad.slice(0, 5).join('\n')}`);
  return code;
}

const MOCK = '<script src="js/demo-mock.js"></script>';
const pages = { 'index.html': 'join.html', 'card.html': 'card.html', 'staff.html': 'staff.html', 'admin.html': 'admin.html', 'poster.html': 'poster.html', 'kitchen.html': 'kitchen.html', 'shilla.html': 'shilla.html', 'league.html': 'league.html' };

for (const [src, dest] of Object.entries(pages)) {
  let html = read(path.join(pub, src));
  html = html.replace(/<script>\s*\/\/ ملف التطبيق[\s\S]*?<\/script>\s*/, '');
  html = html.replace(/<link rel="preload"[^>]*>\s*/g, '');
  const entries = [];
  html = html.replace(/<script type="module"(?: src="([^"]+)")?>([\s\S]*?)<\/script>\s*/g, (_, file, code) => {
    entries.push(file ? `import '.${file}';` : code);
    return '';
  });
  if (entries.length) {
    const result = await esbuild.build({
      stdin: { contents: entries.join('\n').replace(/from '\/js\//g, "from './js/"), resolveDir: pub, loader: 'js' },
      bundle: true, format: 'esm', target: 'es2022', write: false, legalComments: 'none', plugins: [sharedPlugin], define: { 'import.meta.url': 'location.href' }, // الصفحات هنا ملفات عادية مو modules
    });
    if (dest === 'card.html') result.text = swap(result.outputFiles[0].text, 'shopVcard(brand)', `shopVcard({ ...brand, menuUrl: ${JSON.stringify(LIVE_MENU)} })`);
    const js = `(async () => {\n${noAbsolute(dest, relativize(result.text || result.outputFiles[0].text))}\n})().catch((e) => console.error(e));\n`;
    const name = dest.replace('.html', '.js');
    fs.writeFileSync(path.join(out, 'js', name), js);
    html = html.replace('</body>', `<script src="js/${name}"></script>\n</body>`);
  }
  html = html
    .replace(/href="\/"/g, 'href="join.html"')
    .replace(/href="\/\?another=1"/g, 'href="join.html?another=1"')
    .replace(/"\/menu\/cashier\.html"/g, '"orders.html"')
    .replace(/(href|src)="\/([^"/][^"]*)"/g, '$1="$2"')
    .replace(/<meta charset="utf-8">/, `<meta charset="utf-8">\n${MOCK}`);
  fs.writeFileSync(path.join(out, dest), noAbsolute(dest, relativize(html)));
}

// المنيو وشاشة الطلبات (../menu) داخل التجربة: نفس ملفاتهم، والطلبات تروح لمحرك التجربة (demo/orders-demo.js) مو للمحل
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7#'; // mock.js يبدّلها بالصورة الملزوقة
const menuPlugin = {
  name: 'menu',
  setup(build) {
    build.onLoad({ filter: /menu\/js\/gl\.js$/ }, ({ path: p }) => {
      let c = read(p);
      c = swap(c, 'new URL(`../img/${n}.webp`, import.meta.url).href', '`menu/img/${n}.webp`'); // الصور تنطلب بـ fetch، والبديل (mock.js) يلگاها بالملفات الملزوقة
      c = swap(c, 'new URL(`../img/m/${id}.bin`, import.meta.url).href', '`menu/img/m/${id}.bin`');
      return { contents: c, loader: 'js' };
    });
    // رقم نسخة الصور للموقع الحقيقي بس. بالتجربة الاسم لازم يبقى مثل ما هو حتى نلگاه بالملفات الملزوقة
    build.onLoad({ filter: /menu\/js\/rev\.js$/ }, () => ({ contents: `export const v = (u) => u; export const fresh = () => {}; export const release = { ver: ${JSON.stringify(menuVer)}, at: new Date(${JSON.stringify(new Date().toISOString())}) };`, loader: 'js' }));
  },
};
const menuImg = (code) => code.replace(/(["'`])img\/([ct])\/\$\{/g, `$1${BLANK}menu/img/$2/\${`).replace(/(["'`(])(?:\.\.\/)?img\//g, '$1menu/img/');
for (const [src, dest, css, js] of [['index.html', 'menu', 'menu.css', 'app.js'], ['cashier.html', 'orders', 'cashier.css', 'cashier.js']]) {
  const result = await esbuild.build({ entryPoints: [path.join(menuDir, 'js', js)], bundle: true, format: 'esm', target: 'es2022', write: false, legalComments: 'none', plugins: [menuPlugin], define: { 'import.meta.url': 'location.href' } });
  fs.writeFileSync(path.join(out, 'js', `${dest}.js`), `(async () => {\n${noAbsolute(dest, relativize(menuImg(result.outputFiles[0].text)))}\n})().catch((e) => console.error(e));\n`);
  fs.writeFileSync(path.join(out, 'css', `${dest}.css`), read(path.join(menuDir, 'css', css))
    .replace(/url\(\.\.\/fonts\/([^)]+)\)/g, (_, f) => `url(data:font/woff2;base64,${fs.readFileSync(path.join(menuDir, 'fonts', f)).toString('base64')})`).replace(/url\(\.\.\/img\//g, 'url(../menu/img/'));
  let html = read(path.join(menuDir, src)).replace(/<link rel="(?:preload|manifest|icon|apple-touch-icon)"[^>]*>\s*/g, '').replace(/<meta (?:property="og:|name="twitter:|name="claude:)[^>]*>\s*/g, '');
  html = swap(html, `<script type="module" src="js/${js}"></script>`, ''); html = swap(html, `css/${css}`, `css/${dest}.css`);
  html = html.replace('</body>', () => `<script src="js/${dest}.js"></script>\n</body>`).replace('<meta charset="utf-8">', () => `<meta charset="utf-8">\n${MOCK}`);
  fs.writeFileSync(path.join(out, `${dest}.html`), noAbsolute(dest, relativize(menuImg(html))));
}

// 4) الصفحة الرئيسية للتجربة (الشاشات الثلاث)
const shell = (dir, file) => fs.writeFileSync(path.join(dir, 'index.html'), read(path.join(root, 'demo', file))
  .replace(/<meta charset="utf-8">/, `<meta charset="utf-8">\n<script>window.LULU_HOST = true;</script>\n${MOCK}`));
shell(out, 'shell.html');

// 5) نسخة الزبائن (dist-try/): نفس التجربة بشاشة الزبون بس، حتى تنفتح لأكثر من شخص. ما بيها صفحات الكاشير والمالك
const pubOut = path.join(root, 'dist-try');
fs.rmSync(pubOut, { recursive: true, force: true });
fs.cpSync(out, pubOut, { recursive: true });
fs.rmSync(path.join(pubOut, 'img/poster'), { recursive: true, force: true }); // البوستر لصاحب المحل بس
for (const n of ['staff', 'admin', 'poster', 'orders']) for (const f of [`${n}.html`, `js/${n}.js`]) fs.rmSync(path.join(pubOut, f), { force: true });
fs.rmSync(path.join(pubOut, 'css/orders.css'));
fs.writeFileSync(path.join(pubOut, 'menu.html'), swap(read(path.join(pubOut, 'menu.html')), '</head>', '<style>.crew{display:none!important}</style>\n</head>')); // ماكو شاشة كاشير هنا
await buildMock(pubOut, true);
shell(pubOut, 'shell-customer.html');

for (const d of [out, pubOut]) { const n = fs.readdirSync(d, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).length; if (n > 512) throw new Error(`${path.basename(d)}: ${n} ملف، والصفحة تتحمل 512`); }
console.log(`✓ النسخة التجريبية جاهزة: ${path.relative(process.cwd(), out)}/ ونسخة الزبائن ${path.relative(process.cwd(), pubOut)}/ (${seed.cards.length} زبون تجريبي)`);
