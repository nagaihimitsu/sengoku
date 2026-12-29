import { CARDS, LEGENDS, SCHOOL_OF } from '../data/cards';
import { CONFIRMED, PROVISIONAL as P } from '../data/config';
import { DUNGEONS, DUNGEON_SITES } from '../data/dungeons';
import { ITEMS, itemsFor } from '../data/items';
import { RELICS } from '../data/relics';
import { TERRITORIES } from '../data/territories';
import { WARRIORS } from '../data/warriors';
import { note } from './annals';
import { chance, pick, rand, shuffle } from './rng';
import { beginInDungeon, gainItem, gainRelic, adminsOf, log, refuses, tellerOf, maxHpOf, randomItem, randomRelic, rollCards, roster, usable } from './strategy';
import type { BattleEvent, DungeonLoot, DungeonOpen, DungeonState, GameState, ItemDef, StepKind, WarriorState } from './types';

/**
 * The labyrinths under four castles. Flow: the second story of a castle reveals the way down -> a party of three -> steps through a floor
 * until its staircase is found -> down or home. Everything met is written into `s.dungeons[site]` the moment it is met, so neither leaving
 * nor losing nor loading brings anything back; `s.dungeon` is only the party that is inside right now. Battles are ordinary battles, stories
 * are told by sites.ts, and the members are the warriors themselves, with the wounds they have.
 */
export const freshDungeon = (): DungeonState => ({ hunch: P.signChance, noticed: false, found: false, door: 0, floor: 0, stairs: true, steps: 0, open: null, trail: [], packs: [], events: [], traps: [], chests: 0, wins: 0, falls: 0, bossDown: false, rewarded: false });
export const freshDungeons = (): GameState['dungeons'] => Object.fromEntries(DUNGEON_SITES.map((t) => [t, freshDungeon()]));

// ---------- finding the way down ----------
/** Start of a turn. Only where the first story has been told and somebody governs the castle; the longer they stay, the likelier. */
export function rollSigns(s: GameState): void {
  for (const t of DUNGEON_SITES) {
    const d = s.dungeons[t], g = adminsOf(s, t)[0];
    if (d.found || d.noticed || !s.sites.done.includes(t) || s.owner[t] !== s.player || !g) continue;
    if (chance(s, d.hunch)) {
      d.noticed = true;
      log(s, `${WARRIORS[g.defId].name}が${TERRITORIES[t].name}で、まだ誰も知らないものに気づいた`, s.player, true);
    } else d.hunch = Math.min(1, d.hunch + P.signStep);
  }
}
/** Found in a story, which costs nothing, or by the attack that put out a star: that action also covers a first descent in this turn (`paid`). */
export function openDoor(s: GameState, site: string, paid = true): void {
  Object.assign(s.dungeons[site], { found: true, noticed: false, door: paid ? s.turn : 0 });
  log(s, `${TERRITORIES[site].name}の地下に「${DUNGEONS[site].name}」が見つかった`, s.player, true);
}

/** A way down that somebody has found, and that has not been emptied yet. */
export const doorOpen = (s: GameState, site: string) => !!s.dungeons[site]?.found && !s.dungeons[site].rewarded;
// ---------- going in ----------
/** Who can go down: whoever is free, whoever is stationed in the castle or right beside it. This is no attack on anyone, so nobody has to give up a post for it. */
export const dungeonPool = (s: GameState, site: string): WarriorState[] =>
  roster(s, s.player).filter((w) => !refuses(s, w) && (!w.territory || w.territory === site || TERRITORIES[site].adjacent.includes(w.territory)));
