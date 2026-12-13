// صورة بطاقة الزبون اللي تنرسل ويا رسائل الواتساب: شخصيته بطورها الحالي، اسمه، رتبته، أختامه ونقاطه.
// كل رسالة تطلع بشكل مختلف (variant): لون الخلفية، الحرف الصيني، ترتيب أيقونات البراند، والعنوان.
// ترسم بـ resvg (بدون متصفح) وتطلع JPEG بقياس 1200×628 (نسبة صورة رأس الواتساب).
import fs from 'node:fs';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import jpeg from 'jpeg-js';
import { ROOT, BRAND } from './config.js';
import { getSettings } from './db.js';
import { avatarImage, encodeJpeg } from './photos.js';
import { tierInfo, firstName, stampsWord, characterByKey, defaultChar, pointsInfo } from './shared/program.js';
import { ICON_PATHS, ICON_KEYS } from './shared/brand-icons.js';

const W = 1200; const H = 628;
const FONT_DIR = path.join(ROOT, 'pass-assets/fonts');
const FONTS = ['Tajawal-500.ttf', 'Tajawal-800.ttf', 'MaShanZheng-tea.ttf', 'Quicksand-700.ttf'].map((f) => path.join(FONT_DIR, f));

// الأشكال: ورنيش أحمر، يشم، ليل الفوانيس، صدأ البراند، وكريمي الشاي
export const VARIANTS = [
  { key: 'lacquer', bg: ['#9A2A1C', '#4E0F0A'], ink: '#FFF8EE', accent: '#FFC46B', soft: '#FFE3B0', glyph: '茶', seal: '#C8961E' },
  { key: 'jade', bg: ['#1C7563', '#0A3029'], ink: '#FFF8EE', accent: '#FFC46B', soft: '#CFEBDD', glyph: '玉', seal: '#B3261E' },
  { key: 'night', bg: ['#33244A', '#120D1C'], ink: '#FFF8EE', accent: '#FFC46B', soft: '#F5C2CF', glyph: '之', seal: '#B3261E' },
  { key: 'rust', bg: ['#B04E1F', '#5A2410'], ink: '#FFF8EE', accent: '#FFD27F', soft: '#FFE3B0', glyph: '己', seal: '#7A1B12' },
  { key: 'tea', bg: ['#FFF8EE', '#F1DABB'], ink: '#4A2A17', accent: '#A4471B', soft: '#8A5A3A', glyph: '茶', seal: '#B3261E' },
];
export const variantFor = (n) => VARIANTS[((Number(n) || 0) % VARIANTS.length + VARIANTS.length) % VARIANTS.length];

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// resvg يرتب السطر من اليسار: علامة RLM بالبداية والنهاية تخلي "!" والأرقام بمكانها الصحيح بالعربي
const rtl = (s) => `\u200F${esc(s)}\u200F`;
// resvg ما يرسم الإيموجي الملوّن: نشيلها من النص (الأيقونات ترسم بدلها)
export const stripEmoji = (s) => String(s ?? '').replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}️‍⃣]/gu, '').replace(/\s{2,}/g, ' ').trim();

// عنوان البطاقة حسب نوع الرسالة (ويتبدل ويا كل رسالة)
export function headlineFor(kind, card, settings, n = 0) {
  const f = card.gender === 'f';
  const g = (m, fem) => (f ? fem : m);
  const per = Number(settings.stamps_per_reward);
  const t = tierInfo(card.cards_done || 0, card.stamps || 0, per, settings, card.gender);
  const name = firstName(card.name) || g('صديقنا', 'صديقتنا');
  const left = stampsWord(per - (card.stamps || 0));
  const lists = {
    reward: [g('كوبك المجاني جاهز!', 'كوبچ المجاني جاهز!'), g('مبروك! كمّلت كارتك', 'مبروك! كمّلتي كارتچ')],
    rankup: [g(`صرت ${t.name}!`, `صرتي ${t.name}!`), 'مبروك الرتبة الجديدة!'],
    birthday: [g('كل عام وانت بخير', 'كل عام وانتِ بخير'), `عيد ميلاد سعيد يا ${name}`],
    monthly: [g('كوب الإمبراطور الشهري', 'كوب الإمبراطورة الشهري')],
    winback: [g(`اشتقنالك يا ${name}`, `اشتقنالچ يا ${name}`), g('مكانك فاضي بلياك', 'مكانچ فاضي بلياچ')],
    nudge: [`باقي ${left} بس!`, g('قربت على الكوب المجاني', 'قربتي على الكوب المجاني')],
    points: [g('نقاطك عبّت الكوب', 'نقاطچ عبّت الكوب'), 'ختم هدية من النقاط'],
    gift: [g('هدية إلك من عائلة لولو', 'هدية إلچ من عائلة لولو')],
    welcome: [g('أهلاً بيك بعائلتنا!', 'أهلاً بيچ بعائلتنا!')],
    broadcast: [g('عرض خاص بس إلك', 'عرض خاص بس إلچ'), g('عائلة لولو تسلم عليك', 'عائلة لولو تسلم عليچ'), 'خبر حلو من CHA i ENJOY'],
  };
  const list = lists[kind] || lists.broadcast;
  return list[(Number(n) || 0) % list.length];
}

