// صورة ستوري جاهزة للفايز (1080×1920): شخصيته بس على طبل مركزه، بلا أسماء غيره
import { fullCharImg, toast } from './common.js';
import { LEVELS, starsN, posName } from '/shared/league.js';

const load = (src) => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error(src)); im.src = src; });
const SPOT = { 1: [50.1, 19], 2: [81.3, 33], 3: [19, 42] }; // مكان الوگوف على كل طبل (% من صورة المنصة)

export async function storyBlob(r, me) {
  const W = 1080, H = 1920; const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d');
  await Promise.all(['800 80px Tajawal', '700 40px Tajawal', "700 60px Quicksand", "400 50px 'CHA Name'"].map((f) => document.fonts.load(f, f.includes('CHA') ? '茶乙己' : f.includes('Quick') ? 'CHA' : 'دوري 123').catch(() => {})));
  const onStage = r.pos <= 3; const [bg, pod, badge, star, who] = await Promise.all([load('img/room/bar.webp'), load('img/league/podium.webp'), load(`img/league/${(r.move > 0 ? r.next : r.level).key}.webp`), load('img/league/star.webp'), load(me.char ? fullCharImg(me.char, me.stage || 0) : 'img/stickers/bunduq-top.webp')]);
  // خلفية: بار المحل، وضوء دافئ، وأحمر البراند
  const bh = 1290, bw = bh * bg.width / bg.height; x.fillStyle = '#1d0c05'; x.fillRect(0, 0, W, H); x.filter = 'blur(5px) brightness(.78)'; x.drawImage(bg, -bw * .24, 0, bw, bh); x.filter = 'none';
  let g = x.createLinearGradient(0, 0, 0, H); for (const [p, c] of [[0, 'rgba(94,19,13,.93)'], [.3, 'rgba(94,19,13,.5)'], [.5, 'rgba(60,18,8,.15)'], [.66, '#3a0f08'], [1, '#5E130D']]) g.addColorStop(p, c); x.fillStyle = g; x.fillRect(0, 0, W, H);
  g = x.createRadialGradient(W / 2, 900, 40, W / 2, 900, 640); g.addColorStop(0, 'rgba(255,206,120,.62)'); g.addColorStop(1, 'rgba(255,206,120,0)'); x.fillStyle = g; x.fillRect(0, 200, W, 1400);
  const text = (t, y, font, color, max = 960) => { x.font = font; x.fillStyle = color; x.textAlign = 'center'; x.direction = /[\u0600-\u06ff]/.test(t) ? 'rtl' : 'ltr'; const w = x.measureText(t).width; if (w > max) { x.save(); x.translate(W / 2, y); x.scale(max / w, max / w); x.fillText(t, 0, 0); x.restore(); } else x.fillText(t, W / 2, y); };
  // الاسم الصيني بخط المحل، ويا الاسم الإنكليزي
  x.direction = 'ltr'; x.textAlign = 'left'; x.fillStyle = '#FFF8EE'; x.font = '700 54px Quicksand'; const a = x.measureText('CHA i ENJOY').width; x.font = "400 50px 'CHA Name', serif"; const b = x.measureText('茶乙己').width; let lx = (W - a - b - 26) / 2; x.font = '700 54px Quicksand'; x.fillText('CHA i ENJOY', lx, 292); x.fillStyle = '#FFC46B'; x.font = "400 50px 'CHA Name', serif"; x.fillText('茶乙己', lx + a + 26, 290);
  const f = me.gender === 'f'; const title = onStage ? `المركز ${posName(r.pos)}` : `${f ? 'صعدتي' : 'صعدت'} للدوري ${r.next.name}`.replace('صعدتي', 'صعدت');
  text(title, 440, '800 112px Tajawal', '#FFF8EE'); text(`بدوري لولو ${r.level.name} 🏆`, 530, '700 54px Tajawal', '#FFD98A');
  // المنصة وشخصية الفايز
  const pw = 1120, ph = pw * pod.height / pod.width, px = (W - pw) / 2, py = 1090; x.drawImage(pod, px, py, pw, ph);
  const [sx, sy] = SPOT[onStage ? r.pos : 1]; const hh = r.pos === 1 || !onStage ? 610 : 540, ww = hh * who.width / who.height; const fx = px + pw * sx / 100, fy = py + ph * sy / 100;
  x.save(); x.fillStyle = 'rgba(40,10,4,.38)'; x.filter = 'blur(9px)'; x.beginPath(); x.ellipse(fx, fy, ww * .3, 17, 0, 0, 7); x.fill(); x.restore(); x.drawImage(who, fx - ww / 2, fy - hh + 6, ww, hh);
  const bz = 210; x.save(); x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 26; x.shadowOffsetY = 12; x.drawImage(badge, r.pos === 2 ? 118 : W - 118 - bz, 640, bz, bz * badge.height / badge.width); x.restore();
  text(me.name, 1640, '800 74px Tajawal', '#FFF8EE', 860);
  const st = starsN(r.stars); x.font = '700 48px Tajawal'; const sw = x.measureText(`${st} هذا الأسبوع`).width; text(`${st} هذا الأسبوع`, 1712, '700 48px Tajawal', '#FFD98A'); x.drawImage(star, W / 2 + sw / 2 + 14, 1668, 52, 52 * star.height / star.width);
  text('@chaienjoy_mosul', 1800, '700 36px Quicksand', 'rgba(255,248,238,.85)');
  return new Promise((ok) => cv.toBlob(ok, 'image/jpeg', .92));
}

export async function shareStory(r, me, f) {
  const blob = await storyBlob(r, me); const file = new File([blob], 'cha-i-enjoy-league.jpg', { type: 'image/jpeg' });
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast(f ? 'نزلت الصورة، انشريها بالستوري 📸' : 'نزلت الصورة، انشرها بالستوري 📸');
}
export const levelImg = (k) => LEVELS.find((l) => l.key === k)?.img || LEVELS[0].img;
