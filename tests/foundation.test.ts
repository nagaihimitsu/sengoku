/** Groups that give up without a fight, a treasury that can run dry, and campaigns taken out of the browser and back. */
import { describe, expect, it } from 'vitest';
import { PROVISIONAL as P } from '../src/data/config';
import { DUNGEON_SITES } from '../src/data/dungeons';
import { FACTIONS, MAJORS } from '../src/data/factions';
import { SITES } from '../src/data/sites';
import { TERRITORIES, TERRITORY_IDS } from '../src/data/territories';
import { WARRIORS } from '../src/data/warriors';
import { pack, unpack } from '../src/engine/archive';
import * as AI from '../src/engine/ai';
import { dungeonPool } from '../src/engine/dungeon';
import * as G from '../src/engine/strategy';
import type { GameState, WarriorState } from '../src/engine/types';

const game = (seed = 5) => { const s = G.newGame('blue', seed); s.merchant.wins = -99; return s; };
/** A place next door held by a nameless group on open ground. */
const nextDoor = (s: GameState) => G.targetsOf(s, 'blue').find((t) => G.mayYield(s, t))!;
const raise = (s: GameState, level: number, land = P.yieldLand) => {
  const keep = nextDoor(s); // a road to it stays open
  for (const t of TERRITORY_IDS.filter((x) => s.owner[x] !== 'blue' && x !== keep && !TERRITORIES[x].capital && TERRITORIES[x].kind === 'circle')) if (G.territoriesOf(s, 'blue').length < land) { s.owner[t] = 'blue'; const g = G.guardOf(s, t); if (g) g.territory = null; }
  for (const w of G.reserves(s, 'blue')) { w.level = level; w.hp = G.maxHpOf(w); } };

describe('giving up without a fight', () => {
  it('nobody gives way to a small nation, however strong its people', () => {
    for (const f of MAJORS) { const s = G.newGame(f, 3); for (const w of G.reserves(s, f)) w.level = 10; expect(G.targetsOf(s, f).filter((t) => G.yields(s, t)), f).toEqual([]); }
    const s = game(), t = nextDoor(s); raise(s, 10, P.yieldLand - 1); expect([G.territoriesOf(s, 'blue').length, G.yields(s, t)]).toEqual([P.yieldLand - 1, false]); raise(s, 10); expect(G.yields(s, t)).toBe(true);
  });
  it('happens once the best three who are free are far stronger than the group, and not before', () => {
    const s = game(), t = nextDoor(s); expect(t).toBeTruthy(); raise(s, 1);
    for (const w of G.reserves(s, 'blue')) w.hp = 1;
    expect(G.oddsAt(s, t)).toBeLessThan(P.yieldOdds); expect(G.dueToYield(s)).toEqual([]); expect(G.takeYields(s)).toEqual([]); expect(s.owner[t]).toBe('neutral');
    raise(s, 10); expect(G.oddsAt(s, t)).toBeGreaterThan(P.yieldOdds); expect(G.dueToYield(s).length).toBe(1);
    const before = G.oddsAt(s, t); G.assign(s, G.sortiePool(s)[0].id, 'aomine', 'admin'); expect(G.oddsAt(s, t)).toBeLessThan(before); // it counts who could march, not who sits in a castle
  });
  it('comes by itself when the next turn begins: the land and nothing else, and no action spent', () => {
    const s = game(); raise(s, 10); const [t] = G.dueToYield(s), guard = G.guardOf(s, t)!; expect(t).toBeTruthy();
    const { items, deck } = structuredClone(s), exp = G.roster(s, 'blue').map((w) => [w.id, w.level, w.exp]);
    s.phase = 'ai'; s.queue = []; G.stepAi(s);
    expect([s.owner[t], s.phase, s.actions, s.result, s.battle]).toEqual(['blue', 'player', G.maxActions(s), null, null]);
    expect(s.warriors[guard.id]).toBeUndefined(); expect(G.guardOf(s, t)).toBeNull();
    expect([G.roster(s, 'blue').map((w) => [w.id, w.level, w.exp]), s.items, s.deck]).toEqual([exp, items, deck]);
    expect(s.log.some((l) => l.important && l.text.includes('戦わずに降った'))).toBe(true);
    expect(G.deserialize(G.serialize(s))).toEqual(s);
  });
  it('one group for every so many places the nation holds, the weakest first, and only next door', () => {
    for (const n of [1, 2, 3]) {
      const s = game(); raise(s, 10, P.yieldLand * n); const due = G.dueToYield(s), able = G.targetsOf(s, 'blue').filter((t) => G.yields(s, t)); expect(due.length).toBe(Math.min(n, able.length)); expect(due.length).toBeGreaterThan(0);
      for (const t of able) if (!due.includes(t)) expect(G.oddsAt(s, t)).toBeLessThanOrEqual(Math.min(...due.map((x) => G.oddsAt(s, x))));
      const lands = G.territoriesOf(s, 'blue').length; expect(G.takeYields(s)).toEqual(due); expect(G.territoriesOf(s, 'blue').length).toBe(lands + due.length);
    }
  });
  it('is never thought of by castles, landmarks, places with a story, other nations or named warriors; they can all still be attacked, and so can the group', () => {
    const s = game(); raise(s, 12);
    for (const t of TERRITORY_IDS.filter((x) => TERRITORIES[x].kind !== 'circle' || SITES[x] || s.owner[x] !== 'neutral')) expect(G.mayYield(s, t), t).toBe(false);
    const t = nextDoor(s), hero = Object.values(s.warriors).find((w) => G.isNamed(w.defId) && w.faction === 'red')!; G.guardOf(s, t)!.territory = null; Object.assign(hero, { faction: 'neutral', status: 'alive', territory: t, role: 'defense' }); expect(G.mayYield(s, t)).toBe(false);
    const v = nextDoor(s), chief = G.guardOf(s, v)!, mate = Object.values(s.warriors).find((w) => G.isNamed(w.defId) && w.faction === 'red')!; Object.assign(mate, { faction: 'neutral', status: 'alive', territory: v, role: 'escort' }); expect(chief.role).toBe('defense'); expect(G.mayYield(s, v)).toBe(false); mate.territory = null; expect(G.mayYield(s, v)).toBe(true); // nor where one of them only stands beside the guard
    const u = nextDoor(s); expect(G.yields(s, u)).toBe(true); expect(G.startAttack(s, u, G.sortiePool(s).slice(0, 3).map((w) => w.id))).toBeTruthy(); expect(s.phase).toBe('battle');
  });
});

