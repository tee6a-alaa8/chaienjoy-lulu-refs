// صورة جاهزة لكرت الشاشة، تنفك بعيد عن خيط اللمس حتى الصفحة ما تتجمد وقت الفتح أو اللعب.
// نفحص مرة وحدة إن المتصفح يحترم الشفافية (غير هيچ تطلع حواف غامقة)، وإذا لا نرجع للطريقة العادية.
const sure = {};
async function test(gl, mode) {
  if (typeof createImageBitmap !== 'function') return false; const px = new ImageData(new Uint8ClampedArray([255, 0, 0, 128]), 1, 1); const b = await createImageBitmap(px, { premultiplyAlpha: mode }); if (gl.isContextLost()) return false;
  const old = gl.getParameter(gl.TEXTURE_BINDING_2D), fo = gl.getParameter(gl.FRAMEBUFFER_BINDING); const t = gl.createTexture(), f = gl.createFramebuffer(), out = new Uint8Array(4); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, b);
  gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, out); gl.bindFramebuffer(gl.FRAMEBUFFER, fo); gl.bindTexture(gl.TEXTURE_2D, old); gl.deleteFramebuffer(f); gl.deleteTexture(t); b.close();
  return Math.abs(out[0] - (mode === 'none' ? 255 : 128)) < 10 && Math.abs(out[3] - 128) < 4;
}
const plain = (src) => new Promise((ok, no) => { const i = new Image(); i.decoding = 'async'; i.onload = () => (i.decode ? i.decode().catch(() => { }) : Promise.resolve()).then(() => ok(i)); i.onerror = () => no(new Error(src)); i.src = src; });
// ترجع صورة مفكوكة، أو null إذا المتصفح ما يگدر. mode: 'none' الألوان مثل ما هي، 'premultiply' مضروبة بالشفافية
export async function decoded(src, gl, mode) {
  if (!await (sure[mode] ||= test(gl, mode).catch(() => false))) return null;
  try { const r = await fetch(src); return r.ok ? await createImageBitmap(await r.blob(), { premultiplyAlpha: mode }) : null; } catch { return null; }
}
export const bitmap = async (src, gl) => (await decoded(src, gl, 'none')) || plain(src);
// نترك المتصفح يرد على اللمس والحركة بين كل شغلة وشغلة
export const breathe = () => (globalThis.scheduler?.yield ? globalThis.scheduler.yield() : new Promise((ok) => setTimeout(ok)));
