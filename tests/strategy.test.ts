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
  it('uses every round space and castle of the supplied map, with the great castle in the middle as the seat of the fourth nation', () => {
    const kinds = TERRITORY_IDS.map((t) => TERRITORIES[t].kind);
    expect([kinds.filter((k) => k === 'circle').length, kinds.filter((k) => k === 'castle').length, kinds.filter((k) => k === 'landmark').length]).toEqual([60, 8, 11]);
    expect(MAJORS.map((f) => TERRITORIES[FACTIONS[f].capital!].owner)).toEqual(MAJORS);
    expect([TERRITORIES.tengen.owner, TERRITORIES.tengen.capital]).toEqual(['black', true]);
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
  it('gives the four nations equal land, income, warriors and guards, and the three outer ones the same way to each other', () => {
    const steps = (from: string) => { const d: Record<string, number> = { [from]: 0 }, q = [from]; for (const u of q) for (const v of TERRITORIES[u].adjacent) if (!(v in d)) { d[v] = d[u] + 1; q.push(v); } return d; };
    const view = MAJORS.map((f) => {
      const s = G.newGame(f, 5), mine = G.territoriesOf(s, f);
      return { land: mine.length, income: mine.reduce((n, t) => n + TERRITORIES[t].income, 0), warriors: G.roster(s, f).length, named: G.roster(s, f).filter((w) => G.isNamed(w.defId)).length, guards: mine.filter((t) => G.guardOf(s, t)).length, deck: s.deck.length, money: s.money };
    });
    for (const v of view) expect(v).toEqual(view[0]);
    const outer = (['red', 'blue', 'yellow'] as const).map((f) => FACTIONS[f].capital!), ways = outer.map((c) => { const d = steps(c); return [...outer.filter((x) => x !== c).map((x) => d[x]), d.tengen]; });
    for (const w of ways) expect(w).toEqual(ways[0]);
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
  it('assigned warriors cannot attack, and the party is one to three of the others', () => {
    const s = game();
    expect(G.startAttack(s, 'n19', ['kaidou', ...ids(s, 2)])).toBeNull();
    expect(G.startAttack(s, 'n19', [])).toBeNull(); expect(G.startAttack(s, 'n19', [...ids(s), 'kaidou'])).toBeNull(); expect(G.startAttack(s, 'n19', [ids(s)[0], ids(s)[0]])).toBeNull();
    expect(G.startAttack(s, 'n19', ids(s))).not.toBeNull();
    expect(s.battle!.units.length).toBe(6);
  });
  it('allows only adjacent targets, and as many sorties as there are actions', () => {
    const s = game();
    expect(G.startAttack(s, 'kinrei', ids(s))).toBeNull();
    G.startAttack(s, 'n19', ids(s));
    settle(s, false); G.closeResult(s, null);
    expect([s.phase, s.actions]).toEqual(['player', 1]);
    expect(G.startAttack(s, 'n19', ids(s))).not.toBeNull();
    settle(s, false); G.closeResult(s, null);
    expect(s.actions).toBe(0);
    expect(G.startAttack(s, 'n19', ids(s))).toBeNull();
  });
  it('winning transfers the territory; an undefended one falls without battle', () => {
    const s = game();
    G.startAttack(s, 'n19', ids(s)); settle(s, true);
    expect(s.owner.n19).toBe('blue');
    const u = game(); // land of another nation: no battle either, but marching in is an action
    G.guardOf(u, 'n19')!.territory = null; u.owner.n19 = 'red';
    G.startAttack(u, 'n19', []);
    expect([u.owner.n19, u.battle, u.actions]).toEqual(['blue', null, 1]);
  });
});

describe('defence', () => {
  const near = (s: GameState, n = 2) => G.reinforcements(s, 'aomine').slice(0, n).map((w) => w.id);
  const invade = (s: GameState) => { s.phase = 'defenseSelect'; s.pending = { attacker: 'red', territory: 'aomine', party: ['akane', 'tsubame', 'rasetsu'] }; };
  it('makes the stationed warrior the leader; up to two come to help', () => {
    const s = game(); invade(s);
    expect(G.startDefense(s, near(s, 3))).toBeNull();
    expect(G.startDefense(s, ids(s, 2))).toBeNull(); // nobody comes from the reserve
    G.startDefense(s, near(s));
    expect(s.battle!.units[0]).toMatchObject({ warriorId: 'kaidou', leader: true });
    expect(s.battle!.units.filter((u) => u.side === 'ally' && u.leader).length).toBe(1);
  });
  it('losing the player capital ends the game', () => {
    const s = game(); invade(s); G.startDefense(s, near(s)); settle(s, false); G.closeResult(s, null);
    expect(s.phase).toBe('gameover');
  });
});

describe('capital conquest', () => {
  it('transfers every territory, eliminates the faction, gives its own bonus each time, and leads to the boss only when all three have fallen', () => {
    const s = game(); s.merchant.wins = -9; // no merchant in this test
    const fall = (seat: string, door: string) => { s.owner[door] = 'blue'; s.actions = 2; s.merchant.wins = -9; for (const w of G.roster(s, 'blue')) w.hp = G.maxHpOf(w); G.startAttack(s, seat, ids(s)); return settle(s, true); };
    G.conquer(s, 'n35', 'red');
    const red = G.territoriesOf(s, 'red').filter((t) => t !== 'n45');
    expect(fall('hinomiya', 'n45')).toMatchObject({ eliminated: 'red', capitalBonus: true });
    for (const t of red) expect(s.owner[t]).toBe('blue');
    expect(Object.values(s.warriors).filter((w) => w.faction === 'red' && w.status !== 'dead')).toEqual([]);
    expect(G.params(s)).toEqual({ energy: 4, draw: 5, manaRegen: 50 }); expect(G.playerMods(s).barrage).toBeUndefined();
    G.closeResult(s, null); expect(s.phase).toBe('player');
    fall('kinrei', 'n8'); expect(G.params(s)).toEqual({ energy: 4, draw: 5, manaRegen: 90 });
    G.closeResult(s, null); expect(s.phase).toBe('player');
    fall('tengen', 'n16'); expect(G.params(s)).toEqual({ energy: 4, draw: 5, manaRegen: 90 }); expect(G.playerMods(s).barrage).toBeGreaterThan(0);
    G.closeResult(s, null); expect(s.phase).toBe('bossSelect'); // the capitals alone do not finish the game
    expect(s.finale).toBeNull(); G.openFinale(s); expect(s.finale).toMatchObject({ teams: null, at: 0, tries: 0 }); // the player says when
    expect(G.beginFinale(s, G.suggestTeams(s))).toBe(true);
    for (const phase of ['bossSelect', 'bossSelect', 'victory']) { expect(G.fightFinale(s)).toBeTruthy(); settle(s, true); G.closeResult(s, null); expect(s.phase).toBe(phase); }
  });
  it('taking a non-capital territory transfers only that one', () => {
    const s = game(); G.conquer(s, 'n48', 'blue');
    expect(G.territoriesOf(s, 'red')).toEqual(['hinomiya', 'n45', 'n49', 'n57']);
  });
  it('a capital first taken by another rival still counts when the player gets it', () => {
    const s = game(); G.conquer(s, 'kinrei', 'red');
    expect(s.conqueredCapitals).toEqual([]);
    G.conquer(s, 'tengen', 'blue'); G.conquer(s, 'hinomiya', 'blue');
    expect(s.conqueredCapitals.sort()).toEqual(['hinomiya', 'kinrei', 'tengen']);
    expect(G.finalReady(s)).toBe(true);
  });
});

describe('faction turns', () => {
  it('run in order; each takes vacant land for free and then changes at most one place by attack', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const s = game(seed); s.turn = 5; G.endPlayerTurn(s);
      expect(s.queue).toEqual(['red', 'yellow', 'black', 'neutral']);
      const attacks: Record<string, number> = {};
      while (s.phase === 'ai' && s.queue.length) {
        const before = { ...s.owner }, vacant = TERRITORY_IDS.filter((t) => G.isVacant(s, t)), f = s.queue[0];
        G.stepAi(s);
        const changed = TERRITORY_IDS.filter((t) => s.owner[t] !== before[t]), free = changed.filter((t) => vacant.includes(t));
        if (!free.length) attacks[f] = (attacks[f] ?? 0) + changed.length;
        if ((s.phase as string) === 'defenseSelect') { const p = s.pending!; attacks[f] = (attacks[f] ?? 0) + 1; expect(s.owner[p.territory]).toBe('blue'); s.pending = null; s.phase = 'ai'; }
      }
      for (const n of Object.values(attacks)) expect(n).toBeLessThanOrEqual(2);
    }
  });
  it('an unstaffed player territory is captured without a battle', () => {
    let taken = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const s = game(seed); s.turn = 5; s.progress = 40; G.guardOf(s, 'n5')!.territory = null; s.phase = 'ai'; s.queue = ['neutral'];
      const r = G.stepAi(s)!;
      expect([s.battle, s.pending]).toEqual([null, null]);
      if (r.conquered) { taken++; expect([r.territory, s.owner.n5]).toEqual(['n5', 'neutral']); expect(G.guardOf(s, 'n5')?.faction).toBe('neutral'); }
    }
    expect(taken).toBeGreaterThan(10);
  });
});

