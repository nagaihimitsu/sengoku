import { PIECES, pieceAfter, type PieceId } from '../data/music';
import { settings } from './settings';
import { speaker } from './sfx';
import { perform, RATE, secondsOf } from './synth';

/**
 * Background music. A worker plays the scores of data/music.ts into buffers, section by section and ahead of time; here they are laid end
 * to end, one piece is faded into the next, and all is silent while the page is out of sight. Browsers allow sound only after a touch or
 * a key, so the music begins with the first one.
 */
type Ears = [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>];
interface Playing { id: PieceId; /** which section of the form comes next */ at: number; /** when it begins, on the clock of the speaker */ next: number; gain: GainNode; sources: Set<AudioBufferSourceNode> }
/** Seconds of notice the speaker gets, against a page that is busy. */
const AHEAD = 1.5;
const CACHE = 48 * 1024 * 1024;

let want: PieceId | null = null, now: Playing | null = null, out: GainNode | null = null, timer = 0, busy: string | null = null, worker: Worker | null | undefined;
const ready = new Map<string, AudioBuffer>(), /** where the long pieces were left, to go on from there */ left = new Map<PieceId, number>();
const keyOf = (id: PieceId, at: number) => `${id}/${PIECES[id].form[at % PIECES[id].form.length]}`;

// ---------- playing into memory ----------
/** Without workers: in small bites between the frames. */
async function here(id: PieceId, section: string): Promise<Ears> {
  const run = perform(PIECES[id], section); let r = run.next(), t = performance.now();
  while (!r.done) { if (performance.now() - t > 7) { await new Promise((go) => setTimeout(go, 14)); t = performance.now(); } r = run.next(); }
  return r.value as Ears;
}
function make(id: PieceId, section: string): Promise<Ears> {
  if (worker === undefined) try { worker = new Worker(new URL('./bgm-worker.ts', import.meta.url), { type: 'module' }); } catch { worker = null; }
  const w = worker; if (!w) return here(id, section);
  return new Promise((done) => {
    w.onmessage = (e: MessageEvent<Ears>) => done(e.data);
    w.onerror = (e) => { e.preventDefault(); w.terminate(); worker = null; done(here(id, section)); };
    w.postMessage({ id, section });
  });
}
/** Sections that will be needed soon, the most urgent first. No more than that: a phone has other things to do as well. */
function wishes(): string[] {
  if (!want) return [];
  const from = now?.id === want ? now.at : left.get(want) ?? 0, then = pieceAfter(want);
  return now?.id === want ? [keyOf(want, from), keyOf(want, from + 1), ...(then ? [keyOf(then, 0)] : [])] : [keyOf(want, from)];
}
let rest = 0;
/** Lets the screen that has just changed be drawn before the work begins. */
const soon = () => { if (!rest) rest = window.setTimeout(() => { rest = 0; pump(); }, 500); };
function pump() {
  if (busy || !settings.music) return;
  const list = wishes(), key = list.find((k) => !ready.has(k)); if (!key) return;
  busy = key; const [id, section] = key.split('/') as [PieceId, string];
  void make(id, section).then((ears) => {
    const b = new AudioBuffer({ length: ears[0].length, numberOfChannels: 2, sampleRate: RATE }); ears.forEach((ear, i) => b.copyToChannel(ear, i));
    ready.set(key, b);
    const keep = new Set(wishes()); let size = 0; for (const x of ready.values()) size += x.length * 8;
    for (const [k, x] of ready) { if (size <= CACHE) break; if (!keep.has(k)) { ready.delete(k); size -= x.length * 8; } }
    busy = null; tick(); pump();
  }).catch(() => { /* no sound on this device; busy stays set, so it is not tried again */ });
}

// ---------- the speaker ----------
const loudness = () => 0.585 * (settings.musicVolume / 70) ** 1.5;
function tick() {
  const ctx = speaker(false);
  if (!now || ctx?.state !== 'running') return;
  while (now.next < ctx.currentTime + AHEAD) {
    const key = keyOf(now.id, now.at), b = ready.get(key); if (!b) return; // late: it comes in when it is ready
    ready.delete(key); ready.set(key, b); // used last
    const p = now, piece = PIECES[p.id], from = Math.max(p.next, ctx.currentTime + 0.05), s = ctx.createBufferSource();
    s.buffer = b; s.connect(p.gain); s.start(from); p.sources.add(s); s.onended = () => { s.disconnect(); p.sources.delete(s); };
    if (/^(map|deep)_/.test(p.id)) left.set(p.id, p.at % piece.form.length);
    p.next = from + secondsOf(piece, piece.form[p.at % piece.form.length]); p.at++;
    document.documentElement.dataset.music = p.id;
    soon();
  }
}
function leave(p: Playing, ctx: AudioContext, seconds: number) {
  const t = ctx.currentTime, g = p.gain.gain;
  g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + seconds);
  for (const s of p.sources) s.stop(t + seconds + 0.05);
  document.documentElement.dataset.music = '';
}
/** Brings what is heard in line with what is wanted. */
function settle() {
  const ctx = speaker(false), id = settings.music && settings.musicVolume ? want : null;
  if (id) soon();
  if (ctx?.state !== 'running') return;
  if (!out) { out = ctx.createGain(); out.connect(ctx.destination); out.gain.value = loudness(); }
  if (now?.id !== id) {
    const sudden = id === 'battle' || id === 'lord' || id === 'heaven', gap = now ? (sudden ? 0.35 : 0.9) : 0;
    if (now) { leave(now, ctx, sudden ? 0.6 : 1.6); now = null; }
    if (id) {
      const gain = ctx.createGain(), t = ctx.currentTime + gap; gain.connect(out);
      gain.gain.setValueAtTime(0, ctx.currentTime); gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(1, t + (sudden ? 0.1 : 0.7));
      now = { id, at: left.get(id) ?? 0, next: t, gain, sources: new Set() };
    }
  }
  if (now && !timer) timer = window.setInterval(tick, 400);
  if (!now && timer) { clearInterval(timer); timer = 0; }
  tick();
}
/** Asks for a piece; nothing happens if it is already playing. */
export function music(id: PieceId) {
  if (!want) {
    const wake = () => {
      if (!settings.music || (now && speaker(false)?.state === 'running')) return;
      void speaker()?.resume().then(settle, () => { /* not allowed yet */ });
    };
    for (const e of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, wake, { passive: true, capture: true });
    document.addEventListener('visibilitychange', () => {
      const ctx = speaker(false); if (!ctx) return;
      if (document.hidden) void ctx.suspend(); else void ctx.resume().then(settle, () => { /* the next touch will do it */ });
    });
  }
  if (id !== want) { want = id; settle(); }
}
/** To be called when the preferences have changed. */
export function retune() {
  const ctx = speaker(settings.music); if (!ctx) return;
  if (out) out.gain.setTargetAtTime(loudness(), ctx.currentTime, 0.05);
  if (ctx.state === 'running') settle(); else if (settings.music) void ctx.resume().then(settle, () => { /* not allowed yet */ });
}
/** The name of the piece that belongs to the present screen. */
export const pieceName = () => (want ? PIECES[want].name : '');
