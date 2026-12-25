import { describe, expect, it } from 'vitest';
import { expToNext } from '../src/data/config';
import { FACTIONS, MAJORS } from '../src/data/factions';
import { TERRITORIES, TERRITORY_IDS } from '../src/data/territories';
import { WARRIORS } from '../src/data/warriors';
import { statsAt } from '../src/engine/battle';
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
    const seen = new Set(['soukai']), q = ['soukai'];
    while (q.length) for (const a of TERRITORIES[q.pop()!].adjacent) if (!seen.has(a)) { seen.add(a); q.push(a); }
    expect(seen.size).toBe(TERRITORY_IDS.length);
  });
  it('each major faction owns its capital; neutral land is staffed', () => {
    const s = game();
    for (const f of MAJORS) expect(s.owner[FACTIONS[f].capital!]).toBe(f);
    for (const t of G.territoriesOf(s, 'neutral')) expect(G.guardOf(s, t)).not.toBeNull();
  });
});

describe('assignment and attack', () => {
  it('holds one warrior per territory and swaps the previous one out', () => {
    const s = game();
    const old = G.guardOf(s, 'soukai')!;
    expect(G.assign(s, 'shizuku', 'soukai')).toBe(true);
    expect(G.guardOf(s, 'soukai')!.id).toBe('shizuku');
    expect(old.territory).toBeNull();
    expect(G.assign(s, 'shizuku', 'hinomiya')).toBe(false);
    expect(G.assign(s, 'enjou', 'soukai')).toBe(false);
  });
  it('assigned warriors cannot attack, and the party must be exactly three', () => {
    const s = game();
    expect(G.startAttack(s, 'ishikura', ['kaidou', ...ids(s, 2)])).toBeNull();
    expect(G.startAttack(s, 'ishikura', ids(s, 2))).toBeNull();
    expect(G.startAttack(s, 'ishikura', ids(s))).not.toBeNull();
    expect(s.battle!.units.length).toBe(6);
  });
  it('allows only adjacent targets, once per turn', () => {
    const s = game();
    expect(G.startAttack(s, 'kinrei', ids(s))).toBeNull();
    G.startAttack(s, 'ishikura', ids(s));
    settle(s, false); G.closeResult(s, null);
    expect(s.phase).toBe('player');
    expect(G.startAttack(s, 'ishikura', ids(s))).toBeNull();
  });
  it('winning transfers the territory; an undefended one falls without battle', () => {
    const s = game();
    G.startAttack(s, 'ishikura', ids(s)); settle(s, true);
    expect(s.owner.ishikura).toBe('blue');
    const u = game();
    G.guardOf(u, 'ishikura')!.territory = null;
    G.startAttack(u, 'ishikura', []);
    expect([u.owner.ishikura, u.battle, u.attacked]).toEqual(['blue', null, true]);
  });
});

describe('defence', () => {
  const invade = (s: GameState) => { s.phase = 'defenseSelect'; s.pending = { attacker: 'red', territory: 'soukai', party: ['akane', 'hibiki', 'rasetsu'] }; };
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
    const s = game();
    G.conquer(s, 'momiji', 'red');
    const red = G.territoriesOf(s, 'red');
    s.owner.ishikura = 'blue';
    G.startAttack(s, 'hinomiya', ids(s));
    const r = settle(s, true);
    expect(r).toMatchObject({ eliminated: 'red', capitalBonus: true });
    for (const t of red) expect(s.owner[t]).toBe('blue');
    expect(G.roster(s, 'red')).toEqual([]);
    expect(G.params(s)).toEqual({ energy: 4, draw: 6, manaRegen: 75 });
    G.closeResult(s, null);
    expect(s.phase).toBe('player');
    s.owner.ryugataki = 'blue'; s.attacked = false;
    G.startAttack(s, 'kinrei', ids(s)); settle(s, true);
    expect(G.params(s)).toEqual({ energy: 5, draw: 7, manaRegen: 100 });
    G.closeResult(s, null);
    expect(s.phase).toBe('bossSelect'); // both capitals alone do not finish the game
    G.startBoss(s, G.roster(s, 'blue').slice(0, 3).map((w) => w.id));
    settle(s, true); G.closeResult(s, null);
    expect(s.phase).toBe('victory');
  });
  it('taking a non-capital territory transfers only that one', () => {
    const s = game(); G.conquer(s, 'benita', 'blue');
    expect(G.territoriesOf(s, 'red')).toEqual(['hinomiya', 'senmaida', 'momiji']);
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
    for (const w of G.roster(s, 'blue')) w.territory = null;
    for (const t of TERRITORY_IDS) s.owner[t] = 'blue';
    s.owner.okinomiya = 'neutral';
    G.stepAi(s);
    expect([s.battle, s.pending]).toEqual([null, null]);
    expect(G.territoriesOf(s, 'neutral').length).toBeGreaterThan(1);
  });
});

describe('economy, progression and rewards', () => {
  it('multiplies base income by the assigned warrior and deducts salaries', () => {
    const s = game();
    expect(G.territoryIncome(s, 'soukai')).toBe(Math.round((1500 * statsAt('kaidou', 3).income) / 100));
    const { income, salary } = G.forecast(s), m = s.money;
    expect(salary).toBe(G.roster(s, 'blue').reduce((n, w) => n + WARRIORS[w.defId].salary, 0));
    G.settleEconomy(s);
    expect(s.money).toBe(m + income - salary);
  });
  it('gives experience to all three with a leader bonus, for enemies too', () => {
    const s = game(), foe = G.guardOf(s, 'ishikura')!, before = foe.exp;
    G.startAttack(s, 'ishikura', ids(s));
    s.battle!.units[3].hp = 0;
    const r = settle(s, true);
    const [lead, a, b] = r.exp.map((e) => e.gained);
    if (r.exp.length === 3) { expect(lead).toBeGreaterThan(a); expect(a).toBe(b); }
    if (foe.status !== 'dead') expect(foe.exp).toBeGreaterThan(before);
  });
  it('levels up along the warrior’s own growth pattern', () => {
    const s = game(), w = s.warriors.isogai, lv = w.level;
    expect(G.gainExp(w, expToNext(lv) + 5)).toBe(1);
    expect([w.level, w.exp]).toEqual([lv + 1, 5]);
    expect(statsAt('isogai', lv + 1).hp - statsAt('isogai', lv).hp).toBe(WARRIORS.isogai.growth.hp);
  });
  it('grants at most one card per full turn across attack, defence and events', () => {
    const s = game();
    G.startAttack(s, 'ishikura', ids(s));
    const r = settle(s, true);
    expect(r.cards.length).toBe(3);
    G.closeResult(s, r.cards[0]);
    expect(s.deck.length).toBe(11);
    s.phase = 'defenseSelect'; s.pending = { attacker: 'red', territory: 'soukai', party: ['akane'] };
    G.startDefense(s, ids(s, 2));
    expect(settle(s, true)).toMatchObject({ cards: [], cardBlocked: true });
    G.closeResult(s, 'naguru');
    s.phase = 'event'; s.event = { id: 'hermit', cards: ['kiai'], ronin: null };
    expect(G.resolveEvent(s, 0, 'kiai')).toBe(false);
    expect(s.deck.length).toBe(11);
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
    const s = game(); G.startAttack(s, 'ishikura', ids(s));
    expect(G.deserialize(G.serialize(s))).toEqual(s);
    expect(G.deserialize('{"version":99}')).toBeNull();
    expect(G.deserialize('oops')).toBeNull();
  });
});
