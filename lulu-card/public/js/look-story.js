// صورة ستوري (1080×1920) بلوك الزبون: شخصيته بملابسها الحالية بالضبط، وخلفية المحل، واسم الستايل
import { toast, esc } from './common.js';
import { createPuppet } from './puppet.js';
import { lookOpts } from './look.js';

const load = (src) => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error(src)); im.src = src; });
// الشخصية الحية بوضعية ثابتة وبدقة عالية، بلوحة مخفية
async function portrait(card) {
  const cv = document.createElement('canvas'); cv.style.cssText = 'position:fixed;left:-2000px;top:0;width:620px;height:780px;pointer-events:none'; document.body.append(cv); let p = null;
  try { p = await createPuppet(cv, { ...lookOpts(card), still: true }); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; c.getContext('2d').drawImage(cv, 0, 0); return c; } finally { p?.destroy(); cv.remove(); }
}
export async function lookBlob(card, name) {
  const W = 1080, H = 1920; const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d');
  await Promise.all(['800 80px Tajawal', '700 40px Tajawal', "700 60px Quicksand", "400 50px 'CHA Name'"].map((f) => document.fonts.load(f, f.includes('CHA') ? '茶乙己' : f.includes('Quick') ? 'CHA' : 'ستايل 123').catch(() => {})));
  const [bg, who] = await Promise.all([load('img/room/bar.webp'), portrait(card)]);
  const bh = 1500, bw = bh * bg.width / bg.height; x.fillStyle = '#1d0c05'; x.fillRect(0, 0, W, H); x.filter = 'blur(4px) brightness(.9)'; x.drawImage(bg, -bw * .24, 60, bw, bh); x.filter = 'none';
  let g = x.createLinearGradient(0, 0, 0, H); for (const [p, c] of [[0, 'rgba(94,19,13,.95)'], [.24, 'rgba(94,19,13,.55)'], [.46, 'rgba(60,18,8,.10)'], [.74, 'rgba(70,16,9,.86)'], [.8, '#5E130D'], [1, '#4a0e09']]) g.addColorStop(p, c); x.fillStyle = g; x.fillRect(0, 0, W, H);
  g = x.createRadialGradient(W / 2, 960, 60, W / 2, 960, 620); g.addColorStop(0, 'rgba(255,206,120,.60)'); g.addColorStop(1, 'rgba(255,206,120,0)'); x.fillStyle = g; x.fillRect(0, 300, W, 1300);
  const text = (t, y, font, color, max = 940) => { x.font = font; x.fillStyle = color; x.textAlign = 'center'; x.direction = /[\u0600-\u06ff]/.test(t) ? 'rtl' : 'ltr'; const w = x.measureText(t).width; if (w > max) { x.save(); x.translate(W / 2, y); x.scale(max / w, max / w); x.fillText(t, 0, 0); x.restore(); } else x.fillText(t, W / 2, y); };
  x.direction = 'ltr'; x.textAlign = 'left'; x.fillStyle = '#FFF8EE'; x.font = '700 56px Quicksand'; const a = x.measureText('CHA i ENJOY').width; x.font = "400 52px 'CHA Name', serif"; const b = x.measureText('茶乙己').width; const lx = (W - a - b - 26) / 2; x.font = '700 56px Quicksand'; x.fillText('CHA i ENJOY', lx, 300); x.fillStyle = '#FFC46B'; x.font = "400 52px 'CHA Name', serif"; x.fillText('茶乙己', lx + a + 26, 300);
  text('ستايل اليوم', 396, '700 48px Tajawal', '#FFD98A'); text(name, 496, '800 92px Tajawal', '#FFF8EE');
  const hh = 1010, ww = hh * who.width / who.height, fy = 1540; x.save(); x.fillStyle = 'rgba(30,6,2,.45)'; x.filter = 'blur(14px)'; x.beginPath(); x.ellipse(W / 2, fy - 24, 210, 26, 0, 0, 7); x.fill(); x.restore(); x.drawImage(who, (W - ww) / 2, fy - hh, ww, hh);
  const first = (card.name || '').trim().split(/\s+/)[0]; if (first) text(`لوك ${first}`, 1632, '800 66px Tajawal', '#FFF8EE', 860); text('من خزانة كارت الوفاء', 1704, '700 44px Tajawal', '#FFD98A'); text('@chaienjoy_mosul', 1784, '700 36px Quicksand', 'rgba(255,248,238,.88)');
  return new Promise((ok, no) => cv.toBlob((o) => (o ? ok(o) : no(new Error('blob'))), 'image/jpeg', .93));
}
const nameOf = (card) => { const w = card.kitchen.wardrobe; const l = card.look; return [w.today, ...w.looks].find((x) => x.color === l.color && x.pat === (l.pat || 'plain') && x.prop === (l.prop || 'none'))?.name || 'على ذوقي'; };
export async function shareLook(card, g) {
  const blob = await lookBlob(card, nameOf(card)); const file = new File([blob], 'cha-i-enjoy-look.jpg', { type: 'image/jpeg' });
  // لوحة صغيرة: يشوفها أول، وبعدها يشاركها بضغطة (المتصفح ما يسمح بالمشاركة إلا ويا ضغطة جديدة)
  const url = URL.createObjectURL(blob); const d = document.createElement('dialog'); d.className = 'lks'; d.setAttribute('aria-label', 'صورة لوكك');
  d.innerHTML = `<img src="${esc(url)}" alt="صورة اللوك" width="270" height="480"><div><button type="button" class="btn gold" value="go">${g('شارك اللوك', 'شاركي اللوك')}</button><button type="button" class="btn ghost" value="x">${g('ارجع', 'ارجعي')}</button></div>`;
  d.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (e.target === d || b?.value === 'x') { d.close(); return; } if (!b) return;
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); d.close(); return; } catch (err) { if (err.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = url; a.download = file.name; document.body.append(a); a.click(); a.remove(); toast(g('نزلت الصورة، انشرها بالستوري 📸', 'نزلت الصورة، انشريها بالستوري 📸')); d.close();
  });
  d.addEventListener('close', () => { d.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000); }); document.body.append(d); d.showModal();
}
