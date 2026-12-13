// يرسم شريط كارت الوفاء (Apple Wallet، وصورة Google Wallet):
// خلفية الأحمر الصيني + صورة الزبون (شخصيته من عائلة لولو بطور رتبته، أو صورته) داخل البوابة القمرية الذهبية على اليمين
// + الأختام (10 أكواب): المختومة (كل ختم بأيقونة من أيقونات CHA i ENJOY)، الكوب الجاي (يتعبى بالنقاط)، والفارغة،
//   تتعبى من اليمين لليسار؛ وبعدها الكوب المجاني بعمود لوحده.
// الصور الأساسية بمجلد pass-assets (ترسمها scripts/render-assets.js)، وصور الأطوار بـ pass-assets/chars.
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import { ROOT } from '../config.js';
import { avatarOf } from '../loyalty.js';
import { avatarImage, squareResize } from '../photos.js';
import { getSettings } from '../db.js';
import { characterByKey } from '../shared/program.js';

const DIR = path.join(ROOT, 'pass-assets');
const SCALES = { 1: '', 2: '@2x', 3: '@3x' };
const ICONS = ['gem', 'star', 'flower', 'bloom'];
const cache = new Map();
const charCache = new Map();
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
      full: ICONS.map((ic) => load(`cup-full-${ic}${suf}.png`)), empty: load(`cup-empty${suf}.png`), gift: load(`cup-gift${suf}.png`), ready: load(`cup-ready${suf}.png`),
      next: [load(`cup-next${suf}.png`), ...[1, 2, 3].map((lv) => load(`cup-next-${lv}${suf}.png`))],
    };
  }
  return base;
}

