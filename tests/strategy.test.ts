import { describe, expect, it } from 'vitest';
import { expToNext } from '../src/data/config';
import { FACTIONS, MAJORS } from '../src/data/factions';
import { growthHp } from '../src/data/growth';
import { maxHpAt } from '../src/engine/battle';
import { TERRITORIES, TERRITORY_IDS } from '../src/data/territories';
import { WARRIORS } from '../src/data/warriors';
import * as G from '../src/engine/strategy';
import type { GameState } from '../src/engine/types';

const game = (seed = 5) => G.newGame('blue', seed);
const ids = (s: GameState, n = 3) => G.reserves(s, 'blue').slice(0, n).map((w) => w.id);
/** Ends the current battle at once with the given outcome. */
function settle(s: GameState, won: boolean) {
  s.battle!.units.filter((u) => u.side === (won ? 'enemy' : 'ally')).forEach((u) => { u.state = 'down'; u.hp = 0; });
  s.battle!.phase = won ? 'won' : 'lost';
  return G.finishBattle(s)!;
}

describe('map', () => {
  it('adjacency is symmetric and every territory is reachable', () => {
    for (const t of TERRITORY_IDS) for (const a of TERRITORIES[t].adjacent) expect(TERRITORIES[a].adjacent).toContain(t);
    const seen = new Set(['aomine']), q = ['aomine'];
    while (q.length) for (const a of TERRITORIES[q.pop()!].adjacent) if (!seen.has(a)) { seen.add(a); q.push(a); }
    expect(seen.size).toBe(TERRITORY_IDS.length);
  });
  it('uses every round space and castle of the supplied map, with the centre castle neutral', () => {
    const kinds = TERRITORY_IDS.map((t) => TERRITORIES[t].kind);
    expect([kinds.filter((k) => k === 'circle').length, kinds.filter((k) => k === 'castle').length, kinds.filter((k) => k === 'landmark').length]).toEqual([60, 8, 11]);
    expect(TERRITORIES.tengen.owner).toBe('neutral');
    const [b, y, r] = ['aomine', 'kinrei', 'hinomiya'].map((t) => TERRITORIES[t]); // top left, top right, bottom centre
    expect(b.x < 560 && b.y < 300 && y.x > 1110 && y.y < 300 && r.x > 560 && r.x < 1110 && r.y > 600).toBe(true);
  });
  it('starts with every space defended, whoever the player is', () => {
    for (const f of MAJORS) { const s = G.newGame(f, 1); for (const t of TERRITORY_IDS) expect(G.guardOf(s, t)?.faction, t).toBe(s.owner[t]); }
  });
  it('landmarks help their holder in battle, and only while held', () => {
    const s = game();
    expect(G.landBonus(s, 'neutral')).toEqual({});
    G.conquer(s, 'todai', 'blue'); G.conquer(s, 'koto', 'blue');
    expect(G.landBonus(s, 'blue')).toEqual({ firstDraw: 1, startBlock: 3 });
    G.startAttack(s, 'n19', ids(s));
    expect(s.battle!.land).toEqual({ ally: { firstDraw: 1, startBlock: 3 }, enemy: {} });
    for (const u of s.battle!.units.filter((x) => x.side === 'ally')) expect(u.block).toBeGreaterThanOrEqual(3);
    s.owner.koto = 'red';
    expect(G.landBonus(s, 'blue')).toEqual({ firstDraw: 1 });
  });
  it('gives the three factions equal starts', () => {
    const s = game();
    const steps = (from: string) => { const d: Record<string, number> = { [from]: 0 }, q = [from]; for (const u of q) for (const v of TERRITORIES[u].adjacent) if (!(v in d)) { d[v] = d[u] + 1; q.push(v); } return d; };
    const caps = MAJORS.map((f) => FACTIONS[f].capital!);
    const view = MAJORS.map((f) => {
      const mine = G.territoriesOf(s, f), d = steps(FACTIONS[f].capital!);
      return { land: mine.length, income: mine.reduce((n, t) => n + TERRITORIES[t].income, 0), warriors: G.roster(s, f).length, guards: mine.filter((t) => G.guardOf(s, t)).length, centre: d.tengen, landmarks: TERRITORY_IDS.filter((t) => TERRITORIES[t].bonus && TERRITORIES[t].adjacent.some((a) => mine.includes(a))).length, rivals: caps.filter((c) => c !== FACTIONS[f].capital).map((c) => d[c]) };
    });
    expect(view[1]).toEqual(view[0]);
    expect(view[2]).toEqual(view[0]);
  });
});

