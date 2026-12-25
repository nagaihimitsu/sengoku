import { describe, expect, it } from 'vitest';
import { CARDS } from '../src/data/cards';
import { capitalParams } from '../src/data/config';
import { BOSS_PARTY, WARRIORS } from '../src/data/warriors';
import { attemptCapture, captureChance, endTurn, leaderMod, playCard, techniqueCost, useTechnique } from '../src/engine/battle';
import { battle, give } from './helpers';

const total = (b: ReturnType<typeof battle>['b']) => b.draw.length + b.hand.length + b.discard.length;

describe('energy, draw and mana', () => {
  it.each([[0, 3, 5, 50], [1, 4, 6, 75], [2, 5, 7, 100]])('%i capitals: energy %i, draw %i, regeneration %i', (n, energy, draw, manaRegen) => {
    expect(capitalParams(n)).toEqual({ energy, draw, manaRegen });
    const { b } = battle({}, n);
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
    b.mana = 79; b.energy = 2;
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
    expect([b.energy, b.mana, b.hand.length]).toEqual([2, 80, 2]);
    expect(b.units[4].hp).toBe(hp - 11);
  });
  it('asks for a target instead of guessing when several are possible', () => {
    const { b, r } = battle();
    give(b, 'naguru_red');
    expect(playCard(b, 900, null, r)).toBeNull();
    expect(b.energy).toBe(3);
  });
  it('confirmed example cards keep their cost structure and mana cards stay rare', () => {
    expect(CARDS.kenbu).toMatchObject({ energy: 3, mana: 0 });
    expect(CARDS.ryouiki.energy).toBe(1);
    expect(CARDS.ryouiki.mana).toBeGreaterThanOrEqual(60);
    const all = Object.values(CARDS);
    expect(all.filter((c) => c.mana > 0).length / all.length).toBeLessThan(0.2);
  });
});

describe('damage, defence and evasion', () => {
  it('block absorbs damage first, piercing ignores it', () => {
    const { b, r } = battle();
    give(b, 'naguru_red', 'yoroidoshi');
    const t = b.units[3];
    t.block = 6;
    playCard(b, 900, 3, r);
    expect([t.maxHp - t.hp, t.block]).toEqual([4, 0]);
    t.block = 50;
    playCard(b, 901, 3, r);
    expect([t.maxHp - t.hp, t.block]).toEqual([14, 50]);
  });
  it('Defense lowers damage and Attack raises it', () => {
    const hit = (atk: number, def: number) => {
      const { b, r } = battle(); give(b, 'naguru_red');
      b.units.forEach((u) => { u.atk = atk; }); b.units[3].def = def;
      playCard(b, 900, 3, r); return b.units[3].maxHp - b.units[3].hp;
    };
    expect(hit(20, 0)).toBe(20);
    expect(hit(10, 25)).toBe(7);
  });
  it('Luck produces evasion, capped below certainty', () => {
    const { b, r } = battle();
    b.units[3].luck = 1000; b.units[3].hp = b.units[3].maxHp = 1e6;
    let dodged = 0;
    for (let i = 0; i < 400; i++) { give(b, 'naguru_red'); b.energy = 1; if (playCard(b, 900, 3, r)!.some((e) => e.type === 'dodge')) dodged++; }
    expect(dodged / 400).toBeGreaterThan(0.3);
    expect(dodged / 400).toBeLessThan(0.5);
  });
});

describe('techniques and leaders', () => {
  it('a technique spends shared mana but no energy or card', () => {
    const { b, r } = battle();
    const cost = techniqueCost(b, b.units[1]);
    useTechnique(b, 1, 3, r);
    expect([b.mana, b.energy, b.hand.length]).toEqual([100 - cost, 3, 5]);
    b.mana = cost - 1;
    expect(useTechnique(b, 1, 3, r)).toBeNull();
  });
  it('only the leader’s leader skill is active', () => {
    const u = (defId: string) => ({ warriorId: null, defId, level: 1 });
    const lead = battle({ allies: ['enjou', 'gondou', 'shizuku'].map(u) }).b;
    expect([leaderMod(lead, 'ally', 'damagePct'), leaderMod(lead, 'ally', 'guardPct')]).toEqual([20, 0]);
    const other = battle({ allies: ['gondou', 'enjou', 'shizuku'].map(u) }).b;
    expect([leaderMod(other, 'ally', 'damagePct'), leaderMod(other, 'ally', 'guardPct')]).toEqual([0, 15]);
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