function avatarDataUri(card, stage) {
  const photo = avatarImage(card, 360);
  if (photo) return `data:image/jpeg;base64,${encodeJpeg(photo, 88).toString('base64')}`;
  const a = card.avatar || '';
  const key = a.startsWith('char:') && characterByKey(a.slice(5)) ? a.slice(5) : defaultChar(card.gender);
  const file = path.join(ROOT, 'pass-assets/chars', `${key}-${stage}.png`);
  const buf = fs.existsSync(file) ? fs.readFileSync(file) : fs.readFileSync(path.join(ROOT, 'pass-assets/chars', `${key}-0.png`));
  return `data:image/png;base64,${buf.toString('base64')}`;
}

const icon = (key, x, y, size, fill, opacity = 1) =>
  `<path transform="translate(${x} ${y}) scale(${size / 100})" d="${ICON_PATHS[key]}" fill="${fill}" fill-rule="evenodd"${opacity < 1 ? ` opacity="${opacity}"` : ''}/>`;

// يبني SVG البطاقة
export function cardSvg(card, { kind = 'broadcast', variant = 0, settings = getSettings(), headline } = {}) {
  const v = variantFor(variant);
  const per = Number(settings.stamps_per_reward);
  const t = tierInfo(card.cards_done || 0, card.stamps || 0, per, settings, card.gender);
  const f = card.gender === 'f';
  const name = firstName(card.name) || (f ? 'صديقتنا' : 'صديقنا');
  const title = stripEmoji(headline || headlineFor(kind, card, settings, card.wa_count || 0));
  const shift = (Number(variant) || 0) % ICON_KEYS.length;

  // خلفية من أيقونات البراند (ترتيبها يتبدل ويا الشكل)
  let pattern = '';
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 11; c++) {
      const k = ICON_KEYS[(r + c + shift) % ICON_KEYS.length];
      pattern += icon(k, c * 116 + (r % 2 ? 58 : 0) - 20, r * 112 - 10, 34, v.ink, 0.05);
    }
  }

  // الأختام: من اليمين لليسار، وبعدها الكوب المجاني
  const seals = [];
  const size = 50; const gap = 12;
  const rowW = per * size + (per - 1) * gap;
  const x0 = 1130 - rowW;
  const y0 = 380;
  for (let i = 0; i < per; i++) {
    const x = 1130 - size - i * (size + gap);
    const filled = i < (card.stamps || 0);
    const k = ICON_KEYS[(i + shift) % ICON_KEYS.length];
    seals.push(filled
      ? `<circle cx="${x + size / 2}" cy="${y0 + size / 2}" r="${size / 2}" fill="${v.accent}"/>${icon(k, x + 11, y0 + 11, size - 22, v.bg[1])}`
      : `<circle cx="${x + size / 2}" cy="${y0 + size / 2}" r="${size / 2 - 1.5}" fill="none" stroke="${v.ink}" stroke-opacity=".45" stroke-width="2" stroke-dasharray="5 5"/>`);
  }
  const giftX = x0 - 76;
  const ready = (card.rewards || 0) > 0;
  const gift = `<g transform="translate(${giftX} ${y0 - 7})">
    <rect width="64" height="64" rx="16" fill="${ready ? v.accent : 'none'}" stroke="${v.accent}" stroke-width="2.5"/>
    <text x="32" y="45" text-anchor="middle" font-family="Ma Shan Zheng" font-size="38" fill="${ready ? v.bg[1] : v.accent}">茶</text></g>`;

  const left = per - (card.stamps || 0);
  const progress = ready
    ? (f ? `عندچ ${card.rewards > 1 ? `${card.rewards} أكواب مجانية` : 'كوب مجاني'} ينتظرچ بالكاشير` : `عندك ${card.rewards > 1 ? `${card.rewards} أكواب مجانية` : 'كوب مجاني'} ينتظرك بالكاشير`)
    : `باقي ${stampsWord(left)} وبعدها الكوب المجاني علينا`;
  const pts = settings.points_enabled ? pointsInfo({ points: card.points, gender: card.gender, settings }) : null;
  const ptsBar = pts && pts.points > 0
    ? `<g transform="translate(${1130 - 420} 480)">
        <rect width="420" height="12" rx="6" fill="${v.ink}" fill-opacity=".14"/>
        <rect x="${420 - 420 * pts.fill}" width="${420 * pts.fill}" height="12" rx="6" fill="${v.accent}"/>
      </g>
      <text x="1130" y="524" text-anchor="end" direction="rtl" font-family="Tajawal" font-weight="500" font-size="24" fill="${v.ink}" fill-opacity=".8">${rtl(`${pts.points} من ${pts.per} نقطة، ولما يتعبى ينضاف ختم هدية`)}</text>`
    : '';
  const titleSize = title.length > 22 ? 46 : title.length > 16 ? 54 : 60;
  const nextLine = t.next ? `الرتبة الجاية: ${t.next.name} بعد ${stampsWord(t.cupsLeft)}` : (f ? 'وصلتي أعلى رتبة بعائلة لولو' : 'وصلت أعلى رتبة بعائلة لولو');
  const avatar = avatarDataUri(card, t.index);
  const cx = 250; const cy = 300; const rr = 165;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${v.bg[0]}"/><stop offset="1" stop-color="${v.bg[1]}"/></linearGradient>
    <radialGradient id="glow" cx="0.21" cy="0.48" r="0.42"><stop offset="0" stop-color="${v.accent}" stop-opacity=".38"/><stop offset="1" stop-color="${v.accent}" stop-opacity="0"/></radialGradient>
    <linearGradient id="ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFE6A8"/><stop offset=".5" stop-color="#E0A93A"/><stop offset="1" stop-color="#FFF1C9"/></linearGradient>
    <clipPath id="av"><circle cx="${cx}" cy="${cy}" r="${rr - 10}"/></clipPath>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  ${pattern}
  <rect width="${W}" height="${H}" fill="url(#glow)"/>
  <text x="70" y="610" font-family="Ma Shan Zheng" font-size="300" fill="${v.ink}" fill-opacity=".06">${v.glyph}</text>
  <rect x="22" y="22" width="${W - 44}" height="${H - 44}" rx="28" fill="none" stroke="${v.accent}" stroke-opacity=".75" stroke-width="2.5"/>
  <rect x="34" y="34" width="${W - 68}" height="${H - 68}" rx="20" fill="none" stroke="${v.accent}" stroke-opacity=".35" stroke-width="1"/>
  ${[[34, 34], [W - 34, 34], [34, H - 34], [W - 34, H - 34]].map(([x, y], i) => icon(ICON_KEYS[(i + shift) % 4], x - 13, y - 13, 26, v.accent)).join('')}

  <circle cx="${cx}" cy="${cy}" r="${rr}" fill="url(#ring)"/>
  <circle cx="${cx}" cy="${cy}" r="${rr - 10}" fill="${v.key === 'tea' ? '#F6E6CF' : '#FFF4E2'}"/>
  <image href="${avatar}" x="${cx - rr + 10}" y="${cy - rr + 10}" width="${(rr - 10) * 2}" height="${(rr - 10) * 2}" clip-path="url(#av)" preserveAspectRatio="xMidYMid slice"/>
  <g transform="translate(${cx} ${cy + rr + 8})">
    <rect x="-86" y="-26" width="172" height="52" rx="12" fill="${v.seal}" stroke="${v.accent}" stroke-width="2"/>
    <text x="0" y="13" text-anchor="middle" font-family="Ma Shan Zheng" font-size="36" fill="#FFF8EE">${esc(t.zh)}</text>
  </g>

  <text x="1130" y="98" text-anchor="end" font-family="Quicksand" font-weight="700" font-size="40" fill="${v.ink}" letter-spacing="1">CHA i ENJOY</text>
  <text x="${1130 - 296}" y="100" text-anchor="end" font-family="Ma Shan Zheng" font-size="40" fill="${v.accent}">茶之己</text>
  <text x="1130" y="196" text-anchor="end" direction="rtl" font-family="Tajawal" font-weight="800" font-size="${titleSize}" fill="${v.ink}">${rtl(title)}</text>
  <text x="1130" y="256" text-anchor="end" direction="rtl" font-family="Tajawal" font-weight="800" font-size="34" fill="${v.accent}">${rtl(`${name} · ${t.name}`)}</text>
  <text x="1130" y="300" text-anchor="end" direction="rtl" font-family="Tajawal" font-weight="500" font-size="26" fill="${v.ink}" fill-opacity=".78">${rtl(nextLine)}</text>
  ${seals.join('')}
  ${gift}
  <text x="1130" y="${pts && pts.points > 0 ? 462 : 476}" text-anchor="end" direction="rtl" font-family="Tajawal" font-weight="800" font-size="28" fill="${v.ink}">${rtl(progress)}</text>
  ${ptsBar}
  <text x="1130" y="572" text-anchor="end" direction="rtl" font-family="Tajawal" font-weight="500" font-size="21" fill="${v.ink}" fill-opacity=".62">${rtl(`${BRAND.address} · ${BRAND.phone}`)}</text>
</svg>`;
}

// يرسم البطاقة ويرجعها JPEG
export function renderCardImage(card, opts = {}) {
  const svg = cardSvg(card, opts);
  const r = new Resvg(svg, { font: { fontFiles: FONTS, loadSystemFonts: false, defaultFontFamily: 'Tajawal' }, fitTo: { mode: 'width', value: W } });
  const img = r.render();
  return jpeg.encode({ data: img.pixels, width: img.width, height: img.height }, 88).data;
}
