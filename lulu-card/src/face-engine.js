// يشغّل خيط التعرّف وقت الحاجة، ويطفّيه بعد 10 دقايق بدون شغل حتى ترجع الذاكرة للسيرفر.
import { Worker } from 'node:worker_threads';

export const SHOT = 112 * 112 * 3; // صورة وجه وحدة: RGB بدون ضغط
const IDLE = 10 * 60000, SLOW = 20000;
let worker = null, timer, seq = 0, stub = null;
const jobs = new Map();

function stop(why) {
  const w = worker; worker = null; clearTimeout(timer);
  for (const j of jobs.values()) { clearTimeout(j.t); j.no(new Error(why)); } jobs.clear();
  w?.terminate();
}
function start() {
  if (!worker) {
    const w = worker = new Worker(new URL('./face-worker.js', import.meta.url));
    w.on('message', ({ id, out, error }) => { const j = jobs.get(id); if (!j) return; jobs.delete(id); clearTimeout(j.t); if (!jobs.size) w.unref(); if (error) j.no(new Error(error)); else j.ok(out); });
    w.on('error', (e) => { if (worker === w) stop(e.message); }); w.on('exit', () => { if (worker === w) stop('توقف خيط التعرّف'); });
    w.unref();
  }
  clearTimeout(timer); timer = setTimeout(() => { if (!jobs.size) stop('idle'); }, IDLE); timer.unref();
  return worker;
}
/** نجهّزه أول ما تنفتح الكاميرا، حتى يكون حاضر من توصل الصور */
export const warm = () => { if (!stub) start(); };
/** صور مقصوصة ورا بعض ← 128 رقم لكل صورة */
export function embed(shots) {
  if (stub) return stub(shots);
  return new Promise((ok, no) => {
    const w = start(), id = ++seq; w.ref();
    jobs.set(id, { ok, no, t: setTimeout(() => stop('التعرّف تأخر'), SLOW) });
    w.postMessage({ id, shots: Uint8Array.from(shots) });
  });
}
export const useStub = (fn) => { stub = fn; }; // للفحوصات بس
