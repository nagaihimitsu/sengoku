import { describe, expect, it } from 'vitest';
import { CARDS, LEGENDS, SCHOOL_OF } from '../src/data/cards';
import { CONFIRMED, PROVISIONAL as P } from '../src/data/config';
import { DUNGEONS, DUNGEON_SITES, dungeonFoesOf, TALES } from '../src/data/dungeons';
import { MAJORS } from '../src/data/factions';
import { foeOf } from '../src/data/foes';
import { ITEMS } from '../src/data/items';
import { RELICS } from '../src/data/relics';
import { TERRITORIES } from '../src/data/territories';
import { WARRIORS } from '../src/data/warriors';
import { canRetreat, retreat } from '../src/engine/battle';
import * as D from '../src/engine/dungeon';
import * as Sites from '../src/engine/sites';
import * as G from '../src/engine/strategy';
import type { DungeonState, GameState, MajorId, SiteFx, StepKind } from '../src/engine/types';

/** The player holds the castle, one of theirs governs it, and its first story has been told. */
function castle(site: string, seed = 5, f: MajorId = 'blue'): GameState {
  const s = G.newGame(f, seed);
  s.merchant.wins = -99;
  if (s.owner[site] !== f) G.conquer(s, site, f);
  s.phase = 'player';
  G.assign(s, G.reserves(s, f)[0].id, site, 'admin');
  s.sites.done.push(site);
  return s;
}
const three = (s: GameState, site: string) => D.dungeonPool(s, site).slice(0, 3).map((w) => w.id);
/** The same, with the labyrinth found and a party of three inside, in front of the entrance. */
function inside(site = 'soukai', seed = 5, set: Partial<DungeonState> = {}, f: MajorId = 'blue'): GameState {
  const s = castle(site, seed, f);
  Object.assign(s.dungeons[site], { found: true, ...set });
  expect(D.enterDungeon(s, site, three(s, site))).toBe(true);
  return s;
}
/** Ends the running battle and reads its result. The dead of the losing side stay on their feet, so that a test can go on. */
function settle(s: GameState, won: boolean, hp?: number[]) {
  const b = s.battle!;
  b.units.filter((u) => u.side === (won ? 'enemy' : 'ally')).forEach((u) => { u.state = 'down'; u.hp = 0; });
  if (hp) b.units.filter((u) => u.side === 'ally').forEach((u, i) => { u.hp = hp[i]; u.state = hp[i] ? 'up' : 'down'; });
  b.phase = won ? 'won' : 'lost';
  const r = G.finishBattle(s)!;
  G.closeResult(s, null);
  return r;
}
/** Everybody back on their feet, somebody in the castle, and an action to spend: the same people could go down again. */
function regroup(s: GameState, site: string): void {
  for (const w of Object.values(s.warriors)) if (w.faction === 'blue' && w.status === 'dead') Object.assign(w, { status: 'alive', territory: null });
  for (const w of G.roster(s, 'blue')) w.hp = G.maxHpOf(w);
  if (!G.tellerOf(s, site)) expect(G.assign(s, G.reserves(s, 'blue')[0].id, site)).toBe(true);
  s.actions = 2;
  expect(D.enterDungeon(s, site, three(s, site))).toBe(true);
}
const stage = (s: GameState): string => s.dungeon!.stage; // widened, for it changes with every call
const dungeonOf = (s: GameState) => s.dungeons[s.dungeon!.site];
/** Tells a story to its end, always with the given choice; fights on the way are won. */
function tell(s: GameState, choice = 0) {
  for (let i = 0; s.phase !== 'dungeon' && s.phase !== 'player' && i < 30; i++) {
    if (s.phase === 'result') { G.closeResult(s, null); continue; }
    const e = s.event!, o = e.stage === 'choose' ? Sites.currentOptions(s) : [];
    if (e.stage === 'choose') { const ok = o.map((x, n) => ({ x, n })).filter(({ x }) => Sites.affordable(s, x)); expect(Sites.chooseOption(s, ok[choice % ok.length].n)).toBe(true); }
    else if (e.stage === 'pick') Sites.pickSiteCard(s, e.cards[0]);
    else if (e.stage === 'offer') Sites.giveUpItem(s, 0);
    else if (e.stage === 'remove' || e.stage === 'swap') Sites.giveUpCard(s, 0);
    else if (e.stage === 'party') { expect(D.fightInDungeon(s)).not.toBeNull(); settle(s, true); }
    else Sites.leaveSite(s);
  }
}
/** Meets everything on the way, wins every fight and takes something out of every chest. Returns when a staircase or the hoard is reached. */
function walk(s: GameState): StepKind[] {
  const met: StepKind[] = [];
  for (let i = 0; i < 20 && stage(s) === 'walk'; i++) {
    met.push(D.explore(s)!);
    if (s.phase === 'event') tell(s);
    if (stage(s) === 'chest' && D.openChest(s) === 'mimic') { D.fightInDungeon(s); settle(s, true); }
    if (stage(s) === 'loot') expect(D.takeLoot(s, 'card', D.lootNow(s)!.cards[0])).toBe(true);
    if (stage(s) === 'foe') { D.fightInDungeon(s); settle(s, true); }
  }
  return met;
}

