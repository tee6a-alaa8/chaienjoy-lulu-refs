// عين موبايل المحل: الكاميرا الأمامية تتابع الوجه بشبكة ثلاثية الأبعاد، وتوجّه الشخص، وتقص صور صغيرة لوجهه حتى يتعرف عليها السيرفر.
// المحرّك MediaPipe (Apache 2.0) محفوظ عندنا بـ vendor/face، وما ننادي أي موقع خارجي. ماكو علاقة بقفل الموبايل.
// مصمّمة لموبايل أندرويد ضعيف: المحرّك يشوف نسخة صغيرة من كل لقطة، والقص يصير من نفس اللقطة بدقتها الكاملة.

const V = '1.5.0', at = (f) => new URL(`../vendor/face/${f}?v=${V}`, import.meta.url).href;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), FRONT = 3;
export const SECTORS = 8;
// مكان نقاط الوجه بكل قصّة: 112 لموديل SFace (العيون والخشم وطرفي الفم)، و150 لموديل dlib (زوايا العيون وجوّه الخشم)
const SMALL = 112, BIG = 150, WIDE = BIG + SMALL;
const CUTS = [
  { x: BIG, side: SMALL, keys: [468, 473, 1, 61, 291], to: [[38.2946, 51.6963], [73.5318, 51.5014], [56.0252, 71.7366], [41.5493, 92.3655], [70.7299, 92.2041]] },
  { x: 0, side: BIG, keys: [263, 362, 33, 133, 2], to: [[.85956746, .21349815], [.64606048, .22896744], [.12057506, .21372745], [.33408506, .22906402], [.4901123, .62779753]].map(([x, y]) => [(x + .25) * 100, (y + .25) * 100]) },
];
export const supported = () => !!navigator.mediaDevices?.getUserMedia && typeof WebAssembly === 'object';

const pad = (o) => { const c = document.createElement('canvas'); return { c, g: c.getContext('2d', o) }; };
const size = (p, w, h) => { if (p.c.width !== w || p.c.height !== h) { p.c.width = w; p.c.height = h; } return p; };
let engine, net = [], stamp = 0, slow = 0; const tick = () => (stamp = Math.max(stamp + 1, Math.round(performance.now())));
/** المحرّك ينزل مرة وحدة وينحفظ بالموبايل (حوالي 7 ميغا)، ونحمّيه بصورة فارغة حتى أول لقطة ما تتأخر */
export const load = () => (engine ??= (async () => {
  const { FaceLandmarker } = await import(at('vision_bundle.mjs')); const had = new Set(); net = FaceLandmarker.FACE_LANDMARKS_TESSELATION.filter(({ start: a, end: b }) => { const k = a < b ? a * 500 + b : b * 500 + a; return had.has(k) ? false : had.add(k); }).map((e) => [e.start, e.end]);
  const e = await FaceLandmarker.createFromOptions({ wasmLoaderPath: at('vision_wasm_internal.js'), wasmBinaryPath: at('vision_wasm_internal.wasm') }, { baseOptions: { modelAssetPath: at('face_landmarker.task') }, runningMode: 'VIDEO', numFaces: 1, outputFaceBlendshapes: false, minFaceDetectionConfidence: .45, minFacePresenceConfidence: .45, minTrackingConfidence: .4 });
  const p = size(pad(), 480, 640); p.g.fillStyle = '#777'; p.g.fillRect(0, 0, 480, 640); e.detectForVideo(p.c, tick()); return e;
})().catch((e) => { engine = null; throw e; }));

/** خطوط الشبكة اللي تنرسم فوق الوجه. الموبايل الضعيف يرسم الأساسية بس، حتى يبقى التتبع سريع */
export const mesh = () => (slow > 75 ? [] : net);

const WHY = { NotAllowedError: 'المتصفح مانع الكاميرا. اسمح بالكاميرا من إعدادات الموقع، أو ادخل برمزك', NotFoundError: 'ما لقينا كاميرا بهذا الجهاز. ادخل برمزك', NotReadableError: 'الكاميرا مستعملة ببرنامج ثاني. سدّه وجرّب مرة ثانية' };
export async function open(video) {
  if (!supported()) throw new Error('هذا المتصفح ما يفتح الكاميرا. افتح الصفحة من Chrome أو Safari');
  let s; try { s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 }, frameRate: { ideal: 30 } } }); } catch (e) { throw new Error(WHY[e?.name] ?? 'ما قدرنا نفتح الكاميرا. جرّب مرة ثانية، أو ادخل برمزك'); }
  video.srcObject = s; await video.play().catch(() => {});
  if (!video.videoWidth) await new Promise((ok) => { video.onloadedmetadata = ok; setTimeout(ok, 3000); });
  return () => { for (const t of s.getTracks()) t.stop(); video.srcObject = null; };
}

