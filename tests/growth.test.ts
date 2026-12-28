import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CARDS, startingDeck } from '../src/data/cards';
import { capitalParams, expToNext, PROVISIONAL as P } from '../src/data/config';
import { GROWTH, growthHp, ladder, maxLevel, mustChoose, techniqueAt, traitsAt } from '../src/data/growth';
import { describeEffects, describeLeader, PART_NAME, PASSIVE_TEXT } from '../src/data/text';
import { FAMED_IDS, FOLK_IDS, ROSTER_IDS, WARRIORS } from '../src/data/warriors';
import { alive, attackPreview, cardDamage, createBattle, endTurn, foresee, leaderMod, maxHpAt, playCard, techniqueCost, techniqueDamage, useTechnique, type Part, type UnitSeed } from '../src/engine/battle';
import { oldMaxHp } from '../src/engine/legacy';
import * as G from '../src/engine/strategy';
import type { GameState } from '../src/engine/types';
import { botBattle } from './bot';
import { battle, give } from './helpers';

type B = ReturnType<typeof battle>['b'];
const lost = (b: B, i: number) => b.units[i].maxHp - b.units[i].hp;
const party = (...ids: Array<string | [string, number, number?]>): UnitSeed[] => ids.map((x) => (typeof x === 'string' ? { warriorId: null, defId: x, level: 1 } : { warriorId: null, defId: x[0], level: x[1], path: x[2] }));
const BROKEN = /undefined|NaN|\[object/;

describe('damage is what the card says', () => {
  it('nobody has attack, defence or luck, neither in the data nor in a battle', () => {
    const { b } = battle();
    for (const x of [...Object.values(WARRIORS), ...b.units]) for (const k of ['atk', 'def', 'luck', 'base', 'attack', 'defense']) expect(k in x, k).toBe(false);
    for (const f of ['src/engine/battle.ts', 'src/engine/strategy.ts', 'src/data/warriors.ts']) expect(readFileSync(f, 'utf8')).not.toMatch(/\.(atk|def|luck)\b/);
  });
  it('no habit speaks of a hidden attack value', () => {
    for (const p of Object.values(PASSIVE_TEXT)) expect(p.text(3), p.name).not.toMatch(/攻撃[+-]|攻撃力|防御力/);
    const { b } = battle({ enemies: party('ashigaru', 'ashigaru', 'ashigaru') }); b.units.slice(3).forEach((u) => { u.intent = { type: 'move', move: 0, target: 0 }; });
    const three = attackPreview(b, b.units[3]); b.units[5].state = 'down'; expect(three - attackPreview(b, b.units[3])).toBe(1); // 群れ is a plain +1 for each friend
  });
  it('a card deals its number whoever leads and whatever their level', () => {
    for (const lead of [...ROSTER_IDS, ...FOLK_IDS]) for (const level of [1, maxLevel(lead)]) {
      const { b, r } = battle({ allies: party([lead, level], 'isogai', 'shizuku'), enemies: party('ashigaru', 'ishikura_g', 'kogetsu') });
      b.units.forEach((u) => { u.leader = false; u.mods = {}; u.hp = u.maxHp; b.kenki = 0; for (const k in u.status) u.status[k as keyof typeof u.status] = 0; }); // leader skills and traits are explicit modifiers and tested elsewhere
      give(b, 'naguru_red'); playCard(b, 900, 5, r); expect(lost(b, 5), `${lead} ${level}`).toBe(10);
    }
  });
  it('every attack card with a plain number deals exactly that number', () => {
    for (const c of Object.values(CARDS)) {
      const e = c.effect;
      if (e.type !== 'damage' || e.per || e.when || e.first || c.unplayable || e.spare || e.flurry || e.splash || c.plus?.type === 'damage' || c.id === 't_shuriken') continue;
      const { b, r } = battle({ allies: party('suishaya', 'isogai', 'shizuku') }); b.units.forEach((u) => { u.hp = u.maxHp = 500; u.block = 0; }); b.purse = 9999; b.energy = 5; b.ammo = 6;
      give(b, c.id); playCard(b, 900, e.target === 'one' ? 3 : null, r); while (b.choice) b.choice = null;
      const dealt = [3, 4, 5].map((i) => lost(b, i)), hits = e.hits ?? 1;
      if (e.target === 'one') expect(dealt[0], c.name).toBe(e.value * hits);
      if (e.target === 'all') expect(dealt, c.name).toEqual([1, 1, 1].map(() => e.value * hits));
      if (e.target === 'random') expect(dealt[0] + dealt[1] + dealt[2], c.name).toBe(e.value * hits);
    }
  });
  it('bonuses are plain sums with a reason for each step, and the shown number is the dealt one', () => {
    const { b, r } = battle({ allies: party(['enjou', 3], 'kurogane_d', 'shizuku') }, [], true); b.kenki = 2; b.units[0].status.power = 2;
    const parts: Part[] = [], n = cardDamage(b, 10, CARDS.naguru_red, null, parts);
    const flat = parts.filter((p) => p.add).reduce((k, p) => k + p.add!, 10), mult = parts.filter((p) => p.mul).reduce((k, p) => k * p.mul!, 1);
    expect(n).toBe(Math.round(flat * mult)); expect(parts.map((p) => p.key)).toEqual(['might', 'firstAttack', 'kenki', 'power']);
    for (const p of parts) expect(PART_NAME[p.key]).toBeTruthy();
    b.units[3].block = 0; b.units[3].hp = b.units[3].maxHp = 500; give(b, 'naguru_red'); playCard(b, 900, 3, r); expect(lost(b, 3)).toBe(n);
  });
  it('cards are wielded by the leader, techniques by their owner', () => {
    const { b } = battle(); b.units[1].status.weak = 2; expect(cardDamage(b, 20)).toBe(20); expect(techniqueDamage(b, b.units[1], 20)).toBe(15);
    b.units[0].status.weak = 2; expect(cardDamage(b, 20)).toBe(15); expect(techniqueDamage(b, b.units[2], 20)).toBe(20);
    b.units[0].state = 'down'; expect(cardDamage(b, 20)).toBe(15); // the next one takes over, weakened as well
  });
  it('an enemy deals the number it announces', () => {
    for (const id of ['nobushi', 'nurikabe', 'kaidou', 'shuten', 'tenma']) for (let t = 0; t < 4; t++) {
      const { b, r } = battle({ enemies: party([id, 6]) }); b.units.forEach((u) => { u.block = 0; u.hp = u.maxHp = 900; });
      for (let i = 0; i < t; i++) endTurn(b, r);
      b.units.slice(0, 3).forEach((u) => { u.block = 0; u.status = { ...u.status, bleed: 0, poison: 0, doom: 0 }; });
      const u = b.units[3], it = u.intent!, shown = attackPreview(b, u), at = it.target, ev = endTurn(b, r)!;
      if (it.type === 'move' && shown > 0) for (const e of ev.filter((e) => e.type === 'attack' && e.from === 3 && (at === undefined || e.to === at))) expect((e.amount ?? 0) + (e.blocked ?? 0), id).toBe(shown);
    }
  });
  it('foretells what a card or technique will do to a target without touching the battle', () => {
    const { b, r } = battle(); b.units[4].block = 4; b.units[4].status.vuln = 1; give(b, 'nidan', 'kabutowari'); b.energy = 9;
    const before = JSON.stringify(b), f = foresee(b, { uid: 900 }, 4)!; expect(JSON.stringify(b)).toBe(before);
    playCard(b, 900, 4, r); expect(f).toEqual({ loss: lost(b, 4), blocked: 4, down: false });
    b.units[3].hp = 3; expect(foresee(b, { uid: 901 }, 3)!.down).toBe(true); expect(foresee(b, { unit: 0 }, 3)).not.toBeUndefined();
  });
});

describe('会心 and other promises instead of luck', () => {
  it('the gauge fills with attack cards only and doubles exactly one', () => {
    const { b, r } = battle({ land: { ally: { critGauge: 5 }, enemy: {} } }); b.energy = 9; b.units[3].hp = b.units[3].maxHp = 500; give(b, 'naguru_red', 'mamoru_red', 'naguru_red', 'naguru_red', 'naguru_red');
    playCard(b, 900, 3, r); playCard(b, 901, null, r); expect(b.crit).toBe(5); playCard(b, 902, 3, r); expect([b.crit, lost(b, 3)]).toEqual([10, 20]);
    expect(cardDamage(b, 10, CARDS.naguru_red)).toBe(20); playCard(b, 903, 3, r); expect([b.crit, lost(b, 3)]).toEqual([5, 40]); playCard(b, 904, 3, r); expect(lost(b, 3)).toBe(50);
  });
  it('nothing dodges or strikes harder by chance', () => {
    for (let seed = 1; seed < 60; seed++) { const { b } = battle(); give(b, 'naguru_red'); b.units[3].block = 0; playCard(b, 900, 3, { rng: seed * 7919 }); expect(lost(b, 3)).toBe(10); }
  });
});

describe('the road of a warrior', () => {
  const roads = Object.entries(GROWTH);
  it('everyone who can serve has one, and no two are the same', () => {
    expect(Object.keys(GROWTH).sort()).toEqual([...ROSTER_IDS, ...FOLK_IDS, ...FAMED_IDS].sort());
    const whole = roads.map(([, g]) => JSON.stringify([g.trait.mods, g.up.mods, g.paths?.map((p) => p.mods), g.rider, g.peak?.mods])); expect(new Set(whole).size).toBe(whole.length);
    const named = roads.filter(([, g]) => g.paths); expect(new Set(named.map(([, g]) => JSON.stringify(g.peak!.mods))).size).toBeGreaterThan(named.length * 0.8);
  });
  it('is described in full, and the stronger form is really stronger', () => {
    for (const [id, g] of roads) {
      for (const t of [g.trait, g.up, ...(g.paths ?? []), ...(g.peak ? [g.peak] : [])]) { expect(t.name).not.toBe(''); expect(describeLeader(t), id).not.toMatch(BROKEN); }
      expect(describeEffects(techniqueAt(id, 7).effects), id).not.toMatch(BROKEN);
      const sum = (m: object) => Object.values(m).reduce((n, v) => n + v, 0); expect(sum(g.up.mods), id).toBeGreaterThan(sum(g.trait.mods));
      for (const k of Object.keys(g.trait.mods)) expect(k in g.up.mods, id).toBe(true);
      expect(JSON.stringify(techniqueAt(id, 7))).not.toBe(JSON.stringify(techniqueAt(id, 6))); expect(techniqueAt(id, 7).mana, id).toBeGreaterThanOrEqual(10);
      expect(ladder(id).map((r) => r.level)).toEqual(g.paths ? [1, 3, 5, 7, 10] : [1, 4, 7]);
    }
  });
  it('gives abilities at the milestones and only maximum HP in between', () => {
    const names = (lv: number, path?: number) => traitsAt('enjou', lv, path).map((t) => describeLeader(t));
    expect([1, 2, 3, 4].map((l) => names(l).length)).toEqual([1, 1, 1, 1]); expect(names(1)).toEqual(names(2)); expect(names(3)).not.toEqual(names(2));
    expect(names(5)).toEqual(names(3)); // the path has to be chosen first
    expect([names(5, 0).length, names(9, 1).length, names(10, 1).length]).toEqual([2, 2, 3]); expect(names(5, 0)).not.toEqual(names(5, 1));
    for (let l = 1; l < 10; l++) expect(maxHpAt('enjou', l + 1) - maxHpAt('enjou', l)).toBe(growthHp('enjou'));
  });
  it.each(roads.map(([id]) => [WARRIORS[id].name, id] as const))('%s fights at every stage', (_, id) => {
    for (const [level, path] of [[1, undefined], [5, 0], [maxLevel(id), 1]] as const) {
      const rng = { rng: 11 + level }, { battle: b } = createBattle({ kind: 'offense', attacker: 'blue', defender: 'neutral', territory: null, terrain: 'plain', deck: [...startingDeck('yellow'), 'shikomibari', 'hishiki', 'renzan', 'juso', 'reifu', 'tezuma'], params: capitalParams(), allies: party([id, level, path], 'isogai', 'shizuku'), enemies: party('nobushi', 'kooni', 'kogitsune') }, rng);
      botBattle(b, rng, 30);
      for (const u of b.units) expect(Number.isFinite(u.hp) && u.hp >= 0 && u.hp <= u.maxHp && Number.isInteger(u.hp), id).toBe(true);
      expect(Number.isInteger(b.mana) && b.mana >= 0 && b.mana <= 100 && b.crit <= P.critFull).toBe(true);
    }
  });
});

describe('traits in battle', () => {
  it('work for the party while their bearer stands, whoever leads', () => {
    const { b } = battle({ allies: party('kaidou', ['kurogane_d', 5, 0], 'shizuku') }, [], true); expect(leaderMod(b, 'ally', 'might')).toBe(1); // 独眼竜's own leader skill is not active
    b.units[1].state = 'down'; expect(leaderMod(b, 'ally', 'might')).toBe(0);
  });
  it('enemies have habits instead, so the same person is not stronger twice', () => { for (const u of battle({}, [], true).b.units.slice(3)) expect(u.mods).toEqual({}); });
  const lone = (id: string, level: number, path?: number) => { const x = battle({ allies: party('hiiragi', [id, level, path], 'suishaya'), enemies: party('nobushi', 'nobushi', 'nobushi') }, [], true); x.b.units[0].mods = {}; x.b.units[2].mods = {}; x.b.units.forEach((u) => { u.hp = 300; u.maxHp = 400; u.block = 0; }); x.b.energy = 9; return x; };
  it.each([
    ['大盾 shields its bearer alone', 'gondou', 3, (x) => { endTurn(x.b, x.r); expect(x.b.units[1].block).toBeGreaterThan(0); expect(x.b.units[0].block).toBe(0); }],
    ['倹約 pays after a win', 'suishaya', 1, (x) => expect(leaderMod(x.b, 'ally', 'winGold')).toBe(60)],
    ['鉄の身 softens blows on its bearer', 'kurogane_d', 3, (x) => { x.b.units.slice(4).forEach((u) => { u.state = 'down'; }); x.b.units[3].intent = { type: 'move', move: 0, target: 1 }; const n = attackPreview(x.b, x.b.units[3]); x.b.units[3].intent = { type: 'move', move: 0, target: 0 }; expect(attackPreview(x.b, x.b.units[3]) - n).toBe(4); }],
    ['水月 covers the party with every card that is no attack', 'kogetsu', 1, (x) => { give(x.b, 'shakyou'); playCard(x.b, 900, null, x.r); expect(x.b.units[2].block).toBe(1); }],
    ['神算鬼謀 makes the first such card cheaper, once a turn', 'isogai', 1, (x) => { x.b.units[1].mods = { skillCheap: 1 }; give(x.b, 'mamoru_red', 'mamoru_red'); playCard(x.b, 900, 1, x.r); expect(x.b.energy).toBe(9); playCard(x.b, 901, 1, x.r); expect(x.b.energy).toBe(8); }],
    ['国崩しの匠 makes the first heavy card cheaper', 'r_tetsu', 10, (x) => { give(x.b, 'kabutowari'); const c = CARDS.kabutowari.energy; playCard(x.b, 900, 3, x.r); expect(9 - x.b.energy).toBe(c - 1); }],
    ['天狗の睨み marks the strongest enemy on the first attack of a turn', 'tengu', 3, (x) => { x.b.units[4].hp = 390; give(x.b, 'naguru_red', 'naguru_red'); playCard(x.b, 900, 3, x.r); playCard(x.b, 901, 3, x.r); expect([x.b.units[4].status.vuln, x.b.units[4].status.weak, x.b.units[3].status.vuln]).toEqual([1, 1, 0]); }],
    ['毒華絢爛 keeps poison from fading', 'isogai', 1, (x) => { x.b.units[1].mods = { poisonKeep: 1 }; x.b.units[3].status.poison = 5; endTurn(x.b, x.r); expect(x.b.units[3].status.poison).toBeGreaterThanOrEqual(5); }],
    ['修羅の剣 keeps bleeding open', 'tsuji', 10, (x) => { x.b.units[3].status.bleed = 8; endTurn(x.b, x.r); expect(x.b.units[3].status.bleed).toBe(8); }],
    ['式寄せ covers the party when a familiar comes', 'kohaku', 5, (x) => { x.b.units[1].mods = { summonBlock: 3 }; give(x.b, 'hishiki'); playCard(x.b, 900, null, x.r); expect(x.b.units[0].block).toBe(3); }],
    ['値切り takes ten mana off techniques', 'suishaya', 5, (x) => { const u = x.b.units[0], n = techniqueCost(x.b, u); x.b.units[1].mods = { techCost: 10 }; expect(n - techniqueCost(x.b, u)).toBe(10); }],
  ] as Array<[string, string, number, (x: ReturnType<typeof lone>) => void]>)('%s', (_, id, level, check) => check(lone(id, level)));
  it('a grown technique does more, or costs less', () => {
    const at = (id: string, level: number) => { const { b, r } = battle({ allies: party([id, level], 'isogai', 'shizuku') }); return { b, r, cost: techniqueCost(b, b.units[0]) }; };
    expect(at('raizan', 6).cost - at('raizan', 7).cost).toBeGreaterThanOrEqual(10);
    const x = at('kaidou', 7), y = at('kaidou', 6); useTechnique(x.b, 0, 3, x.r); useTechnique(y.b, 0, 3, y.r); expect([x.b.units[5].status.weak, y.b.units[5].status.weak]).toEqual([2, 0]);
  });
});

describe('rising', () => {
  const game = () => G.newGame('blue', 5);
  it('ends at the last level: ten for the named, seven for the others', () => {
    const s = game(), w = s.warriors.isogai, r = Object.values(s.warriors).find((x) => x.defId === 'ashigaru' && x.faction === 'blue')!;
    G.gainExp(w, 1e6, s); G.gainExp(r, 1e6, s); expect([w.level, w.exp, r.level, r.exp]).toEqual([10, 0, 7, 0]); expect(s.promotions.map((p) => p.to)).toEqual([10, 7]);
    expect(G.gainExp(w, 1e6, s)).toBe(0); expect(w.exp).toBe(0);
  });
  it('raises maximum HP without healing, and never beyond it', () => {
    const s = game(), w = s.warriors.isogai; w.hp = 5; const max = G.maxHpOf(w); G.gainExp(w, expToNext(w.level), s);
    expect(G.maxHpOf(w) - max).toBe(growthHp('isogai')); expect(w.hp).toBe(5 + growthHp('isogai')); expect(w.hp).toBeLessThan(G.maxHpOf(w) / 2);
    for (let i = 0; i < 12; i++) { G.gainExp(w, 400, s); expect(w.hp).toBeLessThanOrEqual(G.maxHpOf(w)); }
  });
  it('one of two paths is taken once, by the player’s own, from level five', () => {
    const s = game(), w = s.warriors.isogai; expect(G.choosePath(s, w.id, 0)).toBe(false); w.level = 5; expect(mustChoose(w)).toBe(true);
    s.warriors.akane.level = 5; expect(G.choosePath(s, 'akane', 0)).toBe(false); expect(G.choosePath(s, w.id, 1)).toBe(true); expect(G.choosePath(s, w.id, 0)).toBe(false); expect(w.path).toBe(1);
    const t = G.deserialize(G.serialize(s))!; expect(t.warriors.isogai.path).toBe(1);
    G.startAttack(t, 'n19', ['isogai', 'shigure', 'shizuku']); expect(t.battle!.units[0].mods.turnHeal).toBe(2);
  });
  it('those who lag behind learn faster, up to twice as fast', () => {
    const s = game(), w = s.warriors.shigure; expect(G.catchUp(s, w)).toBe(P.catchUpPct * (Math.max(...G.roster(s, 'blue').map((x) => x.level)) - w.level));
    s.warriors.isogai.level = 10; expect(G.catchUp(s, w)).toBe(100); expect(G.catchUp(s, s.warriors.isogai)).toBe(0);
    G.startAttack(s, 'n19', ['isogai', 'shigure', 'shizuku']); s.battle!.units.slice(3).forEach((u) => { u.state = 'down'; u.hp = 0; }); s.battle!.phase = 'won';
    const e = G.finishBattle(s)!.exp; expect(e.find((x) => x.warriorId === 'shigure')!.gained).toBeGreaterThan(e.find((x) => x.warriorId === 'isogai')!.gained * 1.5);
  });
  it('rises are queued for the player and survive the loss of the warrior', () => {
    const s = game(); G.gainExp(s.warriors.isogai, 500, s); G.gainExp(s.warriors.shigure, 200, s); G.gainExp(s.warriors.akane, 500, s); expect(s.promotions.map((p) => p.warriorId)).toEqual(['isogai', 'shigure']);
    s.warriors.isogai.status = 'dead'; expect(G.nextRises(s)!.map((r) => r.warriorId)).toEqual(['shigure']); G.doneRises(s, G.nextRises(s)!); expect([G.nextRises(s), s.promotions]).toEqual([null, []]);
  });
  it('are shown together, whoever stands at a fork alone, and never those that brought no ability', () => {
    const s = game(), up = (id: string, from: number, to: number) => { s.warriors[id].level = to; s.promotions.push({ warriorId: id, from, to }); };
    up('isogai', 4, 5); up('shigure', 2, 3); up('shizuku', 1, 2);
    s.phase = 'result'; expect(G.nextRises(s)).toBeNull(); s.phase = 'player';
    expect(G.nextRises(s)!.map((r) => r.warriorId)).toEqual(['shigure']); G.doneRises(s, G.nextRises(s)!);
    const [r] = G.nextRises(s)!; expect([r.warriorId, G.atFork(s, r), s.promotions.length]).toEqual(['isogai', true, 2]); G.choosePath(s, 'isogai', 0); expect(G.atFork(s, r)).toBe(false);
    G.doneRises(s, [r]); expect([G.nextRises(s), s.promotions]).toEqual([null, []]);
  });
  it('a newcomer late in a campaign is not hopelessly behind, and recruits never pass their last level', () => {
    const s = game(); s.money = 1e6; s.turn = 80; s.progress = 79; const w = G.recruit(s, 'c_nouhei')!; expect(w.level).toBeLessThanOrEqual(maxLevel('c_nouhei')); expect(w.level).toBeGreaterThan(4); expect(w.hp).toBe(G.maxHpOf(w));
  });
});

describe('saves from before', () => {
  /** What version 7 looked like. */
  function old(s: GameState) {
    const o = JSON.parse(G.serialize(s)); o.version = 7; delete o.promotions;
    for (const w of Object.values(o.warriors) as Array<{ defId: string; level: number; hp: number }>) w.hp = oldMaxHp(w.defId, WARRIORS[w.defId].hp, w.level);
    return o;
  }
  it('levels, wounds and omens find their place under the new rules', () => {
    const o = old(G.newGame('blue', 5)); o.warriors.isogai.level = 14; o.warriors.isogai.exp = 900; o.warriors.isogai.hp = Math.round(oldMaxHp('isogai', WARRIORS.isogai.hp, 14) / 2); o.omens = [{ name: '追い風', battles: 2, mods: { damagePct: 20, guardPct: -15 } }];
    const s = G.deserialize(JSON.stringify(o))!, w = s.warriors.isogai;
    expect([s.version, w.level, w.exp, s.promotions]).toEqual([G.SAVE_VERSION, 10, 0, []]); expect(w.hp / G.maxHpOf(w)).toBeCloseTo(0.5, 1); expect(mustChoose(w)).toBe(true);
    expect(s.omens[0].mods).toEqual({ might: 2, armor: -2 }); for (const x of Object.values(s.warriors)) { expect(x.hp).toBeGreaterThan(0); expect(x.hp).toBeLessThanOrEqual(G.maxHpOf(x)); }
  });
  it('a battle in progress goes on to its end', () => {
    const s = G.newGame('blue', 5); G.startAttack(s, 'n19', ['isogai', 'shigure', 'shizuku']); const o = old(s);
    o.battle.units.forEach((u: Record<string, unknown>) => { Object.assign(u, { atk: 12, def: 9, luck: 4, grow: 20 }); delete u.mods; }); delete o.battle.crit; delete o.battle.count.skills; delete o.battle.count.bigs; o.battle.stances = { damagePct: 30, turnDraw: 1 };
    const n = G.deserialize(JSON.stringify(o))!, b = n.battle!; expect(b.stances).toEqual({ might: 3, turnDraw: 1 }); expect('atk' in b.units[0]).toBe(false); expect(b.units[0].mods.selfHeal).toBeTruthy();
    botBattle(b, n); expect(['won', 'lost']).toContain(b.phase); expect(alive(b, 'ally').every((u) => Number.isFinite(u.hp))).toBe(true); expect(G.finishBattle(n)).not.toBeNull();
  });
});
