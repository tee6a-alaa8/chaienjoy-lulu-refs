// يرسم شعارات وأيقونات المحافظ والتطبيق (وجه البطاقة نفسه يرسمه السيرفر: src/wallet/face.js) من art.js وشخصيات عائلة لولو، بمتصفح Chromium (Playwright).
// التشغيل: npm run assets   (الصور الناتجة محفوظة بالريبو، فما تحتاج تشغله إلا إذا غيّرت التصميم)
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'pass-assets');
const ICONS = path.join(ROOT, 'public/icons');
fs.mkdirSync(ICONS, { recursive: true });

// art.js يستورد أيقونات البراند من src/shared: نحطها قبله بنفس السكربت
const icons = fs.readFileSync(path.join(ROOT, 'src/shared/brand-icons.js'), 'utf8').replace(/^export /gm, '');
const art = icons + fs.readFileSync(path.join(ROOT, 'src/shared/art.js'), 'utf8').replace(/^import .*$/gm, '').replace(/^export /gm, '');
const dataUrl = (f, mime) => `data:${mime};base64,${fs.readFileSync(f).toString('base64')}`;
const luluHead = dataUrl(path.join(OUT, 'src-lulu-head.webp'), 'image/webp');
const luluBust = dataUrl(path.join(ROOT, 'public/img/chars/lulu.webp'), 'image/webp');
const quicksand = dataUrl(path.join(ROOT, 'public/fonts/quicksand-latin-700-normal.woff2'), 'font/woff2');

const page0 = (body, w, h) => `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Quicksand;src:url(${quicksand}) format('woff2');font-weight:700}
html,body{margin:0;padding:0;background:transparent}
#s{position:relative;width:${w}px;height:${h}px;overflow:hidden}
#s svg{display:block}
</style><script>${art}</script></head><body><div id="s">${body}</div></body></html>`;

const jobs = [];
const at = (name, w, h, body, { transparent = false, dir = OUT } = {}) => jobs.push({ name, w, h, body, transparent, dir });

// خلفية الأحمر الصيني (ورنيش) ويا الغيوم الذهبية
const lacquer = (k) => `<div style="position:absolute;inset:0;background:linear-gradient(100deg,#6E1710 0%,#7A1C14 40%,#8E2A16 100%)"></div>
  <div class="pat" style="position:absolute;inset:0;background-size:${140 * k}px ${110 * k}px"></div>
  <script>for (const el of document.querySelectorAll('.pat')) el.style.backgroundImage = cloudPatternDataUrl('#E9B44C', .12);</script>`;

for (const [k, suf] of [[1, ''], [2, '@2x'], [3, '@3x']]) {
  // ----- الأيقونة (تطلع ويا الإشعار وبشاشة القفل) -----
  at(`icon${suf}.png`, 29 * k, 29 * k, `<div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 40%,#9A2C17,#6E1710)"></div>
    <img src="${luluHead}" style="position:absolute;left:5%;top:7%;width:90%">`);
  // ----- الشعار أعلى الكارت -----
  at(`logo${suf}.png`, 160 * k, 50 * k, `<div id="lg" style="position:absolute;inset:0;display:flex;align-items:center"></div>
    <script>lg.innerHTML = logoLockup({ size: ${0.9 * k}, accent: '#E9B44C' })</script>`, { transparent: true });
}

// ----- أيقونات التطبيق (كارت الويب على الشاشة الرئيسية) -----
const appIcon = (pad, k = 1) => `${lacquer(k)}
  <div style="position:absolute;inset:${pad - 3}%;border-radius:50%;border:${2 * k}px solid rgba(233,180,76,.75)"></div>
  <img src="${luluHead}" style="position:absolute;left:${pad}%;top:${pad + 2}%;width:${100 - 2 * pad}%">`;
at('icon-192.png', 192, 192, appIcon(9, 1.5), { dir: ICONS });
at('icon-512.png', 512, 512, appIcon(9, 4), { dir: ICONS });
at('maskable-512.png', 512, 512, appIcon(19, 4), { dir: ICONS });
at('apple-touch-icon.png', 180, 180, appIcon(9, 1.4), { dir: ICONS });
at('badge-96.png', 96, 96, `<div id="c" style="display:grid;place-items:center;height:96px"></div><script>c.innerHTML = brandIcon('star','#ffffff',72)</script>`, { transparent: true, dir: ICONS });
at('favicon-32.png', 32, 32, appIcon(4, 0.4), { dir: ICONS });

// ----- Google Wallet: شعار دائري (840، والمهم داخل 70% من النص) وشعار عريض 16:5 شفاف وفاتح -----
at('wallet-logo.png', 840, 840, `${lacquer(5)}<div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 44%,rgba(255,196,107,.5),rgba(255,196,107,0) 58%)"></div>
  <img src="${luluBust}" style="position:absolute;left:9%;top:19%;width:82%;-webkit-mask-image:linear-gradient(#000 88%,transparent 97%)">`, { dir: ICONS });
at('wallet-wide.png', 1280, 400, `<div id="lg" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;direction:ltr"></div>
  <script>lg.innerHTML = logoLockup({ size: 7.6, accent: '#FFD98A' })</script>`, { transparent: true, dir: ICONS });

// ONLY=wallet يرسم اللي اسمه يبدي بيها بس
const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
for (const j of jobs.filter((x) => x.name.startsWith(process.env.ONLY || ''))) {
  await page.setViewportSize({ width: j.w, height: j.h });
  await page.setContent(page0(j.body, j.w, j.h), { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(30);
  await page.locator('#s').screenshot({ path: path.join(j.dir, j.name), omitBackground: j.transparent });
  console.log('✓', path.relative(ROOT, path.join(j.dir, j.name)));
}
await browser.close();
