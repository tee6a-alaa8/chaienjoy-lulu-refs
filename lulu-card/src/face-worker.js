// يحوّل صورة وجه مقصوصة إلى 256 رقم تمثّل الوجه. يشتغل بخيط وحده حتى ما يوقف السيرفر، وما ننادي أي خدمة خارجية.
// موديلين مختلفين ينظرون لنفس الوجه، وكل واحد يعوّض غلط الثاني (المتشابهين ما يغلطون بيهم الاثنين سوا):
// 1) SFace من OpenCV Zoo ‏(Apache 2.0)   2) شبكة dlib من Davis King ‏(CC0)، بأوزان face-api المضغوطة (MIT).
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { parentPort } from 'node:worker_threads';
import * as ort from '../vendor/face/ort.wasm.min.mjs';

const jpeg = createRequire(import.meta.url)('jpeg-js');
const at = (f) => new URL(`../vendor/face/${f}`, import.meta.url);
const BIG = 150, SMALL = 112; // كل صورة بيها قصّتين جنب بعض: 150×150 لموديل dlib، و112×112 لموديل SFace
ort.env.logLevel = 'error';
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = at('').href;
ort.env.wasm.wasmBinary = fs.readFileSync(at('ort-wasm-simd-threaded.wasm'));
const model = (f) => ort.InferenceSession.create(fs.readFileSync(at(f)), { executionProviders: ['wasm'], logSeverityLevel: 3 });
const ready = (async () => { const one = await model('face.onnx'), two = await model('face2.onnx'); await one.run(feed(one, blank(), 0, SMALL)); await two.run(feed(two, blank(), 0, BIG)); return { one, two }; })();

function blank() { return { width: BIG + SMALL, height: BIG, data: new Uint8Array((BIG + SMALL) * BIG * 4) }; }
/** مربع من الصورة (يبدي من العمود x0) بترتيب قنوات RGB. mirror = نفس الوجه بالمراية */
function feed(s, img, x0, side, mirror) {
  const n = side * side, x = new Float32Array(n * 3);
  for (let r = 0; r < side; r++) for (let c = 0; c < side; c++) { const i = (r * img.width + x0 + (mirror ? side - 1 - c : c)) * 4, o = r * side + c; x[o] = img.data[i]; x[o + n] = img.data[i + 1]; x[o + 2 * n] = img.data[i + 2]; }
  return { [s.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, side, side]) };
}
const run = async (s, img, x0, side, mirror) => (await s.run(feed(s, img, x0, side, mirror)))[s.outputNames[0]].data;
const unit = (v) => { const n = Math.hypot(...v) || 1; return v.map((a) => a / n); };
async function numbers(bytes, flip) {
  const { one, two } = await ready, img = jpeg.decode(bytes, { useTArray: true, formatAsRGBA: true, maxResolutionInMP: 1, maxMemoryUsageInMB: 32 });
  if (img.width !== BIG + SMALL || img.height !== BIG) throw new Error('bad_shot');
  let a = unit(Float32Array.from(await run(one, img, BIG, SMALL))), b = Float32Array.from(await run(two, img, 0, BIG));
  if (flip) { const c = unit(Float32Array.from(await run(one, img, BIG, SMALL, true))), d = await run(two, img, 0, BIG, true); a = unit(a.map((x, i) => x + c[i])); b = b.map((x, i) => (x + d[i]) / 2); }
  const out = new Float32Array(256); out.set(a); out.set(b, 128); return out;
}

let turn = Promise.resolve(); // وحدة ورا وحدة
parentPort.on('message', ({ id, shots, flip }) => {
  turn = turn.then(async () => {
    try { const out = []; for (const s of shots) out.push(await numbers(s, flip)); parentPort.postMessage({ id, out }); }
    catch (e) { parentPort.postMessage({ id, error: String(e?.message || e) }); }
  });
});
