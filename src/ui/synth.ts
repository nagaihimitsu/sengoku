import { SCALES, type Inst, type Part, type Piece } from '../data/music';

/**
 * Plays the scores of data/music.ts into plain arrays of samples: struck strings are Karplus-Strong loops, flutes are a few harmonics with
 * breath and vibrato, drums are falling tones with noise. Nothing here touches the browser, so the tests can listen to it as well.
 */
export const RATE = 32000;
const BEATS = 4;
/** Seconds a section rings on after its last bar. It is laid over the beginning of the next one. */
export const TAIL = 3;

export interface Note { /** in beats from the start of the section */ at: number; beats: number; pitches: number[]; grace: boolean; tremolo: boolean }
const semitone = (scale: number[], degree: number, octave: number) => scale[(degree - 1) % scale.length] + 12 * (octave + Math.floor((degree - 1) / scale.length));
export const barsOf = (p: Piece, section: string) => p.bars?.[section] ?? 8;
export const secondsOf = (p: Piece, section: string) => (barsOf(p, section) * BEATS * 60) / p.bpm;
/** The line an instrument has in a section, if any. */
const lineOf = (part: Part, section: string) => Object.entries(part.play).find(([k]) => k.includes(section))?.[1];

/** Reads one line of a score. Throws when it does not fit into the section, which the tests check for every line. */
export function notesOf(p: Piece, part: Part, section: string): Note[] {
  const line = lineOf(part, section);
  if (!line) return [];
  const step = part.step ?? 2, all = barsOf(p, section) * BEATS * step, scale = SCALES[p.scale];
  const signs = line.replace(/[\s|]/g, '').match(part.on === 'drums' ? /./g : /[1-7][',^~]*(?:\+[1-7][',]*)*|[-.]/g) ?? [];
  if (!signs.length || signs.join('') !== line.replace(/[\s|]/g, '') || all % signs.length) throw new Error(`${p.name} ${section} ${part.on}: ${signs.length} signs do not fill ${all}`);
  const out: Note[] = [];
  for (let i = 0; i < all; i++) {
    const x = signs[i % signs.length], prev = out[out.length - 1];
    if (x === '.') continue;
    if (x === '-' && part.on !== 'drums') { if (prev && Math.abs(prev.at + prev.beats - i / step) < 1e-6) prev.beats += 1 / step; continue; }
    const pitches = part.on === 'drums' ? [x.charCodeAt(0)] : x.split('+').map((n) => p.key + 12 * (part.oct ?? 0) + semitone(scale, Number(n[0]), n.split("'").length - n.split(',').length));
    out.push({ at: i / step, beats: 1 / step, pitches, grace: x.includes('^'), tremolo: x.includes('~') });
  }
  return out;
}

// ---------- instruments ----------
type Rand = () => number;
/** The same noise every time, so that a piece always sounds the same. */
export const noise = (seed: number): Rand => { let x = seed | 0 || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 2147483648 - 1; }; };
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
const samples = (seconds: number) => Math.max(1, Math.round(seconds * RATE));

