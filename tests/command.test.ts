import { describe, expect, it } from 'vitest';
import { TERRITORIES } from '../src/data/territories';
import { WARRIORS } from '../src/data/warriors';
import * as Shop from '../src/engine/shop';
import * as G from '../src/engine/strategy';
import type { GameState } from '../src/engine/types';
import { SORTS, sortWarriors, type SortKey } from '../src/ui/order';

/** Rules about who goes where, and what walking into empty land costs. */
const game = () => G.newGame('blue', 11);
const free = (s: GameState, n: number) => G.reserves(s, 'blue').slice(0, n).map((w) => w.id);
const over = (s: GameState, won: boolean) => { s.battle!.phase = won ? 'won' : 'lost'; G.finishBattle(s); G.closeResult(s, null); if (s.phase === 'shop') Shop.leaveShop(s); };
/** A target with an own warrior stationed right beside it. */
const front = (s: GameState) => { const t = G.targetsOf(s, 'blue').find((x) => G.guardOf(s, x) && TERRITORIES[x].adjacent.some((a) => G.guardOf(s, a)?.faction === 'blue'))!; return { t, guard: TERRITORIES[t].adjacent.map((a) => G.guardOf(s, a)).find((w) => w?.faction === 'blue')! }; };

describe('stationed warriors and sorties', () => {
  it('those beside the target can join; those further away cannot', () => {
    const s = game(), { t, guard } = front(s);
    expect(G.sortiePool(s, t).map((w) => w.id)).toContain(guard.id);
    const far = G.roster(s, 'blue').filter((w) => w.territory && !TERRITORIES[t].adjacent.includes(w.territory));
    for (const w of far) { expect(G.sortiePool(s, t)).not.toContain(w); expect(G.startAttack(s, t, [w.id, ...free(s, 2)])).toBeNull(); }
    expect(s.attacked).toBe(false);
  });
  it('nobody is in two places: they leave the post for the battle and take it up again afterwards', () => {
    const s = game(), { t, guard } = front(s), post = guard.territory!;
    expect(G.startAttack(s, t, [guard.id, guard.id, ...free(s, 1)])).toBeNull();
    expect(G.startAttack(s, t, [guard.id, ...free(s, 2)])).not.toBeNull();
    expect([guard.territory, G.guardOf(s, post), G.dutyOf(s, guard)]).toEqual([null, null, 'field']);
    expect(s.battle!.units.filter((u) => u.warriorId === guard.id).length).toBe(1);
    s.battle!.phase = 'won'; const res = G.finishBattle(s)!;
    expect([guard.territory, res.returned, res.vacated, s.posts]).toEqual([post, [guard.id], [], {}]);
  });
  it('a post stays empty when its warrior is lost, and is not taken from a successor', () => {
    const s = game(), { t, guard } = front(s), post = guard.territory!;
    G.startAttack(s, t, [guard.id, ...free(s, 2)]);
    const u = s.battle!.units.find((x) => x.warriorId === guard.id)!; u.state = 'captured'; s.battle!.phase = 'lost';
    const res = G.finishBattle(s)!;
    expect([guard.territory, G.guardOf(s, post), res.vacated]).toEqual([null, null, [post]]);
    const z = game(), f = front(z), home = f.guard.territory!; G.startAttack(z, f.t, [f.guard.id, ...free(z, 2)]);
    const other = G.reserves(z, 'blue').find((w) => !z.battle!.units.some((x) => x.warriorId === w.id))!; other.territory = home;
    z.battle!.phase = 'won'; G.finishBattle(z);
    expect([G.guardOf(z, home)!.id, f.guard.territory]).toEqual([other.id, null]);
  });
  it('the save keeps the posts of a sortie under way', () => {
    const s = game(), { t, guard } = front(s), post = guard.territory!;
    G.startAttack(s, t, [guard.id, ...free(s, 2)]);
    const back = G.deserialize(G.serialize(s))!; over(back, false);
    expect(back.warriors[guard.id].territory).toBe(post);
  });
});
describe('what everybody is doing', () => {
  it('is told apart at a glance and follows every change', () => {
    const s = game(), w = G.reserves(s, 'blue')[0], t = G.territoriesOf(s, 'blue')[0];
    expect(G.dutyOf(s, w)).toBe('ready');
    w.hp = 1; expect(G.dutyOf(s, w)).toBe('hurt'); w.hp = G.maxHpOf(w);
    G.assign(s, w.id, t); expect(G.dutyOf(s, w)).toBe('post');
    G.assign(s, w.id, null); expect(G.dutyOf(s, w)).toBe('ready');
    w.status = 'dead'; expect(G.dutyOf(s, w)).toBe('gone');
  });
});
describe('empty land', () => {
  const vacant = (s: GameState) => { const t = G.targetsOf(s, 'blue').filter((x) => TERRITORIES[x].kind === 'circle' && s.owner[x] === 'neutral'); for (const x of t) { const g = G.guardOf(s, x); if (g) delete s.warriors[g.id]; } return t; };
  it('is taken without a battle and without the turn\'s attack, as often as there is some beside the own land', () => {
    const s = game(), t = vacant(s);
    expect(t.length).toBeGreaterThan(1);
    for (const x of t) { expect([G.canOccupy(s, x), G.canAttack(s, x)]).toEqual([true, false]); expect(G.occupy(s, x)).toBe(true); expect([s.owner[x], s.attacked, s.battle, s.phase]).toEqual(['blue', false, null, 'player']); }
    const next = G.targetsOf(s, 'blue').find((x) => G.guardOf(s, x))!;
    expect(G.startAttack(s, next, free(s, 3))).not.toBeNull();
    over(s, false);
    expect(s.attacked).toBe(true); // the attack is spent, empty land is still free
    const more = vacant(s); if (more.length) { expect(G.occupy(s, more[0])).toBe(true); }
  });
  it('has to lie beside the own land, belong to nobody and stand unguarded; nothing works out of turn', () => {
    const s = game(), far = Object.keys(s.owner).find((x) => s.owner[x] === 'neutral' && !G.targetsOf(s, 'blue').includes(x))!; delete s.warriors[G.guardOf(s, far)!.id];
    expect(G.occupy(s, far)).toBe(false);
    const guarded = G.targetsOf(s, 'blue').find((x) => G.guardOf(s, x))!; expect(G.occupy(s, guarded)).toBe(false);
    const t = vacant(s)[0]; s.owner[t] = 'red'; expect(G.canOccupy(s, t)).toBe(false); expect(G.canAttack(s, t)).toBe(true); // another nation's land is an invasion
    s.owner[t] = 'neutral'; s.phase = 'ai'; expect(G.occupy(s, t)).toBe(false);
  });
});
describe('lists of warriors', () => {
  const s = game(), all = G.roster(s, 'blue');
  all.forEach((w, i) => { w.hp = 5 + ((i * 7) % 20); }); all[3].level = 6; all[2].star = true;
  const run = (k: SortKey, back = false) => sortWarriors(s, all, k, back).slice(1); // the marked one always leads
  it('can be ordered by everything a player looks for, in both directions', () => {
    for (const k of Object.keys(SORTS) as SortKey[]) for (const back of [false, true]) { const l = sortWarriors(s, all, k, back); expect(l[0]).toBe(all[2]); expect(new Set(l).size).toBe(all.length); }
    expect(run('level')[0]).toBe(all[3]);
    const hp = run('hp').map((w) => w.hp); expect(hp).toEqual([...hp].sort((a, b) => b - a)); expect(run('hp', true).map((w) => w.hp)).toEqual([...hp].reverse());
    const max = run('maxHp').map(G.maxHpOf); expect(max).toEqual([...max].sort((a, b) => b - a));
    const duty = run('duty').map((w) => G.dutyOf(s, w)); expect(duty.lastIndexOf('ready')).toBeLessThan(duty.indexOf('post') === -1 ? Infinity : duty.indexOf('post'));
    const names = run('name').map((w) => WARRIORS[w.defId].name); expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'ja')));
  });
});