describe('a treasury that runs dry', () => {
  const pay = (w: WarriorState) => WARRIORS[w.defId].salary;
  /** Leaves the treasury `short` gold short of the salaries of the next turn. */
  const broke = (s: GameState, short: number) => { const { income, salary } = G.forecast(s); s.money = salary - income - short; if (s.money < 0) for (const t of TERRITORY_IDS) if (s.owner[t] === 'blue' && t !== 'aomine') s.owner[t] = 'neutral'; };
  /** Many mouths and little land, so that salaries exceed the income. */
  const poor = () => { const s = game(); for (const id of ['c_souhei', 'c_kiba', 'c_samuraidai', 'c_rounin']) G.enlist(s, id); for (const t of TERRITORY_IDS) if (s.owner[t] === 'blue' && t !== 'aomine') { const g = G.guardOf(s, t); if (g) g.territory = null; s.owner[t] = 'red'; } G.assign(s, G.reserves(s, 'blue').sort((a, b) => WARRIORS[a.defId].income - WARRIORS[b.defId].income)[0].id, 'aomine', 'admin'); return s; };
  it('income comes first, and whoever can be paid is paid', () => {
    const s = game(), { income, salary } = G.forecast(s); s.money = Math.max(0, salary - income); G.settleEconomy(s); expect([s.money, s.unpaid]).toEqual([Math.max(0, income - salary), []]);
    const m = s.money; s.money = m + 500; G.settleEconomy(s); expect(s.money).toBe(m + 500 + income - salary);
  });
  it('there are no debts: the best paid go without, as many as it takes and no more', () => {
    const s = poor(), { income, salary } = G.forecast(s); expect(salary).toBeGreaterThan(income);
    broke(s, 100); const short = G.shortfall(s); expect(short).toBeCloseTo(100, 5); const due = G.goWithout(s, short);
    G.settleEconomy(s); expect(s.money).toBe(0); expect(s.unpaid).toEqual(due.map((w) => w.id));
    const all = G.roster(s, 'blue').sort((a, b) => pay(b) - pay(a)); expect(s.unpaid.length).toBe(1); expect(pay(s.warriors[s.unpaid[0]])).toBe(pay(all[0]));
    s.money = 0; const gap = salary - income; G.settleEconomy(s); const sum = s.unpaid.reduce((n, id) => n + pay(s.warriors[id]), 0);
    expect(sum).toBeGreaterThanOrEqual(gap); expect(sum - pay(s.warriors[s.unpaid.at(-1)!])).toBeLessThan(gap);
    expect(s.log.some((l) => l.important && l.text.includes('出陣を拒んだ'))).toBe(true);
  });
  it('who has not been paid keeps their post but does not march, neither against enemies nor below ground nor to help in a story', () => {
    const s = poor(), w = G.reserves(s, 'blue')[0], lord = G.guardOf(s, 'aomine')!; s.unpaid = [w.id, lord.id];
    expect(G.dutyOf(s, w)).toBe('unpaid'); expect(G.dutyOf(s, lord)).toBe('defense'); expect(G.sortiePool(s)).not.toContain(w); expect(dungeonPool(s, DUNGEON_SITES[0])).not.toContain(w); expect(G.helpersAt(s, lord)).not.toContain(w);
    const t = G.targetsOf(s, 'blue').find((x) => G.guardOf(s, x))!, others = G.sortiePool(s).slice(0, 2).map((x) => x.id); expect(G.startAttack(s, t, [w.id, ...others])).toBeNull();
    expect(G.assign(s, w.id, 'aomine', 'defense')).toBe(true); expect(G.guardOf(s, 'aomine')).toBe(w); expect(G.defenseParty(s, 'aomine')[0].warriorId).toBe(w.id); // posts are kept, and can be given
    s.phase = 'bossSelect'; expect(G.refuses(s, w)).toBe(false); // the last battle is not about money
  });
  it('they come round as soon as the next turn pays them', () => {
    const s = poor(); s.money = 0; G.settleEconomy(s); expect(s.unpaid.length).toBeGreaterThan(0); s.money = 99999; G.startNextTurn(s); expect([s.unpaid, G.shortfall(s)]).toEqual([[], 0]);
  });
  it('the new turn says so', () => {
    const s = poor(); s.money = 0; s.phase = 'ai'; s.queue = []; const n = (r: string) => Number(/(\d+)人が出陣を拒んだ/.exec(r)?.[1]);
    const r = AI.stepAi(s)!; expect(r.news).toBe('bad'); expect(n(r.text)).toBe(s.unpaid.length);
  });
});

