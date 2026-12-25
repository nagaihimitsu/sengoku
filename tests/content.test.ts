import { describe, expect, it } from 'vitest';
import { CARDS, isX, POOL, STARTING_DECK } from '../src/data/cards';
import { ENCOUNTER, ENCOUNTERS, RETINUE } from '../src/data/encounters';
import { foeOf, MOB_FOES, NAMED_FOES } from '../src/data/foes';
import { RELICS } from '../src/data/relics';
import { SITE_EVENTS } from '../src/data/sites';
import { TERRITORIES } from '../src/data/territories';
import { cardTags, describeEffect, describeEffects, describeLeader, describeRelic, PASSIVE_TEXT } from '../src/data/text';
import { BOSS_PARTY, RECRUIT_IDS, WARRIORS } from '../src/data/warriors';
import { alive, createBattle, needsTarget, playCard, useTechnique } from '../src/engine/battle';
import type { SiteFx } from '../src/engine/types';
import { hasPicture } from '../src/ui/art';
import { capitalParams } from '../src/data/config';
import { botBattle } from './bot';
import { battle, give } from './helpers';

const relics = Object.values(RELICS), within = (n: number, lo: number, hi: number) => { expect(n).toBeGreaterThanOrEqual(lo); expect(n).toBeLessThanOrEqual(hi); };
const distinct = (l: unknown[]) => expect(new Set(l.map((x) => JSON.stringify(x))).size).toBe(l.length);
const BROKEN = /undefined|NaN|効果なし|null/;

describe('amount and variety of content', () => {
  it('meets the targets of the design', () => {
    within(POOL.length, 75, 100); within(relics.length, 60, 80); within(SITE_EVENTS.length, 30, 50); within(RECRUIT_IDS.length, 20, 30); within(ENCOUNTERS.length, 30, 40);
    expect(Object.values(WARRIORS).filter((w) => !w.mob && !w.recruit && w.capturable).length).toBeGreaterThanOrEqual(15);
  });
  it('has no two cards, relics or encounters that are the same thing under another name', () => {
    distinct(POOL.map((c) => c.name)); distinct(relics.map((r) => r.name)); distinct(ENCOUNTERS.map((e) => e.name));
    distinct(POOL.map((c) => [c.effect, c.energy, c.mana, c.blood, c.once, c.keep])); distinct(relics.map((r) => [r.mods, r.perks])); distinct(ENCOUNTERS.map((e) => [...e.foes].sort()));
  });
  it('spreads the cards over five schools, each with every rarity', () => {
    for (const school of ['sword', 'ninja', 'magic', 'war', 'tactics']) for (const rarity of ['common', 'uncommon', 'rare']) expect(POOL.filter((c) => c.school === school && c.rarity === rarity).length, `${school} ${rarity}`).toBeGreaterThanOrEqual(3);
  });
  it('keeps recruits ordinary: weaker than the average named warrior, yet each with a technique of their own', () => {
    const sum = (id: string) => { const s = WARRIORS[id].base; return s.hp / 5 + s.atk + s.def + s.luck; };
    const named = Object.values(WARRIORS).filter((w) => !w.mob && !w.recruit && !BOSS_PARTY.includes(w.id)).map((w) => sum(w.id)), avg = named.reduce((a, b) => a + b, 0) / named.length;
    for (const id of RECRUIT_IDS) expect(sum(id), id).toBeLessThan(avg);
    distinct(RECRUIT_IDS.map((id) => WARRIORS[id].technique.effects));
  });
});

describe('every card', () => {
  it.each(Object.values(CARDS).map((c) => [c.name, c] as const))('%s has a picture, a clear text and does something', (_, c) => {
    expect(hasPicture(c)).toBe(true);
    const text = describeEffect(c.effect);
    expect(text).not.toMatch(BROKEN); expect(text.length).toBeLessThan(48);
    cardTags(c).forEach(([, why]) => expect(why).not.toMatch(BROKEN));
    const { b, r } = battle();
    give(b, c.id, 'naguru', 'naguru'); b.energy = 6; b.mana = 100; b.discard = [{ uid: 1, id: 'inazuma' }];
    for (const u of b.units) { u.hp = Math.round(u.maxHp * 0.6); u.block = 5; u.status.poison = 2; u.status.vuln = 1; u.status.doom = 3; }
    const before = JSON.stringify(b.units), had = { energy: b.energy, mana: b.mana };
    const need = needsTarget([c.effect]);
    const ev = playCard(b, 900, need === 'enemy' ? 4 : need === 'ally' ? 1 : null, r);
    expect(ev).not.toBeNull();
    expect(b.hand.some((x) => x.uid === 900)).toBe(false);
    expect((c.once ? b.exhausted : b.discard).some((x) => x.uid === 900)).toBe(c.rarity !== 'token');
    if (!isX(c) && c.effect.type !== 'energy' && c.effect.type !== 'mana') expect([b.energy, b.mana]).toEqual([had.energy - c.energy, had.mana - c.mana]);
    if (['damage', 'block', 'heal', 'status', 'amplify', 'fortify', 'strip', 'burst', 'cleanse'].includes(c.effect.type)) expect(JSON.stringify(b.units)).not.toBe(before);
    if (c.effect.type === 'stance') expect(Object.keys(b.stances)).toEqual([c.effect.mod]);
  });
});

