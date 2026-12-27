/** Action points on the map, developing the land, and the two different ways of defending it. */
import { describe, expect, it } from 'vitest';
import { CONFIRMED, PROVISIONAL as P } from '../src/data/config';
import { FACTIONS, MAJORS } from '../src/data/factions';
import { SITES } from '../src/data/sites';
import { TERRITORIES, TERRITORY_IDS } from '../src/data/territories';
import * as Sites from '../src/engine/sites';
import * as G from '../src/engine/strategy';
import type { GameState, MajorId } from '../src/engine/types';

const game = (f: MajorId = 'blue', seed = 5) => { const s = G.newGame(f, seed); s.merchant.wins = -99; return s; };
const ids = (s: GameState, n = 3) => G.reserves(s, s.player).slice(0, n).map((w) => w.id);
function settle(s: GameState, won: boolean) {
  const b = s.battle!;
  b.units.filter((u) => u.side === (won ? 'enemy' : 'ally')).forEach((u) => { u.state = 'down'; u.hp = 0; });
  b.phase = won ? 'won' : 'lost';
  G.finishBattle(s); G.closeResult(s, null);
}
/** Plays the rivals' turns until the player can act again; attacks are met with whoever has to come. */
function nextTurn(s: GameState) {
  const turn = s.turn;
  G.endPlayerTurn(s);
  for (let i = 0; i < 200 && !(s.phase === 'player' && s.turn > turn) && s.phase !== 'gameover'; i++) {
    if (s.phase === 'defenseSelect') { G.startDefense(s, G.reinforcements(s, s.pending!.territory).slice(0, 2).map((w) => w.id)); settle(s, true); } else if (s.phase === 'result') G.closeResult(s, null); else G.stepAi(s);
  }
}
/** A place with a story whose administrator can hear it. */
function told(s: GameState): string {
  const t = Object.keys(SITES).find((x) => TERRITORIES[x].kind !== 'castle' && s.owner[x] !== s.player && !TERRITORIES[x].capital)!;
  G.conquer(s, t, s.player); s.phase = 'player'; G.assign(s, ids(s, 1)[0], t, 'admin'); s.sites.noticed.push(t);
  return t;
}

