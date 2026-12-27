import { describe, expect, it } from 'vitest';
import { CARDS } from '../src/data/cards';
import { CONFIRMED, PROVISIONAL as P, capitalParams } from '../src/data/config';
import { BOSS_PARTY, WARRIORS } from '../src/data/warriors';
import { attemptCapture, canPlay, captureChance, endTurn, leaderMod, playCard, techniqueCost, techniqueRefusal, useTechnique } from '../src/engine/battle';
import type { MajorId } from '../src/engine/types';
import { battle, give, worth } from './helpers';

const total = (b: ReturnType<typeof battle>['b']) => b.draw.length + b.hand.length + b.discard.length;

describe('energy, draw and mana', () => {
  it.each([[[], 3, 5, 50], [['red'], 4, 5, 50], [['blue'], 3, 7, 50], [['yellow'], 3, 5, 90], [['black'], 3, 5, 50], [['black', 'yellow', 'red'], 4, 5, 90]] as Array<[MajorId[], number, number, number]>)('capitals taken %j: energy %i, draw %i, regeneration %i', (taken, energy, draw, manaRegen) => {
    expect(capitalParams(taken)).toEqual({ energy, draw, manaRegen });
    const { b } = battle({}, taken);
    expect([b.energy, b.hand.length, b.mana]).toEqual([energy, draw, 100]);
  });
  it('refills energy, regenerates mana and clamps it to 100', () => {
    const { b, r } = battle();
    b.mana = 10; b.energy = 0;
    endTurn(b, r);
    expect([b.mana, b.energy, b.hand.length]).toEqual([60, 3, 5]);
    endTurn(b, r);
    expect(b.mana).toBe(100);
  });
});

describe('shared deck', () => {
  it('moves cards between one draw pile, hand and discard pile without losing any, reshuffling when empty', () => {
    const { b, r } = battle();
    expect(b.draw.length).toBe(6);
    for (const u of b.units) { u.hp = u.maxHp = 9999; }
    for (let i = 0; i < 6; i++) { endTurn(b, r); expect(total(b)).toBe(11); expect(b.hand.length).toBe(5); }
  });
  it('殴る costs 1 energy, deals 10 damage and is discarded', () => {
    const { b, r } = battle();
    give(b, 'naguru_red');
    const hp = b.units[3].hp;
    playCard(b, 900, 3, r);
    expect(b.units[3].hp).toBe(hp - 10);
    expect([b.energy, b.hand.length, b.discard.at(-1)!.id]).toEqual([2, 0, 'naguru_red']);
  });
  it('refuses a card when either resource is short, changing nothing', () => {
    const { b, r } = battle();
    give(b, 'ryouiki', 'kenbu');
    b.mana = CARDS.ryouiki.mana - 1; b.energy = 2;
    const before = JSON.stringify(b);
    expect(playCard(b, 900, null, r)).toBeNull();
    expect(playCard(b, 901, 3, r)).toBeNull();
    expect(JSON.stringify(b)).toBe(before);
  });
  it('2ドロー＆攻撃 spends both resources, draws 2 and attacks', () => {
    const { b, r } = battle();
    give(b, 'drawattack');
    const hp = b.units[4].hp;
    playCard(b, 900, 4, r);
    expect([b.energy, b.mana, b.hand.length]).toEqual([2, 100 - CARDS.drawattack.mana, 2]);
    expect(b.units[4].hp).toBe(hp - 11);
  });
  it('asks for a target instead of guessing when several are possible', () => {
    const { b, r } = battle();
    give(b, 'naguru_red');
    expect(playCard(b, 900, null, r)).toBeNull();
    expect(b.energy).toBe(3);
  });
  it('keeps mana small change: four cards ask for 20 to 30 of the 50 a turn brings, and no card for more than it brings', () => {
    expect(CARDS.kenbu).toMatchObject({ energy: 3, mana: 0 });
    const all = Object.values(CARDS), paid = all.filter((c) => c.mana > 0), mean = (l: typeof all) => l.reduce((n, c) => n + c.mana, 0) / l.length;
    expect(paid.length / all.length).toBeLessThan(0.25); expect(Math.max(...paid.map((c) => c.mana))).toBeLessThan(CONFIRMED.manaRegen);
    const usual = paid.filter((c) => c.rarity === 'common' || c.rarity === 'uncommon'); expect(4 * mean(usual)).toBeGreaterThan(20); expect(4 * mean(usual)).toBeLessThan(30);
    for (const s of ['sword', 'ninja', 'magic', 'gun', 'free'] as const) { // even the dearest four of the usual cards of a nation can be played in one turn
      expect(usual.filter((c) => c.school === s).map((c) => c.mana).sort((a, b) => b - a).slice(0, 4).reduce((a, b) => a + b, 0), s).toBeLessThanOrEqual(CONFIRMED.manaRegen);
    }
    const { b, r } = battle(); give(b, 'nagareya', 'kagenui', 'ishin', 'anki', 'l_kaibyaku'); b.mana = 45; // a hand the user could not play: every card of it can be chosen now
    expect(b.hand.every((c) => canPlay(b, c))).toBe(true); for (const uid of [900, 902, 903, 901]) expect(playCard(b, uid, uid === 901 ? 3 : null, r), String(uid)).not.toBeNull();
  });
});

