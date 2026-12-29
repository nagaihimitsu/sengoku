import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { ENCOUNTER, ENCOUNTERS, RETINUE } from '../src/data/encounters';
import { PROVISIONAL as P } from '../src/data/config';
import { foeOf, MOB_FOES, NAMED_FOES, opening } from '../src/data/foes';
import { MUSTER } from '../src/data/campaign';
import { signOf } from '../src/data/signs';
import { TERRITORIES } from '../src/data/territories';
import { WARRIORS } from '../src/data/warriors';
import { foundGarrison, tierOf } from '../src/engine/ai';
import { alive, brewing, endTurn, foresee, LEAVE, moveOf, playCard, techniqueOf, useItem, useTechnique } from '../src/engine/battle';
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

describe('ogres, the wall, and how a battle begins', () => {
  it('there is a short line for the first look at everybody met above ground', () => {
    const met = new Set([...ENCOUNTERS.flatMap((e) => e.foes), ...Object.keys(RETINUE), ...Object.values(MUSTER).flatMap((m) => Object.values(m).flatMap((x) => [...x.soldiers, ...x.guard])), ...NAMED_FOES]);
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
      expect(ENCOUNTERS.some((e) => e.tier === tierOf(s, t) && e.terrain.includes(TERRITORIES[t].terrain) && two.every((x) => e.foes.includes(x)))).toBe(true);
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
