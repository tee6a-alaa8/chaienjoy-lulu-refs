// يحوّل صورة وجه مقصوصة (112×112) إلى 128 رقم تمثّل الوجه. يشتغل بخيط وحده حتى ما يوقف السيرفر.
// النموذج SFace من OpenCV Zoo (Apache 2.0)، وكل ملفاته داخل السيرفر: ما ننادي أي خدمة خارجية.
import fs from 'node:fs';
import { parentPort } from 'node:worker_threads';
import * as ort from '../vendor/face/ort.wasm.min.mjs';

const at = (f) => new URL(`../vendor/face/${f}`, import.meta.url);
const SIDE = 112, PIXELS = SIDE * SIDE, SHOT = PIXELS * 3;
ort.env.logLevel = 'error';
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = at('').href;
ort.env.wasm.wasmBinary = fs.readFileSync(at('ort-wasm-simd-threaded.wasm'));
const ready = ort.InferenceSession.create(fs.readFileSync(at('face.onnx')), { executionProviders: ['wasm'], logSeverityLevel: 3 });

async function numbers(rgb) {
  const s = await ready, x = new Float32Array(SHOT);
  for (let i = 0; i < PIXELS; i++) for (let c = 0; c < 3; c++) x[c * PIXELS + i] = rgb[i * 3 + c];
  const v = Float32Array.from((await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, SIDE, SIDE]) }))[s.outputNames[0]].data);
  const n = Math.hypot(...v) || 1; return v.map((a) => a / n);
}

parentPort.on('message', async ({ id, shots }) => {
  try {
    const out = []; for (let i = 0; i < shots.length; i += SHOT) out.push(await numbers(shots.subarray(i, i + SHOT)));
    parentPort.postMessage({ id, out });
  } catch (e) { parentPort.postMessage({ id, error: String(e?.message || e) }); }
});
