import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { ENCOUNTER, RETINUE } from '../src/data/encounters';
import { CARDS } from '../src/data/cards';
import { PROVISIONAL as P } from '../src/data/config';
import { foeOf, MOB_FOES, NAMED_FOES, opening } from '../src/data/foes';
import { MUSTER } from '../src/data/campaign';
import { signOf } from '../src/data/signs';
import { TERRITORIES } from '../src/data/territories';
import { WARRIORS } from '../src/data/warriors';
import { foundGarrison, tierOf } from '../src/engine/ai';
import { alive, attackPreview, ballOf, breakFree, brewing, canPlay, endTurn, foresee, headsOf, hitsOf, LEAVE, marching, moveOf, playCard, refusal, tailsOf, techniqueOf, techniqueRefusal, useItem, useTechnique, veiled } from '../src/engine/battle';
import * as G from '../src/engine/strategy';
import type { BattleState, GameState } from '../src/engine/types';
import { battle, give } from './helpers';
import KEPT from './old-saves.json';

const foes = (...ids: string[]) => { const x = battle({ enemies: ids.map((defId) => ({ warriorId: null, defId, level: 1 })) }); for (const u of x.b.units) { u.block = 0; if (u.side === 'ally') u.maxHp = u.hp = 500; } return x; };
const lost = (b: BattleState, i: number) => b.units[i].maxHp - b.units[i].hp;
const dull = (b: BattleState, ...keep: number[]) => { for (const u of alive(b, 'enemy')) if (!keep.includes(u.index)) u.intent = null; };

describe('河童: the water in the dish', () => {
  it('halves a blow, and the preview says so', () => {
    const { b, r } = foes('kogappa', 'kogappa', 'kogappa'); give(b, 'naguru_red');
    expect(foresee(b, { uid: 900 }, 3)!.loss).toBe(5); playCard(b, 900, 3, r); expect([lost(b, 3), b.units[3].dry]).toEqual([5, undefined]);
  });
  it('spills for all when a turn passes without a blow: they lose one move, stand open the next turn, and it never comes back', () => {
    const { b, r } = foes('kogappa', 'kogappa', 'kogappa'); give(b, 'mamoru_red'); playCard(b, 900, null, r);
    const ev = endTurn(b, r)!; expect(ev.filter((e) => e.type === 'spill').length).toBe(3); expect([0, 1, 2].map((i) => lost(b, i))).toEqual([0, 0, 0]);
    expect(b.units.slice(3).map((u) => [u.dry, u.status.stun, u.status.vuln])).toEqual([[true, 0, 1], [true, 0, 1], [true, 0, 1]]);
    give(b, 'naguru_red'); playCard(b, 900, 3, r); expect(lost(b, 3)).toBe(Math.round(10 * P.vulnMultiplier));
    const next = endTurn(b, r)!; expect(next.some((e) => e.type === 'spill')).toBe(false); expect(next.some((e) => e.type === 'attack' && e.to! < 3)).toBe(true); expect(b.units[3].dry).toBe(true);
  });
  it('spills for one alone under a blow of 20, which it still halves; a lighter one does not do it', () => {
    const { b, r } = foes('kogappa', 'kogappa', 'kogappa'); give(b, 'naguru_red', 'naguru_red'); b.stances.might = 9; playCard(b, 900, 3, r); expect(b.units[3].dry).toBeUndefined();
    b.stances.might = 10; playCard(b, 901, 3, r); expect([b.units[3].dry, b.units[4].dry, b.units[3].status.stun, lost(b, 3)]).toEqual([true, undefined, 1, 20]);
  });
  it('is not returned to whoever struck: with a card, a technique or an item; healing and guarding are no blows, and neither is poison from before', () => {
    const bows = (act: (x: ReturnType<typeof foes>) => void) => { const x = foes('kogappa', 'kogappa'); act(x); return endTurn(x.b, x.r)!.filter((e) => e.type === 'spill').length; };
    expect(bows(({ b, r }) => { give(b, 'naguru_red'); playCard(b, 900, 3, r); })).toBe(0);
    expect(bows(({ b, r }) => { b.mana = 100; expect(techniqueOf(b.units[1]).effects[0].type).toBe('damage'); useTechnique(b, 1, 3, r); b.units[3].dry = b.units[4].dry = undefined; })).toBe(0);
    expect(bows(({ b, r }) => { b.mana = 100; b.units[2].defId = 'yubana'; expect(techniqueOf(b.units[2]).effects.some((e) => e.type === 'damage')).toBe(false); expect(useTechnique(b, 2, 0, r)).not.toBeNull(); })).toBe(2);
    expect(bows(({ b, r }) => { b.items = ['hiya']; const ev = useItem(b, 0, 3, r); expect(ev).not.toBeNull(); b.units[3].dry = b.units[4].dry = undefined; })).toBe(0);
    expect(bows(({ b }) => { b.units[3].status.poison = 4; })).toBe(2);
  });
});