describe('labyrinths: finding the way down', () => {
  it('lie under exactly the four castles, every one of which has a first story', () => {
    expect([...DUNGEON_SITES].sort()).toEqual(['kurogane', 'mukuro', 'shiomi', 'soukai']);
    expect(DUNGEON_SITES.map((t) => TERRITORIES[t].name).sort()).toEqual(['汐見城', '蒼海城', '骸城', '黒鉄山城'].sort());
    for (const t of DUNGEON_SITES) expect(TERRITORIES[t].kind).toBe('castle');
  });
  it.each(DUNGEON_SITES)('%s: only after the first story, only while someone governs the castle, and not at once', (site) => {
    const s = castle(site); s.sites.done = [];
    for (let i = 0; i < 40; i++) D.rollSigns(s);
    expect(s.dungeons[site].noticed).toBe(false); // the first story has not been told
    s.sites.done = [site];
    const g = G.adminsOf(s, site)[0];
    for (const [to, role] of [[null, 'defense'], [site, 'defense']] as const) { // nobody is there, or only a defender
      G.assign(s, g.id, to, role);
      for (let i = 0; i < 40; i++) D.rollSigns(s);
      expect(s.dungeons[site].noticed).toBe(false);
    }
    G.assign(s, g.id, site, 'admin'); s.owner[site] = 'red';
    for (let i = 0; i < 40; i++) D.rollSigns(s);
    expect(s.dungeons[site].noticed).toBe(false); // nor is it the player's
    s.owner[site] = 'blue';
    const waits = Array.from({ length: 200 }, (_, seed) => { const x = castle(site, 5); x.rng = seed * 7919 + 1; let n = 0; while (!x.dungeons[site].noticed && n < 20) { D.rollSigns(x); n++; } return n; });
    expect(Math.max(...waits)).toBeLessThan(8); // the chance grows
    expect(new Set(waits).size).toBeGreaterThan(2);
    expect(waits.filter((n) => n === 1).length / 200).toBeGreaterThan(P.signChance - 0.12); expect(waits.filter((n) => n === 1).length / 200).toBeLessThan(P.signChance + 0.12);
  });
  it.each(DUNGEON_SITES)('%s: the second story costs no action like any other, opens the way for good, and is never told again', (site) => {
    let s = castle(site);
    expect([Sites.siteStatus(s, site), Sites.visitSite(s, site)]).toEqual(['done', false]);
    s.dungeons[site].noticed = true;
    expect(Sites.siteStatus(s, site)).toBe('available');
    expect(D.entryRefusal(s, site)).not.toBeNull();
    expect(Sites.visitSite(s, site)).toBe(true);
    expect([s.actions, s.event!.tale]).toEqual([2, `${site}.door`]);
    expect(Sites.taleOf(s.event!)).toBe(DUNGEONS[site].door);
    expect(DUNGEONS[site].door.nodes.start.options.length).toBeGreaterThanOrEqual(2);
    tell(s, 1);
    expect([s.phase, s.dungeons[site].found, Sites.siteStatus(s, site)]).toEqual(['player', true, 'open']);
    s = G.deserialize(G.serialize(s))!;
    for (let i = 0; i < 40; i++) D.rollSigns(s);
    expect([s.dungeons[site].noticed, Sites.siteStatus(s, site), Sites.visitSite(s, site)]).toEqual([false, 'open', false]);
  });
  it('every way through the second story leads to the way down', () => {
    for (const site of DUNGEON_SITES) for (let c = 0; c < 3; c++) for (let seed = 1; seed < 6; seed++) { const s = castle(site, seed); s.dungeons[site].noticed = true; Sites.visitSite(s, site); tell(s, c); expect(s.dungeons[site].found, `${site} ${c}`).toBe(true); }
  });
});