function mix(dst, x, y, [r, g, b], alpha) {
  if (x < 0 || y < 0 || x >= dst.width || y >= dst.height) return;
  const i = (dst.width * y + x) << 2;
  dst.data[i] = Math.round(dst.data[i] * (1 - alpha) + r * alpha);
  dst.data[i + 1] = Math.round(dst.data[i + 1] * (1 - alpha) + g * alpha);
  dst.data[i + 2] = Math.round(dst.data[i + 2] * (1 - alpha) + b * alpha);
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

// الشخصية بطورها داخل دائرة بخلفية ذهبية دافية (نفس ستايل الكارت)
function charAvatar(key, stage, d) {
  const id = `${key}:${stage}:${d}`;
  if (charCache.has(id)) return charCache.get(id);
  const file = path.join(DIR, 'chars', `${key}-${stage}.png`);
  const src = PNG.sync.read(fs.readFileSync(fs.existsSync(file) ? file : path.join(DIR, 'chars', 'lulu-0.png')));
  const img = squareResize({ width: src.width, height: src.height, data: src.data }, d);
  const out = { width: d, height: d, data: Buffer.alloc(d * d * 4) };
  const r = d / 2;
  for (let y = 0; y < d; y++) {
    for (let x = 0; x < d; x++) {
      // radial-gradient(circle at 50% 40%, #FFF3D6, #F3C77E 75%, #E2A54E)
      const t = Math.min(1, Math.hypot(x - r, y - d * 0.4) / (d * 0.62));
      const c = t < 0.75 ? lerp([255, 243, 214], [243, 199, 126], t / 0.75) : lerp([243, 199, 126], [226, 165, 78], (t - 0.75) / 0.25);
      const i = (y * d + x) * 4;
      out.data[i] = c[0]; out.data[i + 1] = c[1]; out.data[i + 2] = c[2]; out.data[i + 3] = 255;
    }
  }
  blit(out, img, 0, Math.round(d * 0.02));
  const masked = circleMask(out);
  if (charCache.size > 120) charCache.clear();
  charCache.set(id, masked);
  return masked;
}
const lerp = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

function avatarLayer(card, scale) {
  const av = avatarOf(card);
  const d = Math.round(LAYOUT.avatar * scale);
  if (av.kind === 'char') {
    const key = characterByKey(av.key) ? av.key : 'lulu';
    return { key: `c:${key}:${av.stage || 0}`, img: charAvatar(key, av.stage || 0, d) };
  }
  const img = avatarImage(card, d);
  if (!img) return { key: 'c:lulu:0', img: charAvatar('lulu', 0, d) };
  return { key: `${av.kind}:${card.id}:${av.v}`, img: circleMask(img) };
}

// card: صف الكارت من قاعدة البيانات (stamps + avatar + photo_v/styled_v)
export function stripPng(scale, per, card) {
  const stamps = card.stamps;
  const ready = card.rewards > 0; // عنده كوب مجاني: آخر كوب يضوي
  const av = avatarLayer(card, scale);
  // النقاط تعبّي الكوب الجاي: 0 = فارغ، 1..3 = ربع / نص / ثلاث أرباع
  const settings = getSettings();
  const perPts = Math.max(10, Number(settings.points_per_stamp) || 100);
  const level = settings.points_enabled ? Math.min(3, Math.floor(((card.points || 0) / perPts) * 4)) : 0;
  const key = `${scale}:${per}:${stamps}:${ready ? 1 : 0}:${level}:${av.key}`;
  if (cache.has(key)) return cache.get(key);
  const a = assets()[scale];
  const out = new PNG({ width: a.bg.width, height: a.bg.height });
  a.bg.data.copy(out.data);
  const k = scale;

  // الصورة + الإطار الذهبي
  const d = av.img.width;
  blit(out, av.img, Math.round(LAYOUT.avatarCx * k - d / 2), Math.round(LAYOUT.avatarCy * k - d / 2));
  blit(out, a.ring, Math.round(LAYOUT.avatarCx * k - a.ring.width / 2), Math.round(LAYOUT.avatarCy * k - a.ring.height / 2));

  // الأختام (per كوب) بصف أو صفين، وبعدها عمود الكوب المجاني لوحده (الكوب رقم per+1) ويا فاصل ذهبي
  const rows = per <= 6 ? 1 : 2;
  const perRow = Math.ceil(per / rows);
  const cw = a.empty.width; const ch = a.empty.height;
  const giftW = (perRow > 5 ? 36 : 46) * k;
  const giftX0 = LAYOUT.areaX0 * k;
  const gridX0 = giftX0 + giftW + 8 * k;
  const gridX1 = LAYOUT.areaX1 * k;
  const step = (gridX1 - gridX0) / perRow;
  const gapY = 8 * k;
  const totalH = rows * ch + (rows - 1) * gapY;
  const top = Math.round((a.bg.height - totalH) / 2);
  for (let i = 0; i < per; i++) {
    const row = Math.floor(i / perRow);
    const col = i % perRow;
    const inRow = Math.min(perRow, per - row * perRow);
    const xRight = gridX1 - ((perRow - inRow) * step) / 2;
    const x = Math.round(xRight - (col + 1) * step + (step - cw) / 2);
    const y = Math.round(top + row * (ch + gapY));
    blit(out, i < stamps ? a.full[i % ICONS.length] : i === stamps ? a.next[level] : a.empty, x, y);
  }
  // فاصل ذهبي رفيع
  const lineX = Math.round(gridX0 - 4 * k);
  for (let y = top; y < top + totalH; y++) {
    const fade = Math.sin(((y - top) / totalH) * Math.PI);
    for (let t = 0; t < Math.max(1, Math.round(k * 0.8)); t++) mix(out, lineX + t, y, [233, 180, 76], 0.75 * fade);
  }
  // الكوب المجاني: يضوي إذا عنده كوب جاهز
  const gift = ready ? a.ready : a.gift;
  blit(out, gift, Math.round(giftX0 + (giftW - cw) / 2), Math.round((a.bg.height - ch) / 2));
  const buf = PNG.sync.write(out, { colorType: 2 });
  if (cache.size > 300) cache.clear();
  cache.set(key, buf);
  return buf;
}