describe('鎌鼬: three brothers', () => {
  const trio = () => foes('kama_ten', 'kamaitachi', 'kama_yaku');
  it('the second goes for whoever the first is about to trip, and the third heals half of what was cut', () => {
    for (let i = 0; i < 6; i++) { const { b } = trio(); expect(moveOf(b.units[3])!.effects[0]).toMatchObject({ trip: true }); expect(b.units[4].intent!.target).toBe(b.units[3].intent!.target); expect(moveOf(b.units[5])!.effects[0].type).toBe('salve'); }
    const { b, r } = trio(), t = b.units[3].intent!.target!; b.units[t].block = 60; endTurn(b, r);
    const cut = 8 + 26; expect(lost(b, t)).toBe(cut - cut / 2); expect(b.units[t].block).toBe(0);
  });
  it('without the first the block holds, and without the third the wound stays', () => {
    const one = trio(), t = one.b.units[4].intent!.target!; one.b.units[3].state = 'down'; one.b.units[t].block = 60; endTurn(one.b, one.r); expect(lost(one.b, t)).toBe(0);
    const two = trio(), v = two.b.units[4].intent!.target!; two.b.units[5].state = 'down'; endTurn(two.b, two.r); expect(lost(two.b, v)).toBe(34);
  });
  it('whoever dodges is not tripped, and somebody who draws the blows upon them takes both', () => {
    const a = trio(), t = a.b.units[3].intent!.target!; dull(a.b, 3); a.b.units[t].block = 30; a.b.units[t].status.evade = 1; endTurn(a.b, a.r); expect(lost(a.b, t)).toBe(0);
    const c = trio(), bait = (c.b.units[3].intent!.target! + 1) % 3; dull(c.b, 3, 4); c.b.units[bait].status.taunt = 2; c.b.units[bait].block = 40; endTurn(c.b, c.r); expect([0, 1, 2].map((i) => lost(c.b, i) > 0)).toEqual([0, 1, 2].map((i) => i === bait));
  });
  it('the third leaves when nobody else is left, but not before it has shown that it will', () => {
    const { b, r } = trio(); b.units[4].state = 'down'; b.units[3].hp = 1; give(b, 'naguru_red'); playCard(b, 900, 3, r);
    expect([b.phase, b.units[5].intent!.type, moveOf(b.units[5])]).toEqual(['player', 'leave', LEAVE]);
    endTurn(b, r); expect([b.phase, b.units[5].fled]).toEqual(['won', true]);
  });
});

describe('鬼火: fire that jumps', () => {
  it('burns those right beside it and the party; the middle one can take all three with it', () => {
    const { b, r } = foes('onibi', 'onibi', 'onibi'); b.units[4].hp = 1; give(b, 'naguru_red'); playCard(b, 900, 4, r);
    expect([lost(b, 3), lost(b, 5), lost(b, 0)]).toEqual([25, 25, 7]);
    const c = foes('onibi', 'onibi', 'onibi'); c.b.units[3].hp = c.b.units[5].hp = 25; c.b.units[4].hp = 1; give(c.b, 'naguru_red'); playCard(c.b, 900, 4, c.r); expect(c.b.phase).toBe('won');
  });
  it('does not jump over a gap, and a companion of another kind burns as well', () => {
    const { b, r } = foes('onibi', 'gaikotsu', 'onibi'); b.units[4].state = 'down'; b.units[3].hp = 1; give(b, 'naguru_red'); playCard(b, 900, 3, r); expect(lost(b, 5)).toBe(0);
    const c = foes('nurikabe', 'onibi', 'kogitsune'); c.b.units[4].hp = 1; c.b.units[3].block = 10; give(c.b, 'naguru_red'); c.b.stances.might = 5; playCard(c.b, 900, 4, c.r); expect([lost(c.b, 3), lost(c.b, 5)]).toEqual([15, 25]);
  });
});

