import { describe, expect, it } from 'vitest';
import { PROVISIONAL as P } from '../src/data/config';
import { maxHpAt } from '../src/engine/battle';
import { muster, planMajor } from '../src/engine/ai';
import * as G from '../src/engine/strategy';
import type { GameState } from '../src/engine/types';

const game = (seed = 5) => { const s = G.newGame('blue', seed); s.merchant.wins = -99; for (const w of Object.values(s.warriors)) w.exp = -1e5; return s; }; // nobody rises here
/** Nobody here heals or has a hand in HP. */
const ids = (s: GameState) => { for (const id of ['minamo', 'suishaya']) G.assign(s, id, null); return ['shigure', 'minamo', 'suishaya']; };
/** Ends the running battle with the given HP for allies and enemies (0 = beaten down). */
function settle(s: GameState, won: boolean, ally: number[], enemy: number[]) {
  const set = (side: 'ally' | 'enemy', hp: number[]) => s.battle!.units.filter((u) => u.side === side).forEach((u, i) => { u.hp = hp[i]; u.state = hp[i] ? 'up' : 'down'; });
  set('ally', ally); set('enemy', enemy);
  s.battle!.phase = won ? 'won' : 'lost';
  G.finishBattle(s);
}
const nextTurn = (s: GameState) => { s.phase = 'ai'; s.queue = []; G.stepAi(s); };

describe('lasting wounds', () => {
  it('everyone starts unhurt', () => {
    for (const w of Object.values(game().warriors)) expect(w.hp).toBe(maxHpAt(w.defId, w.level));
  });
  it('HP left after a battle is the HP the next battle starts with, won or lost', () => {
    for (const won of [true, false]) {
      const s = game(), party = ids(s);
      G.startAttack(s, 'n19', party);
      settle(s, won, [30, 21, 17], won ? [0, 0, 0] : [50, 50, 50]);
      expect(party.map((id) => s.warriors[id].hp)).toEqual([30, 21, 17]);
      G.closeResult(s, null);
      expect(party.map((id) => s.warriors[id].hp)).toEqual([30, 21, 17]);
      const t = G.deserialize(G.serialize(s))!; // and it survives saving
      t.actions = 2; t.phase = 'player';
      const target = G.targetsOf(t, 'blue').find((x) => G.guardOf(t, x))!;
      expect(G.startAttack(t, target, party)).not.toBeNull();
      expect(t.battle!.units.slice(0, 3).map((u) => u.hp)).toEqual([30, 21, 17]);
      expect(t.battle!.units.slice(0, 3).map((u) => u.maxHp)).toEqual(party.map((id) => G.maxHpOf(t.warriors[id])));
    }
  });
  it('covers defenders: the stationed leader, the helpers and the attackers', () => {
    const s = game(), guard = G.guardOf(s, 'aomine')!; guard.hp = 40;
    s.phase = 'defenseSelect'; s.pending = { attacker: 'red', territory: 'aomine', party: ['akane'] };
    const help = G.reinforcements(s, 'aomine').slice(0, 2).map((w) => w.id);
    G.startDefense(s, help);
    expect(s.battle!.units[0].hp).toBe(40);
    const foe = s.battle!.units.find((u) => u.warriorId === 'akane')!;
    settle(s, true, [12, 20, 25], [foe.maxHp / 2, 0, 0]);
    expect([guard.hp, ...help.map((id) => s.warriors[id].hp)]).toEqual([12, 20, 25]);
    expect(s.warriors.akane.hp).toBe(Math.round(G.maxHpOf(s.warriors.akane) / 2)); // enemy HP is doubled in battle only
  });
  it('a repelled attack leaves the enemy guard wounded', () => {
    const s = game(), guard = G.guardOf(s, 'n19')!;
    G.startAttack(s, 'n19', ids(s));
    const max = s.battle!.units[3].maxHp;
    settle(s, false, [10, 10, 10], [max * 0.25, 5, 5]);
    expect(guard.hp).toBe(Math.round(G.maxHpOf(guard) * 0.25));
    G.closeResult(s, null); s.phase = 'player'; s.actions = 2;
    G.startAttack(s, 'n19', ids(s));
    expect(s.battle!.units[3].hp).toBeLessThan(max * 0.27);
  });
  it('a warrior beaten down survives with 1 HP or dies; a captive keeps their wounds', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed < 40; seed++) {
      const s = game(seed), party = ids(s);
      G.startAttack(s, 'n19', party); settle(s, true, [0, 20, 20], [0, 0, 0]);
      const w = s.warriors[party[0]];
      seen.add(w.status);
      if (w.status === 'alive') expect(w.hp).toBe(1);
    }
    expect([...seen].sort()).toEqual(['alive', 'dead']);
    const s = game(); G.conquer(s, 'n19', 'red'); Object.assign(s.warriors.akane, { status: 'alive', territory: 'n19' }); s.phase = 'player';
    G.startAttack(s, 'n19', ids(s));
    const u = s.battle!.units.find((x) => x.warriorId === 'akane')!;
    u.state = 'captured'; u.hp = 6;
    s.battle!.units.filter((x) => x.side === 'enemy' && x !== u).forEach((x) => { x.state = 'down'; x.hp = 0; });
    s.battle!.phase = 'won'; G.finishBattle(s);
    expect([s.warriors.akane.faction, s.warriors.akane.hp]).toEqual(['blue', Math.round((6 / u.maxHp) * maxHpAt('akane', s.warriors.akane.level))]);
  });
  it('bonuses to maximum HP keep the share, and an untouched warrior does not drift', () => {
    const s = game(), party = ids(s), w = s.warriors[party[0]];
    s.relics = ['hyourou']; w.hp = 37;
    const lack = G.maxHpOf(w) - w.hp; // a level gained on the way adds to both
    for (const mods of [{ maxHpPct: 7 }, { maxHpPct: -18 }]) {
      s.omens = [{ name: 'x', battles: 1, mods }]; s.phase = 'player'; s.actions = 2;
      G.startAttack(s, G.targetsOf(s, 'blue').find((x) => G.guardOf(s, x))!, party);
      const u = s.battle!.units[0];
      expect(u.hp / u.maxHp).toBeCloseTo(w.hp / G.maxHpOf(w), 1);
      settle(s, false, s.battle!.units.slice(0, 3).map((x) => x.hp), [9, 9, 9]);
      expect(G.maxHpOf(w) - w.hp).toBe(lack); G.closeResult(s, null);
    }
  });
  it('gaining a level raises HP by the growth only', () => {
    const s = game(), w = s.warriors.isogai, max = G.maxHpOf(w); w.hp = 10; w.exp = 0;
    expect(G.gainExp(w, 500)).toBeGreaterThan(0);
    expect(w.hp).toBe(10 + G.maxHpOf(w) - max);
  });
});

