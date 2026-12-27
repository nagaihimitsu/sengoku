/** The supports of a lord, land that is restless after it was taken, posting everybody at one touch, and the saves from before all that. */
import { describe, expect, it } from 'vitest';
import { ARRIVALS, STAGES } from '../src/data/campaign';
import { PROVISIONAL as P } from '../src/data/config';
import { FACTIONS, MAJORS } from '../src/data/factions';
import { foeOf } from '../src/data/foes';
import { TERRITORIES, TERRITORY_IDS } from '../src/data/territories';
import { WARRIORS } from '../src/data/warriors';
import * as AI from '../src/engine/ai';
import * as Shop from '../src/engine/shop';
import * as G from '../src/engine/strategy';
import type { GameState, MajorId } from '../src/engine/types';

const game = (f: MajorId = 'blue', seed = 5) => { const s = G.newGame(f, seed); s.merchant.wins = -99; return s; };
const seat = (f: MajorId) => FACTIONS[f].capital!, others = (f: MajorId) => MAJORS.filter((x) => x !== f);
const give = (s: GameState, t: string, f: GameState['owner'][string]) => { const g = G.guardOf(s, t); if (g) g.territory = null; s.owner[t] = f; };
const join = (s: GameState, f: MajorId) => { const w = G.roster(s, f).find((x) => WARRIORS[x.defId].capturable && x.defId !== ARRIVALS[f][0])!; Object.assign(w, { faction: s.player, status: 'captured', territory: null }); return w; };
const party = (s: GameState, f: MajorId) => G.defenseParty(s, seat(f));
const pass = (s: GameState, n = 1) => { for (let i = 0; i < n; i++) G.startNextTurn(s); s.phase = 'player'; };
/** One place of red in the player's hands, with nobody posted. */
const taken = (s: GameState) => { const t = TERRITORY_IDS.find((x) => TERRITORIES[x].owner === 'red' && !TERRITORIES[x].capital)!; G.conquer(s, t, 'blue'); s.phase = 'player'; return t; };

