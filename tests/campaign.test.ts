import { describe, expect, it } from 'vitest';
import { CARDS, FREE_POOL, SCHOOL_OF, startingDeck } from '../src/data/cards';
import { ARRIVALS, CONSOLIDATION, EDGE, LEVEL_CAP, LEVEL_EVERY, LINEAGES, LORDS, MUSTER, nextStage, stageAt, STAGES } from '../src/data/campaign';
import { capitalParams } from '../src/data/config';
import { ENCOUNTER, ENCOUNTERS } from '../src/data/encounters';
import { CAPITAL_BONUS, FACTIONS, MAJORS } from '../src/data/factions';
import { foeOf } from '../src/data/foes';
import { RELICS } from '../src/data/relics';
import { TERRITORIES, TERRITORY_IDS } from '../src/data/territories';
import { cardTags, describeCard } from '../src/data/text';
import { FOLK_IDS, RECRUIT_IDS, WARRIORS } from '../src/data/warriors';
import { advance, arrive, autoBattle, campaignLevel, drill, edgeOf, muster, planNeutral, staff, stageOf } from '../src/engine/ai';
import { createBattle, endTurn, habits, playCard } from '../src/engine/battle';
import * as G from '../src/engine/strategy';
import type { BattleState, GameState, MajorId, Stage } from '../src/engine/types';
import { battle, bookOf, give, worth } from './helpers';

/** Lets the world go on for some rounds while the player only holds their land: every attack on the player is beaten off by decree. */
function wait(s: GameState, rounds: number, each: (s: GameState) => void = () => {}) {
  for (const until = s.turn + rounds; s.turn < until;) {
    if (s.phase === 'player') G.endPlayerTurn(s);
    while (s.phase === 'ai') { G.stepAi(s); each(s); if ((s.phase as string) === 'defenseSelect') { s.pending = null; s.phase = 'ai'; } }
    if (s.phase !== 'player') throw new Error(s.phase);
  }
}
const garrisoned = (s: GameState) => { for (const t of G.territoriesOf(s, s.player)) if (!G.guardOf(s, t)) { const w = G.reserves(s, s.player)[0]; if (w) w.territory = t; } return s; };
const others = (f: MajorId) => MAJORS.filter((x) => x !== f);