describe('actions on the map', () => {
  it('a turn starts with two, and every fallen seat of a nation adds one', () => {
    expect([CONFIRMED.actions, CONFIRMED.actionsPerCapital]).toEqual([2, 1]);
    for (const f of MAJORS) {
      const s = game(f), rivals = MAJORS.filter((m) => m !== f);
      expect([G.maxActions(s), s.actions]).toEqual([2, 2]);
      rivals.forEach((r, i) => { G.conquer(s, FACTIONS[r].capital!, f); expect(G.maxActions(s)).toBe(3 + i); });
      expect(G.maxActions(s)).toBe(5);
    }
    const s = game(); G.conquer(s, 'n48', 'blue'); expect(G.maxActions(s)).toBe(2); // ordinary land adds nothing
    G.conquer(s, 'kinrei', 'red'); expect(G.maxActions(s)).toBe(2); // nor does a seat that a rival takes
  });
  it('a sortie costs one, whether it is won, lost or not even resisted', () => {
    const s = game();
    G.startAttack(s, 'n19', ids(s)); expect(s.actions).toBe(1); settle(s, false); expect(s.actions).toBe(1);
    const t = game(); G.guardOf(t, 'n19')!.territory = null; t.owner.n19 = 'red'; G.startAttack(t, 'n19', []); expect([t.owner.n19, t.actions]).toEqual(['blue', 1]);
  });
  it('a story costs one and leaves the rest of the turn alone', () => {
    const s = game(), t = told(s);
    expect(Sites.canVisit(s, t)).toBe(true); expect(Sites.visitSite(s, t)).toBe(true);
    expect(s.actions).toBe(1);
    Object.assign(s, { event: null, phase: 'player' });
    expect(G.canAttack(s, G.targetsOf(s, 'blue').find((x) => !G.isVacant(s, x))!)).toBe(true);
  });
  it('developing costs one: more income for good and a stronger start in defence, three steps at most', () => {
    const s = game(), base = G.baseIncome(s, 'aomine'), walls = G.wallsOf(s, 'aomine');
    for (let i = 1; i <= P.buildMax; i++) {
      s.actions = 2;
      expect(G.build(s, 'aomine')).toBe(true);
      expect([s.actions, G.builtUp(s, 'aomine'), G.baseIncome(s, 'aomine'), G.wallsOf(s, 'aomine')]).toEqual([1, i, base + i * P.buildIncome, walls + i * P.buildBlock]);
    }
    expect([G.build(s, 'aomine'), s.actions]).toEqual([false, 1]); // nothing more to do, nothing spent
    expect(G.build(s, 'hinomiya')).toBe(false);
    G.conquer(s, 'aomine', 'red'); expect(G.builtUp(s, 'aomine')).toBe(P.buildMax - 1);
  });
  it('they can be spent in any order and on the same thing twice; nothing is possible without one, and a refusal is free', () => {
    const s = game(), t = told(s);
    expect([G.build(s, 'aomine'), G.build(s, 'aomine'), s.actions]).toEqual([true, true, 0]);
    expect([G.build(s, 'aomine'), Sites.visitSite(s, t), G.startAttack(s, 'n19', ids(s)), s.actions]).toEqual([false, false, null, 0]);
    expect(G.actRefusal(s)).toContain('行動'); // the reason shown on the buttons
    const u = game(); expect([G.startAttack(u, 'kinrei', ids(u)), G.startAttack(u, 'n19', ids(u, 2)), G.build(u, 'n19'), u.actions]).toEqual([null, null, false, 2]);
  });
  it('everything else costs none: vacant land, guards, hiring, wares, and being attacked', () => {
    const s = game(), free = G.targetsOf(s, 'blue')[0]; G.guardOf(s, free)!.territory = null; s.owner[free] = 'neutral'; s.actions = 0; s.money = 90000;
    expect(G.occupy(s, free)).toBe(true);
    expect(G.assign(s, ids(s, 1)[0], free)).toBe(true);
    s.actions = 2; s.phase = 'defenseSelect'; s.pending = { attacker: 'red', territory: 'aomine', party: ['akane', 'tsubame', 'rasetsu'] };
    G.startDefense(s, G.reinforcements(s, 'aomine').slice(0, 2).map((w) => w.id)); settle(s, true);
    expect(s.actions).toBe(2);
  });
  it('come back at the start of the next own turn, up to the maximum and no further', () => {
    const s = game(); s.actions = 0; nextTurn(s);
    expect([s.phase, s.actions]).toEqual(['player', 2]);
    nextTurn(s); expect(s.actions).toBe(2); // two unspent ones are not added
    G.conquer(s, 'kinrei', 'blue'); s.phase = 'player'; const had = s.actions;
    expect(had).toBe(2); // the new one counts from the next turn
    nextTurn(s); expect(s.actions).toBe(3);
  });
  it('have nothing to do with the energy of a battle, and survive a reload', () => {
    const s = game(); s.actions = 1;
    expect(G.params(s).energy).toBe(3);
    const t = G.deserialize(G.serialize(s))!; expect([t.actions, G.maxActions(t)]).toEqual([1, 2]);
    G.conquer(s, 'hinomiya', 'blue'); s.phase = 'player'; expect(G.deserialize(G.serialize(s))!.actions).toBe(1);
  });
});

