// يرسم صور كارت Apple Wallet وأيقونات التطبيق من art.js وصورة لولو، بمتصفح Chromium (Playwright).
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

const art = fs.readFileSync(path.join(ROOT, 'public/js/art.js'), 'utf8').replace(/^export /gm, '');
const dataUrl = (f, mime) => `data:${mime};base64,${fs.readFileSync(f).toString('base64')}`;
const lulu = dataUrl(path.join(OUT, 'src-lulu.webp'), 'image/webp');
const luluHead = dataUrl(path.join(OUT, 'src-lulu-head.webp'), 'image/webp');
const playfair = dataUrl(path.join(ROOT, 'public/fonts/playfair-display-latin-600-normal.woff2'), 'font/woff2');

const RUST = '#A4471B';

const page0 = (body, w, h) => `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Playfair;src:url(${playfair}) format('woff2');font-weight:600}
html,body{margin:0;padding:0;background:transparent}
#s{position:relative;width:${w}px;height:${h}px;overflow:hidden}
</style><script>${art}</script></head><body><div id="s">${body}</div></body></html>`;

const jobs = [];
const at = (name, w, h, body, { transparent = false, dir = OUT } = {}) => jobs.push({ name, w, h, body, transparent, dir });

// ----- شريط الأكواب: الخلفية (لولو على اليسار) -----
const stripBody = `
<div style="position:absolute;inset:0;background:linear-gradient(100deg,#8E3B15 0%,${RUST} 45%,#B5562A 100%)"></div>
<div id="pat" style="position:absolute;inset:0"></div>
<div style="position:absolute;left:-6%;top:-30%;width:46%;height:160%;background:radial-gradient(closest-side,rgba(255,196,107,.38),rgba(255,196,107,0));"></div>
<img src="${lulu}" style="position:absolute;left:3%;top:8%;height:118%;filter:drop-shadow(0 2px 6px rgba(60,20,5,.35))">
<script>document.getElementById('pat').style.backgroundImage = patternDataUrl('#FFF8EE', .09); document.getElementById('pat').style.backgroundSize = 'calc(72px*var(--k)) calc(80px*var(--k))';</script>`;
for (const [k, suf] of [[1, ''], [2, '@2x'], [3, '@3x']]) {
  at(`strip-bg${suf}.png`, 375 * k, 123 * k, `<div style="--k:${k};position:absolute;inset:0">${stripBody}</div>`);
  // الأكواب على الشريط (38×46 نقطة)
  at(`cup-full${suf}.png`, 38 * k, 46 * k, `<div id="c"></div><script>c.innerHTML = cupSvg('full','dark',${38 * k})</script>`, { transparent: true });
  at(`cup-empty${suf}.png`, 38 * k, 46 * k, `<div id="c"></div><script>c.innerHTML = cupSvg('empty','dark',${38 * k})</script>`, { transparent: true });
  // الأيقونة (تطلع ويا الإشعار وبشاشة القفل)
  at(`icon${suf}.png`, 29 * k, 29 * k, `<div style="position:absolute;inset:0;background:${RUST}"></div>
    <img src="${luluHead}" style="position:absolute;left:4%;top:6%;width:92%">`);
  // الشعار أعلى الكارت
  at(`logo${suf}.png`, 160 * k, 50 * k, `<div style="position:absolute;inset:0;display:flex;align-items:center;gap:${6 * k}px;color:#FFF8EE;font-family:Playfair;font-weight:600">
    <span style="font-size:${19 * k}px;letter-spacing:.2px;white-space:nowrap">CHA i ENJOY</span>
    <span style="font-size:${11 * k}px;color:#FFC46B;font-family:sans-serif;white-space:nowrap">茶之己</span></div>`, { transparent: true });
}

// ----- أيقونات التطبيق (كارت الويب على الشاشة الرئيسية) -----
const appIcon = (pad) => `<div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 38%,#C2622F,${RUST} 70%)"></div>
  <img src="${luluHead}" style="position:absolute;left:${pad}%;top:${pad + 2}%;width:${100 - 2 * pad}%">`;
at('icon-192.png', 192, 192, appIcon(6), { dir: ICONS });
at('icon-512.png', 512, 512, appIcon(6), { dir: ICONS });
at('maskable-512.png', 512, 512, appIcon(16), { dir: ICONS });
at('apple-touch-icon.png', 180, 180, appIcon(6), { dir: ICONS });
at('badge-96.png', 96, 96, `<div id="c" style="display:grid;place-items:center;height:96px"></div><script>c.innerHTML = brandIcon('star','#ffffff',72)</script>`, { transparent: true, dir: ICONS });
at('favicon-32.png', 32, 32, appIcon(4), { dir: ICONS });

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
for (const j of jobs) {
  await page.setViewportSize({ width: j.w, height: j.h });
  await page.setContent(page0(j.body, j.w, j.h), { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(30);
  await page.locator('#s').screenshot({ path: path.join(j.dir, j.name), omitBackground: j.transparent });
  console.log('✓', path.relative(ROOT, path.join(j.dir, j.name)));
}
await browser.close();
