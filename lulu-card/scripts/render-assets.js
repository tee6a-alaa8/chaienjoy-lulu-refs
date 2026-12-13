// يرسم صور كارت Apple Wallet وأيقونات التطبيق من art.js وشخصيات عائلة لولو، بمتصفح Chromium (Playwright).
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
const art = icons + fs.readFileSync(path.join(ROOT, 'public/js/art.js'), 'utf8').replace(/^import .*$/gm, '').replace(/^export /gm, '');
const dataUrl = (f, mime) => `data:${mime};base64,${fs.readFileSync(f).toString('base64')}`;
const luluHead = dataUrl(path.join(OUT, 'src-lulu-head.webp'), 'image/webp');
const quicksand = dataUrl(path.join(ROOT, 'public/fonts/quicksand-latin-700-normal.woff2'), 'font/woff2');

// لازم تطابق src/wallet/strip.js
const STRIP = { w: 375, h: 123, avatarCx: 316, avatarCy: 61.5, avatar: 84, ring: 98 };
const CUP = { w: 34, h: 41 };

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
  // ----- شريط الأكواب: الخلفية + توهج ذهبي خلف صورة الكارت (يمين) -----
  at(`strip-bg${suf}.png`, STRIP.w * k, STRIP.h * k, `${lacquer(k)}
    <div style="position:absolute;left:${(STRIP.avatarCx - 90) * k}px;top:${(STRIP.avatarCy - 90) * k}px;width:${180 * k}px;height:${180 * k}px;background:radial-gradient(closest-side,rgba(255,196,107,.42),rgba(255,196,107,0))"></div>
    <div style="position:absolute;left:0;right:0;bottom:${3 * k}px;height:${k}px;background:linear-gradient(90deg,rgba(233,180,76,0),rgba(233,180,76,.55) 30%,rgba(233,180,76,.55) 70%,rgba(233,180,76,0))"></div>
    <div style="position:absolute;left:0;right:0;top:${3 * k}px;height:${k}px;background:linear-gradient(90deg,rgba(233,180,76,0),rgba(233,180,76,.4) 30%,rgba(233,180,76,.4) 70%,rgba(233,180,76,0))"></div>`);
  // ----- الأكواب (فارغ، الجاي، الهدية، الهدية جاهزة) -----
  for (const st of ['empty', 'next', 'gift', 'ready']) {
    at(`cup-${st}${suf}.png`, CUP.w * k, CUP.h * k, `<div id="c"></div><script>c.innerHTML = sealCupSvg('${st}', ${CUP.w * k})</script>`, { transparent: true });
  }
  // ----- الأكواب المختومة: كل ختم بأيقونة من أيقونات CHA i ENJOY -----
  for (const ic of ['gem', 'star', 'flower', 'bloom']) {
    at(`cup-full-${ic}${suf}.png`, CUP.w * k, CUP.h * k, `<div id="c"></div><script>c.innerHTML = sealCupSvg('full', ${CUP.w * k}, { icon: '${ic}' })</script>`, { transparent: true });
  }
  // ----- الكوب الجاي وهو يتعبى بالنقاط (ربع، نص، ثلاث أرباع) -----
  for (const lv of [1, 2, 3]) {
    at(`cup-next-${lv}${suf}.png`, CUP.w * k, CUP.h * k, `<div id="c"></div><script>c.innerHTML = sealCupSvg('next', ${CUP.w * k}, { fill: ${lv / 4} })</script>`, { transparent: true });
  }
  // ----- إطار البوابة القمرية -----
  at(`ring${suf}.png`, STRIP.ring * k, STRIP.ring * k, `<div id="c"></div><script>c.innerHTML = moonRingSvg(${STRIP.ring * k})</script>`, { transparent: true });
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
