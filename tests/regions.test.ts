import { describe, expect, it } from 'vitest';
import { startingDeck } from '../src/data/cards';
import { capitalParams, PROVISIONAL as P } from '../src/data/config';
import { ENCOUNTER, ENCOUNTERS } from '../src/data/encounters';
import { MOB_FOES } from '../src/data/foes';
import { HOMES, LOCALS } from '../src/data/homes';
import { TERRITORIES } from '../src/data/territories';
import { hardness, stirBands, wildBand } from '../src/engine/ai';
import { createBattle } from '../src/engine/battle';
import * as G from '../src/engine/strategy';
import type { GameState, Stage } from '../src/engine/types';
import { botBattle } from './bot';

const STAGE: Stage[] = [1, 2, 3, 4], who = (e: { foes: readonly string[] }) => [...e.foes].sort().join();
const bands = (s: GameState) => Object.fromEntries(Object.keys(HOMES).map((t) => [t, G.guardOf(s, t)?.band]));

describe('the people of each place', () => {
  it('live in every free place that is no landmark and has no famous warrior, and nowhere else', () => {
    const s = G.newGame('red', 1), free = Object.keys(TERRITORIES).filter((t) => s.owner[t] === 'neutral' && TERRITORIES[t].kind === 'circle' && !G.isNamed(G.guardOf(s, t)!.defId));
    expect(Object.keys(HOMES).sort()).toEqual(free.sort());
  });
  it('are known enemies, one to three, with names of their own, and suit the ground', () => {
    const all = [...ENCOUNTERS, ...LOCALS]; expect(new Set(all.map((e) => e.name)).size).toBe(all.length); expect(Object.keys(ENCOUNTER).length).toBe(all.length);
    for (const e of LOCALS) { expect(e.foes.length).toBeLessThanOrEqual(3); e.foes.forEach((x) => expect(MOB_FOES, e.name).toContain(x)); expect(e.tip.length, e.name).toBeGreaterThan(5); expect(e.tip.length, e.name).toBeLessThanOrEqual(32); }
    for (const [t, by] of Object.entries(HOMES)) for (const n of STAGE) for (const e of by[n].flat()) expect([e.tier, e.terrain], `${t} ${e.name}`).toEqual([n, [TERRITORIES[t].terrain]]);
  });
  it('are several for every stage and difficulty, never the same party twice, with room for three', () => {
    for (const [t, by] of Object.entries(HOMES)) for (const n of STAGE) {
      expect(by[n].length).toBe(3); for (const lot of by[n]) expect(lot.length, `${t} ${n}`).toBeGreaterThanOrEqual(2);
      const all = by[n].flat(); expect(new Set(all.map(who)).size, `${t} ${n}`).toBe(all.length); expect(all.some((e) => e.foes.length === 3), `${t} ${n}`).toBe(true);
    }
  });
  it('no two places have the same people', () => {
    const sets = Object.values(HOMES).map((by) => new Set(by[1].flat().map(who)));
    sets.forEach((a, i) => sets.slice(i + 1).forEach((b) => expect([...a].filter((x) => b.has(x)).length).toBeLessThanOrEqual(3)));
  });
  it('every group can be fought to an end', () => {
    for (const e of LOCALS) {
      const { battle: b } = createBattle({ kind: 'offense', attacker: 'blue', defender: 'neutral', territory: null, terrain: 'plain', deck: startingDeck('red'), params: capitalParams([]), allies: ['kaidou', 'isogai', 'shizuku'].map((defId) => ({ warriorId: null, defId, level: 6 })), enemies: e.foes.map((defId) => ({ warriorId: null, defId, level: 4 })) }, { rng: 3 });
      botBattle(b, { rng: 3 }); expect(['won', 'lost'], e.name).toContain(b.phase); expect(b.turn, e.name).toBeLessThan(60);
    }
  }, 60000);
});

describe('which of them a campaign meets', () => {
  it('is drawn by difficulty: a quarter easy, half usual, a quarter hard', () => {
    const s = G.newGame('blue', 1), n = [0, 0, 0], all = Object.keys(HOMES); for (s.born = 1; s.born <= 200; s.born++) for (const t of all) n[hardness(s, t)]++;
    n.forEach((x, i) => expect(Math.abs(x / 200 / all.length - P.bandOdds[i])).toBeLessThan(0.03));
    for (const t of all) for (const k of STAGE) expect(HOMES[t][k][hardness(s, t)]).toContain(wildBand(s, t, k));
  });
  it('differs from campaign to campaign, and is the same for the same one', () => {
    const [a, b, again] = [1, 2, 1].map((seed) => bands(G.newGame('red', seed))); expect(again).toEqual(a);
    expect(Object.keys(HOMES).filter((t) => a[t] !== b[t]).length).toBeGreaterThan(20);
    for (const t of Object.keys(HOMES)) expect(HOMES[t][1].flat().map((e) => e.id)).toContain(a[t]);
  });
  it('is as hard at every later stage as it was at first, and loses nobody for it', () => {
    for (const [t, by] of Object.entries(HOMES)) for (const i of [0, 1, 2]) for (const k of [2, 3, 4] as Stage[]) if (STAGE.some((j) => j < k && by[j][i].some((e) => e.foes.length === 3))) expect(by[k][i].some((e) => e.foes.length === 3), `${t} ${k} ${i}`).toBe(true);
    for (let seed = 1; seed <= 12; seed++) {
      const s = G.newGame('red', seed), lot = (t: string) => { const e = ENCOUNTER[G.guardOf(s, t)!.band!]; return HOMES[t][e.tier].findIndex((l) => l.includes(e)); }, was = Object.fromEntries(Object.keys(HOMES).map((t) => [t, [lot(t), G.holders(s, t).length]]));
      for (const at of [6, 13, 21]) { s.progress = at; for (let i = 0; i < 25; i++) stirBands(s); for (const t of Object.keys(HOMES)) expect([lot(t), G.holders(s, t).length], `${seed} ${t} ${at}`).toEqual(was[t]); }
    }
  });
  it('stays through the rounds of a stage and through saving, and grows into people of the same place', () => {
    const s = G.newGame('yellow', 4), a = bands(s); for (let i = 0; i < 12; i++) stirBands(s); expect(bands(s)).toEqual(a); expect(bands(G.deserialize(G.serialize(s))!)).toEqual(a);
    for (const w of G.escortsOf(s, 'n35').slice(0, 1)) delete s.warriors[w.id]; const left = G.holders(s, 'n35').length;
    s.progress = 21; for (let i = 0; i < 80; i++) stirBands(s); const z = bands(s);
    for (const t of Object.keys(HOMES)) expect(HOMES[t][4].flat().map((e) => e.id), t).toContain(z[t]);
    expect(G.holders(s, 'n35').length).toBe(left); // growing fills no gap
  });
});