/** قياسات سريعة من نقاط الوجه. turn موجب = الشخص دار ليمينه، و nod أكبر = نزّل راسه */
export function gauge(l, W, H) {
  if (!l) return { n: 0 };
  const half = (l[454].x - l[234].x) / 2, mid = (l[454].x + l[234].x) / 2, eye = (l[468].y + l[473].y) / 2, top = l[10].y, chin = l[152].y;
  const open = (a, b, c, d) => Math.hypot((l[a].x - l[b].x) * W, (l[a].y - l[b].y) * H) / (Math.hypot((l[c].x - l[d].x) * W, (l[c].y - l[d].y) * H) || 1);
  return {
    n: 1, l, size: chin - top, tall: (chin - top) * H, cx: mid, cy: (top + chin) / 2, half,
    turn: (mid - l[1].x) / (half || 1), nod: (l[1].y - eye) / ((chin - eye) || 1), roll: Math.atan2((l[473].y - l[468].y) * H, (l[473].x - l[468].x) * W) * 57.3,
    shut: Math.max(open(159, 145, 33, 133), open(386, 374, 362, 263)) < .13,
  };
}

/** اللقطة الحالية: نثبّتها أول، حتى النقاط والقص يكونون من نفس اللحظة بالضبط (الموبايل الضعيف كان يقص من لقطة بعدها) */
const full = pad(), tiny = pad();
function freeze(video) {
  const W = video.videoWidth, H = video.videoHeight, k = (slow > 70 ? 448 : 640) / Math.max(W, H);
  size(full, W, H).g.drawImage(video, 0, 0, W, H); size(tiny, Math.round(W * k), Math.round(H * k)); tiny.g.drawImage(full.c, 0, 0, tiny.c.width, tiny.c.height); return { W, H };
}
/** يقص الوجه ويعدّله بحيث العيون والخشم والفم بنفس المكان دائماً، ويرجّع القصّتين جنب بعض */
const cut = pad(), less = pad();
function crop(l, W, H) {
  size(cut, WIDE, BIG); cut.g.setTransform(1, 0, 0, 1, 0, 0); cut.g.fillStyle = '#000'; cut.g.fillRect(0, 0, WIDE, BIG);
  for (const { x, side, keys, to } of CUTS) {
    const P = keys.map((k) => [l[k].x * W, l[k].y * H]), n = 5; let mx = 0, my = 0, ux = 0, uy = 0, a = 0, b = 0, d = 0;
    for (let i = 0; i < n; i++) { mx += P[i][0] / n; my += P[i][1] / n; ux += to[i][0] / n; uy += to[i][1] / n; }
    for (let i = 0; i < n; i++) { const p = P[i][0] - mx, q = P[i][1] - my, u = to[i][0] - ux, v = to[i][1] - uy; a += p * u + q * v; b += p * v - q * u; d += p * p + q * q; }
    a /= d; b /= d; const k = Math.hypot(a, b), r = side / k * .95, q = Math.min(1, k * 2), w = Math.max(2, Math.round(2 * r * q)), X = mx - r, Y = my - r; // المنطقة اللي نحتاجها بس، ومصغّرة على مرحلتين حتى ما تخشن
    size(less, w, w); less.g.setTransform(1, 0, 0, 1, 0, 0); less.g.clearRect(0, 0, w, w); less.g.imageSmoothingQuality = 'high'; less.g.setTransform(q, 0, 0, q, -X * q, -Y * q); less.g.drawImage(full.c, 0, 0);
    cut.g.save(); cut.g.setTransform(1, 0, 0, 1, 0, 0); cut.g.beginPath(); cut.g.rect(x, 0, side, side); cut.g.clip(); cut.g.imageSmoothingQuality = 'high';
    cut.g.setTransform(a / q, b / q, -b / q, a / q, x + ux + a * (X - mx) - b * (Y - my), uy + b * (X - mx) + a * (Y - my)); cut.g.drawImage(less.c, 0, 0); cut.g.restore();
  }
  const px = cut.g.getImageData(0, 0, WIDE, BIG), D = px.data, Y = (x, y) => { const i = (y * WIDE + BIG + x) * 4; return D[i] * .3 + D[i + 1] * .59 + D[i + 2] * .11; }; let light = 0, sharp = 0, m = 0;
  for (let y = 24; y < 100; y += 2) for (let x = 22; x < 90; x += 2) { const v = Y(x, y); light += v; sharp += Math.abs(4 * v - Y(x - 1, y) - Y(x + 1, y) - Y(x, y - 1) - Y(x, y + 1)); m++; }
  return { px, light: light / m, sharp: sharp / m / (12 + light / m) };
}
const out = pad();
const jpeg = async ({ px }) => { size(out, WIDE, BIG).g.putImageData(px, 0, 0); const b = await new Promise((ok) => out.c.toBlob(ok, 'image/jpeg', .92)); return new Uint8Array(await b.arrayBuffer()); };
/** أول بايت عدد الصور، وبعدها حجم كل صورة، وبعدها الصور */
async function pack(crops) {
  const all = []; for (const c of crops) all.push(await jpeg(c)); const n = all.length, body = new Uint8Array(1 + 4 * n + all.reduce((s, x) => s + x.length, 0)), v = new DataView(body.buffer);
  body[0] = n; let p = 1 + 4 * n; all.forEach((x, i) => { v.setUint32(1 + 4 * i, x.length, true); body.set(x, p); p += x.length; }); return body;
}

