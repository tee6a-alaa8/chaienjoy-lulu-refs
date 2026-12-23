// كروت QR للطاولات: npm i qrcode playwright ثم node tools/tables.mjs [رابط المنيو] ← يطلع print/tables.pdf، كل صفحة A6 لطاولة
import { writeFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { SHOP } from '../js/data.js';
const require = createRequire(process.env.DEPS ?? import.meta.url);
const QR = require('qrcode'), { chromium } = require('playwright');
const base = process.argv[2] ?? 'https://chaienjoymosul.specter-iq.com/', root = new URL('../', import.meta.url), file = new URL('print/.tables.html', root);
const cups = ['mint_lemon_jasmine_tea', 'mango_sago', 'matcha_latte', 'strawberry_smoothie', 'caramel_bubble_coffee'];
const card = async (n) => `<section><img class="bg" src="../img/b/corner_p.webp"><i class="sh"></i>
  <header dir="ltr"><img src="../img/b/cjk.webp" alt=""><b>CHA i ENJOY</b></header>
  <h1>ارتاح بمكانك<br>واطلب من موبايلك</h1>
  <img class="cup" src="../img/c/${cups[(n - 1) % cups.length]}.webp">
  <div class="qr">${await QR.toString(`${base}#table-${n}`, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#1b100a', light: '#0000' } })}<b>طاولة ${n}</b></div>
  <ol><li>وجّه كاميرا موبايلك على الرمز</li><li>اختار اللي تشتهيه وارسله بالواتساب</li><li>ادفع عند الكاشير، ونبدي نحضّره إلك</li></ol>
  <p lang="en" dir="ltr">Scan, choose, send on WhatsApp. Pay at the cashier and we start making it.</p></section>`;
const cards = []; for (let n = 1; n <= SHOP.tables; n++) cards.push(await card(n));
writeFileSync(file, `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><style>
@font-face{font-family:A;src:url(../fonts/alexandria-ar.woff2);font-weight:100 900;unicode-range:U+0600-06FF,U+200C-200F,U+FB50-FDFF,U+FE70-FEFC}@font-face{font-family:A;src:url(../fonts/alexandria-latin.woff2);font-weight:100 900;unicode-range:U+0000-00FF,U+2000-200B,U+2010-206F}
@page{size:105mm 148mm;margin:0}*{box-sizing:border-box;margin:0}body{font-family:A,sans-serif;color:#fff6e3}
section{position:relative;width:105mm;height:148mm;overflow:hidden;break-after:page;background:#1b100a;-webkit-print-color-adjust:exact}
.bg{position:absolute;width:132mm;left:-14mm;top:-237mm}.sh{position:absolute;inset:0;background:linear-gradient(#150c06d0,#150c0690 24%,#150c0630 46%,#150c06b0 74%,#150c06f2)}
header{position:absolute;top:7mm;inset-inline:0;text-align:center}header img{height:5mm;display:block;margin:0 auto 1mm}header b{font-weight:800;font-size:4.4mm;letter-spacing:.2mm}
h1{position:absolute;top:20mm;inset-inline:7mm;text-align:center;font-weight:900;font-size:8.3mm;line-height:1.35}
.cup{position:absolute;bottom:45mm;left:6mm;height:56mm;max-width:41mm;object-fit:contain;object-position:50% 100%;filter:drop-shadow(0 3mm 4mm #0008)}
.qr{position:absolute;bottom:46mm;right:8mm;width:43mm;padding:4.5mm 4.5mm 2.4mm;border-radius:6mm;background:#fff6e3;color:#1b100a;text-align:center}.qr svg{display:block;width:100%}.qr b{display:block;font-weight:900;font-size:6mm;line-height:1.6;margin-top:1mm}
ol{position:absolute;bottom:15mm;inset-inline:8mm;list-style:none;padding:0;counter-reset:s;display:grid;gap:2.1mm}li{counter-increment:s;display:flex;align-items:center;gap:3mm;font-weight:600;font-size:4.1mm;line-height:1.4}li::before{content:counter(s);flex:none;width:6.4mm;height:6.4mm;border-radius:50%;background:#fff6e3;color:#1b100a;display:grid;place-items:center;font-weight:800;font-size:3.7mm;line-height:1}
p{position:absolute;bottom:4.5mm;inset-inline:6mm;text-align:center;font-size:2.55mm;font-weight:500;opacity:.92;text-wrap:balance;line-height:1.5}
</style>${cards.join('')}`);
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 397, height: 559 }, deviceScaleFactor: 3 });
await p.goto(file.href); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
await p.pdf({ path: new URL('print/tables.pdf', root).pathname, preferCSSPageSize: true, printBackground: true });
if (process.env.SHOTS) for (let i = 0; i < SHOP.tables; i++) await p.locator('section').nth(i).screenshot({ path: `${process.env.SHOTS}/qr_${i + 1}.png` });
await b.close(); rmSync(file); console.log('print/tables.pdf');