describe('rival nations', () => {
  it('raise soldiers without money, move into vacant land for free and still attack in the same turn', () => {
    const s = G.newGame('blue', 3); s.turn = 4; s.phase = 'ai'; s.queue = ['red'];
    const near = G.targetsOf(s, 'red').filter((t) => s.owner[t] === 'neutral').slice(0, 2);
    for (const t of near) G.guardOf(s, t)!.territory = null;
    const before = G.roster(s, 'red').length;
    const first = G.stepAi(s)!; expect([first.conquered, near.every((t) => s.owner[t] === 'red'), s.queue]).toEqual([true, true, ['red']]);
    expect(G.roster(s, 'red').length).toBeGreaterThan(before);
    let marched = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const x = G.newGame('blue', seed); x.turn = 4; x.phase = 'ai'; x.queue = ['red']; const t = G.targetsOf(x, 'red').find((v) => x.owner[v] === 'neutral')!; G.guardOf(x, t)!.territory = null;
      G.stepAi(x); const r = G.stepAi(x)!; if (r.territory) marched++;
    }
    expect(marched).toBeGreaterThan(20); // about half of the time
  });
  it('do not take land that is not next to their own', () => {
    const s = G.newGame('blue', 3), far = TERRITORY_IDS.find((t) => s.owner[t] === 'neutral' && !G.targetsOf(s, 'red').includes(t) && !G.targetsOf(s, 'yellow').includes(t) && !G.targetsOf(s, 'black').includes(t))!;
    G.guardOf(s, far)!.territory = null; s.phase = 'ai'; s.queue = ['red', 'yellow', 'black']; s.turn = 1; // the grace round: nobody marches
    while (s.queue.length) G.stepAi(s);
    expect(s.owner[far]).toBe('neutral');
  });
  it('recover from the loss of nearly everyone', () => {
    const s = G.newGame('blue', 3); for (const w of G.roster(s, 'yellow').slice(1)) w.status = 'dead';
    expect(G.roster(s, 'yellow').length).toBe(1);
    for (let i = 0; i < 4; i++) { muster(s, 'yellow'); staff(s, 'yellow'); }
    expect(G.reserves(s, 'yellow').length).toBeGreaterThanOrEqual(3); // an army to march with, and a guard for every place
    for (const t of G.territoriesOf(s, 'yellow')) expect(G.guardOf(s, t), t).toBeTruthy();
  });
  it.each(MAJORS)('grow and keep acting for forty rounds while %s only defends', (f) => {
    const seeds = [2, 5, 11, 13]; let worst = 0, shrunk = 0;
    for (const seed of seeds) {
      const s = garrisoned(G.newGame(f, seed)), start = Object.fromEntries(others(f).map((x) => [x, G.territoriesOf(s, x).length])), quiet: Record<string, number> = {};
      wait(s, 40, (x) => { for (const r of others(f)) { quiet[r] = x.idle[r] ?? 0; worst = Math.max(worst, quiet[r]); } });
      for (const r of others(f)) { shrunk += Number(G.territoriesOf(s, r).length < start[r]); expect(G.roster(s, r).length, r).toBeGreaterThan(6); expect(s.owner[FACTIONS[r].capital!]).toBe(r); expect(G.guardOf(s, FACTIONS[r].capital!)?.defId).toBe(ARRIVALS[r][0]); }
      expect(others(f).reduce((n, r) => n + G.territoriesOf(s, r).length, 0)).toBeGreaterThan(24);
    }
    expect(shrunk).toBeLessThanOrEqual(2); // now and then one of twelve loses ground to its fellows
    expect(worst).toBeLessThanOrEqual(6); // never at rest for long
  });
  it('leave the player’s guarded places in peace after a siege while the campaign is young', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const s = garrisoned(G.newGame('red', seed)), sieges: number[] = [];
      for (let i = 0; i < 9; i++) { let n = 0; wait(s, 1, (x) => { if (x.phase === 'defenseSelect' && x.pending!.attacker !== 'neutral') n++; }); sieges.push(n); if (stageOf(s).id > 1) break; }
      sieges.forEach((n, i) => { expect(n).toBeLessThanOrEqual(1); if (n) expect(sieges[i + 1] ?? 0).toBe(0); });
    }
  });
});

describe('battles nobody plays', () => {
  it('decide the land and nothing else: no wound, no death, no capture, on either side', () => {
    let won = 0, lost = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const s = G.newGame('blue', seed), t = G.targetsOf(s, 'red').find((x) => s.owner[x] === 'black') ?? G.targetsOf(s, 'red')[0];
      const seen = JSON.stringify(Object.values(s.warriors).map((w) => [w.id, w.faction, w.hp, w.level, w.exp]));
      if (autoBattle(s, 'red', t, G.reserves(s, 'red').slice(0, 3))) won++; else { lost++; expect(s.owner[t]).not.toBe('red'); }
      expect(JSON.stringify(Object.values(s.warriors).map((w) => [w.id, w.faction, w.hp, w.level, w.exp]))).toBe(seen);
      expect(Object.values(s.warriors).filter((w) => w.status === 'dead' || w.status === 'captured')).toEqual([]);
    }
    expect(won).toBeGreaterThan(5); expect(lost).toBeGreaterThan(2); // both do happen
  });
  it('leave no trace in a long war either', () => {
    const s = garrisoned(G.newGame('yellow', 21));
    wait(s, 30, (x) => { for (const w of Object.values(x.warriors)) if (w.faction !== 'yellow') { expect(w.hp, w.id).toBe(G.maxHpOf(w)); expect(w.status, w.id).not.toBe('dead'); } });
  });
});