export const entryCost = (s: GameState, site: string) => (s.dungeons[site].door === s.turn ? 0 : 1);
/** Why nobody can go down right now, or null. */
export function entryRefusal(s: GameState, site: string): string | null {
  if (s.phase !== 'player') return '他国の番';
  if (!doorOpen(s, site)) return '入れない';
  if (s.owner[site] !== s.player) return '城が他国のものになっている';
  if (!tellerOf(s, site)) return '城に武将を置くと入れる';
  if (!dungeonPool(s, site).length) return '動ける武将がいない';
  if (s.actions < entryCost(s, site)) return '行動が残っていない';
  return null;
}
export function enterDungeon(s: GameState, site: string, ids: string[]): boolean {
  if (entryRefusal(s, site) || !ids.length || ids.length > CONFIRMED.dungeonParty || new Set(ids).size !== ids.length) return false;
  const pool = dungeonPool(s, site);
  if (ids.some((id) => !pool.some((w) => w.id === id))) return false;
  s.actions -= entryCost(s, site);
  s.dungeons[site].door = 0;
  s.dungeon = { site, party: [...ids], stage: 'gate', last: null, beaten: false, spoils: null, haul: [], from: restingFloor(s.dungeons[site]) };
  s.phase = 'dungeon';
  log(s, `「${DUNGEONS[site].name}」へ降りた（${ids.map((id) => WARRIORS[s.warriors[id].defId].name).join('、')}）`, s.player);
  return true;
}
/** The staircase where a party stands before going on: the last one found, or the entrance (0). */
export const restingFloor = (d: DungeonState) => (d.stairs ? d.floor : d.floor - 1);
export const nearLord = (d: DungeonState) => d.floor === CONFIRMED.dungeonFloors && d.stairs;
/** Those of the party who can still walk. Whoever died or was taken on the way is missing. */
export const partyOf = (s: GameState): WarriorState[] => (s.dungeon?.party ?? []).map((id) => s.warriors[id]).filter((w) => w && usable(w) && w.faction === s.player);

// ---------- walking ----------
/** From a staircase to the next floor, to where a beaten party left off, or into the lord's hall. */
export function descend(s: GameState): boolean {
  const r = s.dungeon, d = r && s.dungeons[r.site];
  if (!r || !d || r.stage !== 'gate') return false;
  r.last = null;
  if (nearLord(d)) { r.stage = 'boss'; return true; }
  if (d.stairs) Object.assign(d, { floor: d.floor + 1, stairs: false, steps: 0, open: null });
  resume(s);
  return true;
}
/** Shows the encounter that is still waiting on this floor, if there is one. */
function resume(s: GameState): void {
  const r = s.dungeon!, o = s.dungeons[r.site].open;
  r.stage = !o ? 'walk' : o.kind === 'enemy' ? 'foe' : o.kind === 'chest' ? (o.loot ? 'loot' : 'chest') : 'walk';
}
/** 40 stairs, 30 enemies, 10 each for the rest; after two other things on a floor the next is always the stairs. */
export function rollStep(s: GameState, steps: number): StepKind {
  if (steps >= CONFIRMED.stepsBeforeStairs) return 'stairs';
  let n = rand(s) * 100;
  return (Object.entries(CONFIRMED.stepOdds) as Array<[StepKind, number]>).find(([, odds]) => (n -= odds) < 0)?.[0] ?? 'stairs';
}
export function explore(s: GameState): StepKind | null {
  const r = s.dungeon;
  if (s.phase !== 'dungeon' || r?.stage !== 'walk') return null;
  const d = s.dungeons[r.site], def = DUNGEONS[r.site], kind = rollStep(s, d.steps);
  d.trail.push({ floor: d.floor, kind });
  r.last = kind;
  if (kind === 'stairs') { d.stairs = true; r.stage = 'gate'; return kind; }
  d.steps++;
  if (kind === 'enemy') {
    const fit = def.packs.map((_, i) => i).filter((i) => def.packs[i].floors[0] <= d.floor && d.floor <= def.packs[i].floors[1]), fresh = fit.filter((i) => !d.packs.includes(i));
    const pack = pick(s, fresh.length ? fresh : fit);
    d.packs.push(pack);
    d.open = { kind, pack };
    r.stage = 'foe';
  } else if (kind === 'chest') { d.open = { kind }; r.stage = 'chest'; } else {
    // Ten events for ten steps at most: none ever comes twice. The few traps start over once all have been sprung.
    const all = Object.keys(kind === 'event' ? def.events : def.traps), seen = kind === 'event' ? d.events : d.traps, left = all.filter((id) => !seen.includes(id));
    const id = pick(s, left.length ? left : all);
    if (!seen.includes(id)) seen.push(id);
    d.open = { kind, id };
    s.event = { site: r.site, tale: id, node: 'start', stage: 'choose', text: '', notes: [], todo: [], cards: [] };
    s.phase = 'event';
  }
  return kind;
}
/** A trap or an event has been told to its end. */
export function afterTale(s: GameState): void {
  const r = s.dungeon!;
  s.dungeons[r.site].open = null;
  s.phase = 'dungeon';
  r.stage = r.beaten || !partyOf(s).length ? 'out' : 'walk';
}
/** Only possible at a staircase. */
export function goHome(s: GameState): boolean {
  if (s.phase !== 'dungeon' || s.dungeon?.stage !== 'gate') return false;
  s.dungeon.stage = 'out';
  return true;
}
/** Back on the map; everything that was found stays found. */
export function leaveDungeon(s: GameState): boolean {
  if (s.phase !== 'dungeon' || s.dungeon?.stage !== 'out') return false;
  s.dungeon = null;
  s.phase = 'player';
  return true;
}

