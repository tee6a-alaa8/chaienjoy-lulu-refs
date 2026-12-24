// وجه بطاقة المحفظة: نفس بطاقة الزبون اللي بالتطبيق (.ccard): ياقوتي وحافة ذهبية، الشعار، شارة الرتبة، صورته بالبوابة القمرية، الأختام، والكوب المجاني.
// heroPng: البطاقة كاملة لـ Google Wallet. stripPng: شريط Apple Wallet (Apple تكتب الاسم والرتبة والأرقام بنفسها فوكه وجواه).
// ترسم بـ resvg (بدون متصفح)، والأكواب والإطار من src/shared/art.js، يعني أي تغيير بشكل الختم بالتطبيق يوصل للمحفظة.
import fs from 'node:fs';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import { ROOT } from '../config.js';
import { getSettings } from '../db.js';
import { avatarOf } from '../loyalty.js';
import { avatarImage, encodeJpeg } from '../photos.js';
import { tierInfo, firstName, stampsWord, pointsInfo } from '../shared/program.js';
import { sealCupSvg, moonRingSvg, brandIconPath, zhSvg, BRAND_ICONS, CLOUD } from '../shared/art.js';

// كل ما نغيّر شكل البطاقة نزيد هذا الرقم: Google تحفظ الصورة حسب الرابط، والكروت المحفوظة قبل تتحدث وحدها (src/wallet/refresh.js)
export const FACE_VERSION = 2;

// المقاس الرسمي: https://developers.google.com/wallet/retail/loyalty-cards/resources/brand-guidelines (1032×812، وفراغ 20dp فوك وجوه)
export const HERO = { width: 1032, height: 812, pad: 50 };
// Apple: شريط storeCard بالنقاط
export const LAYOUT = { width: 375, height: 123, avatarCx: 316, avatarCy: 61.5, avatar: 84 };

const DIR = path.join(ROOT, 'pass-assets');
const FONT = { fontFiles: ['Tajawal-500.ttf', 'Tajawal-800.ttf', 'MaShanZheng-tea.ttf', 'Quicksand-700.ttf', 'NotoSansArabic-names.ttf'].map((f) => path.join(DIR, 'fonts', f)), loadSystemFonts: false, defaultFontFamily: 'Tajawal' };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const rtl = (s) => `\u200F${esc(s)}\u200F`; // حتى الأرقام و«!» تبقى بمكانها بالعربي
const n1 = (v) => Math.round(v * 10) / 10;

const files = new Map();
function pngUri(file) {
  if (!files.has(file)) files.set(file, fs.existsSync(file) ? `data:image/png;base64,${fs.readFileSync(file).toString('base64')}` : null);
  return files.get(file);
}
const emojiUri = (e) => pngUri(path.join(DIR, 'emoji', `${[...String(e || '')].filter((c) => c !== '\uFE0F').map((c) => c.codePointAt(0).toString(16)).join('-')}.png`));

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

const text = (s, x, y, size, { anchor = 'end', weight = 800, fill = '#FFF8EE', family = 'Tajawal', opacity = 1, raw = false } = {}) =>
  `<text x="${n1(x)}" y="${n1(y)}" text-anchor="${anchor}" font-family="${family}" font-weight="${weight}" font-size="${n1(size)}" fill="${fill}"${opacity < 1 ? ` fill-opacity="${opacity}"` : ''}>${raw ? esc(s) : rtl(s)}</text>`;