describe('recovery', () => {
  it('happens once per full turn, for every nation, up to the maximum', () => {
    const s = game(), w = s.warriors.isogai, max = G.maxHpOf(w), foe = s.warriors.akane, guard = G.guardOf(s, 'aomine')!;
    w.hp = 1; foe.hp = 1; guard.hp = G.maxHpOf(guard) - 1; s.actions = 0;
    G.endPlayerTurn(s);
    s.turn = 0; // rivals hold back
    while (s.phase === 'ai' && s.queue.length) { G.stepAi(s); if (s.phase === 'ai') expect(w.hp).toBe(1); else break; }
    if (s.phase !== 'ai') { s.phase = 'ai'; s.queue = []; s.pending = null; }
    G.stepAi(s);
    expect(s.phase).toBe('player');
    expect(w.hp).toBe(1 + Math.ceil((max * P.recoveryPct) / 100));
    expect(foe.hp).toBeGreaterThan(1);
    expect(guard.hp).toBe(G.maxHpOf(guard));
    const need = G.turnsToHeal(w);
    for (let i = 0; i < need; i++) { expect(w.hp).toBeLessThan(max); s.actions = 0; nextTurn(s); }
    expect(w.hp).toBe(max);
    nextTurn(s); expect(w.hp).toBe(max);
    expect(need).toBeGreaterThanOrEqual(3); expect(need).toBeLessThanOrEqual(6);
  });
  it('is better for the player the more actions are left: 20, 50 and 100 percent; the rivals gain nothing by it', () => {
    for (const [left, pct] of [[0, 20], [1, 50], [2, 100], [4, 100]]) {
      const s = game(), w = s.warriors.isogai, foe = s.warriors.akane, max = G.maxHpOf(w); w.hp = foe.hp = 1; s.actions = left;
      expect(G.restShare(s)).toBe(pct); G.recover(s); expect(w.hp).toBe(Math.min(max, 1 + Math.ceil((max * pct) / 100))); expect(foe.hp).toBe(1 + Math.ceil((G.maxHpOf(foe) * P.recoveryPct) / 100));
    }
    const s = game(), w = s.warriors.isogai; w.hp = 1; s.actions = 1; nextTurn(s); expect(w.hp).toBe(1 + Math.ceil(G.maxHpOf(w) / 2)); expect(s.actions).toBe(2);
  });
  it('moving between posts, saving and closing windows heal nobody; the dead stay dead', () => {
    const s = game(), w = s.warriors.isogai; w.hp = 9;
    for (const role of ['defense', 'admin'] as const) { G.assign(s, w.id, 'n5', role); expect(w.hp).toBe(9); G.assign(s, w.id, null); expect(w.hp).toBe(9); }
    expect(G.deserialize(G.serialize(s))!.warriors.isogai.hp).toBe(9);
    w.status = 'dead'; nextTurn(s); expect(w.hp).toBe(9);
  });
  it('wounded warriors count for less, and rivals leave the badly wounded at home', () => {
    const p = (hp?: number) => G.unitPower({ warriorId: null, defId: 'isogai', level: 2, hp });
    expect(p(20)).toBeLessThan(p() / 2);
    let marched = 0;
    for (let seed = 1; seed < 30; seed++) {
      const s = game(seed); s.turn = 3; Object.assign(s.warriors.akane, { status: 'alive', territory: null, hp: 5 });
      for (let i = 0; i < 3; i++) muster(s, 'red'); const plan = planMajor(s, 'red'); if (plan) { marched++; expect(plan.party.map((w) => w.id)).not.toContain('akane'); }
    }
    expect(marched).toBeGreaterThan(5);
  });
  it('before the last battle the player can rest, and defeat there does not heal', () => {
    const s = game();
    expect(G.restBeforeFinale(s)).toBe(false);
    for (const t of ['hinomiya', 'kinrei', 'tengen']) G.conquer(s, t, 'blue'); G.openFinale(s);
    const party = G.roster(s, 'blue').slice(0, 3).map((w) => w.id), turn = s.turn;
    const more = G.roster(s, 'blue').slice(3).map((w) => w.id); expect(G.beginFinale(s, [party, more.slice(1, 2), more.slice(0, 1)])).toBe(true); G.fightFinale(s); settle(s, false, [0, 0, 0], [50, 50, 50]); G.closeResult(s, null);
    expect([s.phase, s.turn, ...party.map((id) => s.warriors[id].hp)]).toEqual(['bossSelect', turn, 1, 1, 1]); // between the battles nobody heals
    expect(G.restBeforeFinale(s)).toBe(false); // and nobody rests
    s.finale!.teams = null;
    for (let i = 1; i <= 2; i++) { expect(G.restBeforeFinale(s)).toBe(true); expect(s.turn).toBe(turn + i); }
    for (const id of party) expect(s.warriors[id].hp).toBe(1 + 2 * Math.ceil((G.maxHpOf(s.warriors[id]) * P.recoveryPct) / 100));
  });
  it('saves without HP load with everyone unhurt', () => {
    const old = JSON.parse(G.serialize(game())); old.version = 4;
    for (const w of Object.values(old.warriors) as Array<{ hp?: number }>) delete w.hp;
    const s = G.deserialize(JSON.stringify(old))!;
    expect(s.version).toBe(G.SAVE_VERSION);
    for (const w of Object.values(s.warriors)) if (!['gaikotsu', 'onibi'].includes(w.defId)) expect(w.hp).toBe(G.maxHpOf(w)); // a later step takes from the skeletons and the fires what they had more of in those days
  });
});