describe('economy, progression and rewards', () => {
  it('multiplies base income by whoever governs and deducts salaries', () => {
    const s = game();
    expect(G.territoryIncome(s, 'aomine')).toBe(2500); // the lord defends it, which earns nothing
    G.assign(s, 'shizuku', 'aomine', 'admin'); expect(G.territoryIncome(s, 'aomine')).toBe(Math.round((2500 * WARRIORS.shizuku.income) / 100));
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
  it('grants a card for every battle that is won, however many there are in a turn, and for stories as well', () => {
    const s = game(), size = s.deck.length;
    G.startAttack(s, 'n19', ids(s));
    const r = settle(s, true);
    expect(r.cards.length).toBe(3);
    s.merchant.wins = -9; // no merchant in this test
    G.closeResult(s, r.cards[0]);
    for (let i = 2; i <= 3; i++) {
      s.phase = 'defenseSelect'; s.pending = { attacker: 'red', territory: 'aomine', party: [Object.values(s.warriors).find((w) => w.faction === 'red' && w.status === 'alive' && G.guardOf(s, w.territory ?? '') !== w)!.id] };
      G.startDefense(s, []);
      const x = settle(s, true); expect(x.cards.length).toBe(3); G.closeResult(s, x.cards[0]); expect(s.deck.length).toBe(size + i);
    }
    expect(G.gainCard(s, 'togi')).toBe(true); expect([s.deck.length, s.turn]).toEqual([size + 4, 1]);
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