describe('the three supports of a lord', () => {
  it.each(MAJORS)('all stand at the start of a campaign against %s, and each makes the lord harder', (f) => {
    for (const me of others(f)) {
      const s = game(me), x = G.supportsOf(s, f); expect([x.outer.down, x.wings.down, x.rice.down, G.supportsDown(x)]).toEqual([false, 0, false, 0]);
      expect(x.outer.of).toBe(TERRITORIES[seat(f)].adjacent.length); expect(x.outer.of).toBeGreaterThan(1);
      const p = party(s, f); expect(p).toHaveLength(3); expect(p[0].bulk).toBeCloseTo(STAGES[0].bulk * AI.edgeOf(s, f).bulk * (1 + 3 * P.supportBulk)); expect(p[0].forms).toBe(1); expect(p.map((u) => u.defId)).not.toContain('ashigaru');
    }
  });
  it('outer: every place beside the seat, and the block of the defenders is gone', () => {
    const s = game(), beside = TERRITORIES[seat('red')].adjacent; expect(G.fortOf(s, seat('red'))).toBeGreaterThan(20);
    beside.forEach((t, i) => { expect(G.supportsOf(s, 'red').outer).toMatchObject({ held: i, down: false }); give(s, t, 'blue'); });
    expect(G.supportsOf(s, 'red').outer.down).toBe(true); expect(G.fortOf(s, seat('red'))).toBe(0);
    give(s, beside[0], 'yellow'); expect(G.supportsOf(s, 'red').outer.down).toBe(false); expect(G.fortOf(s, seat('red'))).toBeGreaterThan(20); // somebody else there does not count
  });
  it('wings: each named warrior of the nation at the player\'s side turns one of the two beside the lord', () => {
    const s = game(); s.progress = STAGES[2].from; AI.arrive(s, 'red', 9); const full = party(s, 'red');
    const a = join(s, 'red'); expect(G.supportsOf(s, 'red').wings.down).toBe(1); expect(party(s, 'red').map((u) => u.defId)).toEqual([full[0].defId, full[1].defId, 'ashigaru']);
    join(s, 'red'); expect(party(s, 'red').map((u) => u.defId)).toEqual([full[0].defId, 'ashigaru', 'ashigaru']); expect(party(s, 'red')).toHaveLength(3);
    join(s, 'red'); expect(G.supportsOf(s, 'red').wings.down).toBe(2); expect(G.supportsDown(G.supportsOf(s, 'red'))).toBe(1);
    a.status = 'dead'; expect(G.supportsOf(s, 'red').wings.turned).toHaveLength(2);
  });
  it('rice: down to half of the most land it ever had; what it wins back counts again', () => {
    const s = game(), lands = () => TERRITORY_IDS.filter((t) => s.owner[t] === 'red' && t !== seat('red')); const extra = TERRITORY_IDS.filter((t) => s.owner[t] === 'neutral').slice(0, 5);
    for (const t of extra) G.conquer(s, t, 'red');
    s.phase = 'player'; const most = G.landOf(s, 'red'); expect(s.peak.red).toBe(most); const limit = Math.floor(most / 2);
    while (G.landOf(s, 'red') > limit + 1) give(s, lands()[0], 'neutral');
    expect(G.supportsOf(s, 'red').rice).toMatchObject({ land: limit + 1, limit, down: false }); const before = G.formsOf(s, 'red');
    const t = lands()[0]; give(s, t, 'neutral'); expect(G.supportsOf(s, 'red').rice.down).toBe(true); expect(G.formsOf(s, 'red')).toBe(before - 1);
    give(s, t, 'red'); expect(G.supportsOf(s, 'red').rice.down).toBe(false);
  });
  it('rice: or bought up from the merchant, once for each nation, and only at the full price', () => {
    const s = game(); Shop.openShop(s, 'player'); const price = Shop.ricePrice(s); expect(Shop.riceToBuy(s).sort()).toEqual(others('blue').sort());
    s.money = price - 1; expect(Shop.buyRice(s, 'red')).toBe(false); s.money = price; expect(Shop.buyRice(s, 'red')).toBe(true);
    expect([s.money, s.rice, G.supportsOf(s, 'red').rice.down]).toEqual([0, ['red'], true]); s.money = price; expect(Shop.riceToBuy(s)).not.toContain('red'); expect(Shop.buyRice(s, 'red')).toBe(false);
    Shop.leaveShop(s); expect(Shop.buyRice(s, 'yellow')).toBe(false);
  });
  it('rice: with it the lord is well again every turn, without it wounds last', () => {
    for (const bought of [false, true]) { const s = game(); if (bought) s.rice.push('red'); const lord = G.guardOf(s, seat('red'))!; lord.hp = 5; const other = G.roster(s, 'red').find((w) => w.id !== lord.id)!; other.hp = 5; G.recover(s); expect(lord.hp === G.maxHpOf(lord)).toBe(!bought); expect(other.hp).toBeLessThan(G.maxHpOf(other)); }
  });
  it.each(MAJORS)('the lord of %s never takes more forms than are drawn for them, and one fewer without rice', (f) => {
    const all = foeOf(ARRIVALS[f][0]).phases!.length;
    for (const st of STAGES) { const s = game(others(f)[0]); s.progress = st.from; const full = G.formsOf(s, f); expect(full).toBe(Math.min(all, st.id)); s.rice.push(f); expect(G.formsOf(s, f)).toBe(full - 1); }
  });
  it('concern the seat alone, and only while the nation itself holds it', () => {
    const s = game(), t = seat('red'); expect(G.seatOf(s, t)).toBe('red'); expect(G.seatOf(s, seat('blue'))).toBeNull(); expect(G.seatOf(s, TERRITORIES[t].adjacent[0])).toBeNull();
    for (const by of ['blue', 'yellow', 'neutral'] as const) { s.owner[t] = by; expect(G.seatOf(s, t)).toBeNull(); expect(() => [G.fortOf(s, t), G.defenseParty(s, t)]).not.toThrow(); }
  });
  it('make the assault itself lighter: the lord met in battle has less of everything', () => {
    const meet = (down: boolean) => { const s = game(); s.progress = STAGES[1].from; AI.arrive(s, 'red', 9); give(s, TERRITORIES[seat('red')].adjacent[0], 'blue'); if (down) { for (const t of TERRITORIES[seat('red')].adjacent) give(s, t, 'blue'); join(s, 'red'); join(s, 'red'); s.rice.push('red'); } G.startAttack(s, seat('red'), G.reserves(s, 'blue').slice(0, 3).map((w) => w.id)); return s.battle!.units.slice(3); };
    const hard = meet(false), light = meet(true); expect(hard[0].defId).toBe(light[0].defId);
    expect(light[0].maxHp).toBeLessThan(hard[0].maxHp); expect(hard.every((u) => u.block > 20)).toBe(true); expect(light.every((u) => u.block === 0)).toBe(true); expect(light[0].forms).toBe(hard[0].forms! - 1); expect(light.slice(1).map((u) => u.defId)).toEqual(['ashigaru', 'ashigaru']);
  });
});