describe('independent groups', () => {
  it('go for the player first, for the unguarded and weakly held before the strong, and only next door', () => {
    let chosen = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const s = garrisoned(G.newGame('blue', seed)); s.turn = 6;
      const reach = TERRITORY_IDS.filter((t) => s.owner[t] === 'blue' && TERRITORIES[t].adjacent.some((a) => s.owner[a] === 'neutral')), bare = reach.find((t) => !TERRITORIES[t].capital)!;
      G.guardOf(s, bare)!.territory = null;
      const p = planNeutral(s); if (!p) continue; chosen++;
      expect(p.target).toBe(bare); expect(TERRITORIES[p.target].adjacent).toContain(p.from);
    }
    expect(chosen).toBeGreaterThan(10);
  });
  it('turn on others only when no place of the player is in reach', () => {
    let other = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const s = G.newGame('blue', seed); s.turn = 6;
      expect([undefined, 'blue']).toContain(s.owner[planNeutral(s)?.target ?? '']);
      for (const t of TERRITORY_IDS) if (s.owner[t] === 'blue') for (const a of TERRITORIES[t].adjacent) if (s.owner[a] === 'neutral') { s.owner[a] = 'blue'; const g = G.guardOf(s, a); if (g) g.territory = null; }
      for (const t of TERRITORY_IDS) if (s.owner[t] === 'neutral' && TERRITORIES[t].adjacent.some((a) => s.owner[a] === 'blue')) { const g = G.guardOf(s, t); if (g) g.territory = null; }
      const p = planNeutral(s); if (p) { other++; expect(s.owner[p.target]).not.toBe('blue'); }
    }
    expect(other).toBeGreaterThan(5);
  });
});