interface String { /** seconds until it is silent, at A3 */ ring: number; /** 0 bright, towards 1 dull */ dull: number; /** where it is struck, as a share of its length */ at: number; /** sound of the plectrum on wood or skin */ knock: number; /** buzzing against the neck */ buzz: number }
const STRINGS: Record<'koto' | 'bass' | 'shamisen' | 'biwa', String> = {
  koto: { ring: 3, dull: 0.22, at: 0.13, knock: 0.1, buzz: 0 }, bass: { ring: 3.2, dull: 0.42, at: 0.2, knock: 0.12, buzz: 0.1 },
  shamisen: { ring: 1.1, dull: 0.16, at: 0.09, knock: 0.42, buzz: 0.35 }, biwa: { ring: 1.7, dull: 0.26, at: 0.1, knock: 0.32, buzz: 0.75 },
};
function struck(midi: number, kind: String, rand: Rand): Float32Array {
  const f = hz(midi), ring = kind.ring * Math.min(1.5, Math.max(0.35, (220 / f) ** 0.45)), n = samples(Math.min(TAIL, ring)), out = new Float32Array(n);
  // One trip along the string: a whole delay, a tuned fraction (all-pass) and the damping, which delays a little as well.
  const w = (2 * Math.PI * f) / RATE, damp = kind.dull, lag = Math.atan2(damp * Math.sin(w), 1 - damp * Math.cos(w)) / w, trip = RATE / f - lag, whole = Math.floor(trip - 0.2), rest = trip - whole, tune = (1 - rest) / (1 + rest);
  const gain = 10 ** (-3 / (f * ring)), loop = new Float32Array(whole);
  let soft = 0, mean = 0;
  for (let i = 0; i < whole; i++) { soft += (rand() - soft) * (0.35 + 0.5 * (1 - damp)); loop[i] = soft; mean += soft / whole; }
  const nail = Math.max(1, Math.round(whole * kind.at)), raw = loop.slice();
  for (let i = 0; i < whole; i++) loop[i] = raw[i] - mean - 0.75 * (raw[(i + whole - nail) % whole] - mean);
  let low = 0, x1 = 0, y1 = 0, thump = 0;
  for (let i = 0, k = 0; i < n; i++, k = k + 1 === whole ? 0 : k + 1) {
    const x = loop[k]; out[i] = x;
    low += (x - low) * (1 - damp);
    const y = tune * (low - y1) + x1; x1 = low; y1 = y;
    loop[k] = y * gain;
  }
  const strike = samples(0.028);
  for (let i = 0; i < n; i++) {
    let v = out[i];
    if (kind.buzz) v += kind.buzz * 0.5 * Math.tanh(v * 5) * Math.min(1, i / 500);
    if (i < strike) { thump += (rand() - thump) * 0.22; v += thump * kind.knock * 2.4 * (1 - i / strike); }
    out[i] = v * Math.min(1, i / 24) * Math.min(1, (n - i) / 1600);
  }
  return level(out, 0.5);
}
/** Loudest sample at `top`, so that no string stands out by its pitch. */
function level(a: Float32Array, top: number): Float32Array {
  let m = 1e-9; for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i]));
  for (let i = 0; i < a.length; i++) a[i] *= top / m;
  return a;
}
interface Pipe { /** strength of the harmonics */ tones: number[]; breath: number; /** seconds to speak */ attack: number; /** cents */ vibrato: number; speed: number; /** cents below, sliding up into the note */ scoop: number }
const PIPES: Record<'shaku' | 'fue', Pipe> = {
  shaku: { tones: [1, 0.32, 0.2, 0.05, 0.03], breath: 0.16, attack: 0.075, vibrato: 24, speed: 4.7, scoop: 80 },
  fue: { tones: [1, 0.24, 0.09, 0.03], breath: 0.07, attack: 0.035, vibrato: 16, speed: 5.6, scoop: 35 },
};
/** One round of a pipe's wave, ready to be read at any speed. */
const waves = new Map<Pipe, Float32Array>();
const WAVE = 2048;
function waveOf(k: Pipe): Float32Array {
  let w = waves.get(k); if (w) return w;
  w = new Float32Array(WAVE + 1); const sum = k.tones.reduce((a, b) => a + b);
  for (let i = 0; i <= WAVE; i++) for (let h = 0; h < k.tones.length; h++) w[i] += (k.tones[h] / sum) * Math.sin((2 * Math.PI * i * (h + 1)) / WAVE);
  waves.set(k, w); return w;
}
function blown(midi: number, seconds: number, k: Pipe, rand: Rand): Float32Array {
  const hold = Math.max(0.09, seconds * 0.97), off = 0.14, n = samples(hold + off), out = new Float32Array(n), f = hz(midi), wave = waveOf(k), reach = 2 * Math.cos((2 * Math.PI * f * 2) / RATE) * 0.985;
  let phase = 0, a = 0, b = 0, env = 0;
  for (let from = 0; from < n; from += 16) { // pitch and breath change slowly: once in 16 samples is enough
    const t = from / RATE, sway = Math.min(1, Math.max(0, (t - 0.28) / 0.5)), turn = 2 * Math.PI * k.speed * t, to = Math.min(n, from + 16);
    const step = (WAVE * f * 2 ** ((k.vibrato * sway * Math.sin(turn) - k.scoop * Math.exp(-t / 0.035)) / 1200)) / RATE;
    const aim = Math.min(1, t / k.attack) * (0.8 + 0.2 * Math.exp(-t * 2.5)) * (1 + 0.12 * sway * Math.sin(turn + 0.8)) * (t > hold ? Math.max(0, 1 - (t - hold) / off) ** 2 : 1);
    const breath = k.breath * (0.6 + 1.6 * Math.exp(-t * 22)), rise = (aim - env) / 16;
    for (let i = from; i < to; i++) {
      phase += step; if (phase >= WAVE) phase -= WAVE;
      const at = phase | 0, air = rand() * 0.06 + reach * a - 0.97 * b; b = a; a = air; env += rise; // breath, coloured by the pipe
      out[i] = env * ((wave[at] + (wave[at + 1] - wave[at]) * (phase - at)) * 0.62 + air * breath);
    }
  }
  return out;
}
/** A mouth organ: chords that swell and fade. */
function swell(midi: number, seconds: number): Float32Array {
  const n = samples(seconds + 1.2), out = new Float32Array(n), f = hz(midi), rise = Math.min(0.9, seconds * 0.4);
  for (let h = 1; h <= 6 && f * h < 5200; h++) for (const off of [0.9975, 1.0025]) {
    const w = (2 * Math.PI * f * h * off) / RATE, v = 0.5 / h ** 1.15;
    // A turning pointer instead of a sine for every sample.
    const c = Math.cos(w), s = Math.sin(w); let x = Math.cos(h * 1.7 + off * 40), y = Math.sin(h * 1.7 + off * 40);
    for (let i = 0; i < n; i++) { const q = x * c - y * s; y = x * s + y * c; x = q; out[i] += y * v; }
  }
  for (let i = 0; i < n; i++) { const t = i / RATE; out[i] *= 0.28 * Math.min(1, t / rise) * Math.min(1, (n / RATE - t) / 1.4); }
  return out;
}
/** Things of metal ring in tones that are no harmonics: [times the pitch, strength, seconds]. */
function rung(f: number, tones: Array<[number, number, number]>, top: number): Float32Array {
  const n = samples(Math.min(TAIL, Math.max(...tones.map((t) => t[2])))), out = new Float32Array(n);
  for (const [k, v, ring] of tones) {
    if (f * k > RATE * 0.45) continue;
    const w = (2 * Math.PI * f * k) / RATE, fade = 10 ** (-3 / (ring * RATE)), c = Math.cos(w), s = Math.sin(w); let x = v, y = 0;
    for (let i = 0; i < n; i++) { const q = (x * c - y * s) * fade; y = (x * s + y * c) * fade; x = q; out[i] += y; }
  }
  for (let i = Math.max(0, n - 1600); i < n; i++) out[i] *= (n - i) / 1600;
  return level(out, top);
}
const BELL: Array<[number, number, number]> = [[1, 1, 2.8], [1.004, 0.6, 2.8], [2.76, 0.42, 1.5], [5.4, 0.2, 0.7], [8.93, 0.08, 0.3]];
/** A skin: a tone that falls as it fades, and the slap of the stick. */
function skin(from: number, to: number, ring: number, slap: number, tone: number, top: number, rand: Rand): Float32Array {
  const n = samples(ring), out = new Float32Array(n); let phase = 0, low = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE, f = to + (from - to) * Math.exp(-t * 26); phase += f / RATE;
    low += (rand() - low) * tone;
    out[i] = (Math.sin(2 * Math.PI * phase) + 0.42 * Math.sin(2 * Math.PI * phase * 2.3 + 1) * Math.exp(-t * 14)) * Math.exp((-5.5 * t) / ring) + low * slap * Math.exp(-t * 55);
    out[i] *= Math.min(1, i / 40) * Math.min(1, (n - i) / 400);
  }
  return level(out, top);
}
/** Hissing things: noise through a gliding filter, with an envelope of its own. */
function hiss(seconds: number, centre: (t: number) => number, sharp: number, env: (t: number) => number, top: number, rand: Rand): Float32Array {
  const n = samples(seconds), out = new Float32Array(n); let lo = 0, band = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE, g = Math.min(1.2, 2 * Math.sin((Math.PI * Math.min(centre(t), 5000)) / RATE));
    lo += g * band; const hi = rand() - lo - sharp * band; band += g * hi;
    out[i] = band * env(t) * Math.min(1, (n - i) / 400);
  }
  return level(out, top);
}
function beat(sign: string, rand: Rand): Float32Array {
  switch (sign) {
    case 'D': return skin(128, 62, 1.1, 1.5, 0.12, 1, rand);
    case 'd': return skin(118, 66, 0.7, 0.8, 0.1, 0.5, rand);
    case 'T': return skin(430, 330, 0.2, 2.2, 0.5, 0.55, rand);
    case 't': return skin(420, 335, 0.14, 1.8, 0.45, 0.27, rand);
    case 'k': return rung(910, [[1, 1, 0.09], [1.63, 0.7, 0.06], [2.9, 0.4, 0.03]], 0.4);
    case 'w': return rung(392, [[1, 1, 0.16], [1.52, 0.4, 0.09], [2.7, 0.2, 0.04]], 0.5);
    case 'c': return hiss(1.1, () => 4600, 0.5, (t) => Math.exp(-t * 4.2), 0.34, rand);
    case 'g': return rung(98, [[1, 1, 3], [1.35, 0.7, 2.7], [1.83, 0.6, 2.2], [2.41, 0.5, 1.8], [3.17, 0.35, 1.2], [4.6, 0.22, 0.8]], 0.8);
    case 'b': return rung(1046, BELL, 0.3);
    case 's': return hiss(0.7, () => 4900, 0.12, (t) => Math.exp(-t * 6) * (0.55 + 0.45 * Math.sin(2 * Math.PI * 17 * t) ** 2), 0.22, rand);
    case 'a': return rung(1240, [[1, 1, 0.5], [1.48, 0.8, 0.4], [2.21, 0.6, 0.28], [3.3, 0.4, 0.16]], 0.3);
    case 'v': return hiss(3, (t) => 420 + 380 * Math.sin((Math.PI * t) / 3) ** 2, 0.35, (t) => Math.sin((Math.PI * Math.min(3, t)) / 3) ** 2, 0.3, rand);
    case 'o': { const n = samples(0.34), out = new Float32Array(n); let p = 0; for (let i = 0; i < n; i++) { const t = i / RATE; p += (620 + 780 * Math.min(1, t / 0.07)) / RATE; out[i] = Math.sin(2 * Math.PI * p) * Math.exp(-t * 17) * Math.min(1, i / 60) * Math.min(1, (n - i) / 300); } return level(out, 0.4); }
    default: throw new Error(`no such stroke: ${sign}`);
  }
}
export function sound(on: Inst, pitch: number, seconds: number, rand: Rand): Float32Array {
  switch (on) {
    case 'drums': return beat(String.fromCharCode(pitch), rand);
    case 'shaku': case 'fue': return blown(pitch, seconds, PIPES[on], rand);
    case 'pad': return swell(pitch, seconds);
    case 'rin': return rung(hz(pitch), BELL, 0.5);
    default: return struck(pitch, STRINGS[on], rand);
  }
}
/** What `vol` 1 means for each instrument, so that equal numbers in a score sound about equally loud. */
const WEIGHT: Record<Inst, number> = { koto: 1.6, bass: 1.45, shamisen: 1.5, biwa: 1.2, shaku: 0.44, fue: 0.42, pad: 0.55, rin: 1.3, drums: 1.05 };
const LASTING: Inst[] = ['shaku', 'fue', 'pad']; // the others ring as long as they do, whatever the score says

