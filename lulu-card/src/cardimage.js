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
import { tierInfo, characterByKey, defaultChar } from './shared/program.js';
import { W, VARIANTS, variantFor, stripEmoji, headlineFor, buildCardSvg } from './shared/card-svg.js';

export { VARIANTS, variantFor, stripEmoji, headlineFor };

const FONT_DIR = path.join(ROOT, 'pass-assets/fonts');
const FONTS = ['Tajawal-500.ttf', 'Tajawal-800.ttf', 'MaShanZheng-tea.ttf', 'Quicksand-700.ttf', 'NotoSansArabic-names.ttf'].map((f) => path.join(FONT_DIR, f));

function avatarDataUri(card, stage) {
  const photo = avatarImage(card, 360);
  if (photo) return `data:image/jpeg;base64,${encodeJpeg(photo, 88).toString('base64')}`;
  const a = card.avatar || '';
  const key = a.startsWith('char:') && characterByKey(a.slice(5)) ? a.slice(5) : defaultChar(card.gender);
  const file = path.join(ROOT, 'pass-assets/chars', `${key}-${stage}.png`);
  const buf = fs.existsSync(file) ? fs.readFileSync(file) : fs.readFileSync(path.join(ROOT, 'pass-assets/chars', `${key}-0.png`));
  return `data:image/png;base64,${buf.toString('base64')}`;
}

// يبني SVG البطاقة
export function cardSvg(card, { kind = 'broadcast', variant = 0, settings = getSettings(), headline, layout } = {}) {
  const t = tierInfo(card.cards_done || 0, card.stamps || 0, Number(settings.stamps_per_reward), settings, card.gender);
  return buildCardSvg(card, { kind, variant, settings, headline, layout, avatarHref: avatarDataUri(card, t.index), brand: BRAND });
}

// يرسم البطاقة ويرجعها JPEG
export function renderCardImage(card, opts = {}) {
  const svg = cardSvg(card, opts);
  const r = new Resvg(svg, { font: { fontFiles: FONTS, loadSystemFonts: false, defaultFontFamily: 'Tajawal' }, fitTo: { mode: 'width', value: W } });
  const img = r.render();
  return jpeg.encode({ data: img.pixels, width: img.width, height: img.height }, 88).data;
}
