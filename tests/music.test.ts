/** The scores, the instruments that play them, and which piece belongs to which scene. */
import { describe, expect, it } from 'vitest';
import { FACTIONS, MAJORS } from '../src/data/factions';
import { DUNGEONS } from '../src/data/dungeons';
import { PIECES, pieceAfter, pieceFor, type Inst, type Piece, type PieceId } from '../src/data/music';
import * as G from '../src/engine/strategy';
import type { GameState } from '../src/engine/types';
import { barsOf, noise, notesOf, perform, RATE, secondsOf, sound, TAIL } from '../src/ui/synth';

const all = Object.entries(PIECES) as Array<[PieceId, Piece]>;
const listen = (p: Piece, section: string) => { const run = perform(p, section); let r = run.next(); while (!r.done) r = run.next(); return r.value; };
const rms = (a: Float32Array, from = 0, to = a.length) => { let n = 0; for (let i = from; i < to; i++) n += a[i] ** 2; return Math.sqrt(n / (to - from)); };

describe('the scores', () => {
  it.each(all)('%s fits its bars, and every line is used', (_, p) => {
    const form = new Set(p.form);
    for (const k of Object.keys(p.bars ?? {})) expect(form).toContain(k);
    for (const part of p.parts) {
      const letters = Object.keys(part.play).join('');
      expect(new Set(letters).size, `${part.on} has one line for each section`).toBe(letters.length);
      for (const k of letters) expect(form).toContain(k);
    }
    for (const s of form) {
      const lines = p.parts.map((q) => notesOf(p, q, s));
      expect(lines.filter((x) => x.length).length).toBeGreaterThan(1);
      for (const n of lines.flat()) { expect(n.at).toBeLessThan(barsOf(p, s) * 4); expect(n.at + n.beats).toBeLessThanOrEqual(barsOf(p, s) * 4 + 1e-6); }
    }
    expect([...p.form].reduce((n, s) => n + secondsOf(p, s), 0), 'long enough not to tire').toBeGreaterThan(40);
  });
  it('rejects a line that is too long or holds an unknown sign', () => {
    const p = PIECES.battle, line = (play: string) => () => notesOf(p, { on: 'koto', vol: 1, play: { A: play } }, 'A');
    expect(line('1-2-3-4-5')).toThrow(); expect(line('1-2-8-4-')).toThrow(); expect(line('1-2-3-4-')).not.toThrow();
  });
  it('reads octaves, chords, held notes and ornaments', () => {
    const p: Piece = { name: '', bpm: 60, key: 60, scale: 'yo', form: 'A', bars: { A: 1 }, level: 1, parts: [] }, read = (x: string) => notesOf(p, { on: 'koto', vol: 1, play: { A: x } }, 'A');
    const [a, b, c] = read("1--- 2'^~- 1,+3.");
    expect([a.at, a.beats, a.pitches]).toEqual([0, 2, [60]]); expect([b.at, b.beats, b.pitches, b.grace, b.tremolo]).toEqual([2, 1, [75], true, true]); expect([c.at, c.beats, c.pitches]).toEqual([3, 0.5, [48, 65]]);
  });
  it('keeps to the compass of the instruments', () => {
    const compass: Record<Exclude<Inst, 'drums'>, [number, number]> = { koto: [43, 86], bass: [31, 60], shamisen: [43, 84], biwa: [43, 74], shaku: [50, 84], fue: [67, 93], pad: [43, 79], rin: [72, 93] };
    for (const [id, p] of all) for (const q of p.parts) if (q.on !== 'drums') for (const s of new Set(p.form)) for (const n of notesOf(p, q, s)) for (const m of n.pitches) { expect(m, `${id} ${s} ${q.on}`).toBeGreaterThanOrEqual(compass[q.on][0]); expect(m, `${id} ${s} ${q.on}`).toBeLessThanOrEqual(compass[q.on][1]); }
  });
  it('has no long note of a melody rub against a held chord', () => {
    for (const [id, p] of all) for (const s of new Set(p.form)) {
      const held = p.parts.filter((q) => q.on === 'pad').flatMap((q) => notesOf(p, q, s));
      for (const q of p.parts) if (['shaku', 'fue', 'rin'].includes(q.on)) for (const n of notesOf(p, q, s)) if (n.beats >= 2) for (const h of held) if (h.at < n.at + n.beats && h.at + h.beats > n.at) for (const m of h.pitches)
        expect([1, 11], `${id} ${s} bar ${Math.floor(n.at / 4) + 1} ${q.on}`).not.toContain(Math.abs(m - n.pitches[0]) % 12);
    }
  });
});