describe('assignment and attack', () => {
  it('holds one warrior per territory and swaps the previous one out', () => {
    const s = game();
    const old = G.guardOf(s, 'aomine')!;
    expect(G.assign(s, 'shizuku', 'aomine')).toBe(true);
    expect(G.guardOf(s, 'aomine')!.id).toBe('shizuku');
    expect(old.territory).toBeNull();
    expect(G.assign(s, 'shizuku', 'hinomiya')).toBe(false);
    expect(G.assign(s, 'enjou', 'aomine')).toBe(false);
  });
  it('assigned warriors cannot attack, and the party must be exactly three', () => {
    const s = game();
    expect(G.startAttack(s, 'n19', ['kaidou', ...ids(s, 2)])).toBeNull();
    expect(G.startAttack(s, 'n19', ids(s, 2))).toBeNull();
    expect(G.startAttack(s, 'n19', ids(s))).not.toBeNull();
    expect(s.battle!.units.length).toBe(6);
  });
  it('allows only adjacent targets, once per turn', () => {
    const s = game();
    expect(G.startAttack(s, 'kinrei', ids(s))).toBeNull();
    G.startAttack(s, 'n19', ids(s));
    settle(s, false); G.closeResult(s, null);
    expect(s.phase).toBe('player');
    expect(G.startAttack(s, 'n19', ids(s))).toBeNull();
  });
  it('winning transfers the territory; an undefended one falls without battle', () => {
    const s = game();
    G.startAttack(s, 'n19', ids(s)); settle(s, true);
    expect(s.owner.n19).toBe('blue');
    const u = game(); // land of another nation: no battle either, but marching in is the turn's attack
    G.guardOf(u, 'n19')!.territory = null; u.owner.n19 = 'red';
    G.startAttack(u, 'n19', []);
    expect([u.owner.n19, u.battle, u.attacked]).toEqual(['blue', null, true]);
  });
});

describe('defence', () => {
  const invade = (s: GameState) => { s.phase = 'defenseSelect'; s.pending = { attacker: 'red', territory: 'aomine', party: ['akane', 'hibiki', 'rasetsu'] }; };
  it('makes the stationed warrior the leader and needs two helpers', () => {
    const s = game(); invade(s);
    expect(G.startDefense(s, ids(s, 1))).toBeNull();
    G.startDefense(s, ids(s, 2));
    expect(s.battle!.units[0]).toMatchObject({ warriorId: 'kaidou', leader: true });
    expect(s.battle!.units.filter((u) => u.side === 'ally' && u.leader).length).toBe(1);
  });
  it('losing the player capital ends the game', () => {
    const s = game(); invade(s); G.startDefense(s, ids(s, 2)); settle(s, false); G.closeResult(s, null);
    expect(s.phase).toBe('gameover');
  });
});

describe('capital conquest', () => {
  it('transfers every territory, eliminates the faction and stacks bonuses up to the boss', () => {
    const s = game(); s.merchant.wins = -9; // no merchant in this test
    G.conquer(s, 'n35', 'red');
    const red = G.territoriesOf(s, 'red');
    s.owner.n35 = 'blue'; s.owner.n45 = 'blue';
    G.startAttack(s, 'hinomiya', ids(s));
    const r = settle(s, true);
    expect(r).toMatchObject({ eliminated: 'red', capitalBonus: true });
    for (const t of red) expect(s.owner[t]).toBe('blue');
    expect(G.roster(s, 'red')).toEqual([]);
    expect(G.params(s)).toEqual({ energy: 4, draw: 6, manaRegen: 75 });
    G.closeResult(s, null);
    expect(s.phase).toBe('player');
    s.owner.n8 = 'blue'; s.attacked = false;
    G.startAttack(s, 'kinrei', ids(s)); settle(s, true);
    expect(G.params(s)).toEqual({ energy: 5, draw: 7, manaRegen: 100 });
    G.closeResult(s, null);
    expect(s.phase).toBe('bossSelect'); // both capitals alone do not finish the game
    G.startBoss(s, G.roster(s, 'blue').slice(0, 3).map((w) => w.id));
    settle(s, true); G.closeResult(s, null);
    expect(s.phase).toBe('victory');
  });
  it('taking a non-capital territory transfers only that one', () => {
    const s = game(); G.conquer(s, 'n48', 'blue');
    expect(G.territoriesOf(s, 'red')).toEqual(['hinomiya', 'n45', 'n49', 'n57']);
  });
  it('a capital first taken by another rival still counts when the player gets it', () => {
    const s = game(); G.conquer(s, 'kinrei', 'red');
    expect(s.conqueredCapitals).toEqual([]);
    G.conquer(s, 'hinomiya', 'blue');
    expect(s.conqueredCapitals.sort()).toEqual(['hinomiya', 'kinrei']);
    expect(G.finalReady(s)).toBe(true);
  });
});