describe('the black nation', () => {
  it('is a nation like the others: capital, land, people, colours, book, relics, bonus', () => {
    const s = G.newGame('black', 4);
    expect([s.owner.tengen, FACTIONS.black.capital, SCHOOL_OF.black]).toEqual(['black', 'tengen', 'gun']);
    expect(G.roster(s, 'black').filter((w) => G.isNamed(w.defId)).length).toBe(7);
    expect(Object.values(RELICS).filter((r) => r.home === 'black').length).toBeGreaterThanOrEqual(Object.values(RELICS).filter((r) => r.home === 'red').length);
    expect(RECRUIT_IDS.filter((id) => WARRIORS[id].home === 'black').length).toBeGreaterThanOrEqual(3);
    const start = startingDeck('black'); expect([start.length, start.filter((id) => CARDS[id].name === '殴る').length, start.filter((id) => CARDS[id].name === '守る').length]).toEqual([11, 5, 4]);
    expect(start.slice(9).every((id) => /弾/.test(describeCard(CARDS[id])))).toBe(true); // both of its own cards are about ammunition
  });
  const gun = (...hand: string[]) => { const x = battle({ school: 'gun', deck: startingDeck('black') }); give(x.b, ...hand); x.b.energy = 9; for (const u of x.b.units) { u.hp = u.maxHp = 500; u.block = 0; } return x; };
  const lost = (b: BattleState, i: number) => b.units[i].maxHp - b.units[i].hp;
  it('fires rounds that must be loaded: without enough of them a card cannot be played', () => {
    const { b, r } = gun('tanegashima', 'tanegashima', 'hayagou', 'tanegashima'); b.ammo = 1;
    expect(playCard(b, 900, 3, r)).not.toBeNull(); expect([lost(b, 3), b.ammo]).toEqual([worth('tanegashima'), 0]);
    expect(playCard(b, 901, 3, r)).toBeNull();
    playCard(b, 902, null, r); expect(b.ammo).toBe(worth('hayagou')); expect(playCard(b, 901, 3, r)).not.toBeNull(); expect(b.ammo).toBe(worth('hayagou') - 1);
  });
  it('starts loaded, loads one round by itself each turn, and never beyond what can be carried', () => {
    const { b, r } = battle({ school: 'gun', deck: startingDeck('black') }); expect(b.ammo).toBe(3);
    endTurn(b, r); expect(b.ammo).toBe(4); for (let i = 0; i < 4 && b.phase === 'player'; i++) { for (const u of b.units) u.hp = u.maxHp; endTurn(b, r); } expect(b.ammo).toBe(6);
    expect(battle().b.ammo).toBe(0); // the other nations have no guns
  });
  it('pierces, bursts, fires rapidly and at everyone', () => {
    const p = gun('senri'); p.b.units[3].block = 50; playCard(p.b, 900, 3, p.r); expect([lost(p.b, 3), p.b.units[3].block]).toEqual([worth('senri'), 50]);
    const s = gun('hourokuhiya'); playCard(s.b, 900, 3, s.r); expect([3, 4, 5].map((i) => lost(s.b, i))).toEqual([15, 9, 9]);
    const a = gun('souja'); a.b.ammo = 3; a.b.energy = 3; playCard(a.b, 900, null, a.r); expect([...[3, 4, 5].map((i) => lost(a.b, i)), a.b.ammo]).toEqual([30, 30, 30, 1]);
    const f = gun('uchitsukushi'); f.b.ammo = 5; playCard(f.b, 900, 3, f.r); expect([lost(f.b, 3), f.b.ammo]).toEqual([5 * worth('uchitsukushi'), 0]);
  });
  it('sets up cannons that go off later, or at once when lit', () => {
    const { b, r } = gun('oodutsu', 'oodutsu', 'tenka'); playCard(b, 900, null, r); playCard(b, 901, null, r); expect([b.cannons.length, lost(b, 3)]).toEqual([2, 0]);
    playCard(b, 902, null, r); expect([b.cannons.length, lost(b, 3)]).toEqual([1, 37]);
    for (const u of b.units) u.block = 0; b.units.slice(3).forEach((u) => { u.intent = null; }); endTurn(b, r); expect(b.cannons.length).toBe(0); expect(lost(b, 3)).toBeGreaterThanOrEqual(37 + 25);
  });
  it('loose powder strengthens the next shot only', () => {
    const { b, r } = gun('kayakudutsu', 'naguru_black', 'tanegashima', 'tanegashima'); playCard(b, 900, null, r); playCard(b, 901, 4, r); expect(lost(b, 4)).toBe(10);
    playCard(b, 902, 3, r); expect(lost(b, 3)).toBe(worth('tanegashima') + worth('kayakudutsu')); playCard(b, 903, 3, r); expect(lost(b, 3)).toBe(2 * worth('tanegashima') + worth('kayakudutsu'));
  });
  it('owns the guns: no other book, colourless cards included, has a card about firearms', () => {
    const guns = /弾|銃|鉄砲|大筒|火薬|砲|焙烙/;
    for (const c of [...others('black').flatMap(bookOf), ...FREE_POOL]) expect(`${c.name} ${describeCard(c)} ${cardTags(c).map((t) => t[0]).join()}`, c.id).not.toMatch(guns);
    for (const f of others('black')) for (const id of ARRIVALS[f]) expect(WARRIORS[id].technique.effects.some((e) => ['load', 'powder', 'cannon'].includes(e.type)), id).toBe(false);
  });
  it('is one step harder as a rival; whoever leads the nation that has it easiest meets stronger rivals, and black fights on the map without hidden help', () => {
    const at = (f: MajorId, progress = 0) => { const g = G.newGame(f, 5); g.progress = progress; for (const m of MAJORS) if (m !== f) drill(g, m); return g; };
    const level = (g: GameState, f: MajorId) => { const l = G.roster(g, f).filter((w) => !G.isNamed(w.defId) && w.role !== 'escort').map((w) => w.level); return l.reduce((n, x) => n + x, 0) / l.length; };
    const s = at('blue'), later = LEVEL_EVERY * 3;
    expect(level(s, 'black')).toBe(level(s, 'red') + 2); expect(edgeOf(s, 'black').bulk).toBeGreaterThan(edgeOf(s, 'red').bulk);
    expect([level(at('yellow', later), 'red'), level(at('blue', later), 'red'), level(at('black', later), 'red')]).toEqual([6, 4, 4]);
    expect(edgeOf(at('black'), 'black')).toMatchObject({ level: 0, levy: 0 }); expect(edgeOf(at('black'), 'red')).toEqual(edgeOf(at('red'), 'blue'));
    const power = (g: GameState, f: MajorId) => G.defenseParty(g, FACTIONS[f].capital!).reduce((n, u) => n + G.unitPower(u) * (u.bulk ?? 1), 0);
    expect(G.defenseParty(s, FACTIONS.black.capital!).slice(1).map((u) => u.defId)).toEqual(MUSTER.black[(LORDS[0].guard + 1) as Stage].guard); // its lord stands among the elite of the next stage
    expect(G.defenseParty(at('black'), FACTIONS.red.capital!).slice(1).map((u) => u.defId)).toEqual(MUSTER.red[LORDS[0].guard].guard);
    expect(power(s, 'black')).toBeGreaterThan(power(s, 'red') * 1.1); expect(power(s, 'black')).toBeLessThan(power(s, 'red') * 2);
  });

});