const widths = new Map();
function widthOf(s, size, { weight = 800, family = 'Tajawal' } = {}) {
  const k = `${family}|${weight}|${s}`;
  if (!widths.has(k)) {
    if (widths.size > 500) widths.clear();
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="4000" height="200">${text(s, 2000, 120, 100, { anchor: 'middle', weight, family })}</svg>`;
    widths.set(k, (new Resvg(svg, { font: FONT }).getBBox()?.width || 0) / 100);
  }
  return widths.get(k) * size;
}
// اسم طويل كلش: ما نصغّره لحد ما يضيع، نقصّه بنقاط
const clip = (s, size, max) => { let v = s; while ([...v].length > 3 && widthOf(`${v}…`, size) > max) v = [...v].slice(0, -1).join(''); return v === s ? s : `${v}…`; };
const fit = (s, size, max, o) => Math.min(size, size * max / Math.max(1, widthOf(s, size, o)));

// SVG جاهز (كوب، إطار، حرف صيني) بمكانه وقياسه
const place = (svg, x, y, w, h) => svg.replace(/^<svg([^>]*)>/, (_, a) => `<svg${a.replace(/ (width|height|style|aria-hidden)="[^"]*"/g, '')} x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}">`);

const DEFS = `
  <linearGradient id="ruby" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3E0A08"/><stop offset=".3" stop-color="#6E1610"/><stop offset=".62" stop-color="#9A2416"/><stop offset="1" stop-color="#C2471E"/></linearGradient>
  <radialGradient id="warm" cx="0" cy="0" r="1.1"><stop offset="0" stop-color="#FFD98A" stop-opacity=".24"/><stop offset=".48" stop-color="#FFD98A" stop-opacity="0"/></radialGradient>
  <radialGradient id="deep" cx="1" cy="1" r="1"><stop offset="0" stop-color="#1E0402" stop-opacity=".52"/><stop offset=".56" stop-color="#1E0402" stop-opacity="0"/></radialGradient>
  <linearGradient id="shine" x1=".12" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".13"/><stop offset=".34" stop-color="#fff" stop-opacity=".025"/><stop offset=".48" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <linearGradient id="gilt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFE3A1"/><stop offset=".18" stop-color="#C68A2E"/><stop offset=".36" stop-color="#FFF3CF"/><stop offset=".55" stop-color="#A66E22"/><stop offset=".76" stop-color="#FFE3A1"/><stop offset="1" stop-color="#8A5A1C"/></linearGradient>
  <radialGradient id="face" cx=".5" cy=".4" r=".62"><stop offset="0" stop-color="#FFF3D6"/><stop offset=".75" stop-color="#F3C77E"/><stop offset="1" stop-color="#E2A54E"/></radialGradient>
  <linearGradient id="line" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E9B44C" stop-opacity="0"/><stop offset=".5" stop-color="#E9B44C" stop-opacity=".85"/><stop offset="1" stop-color="#E9B44C" stop-opacity="0"/></linearGradient>`;

const clouds = (w, h, s) => {
  let o = '';
  for (let y = -10, r = 0; y < h; y += 118 * s, r++) for (let x = r % 2 ? -60 * s : 30 * s, c = 0; x < w; x += 236 * s, c++) o += `<g transform="translate(${n1(x)} ${n1(y + (c % 2) * 26 * s)}) scale(${n1((2 + ((r + c) % 3) * 0.35) * s)})"><path d="${CLOUD}"/></g>`;
  return `<g fill="none" stroke="#E9B44C" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" opacity=".1">${o}</g>`;
};

// صورة الزبون داخل البوابة القمرية
const moon = (uri, cx, cy, d) => {
  const r = d * 0.43;
  return `<clipPath id="moon"><circle cx="${n1(cx)}" cy="${n1(cy)}" r="${n1(r)}"/></clipPath><circle cx="${n1(cx)}" cy="${n1(cy)}" r="${n1(r)}" fill="url(#face)"/>
    <image href="${uri}" x="${n1(cx - r)}" y="${n1(cy - r)}" width="${n1(r * 2)}" height="${n1(r * 2)}" clip-path="url(#moon)" preserveAspectRatio="xMidYMid slice"/>${place(moonRingSvg(100), cx - d / 2, cy - d / 2, d, d)}`;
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

function heroSvg(card, settings, av) {
  const f = card.gender === 'f'; const s = facts(card, settings, Number(settings.stamps_per_reward));
  const X = 36; const Y = HERO.pad - 4; const Wd = HERO.width - 2 * X; const Hd = HERO.height - 2 * HERO.pad - 8; const R = 68;
  const right = X + Wd - 44; const left = X + 44; const t = s.tier;
  const name = clip(firstName(card.name) || (f ? 'صديقة لولو' : 'صديق لولو'), 36, 256);

  // فوك: الشعار يمين، والرتبة يسار
  const cy = Y + 88; const m = 78;
  const logo = `${[['gem', 0, 0], ['bloom', 1, 0], ['star', 0, 1], ['flower', 1, 1]].map(([k, c, r]) => brandIconPath(k, right - m + c * m * 0.525, cy - m / 2 + r * m * 0.525, m * 0.475, '#FFF8EE')).join('')}
    ${place(zhSvg('茶乙己', { size: 30, gap: 0.22, color: '#E9B44C' }), right - m - 18 - 103, cy - 40, 103, 30)}
    ${text('CHA i ENJOY', right - m - 18, cy + 36, 47, { family: 'Quicksand', weight: 700, raw: true })}`;
  const em = emojiUri(t.emoji); const zhW = t.zh ? widthOf(t.zh, 38, { family: 'Ma Shan Zheng', weight: 400 }) : 0;
  const size = fit(t.name, 38, 220); const nameW = widthOf(t.name, size); const bw = 26 + (em ? 44 + 12 : 0) + nameW + (zhW ? 14 + zhW : 0) + 28; const bh = 72; let bx = left + bw - 26;
  const badge = [`<rect x="${left}" y="${cy - bh / 2}" width="${n1(bw)}" height="${bh}" rx="${bh / 2}" fill="#FFD98A" fill-opacity=".15" stroke="#FFD98A" stroke-opacity=".6" stroke-width="2.5"/>`];
  if (em) { badge.push(`<image href="${em}" x="${n1(bx - 44)}" y="${cy - 22}" width="44" height="44"/>`); bx -= 56; }
  badge.push(text(t.name, bx, cy + size * 0.33, size, { fill: '#FFD98A' })); bx -= nameW + 14;
  if (zhW) badge.push(text(t.zh, bx, cy + 14, 38, { family: 'Ma Shan Zheng', weight: 400, fill: '#FFD98A', raw: true }));

  // النص: الصورة والاسم، الأختام، والكوب المجاني
  const mid = Y + 296; const d = 250; const mx = right - d / 2 + 6; const nameSize = fit(name, 54, 256);
  const gx = left + 58; const dx = left + 134; const ready = s.rewards > 0; const gw = 100; const gh = gw * 46 / 38;
  const body = `${moon(av.uri, mx, mid - 26, d)}${text(name, mx, mid + 152, nameSize, { anchor: 'middle' })}
    <g filter="url(#lift)">${seals(s, { x0: dx + 14, x1: mx - d / 2 - 16, cy: mid, cupW: 92, gapY: 24 })}
    ${place(sealCupSvg(ready ? 'ready' : 'gift', 42), gx - gw / 2, mid - gh / 2 - 34, gw, gh)}</g>
    <rect x="${dx}" y="${mid - 132}" width="3" height="264" fill="url(#line)"/>
    ${ready ? text('جاهز!', gx, mid + 68, 34, { anchor: 'middle', fill: '#FFD98A' }) : `${text('الكوب', gx, mid + 62, 30, { anchor: 'middle', fill: '#FFD98A' })}${text('المجاني', gx, mid + 96, 30, { anchor: 'middle', fill: '#FFD98A' })}`}`;

  // جوه: كم باقي، والأرقام
  const ly = Y + 496; const to = f ? 'إلچ' : 'إلك';
  const lack = s.per - s.stamps;
  const line = ready ? `${s.rewards > 1 ? `${f ? 'عندچ' : 'عندك'} ${s.rewards === 2 ? 'كوبين' : `${s.rewards} ${s.rewards > 10 ? 'كوب' : 'أكواب'}`} مجاناً` : `${f ? 'كوبچ' : 'كوبك'} المجاني جاهز`}، بالعافية!` : `باقي ${stampsWord(lack)} ${lack === 1 ? 'وبعده' : 'وبعدها'} الكوب المجاني ${to}`;
  const ls = fit(line, 43, Wd - 88 - 62); const my = ly + 154; const ms = 36;
  const stat = (parts, x, anchor) => { // قطع ملونة بصف واحد من اليمين لليسار
    const w = parts.reduce((a, p) => a + (p.img ? 42 : widthOf(p.t, ms, { weight: p.b ? 800 : 500 })) + 14, -14); let cx = anchor === 'end' ? x : anchor === 'start' ? x + w : x + w / 2;
    return parts.map((p) => { const pw = p.img ? 42 : widthOf(p.t, ms, { weight: p.b ? 800 : 500 }); const o = p.img ? `<image href="${p.img}" x="${n1(cx - 42)}" y="${n1(my - 34)}" width="42" height="42"/>` : text(p.t, cx, my, ms, { weight: p.b ? 800 : 500, fill: p.b ? '#FFD98A' : '#FFF8EE' }); cx -= pw + 14; return o; }).join('');
  };
  const foot = `<rect x="${left}" y="${ly}" width="${Wd - 88}" height="2.5" fill="#FFF8EE" fill-opacity=".22"/>
    ${text(line, right, ly + 78, ls, { weight: 800 })}<image href="${emojiUri(ready ? '🎉' : '🎁')}" x="${n1(right - widthOf(line, ls) - 62)}" y="${ly + 40}" width="48" height="48"/>
    ${stat([{ t: 'الأختام:' }, { t: `${s.stamps} من ${s.per}`, b: 1 }], right, 'end')}
    ${s.pts ? stat([{ img: emojiUri('⭐') }, { t: String(s.pts.points), b: 1 }, { t: 'نقطة' }], X + Wd / 2, 'middle') : ''}
    ${stat([{ img: emojiUri('🎁') }, { t: 'مجاني:' }, { t: String(s.rewards), b: 1 }], left, 'start')}`;

  const rect = (dy, fill, extra = '') => `<rect x="${X}" y="${Y + dy}" width="${Wd}" height="${Hd}" rx="${R}" fill="${fill}"${extra}/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${HERO.width}" height="${HERO.height}" viewBox="0 0 ${HERO.width} ${HERO.height}">
  <defs>${DEFS}<clipPath id="card"><rect x="${X}" y="${Y}" width="${Wd}" height="${Hd}" rx="${R}"/></clipPath>
    <filter id="lift" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy="8" stdDeviation="7" flood-color="#000" flood-opacity=".34"/></filter>
    <filter id="soft" x="-10%" y="-10%" width="120%" height="130%"><feGaussianBlur stdDeviation="11"/></filter></defs>
  ${rect(18, '#1E0402', ' opacity=".5" filter="url(#soft)"')}${rect(14, '#2C0805')}${rect(9, '#3A0B07')}${rect(4, '#4A0E09')}
  ${rect(0, 'url(#ruby)')}<g clip-path="url(#card)"><g transform="translate(${X} ${Y})">${clouds(Wd, Hd, 1)}</g></g>${rect(0, 'url(#deep)')}${rect(0, 'url(#warm)')}${rect(0, 'url(#shine)')}
  <rect x="${X + 14}" y="${Y + 14}" width="${Wd - 28}" height="${Hd - 28}" rx="${R - 13}" fill="none" stroke="url(#gilt)" stroke-width="4"/>
  ${logo}${badge.join('')}${body}${foot}</svg>`;
}

function stripSvg(per, card, settings, av) {
  const s = facts(card, settings, per); const { width: W, height: H, avatarCx, avatarCy, avatar: a } = LAYOUT; const mid = H / 2;
  const cols = per <= 6 ? per : Math.ceil(per / 2); const cw = cols > 5 ? 30 : 34; const gw = 38; const gh = gw * 46 / 38; const gx = 33; const dx = 60;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>${DEFS}<radialGradient id="halo"><stop offset="0" stop-color="#FFC46B" stop-opacity=".42"/><stop offset="1" stop-color="#FFC46B" stop-opacity="0"/></radialGradient>
    <linearGradient id="hair" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FFE3A1" stop-opacity="0"/><stop offset=".3" stop-color="#FFE3A1" stop-opacity=".75"/><stop offset=".7" stop-color="#FFE3A1" stop-opacity=".75"/><stop offset="1" stop-color="#FFE3A1" stop-opacity="0"/></linearGradient>
    <filter id="lift" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy="2.4" stdDeviation="2" flood-color="#000" flood-opacity=".34"/></filter></defs>
  <rect width="${W}" height="${H}" fill="url(#ruby)"/>${clouds(W, H, 0.4)}<rect width="${W}" height="${H}" fill="url(#warm)"/><rect width="${W}" height="${H}" fill="url(#shine)"/>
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

export function heroPng(card, settings = getSettings()) {
  const av = avatar(card, 300); const s = facts(card, settings, Number(settings.stamps_per_reward));
  const key = ['h', av.key, firstName(card.name), card.gender, s.per, s.stamps, s.rewards, s.pts?.points, s.pts?.per, s.tier.key, s.tier.name].join('|');
  return cached(key, () => draw(heroSvg(card, settings, av), HERO.width));
}

export function stripPng(scale, per, card, settings = getSettings()) {
  const av = avatar(card, 260); const s = facts(card, settings, per);
  return cached(['s', scale, av.key, per, s.stamps, s.rewards > 0, s.fill].join('|'), () => draw(stripSvg(per, card, settings, av), LAYOUT.width * scale));
}
