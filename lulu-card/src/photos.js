// الصورة الشخصية للكارت: نستلمها من المتصفح (JPEG مصغّرة)، نعيد ترميزها (حتى تنشال بيانات الموقع EXIF)،
// ونحفظها 512×512. وتحويلها لطابع صيني ثلاثي الأبعاد عن طريق fal.ai (اختياري، يحتاج FAL_KEY).
import fs from 'node:fs';
import path from 'node:path';
import jpeg from 'jpeg-js';
import { PNG } from 'pngjs';
import { config } from './config.js';
import { getDb, getSettings, nowIso } from './db.js';
import { getCardById, customerError } from './loyalty.js';

export const PHOTO_SIZE = 512;
const MAX_UPLOAD = 1_500_000; // بايت (بعد فك base64)

const dir = () => path.join(config.dataDir, 'photos');
const fileFor = (card, kind) => path.join(dir(), `${card.id}-${kind === 'styled' ? 's' : 'p'}.jpg`);

// ---------- أدوات الصور (بدون مكتبات أصلية) ----------
export function decodeImage(buf) {
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    const img = jpeg.decode(buf, { useTArray: true, formatAsRGBA: true, maxResolutionInMP: 16, maxMemoryUsageInMB: 256 });
    return { width: img.width, height: img.height, data: img.data };
  }
  if (buf.subarray(1, 4).toString('latin1') === 'PNG') {
    const png = PNG.sync.read(buf);
    return { width: png.width, height: png.height, data: png.data };
  }
  return null;
}

// قص مربع من النص وتصغير بمتوسط المساحة (نتيجة ناعمة)
export function squareResize(img, size) {
  const side = Math.min(img.width, img.height);
  const x0 = Math.floor((img.width - side) / 2);
  const y0 = Math.floor((img.height - side) / 2);
  const out = new Uint8Array(size * size * 4);
  const scale = side / size;
  for (let y = 0; y < size; y++) {
    const sy0 = y0 + y * scale; const sy1 = sy0 + scale;
    for (let x = 0; x < size; x++) {
      const sx0 = x0 + x * scale; const sx1 = sx0 + scale;
      let r = 0; let g = 0; let b = 0; let a = 0; let w = 0;
      for (let sy = Math.floor(sy0); sy < Math.ceil(sy1); sy++) {
        const wy = Math.min(sy + 1, sy1) - Math.max(sy, sy0);
        if (wy <= 0 || sy >= img.height) continue;
        for (let sx = Math.floor(sx0); sx < Math.ceil(sx1); sx++) {
          const wx = Math.min(sx + 1, sx1) - Math.max(sx, sx0);
          if (wx <= 0 || sx >= img.width) continue;
          const i = (sy * img.width + sx) * 4; const ww = wx * wy;
          const al = img.data[i + 3] / 255;
          r += img.data[i] * al * ww; g += img.data[i + 1] * al * ww; b += img.data[i + 2] * al * ww; a += al * ww; w += ww;
        }
      }
      const o = (y * size + x) * 4;
      if (a > 0) { out[o] = r / a; out[o + 1] = g / a; out[o + 2] = b / a; }
      out[o + 3] = w ? Math.round((a / w) * 255) : 0;
    }
  }
  return { width: size, height: size, data: out };
}

export function encodeJpeg(img, quality = 86) {
  // JPEG ما بيه شفافية: نركّب على خلفية كريمية
  const d = Buffer.from(img.data);
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3] / 255;
    d[i] = d[i] * a + 255 * (1 - a); d[i + 1] = d[i + 1] * a + 248 * (1 - a); d[i + 2] = d[i + 2] * a + 238 * (1 - a); d[i + 3] = 255;
  }
  return jpeg.encode({ width: img.width, height: img.height, data: d }, quality).data;
}

