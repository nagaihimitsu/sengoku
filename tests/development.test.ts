/** Development goes by itself: whoever governs a place takes it a step further about every five turns. */
import { describe, expect, it } from 'vitest';
import { PROVISIONAL as P } from '../src/data/config';
import { FACTIONS } from '../src/data/factions';
import { WARRIORS } from '../src/data/warriors';
import * as G from '../src/engine/strategy';
import type { GameState } from '../src/engine/types';

const SEAT = 'aomine', NEXT = 'n4', STEP = P.buildTurns[0];
const game = () => { const s = G.newGame('blue', 5); s.merchant.wins = -99; return s; };
/** Only the passing of the turn itself: nobody attacks meanwhile. */
const pass = (s: GameState, n = 1) => { const out: string[] = []; for (let i = 0; i < n; i++) out.push(...G.startNextTurn(s).built); return out; };
const free = (s: GameState, i = 0) => G.reserves(s, 'blue')[i];
const govern = (s: GameState, t: string, i = 0) => { const w = free(s, i); expect(G.assign(s, w.id, t, 'admin')).toBe(true); return w; };
const at = (s: GameState, t: string) => { const { level, done, need, left, going } = G.worksOf(s, t); return [level, done, need, left, going]; };

describe('development through administration', () => {
  it('one step every five turns, three at most, with nothing to press and nothing to pay', () => {
    const s = game(), base = G.baseIncome(s, SEAT), w = govern(s, SEAT), walls = G.wallsOf(s, SEAT);
    expect(at(s, SEAT)).toEqual([0, 0, STEP, STEP, true]); // nothing on the day of the appointment
    for (let step = 1; step <= P.buildTurns.length; step++) {
      for (let i = 1; i < STEP; i++) { expect(pass(s)).toEqual([]); expect(at(s, SEAT)).toEqual([step - 1, i, STEP, STEP - i, true]); }
      const { money } = s; expect(pass(s)).toEqual([SEAT]);
      expect([G.builtUp(s, SEAT), G.baseIncome(s, SEAT), G.wallsOf(s, SEAT)]).toEqual([step, base + step * P.buildIncome, walls + step * P.buildBlock]);
      expect(s.money - money).toBe(s.economy!.income - s.economy!.salary); expect(s.actions).toBe(G.maxActions(s));
      expect(s.log.some((l) => l.important && l.text.includes(WARRIORS[w.defId].name) && l.text.includes(`${step}段`))).toBe(true);
    }
    expect(at(s, SEAT)).toEqual([3, 0, 0, 0, false]); expect(pass(s, 25)).toEqual([]); expect([G.builtUp(s, SEAT), s.works]).toEqual([3, {}]);
    expect('build' in G || 'canBuild' in G).toBe(false); // there is no other way to it
  });
  it('defenders and the undeployed develop nothing, and neither do the others’ places', () => {
    const s = game(); expect(G.guardOf(s, SEAT)).not.toBeNull(); pass(s, 30);
    expect([s.built, s.works]).toEqual([{}, {}]);
  });
  it('stops with the administrator, keeps what has been reached, and goes on from there with anybody', () => {
    const s = game(), w = govern(s, SEAT); pass(s, 1);
    G.assign(s, w.id, null); expect(at(s, SEAT)).toEqual([0, 1, STEP, STEP - 1, false]); pass(s, 5); expect(at(s, SEAT)).toEqual([0, 1, STEP, STEP - 1, false]); // called back
    G.assign(s, w.id, NEXT, 'admin'); pass(s, 2); expect([at(s, SEAT)[1], at(s, NEXT)[1]]).toEqual([1, 2]); // sent elsewhere: each place has a count of its own
    const v = govern(s, SEAT); expect(v).not.toBe(w); expect(G.builtUp(s, SEAT)).toBe(0); pass(s, STEP - 2); expect(G.builtUp(s, SEAT)).toBe(0); expect(pass(s)).toEqual([SEAT]); // a successor
    pass(s, 2); expect(G.dismiss(s, v.id)).toBe(true); pass(s, 4); expect(at(s, SEAT)).toEqual([1, 2, STEP, STEP - 2, false]); // let go
  });
  it('one contribution a turn for each place, whoever is there', () => {
    const s = game(); govern(s, SEAT); const v = free(s); Object.assign(v, { territory: SEAT, role: 'admin' }); // two of them can only come out of a broken save
    expect(G.adminsOf(s, SEAT).length).toBe(2); pass(s, 2); expect(at(s, SEAT)[1]).toBe(2);
  });
  it('belongs to the turn: a whole round of all nations counts once, and the save keeps it', () => {
    let s = game(); govern(s, SEAT); G.assign(s, free(s).id, NEXT, 'admin');
    for (let i = 1; i < STEP; i++) {
      G.endPlayerTurn(s); while (s.phase === 'ai' || s.phase === 'defenseSelect' || s.phase === 'result') { if (s.phase === 'ai') { expect(s.works[SEAT] ?? 0).toBe(i - 1); G.stepAi(s); } else if (s.phase === 'result') G.closeResult(s, null); else { G.startDefense(s, []) ?? G.startDefense(s, G.reinforcements(s, s.pending!.territory).slice(0, 2).map((w) => w.id)); s.battle!.units.filter((u) => u.side === 'enemy').forEach((u) => { u.state = 'down'; u.hp = 0; }); s.battle!.phase = 'won'; G.finishBattle(s); } }
      expect(s.works[SEAT]).toBe(i); s = G.deserialize(G.serialize(s))!; expect(s.works[SEAT]).toBe(i);
    }
  });
  it('is announced when the turn begins', () => {
    const s = game(); govern(s, SEAT); s.works[SEAT] = STEP - 1; s.phase = 'ai'; s.queue = [];
    expect(G.stepAi(s)).toMatchObject({ news: 'good', text: expect.stringContaining('蒼嶺城の開発が1段に') });
    s.phase = 'ai'; expect(G.stepAi(s)).toEqual({ faction: null, text: `第${s.turn}ターン`, territory: null, conquered: false });
  });
  it('a place that is lost falls back one step; taken again, the work goes on', () => {
    const s = game(); s.built[NEXT] = 2; s.works[NEXT] = 2; G.conquer(s, NEXT, 'red'); expect([G.builtUp(s, NEXT), G.worksOf(s, NEXT).going]).toEqual([1, false]);
    pass(s, 3); G.conquer(s, NEXT, 'blue'); s.phase = 'player'; expect(at(s, NEXT)).toEqual([1, 2, STEP, STEP - 2, false]);
    expect(FACTIONS.blue.capital).toBe(SEAT);
  });
  it('every step can be given its own length', () => {
    const was = P.buildTurns; P.buildTurns = [2, 5]; try { const s = game(); govern(s, SEAT); pass(s, 2); expect(at(s, SEAT)).toEqual([1, 0, 5, 5, true]); pass(s, 5); expect(at(s, SEAT)).toEqual([2, 0, 0, 0, false]); } finally { P.buildTurns = was; }
  });
  it('an older save keeps what was built by hand', () => {
    const s = game(); s.built[SEAT] = 2; const old = JSON.parse(G.serialize(s)) as Record<string, unknown>; old.version = 13; delete old.works;
    const n = G.deserialize(JSON.stringify(old))!; expect([n.version, n.built, n.works]).toEqual([G.SAVE_VERSION, { [SEAT]: 2 }, {}]);
  });
  it('a save from when a step took ten turns keeps its share of the way', () => {
    const s = game(); s.works = { [SEAT]: 9, [NEXT]: 1 }; const old = JSON.parse(G.serialize(s)) as Record<string, unknown>; Object.assign(old, { version: 16, money: -400 }); delete old.unpaid;
    const n = G.deserialize(JSON.stringify(old))!; expect([n.version, n.works, n.money, n.unpaid]).toEqual([G.SAVE_VERSION, { [SEAT]: STEP - 1 }, 0, []]);
  });
});