describe('damage', () => {
  it('block absorbs damage first, piercing ignores it', () => {
    const { b, r } = battle();
    give(b, 'naguru_red', 'yoroidoshi');
    const t = b.units[3];
    t.block = 6;
    playCard(b, 900, 3, r);
    expect([t.maxHp - t.hp, t.block]).toEqual([4, 0]);
    t.block = 50;
    playCard(b, 901, 3, r);
    expect([t.maxHp - t.hp, t.block]).toEqual([4 + worth('yoroidoshi'), 50]);
  });
});

describe('techniques and leaders', () => {
  it('a technique spends shared mana but no energy or card', () => {
    const { b, r } = battle();
    const cost = techniqueCost(b, b.units[1]);
    useTechnique(b, 1, 3, r);
    expect([b.mana, b.energy, b.hand.length]).toEqual([100 - cost, 3, 5]);
    b.mana = techniqueCost(b, b.units[2]) - 1;
    expect(techniqueRefusal(b, b.units[2])).toMatch('霊力');
    expect(useTechnique(b, 2, 3, r)).toBeNull();
  });
  it('everybody has their technique once in a battle, however much mana is left and however long it lasts', () => {
    const { b, r } = battle(); for (const u of b.units) u.hp = u.maxHp = 9999;
    expect(useTechnique(b, 1, 3, r)).not.toBeNull();
    for (let i = 0; i < 6; i++) { b.mana = 100; expect(techniqueRefusal(b, b.units[1])).toMatch('一戦に一度'); expect(useTechnique(b, 1, 3, r)).toBeNull(); endTurn(b, r); }
    b.freeTech = 3; expect(useTechnique(b, 1, 3, r)).toBeNull();
    b.freeTech = 0; b.mana = 100; expect(useTechnique(b, 0, 3, r)).not.toBeNull(); // the others still have theirs
    expect(useTechnique(battle().b, 1, 3, r)).not.toBeNull(); // and the next battle starts afresh
  });
  it('enemy warriors use theirs again and again: it is what makes them who they are', () => {
    const u = (defId: string) => ({ warriorId: null, defId, level: 1 });
    const { b, r } = battle({ enemies: ['akane', 'tsubame', 'isogai'].map(u) }); for (const x of b.units) x.hp = x.maxHp = 9999;
    const used: number[] = []; for (let i = 0; i < 4 * (P.enemyTechniqueEvery + 1); i++) for (const e of endTurn(b, r)!) if (e.type === 'technique') used.push(e.from!);
    for (const i of [3, 4, 5]) expect(used.filter((x) => x === i).length).toBeGreaterThanOrEqual(3);
  });
  it('only the leader’s leader skill is active', () => {
    const u = (defId: string) => ({ warriorId: null, defId, level: 1 });
    const lead = battle({ allies: ['enjou', 'gondou', 'shizuku'].map(u) }).b;
    expect([leaderMod(lead, 'ally', 'might'), leaderMod(lead, 'ally', 'armor')]).toEqual([2, 0]);
    const other = battle({ allies: ['gondou', 'enjou', 'shizuku'].map(u) }).b;
    expect([leaderMod(other, 'ally', 'might'), leaderMod(other, 'ally', 'armor')]).toEqual([0, 2]);
  });
  it('named warriors all have distinct techniques and leader skills', () => {
    const w = Object.values(WARRIORS).filter((d) => !d.mob && !d.recruit && !BOSS_PARTY.includes(d.id));
    for (const key of [(d: typeof w[0]) => d.technique.name, (d: typeof w[0]) => JSON.stringify(d.technique.effects), (d: typeof w[0]) => d.leaderSkill.name, (d: typeof w[0]) => JSON.stringify(d.leaderSkill.mods)]) {
      expect(new Set(w.map(key)).size).toBe(w.length);
    }
  });
});

describe('capture and battle end', () => {
  it('follows the HP table', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(captureChance)).toEqual([100, 90, 80, 70, 60, 50, 40, 30, 20, 10]);
    expect([captureChance(11), captureChance(0)]).toEqual([0, 0]);
  });
  it('captures at 1 HP, once per turn, and never an immune enemy', () => {
    const { b, r } = battle();
    b.units[3].hp = b.units[4].hp = b.units[5].hp = 1;
    expect(attemptCapture(b, 3, r)).toBeNull(); // ashigaru are immune
    attemptCapture(b, 4, r);
    expect(b.units[4].state).toBe('captured');
    expect(attemptCapture(b, 5, r)).toBeNull();
  });
  it('is won when no enemy stands and lost when no ally stands', () => {
    const w = battle();
    w.b.units.filter((u) => u.side === 'enemy').forEach((u) => { u.hp = 1; });
    give(w.b, 'nagiharai');
    playCard(w.b, 900, null, w.r);
    expect(w.b.phase).toBe('won');
    const l = battle();
    l.b.units.filter((u) => u.side === 'ally').forEach((u) => { u.hp = 1; u.block = 0; });
    for (let i = 0; i < 20 && l.b.phase === 'player'; i++) endTurn(l.b, l.r);
    expect(l.b.phase).toBe('lost');
  });
});