describe('骸兵: bones that get up again', () => {
  const march = () => { const x = foes('gaikotsu', 'gaikotsu', 'gaikotsu'); for (const u of x.b.units.slice(3)) u.maxHp = u.hp = 60; return x; };
  const fell = (x: ReturnType<typeof foes>, i: number) => { x.b.units[i].hp = 1; give(x.b, 'naguru_red'); x.b.energy = 3; return playCard(x.b, 900, i, x.r)!; };
  it('one that falls lies there for two rounds and gets up with half its HP, then a quarter; nothing can be aimed at the heap', () => {
    const x = march(), { b, r } = x, u = b.units[3]; u.status.poison = 5; fell(x, 3); expect([b.phase, u.state, u.bones]).toEqual(['player', 'down', 2]);
    give(b, 'naguru_red'); expect(playCard(b, 900, 3, r)).toBeNull();
    endTurn(b, r); expect([u.state, u.bones]).toEqual(['down', 1]); const ev = endTurn(b, r)!; expect(ev.some((e) => e.type === 'revive' && e.to === 3)).toBe(true); expect([u.state, u.bones, u.hp, u.status.poison, !!u.intent]).toEqual(['up', undefined, 30, 0, true]);
    fell(x, 3); endTurn(b, r); endTurn(b, r); expect([u.state, u.hp, u.risen]).toEqual(['up', 15, 2]);
  });
  it('the battle is won as soon as all lie down at once', () => { const x = march(); fell(x, 3); fell(x, 4); expect(x.b.phase).toBe('player'); fell(x, 5); expect(x.b.phase).toBe('won'); });
  it('what felling somebody is worth is given once for each of them', () => {
    const x = march(), { b, r } = x; b.stances.killMana = 10; b.stances.killHeal = 5; b.mana = 0; b.units[0].hp = 100; fell(x, 3); expect([b.mana, b.units[0].hp]).toEqual([10, 105]);
    endTurn(b, r); endTurn(b, r); b.mana = 0; b.units[0].hp = 100; fell(x, 3); expect([b.mana, b.units[0].hp, b.units[3].state]).toEqual([0, 100, 'down']);
  });
});

describe('雪ん子: a snowball that comes down in the third round', () => {
  /** Rounds on a hill: `sure` = whether every push makes the ball as big as it gets. */
  const slope = (sure = false) => { const x = foes('yukinko', 'yamainu', 'yamainu'); dull(x.b, 3); const real = foeOf('yukinko').passive!.swell; expect(real).toBe(10);
    const go = (id: typeof x.r = x.r) => { foeOf('yukinko').passive!.swell = sure ? 100 : 0.0001; try { return endTurn(x.b, id)!; } finally { foeOf('yukinko').passive!.swell = real; dull(x.b, 3); } }; return { ...x, go, child: x.b.units[3] }; };
  const down = (b: BattleState) => b.units.slice(0, 3).map((u) => u.maxHp - u.hp);
  it('grows twice and then costs everybody 150 HP, whatever their block, at every level; after that it starts anew', () => {
    const { b, go, child } = slope(); child.level = 9; expect(ballOf(child)).toBe(1); expect(go().find((e) => e.type === 'swell')).toMatchObject({ to: 3, amount: 2 }); expect(ballOf(child)).toBe(2); expect(go().find((e) => e.type === 'swell')!.snap[3].ball).toBe(3);
    expect(down(b)).toEqual([0, 0, 0]); expect(attackPreview(b, child)).toBe(150); for (const u of b.units.slice(0, 3)) u.block = 99; go(); expect(down(b)).toEqual([150, 150, 150]); expect([ballOf(child), child.state]).toEqual([1, 'up']);
  });
  it('now and then is as big as it gets after the first push, and still leaves a whole turn to stop it', () => {
    const { b, go, child } = slope(true); expect(go().find((e) => e.type === 'swell')).toMatchObject({ amount: 3, text: '一気に' }); expect([ballOf(child), down(b)[0], attackPreview(b, child)]).toEqual([3, 0, 150]); go(); expect(down(b)).toEqual([150, 150, 150]);
  });
  it('is held up by a stun, turned into a plain blow by a seal, dodged, or gone with the child', () => {
    const big = () => { const x = slope(); x.go(); x.go(); return x; };
    const a = big(); a.child.status.stun = 1; a.go(); expect([down(a.b)[0], ballOf(a.child)]).toEqual([0, 3]);
    const c = big(); c.child.status.seal = 1; c.go(); expect(Math.max(...down(c.b))).toBeLessThan(30);
    const d = big(); d.b.units[1].status.evade = 1; d.go(); expect(down(d.b)).toEqual([150, 0, 150]);
    const f = big(); f.child.hp = 1; give(f.b, 'naguru_red'); playCard(f.b, 900, 3, f.r); expect(f.child.state).toBe('down'); f.go(); expect(down(f.b)).toEqual([0, 0, 0]);
  });
  it('takes one place, beside two others, wherever it is met', () => { for (const e of Object.values(ENCOUNTER)) if (e.foes.includes('yukinko')) { expect(e.foes.length).toBe(3); expect(e.foes.filter((x) => x === 'yukinko').length).toBe(1); } expect(WARRIORS.yukidama).toBeUndefined(); });
});

