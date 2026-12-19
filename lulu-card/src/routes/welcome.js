// بطاقة الترحيب: رابطها ينحط بالرسالة اللي يدزها الزبون لواتساب المحل بعد التسجيل.
// الصفحة بيها og:image حتى الواتساب يعرض البطاقة كصورة كبيرة داخل المحادثة، وزر لتحميلها.
import express from 'express';
import { config } from '../config.js';
import { renderCardImage } from '../cardimage.js';
import { rateLimit } from '../auth.js';
import { getCardByToken } from '../loyalty.js';
import { firstName } from '../shared/program.js';

export const welcomeRouter = express.Router();

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const limit = rateLimit({ windowMs: 600000, max: 60 });

welcomeRouter.get('/:token/card.jpg', limit, (req, res) => {
  const card = getCardByToken(req.params.token);
  if (!card) return res.sendStatus(404);
  const disp = req.query.dl ? 'attachment' : 'inline';
  res.type('image/jpeg').set({
    'Cache-Control': 'private, max-age=300',
    'Content-Disposition': `${disp}; filename="cha-i-enjoy-welcome-${card.code}.jpg"`,
  }).send(renderCardImage(card, { kind: 'welcome' }));
});

welcomeRouter.get('/:token', limit, (req, res) => {
  const card = getCardByToken(req.params.token);
  res.set('Cache-Control', 'private, no-store');
  if (!card) return res.status(404).type('html').send(page({ title: 'البطاقة مو موجودة', body: '<h1>البطاقة مو موجودة</h1><p class="muted">تأكدوا من الرابط، أو افتحوا الكارت من جديد.</p>' }));
  const f = card.gender === 'f';
  const g = (m, fem) => (f ? fem : m);
  const t = encodeURIComponent(card.token);
  const img = `${config.baseUrl}/w/${t}/card.jpg`;
  const first = firstName(card.name);
  const title = `${g('أهلاً بيك', 'أهلاً بيچ')}${first ? ` يا ${first}` : ''} بعائلة CHA i ENJOY`;
  res.type('html').send(page({
    title,
    og: { title, description: 'بطاقة الترحيب بكارت الوفاء – CHA i ENJOY 茶乙已', image: img, url: `${config.baseUrl}/w/${t}` },
    body: `<h1>${esc(title)} 🏮</h1>
      <p class="muted">${g('هذي بطاقة الترحيب مالتك. حمّلها وخليها ذكرى، أو شاركها بالستوري', 'هذي بطاقة الترحيب مالتچ. حمّليها وخليها ذكرى، أو شاركيها بالستوري')} ✨</p>
      <img class="wcard" src="/w/${t}/card.jpg" alt="${g('بطاقة الترحيب مالتك', 'بطاقة الترحيب مالتچ')}" width="1200" height="628">
      <div class="stack">
        <a class="btn block" href="/w/${t}/card.jpg?dl=1" download="cha-i-enjoy-welcome-${esc(card.code)}.jpg">⬇️ ${g('حمّل البطاقة', 'حمّلي البطاقة')}</a>
        <a class="btn ghost block" href="/c/${t}">💳 ${g('افتح كارتك', 'افتحي كارتچ')}</a>
      </div>`,
  }));
});

function page({ title, og, body }) {
  const meta = og ? `
<meta property="og:type" content="website">
<meta property="og:site_name" content="CHA i ENJOY">
<meta property="og:title" content="${esc(og.title)}">
<meta property="og:description" content="${esc(og.description)}">
<meta property="og:image" content="${esc(og.image)}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="628">
<meta property="og:url" content="${esc(og.url)}">
<meta name="twitter:card" content="summary_large_image">` : '';
  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#7A1C14">
<title>${esc(title)} – CHA i ENJOY</title>${meta}
<link rel="icon" href="/icons/favicon-32.png">
<link rel="stylesheet" href="/css/theme.css">
<style>main.welcome-page{max-width:560px;margin:0 auto;padding:24px 16px 40px;display:grid;gap:14px;text-align:center}
main.welcome-page h1{font-size:24px;margin:0}
main.welcome-page .wcard{width:100%;height:auto;border-radius:18px;box-shadow:0 10px 30px rgb(0 0 0/.18)}
main.welcome-page .stack{display:grid;gap:10px}</style>
</head>
<body>
<main class="welcome-page">${body}</main>
</body>
</html>`;
}