describe('bonuses for taking a capital', () => {
  it('are four different ones, each worth having in battle', () => {
    const all = MAJORS.map((f) => JSON.stringify([CAPITAL_BONUS[f].energy, CAPITAL_BONUS[f].draw, CAPITAL_BONUS[f].mana, CAPITAL_BONUS[f].mods])); expect(new Set(all).size).toBe(4);
    expect(capitalParams([])).toEqual({ energy: 3, draw: 5, manaRegen: 50 });
    const { b, r } = battle({ land: { ally: CAPITAL_BONUS.black.mods!, enemy: {} } }); b.units.slice(3).forEach((u) => { u.block = 0; }); const was = b.units[3].hp; endTurn(b, r); expect(was - b.units[3].hp).toBeGreaterThan(0);
  });
});

describe('people', () => {
  it('spirits ask for far less than a human of the same worth, but not all of them for nothing', () => {
    const y = Object.values(WARRIORS).filter((w) => w.yokai && !w.mob), h = Object.values(WARRIORS).filter((w) => !w.yokai && !w.mob && w.worth > 0);
    expect(y.length).toBeGreaterThanOrEqual(8); expect(FOLK_IDS.filter((id) => WARRIORS[id].yokai).length).toBeGreaterThanOrEqual(4);
    const share = (l: typeof y) => l.reduce((n, w) => n + w.salary / w.worth, 0) / l.length;
    expect(share(y)).toBeLessThan(share(h) * 0.3); expect(y.some((w) => w.salary > 0)).toBe(true);
    const pay = (l: typeof y) => l.reduce((n, w) => n + w.salary, 0) / l.length; expect(pay(h.filter((w) => !w.recruit))).toBeGreaterThan(pay(h.filter((w) => w.recruit)));
  });
});