describe('every relic', () => {
  it('is described, and drawbacks belong to the treasures', () => {
    for (const x of relics) expect(describeRelic(x), x.name).not.toMatch(BROKEN);
    const bad = ['startCurse']; // negative numbers or a curse
    const harmful = (x: typeof relics[0]) => Object.entries({ ...x.mods, ...x.perks }).some(([k, n]) => n! < 0 || bad.includes(k));
    expect(relics.filter((x) => x.rarity === 'treasure').every(harmful)).toBe(true);
    expect(relics.filter((x) => ['common', 'uncommon', 'shop'].includes(x.rarity)).some(harmful)).toBe(false);
  });
  it('can be obtained: unique ones from exactly one story', () => {
    const flat = (l: SiteFx[]): SiteFx[] => l.flatMap((x) => (x.t === 'fight' ? [x, ...flat(x.win), ...flat(x.lose)] : [x]));
    const given = SITE_EVENTS.map((e) => new Set(flat(Object.values(e.nodes).flatMap((n) => n.options.flatMap((o) => o.outcomes.flatMap((q) => q.fx)))).flatMap((x) => (x.t === 'relic' ? [x.id] : []))));
    for (const x of relics.filter((y) => y.rarity === 'unique')) expect(given.filter((g) => g.has(x.id)).length, x.name).toBe(1);
  });
  it.each(relics.map((x) => [x.name, x] as const))('%s works through a whole battle', (_, x) => {
    const u = (defId: string) => ({ warriorId: null, defId, level: 3 }), rng = { rng: 11 };
    const { battle: b } = createBattle({ kind: 'offense', attacker: 'blue', defender: 'neutral', territory: null, terrain: 'plain', deck: [...STARTING_DECK, 'houroku', 'fukiya', 'juso', 'kirisaki', 'kabutowari', 'renzan'], params: capitalParams(0),
      allies: ['kaidou', 'isogai', 'shizuku'].map(u), enemies: ENCOUNTER.kooni3.foes.map(u), land: { ally: { ...x.mods }, enemy: {} } }, rng);
    botBattle(b, rng);
    expect(['won', 'lost']).toContain(b.phase);
    for (const v of b.units) expect(Number.isFinite(v.hp) && v.hp >= 0 && v.hp <= v.maxHp).toBe(true);
  });
});

describe('every enemy and encounter', () => {
  it('has readable moves that follow a valid pattern, and advice', () => {
    for (const id of [...MOB_FOES, ...NAMED_FOES]) {
      const f = foeOf(id);
      expect(WARRIORS[id], id).toBeTruthy(); expect(f.tip.length, id).toBeGreaterThan(5); expect(f.moves.length, id).toBeGreaterThanOrEqual(2);
      expect(f.pattern.every((i) => f.moves[i]), id).toBe(true); expect(new Set(f.pattern).size, `${id} uses every move`).toBe(f.moves.length);
      for (const m of f.moves) { expect(m.name).not.toBe(''); m.effects.forEach((e) => expect(describeEffect(e, undefined, 'enemy')).not.toMatch(BROKEN)); }
      for (const [k, n] of Object.entries(f.passive ?? {})) expect(PASSIVE_TEXT[k as keyof typeof PASSIVE_TEXT].text(n!)).not.toMatch(BROKEN);
    }
    distinct(MOB_FOES.map((id) => foeOf(id).moves));
  });
  it('gives every named warrior outside the nations a retinue, and every kind of land its encounters', () => {
    for (const [id, two] of Object.entries(RETINUE)) [id, ...two].forEach((x) => expect(WARRIORS[x], x).toBeTruthy());
    const lands = new Set(Object.values(TERRITORIES).map((t) => t.terrain));
    for (const l of lands) for (const tier of [1, 2, 3]) expect(ENCOUNTERS.filter((e) => e.tier === tier && e.terrain.includes(l)).length, `${l} ${tier}`).toBeGreaterThan(0);
    for (const e of ENCOUNTERS) { e.foes.forEach((x) => expect(MOB_FOES).toContain(x)); expect(e.tip.length).toBeGreaterThan(5); }
  });
  it.each([...ENCOUNTERS.map((e) => [e.name, e.foes] as const), ...Object.entries(RETINUE).map(([k, two]) => [WARRIORS[k].name, [k, ...two]] as const)])('%s can be fought to an end', (_, foes) => {
    const u = (defId: string, level: number) => ({ warriorId: null, defId, level });
    for (let seed = 1; seed <= 3; seed++) {
      const { battle: b } = createBattle({ kind: 'offense', attacker: 'blue', defender: 'neutral', territory: null, terrain: 'plain', deck: [...STARTING_DECK, 'renzan', 'oodate', 'hiya', 'reifu'], params: capitalParams(1), allies: ['kaidou', 'isogai', 'shizuku'].map((d) => u(d, 6)), enemies: foes.map((d) => u(d, 4)) }, { rng: seed });
      botBattle(b, { rng: seed });
      expect(['won', 'lost']).toContain(b.phase); expect(b.turn).toBeLessThan(40);
    }
  });
});

describe('every warrior', () => {
  it('has a described and working technique and leader skill', () => {
    for (const w of Object.values(WARRIORS)) {
      expect(describeEffects(w.technique.effects), w.id).not.toMatch(BROKEN);
      expect(describeLeader(w.leaderSkill), w.id).not.toMatch(/undefined|NaN/);
      if (w.mob) continue;
      const { b, r } = battle({ allies: [w.id, 'isogai', 'shizuku'].map((defId) => ({ warriorId: null, defId, level: 1 })) });
      b.units.forEach((u) => { u.hp = Math.ceil(u.maxHp / 2); });
      const need = needsTarget(w.technique.effects), left = b.mana;
      expect(useTechnique(b, 0, need === 'enemy' ? 4 : need === 'ally' ? 1 : null, r), w.id).not.toBeNull();
      if (w.technique.mana) expect(b.mana, w.id).toBeLessThan(left); // only the heavenly host acts for free
      expect(alive(b, 'ally').length).toBe(3);
    }
  });
});