describe('the defence of the player', () => {
  const under = (s: GameState, t = 'aomine') => { s.phase = 'defenseSelect'; s.pending = { attacker: 'red', territory: t, party: ['akane', 'tsubame', 'rasetsu'] }; return s; };
  it('is led by whoever is stationed there', () => {
    for (const f of MAJORS) { const s = game(f), seat = FACTIONS[f].capital!, lord = G.guardOf(s, seat)!; under(s, seat); s.pending!.attacker = MAJORS.find((m) => m !== f)!; s.pending!.party = []; G.startDefense(s, G.reinforcements(s, seat).slice(0, 2).map((w) => w.id)); expect(s.battle!.units[0]).toMatchObject({ warriorId: lord.id, leader: true }); }
  });
  it('calls two from the places right beside it, and from nowhere else', () => {
    const s = under(game()), near = G.reinforcements(s, 'aomine');
    for (const w of near) { expect(TERRITORIES.aomine.adjacent).toContain(w.territory); expect(s.owner[w.territory!]).toBe('blue'); }
    const free = ids(s, 1)[0];
    expect(G.startDefense(s, [near[0].id, free])).toBeNull(); // the reserve is no neighbour
    const far = TERRITORY_IDS.find((t) => s.owner[t] !== 'blue' && t !== 'aomine' && !TERRITORIES.aomine.adjacent.includes(t))!;
    s.owner[far] = 'blue'; for (const w of Object.values(s.warriors)) if (w.territory === far) w.territory = null;
    s.warriors[free].territory = far;
    expect(G.reinforcements(s, 'aomine').map((w) => w.id)).not.toContain(free);
    expect(G.startDefense(s, [near[0].id, free])).toBeNull(); // nor is a place further away
    expect(G.startDefense(s, near.slice(0, 2).map((w) => w.id))).not.toBeNull();
    expect(s.battle!.units.slice(0, 3).map((u) => u.warriorId)).toEqual(['kaidou', ...near.slice(0, 2).map((w) => w.id)]);
    expect(near.every((w) => w.territory)).toBe(true); // they keep their posts
  });
  it('goes on with foot soldiers when too few stand nearby', () => {
    for (const n of [0, 1]) {
      const s = under(game()), near = G.reinforcements(s, 'aomine'); near.slice(n).forEach((w) => { w.territory = null; });
      expect(G.reinforcementsDue(s, 'aomine')).toBe(n);
      expect(G.startDefense(s, near.slice(0, n).map((w) => w.id))).not.toBeNull();
      const a = s.battle!.units.slice(0, 3);
      expect(a.map((u) => u.defId).slice(1 + n)).toEqual(Array(2 - n).fill('ashigaru')); expect(a.filter((u) => u.warriorId).length).toBe(1 + n);
    }
  });
  it('starts behind the block of the place', () => {
    const s = under(game()); s.built.aomine = 2;
    G.startDefense(s, G.reinforcements(s, 'aomine').slice(0, 2).map((w) => w.id));
    for (const u of s.battle!.units.slice(0, 3)) expect(u.block).toBeGreaterThanOrEqual(P.homeBlock + 2 * P.buildBlock);
  });
});

describe('the defence of the rivals', () => {
  it('every place of every rival has three defenders of its own', () => {
    for (const f of MAJORS) { const s = game(f); for (const t of TERRITORY_IDS.filter((x) => s.owner[x] !== f && G.guardOf(s, x))) { const d = G.defenseParty(s, t); expect(d.length, t).toBe(3); expect(d[0].warriorId).toBe(G.guardOf(s, t)!.id); expect(d.slice(1).every((u) => u.warriorId === null), t).toBe(true); } }
  });
  it('an attack on one weakens none beside it, whether it is won or lost', () => {
    for (const won of [true, false]) {
      const s = game(), t = 'n48', others = TERRITORY_IDS.filter((x) => x !== t && s.owner[x] !== 'blue' && G.guardOf(s, x));
      G.conquer(s, 'n57', 'blue'); s.phase = 'player';
      const rest = others.filter((x) => x !== 'n57' && s.owner[x] !== 'blue'), before = JSON.stringify(rest.map((x) => G.defenseParty(s, x)));
      expect(rest.filter((x) => TERRITORIES[t].adjacent.includes(x)).length).toBeGreaterThan(0);
      const door = TERRITORIES[t].adjacent.find((x) => s.owner[x] === 'blue') ?? TERRITORIES[t].adjacent[0]; s.owner[door] = 'blue';
      const seen = rest.filter((x) => x !== door), was = JSON.stringify(seen.map((x) => G.defenseParty(s, x)));
      expect(G.startAttack(s, t, ids(s))).not.toBeNull();
      const here = s.battle!.units.slice(3).map((u) => u.warriorId).filter(Boolean);
      expect(here).toEqual([G.guardOf(s, t)!.id]); // nobody from next door
      settle(s, won);
      expect(JSON.stringify(seen.map((x) => G.defenseParty(s, x)))).toBe(was);
      expect(before.length).toBeGreaterThan(10);
    }
  });
  it('knows no rule of neighbours: cutting off or taking everything around a place leaves its three', () => {
    const s = game(), t = 'n48', was = JSON.stringify(G.defenseParty(s, t));
    for (const a of TERRITORIES[t].adjacent) if (!TERRITORIES[a].capital) { for (const w of Object.values(s.warriors)) if (w.territory === a) w.territory = null; s.owner[a] = 'neutral'; }
    expect(JSON.stringify(G.defenseParty(s, t))).toBe(was);
  });
});
