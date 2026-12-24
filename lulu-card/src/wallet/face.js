// بطاقة المحفظة: نفس البطاقة الشخصية اللي توصل للزبون على الواتساب بعد التسجيل، وتتحدث ويا كل ختم.
// heroPng: البطاقة كاملة لـ Google Wallet (الرسم بـ src/shared/card-svg.js). stripPng: شريط Apple Wallet (Apple تكتب الاسم والرتبة والأرقام بنفسها فوكه وجواه).
// ترسم بـ resvg (بدون متصفح)، والأكواب والإطار من src/shared/art.js، يعني أي تغيير بشكل الختم بالتطبيق يوصل للمحفظة.
import fs from 'node:fs';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import { ROOT } from '../config.js';
import { getSettings } from '../db.js';
import { avatarOf } from '../loyalty.js';
import { cardSvg } from '../cardimage.js';
import { place, ringAt, cloudField } from '../shared/card-svg.js';
import { avatarImage, encodeJpeg } from '../photos.js';
import { tierInfo, firstName, pointsInfo } from '../shared/program.js';
import { sealCupSvg, BRAND_ICONS } from '../shared/art.js';

// كل ما نغيّر شكل البطاقة نزيد هذا الرقم: Google تحفظ الصورة حسب الرابط، والكروت المحفوظة قبل تتحدث وحدها (src/wallet/refresh.js)
export const FACE_VERSION = 3;

// المقاس الرسمي: https://developers.google.com/wallet/retail/loyalty-cards/resources/brand-guidelines (1032×812، وفراغ 20dp فوك وجوه)
export const HERO = { width: 1032, height: 812, pad: 50 };
// Apple: شريط storeCard بالنقاط
export const LAYOUT = { width: 375, height: 123, avatarCx: 316, avatarCy: 61.5, avatar: 84 };

const DIR = path.join(ROOT, 'pass-assets');
const FONT = { fontFiles: ['Tajawal-500.ttf', 'Tajawal-800.ttf', 'MaShanZheng-tea.ttf', 'Quicksand-700.ttf', 'NotoSansArabic-names.ttf'].map((f) => path.join(DIR, 'fonts', f)), loadSystemFonts: false, defaultFontFamily: 'Tajawal' };
const n1 = (v) => Math.round(v * 10) / 10;

const files = new Map();
function pngUri(file) {
  if (!files.has(file)) files.set(file, fs.existsSync(file) ? `data:image/png;base64,${fs.readFileSync(file).toString('base64')}` : null);
  return files.get(file);
}

function avatar(card, px) {
  const av = avatarOf(card);
  if (av.kind !== 'char') {
    const img = avatarImage(card, px);
    if (img) return { key: `${av.kind}:${card.id}:${av.v}`, uri: `data:image/jpeg;base64,${encodeJpeg(img, 90).toString('base64')}` };
  }
  const key = av.kind === 'char' ? av.key : 'lulu';
  const stage = av.kind === 'char' ? av.stage || 0 : 0;
  return { key: `c:${key}:${stage}`, uri: pngUri(path.join(DIR, 'chars', `${key}-${stage}.png`)) || pngUri(path.join(DIR, 'chars', 'lulu-0.png')) };
}


const DEFS = `
  <linearGradient id="ruby" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3E0A08"/><stop offset=".3" stop-color="#6E1610"/><stop offset=".62" stop-color="#9A2416"/><stop offset="1" stop-color="#C2471E"/></linearGradient>
  <radialGradient id="warm" cx="0" cy="0" r="1.1"><stop offset="0" stop-color="#FFD98A" stop-opacity=".24"/><stop offset=".48" stop-color="#FFD98A" stop-opacity="0"/></radialGradient>
  <linearGradient id="shine" x1=".12" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".13"/><stop offset=".34" stop-color="#fff" stop-opacity=".025"/><stop offset=".48" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <radialGradient id="face" cx=".5" cy=".4" r=".62"><stop offset="0" stop-color="#FFF3D6"/><stop offset=".75" stop-color="#F3C77E"/><stop offset="1" stop-color="#E2A54E"/></radialGradient>
  <linearGradient id="line" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E9B44C" stop-opacity="0"/><stop offset=".5" stop-color="#E9B44C" stop-opacity=".85"/><stop offset="1" stop-color="#E9B44C" stop-opacity="0"/></linearGradient>`;

// صورة الزبون داخل البوابة القمرية
const moon = (uri, cx, cy, d) => {
  const r = d * 0.43;
  return `<clipPath id="moon"><circle cx="${n1(cx)}" cy="${n1(cy)}" r="${n1(r)}"/></clipPath><circle cx="${n1(cx)}" cy="${n1(cy)}" r="${n1(r)}" fill="url(#face)"/>
    <image href="${uri}" x="${n1(cx - r)}" y="${n1(cy - r)}" width="${n1(r * 2)}" height="${n1(r * 2)}" clip-path="url(#moon)" preserveAspectRatio="xMidYMid slice"/>${ringAt(cx, cy, d)}`;
};