describe('the instruments', () => {
  /** How far the strongest tone near the wanted one is off, in cents. */
  const off = (a: Float32Array, midi: number) => {
    const f = 440 * 2 ** ((midi - 69) / 12), from = 1600, n = Math.min(a.length - from, 14000); let best = 0, top = 0;
    for (let c = -30; c <= 30; c += 2) { const w = (2 * Math.PI * f * 2 ** (c / 1200)) / RATE; let x = 0, y = 0; for (let i = 0; i < n; i++) { const v = a[from + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n)); x += v * Math.cos(w * i); y += v * Math.sin(w * i); } if (x * x + y * y > top) { top = x * x + y * y; best = c; } }
    return Math.abs(best);
  };
  it.each([['koto', 45], ['koto', 79], ['bass', 31], ['bass', 55], ['shamisen', 45], ['shamisen', 77], ['biwa', 45], ['biwa', 70], ['shaku', 57], ['shaku', 79], ['fue', 72], ['fue', 91], ['rin', 81]] as Array<[Inst, number]>)('%s is in tune at %i', (on, midi) => {
    expect(off(sound(on, midi, 0.8, noise(3)), midi)).toBeLessThanOrEqual(on === 'fue' || on === 'shaku' ? 10 : 4);
  });
  it.each(all)('%s plays clean, at a loudness like the others', (_, p) => {
    const s = [...p.form].find((x) => x !== 'X')!, [L, R] = listen(p, s), n = Math.round(secondsOf(p, s) * RATE);
    expect(L.length).toBe(Math.round((secondsOf(p, s) + TAIL) * RATE)); expect(R.length).toBe(L.length);
    let top = 0; for (const ear of [L, R]) for (const v of ear) { if (!(Math.abs(v) <= 0.98)) throw new Error(`sample ${v}`); top = Math.max(top, Math.abs(v)); }
    expect(top).toBeGreaterThan(0.2);
    for (const ear of [L, R]) { expect(rms(ear, 0, n)).toBeGreaterThan(0.025); expect(rms(ear, 0, n)).toBeLessThan(0.16); expect(rms(ear, L.length - 300)).toBeLessThan(1e-3); }
  });
  it('plays the same every time', () => { expect(listen(PIECES.battle, 'X')[0]).toEqual(listen(PIECES.battle, 'X')[0]); });
});

describe('the scenes', () => {
  const at = (more: (s: GameState) => void) => { const s = G.newGame('red', 5); more(s); return pieceFor(s); };
  const fight = (kind: string, territory: string | null, more: (s: GameState) => void = () => {}) => at((s) => { s.phase = 'battle'; s.battle = { kind, territory } as GameState['battle']; more(s); });
  const plain = Object.keys(G.newGame('red', 5).owner).find((t) => !Object.values(FACTIONS).some((f) => f.capital === t))!;
  it('has a piece for each, and no piece without one', () => {
    const heard = new Set<PieceId>([pieceFor(null)]);
    for (const f of MAJORS) { const s = G.newGame(f, 5); expect(pieceFor(s)).toBe(`map_${f}`); heard.add(pieceFor(s)); }
    for (const site of Object.keys(DUNGEONS)) { const id = at((s) => { s.phase = 'dungeon'; s.dungeon = { site, stage: 'gate' } as GameState['dungeon']; }); expect(id).toBe(`deep_${site}`); heard.add(id); }
    for (const id of [at((s) => { s.phase = 'shop'; }), at((s) => { s.phase = 'victory'; }), at((s) => { s.phase = 'gameover'; }), fight('offense', plain), fight('offense', FACTIONS.blue.capital), fight('boss', null)]) heard.add(id);
    for (const id of heard) expect(PIECES[id], id).toBeDefined();
    expect([...heard].sort()).toEqual(all.map(([id]) => id).sort());
  });
  it('keeps the greater music for capitals, lords and the end', () => {
    expect(fight('offense', plain)).toBe('battle'); expect(fight('event', FACTIONS.red.capital)).toBe('battle');
    expect(fight('offense', FACTIONS.blue.capital)).toBe('lord'); expect(fight('defense', FACTIONS.red.capital)).toBe('lord'); expect(fight('boss', null)).toBe('heaven');
    const below = (stage: string) => fight('dungeon', 'mukuro', (s) => { s.dungeon = { site: 'mukuro', stage } as GameState['dungeon']; }); expect(below('foe')).toBe('battle'); expect(below('boss')).toBe('lord');
  });
  it('gets the battle ready while the map or a labyrinth is heard', () => { expect(pieceAfter('map_red')).toBe('battle'); expect(pieceAfter('deep_mukuro')).toBe('battle'); expect(pieceAfter('battle')).toBeNull(); });
});
