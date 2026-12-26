// عين موبايل المحل: الكاميرا الأمامية تتابع الوجه، وتوجّه الشخص، وتقص صور صغيرة لوجهه حتى يتعرف عليها السيرفر.
// المحرّك MediaPipe (Apache 2.0) محفوظ عندنا بـ vendor/face، وما ننادي أي موقع خارجي. ماكو علاقة بقفل الموبايل.

const V = '1.5.0', at = (f) => new URL(`../vendor/face/${f}?v=${V}`, import.meta.url).href;
const SIDE = 112, SPOTS = [[38.2946, 51.6963], [73.5318, 51.5014], [56.0252, 71.7366], [41.5493, 92.3655], [70.7299, 92.2041]]; // مكان العينين والخشم وطرفي الفم
const FRONT = 3, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const supported = () => !!navigator.mediaDevices?.getUserMedia && typeof WebAssembly === 'object';

let engine;
/** المحرّك ينزل مرة وحدة وينحفظ بالموبايل (حوالي 7 ميغا) */
export const load = () => (engine ??= (async () => {
  const { FaceLandmarker } = await import(at('vision_bundle.mjs'));
  return FaceLandmarker.createFromOptions({ wasmLoaderPath: at('vision_wasm_internal.js'), wasmBinaryPath: at('vision_wasm_internal.wasm') }, { baseOptions: { modelAssetPath: at('face_landmarker.task') }, runningMode: 'VIDEO', numFaces: 2, outputFaceBlendshapes: true });
})().catch((e) => { engine = null; throw e; }));

const WHY = { NotAllowedError: 'المتصفح مانع الكاميرا. اسمح بالكاميرا من إعدادات الموقع، أو ادخل برمزك', NotFoundError: 'ما لقينا كاميرا بهذا الجهاز. ادخل برمزك', NotReadableError: 'الكاميرا مستعملة ببرنامج ثاني. سدّه وجرّب مرة ثانية' };
export async function open(video) {
  if (!supported()) throw new Error('هذا المتصفح ما يفتح الكاميرا. افتح الصفحة من Chrome أو Safari');
  let s; try { s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 }, frameRate: { ideal: 30 } } }); } catch (e) { throw new Error(WHY[e?.name] ?? 'ما قدرنا نفتح الكاميرا. جرّب مرة ثانية، أو ادخل برمزك'); }
  video.srcObject = s; await video.play().catch(() => {});
  if (!video.videoWidth) await new Promise((ok) => { video.onloadedmetadata = ok; setTimeout(ok, 3000); });
  return () => { for (const t of s.getTracks()) t.stop(); video.srcObject = null; };
}

/** قياسات سريعة من نقاط الوجه. turn موجب = الشخص دار ليمينه */
export function gauge(r, W, H) {
  const L = r.faceLandmarks; if (!L?.length) return { n: 0 };
  const wide = (l) => Math.abs(l[454].x - l[234].x), big = [...L].sort((a, b) => wide(b) - wide(a)), l = big[0], i = L.indexOf(l);
  const seen = Math.min(W, H * .75) / W, half = (l[454].x - l[234].x) / 2, mid = (l[454].x + l[234].x) / 2, B = Object.fromEntries((r.faceBlendshapes?.[i]?.categories ?? []).map((c) => [c.categoryName, c.score]));
  const eye = (l[468].y + l[473].y) / 2, top = l[10].y, chin = l[152].y;
  return {
    n: big.filter((x) => wide(x) > wide(l) * .55).length, l, size: (chin - top), cx: .5 + (mid - .5) / seen, cy: (top + chin) / 2,
    turn: (mid - l[1].x) / (half || 1), nod: (l[1].y - eye) / ((chin - eye) || 1), roll: Math.atan2((l[473].y - l[468].y) * H, (l[473].x - l[468].x) * W) * 57.3,
    shut: Math.min(B.eyeBlinkLeft ?? 0, B.eyeBlinkRight ?? 0),
  };
}