describe('labyrinths: the party', () => {
  it('is one to three different people who are free, hold the castle or stand beside it, with the wounds they have', () => {
    const s = castle('soukai'); s.dungeons.soukai.found = true;
    const pool = D.dungeonPool(s, 'soukai'), ids = pool.map((w) => w.id), far = G.roster(s, 'blue').find((w) => w.territory && w.territory !== 'soukai' && !TERRITORIES.soukai.adjacent.includes(w.territory))!;
    expect(pool.some((w) => w.territory === 'soukai')).toBe(true);
    for (const bad of [[], [ids[0], ids[0]], [ids[0], ids[0], ids[1]], [ids[0], ids[1], far.id], [ids[0], ids[1], 'enjou'], [...ids.slice(0, 3), ids[3] ?? far.id]]) expect(D.enterDungeon(s, 'soukai', bad)).toBe(false);
    expect([s.actions, s.dungeon]).toEqual([2, null]); // refused without spending anything
    s.warriors[ids[1]].hp = 17;
    expect(D.enterDungeon(s, 'soukai', ids.slice(0, 3))).toBe(true);
    expect([s.phase, s.actions, s.dungeon!.party]).toEqual(['dungeon', 1, ids.slice(0, 3)]);
    expect(D.partyOf(s)[1]).toBe(s.warriors[ids[1]]); // the warrior, not a copy
    expect(D.partyOf(s)[1].hp).toBe(17);
  });
  it('cannot go down when the castle is lost, or nobody holds it', () => {
    const s = castle('soukai'); s.dungeons.soukai.found = true;
    const t = G.deserialize(G.serialize(s))!; for (const w of D.dungeonPool(t, 'soukai').slice(2)) w.status = 'dead';
    expect(D.entryRefusal(t, 'soukai')).toBeNull(); // two will do, and so will one
    for (const w of D.dungeonPool(t, 'soukai')) w.status = 'dead'; expect(D.entryRefusal(t, 'soukai')).not.toBeNull();
    const u = G.deserialize(G.serialize(s))!; G.adminsOf(u, 'soukai')[0].territory = null; expect(D.entryRefusal(u, 'soukai')).not.toBeNull();
    const v = G.deserialize(G.serialize(s))!; v.owner.soukai = 'red'; expect(D.entryRefusal(v, 'soukai')).not.toBeNull();
    s.actions = 0; expect(D.entryRefusal(s, 'soukai')).toContain('行動');
  });
  it('a descent costs one action, also right after the story that found the way', () => {
    const s = castle('mukuro'); s.dungeons.mukuro.noticed = true; Sites.visitSite(s, 'mukuro'); tell(s);
    expect(s.actions).toBe(2); s.actions = 0; expect(D.entryRefusal(s, 'mukuro')).toContain('行動'); s.actions = 1;
    expect([D.entryCost(s, 'mukuro'), D.enterDungeon(s, 'mukuro', three(s, 'mukuro')), s.actions]).toEqual([1, true, 0]);
    D.goHome(s); D.leaveDungeon(s);
    expect(D.entryCost(s, 'mukuro')).toBe(1);
  });
  it('whoever walks ahead leads the fight; medicine heals between two steps and is used up', () => {
    const s = inside(); D.descend(s);
    const [a, b] = s.dungeon!.party, w = s.warriors[a];
    expect(D.takeLead(s, b)).toBe(true); expect(D.takeLead(s, 'enjou')).toBe(false);
    s.items = ['hiya', 'kizugusuri']; w.hp = 5;
    expect(D.mend(s, 0, a)).toBe(false); // nothing that heals
    expect(D.mend(s, 1, a)).toBe(true);
    expect([w.hp, s.items]).toEqual([25, ['hiya']]);
    Object.assign(dungeonOf(s), { open: { kind: 'enemy', pack: 0 } }); s.dungeon!.stage = 'foe';
    D.fightInDungeon(s);
    expect(s.battle!.units[0]).toMatchObject({ warriorId: b, leader: true });
  });
});