// ---------- the hall ----------
/** Four echoes that feed themselves and two that blur them, for each ear. At half the rate: a hall swallows the high tones anyway. */
function* hall(from: Float32Array, to: Float32Array, spread: number): Generator<void> {
  const size = (x: number) => Math.round(((x + spread) * RATE) / 88200), n = from.length >> 1, dry = new Float32Array(n), sum = new Float32Array(n);
  for (let k = 0; k < n; k++) dry[k] = (from[2 * k] + from[2 * k + 1]) * 0.1;
  for (const x of [1557, 1617, 1491, 1422]) {
    const m = size(x), d = new Float32Array(m); let soft = 0;
    for (let k = 0, i = 0; k < n; k++) { const y = d[i]; soft += (y - soft) * 0.8; d[i] = dry[k] + soft * 0.84; if (++i === m) i = 0; sum[k] += y; }
    yield;
  }
  for (const x of [556, 341]) {
    const m = size(x), d = new Float32Array(m);
    for (let k = 0, i = 0; k < n; k++) { const y = d[i], z = sum[k] - y * 0.5; d[i] = z; sum[k] = y + z * 0.5; if (++i === m) i = 0; }
    yield;
  }
  let last = 0; for (let k = 0; k < n; k++) { const v = sum[k]; to[2 * k] += (last + v) * 0.5; to[2 * k + 1] += v; last = v; }
}

