import { canVibrate, settings } from './settings';

/**
 * Synthesised sound effects; no audio files needed. Each entry is a list of layers:
 * [wave, start Hz, end Hz, seconds, volume, delay]. `pluck` is a struck string with a bright start.
 */
type Layer = [OscillatorType | 'noise' | 'pluck', number, number, number, number, number?];
const S = {
  click: [['pluck', 880, 860, 0.09, 0.05]], open: [['pluck', 587, 587, 0.16, 0.05], ['pluck', 880, 880, 0.2, 0.04, 0.05]], close: [['pluck', 660, 520, 0.12, 0.04]], deny: [['triangle', 190, 150, 0.12, 0.1]],
  card: [['noise', 5200, 2600, 0.06, 0.05], ['triangle', 420, 620, 0.05, 0.04]], draw: [['noise', 3200, 6200, 0.07, 0.045]], play: [['noise', 2400, 700, 0.12, 0.09], ['triangle', 300, 560, 0.09, 0.06]], shuffle: [['noise', 3000, 5200, 0.08, 0.05], ['noise', 3600, 6000, 0.08, 0.05, 0.08], ['noise', 4200, 6600, 0.09, 0.05, 0.16]],
  hit: [['noise', 2600, 300, 0.13, 0.22], ['sine', 170, 55, 0.14, 0.22]], heavy: [['noise', 1800, 160, 0.26, 0.3], ['sine', 120, 36, 0.32, 0.4]], crit: [['noise', 6000, 400, 0.2, 0.24], ['sawtooth', 520, 60, 0.22, 0.09], ['sine', 110, 34, 0.34, 0.38]],
  block: [['square', 820, 520, 0.06, 0.035], ['noise', 5200, 3000, 0.07, 0.08]], shield: [['triangle', 392, 523, 0.14, 0.07]], heal: [['sine', 523, 523, 0.18, 0.06], ['sine', 784, 784, 0.26, 0.06, 0.08]], poison: [['sine', 240, 120, 0.2, 0.1]],
  tech: [['sawtooth', 140, 700, 0.3, 0.05], ['sine', 90, 45, 0.36, 0.28], ['pluck', 1174, 1174, 0.4, 0.05, 0.1]], dodge: [['noise', 900, 5200, 0.12, 0.08]], down: [['sine', 180, 34, 0.5, 0.3], ['noise', 900, 120, 0.3, 0.12]],
  win: [['sine', 130, 48, 0.3, 0.35], ['pluck', 587, 587, 0.4, 0.09, 0.05], ['pluck', 880, 880, 0.4, 0.09, 0.18], ['pluck', 1174, 1174, 0.8, 0.09, 0.32]], lose: [['triangle', 220, 82, 0.9, 0.13], ['sine', 90, 34, 0.9, 0.25, 0.1]],
  capture: [['pluck', 659, 659, 0.2, 0.08], ['pluck', 988, 988, 0.36, 0.08, 0.1]], coin: [['square', 1318, 1318, 0.05, 0.025], ['square', 1760, 1760, 0.18, 0.025, 0.06]], drum: [['sine', 130, 45, 0.34, 0.4], ['noise', 700, 140, 0.08, 0.12]],
  stamp: [['noise', 1200, 200, 0.07, 0.2], ['sine', 150, 60, 0.12, 0.3]], reward: [['pluck', 784, 784, 0.3, 0.07], ['pluck', 988, 988, 0.3, 0.07, 0.08], ['pluck', 1318, 1318, 0.6, 0.07, 0.16]],
  level: [['sine', 130, 44, 0.4, 0.38], ['pluck', 440, 440, 0.3, 0.08, 0.08], ['pluck', 587, 587, 0.3, 0.08, 0.18], ['pluck', 880, 880, 0.3, 0.08, 0.28], ['pluck', 1174, 1174, 0.9, 0.09, 0.4]],
} satisfies Record<string, Layer[]>;
export type Sfx = keyof typeof S;
/** Milliseconds of vibration, for devices that offer it. */
const BUZZ: Partial<Record<Sfx, number | number[]>> = { hit: 12, heavy: 28, crit: [18, 24, 34], tech: 16, down: 34, stamp: 18, level: [14, 40, 26], win: [16, 50, 16, 50, 40], lose: 60, capture: 20, deny: 8 };

let ctx: AudioContext | null = null;
/** The one audio context of the page, shared with the music. Made on first use, which has to be a touch or a key; `make` false only looks. */
export function speaker(make = true): AudioContext | null {
  if (!ctx && make) try { ctx = new AudioContext(); } catch { /* audio unavailable */ }
  return ctx;
}
let out: GainNode | null = null, hiss: AudioBuffer | null = null;
const last = new Map<Sfx, number>();
export function sfx(name: Sfx) {
  const now = performance.now();
  if (now - (last.get(name) ?? -99) < 35) return; // several at once would only be louder
  last.set(name, now);
  const buzz = BUZZ[name];
  if (buzz !== undefined && canVibrate && settings.haptics) try { navigator.vibrate(buzz); } catch { /* refused */ }
  if (!settings.sound || !settings.volume) return;
  try {
    if (!speaker() || !ctx) return;
    if (!out) {
      out = ctx.createGain(); out.connect(ctx.destination);
      hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state !== 'running') void ctx.resume().catch(() => {});
    out.gain.value = (settings.volume / 70) ** 1.5;
    for (const [type, f0, f1, len, vol, delay = 0] of S[name] as Layer[]) {
      const t = ctx.currentTime + delay, g = ctx.createGain();
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len); g.connect(out);
      if (type === 'noise') {
        const n = ctx.createBufferSource(), band = ctx.createBiquadFilter();
        band.type = 'bandpass'; band.Q.value = 0.7; band.frequency.setValueAtTime(f0, t); band.frequency.exponentialRampToValueAtTime(f1, t + len);
        n.buffer = hiss; n.connect(band); band.connect(g); n.start(t, Math.random() * 0.4, len + 0.02);
      } else for (const [wave, k, v] of (type === 'pluck' ? [['triangle', 1, 1], ['sine', 2.01, 0.35]] : [[type, 1, 1]]) as Array<[OscillatorType, number, number]>) {
        const o = ctx.createOscillator(), h = ctx.createGain(); o.type = wave; h.gain.value = v; h.connect(g);
        o.frequency.setValueAtTime(f0 * k, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1 * k), t + len); o.connect(h); o.start(t); o.stop(t + len);
      }
    }
  } catch { /* audio unavailable */ }
}