// ---------- fights ----------
/** How strong whatever lives on a floor is: with the campaign, and with the depth. */
export const dungeonLevel = (s: GameState, floor: number) => P.dungeonFoeLevel + Math.round(P.dungeonFoeDepth * floor) + Math.floor(s.progress / P.dungeonFoeLevelPer);
/** Who stands in the way right now. */
export function dungeonFoes(s: GameState): { foes: string[]; level: number; lord: boolean } | null {
  const r = s.dungeon;
  if (!r) return null;
  const d = s.dungeons[r.site], def = DUNGEONS[r.site], level = dungeonLevel(s, d.floor);
  if (s.phase === 'event') { const x = s.event!.todo[0]; return s.event!.stage === 'party' && x?.t === 'fight' ? { foes: x.foes, level: level + x.tier - 1, lord: false } : null; }
  if (r.stage === 'foe' && d.open?.kind === 'enemy') return { foes: def.packs[d.open.pack].foes, level, lord: false };
  if (r.stage === 'chest' && d.open?.kind === 'chest' && d.open.mimic) return { foes: def.mimic.foes, level, lord: false };
  if (r.stage === 'boss') return { foes: def.boss.foes, level: level + P.dungeonLordLevel, lord: true };
  return null;
}
/** Nobody runs from a fight down here: this is the only way on, and the battle has no retreat. */
export function fightInDungeon(s: GameState): BattleEvent[] | null {
  const f = dungeonFoes(s), party = partyOf(s);
  if (!f || !party.length || (s.phase !== 'dungeon' && s.phase !== 'event')) return null;
  return beginInDungeon(s, party, f.foes.map((defId, i) => ({ warriorId: null, defId, level: f.level + (i ? 0 : 1) })), DUNGEONS[s.dungeon!.site].terrain);
}
/** Healing things turn up far more often than above ground, but not after every fight. */
export const HEALING = (x: ItemDef) => x.effects.some((e) => e.type === 'heal' || e.type === 'vigor');
export function dungeonDrop(s: GameState): string | null {
  if (chance(s, P.dungeonHealChance)) {
    const pool = itemsFor(s.player).filter(HEALING), mild = pool.filter((x) => x.rarity === 'common');
    return pick(s, chance(s, 0.7) ? mild : pool).id;
  }
  return chance(s, P.dungeonItemChance) ? randomItem(s, 'any').id : null;
}
/** Called when the result of a fight has been read, unless it was part of a story. */
export function afterDungeonFight(s: GameState, won: boolean): void {
  const r = s.dungeon!, d = s.dungeons[r.site], walks = partyOf(s).length > 0;
  s.phase = 'dungeon';
  if (won) {
    d.wins++;
    if (r.stage === 'foe') { d.open = null; r.stage = 'walk'; }
    else if (r.stage === 'chest') { (d.open as Extract<DungeonOpen, { kind: 'chest' }>).beaten = true; liftLid(s); }
    else if (r.stage === 'boss') {
      d.bossDown = true;
      r.spoils = lordsHoard(s);
      r.stage = 'spoils';
      log(s, `「${DUNGEONS[r.site].name}」の主「${WARRIORS[DUNGEONS[r.site].boss.foes[0]].name}」を討った`, s.player, true);
      return;
    }
  } else d.falls++;
  if (!won || !walks) { r.beaten = !won; r.stage = 'out'; }
}

