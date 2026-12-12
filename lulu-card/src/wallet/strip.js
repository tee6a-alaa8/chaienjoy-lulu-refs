// يرسم شريط كارت الوفاء (Apple Wallet، وصورة Google Wallet):
// خلفية الأحمر الصيني + صورة الزبون (شخصية من عائلة لولو أو صورته) داخل البوابة القمرية الذهبية على اليمين
// + الأكواب: المختومة، الكوب الجاي، والفارغة، وآخر كوب = الهدية. تتعبى من اليمين لليسار.
// الصور الأساسية بمجلد pass-assets (ترسمها scripts/render-assets.js).
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import { ROOT } from '../config.js';
import { avatarOf } from '../loyalty.js';
import { avatarImage } from '../photos.js';

const DIR = path.join(ROOT, 'pass-assets');
const SCALES = { 1: '', 2: '@2x', 3: '@3x' };
const CHARS = ['lulu', 'mom', 'teta', 'dad', 'bao'];
const cache = new Map();
let base = null;

// لازم تطابق scripts/render-assets.js (بالنقاط @1x)
export const LAYOUT = { width: 375, height: 123, avatarCx: 316, avatarCy: 61.5, avatar: 84, ring: 98, areaX0: 12, areaX1: 256, cupW: 34, cupH: 41 };

function load(name) { return PNG.sync.read(fs.readFileSync(path.join(DIR, name))); }

function assets() {
  if (base) return base;
  base = {};
  for (const [s, suf] of Object.entries(SCALES)) {
    base[s] = {
      bg: load(`strip-bg${suf}.png`), ring: load(`ring${suf}.png`),
      full: load(`cup-full${suf}.png`), empty: load(`cup-empty${suf}.png`), next: load(`cup-next${suf}.png`), gift: load(`cup-gift${suf}.png`),
      chars: Object.fromEntries(CHARS.map((c) => [c, load(`avatar-${c}${suf}.png`)])),
    };
  }
  return base;
}

function blit(dst, src, x0, y0) {
  for (let y = 0; y < src.height; y++) {
    const dy = y0 + y; if (dy < 0 || dy >= dst.height) continue;
    for (let x = 0; x < src.width; x++) {
      const dx = x0 + x; if (dx < 0 || dx >= dst.width) continue;
      const si = (y * src.width + x) * 4; const di = (dy * dst.width + dx) * 4;
      const a = src.data[si + 3] / 255; if (!a) continue;
      for (let c = 0; c < 3; c++) dst.data[di + c] = Math.round(src.data[si + c] * a + dst.data[di + c] * (1 - a));
      dst.data[di + 3] = 255;
    }
  }
}

// صورة مربعة → دائرة بحافة ناعمة
function circleMask(img) {
  const d = img.width; const r = d / 2;
  const out = { width: d, height: d, data: Buffer.from(img.data) };
  for (let y = 0; y < d; y++) {
    for (let x = 0; x < d; x++) {
      const dist = Math.hypot(x + 0.5 - r, y + 0.5 - r);
      const a = Math.max(0, Math.min(1, r - dist));
      const i = (y * d + x) * 4;
      out.data[i + 3] = Math.round(out.data[i + 3] * a);
    }
  }
  return out;
}

function avatarLayer(card, scale) {
  const a = assets()[scale];
  const av = avatarOf(card);
  if (av.kind === 'char') return { key: `c:${av.key}`, img: a.chars[av.key] || a.chars.lulu };
  const d = Math.round(LAYOUT.avatar * scale);
  const img = avatarImage(card, d);
  if (!img) return { key: 'c:lulu', img: a.chars.lulu };
  return { key: `${av.kind}:${card.id}:${av.v}`, img: circleMask(img) };
}

// card: صف الكارت من قاعدة البيانات (stamps + avatar + photo_v/styled_v)
export function stripPng(scale, per, card) {
  const stamps = card.stamps;
  const av = avatarLayer(card, scale);
  const key = `${scale}:${per}:${stamps}:${av.key}`;
  if (cache.has(key)) return cache.get(key);
  const a = assets()[scale];
  const out = new PNG({ width: a.bg.width, height: a.bg.height });
  a.bg.data.copy(out.data);
  const k = scale;

  // الصورة + الإطار الذهبي
  const d = av.img.width;
  blit(out, av.img, Math.round(LAYOUT.avatarCx * k - d / 2), Math.round(LAYOUT.avatarCy * k - d / 2));
  blit(out, a.ring, Math.round(LAYOUT.avatarCx * k - a.ring.width / 2), Math.round(LAYOUT.avatarCy * k - a.ring.height / 2));

  // الأكواب: صف واحد إذا 6 أو أقل، وإلا صفين
  const rows = per <= 6 ? 1 : 2;
  const perRow = Math.ceil(per / rows);
  const areaW = (LAYOUT.areaX1 - LAYOUT.areaX0) * k;
  const step = areaW / perRow;
  const cw = a.full.width; const ch = a.full.height;
  const gapY = 8 * k;
  const totalH = rows * ch + (rows - 1) * gapY;
  const top = Math.round((a.bg.height - totalH) / 2);
  for (let i = 0; i < per; i++) {
    const row = Math.floor(i / perRow);
    const col = i % perRow;
    const inRow = Math.min(perRow, per - row * perRow);
    const xRight = LAYOUT.areaX1 * k - (areaW - inRow * step) / 2;
    const x = Math.round(xRight - (col + 1) * step + (step - cw) / 2);
    const y = Math.round(top + row * (ch + gapY));
    const sprite = i < stamps ? a.full : i === per - 1 ? a.gift : i === stamps ? a.next : a.empty;
    blit(out, sprite, x, y);
  }
  const buf = PNG.sync.write(out, { colorType: 2 });
  if (cache.size > 300) cache.clear();
  cache.set(key, buf);
  return buf;
}
