import { CARDS } from '../data/cards';
import { DUNGEONS, DUNGEON_SITES, TALES } from '../data/dungeons';
import { ENCOUNTER } from '../data/encounters';
import { FACTIONS } from '../data/factions';
import { ITEMS } from '../data/items';
import { RELICS } from '../data/relics';
import { SITES } from '../data/sites';
import { TERRITORIES, TERRITORY_IDS } from '../data/territories';
import { WARRIORS } from '../data/warriors';
import { STATUSES } from './battle';
import type { BattleState, DungeonLoot, DungeonOpen, GameState, Phase, SiteFx } from './types';

/**
 * Whether a save that was read can be shown and played on: it only names things that still exist, and the scene it stopped in has what it is
 * made of. Only what the game would stumble over is asked for: a test too many takes a sound campaign away from the player. In particular
 * people who are gone may still be named wherever something is told about them. A save is refused as a whole; nothing in here changes one.
 */
type Raw = Record<string, unknown>;
const record = (x: unknown): x is Raw => !!x && typeof x === 'object' && !Array.isArray(x);
const lists = (o: unknown, keys: readonly string[]): boolean => record(o) && keys.every((k) => Array.isArray(o[k]));
const numbers = (o: unknown, keys?: readonly string[]): boolean => record(o) && (keys ?? Object.keys(o)).every((k) => Number.isFinite(o[k]));
const known = (ids: unknown, all: Record<string, unknown>): boolean => Array.isArray(ids) && ids.every((x) => Object.hasOwn(all, x));
const each = <T>(l: T[] | undefined, ok: (x: T) => unknown): boolean => Array.isArray(l) && l.every((x) => record(x) && ok(x));
const none = (x: unknown) => x === null || x === undefined;

const loot = (x: DungeonLoot | null | undefined): boolean => record(x) && known(x.cards, CARDS) && (x.relic === null || Object.hasOwn(RELICS, x.relic)) && (x.item === null || Object.hasOwn(ITEMS, x.item));
const fx = (l: SiteFx[]): boolean => each(l, (x) =>
  x.t === 'fight' ? known(x.foes, WARRIORS) && x.foes.length > 0 && Number.isFinite(x.tier) && fx(x.win) && fx(x.lose)
    : x.t === 'omen' ? numbers(x, ['battles']) && numbers(x.mods) : x.t === 'heal' || x.t === 'hurt' ? numbers(x, ['pct']) : typeof x.t === 'string');
const met = (site: string, o: DungeonOpen | null): boolean => o === null || (o.kind === 'enemy' ? !!DUNGEONS[site].packs[o.pack] : o.kind === 'chest' ? none(o.loot) || loot(o.loot) : (o.kind === 'trap' || o.kind === 'event') && typeof o.id === 'string');
const side = (f: string) => f === 'heaven' || Object.hasOwn(FACTIONS, f);

function battle(b: BattleState): boolean {
  return [b.draw, b.hand, b.discard, b.exhausted, ...(b.choice ? [b.choice.offer] : [])].every((p) => Array.isArray(p) && known(p.map((c) => c?.id), CARDS)) && known(b.items, ITEMS)
    && side(b.attacker) && side(b.defender) && (b.territory === null || Object.hasOwn(TERRITORIES, b.territory)) && [b.land?.ally, b.land?.enemy, b.stances].every((m) => numbers(m)) && numbers(b.next) && record(b.count) && record(b.echo)
    && lists(b, ['shiki', 'cannons', 'afflicted', 'fallen']) && numbers(b, ['turn', 'energy', 'mana', 'purse', 'gold', 'kenki', 'crit', 'ammo', 'powder', 'uid'])
    && b.units?.length <= 6 && (['ally', 'enemy'] as const).every((x) => b.units.some((u) => u?.side === x)) && b.units.every((u, i) => record(u) && u.index === i && Object.hasOwn(WARRIORS, u.defId) && numbers(u, ['hp', 'maxHp', 'block', 'level']) && numbers(u.mods) && numbers(u.status, STATUSES)
      && (none(u.intent) || b.units[u.intent?.target ?? -1]));
}
/** What has to be there for a phase to be shown. (bossSelect may still lack its finale: the player has not decided to begin it.) */
const SCENE: Partial<Record<Phase, (s: GameState) => unknown>> = {
  battle: (s) => s.battle, result: (s) => s.result, event: (s) => s.event, shop: (s) => s.shop, dungeon: (s) => s.dungeon, defenseSelect: (s) => s.pending,
};
const PHASES: Phase[] = ['player', 'event', 'dungeon', 'shop', 'ai', 'defenseSelect', 'battle', 'result', 'bossSelect', 'victory', 'gameover'];

