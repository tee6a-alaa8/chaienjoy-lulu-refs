// نقشات القماش: نفس الرسمة تنعرض بالخزانة وتنطبع على ملابس الشخصية الحية.
import { BRAND_ICONS, brandIconPath } from '/shared/art.js';

const flower = (x, y, r) => `${[0, 1, 2, 3, 4].map((i) => `<circle cx="${(x + r * .62 * Math.sin(i * 1.2566)).toFixed(1)}" cy="${(y - r * .62 * Math.cos(i * 1.2566)).toFixed(1)}" r="${(r * .44).toFixed(1)}"/>`).join('')}<circle cx="${x}" cy="${y}" r="${(r * .2).toFixed(1)}" fill="#000" fill-opacity=".001"/>`;
const heart = (x, y, s) => `<path transform="translate(${x - 12 * s} ${y - 11 * s}) scale(${s})" d="M12 21C5 15.500 2 12 2 8a5.300 5.300 0 0 1 10-2.500A5.300 5.300 0 0 1 22 8c0 4-3 7.500-10 13z"/>`;
const star = (x, y, r) => `<path d="M${Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5; const q = i % 2 ? r * .46 : r; return `${(x + q * Math.sin(a)).toFixed(1)} ${(y - q * Math.cos(a)).toFixed(1)}`; }).join('L')}Z"/>`;
// كل بلاطة 128×128 وتتكرر بلا حد يبين
const TILES = {
  flower: () => flower(34, 36, 24) + flower(98, 100, 24) + '<circle cx="98" cy="30" r="5"/><circle cx="34" cy="98" r="5"/><circle cx="66" cy="66" r="3.500"/>',
  dots: () => '<circle cx="32" cy="32" r="13"/><circle cx="96" cy="96" r="13"/>',
  stripe: () => '<rect x="12" width="20" height="128"/><rect x="48" width="5" height="128"/><rect x="76" width="20" height="128"/><rect x="112" width="5" height="128"/>',
  heart: () => heart(34, 36, 1.75) + heart(98, 100, 1.75) + heart(98, 34, .7) + heart(34, 98, .7),
  star: () => star(34, 36, 23) + star(98, 100, 23) + star(100, 34, 8) + star(32, 98, 8),
  check: () => '<g fill-opacity=".5"><rect x="0" width="40" height="128"/><rect y="0" width="128" height="40"/></g><g fill-opacity=".75"><rect x="82" width="6" height="128"/><rect y="82" width="128" height="6"/></g>',
  gold: () => `<path fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" d="M64 6C40 24 40 44 64 58C88 44 88 24 64 6zM64 122C40 104 40 84 64 70C88 84 88 104 64 122zM6 64C24 40 44 40 58 64C44 88 24 88 6 64zM122 64C104 40 84 40 70 64C84 88 104 88 122 64z"/>${flower(0, 0, 17)}${flower(128, 0, 17)}${flower(0, 128, 17)}${flower(128, 128, 17)}<circle cx="64" cy="64" r="6"/><circle cx="64" cy="32" r="6"/><circle cx="64" cy="96" r="6"/><circle cx="32" cy="64" r="6"/><circle cx="96" cy="64" r="6"/>`,
  brand: () => [[32, 32], [96, 32], [32, 96], [96, 96]].map(([x, y], i) => brandIconPath(BRAND_ICONS[i], x - 19, y - 19, 38, '#fff')).join(''),
};
export const TILE = 128;
export const tileUrl = (key, color = '#fff') => (TILES[key] ? `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${TILE}" height="${TILE}" viewBox="0 0 ${TILE} ${TILE}" fill="${color}">${TILES[key]().replaceAll('#fff', color)}</svg>`)}` : '');

const lum = ([r, g, b]) => r * .3 + g * .59 + b * .11;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
// لون النقشة من لون القماش نفسه: أغمق عالفاتح وأفتح عالغامق، ونقشة المحل ذهبية عالغامق
export function inkOf(c, key) { const l = lum(c); if (key === 'gold') return l > .62 ? [.72, .48, .12] : [.96, .78, .40]; if (key === 'brand' && l < .5) return [.93, .74, .38]; return l > .6 ? c.map((v) => v * .68) : mix(c, [1, .97, .92], l > .3 ? .55 : .42); }
export const hexOf = (c) => `#${c.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('')}`;
export const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

const pics = new Map();
// البلاطة جاهزة للرسم بكرت الشاشة
export function tileCanvas(key) {
  if (!pics.has(key)) pics.set(key, (async () => { const im = new Image(TILE, TILE); im.src = tileUrl(key); await im.decode(); const c = document.createElement('canvas'); c.width = c.height = TILE; c.getContext('2d').drawImage(im, 0, 0, TILE, TILE); return c; })().catch((e) => { pics.delete(key); throw e; }));
  return pics.get(key);
}