// data:image/jpeg;base64,... → صورة 512×512 نظيفة
export function normalizeUpload(dataUrl, gender) {
  const err = (code, msg) => customerError(gender, code, msg);
  const m = /^data:image\/(jpeg|png);base64,([A-Za-z0-9+/=\s]+)$/.exec(String(dataUrl || ''));
  if (!m) throw err('bad_photo', 'الصورة لازم تكون JPEG أو PNG');
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > MAX_UPLOAD) throw err('photo_too_big', 'الصورة كبيرة، [جرّب|جرّبي] صورة ثانية');
  let img;
  try { img = decodeImage(buf); } catch { img = null; }
  if (!img || img.width < 96 || img.height < 96) throw err('bad_photo', 'ما گدرنا نقرا الصورة، [جرّب|جرّبي] صورة ثانية');
  return encodeJpeg(squareResize(img, PHOTO_SIZE));
}

// ---------- الحفظ والقراءة ----------
export function savePhoto(card, dataUrl) {
  const jpg = normalizeUpload(dataUrl, card.gender);
  fs.mkdirSync(dir(), { recursive: true });
  fs.writeFileSync(fileFor(card, 'photo'), jpg);
  // صورة جديدة = الصورة الصينية القديمة ما تنفع بعد
  fs.rmSync(fileFor(card, 'styled'), { force: true });
  getDb().prepare("UPDATE cards SET photo_v = ?, styled_v = 0, avatar = 'photo', updated_ms = ? WHERE id = ?").run(Date.now(), Date.now(), card.id);
  return getCardById(card.id);
}

export function readPhoto(card, kind = 'photo') {
  const v = kind === 'styled' ? card.styled_v : card.photo_v;
  if (!v) return null;
  try { return fs.readFileSync(fileFor(card, kind)); } catch { return null; }
}

export function deletePhotos(card) {
  fs.rmSync(fileFor(card, 'photo'), { force: true });
  fs.rmSync(fileFor(card, 'styled'), { force: true });
  const g = getCardById(card.id);
  if (!g) return null;
  const fallback = `char:${g.gender === 'm' ? 'dad' : 'lulu'}`;
  getDb().prepare('UPDATE cards SET photo_v = 0, styled_v = 0, avatar = ?, updated_ms = ? WHERE id = ?').run(fallback, Date.now(), card.id);
  return getCardById(card.id);
}

// صورة الكارت النهائية كـ RGBA مربعة (للرسم على شريط Apple وصورة Google)
export function avatarImage(card, size) {
  const a = card.avatar || '';
  const kind = a === 'styled' && card.styled_v ? 'styled' : (a === 'photo' || a === 'styled') && card.photo_v ? 'photo' : null;
  if (!kind) return null;
  const buf = readPhoto(card, kind);
  const img = buf && decodeImage(buf);
  return img ? squareResize(img, size) : null;
}

// ---------- التحويل للطابع الصيني (fal.ai) ----------
export const STYLE_PROMPT = [
  'Turn this photo into a polished 3D animated character portrait, in the style of a modern family animated film,',
  'matching the CHA i ENJOY Lulu family characters: soft rounded features, big friendly eyes, warm skin shading.',
  'Keep the same person recognisable: same face shape, skin tone, eye colour, hairstyle and expression.',
  'If the person wears a hijab or any head covering, keep it exactly, fully covering the hair; never remove or change it.',
  'Dress them modestly in a Chinese silk jacket with a mandarin collar and frog buttons, in deep red and gold.',
  'Head and shoulders, centred, facing the camera, square image.',
  'Background: warm red lacquer with soft gold Chinese clouds and a glowing red paper lantern, gentle bokeh.',
  'No text, no logos, no watermark. Wholesome and family friendly.',
].join(' ');

const FAL_MODEL = 'fal-ai/nano-banana/edit';
let falTransport = null; // للاختبارات

export function setFalTransportForTests(fn) { falTransport = fn; }
export const stylizeAvailable = () => Boolean(config.falKey || falTransport);

