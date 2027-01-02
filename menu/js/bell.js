// صوت التنبيه: نغمة خماسية (سلم الموسيقى الصينية) نولّدها هنا، بدون ملف. عنصر <audio> عادي حتى يطلع الصوت بالآيفون حتى لو زر الصامت شغّال.
const RATE = 22050, N = { E5: 659.3, G5: 784, A5: 880, C6: 1046.5, D6: 1174.7, E6: 1318.5 };
function wav(notes, secs, loud = 1) {
  const n = Math.round(secs * RATE), f = new Float32Array(n);
  for (const [at, k, len = 0.9] of notes) {
    const s = Math.round(at * RATE), hz = N[k];
    for (let i = 0; i < len * RATE && s + i < n; i++) { const x = i / RATE, w = 2 * Math.PI * hz * x, e = Math.min(1, i / 60) * Math.exp(-x * 5.2); f[s + i] += e * (Math.sin(w) + 0.5 * Math.sin(2 * w) * Math.exp(-x * 3) + 0.32 * Math.sin(3.01 * w) * Math.exp(-x * 7)); }
  }
  const b = new DataView(new ArrayBuffer(44 + n * 2)), str = (o, s) => [...s].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); b.setUint32(4, 36 + n * 2, true); str(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, RATE, true); b.setUint32(28, RATE * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); str(36, 'data'); b.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) b.setInt16(44 + i * 2, Math.tanh(f[i] * 1.5 * loud) * 32000, true);
  return URL.createObjectURL(new Blob([b], { type: 'audio/wav' }));
}
export const RING = [[0, 'E5'], [0.16, 'G5'], [0.32, 'A5'], [0.48, 'C6'], [0.64, 'E6'], [1.05, 'E5'], [1.21, 'G5'], [1.37, 'A5'], [1.53, 'C6'], [1.69, 'E6']];
export class Bell {
  constructor({ notes = RING, secs = 2.7, loop = true, loud = 1 } = {}) { this.tune = wav(notes, secs, loud); this.a = new Audio(this.tune); this.loop = loop; this.a.loop = loop; this.a.preload = 'auto'; this.ok = false; this.on = false; this.a.addEventListener('ended', () => this.next()); }
  /** talk(رقم الدگة) ترجع رابط كلام أو null: نفس عنصر الصوت يبدّل بين النغمة والكلام، لأن الآيفون يسمح بالعنصر اللي انضغط عليه بس. rounds: كم دگة ويسكت وحده */
  next() {
    if (!this.on || this.a.loop) return; const now = this.a.src === this.tune;
    if (now) this.round++;
    const say = now ? this.talk?.(this.round) : null; if (!say && !this.loop) return; if (!say && this.rounds && this.round >= this.rounds) return this.stop();
    this.a.src = say || this.tune; this.a.play().catch(() => { if (this.on && say) { this.a.src = this.tune; this.a.play().catch(() => {}); } });
  }
  /** لازم من ضغطة إصبع: المتصفح ما يسمح بصوت قبلها. sample = نسمعهم النغمة ثانية ونص */
  async unlock(sample = 0) { try { this.a.muted = !sample; await this.a.play(); this.ok = true; if (sample) await new Promise((r) => setTimeout(r, sample)); if (!this.on) { this.a.pause(); this.a.currentTime = 0; } this.a.muted = false; } catch { this.ok = false; this.a.muted = false; } return this.ok; }
  start() { if (this.on) return; this.on = true; this.round = 0; this.a.loop = this.loop && !this.talk && !this.rounds; if (this.a.src !== this.tune) this.a.src = this.tune; this.a.currentTime = 0; this.a.play().then(() => { this.ok = true; }, () => { this.ok = false; this.on = false; clearInterval(this.buzz); navigator.vibrate?.(0); this.blocked?.(); }); if (this.loop) this.buzz = setInterval(() => navigator.vibrate?.([300, 120, 300]), 2700); navigator.vibrate?.([300, 120, 300]); }
  stop() { this.on = false; clearInterval(this.buzz); this.a.pause(); this.a.currentTime = 0; navigator.vibrate?.(0); }
}
export const ding = () => new Bell({ notes: [[0, 'A5'], [0.14, 'C6'], [0.28, 'E6']], secs: 1.3, loop: false, loud: 0.7 });