// الأختام مثل التطبيق: تتعبى من اليمين، صف واحد لحد 6 وبعدها صفين، والكوب الجاي يتعبى بالنقاط
function seals({ stamps, per, fill }, { x0, x1, cy, cupW, gapY }) {
  const rows = per <= 6 ? 1 : 2; const cols = Math.ceil(per / rows); const step = (x1 - x0) / cols;
  const w = Math.min(cupW, step * 0.9); const h = w * 46 / 38; const top = cy - (rows * h + (rows - 1) * gapY) / 2;
  let o = '';
  for (let i = 0; i < per; i++) {
    const row = Math.floor(i / cols); const inRow = Math.min(cols, per - row * cols); const right = x1 - ((cols - inRow) * step) / 2;
    const state = i < stamps ? 'full' : i === stamps ? 'next' : 'empty';
    o += place(sealCupSvg(state, 40, { icon: BRAND_ICONS[i % 4], fill: state === 'next' ? fill : 0 }), right - (i % cols + 0.5) * step - w / 2, top + row * (h + gapY), w, h);
  }
  return o;
}

function facts(card, settings, per) {
  const pts = settings.points_enabled ? pointsInfo({ points: card.points, gender: card.gender, settings }) : null;
  return { per, stamps: Math.min(card.stamps || 0, per), rewards: card.rewards || 0, pts, fill: pts ? pts.fill : 0, tier: tierInfo(card.cards_done || 0, card.stamps || 0, per, settings, card.gender) };
}

function stripSvg(per, card, settings, av) {
  const s = facts(card, settings, per); const { width: W, height: H, avatarCx, avatarCy, avatar: a } = LAYOUT; const mid = H / 2;
  const cols = per <= 6 ? per : Math.ceil(per / 2); const cw = cols > 5 ? 30 : 34; const gw = 38; const gh = gw * 46 / 38; const gx = 33; const dx = 60;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>${DEFS}<radialGradient id="halo"><stop offset="0" stop-color="#FFC46B" stop-opacity=".42"/><stop offset="1" stop-color="#FFC46B" stop-opacity="0"/></radialGradient>
    <linearGradient id="hair" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FFE3A1" stop-opacity="0"/><stop offset=".3" stop-color="#FFE3A1" stop-opacity=".75"/><stop offset=".7" stop-color="#FFE3A1" stop-opacity=".75"/><stop offset="1" stop-color="#FFE3A1" stop-opacity="0"/></linearGradient>
    <filter id="lift" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy="2.4" stdDeviation="2" flood-color="#000" flood-opacity=".34"/></filter></defs>
  <rect width="${W}" height="${H}" fill="url(#ruby)"/>${cloudField(W, H, 0.4, '#E9B44C', 0.1)}<rect width="${W}" height="${H}" fill="url(#warm)"/><rect width="${W}" height="${H}" fill="url(#shine)"/>
  <rect y="3" width="${W}" height="1" fill="url(#hair)"/><rect y="${H - 4}" width="${W}" height="1" fill="url(#hair)"/>
  <circle cx="${avatarCx}" cy="${avatarCy}" r="88" fill="url(#halo)"/>${moon(av.uri, avatarCx, avatarCy, a / 0.86)}
  <g filter="url(#lift)">${seals(s, { x0: dx + 5, x1: 258, cy: mid, cupW: cw, gapY: 8 })}${place(sealCupSvg(s.rewards > 0 ? 'ready' : 'gift', 42), gx - gw / 2, mid - gh / 2, gw, gh)}</g>
  <rect x="${dx}" y="16" width="1" height="${H - 32}" fill="url(#line)"/></svg>`;
}

// الصورة كاملة تتخزن مؤقتاً (الشكل نفسه لنفس الحالة). العدد قليل عمداً: كل صورة تقريباً نص ميگا
const cache = new Map();
function cached(key, make) {
  if (cache.has(key)) { const v = cache.get(key); cache.delete(key); cache.set(key, v); return v; }
  const v = make(); cache.set(key, v); if (cache.size > 40) cache.delete(cache.keys().next().value);
  return v;
}
const draw = (svg, width) => new Resvg(svg, { font: FONT, fitTo: { mode: 'width', value: width } }).render().asPng();

export function heroPng(card, settings = getSettings(), width = HERO.width) {
  const s = facts(card, settings, Number(settings.stamps_per_reward)); const av = avatar(card, 360);
  const key = ['h', width, av.key, firstName(card.name), card.gender, s.per, s.stamps, s.rewards, s.pts?.points, s.pts?.per, s.tier.name, s.tier.cupsLeft].join('|');
  return cached(key, () => draw(cardSvg(card, { kind: 'wallet', variant: 0, layout: 'wallet', settings }), width));
}

export function stripPng(scale, per, card, settings = getSettings()) {
  const av = avatar(card, 260); const s = facts(card, settings, per);
  return cached(['s', scale, av.key, per, s.stamps, s.rewards > 0, s.fill].join('|'), () => draw(stripSvg(per, card, settings, av), LAYOUT.width * scale));
}