/** One section as it leaves the hall: left and right ear, TAIL seconds longer than its bars. Pauses often, so that it can be made in small pieces. */
export function* perform(p: Piece, section: string): Generator<void, [Float32Array, Float32Array]> {
  const beatLen = 60 / p.bpm, n = samples(secondsOf(p, section) + TAIL), L = new Float32Array(n), R = new Float32Array(n), wetL = new Float32Array(n), wetR = new Float32Array(n);
  const made = new Map<string, Float32Array>();
  for (const [q, part] of p.parts.entries()) {
    const rand = noise(7919 * (q + 1) + section.charCodeAt(0) * 31), right = Math.sin(((part.pan ?? 0) + 1) * Math.PI / 4), left = Math.cos(((part.pan ?? 0) + 1) * Math.PI / 4), wet = part.wet ?? 0.25;
    const lay = (pitch: number, at: number, seconds: number, vol: number) => {
      const lasting = LASTING.includes(part.on), key = `${part.on}${pitch}${lasting ? `/${seconds.toFixed(3)}` : ''}`;
      let s = made.get(key); if (!s) { s = sound(part.on, pitch, seconds, rand); made.set(key, s); }
      const from = Math.max(0, Math.round(at * RATE)), m = Math.min(s.length, n - from), l = left * vol, r = right * vol, wl = l * wet, wr = r * wet;
      for (let i = 0; i < m; i++) { const v = s[i], j = from + i; L[j] += v * l; R[j] += v * r; wetL[j] += v * wl; wetR[j] += v * wr; }
    };
    for (const x of notesOf(p, part, section)) {
      // Nobody plays like a clock: a few thousandths early or late, a little louder on the beats that carry the bar.
      const at = x.at * beatLen + (part.on === 'drums' ? 0.002 : 0.005) * (1 + rand()), vol = part.vol * WEIGHT[part.on] * (1 + 0.07 * rand()) * (x.at % BEATS === 0 ? 1.08 : x.at % 1 ? 0.92 : 1), len = x.beats * beatLen, scale = SCALES[p.scale];
      for (const [i, pitch] of x.pitches.entries()) {
        const roll = part.on === 'pad' || part.on === 'drums' ? 0 : i * 0.016; // chords on strings are rolled
        if (x.grace) { const step = scale.map((v) => ((v + p.key - pitch) % 12 + 12) % 12).filter(Boolean); lay(pitch + Math.min(...step), at, 0.1, vol * 0.55); }
        if (x.tremolo) for (let t = 0, gap = 0.19, v = 0.6; t < len * 0.9; t += gap, gap = Math.max(0.085, gap * 0.86), v = Math.min(0.85, v * 1.05)) lay(pitch, at + t, 0.1, vol * v * (t > len * 0.6 ? 0.8 : 1));
        else lay(pitch, at + roll + (x.grace ? 0.075 : 0), len, vol);
      }
      yield;
    }
  }
  yield* hall(wetL, L, 0); yield* hall(wetR, R, 23);
  for (const ear of [L, R]) { // a soft ceiling, and silence at the very end
    for (let i = 0; i < n; i++) { const v = ear[i] * p.level; ear[i] = Math.abs(v) < 0.6 ? v : Math.sign(v) * (0.6 + 0.38 * Math.tanh((Math.abs(v) - 0.6) / 0.38)); }
    for (let i = n - 3200; i < n; i++) ear[i] *= (n - i) / 3200;
    yield;
  }
  return [L, R];
}
