// سرعة الموبايل: كل الشخصيات تقيس سوة شكد ياخذ الإطار، وإذا الموبايل يتعب نقلل دقة الرسم وعدد مراته شوية شوية.
// الموبايل السريع ما يتغير عليه شي. وإذا التقليل ما فاد (مثلاً وضع توفير الطاقة يحدد الشاشة بـ 30 إطار)، نرجّع الجودة كاملة ونثبّتها.
const LEVELS = [{ dpr: 2, gap: 0 }, { dpr: 1.5, gap: 0 }, { dpr: 1.5, gap: 30 }, { dpr: 1.5, gap: 45 }]; // ما ننزل تحت 1.5 حتى تبقى الشخصية واضحة
 const NEED = 40; // إطار قبل كل قرار
let level = 0, ms = 0, n = 0, last = 0, before = 0, fixed = false, quiet = 0;
export function pace(now) {
  if (now === last) return; const d = now - last; last = now; if (fixed) return; if (d > 180) { n = 0; ms = 0; return; } // رجع من صفحة ثانية أو وگفة تحميل
  if (n++ < 8) return; ms += (d - ms) / Math.min(n - 8, 30); if (n < NEED + 8) return; const avg = ms; n = 0; ms = 0;
  if (before && avg > before * .9) { level--; before = 0; fixed = true; return; } if (avg > 21 && level < LEVELS.length - 1) { before = avg; level++; } else { before = 0; if (level) fixed = true; }
}
export const quality = () => LEVELS[level];
// الإصبع يمرر الصفحة أو يلعب بالكارت: بالموبايل البطيء الشخصيات الواگفة تنتظر لحظة حتى ما تتقطع الحركة
export const busy = (time = 160) => { quiet = Math.max(quiet, performance.now() + time); };
// ننتظر الإصبع يوگف عن التمرير، حتى التجهيز الثقيل ما يصير بنص الحركة
export const calmDown = async () => { while (performance.now() < quiet) await new Promise((ok) => setTimeout(ok, 60)); };
export const hushed = (now) => level > 0 && now < quiet;
addEventListener('scroll', () => busy(), { passive: true, capture: true });
