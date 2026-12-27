import { CARDS } from '../data/cards';
import { TALES } from '../data/dungeons';
import { ENCOUNTER } from '../data/encounters';
import { FACTIONS } from '../data/factions';
import { ITEMS } from '../data/items';
import { RELICS } from '../data/relics';
import { SITES } from '../data/sites';
import { TERRITORIES, TERRITORY_IDS } from '../data/territories';
import { WARRIORS } from '../data/warriors';
import type { BattleState, DungeonLoot, GameState, Phase } from './types';

/**
 * Whether a save that was read can be shown and played on: it only names things that still exist, and the scene it stopped in has what it is
 * made of. A save is refused as a whole; nothing in here changes one.
 */
const LISTS = ['stars', 'news', 'eliminated', 'annals', 'deck', 'conqueredCapitals', 'queue', 'relics', 'omens', 'items', 'promotions', 'unpaid', 'looted', 'log'] as const;
const RECORDS = ['owner', 'warriors', 'deeds', 'built', 'works', 'idle', 'exiles', 'sites', 'dungeons', 'merchant'] as const;
const NUMBERS = ['rng', 'turn', 'money', 'nextId', 'actions', 'progress', 'born', 'itemLuck', 'sieges', 'respite'] as const;
const record = (x: unknown): boolean => !!x && typeof x === 'object' && !Array.isArray(x);
const known = (ids: unknown, all: Record<string, unknown>): boolean => Array.isArray(ids) && ids.every((x) => Object.hasOwn(all, x));
const loot = (x: DungeonLoot) => known(x.cards, CARDS) && (x.relic === null || Object.hasOwn(RELICS, x.relic)) && (x.item === null || Object.hasOwn(ITEMS, x.item));

function battle(b: BattleState): boolean {
  return [b.draw, b.hand, b.discard, b.exhausted, ...(b.choice ? [b.choice.offer] : [])].every((p) => Array.isArray(p) && known(p.map((c) => c?.id), CARDS)) && known(b.items, ITEMS)
    && [b.land?.ally, b.land?.enemy, b.stances, b.count, b.next, b.echo].every(record) && Array.isArray(b.shiki) && Array.isArray(b.cannons)
    && Array.isArray(b.units) && b.units.length === 6 && b.units.every((u) => Object.hasOwn(WARRIORS, u?.defId) && record(u.status) && Number.isFinite(u.hp) && Number.isFinite(u.maxHp));
}
/** What has to be there for a phase to be shown. (bossSelect may still lack its finale: the player has not decided to begin it.) */
const SCENE: Partial<Record<Phase, (s: GameState) => unknown>> = {
  battle: (s) => s.battle, result: (s) => s.result, event: (s) => s.event, shop: (s) => s.shop, dungeon: (s) => s.dungeon, defenseSelect: (s) => s.pending,
};
const PHASES: Phase[] = ['player', 'event', 'dungeon', 'shop', 'ai', 'defenseSelect', 'battle', 'result', 'bossSelect', 'victory', 'gameover'];

export function intact(s: GameState): boolean {
  const { result: r, event: e, shop, dungeon: d } = s, people = Object.values(s.warriors), party = (ids: unknown) => known(ids, s.warriors);
  return LISTS.every((k) => Array.isArray(s[k])) && RECORDS.every((k) => record(s[k])) && NUMBERS.every((k) => Number.isFinite(s[k])) && Array.isArray(s.sites.noticed) && Array.isArray(s.sites.done)
    && TERRITORY_IDS.every((t) => FACTIONS[s.owner[t]]) && people.every((w) => Object.hasOwn(WARRIORS, w.defId) && FACTIONS[w.faction] && Number.isFinite(w.hp) && (!w.band || ENCOUNTER[w.band]) && (w.territory === null || Object.hasOwn(TERRITORIES, w.territory)))
    && known(s.deck, CARDS) && known(s.relics, RELICS) && known(s.items, ITEMS) && known([...s.stars.map((x) => x?.site), ...s.news.flatMap((x) => (x.kind === 'star' ? [x.of] : []))], TERRITORIES)
    && PHASES.includes(s.phase) && (!SCENE[s.phase] || !!SCENE[s.phase]!(s))
    && (!s.battle || battle(s.battle))
    && (!r || (known(r.cards, CARDS) && known(r.curses, CARDS) && known(r.relics, RELICS) && known(r.items, ITEMS) && [r.exp, r.dead, r.captured, r.lostCaptured, r.admins, r.hands].every(Array.isArray) && party(r.exp.map((x) => x.warriorId))))
    && (!e || (known(e.cards, CARDS) && Array.isArray(e.todo) && Array.isArray(e.notes) && !!(e.tale ? TALES[e.tale] : SITES[e.site])?.nodes[e.node]))
    && (!shop || (known(shop.cards?.map((x) => x?.id), CARDS) && known(shop.free?.map((x) => x?.id), CARDS) && known(shop.relics?.map((x) => x?.id), RELICS) && known(shop.items?.map((x) => x?.id), ITEMS)))
    && (!d || (record(s.dungeons[d.site]) && party(d.party) && Array.isArray(d.haul) && (!d.spoils || loot(d.spoils))))
    && (!s.pending || (Object.hasOwn(TERRITORIES, s.pending.territory) && party(s.pending.party)));
}