describe('土蜘蛛: threads round the hand', () => {
  const nest = (n = 1) => { const x = foes(...Array(n).fill('tsuchigumo'), 'kooni'); for (const u of x.b.units.slice(3)) u.maxHp = u.hp = 500; return x; }, tied = (b: BattleState) => b.hand.filter((c) => c.web);
  it('ties up the dearest cards of every hand, one for each spider, and always leaves an attack to cut with', () => {
    for (let n = 1; n < 3; n++) { const { b, r } = nest(n); for (let i = 0; i < 6 && b.phase === 'player'; i++) {
      expect(tied(b).length).toBeLessThanOrEqual(n * 2); expect(tied(b).length).toBeGreaterThan(0); for (const c of tied(b)) { expect(canPlay(b, c)).toBe(false); expect(refusal(b, c)).toContain('糸'); }
      expect(b.hand.some((c) => canPlay(b, c) && CARDS[c.id].effect.type === 'damage')).toBe(true); endTurn(b, r);
    } expect([...b.draw, ...b.discard].some((c) => c.web)).toBe(false); }
  });
  it('an attack card cuts one thread, another card none, and the last spider takes all of them with it', () => {
    const { b, r } = nest(); const set = () => { give(b, 'naguru_red', 'mamoru_red', 'renzan', 'renzan'); b.hand[2].web = b.hand[3].web = true; b.energy = 9; };
    set(); playCard(b, 901, null, r); expect(tied(b).length).toBe(2); playCard(b, 900, 4, r); expect(tied(b).length).toBe(1);
    set(); b.units[3].hp = 1; playCard(b, 900, 3, r); expect(tied(b).length).toBe(0);
  });
});

describe('八岐ノ大蛇: a head less for every eighth of its HP', () => {
  const blow = (b: BattleState) => { const e = foeOf('orochi').moves[0].effects[0]; return hitsOf(b.units[3], e as Extract<typeof e, { type: 'damage' }>); };
  it('bites once with every head, and what has been cut off does not grow back', () => {
    const { b, r } = foes('orochi'), u = b.units[3]; u.maxHp = u.hp = 80; expect([headsOf(u), blow(b), moveOf(u)!.name]).toEqual([8, 8, '八つの首']);
    u.hp = 41; give(b, 'naguru_red'); const ev = playCard(b, 900, 3, r)!; expect(ev.find((e) => e.type === 'lop')).toMatchObject({ to: 3, amount: 4 }); expect([headsOf(u), ev.at(-1)!.snap[3].parts]).toEqual([4, 4]);
    u.hp = 80; expect(headsOf(u)).toBe(4); expect(endTurn(b, r)!.filter((e) => e.type === 'attack' && e.from === 3).length).toBe(4);
    u.hp = 1; expect(headsOf(u)).toBe(1);
  });
});