describe('the four stages of a campaign', () => {
  /** Plays forty rounds and takes the capitals of the listed nations at the given rounds, without a battle. Returns the round each stage began. */
  function campaign(player: MajorId, falls: Array<[number, MajorId]>, seed = 9, expand = false) {
    const s = garrisoned(G.newGame(player, seed)), began: Partial<Record<Stage, number>> = {}, progress: number[] = [];
    for (let i = 0; i < 44; i++) {
      for (const [turn, f] of falls) if (turn === s.turn) { G.conquer(s, FACTIONS[f].capital!, player); expect(s.eliminated).toContain(f); }
      if (expand) for (const t of G.targetsOf(s, player).filter((x) => s.owner[x] === 'neutral').slice(0, 1)) G.conquer(s, t, player);
      began[stageOf(s).id] ??= s.turn; progress.push(s.progress);
      if (others(player).some((f) => !s.eliminated.includes(f))) wait(s, 1); else { s.turn++; advance(s); }
    }
    progress.forEach((p, i) => { if (i) expect(p).toBeGreaterThan(progress[i - 1]); });
    return { began, s };
  }
  const orders: Array<[string, MajorId, Array<[number, MajorId]>, boolean]> = [
    ['red, blue, yellow', 'black', [[8, 'red'], [18, 'blue'], [30, 'yellow']], false],
    ['yellow, red, blue', 'black', [[8, 'yellow'], [18, 'red'], [30, 'blue']], false],
    ['blue, yellow, red', 'black', [[8, 'blue'], [18, 'yellow'], [30, 'red']], false],
    ['nobody, while spreading over the open country', 'blue', [], true],
    ['nobody, sitting still', 'red', [], false],
    ['black first', 'yellow', [[4, 'black']], false],
    ['everyone at once', 'red', [[6, 'black'], [7, 'blue'], [8, 'yellow']], false],
  ];
  it.each(orders)('come one after the other whoever falls: %s', (_, player, falls, expand) => {
    const { began } = campaign(player, falls, 9, expand);
    expect(Object.keys(began)).toEqual(['1', '2', '3', '4']);
    expect(began[1]).toBe(1);
    // Rounds count the most, so that the beginning of a stage differs by a few rounds at most between any two campaigns.
    for (const [id, from] of [[2, 7], [3, 14], [4, 22]] as const) { expect(began[id]!).toBeLessThanOrEqual(from); expect(began[id]!).toBeGreaterThanOrEqual(from - 8); }
  });
  it('do not depend on which nation fell', () => {
    const at = (f: MajorId) => campaign('black', [[8, f]]).began;
    const [a, b, c] = others('black').map(at);
    for (const id of [2, 3, 4] as const) expect(Math.max(a[id]!, b[id]!, c[id]!) - Math.min(a[id]!, b[id]!, c[id]!)).toBeLessThanOrEqual(3);
  });
  it('are announced once each and explain what is coming', () => {
    const s = G.newGame('blue', 1); expect(G.stageNews(s)).toBeNull();
    s.progress = STAGES[1].from; expect(G.stageNews(s)!.id).toBe(2); G.seeStage(s); expect(G.stageNews(s)).toBeNull();
    for (const x of STAGES) { expect(x.text.length).toBeGreaterThan(20); expect(x.signs.length).toBeGreaterThanOrEqual(3); }
    expect(nextStage(STAGES[3].from)).toBeNull(); expect(stageAt(0).id).toBe(1); expect(CONSOLIDATION).toBeGreaterThan(1);
  });
  it('bring other groups to the open country, one by one, and never the same with more HP', () => {
    const s = garrisoned(G.newGame('blue', 7)), share = (tier: number) => { const g = Object.values(s.warriors).filter((w) => w.faction === 'neutral' && w.band && w.territory); return g.filter((w) => ENCOUNTER[w.band!].tier === tier).length / g.length; };
    expect(share(1)).toBe(1);
    let last = 1; for (let i = 0; i < 40; i++) { wait(s, 1); const now = share(1); if (stageOf(s).id === 2) expect(last - now).toBeLessThan(0.55); last = now; } // no sudden jump
    expect(share(1)).toBe(0); expect(share(4)).toBeGreaterThan(0.5);
    for (const l of LINEAGES) { const forms = [...new Set(l.forms)]; expect(forms.length, l.name).toBeGreaterThanOrEqual(3); expect(new Set(forms.map((f) => JSON.stringify(foeOf(f).moves))).size, l.name).toBe(forms.length); expect(new Set(forms.map((f) => WARRIORS[f].name)).size).toBe(forms.length); }
    for (const e of ENCOUNTERS.filter((x) => x.grows)) expect(ENCOUNTER[e.grows!].tier, e.id).toBeGreaterThan(e.tier);
  });
  it('bring other soldiers, more generals and higher levels to every nation, within bounds', () => {
    for (const f of MAJORS) for (const id of [2, 3, 4] as Stage[]) {
      const was = new Set([...MUSTER[f][(id - 1) as Stage].soldiers]); expect(MUSTER[f][id].soldiers.some((x) => !was.has(x)), `${f} ${id}`).toBe(true);
      expect(JSON.stringify(MUSTER[f][id].guard)).not.toBe(JSON.stringify(MUSTER[f][(id - 1) as Stage].guard)); expect(STAGES[id - 1].generals).toBeGreaterThan(STAGES[id - 2].generals);
    }
    const s = G.newGame('blue', 2); const named = () => G.roster(s, 'red').filter((w) => G.isNamed(w.defId)).length, few = named();
    s.progress = STAGES[3].from; for (let i = 0; i < 9; i++) arrive(s, 'red', 1); expect(named()).toBeGreaterThan(few + 3);
    s.progress = 500; expect(campaignLevel(s)).toBe(LEVEL_CAP);
  });
  it.each(MAJORS)('leave the lord of %s as they are: it is the seats already taken that make them harder, each with more ways to fight', (f) => {
    const lord = ARRIVALS[f][0], phases = foeOf(lord).phases!; expect(phases.map((p) => p.stage)).toEqual([2, 3, 4]);
    const player = others(f)[0], names: string[][] = [];
    for (const [nth, id] of [[0, 1], [0, 4], [1, 2], [2, 4]] as Array<[number, Stage]>) {
      const s = G.newGame(player, 2), def = LORDS[nth]; s.conqueredCapitals = MAJORS.filter((x) => x !== f && x !== player).slice(0, nth).map((x) => FACTIONS[x].capital!); s.progress = STAGES[id - 1].from; s.turn = 20; arrive(s, f, 9); advance(s); s.progress = STAGES[id - 1].from;
      const seat = FACTIONS[f].capital!, door = TERRITORIES[seat].adjacent[0]; s.owner[door] = player;
      G.startAttack(s, seat, G.reserves(s, player).slice(0, 3).map((w) => w.id));
      const b = s.battle!, boss = b.units[3]; expect(boss.defId).toBe(lord); expect(b.units.slice(4).map((u) => u.defId)).toEqual(MUSTER[f][Math.min(4, def.guard + (EDGE[f]?.guard ?? 0)) as Stage].guard);
      const seen = new Set<string>(); b.units.slice(0, 3).forEach((u) => { u.maxHp = u.hp = 9999; });
      for (const pct of [100, 70, 45, 20]) { boss.hp = Math.min(boss.hp, Math.ceil((boss.maxHp * pct) / 100)); give(b, 'inazuma'); b.energy = 3; boss.block = 0; boss.status.evade = 0; playCard(b, 900, 3, s); seen.add(habits(boss).moves.map((m) => m.name).join()); }
      expect(seen.size, `${f} ${nth}`).toBe(1 + def.forms);
      names.push([...seen]);
    }
    expect(new Set(names[3]).size).toBe(4);
  });
});