/** شنو ينقص حتى نقدر نشوف الوجه زين؟ المسافة بالبكسل مو بنسبة الشاشة: من متر تقريباً ولحد ما يملي الصورة */
const fix = (g) => (!g.n ? 'none' : g.tall < 150 || g.size < .12 ? 'far' : g.size > .92 ? 'near' : g.cx - g.half < -.02 || g.cx + g.half > 1.02 || g.cy - g.size / 2 < -.04 || g.cy + g.size / 2 > 1.04 ? 'centre' : null);
const straight = (g) => Math.abs(g.turn) < .24 && g.nod > .1 && g.nod < .74 && Math.abs(g.roll) < 26; // الموبايل ممكن يكون واطي أو عالي: القياس من وقفة الشخص نفسه
// كل حركة تنقاس من وقفة الشخص (z). قسناها: لفّة 12 درجة = حوالي 0.36 بـ turn، ورفعة 12 درجة = حوالي 0.09 بـ nod.
// الصورة المسطحة خشمها ما يتحرك عن نص الوجه: حتى بلفّة 60 درجة ما توصل 0.2 بـ turn، ولهذا الدخول يطلب لفّة يمين أو يسار.
const TURN = .27, NOD = .055, SHARP = .55;
const aim = (g, z) => { const x = (g.turn - z.turn) / TURN, y = (g.nod - z.nod) / NOD; return { x, y, far: Math.hypot(x, y), angle: Math.atan2(y, x) }; };
const sector = (a) => (Math.round(a / (2 * Math.PI / SECTORS)) + SECTORS) % SECTORS; // بالترتيب: 0 يمين الشخص، 2 جوّه، 4 يساره، 6 فوق
const both = (s) => { const has = [...s.keys()], right = has.some((i) => [7, 0, 1].includes(i)), left = has.some((i) => [3, 4, 5].includes(i)); return right && left; };

/**
 * يتابع الوجه لحد ما تكتمل الخطوات، ويرجّع الصور جاهزة للإرسال. steps: ['circle'] = مسحة دائرية، أو ['right'] / ['left'] = لفّة وحدة.
 * على كل لقطة ينادي on({ step, hint, p, dark, g, aim, got, want }). إذا الوجه اختفى يرجع من البداية، حتى ما يتبدل الشخص بالنص.
 */
