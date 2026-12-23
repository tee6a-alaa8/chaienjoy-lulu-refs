// أصوات العائلة والمطبخ. ما يطلع أي صوت قبل ما يلمس الزبون الشاشة، والكتم ينحفظ
const KEY = 'lulu_sound';
let ctx = null; let out = null; const buf = new Map(); let speaking = null;
export const soundOn = () => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } };
export function setSound(on) { try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* تصفح خاص */ } if (out) out.gain.value = on ? 1 : 0; if (!on) speaking?.stop(); }
export function unlock() {
  try {
    if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ctx = new C(); out = ctx.createGain(); out.gain.value = soundOn() ? 1 : 0; out.connect(ctx.destination); }
    if (ctx.state === 'suspended') ctx.resume();
  } catch { ctx = null; }
}
const load = (n) => { if (!buf.has(n)) buf.set(n, fetch(`snd/${n}.mp3`).then((r) => { if (!r.ok) throw new Error(n); return r.arrayBuffer(); }).then((b) => ctx.decodeAudioData(b)).catch(() => { buf.delete(n); return null; })); return buf.get(n); };
export const preload = (list) => { if (ctx) list.forEach(load); };
export async function play(n, { loop = false, vol = 1, rate = 1 } = {}) {
  if (!ctx || !soundOn()) return null;
  const b = await load(n); if (!b || !soundOn()) return null;
  const s = ctx.createBufferSource(), g = ctx.createGain(), a = ctx.createAnalyser(); s.buffer = b; s.loop = loop; s.playbackRate.value = rate; g.gain.value = vol; a.fftSize = 512; s.connect(g).connect(a).connect(out); s.start();
  const d = new Uint8Array(a.fftSize); let on = true; s.onended = () => { on = false; };
  return { ms: b.duration * 1000, stop() { if (!on) return; on = false; try { g.gain.setTargetAtTime(0, ctx.currentTime, .05); s.stop(ctx.currentTime + .2); } catch { /* خلص */ } },
    // علو الصوت هسه، حتى فم الشخصية يتحرك وياه. null = خلص
    level() { if (!on) return null; a.getByteTimeDomainData(d); let m = 0; for (const v of d) m += (v - 128) ** 2; return Math.min(.9, Math.sqrt(m / d.length) / 26); } };
}
// مقاطع العائلة: ترحيب، ضحكة، مدح، فوز
// عمر: لحد ما ينسجل صوته الحقيقي، يستعمل نفس مقاطع يونس (33 لـ 36)
const FAM = { omar: 33, noor: 13, lin: 17, mom: 21, mimi: 25, teta: 29, dad: 33, leo: 37, zain: 41, bao: 45, jiddo: 49 };
const LULU = { hello: 1, laugh: 2, start: 3, ok: 4, wrong: 5, hurry: 6, praise: 7, low: 8, stamp: 9, win: 10, free: 10, champ: 11, miss: 12 };
const KIND = { hello: 0, laugh: 1, praise: 2, win: 3 };
export function clipOf(char, kind) { const n = FAM[char] ? (kind in KIND ? FAM[char] + KIND[kind] : 0) : LULU[kind]; return n ? String(n).padStart(2, '0') : null; }
// يحچي بصوت الشخصية ويحرّك فمها. يرجع مدة المقطع
export async function say(char, kind, puppet) {
  const id = clipOf(char, kind); if (!id) return 0; speaking?.stop(); const h = await play(id); speaking = h; if (!h) return 0;
  puppet?.voice(() => h.level()); return h.ms;
}
// نغمات قصيرة: صح، غلط، نجمة
export function blip(kind, up = 0) { // up: كم نغمة يصعد (الضربات المتتالية)
  if (!ctx || !soundOn()) return; const t = ctx.currentTime; const N = { tap: [[620, 0, .05]], ok: [[660, 0, .09], [990, .08, .16]], bad: [[220, 0, .16], [165, .1, .2]], star: [[880, 0, .1], [1320, .07, .22]], tick: [[1200, 0, .035]] }[kind] || [];
  for (const [f, d, l] of N) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = kind === 'bad' ? 'triangle' : 'sine'; o.frequency.value = f * 2 ** (up / 12); g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(kind === 'tick' ? .05 : .12, t + d + .01); g.gain.exponentialRampToValueAtTime(.0008, t + d + l); o.connect(g).connect(out); o.start(t + d); o.stop(t + d + l + .02); }
}