describe('restless land', () => {
  it('is what was taken from a rival, and nothing else', () => {
    const s = game(), t = taken(s); expect(s.unrest[t]).toEqual({ from: 'red', done: 0, idle: 0 });
    const free = G.targetsOf(s, 'blue').find((x) => s.owner[x] === 'neutral')!; G.conquer(s, free, 'blue'); s.phase = 'player'; expect(G.unrestAt(s, free)).toBeNull();
    const mine = TERRITORY_IDS.find((x) => TERRITORIES[x].owner === 'blue' && x !== seat('blue'))!; G.conquer(s, mine, 'red'); expect(s.unrest[mine]).toBeUndefined(); G.conquer(s, mine, 'blue'); expect(s.unrest[mine]).toBeUndefined(); // they were waiting
    expect(G.restless(s)).toEqual([t]);
  });
  it('comes with the whole nation when its seat falls, and the hand-over itself stays as it was', () => {
    const s = game(), lands = TERRITORY_IDS.filter((x) => s.owner[x] === 'red'); G.conquer(s, seat('red'), 'blue'); expect(lands.every((x) => s.owner[x] === 'blue')).toBe(true); expect(s.eliminated).toContain('red'); expect(G.restless(s).sort()).toEqual(lands.sort());
  });
  it('costs gold instead of paying, does not help its defenders and is not built up', () => {
    const s = game(), t = taken(s); expect([G.territoryIncome(s, t), G.wallsOf(s, t), G.worksOf(s, t).going]).toEqual([-P.unrestCost, 0, false]);
    G.assign(s, 'shizuku', t, 'admin'); expect(G.territoryIncome(s, t)).toBe(-P.unrestCost); expect(G.wallsOf(s, t)).toBe(G.adminBlock(s.warriors.shizuku)); expect(G.worksOf(s, t).going).toBe(false);
    const a = G.forecast(s).income; delete s.unrest[t]; expect(G.forecast(s).income).toBeGreaterThan(a + P.unrestCost); expect(G.wallsOf(s, t)).toBe(P.homeBlock + G.adminBlock(s.warriors.shizuku)); expect(G.worksOf(s, t).going).toBe(true);
  });
  it('is calmed by whoever governs it, as fast as their gift for it allows', () => {
    expect([100, 80, 79, 60, 40, 39, 0].map(G.calmTurns)).toEqual([2, 2, 3, 3, 4, 5, 5]);
    for (const w of G.reserves(game(), 'blue')) { const s = game(), t = taken(s), n = G.calmIn(s, w, t); expect(n).toBe(G.calmTurns(WARRIORS[w.defId].governance)); G.assign(s, w.id, t, 'admin'); expect(G.moodOf(s, t)).toMatchObject({ way: 'better', left: n, calm: 0 }); pass(s, n - 1); expect(G.moodOf(s, t)?.left).toBe(1); pass(s); expect(G.moodOf(s, t)).toBeNull(); expect(s.owner[t]).toBe('blue'); }
  });
  it('is calmed in half the time by somebody of the nation it belonged to', () => {
    const s = game(), t = taken(s), w = join(s, 'red'), own = G.calmTurns(WARRIORS[w.defId].governance); expect(G.knowsLand(s, w, t)).toBe(true); expect(G.calmIn(s, w, t)).toBe(Math.ceil(own / 2)); expect(G.knowsLand(s, s.warriors.shizuku, t)).toBe(false);
  });
  it('keeps what was reached when the administrator is changed, and stands still under a defender', () => {
    const s = game(), t = taken(s), [a, b] = G.reserves(s, 'blue'); G.assign(s, a.id, t, 'admin'); pass(s); const half = s.unrest[t].done; expect(half).toBeGreaterThan(0);
    G.assign(s, a.id, null); G.assign(s, b.id, t, 'defense'); expect(G.moodOf(s, t)?.way).toBe('still'); pass(s, P.revoltTurns + 2); expect(s.unrest[t]).toEqual({ from: 'red', done: half, idle: 0 }); expect(s.owner[t]).toBe('blue');
  });
  it('rises when nobody is posted, and belongs to no nation again', () => {
    const s = game(), t = taken(s); expect(G.moodOf(s, t)).toMatchObject({ way: 'worse', left: P.revoltTurns }); pass(s, P.revoltTurns - 1); expect([G.moodOf(s, t)!.left, s.owner[t]]).toEqual([1, 'blue']);
    const news = G.startNextTurn(s); expect(news.risen).toEqual([t]); expect([s.owner[t], s.revolts, AI.risings(s)]).toEqual(['neutral', 1, 1]); expect(G.guardOf(s, t)!.band).toBe(AI.risingNow(s)); expect(G.mayYield(s, t)).toBe(false);
    G.guardOf(s, t)!.territory = null; G.conquer(s, t, 'blue'); expect(s.unrest[t]).toMatchObject({ from: 'red', idle: 0 }); // it is as restless as before
  });
  it('gives the open country more to do the more of it has risen, up to a limit', () => {
    const moves = (n: number) => { const s = game(); TERRITORY_IDS.filter((t) => s.owner[t] === 'neutral').slice(0, n).forEach((t) => { G.guardOf(s, t)!.band = 'ikki1'; }); G.endPlayerTurn(s); return s.queue.filter((f) => f === 'neutral').length; };
    expect([0, 1, 3, 4, 30].map(moves)).toEqual([1, 2, 2, 3, 1 + P.risingMoves]);
  });
  it('can be let go on the spot, at no cost and with nobody lost; land at peace cannot', () => {
    const s = game(), t = taken(s); G.assign(s, 'shizuku', t, 'defense'); const { money, actions } = s;
    expect(G.canRelease(s, seat('blue'))).toBe(false); expect(G.release(s, seat('blue'))).toBe(false); expect(G.release(s, t)).toBe(true);
    expect([s.owner[t], s.money, s.actions, s.revolts, s.warriors.shizuku.territory, s.warriors.shizuku.faction]).toEqual(['neutral', money, actions, 0, null, 'blue']); expect(AI.risen(G.guardOf(s, t)!.band)).toBe(false); expect(G.release(s, t)).toBe(false);
  });
});