describe('a campaign outside the browser', () => {
  it('comes back as it was, from compressed text, from plain JSON, and with line breaks in it', async () => {
    const s = game(), text = await pack(s); expect(text).toMatch(/^TENKA1\.[A-Za-z0-9+/=]+$/); expect(text.length).toBeLessThan(G.serialize(s).length / 2);
    expect(await unpack(text)).toEqual(s); expect(await unpack(G.serialize(s))).toEqual(s); expect(await unpack(`\n  ${text.replace(/(.{70})/g, '$1\n')}\n`)).toEqual(s);
  });
  it('also in the middle of a battle, and where the browser cannot compress', async () => {
    const s = game(); G.startAttack(s, G.targetsOf(s, 'blue').find((t) => G.guardOf(s, t))!, G.sortiePool(s).slice(0, 3).map((w) => w.id)); expect(await unpack(await pack(s))).toEqual(s);
    const was = globalThis.CompressionStream; try { delete (globalThis as { CompressionStream?: unknown }).CompressionStream; const text = await pack(s); expect(text).toMatch(/^TENKA0\./); expect(await unpack(text)).toEqual(s); } finally { globalThis.CompressionStream = was; }
  });
  it('anything else is turned down', async () => {
    const text = await pack(game());
    for (const x of ['', '   ', 'こんにちは', text.slice(0, -40), text.replace('TENKA1', 'TENKA9'), 'TENKA1.AAAA', 'TENKA0.e30=', '{}', '{"version":17}', `{"version":${G.SAVE_VERSION},"player":"blue"}`]) expect(await unpack(x), x.slice(0, 20)).toBeNull();
    expect(FACTIONS.blue.capital).toBe('aomine');
  });
});
