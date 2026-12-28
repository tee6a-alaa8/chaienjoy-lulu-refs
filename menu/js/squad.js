// عمر وياسمين يم كوب البروتين على المسرح: يتمرنون وهم واگفين على أقراص حديد طايرة، يمين ويسار الكوب.
// فيديو واحد صغير بيه الاثنين (tools/squad.py): النص الفوگاني ألوانهم والجوّاني حدودهم. وإذا الفيديو ما اشتغل تبقى صورتهم بنفس المكان.
import { v } from './rev.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ramp = (x, a, b) => clamp((x - a) / (b - a)), out = (t) => 1 - (1 - t) ** 3, mix = (a, b, t) => a + (b - a) * t;
/** نسبة عرض مكان كل شخصية لارتفاعه بالملف */
export const CELL = 416 / 720;
/** نص عرض كل واحد من مكانه، حتى ما ينقص من حافة الشاشة */
const WIDE = [0.47, 0.39];
/** بالملي ثانية لنقل اللقطة: فوق الأول نخفف، وفوق الثاني نثبّت الصورة */
const SLOW = 5, STUCK = 14;
/** منو يطلعون وياه: مشاريب البروتين بس */
export const TEAM = (d) => d?.cat === 'protein';

export class Squad {
  constructor(gl, still) { this.gl = gl; this.still = still; this.cost = 0; this.fed = 0; this.odd = 0; }
  /** الفيديو ما ينزل إلا من يوگف الزبون على مشروب بروتين، ويوگف أول ما يطلع منه */
  live(on) {
    if (this.still) return; let x = this.vid; if (on && !x) {
      x = this.vid = document.createElement('video'); Object.assign(x, { muted: true, loop: true, playsInline: true, preload: 'auto', disablePictureInPicture: true }); x.setAttribute('playsinline', ''); x.setAttribute('muted', ''); x.src = v(new URL('../img/p/squad.mp4', import.meta.url).href);
      const tick = () => { this.fresh = true; x.requestVideoFrameCallback?.(tick); }; if (x.requestVideoFrameCallback) x.requestVideoFrameCallback(tick);
    }
    if (!x || on === this.run) return; this.run = on; if (on) x.play().catch(() => { this.run = null; this.still = true; }); else x.pause();
  }
  /** نقيس شكد ياخذ الموبايل حتى ينقل لقطة وحدة. الموبايل القوي: كل اللقطات. المتوسط: نص اللقطات، وتوكف وقت السحب والسكرول. الضعيف: يبقون صورة، والمنيو يبقى سلس */
  feed(x, busy) {
    if (this.cost > SLOW && (busy || (this.odd ^= 1))) return; const a = performance.now(); if (!this.t) this.t = this.gl.live(); this.gl.feed(this.t, x);
    const c = performance.now() - a; if (++this.fed > 2) this.cost = this.fed === 3 ? c : mix(this.cost, c, 0.25); if (this.fed > 5 && this.cost > STUCK) { this.still = true; x.pause(); }
  }
  /** اللقطة الحالية كصورة للرسم */
  frame(busy) {
    const { gl, vid: x } = this, g = gl.g, s = gl.tex('p/squad'); if (this.g !== g) { this.g = g; this.t = null; }
    if (x && x.readyState > 1 && x.videoWidth) {
      if (!x.requestVideoFrameCallback && x.currentTime !== this.last) { this.last = x.currentTime; this.fresh = true; }
      if (this.fresh && !this.still) { this.fresh = false; this.feed(x, busy); }
    }
    return this.t?.ok ? this.t : s.ok ? s : null;
  }
  /** o: { x مركز الكوب، y، h ارتفاعه، hw نص عرضه، W عرض الشاشة، dir جهة ياسمين (يم الشريط)، p القصة، near القرب، q المكونات، un، off البعد عن الوسط، close النهاية، wide، low، time، in } */
  draw(o) {
    if (!this.gl.po) return; const T = this.frame(o.busy), seen = clamp(1 - o.off * 1.9) * o.in; if (!T || seen <= 0) return;
    const shelf = (1 - ramp(o.p, 0.05, 0.42)) * o.un + 1 - o.un, foot = o.y + o.h * 0.5;
    for (const i of [0, 1]) {
      const s = i ? o.dir : -o.dir, t = out(ramp(o.q, 0.04 + i * 0.36, 0.86 + i * 0.36)) * o.un, bob = o.time ? Math.sin(o.time * 1.05 + i * 2.2) : 0, k = i ? 0.94 : 1; // ياسمين أقصر شوية
      const put = (h, gap, y, rot, dim, al) => { const w = h * CELL, half = w * WIDE[i], x = clamp(o.x + s * (o.hw + w * gap), half + 6, o.W - half - (i && !o.wide ? 42 : 6)); this.gl.actor(T, i, x, y, w, h, rot, dim, al); };
      // على الرف: واگفين يم قاعدة الكوب
      if (shelf > 0.01) put(o.h * (o.wide ? 0.5 : o.low ? 0.62 : 0.66) * k, 0.3 + o.near * 0.8, foot + o.h * 0.014 + bob * 3, bob * 0.008, 1, seen * shelf);
      // بالقصة: يصعدون من جوّه على أقراصهم ويوگفون بصفّ الكوب
      if (t > 0.01) put(o.h * (o.wide ? 0.62 : o.low ? 0.8 : 0.74) * k * mix(0.84, 1, t) * (1 - 0.06 * o.close), 0.27, foot + o.h * (0.03 + 0.34 * (1 - t)) + bob * 4, bob * 0.01, mix(0.6, 1, t), seen * ramp(t, 0.04, 0.5));
    }
  }
}