export async function scan(video, steps, { on = () => {}, signal, limit = 60000 } = {}) {
  const eyes = await load(), t0 = performance.now(), go = steps[0]; let phase = 0, front = [], side = new Map(), z = {}, gone = 0, last = -1, dark = 0, since = 0, news = 0, keep = [], blur = 0, early = 0;
  const spread = (k) => { const v = front.map((f) => f[k]); return Math.max(...v) - Math.min(...v); };
  const reset = () => { phase = 0; front = []; side.clear(); keep = []; };
  for (;;) {
    await new Promise((ok) => { const id = setTimeout(ok, 120); (video.requestVideoFrameCallback ? (f) => video.requestVideoFrameCallback(f) : requestAnimationFrame)(() => { clearTimeout(id); ok(); }); });
    if (signal?.aborted) throw Object.assign(new Error('abort'), { code: 'abort' });
    const now = performance.now(); if (now - t0 > limit) throw new Error('طوّلت المحاولة. جرّب مرة ثانية، أو ادخل برمزك');
    if (video.readyState < 2 || !video.videoWidth || video.currentTime === last) continue; last = video.currentTime;
    const { W, H } = freeze(video), g = gauge(eyes.detectForVideo(tiny.c, tick()).faceLandmarks?.[0], W, H), bad = fix(g); slow = slow * .8 + (performance.now() - now) * .2;
    const tell = (hint, p = 0, more) => on({ step: phase ? go : 'front', hint, p, dark: dark > 4, g, W, H, ...more });
    if (!g.n) { gone ||= now; if (now - gone > 700) reset(); tell(phase && now - gone < 700 ? null : 'none', phase ? .5 : 0); continue; } gone = 0;
    if (!phase) {
      if (bad || !straight(g)) { front = front.slice(-2); tell(bad ?? 'look', front.length / 10); continue; }
      if (g.shut || (front.length && now - front.at(-1).at < 60)) { tell('hold', front.length / 10); continue; }
      const c = crop(g.l, W, H); dark = clamp(dark + (c.light < 70 ? 1 : -1), 0, 10); early ||= now;
      if (c.light < (now - early < 1500 ? 34 : 16)) { tell('dark'); continue; } // نضوّي الشاشة ونعطيها ثانية ونص، وبعدها نقبل ضوء أقل
      front.push({ ...c, at: now, nod: g.nod, turn: g.turn }); if (front.length > 7) front.shift(); if (spread('turn') > .1 || spread('nod') > .045) front = front.slice(-1); // راسه يتحرك: ننتظره يثبت، لأن كل الزوايا تنقاس من هالوقفة
      tell('hold', front.length / 10);
      if (front.length < FRONT || (front.length < 5 && now - front[0].at < 550)) continue;
      const avg = (k) => front.reduce((s, f) => s + f[k], 0) / front.length; z = { nod: avg('nod'), turn: clamp(avg('turn'), -.05, .05) }; // إذا بدا وراسه مايل شوية، ما نطلب منه لفّة أبعد من رقبته
     
      keep = [...front].sort((a, b) => b.sharp - a.sharp).slice(0, FRONT); blur = keep[1].sharp * SHARP; phase = 1; since = news = now; tell(null, .5); continue;
    }
    const m = aim(g, z), wait = now - since;
    if (go !== 'circle') {
      const v = go === 'right' ? m.x : -m.x; tell(bad === 'far' ? bad : null, .5 + clamp(v) / 2, { aim: m }); if (v < 1 || Math.abs(g.turn) < .25) { if (wait > 9000) reset(); continue; }
      const c = crop(g.l, W, H); if (c.sharp < blur && wait < 3500) continue; /* مغبّشة من الحركة: ننتظر لقطة أوضح */ keep.push(c); break;
    }
    // المسحة الدائرية: كل جهة توصلها ناخذ منها صورة. الرقبة اللي ما توصل لكل الجهات نقبل منها أقل بعد شوية وقت
    if (m.far >= 1 && !bad) { const i = sector(m.angle); if (!side.has(i)) { const c = crop(g.l, W, H); if (c.sharp >= blur * .8 || now - news > 1500) { side.set(i, c); news = now; } } }
    let want = null; if (now - news > 1800) for (let k = 1; k <= SECTORS / 2 && want === null; k++) { const i = sector(m.angle); if (!side.has((i + k) % SECTORS)) want = (i + k) % SECTORS; else if (!side.has((i - k + SECTORS) % SECTORS)) want = (i - k + SECTORS) % SECTORS; } // وقف؟ نأشّرله الجهة الباقية
    tell(bad === 'far' || bad === 'near' ? bad : null, side.size / SECTORS, { aim: m, got: [...side.keys()], want });
    if (side.size === SECTORS || (both(side) && ((side.size >= 6 && wait > 7000) || (side.size >= 4 && wait > 13000)))) { keep.push(...side.values()); break; }
  }
  on({ step: 'sent', hint: null, p: 1, dark: dark > 4 }); return pack(keep);
}
