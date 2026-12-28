/** The lords at the seats of the rival nations: hard from the first turn on, and hurt for good. */
import { describe, expect, it } from 'vitest';
import { ARRIVALS, EDGE, LORDS, MUSTER, STAGES } from '../src/data/campaign';
import { PROVISIONAL as P } from '../src/data/config';
import { FACTIONS, MAJORS } from '../src/data/factions';
import { foeOf } from '../src/data/foes';
import { TERRITORIES, TERRITORY_IDS } from '../src/data/territories';
import { arrive, drill } from '../src/engine/ai';
import * as G from '../src/engine/strategy';
import type { GameState, MajorId, Stage } from '../src/engine/types';

const game = (f: MajorId = 'blue', seed = 5) => { const s = G.newGame(f, seed); s.merchant.wins = -99; for (const w of Object.values(s.warriors)) w.exp = -1e5; return s; };
const seat = (f: MajorId) => FACTIONS[f].capital!;
/** Rests until the player's next turn, with nobody else moving. */
const pass = (s: GameState) => { s.phase = 'ai'; s.queue = []; G.stepAi(s); s.phase = 'player'; s.actions = 2; };
function march(s: GameState, f: MajorId) {
  s.owner[TERRITORIES[seat(f)].adjacent[0]] = s.player; s.phase = 'player'; s.actions = 2; s.result = null; s.merchant.wins = -99;
  for (const w of G.reserves(s, s.player)) w.hp = G.maxHpOf(w);
  expect(G.startAttack(s, seat(f), G.sortiePool(s).slice(0, 3).map((w) => w.id))).toBeTruthy();
  return s.battle!;
}
/** The battle ends with this much of the lord's HP left; at 0 the seat has fallen. */
function settle(s: GameState, left: number) {
  const b = s.battle!, was = P.deathChance; b.units[3].hp = Math.round(b.units[3].maxHp * left);
  for (const u of b.units) if ((u.side === 'enemy') === !left) { u.hp = 0; u.state = 'down'; }
  b.phase = left ? 'lost' : 'won'; P.deathChance = 0; try { G.finishBattle(s); } finally { P.deathChance = was; } G.closeResult(s, null);
}

describe('the lord of a rival nation', () => {
  it('stands at the seat in person from the first turn on, at full strength, whatever the stage of the campaign', () => {
    for (const player of MAJORS) for (const f of MAJORS.filter((x) => x !== player)) {
      const strength = STAGES.map((st) => { const s = game(player); s.progress = st.from; drill(s, f); arrive(s, f, 9); const l = G.lordAt(s, seat(f))!; expect(l.defId).toBe(ARRIVALS[f][0]); const [u] = G.defenseParty(s, seat(f)); expect(u).toMatchObject({ defId: l.defId, forms: LORDS[0].forms }); return [u.level, u.bulk, u.forms, G.fortOf(s, seat(f))]; });
      for (const x of strength) expect(x, `${player} ${f}`).toEqual(strength[0]); expect(strength[0][3]).toBe(LORDS[0].fort);
    }
  });
  it('is harder with every seat the player has taken; only the wall is thickest at the first, against those who march straight there', () => {
    for (const [i, d] of LORDS.entries()) if (i) for (const k of ['level', 'bulk', 'forms', 'guard'] as const) expect(d[k], k).toBeGreaterThanOrEqual(LORDS[i - 1][k]);
    for (const d of LORDS.slice(1)) expect(LORDS[0].fort).toBeGreaterThan(d.fort);
    const s = game(), of = () => { drill(s, 'black'); const [u, a, b] = G.defenseParty(s, seat('black')); return { power: G.unitPower(u) * u.bulk!, fort: G.fortOf(s, seat('black')), guard: [a.defId, b.defId] }; }, first = of();
    expect(first.guard).toEqual(MUSTER.black[Math.min(4, LORDS[0].guard + EDGE.black!.guard) as Stage].guard);
    s.conqueredCapitals.push(seat('red')); const second = of(); s.conqueredCapitals.push(seat('yellow')); const third = of();
    expect(second.power).toBeGreaterThan(first.power); expect(third.power).toBeGreaterThan(second.power); expect([first, second, third].map((x) => x.fort)).toEqual(LORDS.map((x) => x.fort));
  });
  it('is no lord any more once the seat has changed hands, and nobody is one elsewhere', () => {
    const s = game(); for (const t of TERRITORY_IDS) expect(!!G.lordAt(s, t), t).toBe(MAJORS.some((f) => f !== 'blue' && seat(f) === t));
    G.conquer(s, seat('red'), 'yellow'); expect([G.seatOf(s, seat('red')), G.lordAt(s, seat('red')), G.lordLeft(s, seat('red'))]).toEqual([null, null, 0]);
  });
});

describe('what an attempt gets done', () => {
  it('stays done: the lord keeps the wounds however many turns go by, everybody else heals', () => {
    const s = game(); march(s, 'red'); const top = s.battle!.units[3].maxHp; settle(s, 0.6);
    const lord = G.lordAt(s, seat('red'))!, other = G.roster(s, 'red').find((w) => w !== lord)!; other.hp = 1;
    expect(G.lordLeft(s, seat('red'))).toBe(60); for (let i = 0; i < 6; i++) pass(s); expect(G.lordLeft(s, seat('red'))).toBe(60); expect(other.hp).toBeGreaterThan(1);
    expect(G.deserialize(G.serialize(s))!.warriors[lord.id].hp).toBe(lord.hp);
    const b = march(s, 'red'); expect(b.units[3].maxHp).toBe(top); expect(b.units[3].hp / top).toBeCloseTo(0.6, 1); expect(b.units[4].hp).toBe(b.units[4].maxHp); // the bodyguards are fresh ones
  });
  it('adds up over several attempts, until the seat falls', () => {
    const s = game(); for (const left of [0.8, 0.5, 0.2]) { march(s, 'red'); settle(s, left); expect(G.lordLeft(s, seat('red'))).toBe(left * 100); pass(s); }
    march(s, 'red'); settle(s, 0); expect([s.owner[seat('red')], s.conqueredCapitals]).toEqual(['blue', [seat('red')]]);
  });
  it('a form that was broken is not taken again', () => {
    for (const f of ['red', 'yellow', 'black'] as const) {
      const s = game(), gate = foeOf(ARRIVALS[f][0]).phases![0].at / 100, b = march(s, f); expect(b.units[3].phase ?? 0).toBe(0); settle(s, gate - 0.1); pass(s);
      const c = march(s, f), u = c.units[3]; expect(u.phase).toBeGreaterThan(0); expect(u.hp / u.maxHp).toBeCloseTo(gate - 0.1, 1);
    }
  });
  it('teaches the lord nothing: no level is gained by being attacked', () => { const s = game(), l = G.lordAt(s, seat('red'))!, { level, exp } = l; for (let i = 0; i < 4; i++) { march(s, 'red'); settle(s, 0.9); } expect([l.level, l.exp]).toEqual([level, exp]); });
  it('is not undone by a campaign that moves on', () => { const s = game(); march(s, 'red'); settle(s, 0.4); s.progress = STAGES[3].from; s.turn += 9; drill(s, 'red'); arrive(s, 'red', 9); expect(G.lordLeft(s, seat('red'))).toBe(40); });
});