describe('posting everybody at one touch', () => {
  const big = () => { const s = game(); for (const id of ['c_souhei', 'c_kiba', 'c_samuraidai', 'c_rounin', 'c_burai', 'c_chounin', 'c_nouhei', 'c_nobushi']) if (WARRIORS[id]) G.enlist(s, id); G.conquer(s, seat('red'), 'blue'); s.phase = 'player'; return s; };
  it('keeps the best three free, sends nobody twice and fills no post twice', () => {
    const s = big(), list = G.suggestPosts(s), march = G.vanguardOf(s).map((w) => w.id); expect(list.length).toBeGreaterThan(3); expect(march).toHaveLength(3);
    expect(list.some((p) => march.includes(p.id))).toBe(false); expect(new Set(list.map((p) => p.id)).size).toBe(list.length); expect(new Set(list.map((p) => p.tid + p.role)).size).toBe(list.length);
    for (const p of list) { expect(s.owner[p.tid]).toBe('blue'); expect(p.role === 'defense' ? G.guardOf(s, p.tid) : G.adminsOf(s, p.tid)[0] ?? null).toBeNull(); }
  });
  it('changes nothing until it is accepted, and then does what it said', () => {
    const s = big(), before = JSON.stringify(s), list = G.suggestPosts(s); expect(JSON.stringify(s)).toBe(before);
    const some = list.slice(1); expect(G.applyPosts(s, some)).toBe(some.length); for (const p of some) expect(s.warriors[p.id]).toMatchObject({ territory: p.tid, role: p.role }); expect(s.warriors[list[0].id].territory).toBe(list[0].from); expect(s.actions).toBe(JSON.parse(before).actions);
  });
  it('guards the seat first, and sends those to restless land who calm it soonest', () => {
    const s = big(); for (const w of G.roster(s, 'blue')) w.territory = null; const list = G.suggestPosts(s); expect([list[0].tid, list[0].role]).toEqual([seat('blue'), 'defense']);
    const u = big(), ruler = G.suggestPosts(u).find((p) => p.role === 'admin' && G.unrestAt(u, p.tid))!, pool = G.reserves(u, 'blue').filter((w) => !G.vanguardOf(u).includes(w)); expect(G.calmIn(u, u.warriors[ruler.id], ruler.tid)).toBeLessThanOrEqual(Math.min(...pool.map((w) => G.calmIn(u, w, ruler.tid))));
  });
  it('has nothing to say when only the three who march are free', () => { const s = game(); for (const w of G.reserves(s, 'blue').slice(3)) delete s.warriors[w.id]; expect(G.suggestPosts(s).filter((p) => !p.from)).toEqual([]); });
});

describe('saves from before the supports', () => {
  const old = () => { const s = game(), t = taken(s), o = JSON.parse(G.serialize(s)); o.version = 17; for (const k of ['unrest', 'revolts', 'peak', 'rice']) delete o[k]; o.governance = { [t]: 40 }; return { o, t }; };
  it('go on with the land they had at peace, and all supports measured from today', () => {
    const { o, t } = old(), s = G.deserialize(JSON.stringify(o))!; expect(s).toBeTruthy(); expect([s.version, s.unrest, s.revolts, s.rice]).toEqual([G.SAVE_VERSION, {}, 0, []]); expect('governance' in s).toBe(false); expect(G.moodOf(s, t)).toBeNull(); expect(G.territoryIncome(s, t)).toBeGreaterThan(0);
    for (const f of others('blue')) expect(s.peak[f]).toBe(G.landOf(s, f)); expect(() => pass(s, 6)).not.toThrow();
  });
  it('and what is new survives being saved and read again', () => {
    const s = game(), t = taken(s); G.assign(s, 'shizuku', t, 'admin'); pass(s); s.rice.push('yellow'); const back = G.deserialize(G.serialize(s))!; expect([back.unrest, back.rice, back.peak, back.revolts]).toEqual([s.unrest, s.rice, s.peak, s.revolts]);
  });
});