describe('saves from before the fourth nation', () => {
  /** What version 8 looked like: the great castle held by nobody, no stages. */
  const old = (player: 'red' | 'blue' | 'yellow', turn: number) => {
    const o = JSON.parse(G.serialize(G.newGame(player, 6))); o.version = 8; o.turn = turn;
    for (const k of ['progress', 'stageSeen', 'idle', 'sieges', 'respite', 'settled']) delete o[k];
    for (const [id, w] of Object.entries(o.warriors) as Array<[string, { faction: string; status: string; territory: string | null; band?: string }]>) if (w.faction === 'black' || w.status === 'away') delete o.warriors[id];
    for (const t of TERRITORY_IDS) if (o.owner[t] === 'black') o.owner[t] = 'neutral';
    o.deck.push('houroku', 'teppou'); o.relics = ['tamabukuro', 'hinawa'];
    return JSON.stringify(o);
  };
  it.each([['red', 3], ['blue', 30], ['yellow', 90]] as const)('%s in round %i: the black nation rises around the great castle, and gun cards and relics become others', (f, turn) => {
    const s = G.deserialize(old(f, turn))!; expect(s.version).toBe(G.SAVE_VERSION);
    expect([s.owner.tengen, G.guardOf(s, 'tengen')?.defId]).toEqual(['black', 'tenzen']);
    for (const id of [...s.deck, ...s.relics]) expect(JSON.stringify(CARDS[id] ?? RELICS[id])).not.toMatch(/"gun"|"home":"black"/);
    expect(s.relics.length).toBe(2); expect(s.progress).toBeLessThan(STAGES[2].from); expect(G.stageNews(s)?.id ?? 1).toBeLessThanOrEqual(2);
    expect(G.deserialize(G.serialize(s))).toEqual(s);
    garrisoned(s); wait(s, 3); expect(s.turn).toBe(turn + 3);
  });
});

it('a battle carries the stage it is fought in', () => {
  const u = (defId: string) => ({ warriorId: null, defId, level: 1 });
  const { battle: b } = createBattle({ kind: 'offense', attacker: 'blue', defender: 'red', territory: null, terrain: 'plain', deck: startingDeck('blue'), params: capitalParams(), allies: ['kaidou', 'isogai', 'shizuku'].map(u), enemies: ['enjou', 'ashigaru', 'ashigaru'].map(u), stage: 3 }, { rng: 1 });
  expect(b.stage).toBe(3);
});
