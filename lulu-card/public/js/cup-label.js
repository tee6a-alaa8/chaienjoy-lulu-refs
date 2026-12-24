// طبعة الكوب ملفوفة على سطحه الحقيقي: نفس كاميرا المجسم، فالكوب يدور صدگ والكتابة تلف وياه.
// شكل كل كوب: الارتفاع، نص قطر الفوگ والجوّه، ووين الطبعة وشكد تاخذ من اللفة
const SHAPE = {
  cold: { H: 4.0, T: 1.14, B: .80, z: [.35, 3.45], arc: 1.75, img: 'print-gold', off: .006 },
  hot: { H: 3.05, T: 1.12, B: .78, z: [.25, 2.72], arc: 1.75, img: 'print-rust', off: .006 },
  coffee: { H: 2.62, T: 1.27, B: .90, z: [.32, 2.3], arc: Math.PI * 2, img: 'print-wrap', off: .006 },
};
const W = 560, H = 860; const CY = -20, CZ = 6.6, TZ = 2.02; const F = 125 / 36 * H;
const D = Math.hypot(CY, CZ - TZ); const fy = -CY / D, fz = (TZ - CZ) / D; // اتجاه الكاميرا
const project = (r, a, z) => { const x = r * Math.cos(a), y = r * Math.sin(a) - CY, h = z - CZ; const dep = y * fy + h * fz, up = -y * fz + h * fy; return [W / 2 + F * x / dep, H / 2 - F * up / dep]; };
const rad = (s, z) => s.B + (s.T - s.B) * Math.max(0, Math.min(1.02, z / s.H)) + s.off;
const facing = (r, a, z) => { const n = [Math.cos(a), Math.sin(a)]; const p = [r * n[0], r * n[1]]; return -(p[0] * n[0] + (p[1] - CY) * n[1]) > 0; };
const ROWS = 7; const cache = new Map();
export const labelArt = (cup) => SHAPE[cup].img;
// نفس الطبعة كمثلثات لكرت الشاشة: [x, y, u, v, ولون الإضاءة r g b a]
const LIGHT = [[0, 20, 8, 4, .42], [.2, 20, 8, 4, .05], [.3, 255, 244, 220, .20], [.45, 255, 244, 220, 0], [.78, 20, 8, 4, .10], [1, 20, 8, 4, .46]]; const meshes = new Map();
function lit(t) { let i = 0; t = Math.min(1, Math.max(0, t)); while (i < LIGHT.length - 2 && t > LIGHT[i + 1][0]) i++; const a = LIGHT[i], b = LIGHT[i + 1], u = (t - a[0]) / (b[0] - a[0]); return [1, 2, 3, 4].map((k) => (a[k] + (b[k] - a[k]) * u) * (k === 4 ? 255 : 1)); }
export function labelMesh(cup, rot = 0, back = false) {
  const key = `${cup}|${back ? 1 : 0}`, old = meshes.get(key); if (old && Math.abs(old.q - rot) < .001) return old.A;
  const s = SHAPE[cup], N = Math.round(s.arc / .055), a0 = -Math.PI / 2 - s.arc / 2 + rot, R = F * s.T / D; const out = old?.out || new Float32Array(N * ROWS * 48); let n = 0;
  const at = (i, j) => { const z = s.z[1] - (s.z[1] - s.z[0]) * j / ROWS; const p = project(rad(s, z), a0 + s.arc * i / N, z); return [p[0], p[1], i / N, j / ROWS, ...(back ? [20, 10, 6, 191] : lit((p[0] - (W / 2 - R)) / (2 * R)))]; };
  for (let i = 0; i < N; i++) { const m = a0 + s.arc * (i + .5) / N; if (facing(rad(s, 2), m, 2) === back) continue; let a = at(i, 0), b = at(i + 1, 0); for (let j = 1; j <= ROWS; j++) { const d = at(i, j), e = at(i + 1, j); for (const p of [a, b, e, a, e, d]) { out.set(p, n); n += 8; } a = d; b = e; } }
  const A = out.subarray(0, n); meshes.set(key, { q: rot, out, A }); return A;
}
// لوحة جاهزة بيها الطبعة عند هاي الزاوية. back: الكتابة اللي بظهر الكوب الزجاجي
export function label(cup, im, rot = 0, back = false) {
  const q = Math.round(rot * 90) / 90; const key = `${cup}|${back ? 1 : 0}`; let e = cache.get(key); if (e && e.q === q) return e.cv;
  if (!e) { e = { cv: document.createElement('canvas') }; e.cv.width = W; e.cv.height = H; cache.set(key, e); } e.q = q;
  const s = SHAPE[cup], c = e.cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, W, H); c.imageSmoothingQuality = 'high';
  const N = Math.round(s.arc / .055), iw = im.width, ih = im.height; const a0 = -Math.PI / 2 - s.arc / 2 + q;
  for (let i = 0; i < N; i++) {
    const a = a0 + s.arc * i / N, b = a0 + s.arc * (i + 1) / N, m = (a + b) / 2; if (facing(rad(s, 2), m, 2) === back) continue;
    for (let j = 0; j < ROWS; j++) {
      const z1 = s.z[1] - (s.z[1] - s.z[0]) * j / ROWS, z0 = s.z[1] - (s.z[1] - s.z[0]) * (j + 1) / ROWS; const zm = (z0 + z1) / 2;
      const l = project(rad(s, zm), a, zm), r = project(rad(s, zm), b, zm), t = project(rad(s, z1), m, z1), d = project(rad(s, z0), m, z0);
      const sx = iw * i / N, sw = iw / N, sy = ih * j / ROWS, sh = ih / ROWS; // مربع صغير من الطبعة ينحط مايل حسب انحناء الكوب
      const ux = (r[0] - l[0]) / sw, uy = (r[1] - l[1]) / sw, vx = (d[0] - t[0]) / sh, vy = (d[1] - t[1]) / sh; const ox = (l[0] + r[0]) / 2 - ux * sw / 2 - vx * sh / 2, oy = (l[1] + r[1]) / 2 - uy * sw / 2 - vy * sh / 2;
      c.setTransform(ux, uy, vx, vy, ox, oy); const g = .6 / Math.max(.05, Math.hypot(ux, uy)); c.drawImage(im, sx, sy, sw, sh, -Math.min(g, sw * .4) / 2, 0, sw + Math.min(g, sw * .4), sh + .6 / Math.max(.05, Math.abs(vy)));
    }
  }
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-atop'; const R = F * s.T / D; const g = c.createLinearGradient(W / 2 - R, 0, W / 2 + R, 0);
  // نفس إضاءة الأستوديو: ضو من اليسار، وظل خفيف على الأطراف
  if (back) { g.addColorStop(0, 'rgba(20,10,6,.75)'); g.addColorStop(1, 'rgba(20,10,6,.75)'); } else { g.addColorStop(0, 'rgba(20,8,4,.42)'); g.addColorStop(.2, 'rgba(20,8,4,.05)'); g.addColorStop(.3, 'rgba(255,244,220,.20)'); g.addColorStop(.45, 'rgba(255,244,220,0)'); g.addColorStop(.78, 'rgba(20,8,4,.10)'); g.addColorStop(1, 'rgba(20,8,4,.46)'); }
  c.fillStyle = g; c.fillRect(0, 0, W, H); return e.cv;
}