describe('faction turns', () => {
  it('run in order and each changes at most one territory by attack', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const s = game(seed); s.turn = 5; G.endPlayerTurn(s);
      expect(s.queue).toEqual(['red', 'yellow', 'neutral']);
      while (s.phase === 'ai' && s.queue.length) {
        const before = { ...s.owner }, dead = s.eliminated.length;
        G.stepAi(s);
        const changed = TERRITORY_IDS.filter((t) => s.owner[t] !== before[t]);
        if (s.eliminated.length === dead) expect(changed.length).toBeLessThanOrEqual(1);
        if ((s.phase as string) === 'defenseSelect') { const p = s.pending!; expect(s.owner[p.territory]).toBe('blue'); s.pending = null; s.phase = 'ai'; }
      }
    }
  });
  it('neutrals only invade land adjacent to their own', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const s = game(seed); const targets = G.targetsOf(s, 'neutral');
      s.phase = 'ai'; s.queue = ['neutral'];
      const r = G.stepAi(s)!;
      expect(targets).toContain(r.territory);
    }
  });
  it('an unstaffed player territory is captured without a battle', () => {
    const s = game(); s.phase = 'ai'; s.queue = ['neutral'];
    for (const w of Object.values(s.warriors)) w.territory = null;
    for (const t of TERRITORY_IDS) s.owner[t] = 'blue';
    s.owner.shiomi = 'neutral';
    G.stepAi(s);
    expect([s.battle, s.pending]).toEqual([null, null]);
    expect(G.territoriesOf(s, 'neutral').length).toBeGreaterThan(1);
  });
});

describe('economy, progression and rewards', () => {
  it('multiplies base income by the assigned warrior and deducts salaries', () => {
    const s = game();
    expect(G.territoryIncome(s, 'aomine')).toBe(Math.round((2500 * WARRIORS.kaidou.income) / 100));
    const { income, salary } = G.forecast(s), m = s.money;
    expect(salary).toBe(G.roster(s, 'blue').reduce((n, w) => n + WARRIORS[w.defId].salary, 0));
    G.settleEconomy(s);
    expect(s.money).toBe(m + income - salary);
  });
  it('gives experience to all three with a leader bonus, for enemies too', () => {
    const s = game(), foe = G.guardOf(s, 'n19')!, before = foe.exp;
    G.startAttack(s, 'n19', ids(s));
    s.battle!.units[3].hp = 0;
    const r = settle(s, true);
    const [lead, a, b] = r.exp.map((e) => e.gained);
    if (r.exp.length === 3) { expect(lead).toBeGreaterThan(a); expect(a).toBe(b); }
    if (foe.status !== 'dead') expect(foe.exp).toBeGreaterThan(before);
  });
  it('a level adds the warrior’s own amount of maximum HP', () => {
    const s = game(), w = s.warriors.isogai, lv = w.level;
    expect(G.gainExp(w, expToNext(lv) + 5)).toBe(1);
    expect([w.level, w.exp]).toEqual([lv + 1, 5]);
    expect(maxHpAt('isogai', lv + 1) - maxHpAt('isogai', lv)).toBe(growthHp('isogai'));
  });
  it('grants at most one card per full turn across attack, defence and stories', () => {
    const s = game();
    G.startAttack(s, 'n19', ids(s));
    const r = settle(s, true);
    expect(r.cards.length).toBe(3);
    s.merchant.wins = 0; // no merchant in this test
    G.closeResult(s, r.cards[0]);
    expect(s.deck.length).toBe(12);
    s.phase = 'defenseSelect'; s.pending = { attacker: 'red', territory: 'aomine', party: ['akane'] };
    G.startDefense(s, ids(s, 2));
    expect(settle(s, true)).toMatchObject({ cards: [], cardBlocked: true });
    G.closeResult(s, 'naguru_red');
    expect(G.gainCard(s, 'kiai')).toBe(false); // the same gate serves the stories of places
    expect(s.deck.length).toBe(12);
  });
  it('captured warriors serve the captor and return when recaptured', () => {
    const s = game(), w = s.warriors.shizuku;
    G.captureWarrior(w, 'red');
    expect([w.faction, w.status]).toEqual(['red', 'captured']);
    expect(G.roster(s, 'red')).toContain(w);
    G.captureWarrior(w, 'blue');
    expect([w.faction, w.status]).toEqual(['blue', 'alive']);
  });
});

describe('save data', () => {
  it('round-trips, including a battle in progress, and rejects damage', () => {
    const s = game(); G.startAttack(s, 'n19', ids(s));
    expect(G.deserialize(G.serialize(s))).toEqual(s);
    expect(G.deserialize('{"version":99}')).toBeNull();
    expect(G.deserialize('oops')).toBeNull();
  });
});