/** يقص الوجه ويعدّله بحيث العيون والخشم والفم بنفس المكان دائماً */
const pad = () => { const c = document.createElement('canvas'); return { c, g: c.getContext('2d', { willReadFrequently: true }) }; };
const cut = pad(), less = pad();
function crop(video, l, W, H) {
  const P = [468, 473, 1, 61, 291].map((k) => [l[k].x * W, l[k].y * H]), n = 5; let mx = 0, my = 0, ux = 0, uy = 0, a = 0, b = 0, d = 0;
  for (let i = 0; i < n; i++) { mx += P[i][0] / n; my += P[i][1] / n; ux += SPOTS[i][0] / n; uy += SPOTS[i][1] / n; }
  for (let i = 0; i < n; i++) { const x = P[i][0] - mx, y = P[i][1] - my, u = SPOTS[i][0] - ux, v = SPOTS[i][1] - uy; a += x * u + y * v; b += x * v - y * u; d += x * x + y * y; }
  a /= d; b /= d; const tx = ux - a * mx + b * my, ty = uy - b * mx - a * my, k = Math.hypot(a, b); let src = video, q = 1;
  if (k < .5) { q = k * 2; less.c.width = Math.round(W * q); less.c.height = Math.round(H * q); less.g.imageSmoothingQuality = 'high'; less.g.drawImage(video, 0, 0, less.c.width, less.c.height); src = less.c; } // تصغير على مرحلتين حتى ما تخشن الصورة
  if (cut.c.width !== SIDE) cut.c.width = cut.c.height = SIDE; cut.g.setTransform(a / q, b / q, -b / q, a / q, tx, ty); cut.g.imageSmoothingQuality = 'high'; cut.g.drawImage(src, 0, 0);
  const px = cut.g.getImageData(0, 0, SIDE, SIDE).data, rgb = new Uint8Array(SIDE * SIDE * 3), Y = new Float32Array(SIDE * SIDE); let light = 0, sharp = 0, m = 0;
  for (let i = 0, j = 0, p = 0; i < px.length; i += 4, p++) { rgb[j++] = px[i]; rgb[j++] = px[i + 1]; rgb[j++] = px[i + 2]; Y[p] = px[i] * .3 + px[i + 1] * .59 + px[i + 2] * .11; }
  for (let y = 24; y < 100; y++) for (let x = 22; x < 90; x++) { const p = y * SIDE + x; light += Y[p]; sharp += Math.abs(4 * Y[p] - Y[p - 1] - Y[p + 1] - Y[p - SIDE] - Y[p + SIDE]); m++; }
  return { rgb, light: light / m, sharp: sharp / m };
}

/** شنو ينقص حتى تكون الوقفة زينة؟ */
const fix = (g) => (g.n === 0 ? 'none' : g.n > 1 ? 'two' : g.size < .34 ? 'far' : g.size > .86 ? 'near' : Math.abs(g.cx - .5) > .2 || Math.abs(g.cy - .5) > .2 ? 'centre' : null);
const straight = (g) => Math.abs(g.turn) < .3 && g.nod > .24 && g.nod < .58 && Math.abs(g.roll) < 16;
// كل حركة تنقاس من وقفة الشخص نفسه (z). far = الزاوية الأبعد وقت التسجيل، حتى نحفظ زاويتين مختلفتين لكل جهة.
// قسناها: لفّة 12 درجة = حوالي 0.36 بـ turn، ورفعة 12 درجة = حوالي 0.09 بـ nod.
// الصورة المسطحة خشمها ما يتحرك عن نص الوجه: حتى بلفّة 60 درجة ما توصل 0.2 بـ turn، ولهذا الدخول يطلب لفّة يمين أو يسار.
// اللي ما يوصل للزاوية الأبعد خلال 3 ثواني، نقبل منه الأقرب: كل رقبة وإلها حدها.
const tilt = (v, near, wide, far) => { const need = near + (wide - near) * far; return { p: clamp(v / need), ok: v > need }; };
const MOVES = {
  right: (g, z, far) => tilt(g.turn - z.turn, .32, .5, far), left: (g, z, far) => tilt(z.turn - g.turn, .32, .5, far),
  up: (g, z, far) => tilt(z.nod - g.nod, .045, .075, far), down: (g, z, far) => tilt(g.nod - z.nod, .045, .075, far),
};