describe('labyrinths: walking', () => {
  it('a step brings stairs, enemies, a chest, a trap or an event with 40, 30, 10, 10 and 10 per cent', () => {
    expect(CONFIRMED.stepOdds).toEqual({ stairs: 40, enemy: 30, chest: 10, trap: 10, event: 10 });
    const s = G.newGame('blue', 1), n: Record<string, number> = {}, all = 20000;
    for (let i = 0; i < all; i++) { const k = D.rollStep(s, i % 2); n[k] = (n[k] ?? 0) + 1; }
    for (const [k, odds] of Object.entries(CONFIRMED.stepOdds)) expect(Math.abs((100 * n[k]) / all - odds), k).toBeLessThan(1.3);
  });
  it('after two other things on a floor the next step is always the stairs, and the count starts over below', () => {
    const s = G.newGame('blue', 1);
    for (let i = 0; i < 500; i++) expect(D.rollStep(s, 2)).toBe('stairs');
    const longest = new Set<number>();
    for (let seed = 1; seed <= 60; seed++) {
      const x = inside(DUNGEON_SITES[seed % 4], seed);
      for (let floor = 1; floor <= 5; floor++) {
        D.descend(x);
        expect([dungeonOf(x).floor, dungeonOf(x).steps, dungeonOf(x).stairs]).toEqual([floor, 0, false]);
        for (const w of D.partyOf(x)) w.hp = G.maxHpOf(w);
        const met = walk(x);
        if (x.dungeon!.stage === 'out') break; // somebody fell in a story: the rest is told elsewhere
        expect(met[met.length - 1]).toBe('stairs'); expect(met.length).toBeLessThanOrEqual(3); expect(met.slice(0, -1)).not.toContain('stairs');
        longest.add(met.length);
        expect(x.dungeon!.stage).toBe('gate');
      }
    }
    expect([...longest].sort()).toEqual([1, 2, 3]);
  });
  it('every kind of step leads to what it says', () => {
    const seen = new Map<StepKind, string>();
    for (let seed = 1; seen.size < 5 && seed < 200; seed++) { const s = inside('kurogane', seed); D.descend(s); const k = D.explore(s)!; seen.set(k, s.phase === 'event' ? `${s.phase}:${s.event!.tale!.includes('.t') ? 'trap' : 'event'}` : s.dungeon!.stage); }
    expect(Object.fromEntries(seen)).toEqual({ stairs: 'gate', enemy: 'foe', chest: 'chest', trap: 'event:trap', event: 'event:event' });
  });
  it('is written down step by step: a reload changes nothing, and what is waiting still waits', () => {
    for (let seed = 1; seed < 40; seed++) {
      let s = inside('shiomi', seed); D.descend(s); D.explore(s);
      const was = JSON.stringify([s.dungeon, s.dungeons, s.phase, s.event]);
      s = G.deserialize(G.serialize(s))!;
      expect(JSON.stringify([s.dungeon, s.dungeons, s.phase, s.event])).toBe(was);
    }
  });
  it('steps cost no actions, and nothing else on the map can be done meanwhile', () => {
    const s = inside(); D.descend(s); walk(s);
    expect(s.actions).toBe(1);
    expect([G.canAttack(s, 'n19'), G.canOccupy(s, 'n19'), G.assign(s, G.reserves(s, 'blue')[0].id, 'aomine')]).toEqual([false, false, false]);
  });
});

