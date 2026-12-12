// يرسم شريط الأكواب بكارت Apple: خلفية + كوب مليان لكل ختم وكوب فارغ للباقي.
// الصور الأساسية بمجلد pass-assets (ترسمها scripts/render-assets.js).
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import { ROOT } from '../config.js';

const DIR = path.join(ROOT, 'pass-assets');
const SCALES = { 1: '', 2: '@2x', 3: '@3x' };
const cache = new Map();
let base = null;

function load(name) { return PNG.sync.read(fs.readFileSync(path.join(DIR, name))); }

function assets() {
  if (base) return base;
  base = {};
  for (const [s, suf] of Object.entries(SCALES)) {
    base[s] = { bg: load(`strip-bg${suf}.png`), full: load(`cup-full${suf}.png`), empty: load(`cup-empty${suf}.png`) };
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

// منطقة الأكواب (بالنقاط @1x): يمين الشريط، ولولو على اليسار ضمن الخلفية
export const LAYOUT = { width: 375, height: 123, areaX0: 124, areaX1: 362, perRow: 6 };

export function stripPng(scale, per, stamps) {
  const key = `${scale}:${per}:${stamps}`;
  if (cache.has(key)) return cache.get(key);
  const a = assets()[scale];
  const out = new PNG({ width: a.bg.width, height: a.bg.height });
  a.bg.data.copy(out.data);
  const k = a.bg.width / LAYOUT.width;
  const rows = Math.ceil(per / LAYOUT.perRow);
  const cw = a.full.width; const ch = a.full.height;
  const areaW = (LAYOUT.areaX1 - LAYOUT.areaX0) * k;
  const gapY = 6 * k;
  const totalH = rows * ch + (rows - 1) * gapY;
  const top = Math.round((a.bg.height - totalH) / 2);
  for (let i = 0; i < per; i++) {
    const row = Math.floor(i / LAYOUT.perRow);
    const inRow = Math.min(LAYOUT.perRow, per - row * LAYOUT.perRow);
    const col = i % LAYOUT.perRow;
    const step = areaW / LAYOUT.perRow;
    // من اليمين لليسار (عربي): أول ختم يمين
    const rowW = inRow * step;
    const xRight = LAYOUT.areaX1 * k - (areaW - rowW) / 2;
    const x = Math.round(xRight - (col + 1) * step + (step - cw) / 2);
    const y = Math.round(top + row * (ch + gapY));
    blit(out, i < stamps ? a.full : a.empty, x, y);
  }
  const buf = PNG.sync.write(out, { colorType: 2 });
  if (cache.size > 300) cache.clear();
  cache.set(key, buf);
  return buf;
}