/** One after the other: later ones may rely on what the earlier ones have made sure of. */
const CHECKS: Array<[string, (s: GameState) => unknown]> = [
  ['parts', (s) => lists(s, ['stars', 'news', 'eliminated', 'annals', 'deck', 'conqueredCapitals', 'queue', 'relics', 'omens', 'items', 'promotions', 'unpaid', 'looted', 'log']) && lists(s.sites, ['noticed', 'done'])
    && [s.owner, s.warriors, s.deeds, s.idle, s.rested, s.exiles, s.dungeons, s.merchant].every(record)],
  ['numbers', (s) => numbers(s, ['rng', 'turn', 'money', 'nextId', 'actions', 'progress', 'born', 'itemLuck', 'sieges', 'respite']) && numbers(s.built) && numbers(s.works)],
  ['phase', (s) => PHASES.includes(s.phase) && (!SCENE[s.phase] || SCENE[s.phase]!(s))],
  ['land', (s) => TERRITORY_IDS.every((t) => FACTIONS[s.owner[t]]) && known(s.queue, FACTIONS)],
  ['warriors', (s) => each(Object.values(s.warriors), (w) => Object.hasOwn(WARRIORS, w.defId) && FACTIONS[w.faction] && numbers(w, ['hp', 'level', 'exp']) && [undefined, 0, 1].includes(w.path) && (!w.band || ENCOUNTER[w.band]) && (w.territory === null || Object.hasOwn(TERRITORIES, w.territory)))],
  ['belongings', (s) => known(s.deck, CARDS) && known(s.relics, RELICS) && known(s.items, ITEMS) && each(s.omens, (o) => numbers(o, ['battles']) && numbers(o.mods))],
  ['news', (s) => known([...s.stars.map((x) => x?.site), ...s.news.flatMap((x) => (x.kind === 'star' ? [x.of] : []))], TERRITORIES) && each(s.promotions, () => true)],
  ['battle', (s) => !s.battle || battle(s.battle)],
  ['result', ({ result: r }) => !r || (known(r.cards, CARDS) && known(r.curses, CARDS) && known(r.relics, RELICS) && known(r.items, ITEMS) && lists(r, ['dead', 'captured', 'lostCaptured', 'admins', 'hands']) && each(r.exp, () => true))],
  ['event', ({ event: e }) => !e || (known(e.cards, CARDS) && fx(e.todo) && Array.isArray(e.notes) && (e.tale ? TALES[e.tale] : SITES[e.site])?.nodes[e.node])],
  ['shop', ({ shop: x }) => !x || (PHASES.includes(x.next) && ([[x.cards, CARDS], [x.free, CARDS], [x.relics, RELICS], [x.items, ITEMS]] as const).every(([l, all]) => each(l, (i) => Object.hasOwn(all, i.id) && Number.isFinite(i.base))))],
  ['labyrinths', (s) => DUNGEON_SITES.every((t) => { const d = s.dungeons[t]; return lists(d, ['trail', 'packs', 'events', 'traps']) && numbers(d, ['floor', 'steps']) && met(t, d.open); })],
  ['descent', ({ dungeon: d, ...s }) => !d || (record(s.dungeons[d.site]) && known(d.party, s.warriors) && Array.isArray(d.haul) && (!d.spoils || loot(d.spoils)) && (d.stage !== 'loot' || loot((s.dungeons[d.site].open as { loot?: DungeonLoot } | null)?.loot)))],
  ['finale', ({ finale: f }) => none(f) || ([0, 1, 2].includes(f!.at) && lists(f, ['beaten', 'joined', 'swallowed']) && each(f!.joined, (x) => Object.hasOwn(WARRIORS, x.defId) && Number.isFinite(x.hp)) && (f!.teams === null || (f!.teams?.length === 3 && f!.teams.every(Array.isArray))))],
  ['defence', ({ pending: p, warriors, phase }) => !p || (Object.hasOwn(TERRITORIES, p.territory) && Object.hasOwn(FACTIONS, p.attacker) && known(p.party, warriors) && (p.party.length > 0 || phase === 'battle'))],
];
/** The first thing that is wrong with a state, or null. */
export const flaw = (s: GameState): string | null => CHECKS.find(([, sound]) => !sound(s))?.[0] ?? null;
