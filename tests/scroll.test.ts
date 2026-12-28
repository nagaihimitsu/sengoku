/** What a campaign leaves behind: who did what, the events worth a picture, and the scroll that is told in the end. */
import { describe, expect, it } from 'vitest';
import { PROVISIONAL as P } from '../src/data/config';
import { FACTIONS, MAJORS } from '../src/data/factions';
import { TERRITORIES } from '../src/data/territories';
import * as G from '../src/engine/strategy';
import type { Annal, GameState, MajorId } from '../src/engine/types';
import { deedWord, kanji, rollUp, scenesOf } from '../src/ui/scroll-text';

const game = (f: MajorId = 'blue', seed = 5) => { const s = G.newGame(f, seed); s.merchant.wins = -99; for (const w of Object.values(s.warriors)) w.exp = -1e5; return s; };
const FIELD = 'n19', SEAT = FACTIONS.red.capital!;
/** The player's first three march against a place held by `guard`, wherever it lies. */
function march(s: GameState, guard: string, party = ['kaidou', 'shizuku', 'isogai'], t = FIELD) {
  for (const w of Object.values(s.warriors)) if (w.territory === t) { w.territory = null; w.role = 'defense'; }
  const g = s.warriors[guard]; g.territory = t; g.role = 'defense'; g.status = 'alive'; // not everybody has arrived when a campaign begins
  s.owner[t] = g.faction;
  if (!TERRITORIES[t].adjacent.some((a) => s.owner[a] === s.player)) s.owner[TERRITORIES[t].adjacent[0]] = s.player;
  for (const id of party) { const w = s.warriors[id]; w.territory = null; w.role = 'defense'; w.hp = G.maxHpOf(w); }
  s.phase = 'player'; s.actions = 2; s.result = null;
  expect(G.startAttack(s, t, party)).toBeTruthy();
  return s.battle!;
}
/** Ends the battle at once. `felled`: who of the player's side goes down, and by whose hand. */
function settle(s: GameState, won: boolean, felled: Array<[index: number, by: number]> = [], how = '斬撃') {
  const b = s.battle!;
  for (const [i, by] of felled) Object.assign(b.units[i], { hp: 0, state: 'down', end: { how, by, whose: b.units[by].defId } });
  for (const u of b.units) if ((u.side === 'enemy') === won) { u.hp = 0; u.state = 'down'; u.end ??= { how: '一撃', by: won ? 0 : 3, whose: b.units[won ? 0 : 3].defId }; }
  b.phase = won ? 'won' : 'lost'; G.finishBattle(s);
  return s.result!;
}

describe('the story of a campaign', () => {
  const scroll = (annals: Annal[], over: Partial<GameState> = {}) => { const s = game(); Object.assign(s, { annals, phase: 'victory', turn: 21, deeds: { shizuku: { wins: 12, felled: 9, govern: 0 }, isogai: { wins: 1, felled: 0, govern: 0 }, kaidou: { wins: 0, felled: 0, govern: 40 }, akane: { wins: 0, felled: 1, govern: 0 } } }, over); return rollUp(s, 1); };
  it('counts who won, felled and governed, and names the three who did most', () => {
    const s = game(); march(s, 'akane'); settle(s, true); expect(s.deeds.kaidou).toMatchObject({ wins: 1, felled: 1 }); expect(s.deeds.shizuku).toMatchObject({ wins: 1, felled: 0 });
    expect(G.heroes(scroll([]) && Object.assign(game(), { deeds: { a: { wins: 1, felled: 0, govern: 0 }, b: { wins: 0, felled: 0, govern: 9 }, c: { wins: 2, felled: 2, govern: 0 }, d: { wins: 0, felled: 1, govern: 0 } } })).map((h) => h.id)).toEqual(['c', 'b', 'a']);
  });
  it('a seat that falls is remembered with those who took it and the last blow', () => {
    const s = game(); s.warriors.akane.level = 1; march(s, 'akane', undefined, SEAT); settle(s, true); const a = s.annals.find((x) => x.k === 'seat');
    expect(a).toMatchObject({ of: 'red', at: SEAT, by: ['kaidou', 'shizuku', 'isogai'], lord: 'akane', end: { by: 0 } });
  });
  it('remembers the dead, whoever struck them down, and those who joined or were lost', () => {
    const s = game(); march(s, 'akane'); settle(s, false, [[1, 3]]); for (const d of s.result!.dead) expect(s.annals).toContainEqual(expect.objectContaining({ k: 'fell', who: s.warriors[d].defId, at: FIELD }));
    const t = game(), was = P.deathChance; P.deathChance = 100; try { march(t, 'akane'); settle(t, false, [[1, 3]]); } finally { P.deathChance = was; }
    expect(t.annals.filter((a) => a.k === 'fell').length).toBe(3); expect(t.annals.find((a) => a.k === 'fell' && a.who === 'shizuku')).toMatchObject({ by: 'akane', at: FIELD });
  });
  it('is told in order, small events gathered, with an end for every outcome', () => {
    const l: Annal[] = [{ turn: 2, k: 'join', who: 'akane', at: FIELD }, { turn: 3, k: 'join', who: 'enjou', at: FIELD }, { turn: 4, k: 'fell', who: 'isogai', at: FIELD, by: 'gondou' }, { turn: 9, k: 'star', at: SEAT }, { turn: 10, k: 'out', at: SEAT }, { turn: 18, k: 'unite' }, { turn: 20, k: 'rank', n: 2, won: true, by: ['shizuku'], end: { how: '影縫い', by: 0, whose: 'shizuku', card: 'nope' } }];
    const x = scenesOf(scroll(l)); expect(x.map((q) => q.title)).toEqual(['旗揚げ', '集う者', '磯貝、散る', '星、消ゆ', '天下統一', '天魔、討たる', '功ある者', '天下泰平']);
    expect(x[2].text).toContain('権藤に討たれた'); expect(x[4].text).toContain(FACTIONS.blue.name); expect(x[5].text).toContain('とどめは雫の札「影縫い」'); expect(x[5].card).toBeUndefined();
    expect(scenesOf(scroll([], { phase: 'gameover' })).at(-1)!.title).toBe('落城'); expect(scenesOf(scroll([], { phase: 'gameover', finale: {} as never })).at(-1)!.title).toBe('常闇');
  });
  it('writes numbers as a scroll does', () => { expect([1, 10, 11, 20, 21, 100, 110, 345, 2026].map(kanji)).toEqual(['一', '十', '十一', '二十', '二十一', '百', '百十', '三百四十五', '二千二十六']); expect(deedWord({ wins: 12, felled: 9, govern: 3 })).toBe('十二勝、九人を討つ'); });
  it('saves from before go on: seats that had already fallen are known, everything else begins now', () => {
    const s = game(); s.conqueredCapitals = [SEAT]; const o = JSON.parse(G.serialize(s)); o.version = 19; for (const k of ['born', 'deeds', 'annals']) delete o[k];
    const n = G.deserialize(JSON.stringify(o))!; expect([n.version, n.deeds]).toEqual([G.SAVE_VERSION, {}]); expect(n.annals).toEqual([expect.objectContaining({ turn: 0, k: 'seat', of: 'red', at: SEAT })]); expect(n.born).toEqual(expect.any(Number)); expect(scenesOf(rollUp({ ...n, phase: 'victory' }, 0)).length).toBeGreaterThan(2);
  });
  it('every nation can tell its beginning', () => { for (const f of MAJORS) expect(scenesOf(rollUp(Object.assign(game(f), { phase: 'gameover' }), 0))[0].text).toContain(FACTIONS[f].name); });
});