/**
 * يتابع الوجه لحد ما تكتمل الخطوات، ويرجّع الصور ورا بعض: 3 من قدام، وبعدها لكل حركة صورة (each = 2 وقت التسجيل).
 * على كل تغيير ينادي on({ step, hint, p, dark }). إذا الوجه اختفى يرجع من البداية، حتى ما يتبدل الشخص بالنص.
 */
export async function scan(video, steps, { each = 1, on = () => {}, signal, limit = 40000 } = {}) {
  const eyes = await load(), t0 = performance.now(); let phase = 0, front = [], got = [], shots = [], z = {}, lost = 0, last = -1, dark = 0, stamp = 0, near = 0;
  const reset = () => { phase = 0; front = []; got = []; shots = []; };
  const total = 1 + steps.length, tell = (hint, part = 0) => on({ step: phase ? steps[phase - 1] : 'front', hint, p: (phase + clamp(part)) / total, dark: dark > 5 });
  for (;;) {
    await new Promise((ok) => { const id = setTimeout(ok, 120); (video.requestVideoFrameCallback ? (f) => video.requestVideoFrameCallback(f) : requestAnimationFrame)(() => { clearTimeout(id); ok(); }); });
    if (signal?.aborted) throw Object.assign(new Error('abort'), { code: 'abort' });
    const now = performance.now(); if (now - t0 > limit) throw new Error('طوّلت المحاولة. جرّب مرة ثانية، أو ادخل برمزك');
    if (video.readyState < 2 || video.currentTime === last) continue; last = video.currentTime;
    const W = video.videoWidth, H = video.videoHeight, g = gauge(eyes.detectForVideo(video, stamp = Math.max(stamp + 1, Math.round(now))), W, H), bad = fix(g);
    if (g.n !== 1) { if (++lost > 7) reset(); tell(bad); continue; } lost = 0;
    if (!phase) {
      if (bad || !straight(g)) { front = front.slice(-2); tell(bad ?? 'look', front.length / 8); continue; }
      const c = crop(video, g.l, W, H); dark = clamp(dark + (c.light < 78 ? 1 : -1), 0, 12);
      if (c.light < 34) { tell('dark'); continue; }
      front.push({ ...c, nod: g.nod, turn: g.turn, shut: g.shut }); tell('hold', front.length / 8);
      if (front.length < 8) continue;
      const best = front.filter((f) => f.shut < .42).sort((a, b) => b.sharp - a.sharp).slice(0, FRONT); if (best.length < FRONT) { front = front.slice(-4); continue; }
      const avg = (k) => front.reduce((s, f) => s + f[k], 0) / front.length; z = { nod: avg('nod'), turn: avg('turn') }; shots.push(...best.map((f) => f.rgb)); phase = 1;
      if (!steps.length) break; tell(null); continue;
    }
    const m = MOVES[steps[phase - 1]](g, z, got.length ? clamp(1 - (now - near) / 3000) : 0); tell(bad === 'far' || bad === 'near' ? bad : null, (got.length + m.p) / each);
    if (!m.ok) continue; got.push(crop(video, g.l, W, H).rgb); near = now; if (got.length < each) continue;
    shots.push(...got); got = []; if (++phase > steps.length) break; tell(null);
  }
  on({ step: 'sent', hint: null, p: 1, dark: dark > 5 });
  const out = new Uint8Array(shots.length * shots[0].length); shots.forEach((s, i) => out.set(s, i * s.length)); return out;
}