describe('がしゃどくろ: two hands that hold', () => {
  const caught = () => { const x = foes('gasha'); x.b.units[3].maxHp = x.b.units[3].hp = 500; endTurn(x.b, x.r); return { ...x, held: x.b.units.filter((u) => u.held === 3) }; };
  it('closes round two, takes their techniques away and presses only them', () => {
    const { b, r, held } = caught(); expect(held.length).toBe(2); b.mana = 100; for (const u of held) { expect(techniqueRefusal(b, u)).toContain('握'); expect(useTechnique(b, u.index, null, r)).toBeNull(); }
    const free = b.units.slice(0, 3).find((u) => u.held === undefined)!; expect(techniqueRefusal(b, free)).toBeNull(); expect(moveOf(b.units[3])!.name).toBe('握り潰し');
    const n = attackPreview(b, b.units[3]); endTurn(b, r); expect(b.units.slice(0, 3).map((u) => lost(b, u.index))).toEqual(b.units.slice(0, 3).map((u) => (held.includes(u) ? n : 0)));
  });
  it('one energy wrenches one of them free, and empty hands press nobody', () => {
    const { b, r, held } = caught(); b.energy = 1; expect(breakFree(b, held[0].index, r)!.map((e) => e.type)).toEqual(['free']); expect([b.energy, held[0].held]).toEqual([0, undefined]); expect(breakFree(b, held[1].index, r)).toBeNull();
    b.energy = 1; breakFree(b, held[1].index, r); endTurn(b, r); expect(held.map((u) => lost(b, u.index))).toEqual([0, 0]);
  });
  it('misses who dodges, and lets go of everybody when it falls', () => {
    const x = foes('gasha'); for (const u of x.b.units.slice(0, 3)) u.status.evade = 1; endTurn(x.b, x.r); expect(x.b.units.some((u) => u.held !== undefined)).toBe(false); expect(moveOf(x.b.units[3])!.name).toBe('掴みかかる');
    const { b, r } = foes('gasha', 'kooni'); endTurn(b, r); expect(b.units.some((u) => u.held === 3)).toBe(true); b.units[3].revived = true; b.units[3].hp = 1; give(b, 'naguru_red'); playCard(b, 900, 3, r); expect(b.units.some((u) => u.held !== undefined)).toBe(false);
  });
});

describe('天狐: a procession that only walks past', () => {
  const wed = () => { const x = foes('tenko', 'byakko', 'kogitsune'); for (const u of x.b.units.slice(3)) u.status.evade = 0; return x; }, strikes = (b: BattleState) => b.units.slice(3).map((u) => u.intent!.type);
  it('strikes nobody for two rounds, and has three more tails after each of them', () => {
    const { b, r } = wed(), fox = b.units[3]; expect([strikes(b), tailsOf(fox), marching(b) === fox]).toEqual([['pass', 'pass', 'pass'], 3, true]);
    const ev = endTurn(b, r)!; expect(ev.find((e) => e.type === 'march')).toMatchObject({ to: 3, amount: 1 }); expect([tailsOf(fox), strikes(b), lost(b, 0)]).toEqual([6, ['pass', 'pass', 'pass'], 0]);
    endTurn(b, r); expect([tailsOf(fox), marching(b), strikes(b), [0, 1, 2].map((i) => lost(b, i))]).toEqual([9, undefined, ['move', 'move', 'move'], [0, 0, 0]]);
  });
  it('breaks at once when anybody is struck or cursed, not when the party only makes ready', () => {
    const { b, r } = wed(); give(b, 'mamoru_red', 'naguru_red'); playCard(b, 900, null, r); expect(strikes(b)).toEqual(['pass', 'pass', 'pass']); playCard(b, 901, 5, r); expect([strikes(b), tailsOf(b.units[3])]).toEqual([['move', 'move', 'move'], 3]);
    const c = wed(); c.b.units[4].status.poison = 3; endTurn(c.b, c.r); expect([marching(c.b), strikes(c.b), tailsOf(c.b.units[3])]).toEqual([undefined, ['move', 'move', 'move'], 3]);
  });
  it('opens all nine at half its HP, whether it was let pass or not', () => {
    const { b, r } = wed(), fox = b.units[3]; b.stage = 4; fox.hp = Math.ceil(fox.maxHp / 2) + 1; give(b, 'naguru_red'); playCard(b, 900, 3, r); expect([fox.phase, tailsOf(fox)]).toEqual([1, 9]);
  });
});