async function falFetch(url, opts = {}) {
  const res = await fetch(url, { ...opts, headers: { Authorization: `Key ${config.falKey}`, 'Content-Type': 'application/json', ...(opts.headers || {}) } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`fal ${res.status}: ${JSON.stringify(body).slice(0, 200)}`);
  return body;
}

// يرجع Buffer الصورة الناتجة
async function falStylize(imageDataUri) {
  if (falTransport) return falTransport({ model: FAL_MODEL, prompt: STYLE_PROMPT, image: imageDataUri });
  const q = await falFetch(`https://queue.fal.run/${FAL_MODEL}`, {
    method: 'POST',
    body: JSON.stringify({ prompt: STYLE_PROMPT, image_urls: [imageDataUri], num_images: 1, output_format: 'jpeg' }),
  });
  const deadline = Date.now() + 120_000;
  for (;;) {
    await new Promise((r) => setTimeout(r, 2000));
    const st = await falFetch(q.status_url);
    if (st.status === 'COMPLETED') break;
    if (Date.now() > deadline) throw new Error('fal timeout');
  }
  const out = await falFetch(q.response_url);
  const url = out?.images?.[0]?.url;
  if (!url) throw new Error('fal: no image');
  const img = await fetch(url);
  if (!img.ok) throw new Error(`fal image ${img.status}`);
  return Buffer.from(await img.arrayBuffer());
}

// حدود: 3 مرات باليوم لكل زبون، و ai_daily_limit لكل المحل
export async function stylizePhoto(card) {
  const fresh = getCardById(card.id);
  const err = (code, msg, status) => customerError(fresh.gender, code, msg, status);
  if (!stylizeAvailable()) throw err('ai_off', 'تحويل الصورة للطابع الصيني بعده مو مفعّل. [اختار|اختاري] شخصية من عائلة لولو، أو [خلّي صورتك|خلّي صورتچ] مثل ما هي.', 503);
  const src = readPhoto(fresh, 'photo');
  if (!src) throw err('no_photo', '[ضيف صورتك|ضيفي صورتچ] أول');
  const db = getDb();
  const since = new Date(Date.now() - 86400000).toISOString();
  const mine = db.prepare("SELECT COUNT(*) n FROM events WHERE card_id = ? AND type = 'stylize' AND at >= ?").get(card.id, since).n;
  if (mine >= 3) throw err('ai_limit', '[جرّبت|جرّبتي] 3 مرات اليوم. [جرّب|جرّبي] باچر 🙂', 429);
  const all = db.prepare("SELECT COUNT(*) n FROM events WHERE type = 'stylize' AND at >= ?").get(since).n;
  if (all >= Number(getSettings().ai_daily_limit || 0)) throw err('ai_busy', 'وصلنا لحد التحويلات اليوم. [جرّب|جرّبي] باچر 🙂', 429);
  db.prepare("INSERT INTO events (card_id, type, amount, staff, at) VALUES (?, 'stylize', 1, NULL, ?)").run(card.id, nowIso());

  let out;
  try {
    out = await falStylize(`data:image/jpeg;base64,${src.toString('base64')}`);
  } catch (e) {
    console.warn('[stylize]', e.message);
    throw err('ai_failed', 'ما ضبط التحويل هالمرة، [جرّب|جرّبي] بعد شوية', 502);
  }
  const img = decodeImage(Buffer.from(out));
  if (!img) throw err('ai_failed', 'ما ضبط التحويل هالمرة، [جرّب|جرّبي] بعد شوية', 502);
  fs.mkdirSync(dir(), { recursive: true });
  fs.writeFileSync(fileFor(fresh, 'styled'), encodeJpeg(squareResize(img, PHOTO_SIZE)));
  db.prepare("UPDATE cards SET styled_v = ?, avatar = 'styled', updated_ms = ? WHERE id = ?").run(Date.now(), Date.now(), card.id);
  return getCardById(card.id);
}