// ---------- chests and the hoard ----------
/** The lid is touched: one in two bites. What has bitten once does not change its mind, however often one comes back. */
export function openChest(s: GameState): 'mimic' | 'open' | null {
  const r = s.dungeon, o = r && s.dungeons[r.site].open;
  if (!r || r.stage !== 'chest' || o?.kind !== 'chest') return null;
  o.mimic ??= chance(s, CONFIRMED.mimicChance);
  if (o.mimic && !o.beaten) return 'mimic';
  liftLid(s);
  return 'open';
}
/** A chest nobody has touched yet can be left alone; it is gone for good then. */
export function passChest(s: GameState): boolean {
  const r = s.dungeon, o = r && s.dungeons[r.site].open;
  if (!r || r.stage !== 'chest' || o?.kind !== 'chest' || o.mimic !== undefined) return false;
  s.dungeons[r.site].open = null;
  r.stage = 'walk';
  return true;
}
function liftLid(s: GameState): void {
  const r = s.dungeon!, d = s.dungeons[r.site], o = d.open as Extract<DungeonOpen, { kind: 'chest' }>;
  if (!o.loot) {
    const plain = Object.values(RELICS).some((x) => x.rarity === 'common' && !s.relics.includes(x.id) && (!x.home || x.home === s.player));
    o.loot = { item: randomItem(s, 'any').id, relic: plain ? randomRelic(s, 'common')?.id ?? null : null, cards: rollCards(s, 'event', 'rare').slice(0, 3) };
    d.chests++;
  }
  r.stage = 'loot';
}
/** One of the hoard's cards belongs to this labyrinth alone, the others to the art of the nation. Never one that is already owned. */
function lordsHoard(s: GameState): DungeonLoot {
  const def = DUNGEONS[s.dungeon!.site], left = (ids: string[]) => shuffle(s, ids.filter((id) => !s.deck.includes(id)));
  const own = left(LEGENDS.filter((c) => c.school === SCHOOL_OF[s.player]).map((c) => c.id)), other = left(LEGENDS.filter((c) => c.school === 'free' && c.id !== def.card).map((c) => c.id));
  return { item: null, relic: s.relics.includes(def.relic) ? null : def.relic, cards: [...left([def.card]), ...own, ...other].slice(0, 3) };
}
export const lootNow = (s: GameState): DungeonLoot | null => {
  const r = s.dungeon, o = r && s.dungeons[r.site].open;
  return !r ? null : r.stage === 'spoils' ? r.spoils : r.stage === 'loot' && o?.kind === 'chest' ? o.loot ?? null : null;
};
/** Exactly one thing out of a chest or the hoard. Cards found this way are finds, not the reward of a battle: the turn's one card stays free. */
export function takeLoot(s: GameState, kind: 'item' | 'relic' | 'card', id: string): boolean {
  const r = s.dungeon, l = lootNow(s);
  if (!r || !l) return false;
  if (kind === 'card' ? !l.cards.includes(id) : l[kind] !== id) return false;
  if (kind === 'item') gainItem(s, id); else if (kind === 'relic') gainRelic(s, id); else findCard(s, id);
  const d = s.dungeons[r.site];
  if (r.stage === 'spoils') { d.rewarded = true; r.spoils = null; r.stage = 'out'; note(s, { k: 'deep', at: r.site }); log(s, `「${DUNGEONS[r.site].name}」を踏破した`, s.player, true); } else { d.open = null; r.stage = 'walk'; }
  return true;
}
/** A card found in a labyrinth: apart from the one new card a turn, like those bought from the merchant. */
export function findCard(s: GameState, id: string): void {
  s.deck.push(id);
  s.dungeon?.haul.push({ kind: 'card', id });
  log(s, `札「${CARDS[id].name}」を見つけた`, s.player);
}

// ---------- between two steps ----------
/** Nothing is being told or fought right now: the time to see to wounds, or to change who walks ahead. */
export const settled = (s: GameState): boolean => (s.phase === 'dungeon' && s.dungeon?.stage !== 'out') || (s.phase === 'event' && !!s.dungeon && s.event?.stage === 'party');
/** Whoever walks ahead leads the battles, and is the first to meet whatever waits. */
export function takeLead(s: GameState, warriorId: string): boolean {
  const r = s.dungeon;
  if (!r || !settled(s) || !partyOf(s).some((w) => w.id === warriorId)) return false;
  r.party = [warriorId, ...r.party.filter((id) => id !== warriorId)];
  return true;
}
/** Medicine works down here as well, while nothing else is going on: only its healing counts. */
export const healOf = (id: string) => ITEMS[id].effects.flatMap((e) => (e.type === 'heal' ? [{ all: e.target === 'allies', value: e.value }] : []))[0] ?? null;
export function mend(s: GameState, index: number, warriorId: string): boolean {
  const r = s.dungeon, id = s.items[index], h = id ? healOf(id) : null, party = partyOf(s), hurt = (w: WarriorState) => w.hp < maxHpOf(w);
  if (!r || !settled(s) || !h) return false;
  const who = h.all ? party.filter(hurt) : party.filter((w) => w.id === warriorId && hurt(w));
  if (!who.length) return false;
  s.items.splice(index, 1);
  for (const w of who) w.hp = Math.min(maxHpOf(w), w.hp + h.value);
  return true;
}