describe('のっぺらぼう: a face that tells nothing', () => {
  it('hides every move, and makes the same three in the same order', () => {
    for (let k = 0; k < 3; k++) { const { b, r } = foes('noppera', 'noppera'), seen: string[] = []; for (let i = 0; i < 6; i++) { expect(veiled(b.units[3])).toBe(true); expect(moveOf(b.units[4])!.name).toBe(moveOf(b.units[3])!.name); seen.push(moveOf(b.units[3])!.name); endTurn(b, r); } expect(seen).toEqual([...foeOf('noppera').moves, ...foeOf('noppera').moves].map((m) => m.name)); }
  });
  it('a stunned one hides nothing, and goes on where it was', () => { const { b, r } = foes('noppera'), u = b.units[3]; u.status.stun = 1; expect(veiled(u)).toBe(false); endTurn(b, r); expect(moveOf(u)!.name).toBe('背を向けて泣く'); });
});

describe('ogres, the wall, and how a battle begins', () => {
  it('there is a short line for the first look at everybody met above ground', () => {
    const met = new Set([...Object.values(ENCOUNTER).flatMap((e) => e.foes), ...Object.keys(RETINUE), ...Object.values(MUSTER).flatMap((m) => Object.values(m).flatMap((x) => [...x.soldiers, ...x.guard])), ...NAMED_FOES]);
    for (const id of met) { const line = signOf(id); expect(line, id).toBeTruthy(); expect(line!.length, id).toBeLessThanOrEqual(22); }
  });
  it('ogres outlast and outhit the people of their stage, without a trick, and are fewer', () => {
    for (const [ogre, people] of [['kooni', ['ashigaru', 'nobushi']], ['akaoni', ['aka_yari', 'nukenin']], ['gokusotsu', ['aka_kengou', 'hitokiri']]] as const) {
      for (const p of people) expect(WARRIORS[ogre].hp, ogre).toBeGreaterThan(WARRIORS[p].hp * 1.3);
      expect(foeOf(ogre).passive?.avenge).toBeUndefined();
    }
    expect([ENCOUNTER.kooni3, ENCOUNTER.akaoni1, ENCOUNTER.gokusotsu1].map((e) => e.foes.length)).toEqual([2, 2, 2]);
  });
  it('the wall halves the wounds of those behind it, not its own', () => {
    const { b, r } = foes('nurikabe', 'kogitsune', 'kogitsune'); for (const u of b.units) { u.status.evade = 0; u.block = 0; } give(b, 'naguru_red', 'naguru_red'); playCard(b, 900, 4, r); playCard(b, 901, 3, r); expect([lost(b, 4), lost(b, 3)]).toEqual([5, 10]);
  });
  it('every enemy begins with what it is about; no thief begins by running, nobody calls for help while all are standing', () => {
    for (const id of [...MOB_FOES, ...NAMED_FOES]) { const f = foeOf(id), at = opening(id); if (at < 0) continue; const m = f.moves[f.pattern[at]]; expect(m, id).toBeTruthy(); if (!f.phases) expect(['flee', 'call'].includes(m.effects[0].type), id).toBe(false); }
    const { b } = foes('akaoni', 'kogappa', 'nusubito'); expect(b.units.slice(3).map((u) => moveOf(u)!.name)).toEqual(['金棒を担ぐ', '水かけ', '懐を探る']);
  });
  it('the unique technique of a named enemy is their second move, and announced beforehand when it wounds', () => {
    for (const id of Object.keys(RETINUE)) { const { b, r } = foes(id, 'ashigaru'); const heavy = techniqueOf(b.units[3]).effects.some((e) => e.type === 'damage'); expect(brewing(b.units[3]), id).toBe(heavy); endTurn(b, r); expect(b.units[3].intent!.type, id).toBe('technique'); }
  });
});