describe('labyrinths: fights', () => {
  const foe = (s: GameState) => { D.descend(s); Object.assign(dungeonOf(s), { open: { kind: 'enemy', pack: 0 }, steps: 1 }); s.dungeon!.stage = 'foe'; return s; };
  it('nobody can run away, and the ordinary battle is fought by the three with their own wounds', () => {
    const s = foe(inside()), ids = s.dungeon!.party; s.warriors[ids[2]].hp = 11;
    D.fightInDungeon(s);
    const b = s.battle!;
    expect([b.kind, canRetreat(b), b.units.length]).toEqual(['dungeon', false, 6]);
    retreat(b); expect(b.phase).toBe('player');
    expect(b.units.slice(0, 3).map((u) => u.warriorId)).toEqual(ids);
    expect(b.units[2].hp / b.units[2].maxHp).toBeLessThan(0.45); // the wound, not a fresh body; the leader's skill has already tended to it a little
    expect(b.units.slice(3).map((u) => u.defId).sort()).toEqual([...DUNGEONS.soukai.packs[0].foes].sort());
    expect(D.goHome(s)).toBe(false);
  });
  it('a victory leads on and leaves the wounds; a defeat ends the visit, and the enemy waits in the same place', () => {
    const s = foe(inside());
    const [a, b, c] = s.dungeon!.party.map((id) => s.warriors[id]);
    D.fightInDungeon(s); settle(s, true, [30, 20, 10]);
    expect([s.phase, s.dungeon!.stage, dungeonOf(s).wins, dungeonOf(s).open]).toEqual(['dungeon', 'walk', 1, null]);
    expect([a.hp, b.hp, c.hp].every((x) => x < 40)).toBe(true);
    const t = foe(inside('soukai', 9)), owner = { ...t.owner };
    D.fightInDungeon(t); const r = settle(t, false);
    expect([r.kind, r.won, t.phase, t.dungeon!.stage]).toEqual(['dungeon', false, 'dungeon', 'out']);
    expect(t.owner).toEqual(owner); // the castle above is not at stake
    for (const id of t.dungeon!.party) expect([1, undefined]).toContain(t.warriors[id]?.status === 'alive' ? t.warriors[id].hp : undefined);
    D.leaveDungeon(t);
    expect(t.phase).toBe('player');
    regroup(t, 'soukai'); D.descend(t);
    expect([t.dungeon!.stage, dungeonOf(t).floor, dungeonOf(t).open]).toEqual(['foe', 1, { kind: 'enemy', pack: 0 }]);
  });
  it('healing things drop far more often than above ground, but not every time', () => {
    const s = inside(), n = 4000; let heal = 0, any = 0, above = 0;
    for (let i = 0; i < n; i++) { const id = D.dungeonDrop(s); if (id) { any++; if (D.HEALING(ITEMS[id])) heal++; } if (G.randomItem(s, 'any') && D.HEALING(G.randomItem(s, 'any'))) above++; }
    const ordinary = (above / n) * P.itemChance;
    expect(heal / n).toBeGreaterThan(2 * ordinary);
    expect(heal / n).toBeLessThan(0.75);
    expect(any / n).toBeLessThan(0.9);
  });
  it('creatures grow with the depth and with the campaign, and belong to one labyrinth only', () => {
    const s = inside(), at = (f: number) => D.dungeonLevel(s, f);
    for (let f = 2; f <= 5; f++) expect(at(f)).toBeGreaterThan(at(f - 1));
    const early = at(3); s.progress = 30; expect(at(3)).toBeGreaterThan(early);
    const all = DUNGEON_SITES.flatMap((t) => dungeonFoesOf(t).map(([id]) => id));
    expect(new Set(all).size).toBe(all.length);
    for (const t of DUNGEON_SITES) {
      const d = DUNGEONS[t];
      expect(new Set(d.packs.map((p) => [...p.foes].sort().join())).size).toBe(d.packs.length);
      for (let f = 1; f <= 5; f++) expect(d.packs.filter((p) => p.floors[0] <= f && f <= p.floors[1]).length, `${t} ${f}`).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('labyrinths: chests', () => {
  const chest = (s: GameState) => { D.descend(s); dungeonOf(s).open = { kind: 'chest' }; dungeonOf(s).steps = 1; s.dungeon!.stage = 'chest'; return s; };
  it('one in two is a monster, which has to be beaten before the chest opens', () => {
    let mimics = 0; const n = 400, base = G.serialize(chest(inside()));
    for (let i = 0; i < n; i++) { const s = G.deserialize(base)!; s.rng = i * 7919 + 3; if (D.openChest(s) === 'mimic') mimics++; else expect(s.dungeon!.stage).toBe('loot'); }
    expect(CONFIRMED.mimicChance).toBe(0.5);
    expect(Math.abs(mimics / n - 0.5)).toBeLessThan(0.08);
    const s = chest(inside()); (dungeonOf(s).open as { mimic?: boolean }).mimic = true;
    expect([D.openChest(s), D.lootNow(s), D.passChest(s)]).toEqual(['mimic', null, false]); // once it has bitten there is no way around it
    D.fightInDungeon(s);
    expect(s.battle!.units[3].defId).toBe(DUNGEONS.soukai.mimic.foes[0]);
    settle(s, true);
    expect([s.dungeon!.stage, dungeonOf(s).chests]).toEqual(['loot', 1]);
  });
  it('a chest that has beaten the party back is still the same monster on the next visit', () => {
    const s = chest(inside()); (dungeonOf(s).open as { mimic?: boolean }).mimic = true; D.openChest(s); D.fightInDungeon(s); settle(s, false); D.leaveDungeon(s);
    regroup(s, 'soukai'); D.descend(s);
    expect([s.dungeon!.stage, D.openChest(s)]).toEqual(['chest', 'mimic']);
  });
  it('holds an item, a common relic and three different rare cards of the own kind, of which one thing can be taken, once', () => {
    for (const f of MAJORS) for (let seed = 1; seed < 9; seed++) {
      let s = chest(inside('soukai', seed, {}, f)); (dungeonOf(s).open as { mimic?: boolean }).mimic = false; D.openChest(s);
      const l = D.lootNow(s)!;
      expect(ITEMS[l.item!]).toBeTruthy(); expect(RELICS[l.relic!].rarity).toBe('common'); expect(s.relics).not.toContain(l.relic);
      expect([l.cards.length, new Set(l.cards).size]).toEqual([3, 3]);
      for (const id of l.cards) { expect(CARDS[id].rarity).toBe('rare'); expect([SCHOOL_OF[f], 'free']).toContain(CARDS[id].school); }
      s = G.deserialize(G.serialize(s))!;
      expect(D.lootNow(s)).toEqual(l); // loading rolls nothing again
      const kind = (['item', 'relic', 'card'] as const)[seed % 3], id = kind === 'card' ? l.cards[1] : l[kind]!, before = [s.items.length, s.relics.length, s.deck.length];
      expect(D.takeLoot(s, kind, kind === 'card' ? 'naguru_red' : 'nothing')).toBe(false);
      expect(D.takeLoot(s, kind, id)).toBe(true);
      expect([s.items.length, s.relics.length, s.deck.length]).toEqual(before.map((n, i) => n + Number(i === seed % 3)));
      expect([D.takeLoot(s, 'card', l.cards[0]), D.openChest(s), dungeonOf(s).open, s.dungeon!.stage]).toEqual([false, null, null, 'walk']);
    }
  });
  it('can be left alone while nobody has touched it, and is gone then', () => {
    const s = chest(inside());
    expect([D.passChest(s), s.dungeon!.stage, dungeonOf(s).open]).toEqual([true, 'walk', null]);
  });
});

describe('labyrinths: traps and events', () => {
  const options = (id: string) => Object.values(TALES[id].nodes).flatMap((n) => n.options);
  const plain = (x: SiteFx[]) => JSON.stringify(x);
  it('ten events in each labyrinth, forty in all, no two alike', () => {
    const titles = new Set<string>(), texts = new Set<string>(), shapes = new Map<string, string>();
    for (const t of DUNGEON_SITES) {
      const ids = Object.keys(DUNGEONS[t].events);
      expect(ids.length).toBe(10);
      expect(Object.keys(DUNGEONS[t].traps).length).toBeGreaterThanOrEqual(4);
      for (const id of [...ids, ...Object.keys(DUNGEONS[t].traps)]) {
        titles.add(TALES[id].title); texts.add(TALES[id].nodes.start.text);
        const shape = plain(options(id).flatMap((o) => o.outcomes.flatMap((x) => x.fx)));
        if (ids.includes(id)) { expect(shapes.get(shape), `${id} does the same as ${shapes.get(shape)}`).toBeUndefined(); shapes.set(shape, id); }
      }
    }
    const all = DUNGEON_SITES.reduce((n, t) => n + 10 + Object.keys(DUNGEONS[t].traps).length, 0);
    expect([titles.size, texts.size, shapes.size]).toEqual([all, all, 40]);
  });
  it('every one offers a real choice: different consequences, and never all of them good', () => {
    const bad = (fx: SiteFx[]) => fx.some((x) => x.t === 'hurt' || x.t === 'lose' || x.t === 'offer' || (x.t === 'gain' && x.id === 'curse') || x.t === 'fight' || x.t === 'remove' || (x.t === 'gold' && x.n < 0) || (x.t === 'omen' && JSON.stringify(x.mods).includes('-')) || (x.t === 'omen' && /start(Poison|Weak|Vuln|Bleed)/.test(JSON.stringify(x.mods))));
    for (const t of DUNGEON_SITES) for (const id of [...Object.keys(DUNGEONS[t].events), ...Object.keys(DUNGEONS[t].traps)]) {
      const start = TALES[id].nodes.start;
      expect(start.text.length, id).toBeGreaterThan(20);
      expect(start.options.length, id).toBeGreaterThanOrEqual(2);
      const ends = options(id).filter((o) => o.outcomes.some((x) => !x.goto)).map((o) => plain(o.outcomes.flatMap((x) => x.fx)));
      expect(new Set(ends).size, id).toBeGreaterThanOrEqual(2);
      const all = options(id);
      expect(all.some((o) => o.cost || o.needs || o.outcomes.some((x) => bad(x.fx) || (!x.goto && !x.fx.length))), `${id} has no price`).toBe(true);
      for (const o of all) expect(o.hint, `${id}: ${o.label} tells nothing beforehand`).toBeTruthy();
    }
  });
  it('every choice of every one reaches its end, below ground', () => {
    for (const t of DUNGEON_SITES) for (const id of [...Object.keys(DUNGEONS[t].events), ...Object.keys(DUNGEONS[t].traps)]) for (let c = 0; c < 4; c++) {
      const s = inside(t, c + 3); D.descend(s); s.money = 9000; s.items = ['hiya', 'kizugusuri'];
      const kind = id.includes('.t') ? 'trap' as const : 'event' as const;
      dungeonOf(s).open = { kind, id }; dungeonOf(s).steps = 1; s.phase = 'event';
      s.event = { site: t, tale: id, node: 'start', stage: 'choose', text: '', notes: [], todo: [], cards: [] };
      tell(s, c);
      expect([s.phase, dungeonOf(s).open], id).toEqual(['dungeon', null]);
      expect(['walk', 'out']).toContain(s.dungeon!.stage);
      expect(s.money).toBeGreaterThanOrEqual(0);
      for (const w of D.partyOf(s)) expect(w.hp).toBeGreaterThanOrEqual(1);
    }
  });
  it('an event is met once in a campaign, however often one returns', () => {
    for (let seed = 1; seed < 25; seed++) {
      const s = inside('mukuro', seed);
      for (let f = 1; f <= 5; f++) { D.descend(s); for (const w of D.partyOf(s)) w.hp = G.maxHpOf(w); walk(s); if (s.dungeon!.stage !== 'gate') break; D.goHome(s); D.leaveDungeon(s); s.actions = 2; if (!D.enterDungeon(s, 'mukuro', three(s, 'mukuro'))) break; }
      const e = s.dungeons.mukuro.events; expect(new Set(e).size).toBe(e.length);
    }
  });
});

describe('labyrinths: floors', () => {
  it('at a staircase one goes on or home; home keeps everything, and the next visit starts at the last staircase', () => {
    let s = inside('kurogane', 3);
    expect([s.dungeon!.stage, D.explore(s)]).toEqual(['gate', null]); // nothing happens before the way down is taken
    D.descend(s); walk(s); D.descend(s);
    expect([dungeonOf(s).floor, D.goHome(s)]).toEqual([2, false]); // not in the middle of a floor
    walk(s);
    const hp = D.partyOf(s).map((w) => w.hp), had = [...s.items, ...s.relics, ...s.deck], d = JSON.stringify(s.dungeons.kurogane);
    expect(D.goHome(s)).toBe(true); expect(D.leaveDungeon(s)).toBe(true);
    expect([s.phase, s.dungeon]).toEqual(['player', null]);
    expect([JSON.stringify(s.dungeons.kurogane), [...s.items, ...s.relics, ...s.deck]]).toEqual([d, had]);
    s = G.deserialize(G.serialize(s))!; s.actions = 1;
    const ids = three(s, 'kurogane'); expect(D.enterDungeon(s, 'kurogane', ids)).toBe(true);
    expect([s.dungeon!.stage, s.dungeon!.from, D.restingFloor(dungeonOf(s))]).toEqual(['gate', 2, 2]);
    const trail = dungeonOf(s).trail.length;
    D.descend(s);
    expect([dungeonOf(s).floor, dungeonOf(s).steps, dungeonOf(s).trail.length, s.dungeon!.stage]).toEqual([3, 0, trail, 'walk']); // floors 1 and 2 are not walked again
    expect(hp.length).toBe(3);
  });
  it('going down heals nobody and changes nothing in the bag', () => {
    const s = inside('shiomi', 1, { floor: 2 }); for (const w of D.partyOf(s)) w.hp = 13;
    const bag = [...s.items]; D.descend(s);
    expect([D.partyOf(s).map((w) => w.hp), s.items]).toEqual([[13, 13, 13], bag]);
  });
  it('the lord waits behind the fifth staircase, is somebody else in each labyrinth, and has ways of their own', () => {
    const names = new Set<string>(), moves = new Set<string>();
    for (const t of DUNGEON_SITES) {
      const s = inside(t, 2, { floor: 5, stairs: true });
      expect(D.nearLord(dungeonOf(s))).toBe(true); D.descend(s);
      expect(s.dungeon!.stage).toBe('boss');
      const f = D.dungeonFoes(s)!, lord = f.foes[0];
      expect([f.lord, lord]).toEqual([true, DUNGEONS[t].boss.foes[0]]);
      names.add(WARRIORS[lord].name); moves.add(JSON.stringify([foeOf(lord).moves, foeOf(lord).passive]));
      expect([foeOf(lord).moves, ...foeOf(lord).phases!.map((p) => p.moves ?? [])].flat().length).toBeGreaterThanOrEqual(8); expect(foeOf(lord).phases!.length).toBeGreaterThanOrEqual(2); // it changes twice while it falls
      expect(Object.keys(foeOf(lord).passive ?? {}).length).toBeGreaterThanOrEqual(1);
      expect([DUNGEONS[t].boss.gate, DUNGEONS[t].boss.intro, DUNGEONS[t].boss.fall].every((x) => x.length > 30)).toBe(true);
    }
    expect([names.size, moves.size]).toEqual([4, 4]);
  });
  it('the hoard: one relic from nowhere else, or one of three legendary cards; taken once, and never again', () => {
    expect(new Set(DUNGEON_SITES.map((t) => DUNGEONS[t].relic)).size).toBe(4); expect(new Set(DUNGEON_SITES.map((t) => DUNGEONS[t].card)).size).toBe(4);
    for (const f of MAJORS) for (const [i, t] of DUNGEON_SITES.entries()) {
      let s = inside(t, 4 + i, { floor: 5, stairs: true }, f); D.descend(s); D.fightInDungeon(s); settle(s, true);
      expect([s.dungeon!.stage, dungeonOf(s).bossDown, dungeonOf(s).rewarded]).toEqual(['spoils', true, false]);
      s = G.deserialize(G.serialize(s))!;
      const l = D.lootNow(s)!;
      expect(l.relic).toBe(DUNGEONS[t].relic); expect(RELICS[l.relic!].rarity).toBe('depth');
      expect([l.cards.length, new Set(l.cards).size, l.cards.includes(DUNGEONS[t].card)]).toEqual([3, 3, true]);
      for (const id of l.cards) { expect(CARDS[id].rarity).toBe('legend'); expect([SCHOOL_OF[f], 'free']).toContain(CARDS[id].school); }
      expect(D.takeLoot(s, 'item', l.cards[0])).toBe(false);
      expect(i % 2 ? D.takeLoot(s, 'relic', l.relic!) : D.takeLoot(s, 'card', l.cards[2])).toBe(true);
      expect([D.takeLoot(s, 'relic', l.relic!), D.takeLoot(s, 'card', l.cards[0]), dungeonOf(s).rewarded]).toEqual([false, false, true]);
      D.leaveDungeon(s); s.actions = 2; s = G.deserialize(G.serialize(s))!;
      expect([Sites.siteStatus(s, t), D.enterDungeon(s, t, three(s, t))]).toEqual(['done', false]);
      for (let n = 0; n < 30; n++) D.rollSigns(s);
      expect([s.dungeons[t].noticed, Sites.siteStatus(s, t)]).toEqual([false, 'done']);
    }
  });
  it('a lord who has beaten the party is met again, at the same staircase', () => {
    const s = inside('mukuro', 2, { floor: 5, stairs: true }); D.descend(s); D.fightInDungeon(s); settle(s, false); D.leaveDungeon(s);
    regroup(s, 'mukuro');
    expect([s.dungeon!.stage, D.nearLord(dungeonOf(s)), dungeonOf(s).bossDown]).toEqual(['gate', true, false]);
  });
  it('legendary cards and depth relics come from nowhere else', () => {
    expect(LEGENDS.length).toBe(20);
    const s = G.newGame('red', 1);
    for (let i = 0; i < 300; i++) { for (const kind of ['battle', 'event'] as const) for (const id of G.rollCards(s, kind)) expect(CARDS[id].rarity).not.toBe('legend'); for (const r of ['common', 'uncommon', 'rare'] as const) expect(G.randomRelic(s, r)?.rarity).not.toBe('depth'); }
  });
});

describe('labyrinths: old saves', () => {
  it('a campaign from before them starts with four undiscovered labyrinths and a full turn', () => {
    const s = G.newGame('yellow', 3), old = JSON.parse(G.serialize(s)) as Record<string, unknown>;
    old.version = 10; old.attacked = true; delete old.dungeons; delete old.dungeon; delete old.actions; delete old.built; delete old.works;
    const t = G.deserialize(JSON.stringify(old))!;
    expect([t.version, t.actions, t.built, t.works, t.dungeon, 'attacked' in t]).toEqual([s.version, 1, {}, {}, null, false]);
    expect(Object.keys(t.dungeons).sort()).toEqual([...DUNGEON_SITES].sort());
    expect(Object.values(t.dungeons).every((d) => !d.found && !d.noticed && d.floor === 0)).toBe(true);
  });
});
