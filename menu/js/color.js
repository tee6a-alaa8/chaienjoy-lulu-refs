// ألوان المسرح: لون الخلفية يجي من المشروب، ولون الكلام ينختار حتى يبقى واضح دائماً
export const INK = '#14180c';
export const CREAM = '#fff6e2';
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lum = (h) => { const [r, g, b] = rgb(h).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
/** حبر غامق أو كريمي: الأوضح فوق هذا اللون */
export const inkOn = (bg) => (contrast(bg, INK) >= contrast(bg, CREAM) ? INK : CREAM);
export const mixHex = (a, b, t) => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
/** ضوء المسرح الغامق ومسحة من لون المشروب */
export const dusk = (tint) => mixHex(INK, tint, 0.13);