describe('who beside the named wanders in, and what is won of those who leave', () => {
  const field = (): [GameState, string] => { const s = G.newGame('blue', 5), t = G.targetsOf(s, 'blue').find((x) => s.owner[x] === 'neutral' && G.guardOf(s, x))!; return [s, t]; };
  it('people without followers of their own are joined by those who suit the place, never by the splinters of a star', () => {
    for (const id of ['m_homura', 'hibiki', 'gojuu_e']) for (let seed = 1; seed < 9; seed++) {
      const s = G.newGame('blue', seed), t = G.territoriesOf(s, 'neutral').find((x) => G.guardOf(s, x))!; expect(RETINUE[id]).toBeUndefined();
      for (const w of G.holders(s, t)) delete s.warriors[w.id];
      s.warriors[id] = { id, defId: id, faction: 'neutral', homeFaction: 'red', level: 3, exp: 0, hp: 60, status: 'alive', territory: t, role: 'defense' };
      foundGarrison(s, t); const two = G.escortsOf(s, t).map((w) => w.defId); expect(two.length).toBe(2);
      expect(Object.values(ENCOUNTER).some((e) => e.tier === tierOf(s, t) && e.terrain.includes(TERRITORIES[t].terrain) && two.every((x) => e.foes.includes(x)))).toBe(true);
    }
  });
  const settle = (left: number, set: (s: GameState) => void = () => {}) => {
    const [s, t] = field(); set(s); G.startAttack(s, t, G.reserves(s, 'blue').slice(0, 3).map((w) => w.id)); const b = s.battle!, them = b.units.filter((u) => u.side === 'enemy'); s.relics = ['']; s.relics = [];
    them.forEach((u, i) => { u.state = 'down'; if (i < left) u.fled = true; else u.hp = 0; }); b.stances.winGold = 300; b.phase = 'won';
    const n = them.length; G.finishBattle(s); return { s, t, n, r: s.result!, ids: them.map((u) => u.warriorId!) };
  };
  it('experience and money shrink with everyone who left; the cards and the land are won all the same', () => {
    const all = settle(0), some = settle(1), none = settle(all.n), sum = (x: typeof all) => x.r.exp.reduce((n, e) => n + e.gained, 0);
    expect(all.r.fled).toBeUndefined(); expect(some.r.fled).toBe(1); expect(sum(some) / sum(all)).toBeCloseTo(1 - 1 / all.n, 1); expect(sum(none)).toBe(0);
    expect([all.r.gold > 0, some.r.gold / all.r.gold, none.r.gold]).toEqual([true, expect.closeTo(1 - 1 / all.n, 1), 0]);
    for (const x of [all, some, none]) { expect(x.r.cards.length).toBeGreaterThan(0); expect(x.s.owner[x.t]).toBe('blue'); for (const id of x.ids) expect(x.s.warriors[id]).toBeUndefined(); }
    expect(G.deserialize(G.serialize(some.s))).toEqual(some.s);
  });
  it('whoever falls to the fire of a companion counts as beaten', () => {
    const { b, r } = foes('onibi', 'onibi'); b.units[3].hp = 1; b.units[4].hp = 9; give(b, 'naguru_red'); playCard(b, 900, 3, r); expect([b.phase, b.units[4].fled]).toEqual(['won', undefined]);
  });
  it('a campaign from before keeps its wounds and gives each weasel a part', () => {
    const text = gunzipSync(Buffer.from(KEPT.find((x) => x.version === 22)!.save, 'base64')).toString(), was = JSON.parse(text) as GameState, s = G.deserialize(text)!; let ogres = 0;
    expect(Object.values(s.warriors).filter((w) => w.band === 'kaze' && w.territory).map((w) => w.defId).sort()).toEqual(expect.arrayContaining(['kama_ten', 'kama_yaku', 'kamaitachi']));
    for (const w of Object.values(s.warriors)) if (w.defId === 'kooni' && !was.battle!.units.some((u) => u.warriorId === w.id)) { ogres++; expect(w.hp - was.warriors[w.id].hp).toBe(18); expect(w.hp).toBeLessThanOrEqual(G.maxHpOf(w)); }
    expect(ogres).toBeGreaterThan(0);
  });
});
