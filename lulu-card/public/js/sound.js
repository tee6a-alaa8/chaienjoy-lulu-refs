// أصوات العائلة والمطبخ. ما يطلع أي صوت قبل ما يلمس الزبون الشاشة، والكتم ينحفظ.
// التزامن: المقطع ينفتح ويجهز قبل اللمسة، الحركة تبدي ويا أول الصوت، والفم يتحرك من موجة المقطع نفسها بتوقيت السماعة.
import { lineOf, clipsOf } from './voices.js';
const KEY = 'lulu_sound';
let ctx = null; let out = null; const buf = new Map(); let speaking = null; let turn = 0;
export const soundOn = () => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } };
export function setSound(on) { try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* تصفح خاص */ } if (out) out.gain.value = on ? 1 : 0; if (!on) hush(); }
export const hush = () => { turn++; speaking?.stop(); speaking = null; };
export function unlock() {
  try {
    if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ctx = new C({ latencyHint: 'interactive' }); out = ctx.createGain(); out.gain.value = soundOn() ? 1 : 0; out.connect(ctx.destination); }
    if (ctx.state !== 'running') ctx.resume();
  } catch { ctx = null; }
}
// فك المقطع ما يحتاج لمسة: يصير بالخلفية قبل ما نحتاجه
const decode = (b) => { if (ctx) return ctx.decodeAudioData(b); const O = window.OfflineAudioContext || window.webkitOfflineAudioContext; return new O(1, 1, 44100).decodeAudioData(b); };
const STEP = .02; // كل 20 جزء بالألف من الثانية: شگد الفم مفتوح
function shape(b) {
  const d = b.getChannelData(0), n = Math.max(1, Math.round(b.sampleRate * STEP)), k = Math.ceil(d.length / n), e = new Float32Array(k); let top = 0;
  for (let i = 0; i < k; i++) { let s = 0; const z = Math.min(d.length, (i + 1) * n); for (let j = i * n; j < z; j++) s += d[j] * d[j]; e[i] = Math.sqrt(s / n); }
  const sorted = Float32Array.from(e).sort(); top = sorted[Math.floor(k * .94)] || 1e-4;
  let v = 0; for (let i = 0; i < k; i++) { const x = e[i] < top * .10 ? 0 : Math.min(1, (e[i] / top) ** .8); v += (x - v) * (x > v ? .75 : .42); e[i] = v * .86; }
  return e;
}
const load = (n) => {
  if (!buf.has(n)) buf.set(n, fetch(`snd/${n}.mp3`).then((r) => { if (!r.ok) throw new Error(n); return r.arrayBuffer(); }).then(decode).then((b) => ({ b, env: shape(b) })).catch(() => { buf.delete(n); return null; }));
  return buf.get(n);
};
export const preload = (list) => list.forEach(load);
// نجهز جمل الشخصية وهو يباوع عليها، حتى أول لمسة تحچي فوراً
export const warm = (char, kinds) => { if (soundOn()) (window.requestIdleCallback || ((f) => setTimeout(f, 300)))(() => preload(clipsOf(char, kinds)), { timeout: 1500 }); };
const late = (p, ms) => Promise.race([p, new Promise((ok) => setTimeout(ok, ms, null))]);
const lag = () => Math.min(.35, ctx.outputLatency || ctx.baseLatency || .02); // تأخير السماعة (البلوتوث أطول)

export async function play(n, { loop = false, vol = 1, rate = 1, wait = 1200 } = {}) {
  if (!ctx || !soundOn()) return null;
  const x = await late(load(n), wait); if (!x || !soundOn() || !ctx) return null;
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = x.b; s.loop = loop; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g).connect(out);
  const at = ctx.currentTime + .01; s.start(at); let on = true; s.onended = () => { on = false; };
  return { ms: x.b.duration * 1000 / rate, stop() { if (!on) return; on = false; try { g.gain.setTargetAtTime(0, ctx.currentTime, .05); s.stop(ctx.currentTime + .2); } catch { /* خلص */ } },
    // شگد الفم مفتوح بهاي اللحظة، حسب اللي يطلع من السماعة هسه. null = خلص
    level() { if (!on) return null; const t = (ctx.currentTime - lag() - at) * rate; if (t < 0) return 0; const i = t / STEP, a = Math.floor(i); if (a >= x.env.length) return loop ? 0 : null; const p = x.env[a], q = x.env[a + 1] ?? 0; return p + (q - p) * (i - a); } };
}
// تحچي: الصوت والفم والحركة والجملة المكتوبة كلها تبدي سوية.
// act: حركة الجسم، line(نص، مدة): تكتب الجملة بالفقاعة. إذا الصوت مكتوم، تصير الحركة والكتابة بدون تحريك الفم
export async function say(char, kind, puppet, { act = null, line = null } = {}) {
  const v = lineOf(char, kind); const mine = ++turn; speaking?.stop(); speaking = null;
  if (!v) { if (act) puppet?.act(act); return 0; }
  const h = await play(v.id, { wait: 700 }); // إذا تأخر المقطع، الحركة ما تنتظره
  if (mine !== turn) { h?.stop(); return 0; }
  speaking = h; if (act) puppet?.act(act); if (h) puppet?.voice(() => h.level()); line?.(v.text, h ? h.ms : 1500);
  return h ? h.ms : 0;
}
// نغمات قصيرة: صح، غلط، نجمة
export function blip(kind, up = 0) { // up: كم نغمة يصعد (الضربات المتتالية)
  if (!ctx || !soundOn()) return; const t = ctx.currentTime; const N = { tap: [[620, 0, .05]], ok: [[660, 0, .09], [990, .08, .16]], bad: [[220, 0, .16], [165, .1, .2]], star: [[880, 0, .1], [1320, .07, .22]], tick: [[1200, 0, .035]] }[kind] || [];
  for (const [f, d, l] of N) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = kind === 'bad' ? 'triangle' : 'sine'; o.frequency.value = f * 2 ** (up / 12); g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(kind === 'tick' ? .05 : .12, t + d + .01); g.gain.exponentialRampToValueAtTime(.0008, t + d + l); o.connect(g).connect(out); o.start(t + d); o.stop(t + d + l + .02); }
}
