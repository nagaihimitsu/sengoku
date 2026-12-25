/** Tiny synthesised sound effects; no audio files needed. */
let ctx: AudioContext | null = null;
let on = true;
try { on = localStorage.getItem('sengoku.sound') !== 'off'; } catch { /* storage unavailable */ }
export const soundOn = () => on;
export function toggleSound() { on = !on; try { localStorage.setItem('sengoku.sound', on ? 'on' : 'off'); } catch { /* ignore */ } return on; }
const S = {
  click: [['square', 620, 520, 0.04, 0.04]], card: [['triangle', 300, 700, 0.09, 0.09]], hit: [['noise', 0, 0, 0.13, 0.2], ['square', 190, 60, 0.12, 0.09]],
  crit: [['noise', 0, 0, 0.24, 0.28], ['sawtooth', 420, 50, 0.24, 0.12]], block: [['square', 900, 500, 0.08, 0.05]], heal: [['sine', 520, 1040, 0.24, 0.1]],
  tech: [['sawtooth', 160, 900, 0.34, 0.07]], dodge: [['sine', 900, 1300, 0.08, 0.06]], down: [['sawtooth', 260, 40, 0.42, 0.11]], win: [['square', 523, 523, 0.12, 0.06], ['square', 784, 784, 0.4, 0.06, 0.14]],
  lose: [['triangle', 300, 90, 0.8, 0.14]], capture: [['square', 440, 880, 0.12, 0.06], ['square', 660, 1320, 0.2, 0.06, 0.12]], drum: [['sine', 130, 45, 0.3, 0.35]],
} as const;
export type Sfx = keyof typeof S;
export function sfx(name: Sfx) {
  if (!on) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    for (const [type, f0, f1, len, vol, delay = 0] of S[name] as unknown as [string, number, number, number, number, number?][]) {
      const t = ctx.currentTime + delay, g = ctx.createGain();
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); g.connect(ctx.destination);
      if (type === 'noise') {
        const buf = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        const n = ctx.createBufferSource(); n.buffer = buf; n.connect(g); n.start(t);
      } else {
        const o = ctx.createOscillator(); o.type = type as OscillatorType;
        o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + len); o.connect(g); o.start(t); o.stop(t + len);
      }
    }
  } catch { /* audio unavailable */ }
}
