import { ARRIVALS, FORTIFIED, FORTS, grownForm, MUSTER, stageAt } from '../data/campaign';
import { CARDS, CURSES, FREE_POOL, poolOf, SCHOOL_OF, startingDeck } from '../data/cards';
import { capitalParams, CONFIRMED, expToNext, PROVISIONAL as P } from '../data/config';
import { ladder, maxLevel, mustChoose, traitsAt, type Rung } from '../data/growth';
import { ENCOUNTER, ENCOUNTERS, RETINUE } from '../data/encounters';
import { CAPITAL_BONUS, FACTIONS, MAJORS } from '../data/factions';
import { RANKS } from '../data/finale';
import { ITEMS, itemsFor } from '../data/items';
import { RECRUIT_RULES } from '../data/recruits';
import { RELICS } from '../data/relics';
import { TERRITORIES, TERRITORY_IDS } from '../data/territories';
import { RECRUIT_IDS, ROSTER_IDS, WARRIORS } from '../data/warriors';
import { credit, note, recordBattle } from './annals';
import { advance, arrive, campaignLevel, drill, edgeOf, garrison, rivals, settleBands, spawn, stageOf, tidyRaiders, wildBand } from './ai';
import { createBattle, freshArts, hpAfterBattle, leaderMod, maxHpAt, sumMods, upgradeBattle, type UnitSeed } from './battle';
import { afterDungeonFight, dungeonDrop, freshDungeons, rollSigns } from './dungeon';
import { freshFinale, settleFinale, united } from './finale';
import { flaw } from './integrity';
import { modernMods, oldMaxHp } from './legacy';
import { bodyguards, lordAt, lordDef, lordSeed, seatOf } from './lords';
import { chance, pick, rand, shuffle } from './rng';
import { rollMerchant } from './shop';
import { fallStar, putOut, starAt } from './stars';
import { afterSiteFight, rollNotices } from './sites';
import type { BattleEvent, BattleResult, BattleState, EncounterDef, FactionId, GameState, HandCard, ItemDef, Mods, RelicDef, RelicPerk, MajorId, Need, Role, Stage, Terrain, WarriorState } from './types';

export type { Role } from './types';
export { heroes, merit } from './annals';
export * from './finale';
export * from './lords';
export * from './posting';
export * from './stars';
export { REMOTENESS, siegesAllowed, stageOf, stepAi, tierOf, type AiReport } from './ai';

export const SAVE_VERSION = 20; // 4: relics, stories, merchant. 5: lasting wounds. 6: encounters, spoils, richer battles. 7: a card pool for each nation. 8: abilities instead of attack and defence. 9: posts of a sortie, the black nation, stages of the campaign. 10: consumable items. 11: several actions a turn, territories built up, labyrinths. 12: defence and administration apart. 13: one administrator a place, thirty warriors, people who were let go. 14: administrators develop their place. Saves from version 3 on are upgraded. 15: cards redrawn around styles. 16: the fire of 護摩. 17: a shorter campaign, unpaid warriors. 18: supports of the lords, restless land. 19: ambitions, stars of ill omen, a last battle of nine.

/** Named warriors a nation starts with when the player leads it. */
const FOUNDERS = 7;
export function newGame(player: MajorId, seed: number): GameState {
  const warriors: Record<string, WarriorState> = {};
  const posts = new Map(TERRITORY_IDS.filter((t) => TERRITORIES[t].guard).map((t) => [TERRITORIES[t].guard, t]));
  for (const id of ROSTER_IDS) {
    const d = WARRIORS[id];
    // Named warriors who serve nobody yet; those of a nation who come late join a rival in time, but are out in the world when the player leads it.
    const late = d.faction !== 'neutral' && ARRIVALS[d.faction].indexOf(id) >= FOUNDERS;
    const ronin = (d.faction === 'neutral' && !posts.has(id)) || (late && d.faction === player);
    if (ronin) { warriors[id] = { id, defId: id, faction: 'neutral', homeFaction: d.faction, level: d.startLevel, exp: 0, hp: maxHpAt(id, d.startLevel), status: 'ronin', territory: null, role: 'defense' }; continue; }
    const away = d.faction !== 'neutral' && d.faction !== player;
    warriors[id] = {
      id, defId: id, faction: d.faction, homeFaction: d.faction, level: d.startLevel, exp: 0, hp: maxHpAt(id, d.startLevel),
      status: away ? 'away' : 'alive', territory: away ? null : posts.get(id) ?? null, role: 'defense',
    };
  }
  const s: GameState = {
    version: SAVE_VERSION, born: seed | 0, rng: seed | 0, turn: 1, phase: 'player', player, money: P.startMoney,
    owner: Object.fromEntries(TERRITORY_IDS.map((t) => [t, TERRITORIES[t].owner])),
    eliminated: [], warriors, nextId: 1, deck: startingDeck(player), cardGained: false, actions: CONFIRMED.actions, built: {}, works: {},
    conqueredCapitals: [], queue: [], battle: null, pending: null, result: null, event: null, economy: null, log: [], ...freshExtras(),
  };
  for (const f of rivals(s)) arrive(s, f, Infinity);
  for (const t of TERRITORY_IDS) if (s.owner[t] !== 'neutral') { // whoever is in the field takes their post; soldiers hold the rest
    const f = s.owner[t] as MajorId, own = s.warriors[TERRITORIES[t].guard];
    if (own?.status === 'alive') own.territory = t;
    else spawn(s, WARRIORS[TERRITORIES[t].guard]?.mob || f === player ? TERRITORIES[t].guard : pick(s, MUSTER[f][1].soldiers), f).territory = t;
  }
  for (const f of rivals(s)) drill(s, f);
  settleBands(s);
  log(s, `${FACTIONS[player].name}の天下統一が始まった`, player, true);
  return s;
}

const freshExtras = (): Pick<GameState, 'shop' | 'relics' | 'omens' | 'sites' | 'merchant' | 'looted' | 'promotions' | 'progress' | 'stageSeen' | 'idle' | 'sieges' | 'respite' | 'settled' | 'items' | 'itemLuck' | 'dungeons' | 'dungeon' | 'exiles' | 'unpaid' | 'stars' | 'news' | 'finale' | 'uniting' | 'deeds' | 'annals'> => ({
  deeds: {}, annals: [], uniting: false,
  unpaid: [], stars: [], news: [], finale: null,
  dungeons: freshDungeons(), dungeon: null, exiles: {},
  items: [...P.startItems], itemLuck: P.itemChance,
  promotions: [], progress: 0, stageSeen: 1, idle: {}, sieges: 0, respite: 0, settled: null, shop: null, relics: [], omens: [], looted: [], sites: { noticed: [], done: [] }, merchant: { wins: 1, removals: 0 },
});

// ---------- queries ----------
export const usable = (w: WarriorState) => w.status === 'alive' || w.status === 'captured';
export const maxHpOf = (w: WarriorState) => maxHpAt(w.defId, w.level);
export const hpShare = (w: WarriorState) => w.hp / maxHpOf(w);
export const recoveryOf = (w: WarriorState, s?: GameState) => Math.ceil((maxHpOf(w) * Math.max(1, P.recoveryPct + (s && w.faction === s.player ? perk(s, 'restPct') : 0))) / 100);
export const turnsToHeal = (w: WarriorState, s?: GameState) => Math.ceil((maxHpOf(w) - w.hp) / recoveryOf(w, s));
export const roster = (s: GameState, f: FactionId) => Object.values(s.warriors).filter((w) => w.faction === f && usable(w));
/** Named warriors exist once; everyone else is an ordinary hand or a mob. */
export const isNamed = (defId: string) => !WARRIORS[defId].mob && !WARRIORS[defId].recruit;
/** The three states a warrior can be in. Defence and administration are never the same person, and only the undeployed march out. */
export const deploymentOf = (w: WarriorState): Role | 'undeployed' => (w.territory ? w.role : 'undeployed');
export const reserves = (s: GameState, f: FactionId) => roster(s, f).filter((w) => deploymentOf(w) === 'undeployed');
/** Whoever is assigned to the defence of a place. There is one such post for each (see place), and its holder always commands there. */
export const guardOf = (s: GameState, tid: string): WarriorState | null => Object.values(s.warriors).find((w) => w.territory === tid && w.role === 'defense' && usable(w)) ?? null;
/** Whoever governs a place: there is one such seat (CONFIRMED.adminSeats). They never fight for it. Rivals have theirs as well, but nobody can find out who they are: they are only felt as fortOf. */
export const adminsOf = (s: GameState, tid: string) => Object.values(s.warriors).filter((w) => w.territory === tid && w.role === 'admin' && usable(w));
export const territoriesOf = (s: GameState, f: FactionId) => TERRITORY_IDS.filter((t) => s.owner[t] === f);
export const targetsOf = (s: GameState, f: FactionId) =>
  TERRITORY_IDS.filter((t) => s.owner[t] !== f && TERRITORIES[t].adjacent.some((a) => s.owner[a] === f));
// ---------- actions on the map ----------
/** Marching out and a place's story or labyrinth cost one each. Nothing else does, and nothing is saved up. */
export const maxActions = (s: GameState) => CONFIRMED.actions + CONFIRMED.actionsPerCapital * s.conqueredCapitals.length;
export const canAct = (s: GameState) => s.phase === 'player' && s.actions > 0 && !mustPart(s);
/** Why neither can be done right now, or null. */
export const actRefusal = (s: GameState): string | null => (s.phase !== 'player' ? '他国の番' : mustPart(s) ? '武将が多すぎる' : s.actions > 0 ? null : '行動が残っていない');
// ---------- development ----------
/** Steps a territory has been built up. */
export const builtUp = (s: GameState, tid: string) => s.built[tid] ?? 0;
/** How far the next step is: turns worked out of turns needed, and how many are left (0: no step is left to take). `going`: somebody governs the place, so that it moves. */
export function worksOf(s: GameState, tid: string): { level: number; max: number; done: number; need: number; left: number; going: boolean } {
  const level = builtUp(s, tid), max = P.buildTurns.length, need = P.buildTurns[level] ?? 0, done = Math.min(s.works[tid] ?? 0, need);
  return { level, max, done, need, left: need - done, going: need > 0 && s.owner[tid] === s.player && adminsOf(s, tid).length > 0 };
}
/** A turn has passed: every place of the player that is governed comes one turn closer to its next step, however many govern it. Returns the places that have taken it. */
export function develop(s: GameState): string[] {
  const known = openHands(s), risen: string[] = [];
  for (const t of territoriesOf(s, s.player)) {
    const { level, done, left, going } = worksOf(s, t);
    if (!going) continue;
    if (left > 1) { s.works[t] = done + 1; continue; }
    delete s.works[t];
    s.built[t] = level + 1;
    risen.push(t);
    log(s, `${WARRIORS[adminsOf(s, t)[0].defId].name}の内政が実り、${TERRITORIES[t].name}の開発が${level + 1}段に進んだ`, s.player, true);
  }
  if (risen.length) newHands(s, known);
  return risen;
}
export const canAttack = (s: GameState, tid: string) => canAct(s) && !isVacant(s, tid) && targetsOf(s, s.player).includes(tid);
/** Land that belongs to nobody and that nobody guards. Walking in is neither an attack nor an action, for any nation. */
export const isVacant = (s: GameState, tid: string) => s.owner[tid] === 'neutral' && !guardOf(s, tid);
export const canOccupy = (s: GameState, tid: string) => s.phase === 'player' && isVacant(s, tid) && targetsOf(s, s.player).includes(tid);
/** Vacant land a nation could walk into right now. */
export const vacantFor = (s: GameState, f: FactionId) => targetsOf(s, f).filter((t) => isVacant(s, t));
/** What a warrior is doing, in the words the player needs: free to go, nursing deep wounds, waiting for their pay, defending or governing a place, in battle, or out of reach. */
export type Duty = 'ready' | 'hurt' | 'unpaid' | Role | 'field' | 'gone';
export function dutyOf(s: GameState, w: WarriorState): Duty {
  if (!usable(w)) return 'gone';
  if (s.battle?.units.some((u) => u.warriorId === w.id)) return 'field';
  return w.territory ? w.role : refuses(s, w) ? 'unpaid' : hpShare(w) < P.deepWound ? 'hurt' : 'ready';
}
/** Who can march on a place: the undeployed, and nobody else. */
export const sortiePool = (s: GameState) => reserves(s, s.player).filter((w) => !refuses(s, w));
/** What a place yields before whoever governs it has any say in it. */
export const baseIncome = (s: GameState, tid: string) => TERRITORIES[tid].income + P.buildIncome * builtUp(s, tid);
/** Whose hand its income depends on: only somebody given the government of the place. Whoever defends it earns it nothing, however gifted. */
export const stewardOf = (s: GameState, tid: string): WarriorState | null => [...adminsOf(s, tid)].sort((a, b) => WARRIORS[b.defId].income - WARRIORS[a.defId].income)[0] ?? null;
/** Per cent of it that is really earned: the gift of that one person, or 100 while nobody governs. */
export const incomeRate = (s: GameState, tid: string) => { const w = stewardOf(s, tid); return w ? WARRIORS[w.defId].income : 100; };
export const territoryIncome = (s: GameState, tid: string) => Math.round(baseIncome(s, tid) * (incomeRate(s, tid) / 100));
export function forecast(s: GameState) {
  return {
    income: Math.round(territoriesOf(s, s.player).reduce((n, t) => n + territoryIncome(s, t), 0) * (1 + perk(s, 'incomePct') / 100)),
    salary: Math.round(roster(s, s.player).reduce((n, w) => n + WARRIORS[w.defId].salary, 0) * (1 - perk(s, 'salaryPct') / 100)),
  };
}
export const salaryOf = (s: GameState, w: WarriorState) => WARRIORS[w.defId].salary * (1 - perk(s, 'salaryPct') / 100);
/** Who goes without when the treasury is `short` of so much gold: the best paid first, until the gap is closed. */
export function goWithout(s: GameState, short: number): WarriorState[] {
  const out: WarriorState[] = [];
  for (const w of roster(s, s.player).sort((a, b) => salaryOf(s, b) - salaryOf(s, a) || strength(b) - strength(a))) {
    if (short < 1) break;
    out.push(w); short -= salaryOf(s, w);
  }
  return out;
}
/** They have not been paid this turn: they hold their posts, but march nowhere. The last battle is not about money. */
export const refuses = (s: GameState, w: WarriorState) => s.unpaid.includes(w.id) && s.phase !== 'bossSelect';
/** What will be missing next turn as things stand, or 0. */
export const shortfall = (s: GameState) => { const { income, salary } = forecast(s); return Math.max(0, salary - income - s.money); };
/** Bonuses from the landmarks a nation holds. The neutral groups are not united, so they get none. */
export const landBonus = (s: GameState, f: FactionId | 'heaven'): Mods => (f === 'neutral' || f === 'heaven' ? {} : sumMods(territoriesOf(s, f).map((t) => TERRITORIES[t].bonus ?? {})));
/** Nations whose capitals the player has taken: each has left a lasting gift. */
export const taken = (s: GameState): MajorId[] => MAJORS.filter((f) => s.conqueredCapitals.includes(FACTIONS[f].capital!));
/** Relics, omens, landmarks and the gifts of taken capitals together: everything besides the warriors that shapes the player's battles. */
export const playerMods = (s: GameState): Mods => sumMods([landBonus(s, s.player), ...taken(s).map((f) => CAPITAL_BONUS[f].mods ?? {}), ...s.relics.map((id) => RELICS[id].mods ?? {}), ...s.omens.map((o) => o.mods)]);
export const perk = (s: GameState, p: RelicPerk) => s.relics.reduce((n, id) => n + (RELICS[id].perks?.[p] ?? 0), 0);
/** Prices and story rewards keep pace with income, which jumps with each rival capital. */
export const priceScale = (s: GameState) => 1 + P.priceGrowthPerCapital * s.conqueredCapitals.length;
export function gainRelic(s: GameState, id: string): boolean {
  if (!RELICS[id] || s.relics.includes(id)) return false;
  s.relics.push(id);
  s.dungeon?.haul.push({ kind: 'relic', id });
  log(s, `家宝「${RELICS[id].name}」を得た`, s.player, true);
  return true;
}
// ---------- consumable items ----------
/** How many fit on the belt. */
export const itemSlots = (s: GameState) => P.itemSlots + perk(s, 'itemSlots');
export const beltFull = (s: GameState) => s.items.length >= itemSlots(s);
/** More than fit: the player has to leave something behind before anything else (see ui/items.tsx). */
export const overladen = (s: GameState) => s.phase !== 'battle' && s.items.length > itemSlots(s);
/** `want` is an item id, a rarity or 'any'. */
export function randomItem(s: GameState, want: string): ItemDef {
  if (ITEMS[want]) return ITEMS[want];
  const rarity = want === 'any' ? rollRarity(s, P.itemOdds) : want;
  return pick(s, itemsFor(s.player).filter((x) => x.rarity === rarity));
}
export function gainItem(s: GameState, id: string): void { s.items.push(id); s.dungeon?.haul.push({ kind: 'item', id }); }
export function dropItem(s: GameState, index: number): boolean {
  if (s.phase === 'battle' || !s.items[index]) return false;
  s.items.splice(index, 1);
  return true;
}
/** Relics that feed one nation's cards never turn up for another. */
export const relicFits = (s: GameState, r: RelicDef) => !r.home || r.home === s.player;
/** `want` is a relic id or a rarity. Falls back to any relic that is still missing. */
export function randomRelic(s: GameState, want: string): RelicDef | null {
  if (RELICS[want] && !s.relics.includes(want)) return RELICS[want];
  const left = Object.values(RELICS).filter((x) => ['common', 'uncommon', 'rare'].includes(x.rarity) && !s.relics.includes(x.id) && relicFits(s, x));
  const same = left.filter((x) => x.rarity === want);
  return left.length ? pick(s, same.length ? same : left) : null;
}
export const params = (s: GameState) => capitalParams(taken(s));
/**
 * How much a warrior counts for where no cards are played: battles between other nations, the choice of whom to send, and the price
 * of a hire. HP at hand, weighed with experience and standing (`worth`). It never enters a battle of the player.
 */
export const unitPower = (u: UnitSeed): number => ((u.hp ?? maxHpAt(u.defId, u.level)) * (8 + WARRIORS[u.defId].worth / 100) * (1 + 0.07 * (u.level - 1))) / 800;
const seedOf = (w: WarriorState): UnitSeed => ({ warriorId: w.id, defId: w.defId, level: w.level, hp: w.hp, path: w.path });
export const strength = (w: WarriorState) => unitPower(seedOf(w));
export const byStrength = (a: WarriorState, b: WarriorState) => strength(b) - strength(a);
export function winChance(att: UnitSeed[], def: UnitSeed[]): number {
  const a = att.reduce((n, u) => n + unitPower(u), 0) ** P.autoBattleExponent;
  const d = def.reduce((n, u) => n + unitPower(u), 0) ** P.autoBattleExponent;
  return a / (a + d);
}
export function log(s: GameState, text: string, faction?: FactionId, important = false) {
  s.log.unshift({ turn: s.turn, text, faction, important });
  if (s.log.length > P.maxLog) s.log.length = P.maxLog;
}

// ---------- parties ----------
/** A party always has three members; generic soldiers fill any gap. `post`: the place of a rival they defend, whose own garrison fills it. */
export function fillParty(s: GameState, f: FactionId, party: WarriorState[], post?: string): UnitSeed[] {
  const seeds: UnitSeed[] = party.map(seedOf);
  const lead = seeds[0];
  const level = lead?.level ?? campaignLevel(s) + edgeOf(s, f).level;
  const friends = f === s.player ? [] : f === 'neutral' ? (lead ? [...companions(party[0], stageOf(s).id)] : []) : post ? garrisonOf(s, f, post) : [...MUSTER[f][stageOf(s).id].guard];
  while (seeds.length < CONFIRMED.partySize) seeds.push({ warriorId: null, defId: friends.shift() ?? 'ashigaru', level: post && f !== s.player ? Math.max(1, level - P.garrisonLag) : level });
  return seeds;
}
/** The two who stand beside the leader of an independent group. */
export function companions(w: WarriorState, stage: Stage = 1): string[] {
  if (RETINUE[w.defId]) return RETINUE[w.defId].map((id) => grownForm(id, stage)); // the followers of the named grow up as well
  const e = ENCOUNTER[w.band ?? ''] ?? ENCOUNTERS.find((x) => x.foes[0] === w.defId) ?? ENCOUNTERS[0];
  return e.foes.slice(1);
}
/** Name and advice of the group holding a neutral space, for the territory panel. */
export const bandOf = (w: WarriorState): EncounterDef | null => (w.faction === 'neutral' && w.band ? ENCOUNTER[w.band] : null);
export function defenseParty(s: GameState, tid: string): UnitSeed[] {
  const f = s.owner[tid], g = guardOf(s, tid);
  // The two sides defend by different rules, on purpose: the player calls up neighbours, while every place of a rival keeps three of its own.
  if (f === s.player) return fillParty(s, f, [...(g ? [g] : []), ...reinforcements(s, tid).sort(byStrength).slice(0, CONFIRMED.partySize - 1)]);
  const lord = f !== 'neutral' && lordAt(s, tid);
  if (!lord) return fillParty(s, f, g ? [g] : [], tid);
  return [{ ...seedOf(lord), ...lordSeed(s, f) }, ...bodyguards(s, f).map((defId) => ({ warriorId: null, defId, level: lord.level }))];
}
/** The two who stand beside the guard of a rival's place. They belong to it alone: neither its neighbours nor the field army send anyone, so an attack next door never weakens it. */
export function garrisonOf(s: GameState, f: MajorId, tid: string): string[] {
  const pool = MUSTER[f][stageOf(s).id].soldiers, n = spread(tid);
  return [pool[n % pool.length], pool[(n + 1 + (n % (pool.length - 1))) % pool.length]];
}
/** The same number for a place in every campaign, from 0 to 9972. */
const spread = (tid: string) => [...tid].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 9973, 7);
/** The progress at which a rival nation fortifies an ordinary place of its own; stirred once more, for the ids of the places follow each other. */
const fortifiedAt = (tid: string) => FORTIFIED.from + ((FORTIFIED.to - FORTIFIED.from) * ((spread(tid) * 7919) % 9973)) / 9973;
/** Block with which every defender of a place that is not the player's starts: what its unseen administrators have prepared (data/campaign.ts). */
export function fortOf(s: GameState, tid: string): number {
  const { kind } = TERRITORIES[tid];
  if (s.owner[tid] === s.player) return 0;
  if (seatOf(s, tid)) return lordDef(s).fort;
  if (kind === 'circle' && (s.owner[tid] === 'neutral' || s.progress < fortifiedAt(tid))) return 0;
  return FORTS[kind][stageOf(s).id - 1];
}
/** Player only: who can hurry to a place under attack. Those assigned to the defence of a place right beside it, and nobody else. */
export const reinforcements = (s: GameState, tid: string): WarriorState[] =>
  TERRITORIES[tid].adjacent.filter((a) => s.owner[a] === s.player).map((a) => guardOf(s, a)).filter((w): w is WarriorState => !!w && w.faction === s.player);
/** Block with which every defender of a place of the player starts. */
export const wallsOf = (s: GameState, tid: string) => P.homeBlock + builtUp(s, tid) * P.buildBlock + adminsOf(s, tid).reduce((n, w) => n + adminBlock(w), 0);
/** What one administrator adds to it: a gift for running a territory counts as much here as for its income, and so does experience. */
export const adminBlock = (w: Pick<WarriorState, 'defId' | 'level'>) => Math.max(1, Math.round((P.adminBlock * WARRIORS[w.defId].income) / 100 + P.adminBlockPerLevel * (w.level - 1)));
/** How many of them have to come: two if there are two, but nobody with deep wounds is forced to. Nameless foot soldiers fill the gap. */
export const reinforcementsDue = (s: GameState, tid: string) => Math.min(CONFIRMED.partySize - 1, reinforcements(s, tid).filter((w) => hpShare(w) >= P.deepWound).length);
// ---------- assignment ----------
/** `tid` null: undeployed. The defence of a place is one post, whose holder is relieved. Its administration is one as well, but nobody is pushed out of it: it has to be given up first. */
export function assign(s: GameState, warriorId: string, tid: string | null, role: Role = 'defense'): boolean {
  const w = s.warriors[warriorId];
  if (s.phase !== 'player' || !w || w.faction !== s.player || !usable(w)) return false;
  if (tid !== null && (s.owner[tid] !== s.player || (role === 'admin' && !canGovern(s, w, tid)))) return false;
  place(s, w, tid, role);
  return true;
}
export const canGovern = (s: GameState, w: WarriorState, tid: string) => adminsOf(s, tid).filter((x) => x !== w).length < CONFIRMED.adminSeats;
/** The only way anyone changes places. It moves people and does nothing else: wounds stay what they are. */
export function place(s: GameState, w: WarriorState, tid: string | null, role: Role = 'defense') {
  if (tid && role === 'defense') { const old = guardOf(s, tid); if (old) old.territory = null; }
  w.territory = tid; w.role = role;
}

// ---------- conquest ----------
interface Conquest { eliminated: FactionId | null; bonus: boolean; /** a star of ill omen went out */ star: boolean; /** the player's administrators who were there; the next two say who of them did not get away */ admins: string[]; dead: string[]; captured: string[]; /** who can be hired from now on */ hands: string[] }
export function conquer(s: GameState, tid: string, by: FactionId): Conquest {
  const prev = s.owner[tid], admins: string[] = [], dead: string[] = [], captured: string[] = [], known = by === s.player ? openHands(s) : [];
  const take = (t: string) => {
    if (s.owner[t] === s.player && by !== s.player) for (const w of adminsOf(s, t)) { // however the place was lost: they did not fight, and are at the mercy of whoever walks in
      admins.push(w.id);
      if (WARRIORS[w.defId].capturable && chance(s, P.enemyCaptureChance)) { captureWarrior(w, by); captured.push(w.id); log(s, `内政の${WARRIORS[w.defId].name}が${FACTIONS[by].name}に捕らわれた`, by, true); }
      else if (succumbs(s, true)) { kill(s, w); dead.push(w.id); note(s, { k: 'fell', who: w.defId, at: t }); }
    }
    if (s.owner[t] === s.player && by !== s.player && s.built[t] && !--s.built[t]) delete s.built[t]; // fields and walls suffer
    s.owner[t] = by;
    for (const w of Object.values(s.warriors)) if (w.territory === t) w.territory = null;
  };
  take(tid);
  log(s, `${FACTIONS[by].name}が${TERRITORIES[tid].name}を制圧`, by);
  let eliminated: FactionId | null = null;
  // Taking a faction's own capital hands over everything that faction owns.
  if (prev !== 'neutral' && FACTIONS[prev].capital === tid && !s.eliminated.includes(prev)) {
    eliminated = prev;
    s.eliminated.push(prev);
    territoriesOf(s, prev).forEach(take);
    for (const w of Object.values(s.warriors)) {
      if (w.faction !== prev || w.status === 'dead') continue;
      if (!isNamed(w.defId) && prev !== s.player) { delete s.warriors[w.id]; continue; } // soldiers scatter
      w.territory = null; if (prev !== s.player) { w.status = 'ronin'; w.faction = 'neutral'; } // also those who had not taken the field yet
    }
    log(s, `${FACTIONS[prev].name}滅亡！ 全領地が${FACTIONS[by].name}のものに`, by, true);
    if (by !== s.player && prev !== s.player) note(s, { k: 'ruin', of: prev as MajorId, by });
  }
  const star = by === s.player && putOut(s, tid);
  if (by === s.player && united(s) && !s.annals.some((a) => a.k === 'unite')) { note(s, { k: 'unite' }); s.news.push({ kind: 'unite' }); log(s, `${TERRITORY_IDS.length}の地のすべてが、${FACTIONS[by].name}のもとに一つになった`, by, true); }
  let bonus = false;
  if (by === s.player) {
    for (const f of MAJORS) {
      const cap = FACTIONS[f].capital!;
      if (f !== s.player && s.owner[cap] === s.player && !s.conqueredCapitals.includes(cap)) { s.conqueredCapitals.push(cap); bonus = true; note(s, { k: 'seat', of: f, at: cap }); }
    }
  }
  return { eliminated, bonus, star, admins, dead, captured, hands: by === s.player ? newHands(s, known) : [] };
}
export const finalReady = (s: GameState) => {
  const rivals = MAJORS.filter((f) => f !== s.player);
  return rivals.every((f) => s.eliminated.includes(f) && s.conqueredCapitals.includes(FACTIONS[f].capital!));
};
export const playerLost = (s: GameState) => s.owner[FACTIONS[s.player].capital!] !== s.player;

// ---------- player attack / defence ----------
export function startAttack(s: GameState, tid: string, partyIds: string[]): BattleEvent[] | null {
  if (isVacant(s, tid)) return occupy(s, tid) ? [] : null;
  if (!canAttack(s, tid)) return null;
  if (!guardOf(s, tid)) { // another nation's undefended territory falls without a battle, but marching in is an action
    s.actions--;
    const r = conquer(s, tid, s.player);
    if (r.eliminated || r.bonus) {
      s.result = emptyResult(tid, s.player, r);
      spoils(s, s.result);
      s.phase = 'result';
    }
    return [];
  }
  const pool = sortiePool(s), least = Math.min(CONFIRMED.partySize, pool.length);
  if (new Set(partyIds).size !== partyIds.length || partyIds.length < least || partyIds.length > CONFIRMED.partySize) return null;
  const party = partyIds.map((id) => pool.find((w) => w.id === id));
  if (party.some((w) => !w)) return null;
  s.actions--;
  return begin(s, 'offense', tid, s.player, fillParty(s, s.player, party as WarriorState[]), defenseParty(s, tid));
}
// ---------- giving up without a fight ----------
/** The strongest who could march on a place right now. */
const vanguard = (s: GameState) => sortiePool(s).sort(byStrength).slice(0, CONFIRMED.partySize);
const powerOf = (l: UnitSeed[]) => l.reduce((n, u) => n + unitPower(u), 0);
/** How many times as strong as its defenders the best the player can send is. */
export const oddsAt = (s: GameState, tid: string) => powerOf(vanguard(s).map(seedOf)) / Math.max(1e-6, powerOf(defenseParty(s, tid)));
/** Whether this could ever happen here: a nameless group of no nation, on open ground. Those of a castle or landmark guard its treasure, and the named have their pride. */
export const mayYield = (s: GameState, tid: string) => { const g = guardOf(s, tid); return s.owner[tid] === 'neutral' && TERRITORIES[tid].kind === 'circle' && !!g?.band && !isNamed(g.defId); };
/** Nobody gives way to a small nation: its name has to have spread first. */
export const renowned = (s: GameState) => territoriesOf(s, s.player).length >= P.yieldLand;
/** The defenders have seen who stands before them, and would rather go. */
export const yields = (s: GameState, tid: string) => mayYield(s, tid) && renowned(s) && targetsOf(s, s.player).includes(tid) && oddsAt(s, tid) >= P.yieldOdds;
/** Those who will be next, as things stand. */
export const dueToYield = (s: GameState): string[] => (renowned(s) ? targetsOf(s, s.player).filter((t) => yields(s, t)).sort((a, b) => oddsAt(s, b) - oddsAt(s, a)).slice(0, Math.floor(territoriesOf(s, s.player).length / P.yieldLand)) : []);
/**
 * They come of their own accord, at the beginning of the player's turn: one for every so many places the nation holds, the weakest first.
 * It costs nothing and brings the land alone, neither experience nor spoils. Whoever wants those marches before they give up.
 */
export function takeYields(s: GameState): string[] {
  const ready = dueToYield(s);
  for (const t of ready) {
    const g = guardOf(s, t)!;
    log(s, `${TERRITORIES[t].name}の${bandOf(g)?.name ?? WARRIORS[g.defId].name}が、戦わずに降った`, s.player, true);
    delete s.warriors[g.id]; // they scatter for good
    conquer(s, t, s.player);
  }
  return ready;
}
/** Takes vacant land beside one's own. Free: it can be done any number of times and costs no action. */
export function occupy(s: GameState, tid: string): boolean {
  if (!canOccupy(s, tid)) return false;
  conquer(s, tid, s.player);
  if (chance(s, P.scavengeChance)) { // left behind by those who lived there
    const x = randomItem(s, 'any');
    gainItem(s, x.id);
    log(s, `${TERRITORIES[tid].name}で道具「${x.name}」を見つけた`, s.player);
  }
  return true;
}
export function startDefense(s: GameState, helperIds: string[]): BattleEvent[] | null {
  const p = s.pending;
  if (s.phase !== 'defenseSelect' || !p) return null;
  const guard = guardOf(s, p.territory)!; // commands, whoever comes to help: without one there is no battle (see stepAi)
  const pool = reinforcements(s, p.territory), helpers = helperIds.map((id) => pool.find((w) => w.id === id));
  if (helpers.some((w) => !w) || new Set(helperIds).size !== helperIds.length || helpers.length >= CONFIRMED.partySize || helpers.length < reinforcementsDue(s, p.territory)) return null;
  const enemies = fillParty(s, p.attacker, p.party.map((id) => s.warriors[id]));
  return begin(s, 'defense', p.territory, p.attacker, fillParty(s, s.player, [guard, ...(helpers as WarriorState[])]), enemies, { startBlock: wallsOf(s, p.territory) });
}
export const arts = (s: GameState) => ({ items: s.items, school: SCHOOL_OF[s.player], purse: s.money, goldScale: priceScale(s) });
/** Who has found out about the story of a place and leads the way in it: an administrator. (The guard only where a story was begun in an older save.) */
export const tellerOf = (s: GameState, tid: string): WarriorState | null => adminsOf(s, tid)[0] ?? guardOf(s, tid);
/** Who can help the teller of a story: everybody who has been paid. */
export const helpersAt = (s: GameState, lead: WarriorState) => roster(s, s.player).filter((w) => w.id !== lead.id && !refuses(s, w));
/** A battle inside a place's story. It never changes who owns the place. */
export function fightAtSite(s: GameState, tid: string, helperIds: string[], foes: UnitSeed[]): BattleEvent[] | null {
  const lead = tellerOf(s, tid);
  if (!lead) return null;
  const pool = helpersAt(s, lead);
  const helpers = [...new Set(helperIds)].map((id) => pool.find((w) => w.id === id));
  if (helpers.some((w) => !w) || helpers.length !== Math.min(CONFIRMED.partySize - 1, pool.length)) return null;
  const events = begin(s, 'event', tid, 'neutral', fillParty(s, s.player, [lead, ...(helpers as WarriorState[])]), foes);
  for (const u of s.battle!.units) if (u.side === 'enemy') u.capturable = false; // nameless foes, not members of any roster
  return events;
}
/** A fight in the labyrinth the party is in. The members keep their posts: they are back before the turn is over. */
export function beginInDungeon(s: GameState, party: WarriorState[], foes: UnitSeed[], terrain: Terrain): BattleEvent[] {
  const events = begin(s, 'dungeon', s.dungeon!.site, 'neutral', fillParty(s, s.player, party), foes, {}, terrain);
  for (const u of s.battle!.units) if (u.side === 'enemy') u.capturable = false;
  return events;
}
function begin(s: GameState, kind: 'offense' | 'defense' | 'event' | 'dungeon', tid: string, attacker: FactionId, allies: UnitSeed[], enemies: UnitSeed[], extra: Mods = {}, terrain: Terrain = TERRITORIES[tid].terrain) {
  const fort = kind === 'offense' ? fortOf(s, tid) : 0;
  const { battle, events } = createBattle({
    kind, attacker, defender: s.owner[tid], territory: tid, terrain, allies, enemies, deck: s.deck, params: params(s),
    land: { ally: sumMods([playerMods(s), extra]), enemy: sumMods([landBonus(s, kind === 'offense' ? s.owner[tid] : attacker), fort ? { startBlock: fort } : {}]) }, ...arts(s), stage: stageOf(s).id,
  }, s);
  s.battle = battle;
  s.phase = 'battle';
  return events;
}
/** Land that changed hands without a battle: taken by the player, or lost with only administrators there. */
export const emptyResult = (tid: string | null, attacker: FactionId, r: Conquest): BattleResult => ({
  fought: false, won: true, kind: 'offense', territory: tid, ownerChanged: true, attacker, exp: [], dead: r.dead, captured: [], lostCaptured: r.captured,
  eliminated: r.eliminated, capitalBonus: r.bonus, star: r.star, admins: r.admins, hands: r.hands, cards: [], cardBlocked: false, curses: [], relics: [], gold: 0, items: [],
});

/** Experience raises maximum HP and abilities. `s` is given for the player's side, whose rises are kept to be shown. */
export function gainExp(w: WarriorState, amount: number, s?: GameState): number {
  const before = maxHpOf(w), from = w.level, top = maxLevel(w.defId);
  w.exp += amount;
  while (w.level < top && w.exp >= expToNext(w.level)) { w.exp -= expToNext(w.level); w.level++; }
  if (w.level >= top) w.exp = 0;
  w.hp += maxHpOf(w) - before; // a higher maximum adds its own HP but heals nothing
  if (s && w.level > from && w.faction === s.player) s.promotions.push({ warriorId: w.id, from, to: w.level });
  return w.level - from;
}
/** Those behind the best of their nation learn faster, so that newcomers and rested warriors are worth their place. */
export function catchUp(s: GameState, w: WarriorState): number {
  const best = Math.max(...roster(s, w.faction).map((x) => x.level), w.level);
  return Math.min(P.catchUpMax, P.catchUpPct * Math.max(0, Math.min(best, maxLevel(w.defId)) - w.level));
}
/** At the fork a named warrior takes one of two paths, for good. */
export function choosePath(s: GameState, warriorId: string, path: 0 | 1): boolean {
  const w = s.warriors[warriorId];
  if (!w || w.faction !== s.player || !usable(w) || !mustChoose(w) || s.phase === 'battle') return false;
  w.path = path;
  return true;
}
/** A rise in level that brought an ability. */
export interface Rise { warriorId: string; from: number; to: number; rungs: Rung[] }
/** Whether it has brought them to a fork where they still have to choose. */
export const atFork = (s: GameState, r: Rise) => r.rungs.some((x) => x.kind === 'path') && mustChoose(s.warriors[r.warriorId]);
/**
 * What is to be shown next of the rises that brought an ability: everybody together, but whoever has come to a fork on their own; null when
 * there is nothing. Rises that only gave HP were already shown with the result and are passed over.
 */
export function nextRises(s: GameState): Rise[] | null {
  if (s.phase === 'battle' || s.phase === 'result' || s.phase === 'event') return null;
  const all: Rise[] = [];
  for (const p of s.promotions) {
    const w = s.warriors[p.warriorId];
    if (!w || !usable(w) || w.faction !== s.player) continue;
    const rungs = ladder(w.defId).filter((r) => r.level > p.from && r.level <= p.to);
    if (rungs.length) all.push({ ...p, rungs });
  }
  const plain = all.filter((r) => !atFork(s, r));
  return plain.length ? plain : all.length ? [all[0]] : null;
}
/** These have been shown. Once nothing is left to show, the rises that were passed over go as well. */
export function doneRises(s: GameState, shown: Rise[]): void {
  s.promotions = s.promotions.filter((p) => !shown.some((r) => r.warriorId === p.warriorId && r.to === p.to));
  if (!nextRises(s)) s.promotions = [];
}
function battleExp(won: boolean, enemyLevel: number, leader: boolean, bonusPct = 0) {
  const base = (won ? P.expWin : P.expLoss) + P.expPerEnemyLevel * enemyLevel;
  return Math.round(base * (leader ? P.leaderExpMultiplier : 1) * (1 + bonusPct / 100));
}
/** Provisional treatment: a captured warrior serves the captor; recapturing one of your own restores them. */
export function captureWarrior(w: WarriorState, by: FactionId) {
  w.faction = by;
  w.territory = null; w.role = 'defense';
  w.status = by === w.homeFaction ? 'alive' : 'captured';
}
function kill(s: GameState, w: WarriorState) { w.status = 'dead'; w.territory = null; log(s, `${WARRIORS[w.defId].name}、討死`, w.faction, true); }
/** Whether someone who was struck down dies of it. */
const succumbs = (s: GameState, own: boolean) => chance(s, P.deathChance * (own ? 1 - Math.min(100, perk(s, 'deathPct')) / 100 : 1));

/** Cards the player may find: those of their own nation, or the colourless ones. Never another nation's. */
export const findable = (s: GameState, pool: 'any' | 'rare' | 'free') =>
  (pool === 'free' ? FREE_POOL : poolOf(SCHOOL_OF[s.player])).filter((c) => pool !== 'rare' || c.rarity === 'rare');
export function rollCards(s: GameState, source: 'battle' | 'event', kind: 'any' | 'rare' | 'free' = 'any'): string[] {
  const pool = findable(s, kind);
  const out: string[] = [];
  const want = Math.max(1, 3 + (source === 'battle' ? perk(s, 'extraChoice') : 0));
  while (out.length < want) {
    const r = kind === 'rare' ? 'rare' : kind === 'free' ? (chance(s, P.freeRare) ? 'rare' : 'uncommon') : rollRarity(s, P.cardChance);
    const c = pick(s, pool.filter((x) => x.rarity === r));
    if (!out.includes(c.id)) out.push(c.id);
  }
  return out;
}
export function rollRarity(s: GameState, odds: { rare: number; uncommon: number }): 'common' | 'uncommon' | 'rare' {
  const r = rand(s);
  return r < odds.rare ? 'rare' : r < odds.rare + odds.uncommon ? 'uncommon' : 'common';
}
export const TREASURES = Object.values(RELICS).filter((x) => x.rarity === 'treasure').map((x) => x.id);
/** Treasure on top of the usual rewards: one relic from the store of a castle or landmark, a choice for a rival capital. True when there was a store to open. */
function spoils(s: GameState, res: BattleResult): boolean {
  const t = res.territory;
  if (!t || !res.ownerChanged || res.attacker !== s.player || TERRITORIES[t].kind === 'circle' || s.looted.includes(t)) return false;
  s.looted.push(t);
  if (res.capitalBonus) {
    res.relics = shuffle(s, TREASURES.filter((x) => !s.relics.includes(x))).slice(0, P.treasureChoices);
  } else {
    const got = randomRelic(s, rollRarity(s, P.relicChance));
    if (got) { gainRelic(s, got.id); res.relics = [got.id]; }
  }
  return true;
}
/** Burdens are not gains: they neither need nor use up the turn's one new card. */
export function gainCurse(s: GameState, id?: string): string {
  const got = id ?? pick(s, CURSES.filter((c) => !c.bound)).id;
  s.deck.push(got);
  log(s, `呪い札「${CARDS[got].name}」が束に紛れ込んだ`, s.player);
  return got;
}
export function gainCard(s: GameState, id: string): boolean {
  if (s.cardGained || !CARDS[id]) return false;
  s.deck.push(id);
  s.dungeon?.haul.push({ kind: 'card', id });
  s.cardGained = true;
  log(s, `札「${CARDS[id].name}」を得た`, s.player);
  return true;
}

/** Applies a finished battle to the strategic state. */
export function finishBattle(s: GameState): BattleResult | null {
  const b = s.battle;
  if (!b || b.phase === 'player') return null;
  const won = b.phase === 'won';
  const res: BattleResult = {
    fought: true, won, kind: b.kind, territory: b.territory, ownerChanged: false, attacker: b.attacker, exp: [], dead: [], captured: [], lostCaptured: [],
    eliminated: null, capitalBonus: false, admins: [], hands: [], cards: [], cardBlocked: false, curses: [], relics: [], gold: 0, items: [],
  };
  s.items = [...b.items]; // what was used is gone, whoever won
  const all = [...b.units, ...b.fallen]; // also those whose place was taken by someone called in
  const avg = (side: 'ally' | 'enemy') => { const u = all.filter((x) => x.side === side); return u.reduce((n, x) => n + x.level, 0) / u.length; };
  const levels = { ally: avg('ally'), enemy: avg('enemy') };
  const expBonus = leaderMod(b, 'ally', 'expPct'), winHeal = leaderMod(b, 'ally', 'winHealPct'), winGold = perk(s, 'winGold') + leaderMod(b, 'ally', 'winGold');
  const behind = Object.fromEntries(all.flatMap((u) => (u.warriorId && s.warriors[u.warriorId] ? [[u.warriorId, catchUp(s, s.warriors[u.warriorId])]] : []))); // before anyone rises
  for (const u of all) {
    const w = u.warriorId ? s.warriors[u.warriorId] : null;
    if (!w) continue;
    const ally = u.side === 'ally';
    const sideWon = ally === won;
    w.hp = hpAfterBattle(u, w.hp, maxHpOf(w)); // wounds stay, whoever won
    if (u.state === 'captured' && !sideWon) {
      captureWarrior(w, ally ? (b.attacker === s.player ? b.defender : b.attacker) as FactionId : s.player);
      (ally ? res.lostCaptured : res.captured).push(w.id);
      if (!ally) w.status = 'held'; // until it is known who of the player's own is left: see admit below
    } else if (u.state === 'down' && !u.fled && b.kind !== 'boss' && !(sideWon && !ally && ARRIVALS[w.faction as MajorId]?.[0] === w.defId) && succumbs(s, ally)) {
      kill(s, w);
      res.dead.push(w.id);
      continue;
    }
    if (!ally && ARRIVALS[w.faction as MajorId]?.[0] === w.defId) continue; // a lord does not learn from being attacked (lords.ts)
    const gained = battleExp(sideWon, levels[ally ? 'enemy' : 'ally'], u.leader, behind[w.id] + (ally ? expBonus : 0));
    const up = gainExp(w, gained, s);
    if (ally) res.exp.push({ warriorId: w.id, gained, levels: up, level: w.level, catchUp: behind[w.id] });
  }
  if (b.territory && b.kind !== 'event' && b.kind !== 'dungeon') {
    const attackerWon = b.kind === 'offense' ? won : !won;
    if (attackerWon) {
      const by = b.attacker as FactionId;
      const r = conquer(s, b.territory, by);
      Object.assign(res, { ownerChanged: true, eliminated: r.eliminated, capitalBonus: r.bonus, star: r.star, admins: r.admins, hands: r.hands });
      res.dead.push(...r.dead); res.lostCaptured.push(...r.captured);
      if (by !== s.player) garrison(s, by, b.territory, s.pending?.party ?? []);
    } else if (b.attacker === 'neutral') for (const id of s.pending?.party ?? []) { const w = s.warriors[id]; if (w && !isNamed(w.defId) && w.status !== 'dead') delete s.warriors[id]; } // beaten raiders do not come back: the space they left lies open
    if (!attackerWon) log(s, `${FACTIONS[b.defender as FactionId].name}が${TERRITORIES[b.territory].name}を守り抜いた`, b.defender as FactionId);
  }
  // Thieves keep what they stole unless they were felled or captured in a won battle.
  const lost = all.filter((u) => u.side === 'enemy' && (u.fled || !won)).reduce((n, u) => n + u.stolen, 0);
  if (lost) { const n = Math.min(Math.max(0, s.money), Math.round((lost * priceScale(s)) / 10) * 10); s.money -= n; res.gold -= n; }
  if (won && b.kind !== 'boss') {
    const bonus = Math.round((winGold * priceScale(s)) / 10) * 10;
    s.money += bonus; res.gold += bonus;
    for (const u of b.units) { // relics and healers that tend to the party after a victory
      const w = u.side === 'ally' && u.warriorId ? s.warriors[u.warriorId] : null;
      if (w && winHeal && usable(w) && w.faction === s.player) w.hp = Math.min(maxHpOf(w), w.hp + Math.round((maxHpOf(w) * winHeal) / 100));
    }
    const opened = spoils(s, res);
    if (s.cardGained) res.cardBlocked = true;
    else res.cards = [...rollCards(s, 'battle'), ...(opened ? rollCards(s, 'event', 'free').slice(0, 1) : [])]; // storehouses also hold something colourless
  }
  if (won && b.kind === 'dungeon') { const id = dungeonDrop(s); if (id) res.items.push(id); }
  else if (won && b.kind !== 'boss') { // an item now and then: the longer none has turned up, the likelier
    const found = chance(s, s.itemLuck);
    if (found) res.items.push(randomItem(s, 'any').id);
    s.itemLuck = Math.min(1, Math.max(0, s.itemLuck + (found ? -P.itemChanceStep : P.itemChanceStep)));
  }
  if (b.kind !== 'boss') {
    const tithe = Math.min(Math.max(0, s.money), Math.round((s.deck.reduce((n, id) => n + (CARDS[id].tithe ?? 0), 0) * priceScale(s)) / 10) * 10);
    s.money += b.gold - tithe; res.gold += b.gold - tithe;
    res.curses = [...b.afflicted];
    for (const id of b.afflicted) gainCurse(s, id);
  }
  if (b.kind === 'boss') { const g = all.find((u) => u.side === 'enemy' && u.defId === RANKS[s.finale!.at].foes[0]); res.left = g?.state === 'up' ? g.hp : 0; }
  recordBattle(s, b, res);
  s.omens = s.omens.map((o) => ({ ...o, battles: o.battles - 1 })).filter((o) => o.battles > 0);
  tidyRaiders(s);
  admit(s);
  s.pending = null;
  s.battle = null;
  s.result = res;
  s.phase = 'result';
  return res;
}
/** Leaves the result screen, optionally taking one of the offered cards and one of the offered treasures. Not before the player has made room for everyone captured. */
export function closeResult(s: GameState, card: string | null, treasure: string | string[] | null = null): void {
  const r = s.result;
  if (s.phase !== 'result' || !r || mustPart(s)) return;
  if (card && r.cards.includes(card)) gainCard(s, card);
  if (r.capitalBonus) for (const x of [treasure ?? []].flat().filter((id) => r.relics.includes(id)).slice(0, 1)) gainRelic(s, x);
  for (const id of r.items) gainItem(s, id);
  s.result = null;
  if (r.kind === 'boss') settleFinale(s, r.won, r.left ?? 0);
  else if (playerLost(s)) s.phase = 'gameover';
  else if (r.kind === 'event' || s.event) afterSiteFight(s, r.won); // also a story told in a labyrinth
  else if (r.kind === 'dungeon') afterDungeonFight(s, r.won);
  else if (finalReady(s) && !s.uniting) s.phase = 'bossSelect'; // the player says whether the last battle begins now
  else s.phase = r.kind === 'offense' ? 'player' : 'ai';
  // The merchant comes last: battle -> rewards -> card -> shop -> whatever was due next.
  if (r.fought && r.won && r.kind !== 'boss' && r.kind !== 'dungeon' && s.phase !== 'gameover') rollMerchant(s, s.phase);
}

// ---------- turn flow ----------
export function endPlayerTurn(s: GameState): boolean {
  if (s.phase !== 'player' || mustPart(s)) return false;
  s.queue = [...MAJORS.filter((f) => f !== s.player && !s.eliminated.includes(f)), 'neutral'];
  s.phase = 'ai'; s.respite = s.sieges ? stageOf(s).respite : Math.max(0, s.respite - 1); s.sieges = 0; s.settled = null;
  return true;
}

/** Income comes in first, then everybody is paid. There are no debts: where the gold runs out, the best paid go without and refuse to march until the next turn. */
export function settleEconomy(s: GameState) {
  const { income, salary } = forecast(s), left = s.money + income - salary;
  s.money = Math.max(0, left);
  s.unpaid = s.finale ? [] : goWithout(s, -left).map((w) => w.id); // in the last battle everybody marches, paid or not
  if (s.unpaid.length) log(s, `俸禄が${Math.round(-left).toLocaleString('ja-JP')}足りず、${s.unpaid.map((id) => WARRIORS[s.warriors[id].defId].name).join('、')}が出陣を拒んだ`, s.player, true);
  s.economy = { income, salary };
}
/** Everyone regains some HP once a full turn (player, rivals, neutrals) is over. */
export function recover(s: GameState) {
  for (const w of Object.values(s.warriors)) if (w.status !== 'dead') {
    if (w.territory && lordAt(s, w.territory) === w) continue; // what an attempt at a lord has got done stays done (lords.ts)
    w.hp = Math.min(maxHpOf(w), w.hp + recoveryOf(w, s));
  }
}
/** What the player hears when their turn begins: places developed further, and those that have given up without a fight. */
export interface Tidings { built: string[]; yielded: string[] }
/** The next turn of the player begins. */
export function startNextTurn(s: GameState): Tidings {
  recover(s);
  s.turn++;
  for (const w of roster(s, s.player)) if (deploymentOf(w) === 'admin') credit(s, w.defId, 'govern');
  const last = !!s.finale, news: Tidings = { built: develop(s), yielded: [] }; // before the income of the turn
  returnExiles(s);
  const before = stageOf(s).id;
  advance(s);
  if (stageOf(s).id > before) { log(s, `戦局が「${stageOf(s).name}」へ移った`, undefined, true); if (!last) fallStar(s); }
  tidyRaiders(s);
  s.actions = maxActions(s);
  s.cardGained = false;
  settleEconomy(s);
  s.phase = 'player';
  if (!last) { news.yielded = takeYields(s); settleWanderers(s); rollNotices(s); rollSigns(s); }
  return news;
}

/** A stage of the campaign the player has not been told about yet. */
export const stageNews = (s: GameState) => (stageOf(s).id > s.stageSeen ? stageOf(s) : null);
export function seeStage(s: GameState) { s.stageSeen = stageOf(s).id; }
export function seeNews(s: GameState) { s.news.shift(); }

// ---------- recruiting ----------
/** Who may ever answer the call: people without a nation, and the player's own countrymen. Nobody serving a rival, and no spirits. When they do is a matter of the land: see handOpen. */
export const recruitsOf = (f: MajorId) => RECRUIT_IDS.filter((id) => !WARRIORS[id].home || WARRIORS[id].home === f);
/** Only ordinary people, at any moment of a running campaign. One of each kind; losing them frees the place again. */
export const recruitLevel = (s: GameState, defId: string) => Math.min(maxLevel(defId), campaignLevel(s));
export const ownsKind = (s: GameState, defId: string) => [...roster(s, s.player), ...held(s)].some((w) => w.defId === defId);
export function recruitPrice(s: GameState, defId: string): number {
  const d = WARRIORS[defId], worth = (P.recruitBase + P.recruitPerSalary * d.worth) * (1 + P.recruitPerLevel * (recruitLevel(s, defId) - 1)) + P.recruitPerIncome * Math.max(0, d.income - P.recruitIncomeFrom);
  return Math.round((worth * (1 + P.recruitGrowthPerCapital * s.conqueredCapitals.length) * (1 - perk(s, 'recruitPct') / 100)) / 10) * 10;
}
export const recruitOpen = (s: GameState) => s.phase !== 'gameover' && s.phase !== 'victory';
/** How far the player has come with one condition. */
export function needNow(s: GameState, n: Need): { have: number; want: number } {
  if ('places' in n) return { have: n.places.filter((t) => s.owner[t] === s.player).length, want: n.places.length };
  const land = territoriesOf(s, s.player).filter((t) => n.on.every((x) => TERRITORIES[t].grounds.includes(x)));
  return 'count' in n ? { have: land.length, want: n.count } : { have: land.reduce((k, t) => k + builtUp(s, t), 0), want: n.built };
}
export const needMet = (s: GameState, n: Need) => { const { have, want } = needNow(s, n); return have >= want; };
/** Whether the land the player holds right now, and what has been made of it, brings such people in (data/recruits.ts). */
export const handOpen = (s: GameState, defId: string) => { const r = RECRUIT_RULES[defId], { home } = WARRIORS[defId]; return !!r && (!home || home === s.player) && (!r.ways.length || r.ways.some((way) => way.every((n) => needMet(s, n)))); };
export const openHands = (s: GameState) => recruitsOf(s.player).filter((id) => handOpen(s, id));
/** Tells the player who has begun to answer the call since `known`. */
function newHands(s: GameState, known: string[]): string[] {
  const now = openHands(s).filter((id) => !known.includes(id));
  if (now.length) log(s, `募兵に応じる者が増えた：${now.map((id) => WARRIORS[id].name).join('、')}`, s.player);
  return now;
}
/** What stands in the way of hiring somebody, the most lasting reason first. */
/** What can be paid with right now: gold spent in a battle that is still going on is gone already, although the books are only settled after it. */
export const goldAtHand = (s: GameState) => s.money + (s.phase === 'battle' ? Math.min(0, s.battle?.gold ?? 0) : 0);
export const recruitRefusal = (s: GameState, defId: string): 'owned' | 'locked' | 'full' | 'money' | null =>
  ownsKind(s, defId) ? 'owned' : !handOpen(s, defId) ? 'locked' : openPlaces(s) < 1 ? 'full' : goldAtHand(s) < recruitPrice(s, defId) ? 'money' : null;
export const canRecruit = (s: GameState, defId: string) => recruitOpen(s) && recruitsOf(s.player).includes(defId) && !recruitRefusal(s, defId);
export function recruit(s: GameState, defId: string): WarriorState | null {
  if (!canRecruit(s, defId)) return null;
  const price = recruitPrice(s, defId);
  s.money -= price;
  if (s.battle) s.battle.purse = Math.max(0, s.battle.purse - price); // the same coins cannot be thrown at the enemy as well
  return enlist(s, defId);
}
/** Somebody without a name joins: hired, or won over in a story. If every place is taken, they wait until the player has decided. */
export function enlist(s: GameState, defId: string): WarriorState {
  const w: WarriorState = {
    id: `${defId}#${s.nextId++}`, defId, faction: s.player, homeFaction: s.player, level: recruitLevel(s, defId), exp: 0, hp: maxHpAt(defId, recruitLevel(s, defId)), status: 'held', territory: null, role: 'defense',
  };
  s.warriors[w.id] = w;
  admit(s);
  return w;
}

// ---------- thirty places, and letting people go ----------
/** Those who would join and have no place yet: captured in the battle just fought, or met in a story. They serve nobody meanwhile. */
export const held = (s: GameState) => Object.values(s.warriors).filter((w) => w.status === 'held');
export const openPlaces = (s: GameState) => Math.max(0, CONFIRMED.maxWarriors - roster(s, s.player).length - held(s).length);
/** How many have to go, or be turned away, before everyone who is left has a place. (More than thirty can only come out of an older save.) */
export const surplus = (s: GameState) => Math.max(0, roster(s, s.player).length + held(s).length - CONFIRMED.maxWarriors);
/** When people can be let go: at rest on the map, and on the result of a battle for land. Not while a story or a labyrinth still counts on them. */
export const canPart = (s: GameState) => ['player', 'result', 'bossSelect'].includes(s.phase) && !s.dungeon && !s.event && !s.finale?.teams;
/** The player has to choose now, before anything else. */
export const mustPart = (s: GameState) => canPart(s) && surplus(s) > 0;
/** Whoever waits takes the places that are free, in the order they came. */
function admit(s: GameState) {
  for (const w of held(s).slice(0, Math.max(0, CONFIRMED.maxWarriors - roster(s, s.player).length))) {
    captureWarrior(w, s.player);
    log(s, `${WARRIORS[w.defId].name}が仲間に加わった`, s.player);
  }
}
/**
 * Lets somebody go, or turns away one who is waiting; only ever at the player's word. Their post falls vacant. Ordinary people are forgotten
 * and can be hired again. A named warrior exists once: they wander off, remembered in `exiles`, and may stand among the enemies one day.
 */
export function dismiss(s: GameState, warriorId: string): boolean {
  const w = s.warriors[warriorId];
  if (!w || w.faction !== s.player || !(usable(w) || w.status === 'held') || !canPart(s)) return false;
  log(s, w.status === 'held' ? `${WARRIORS[w.defId].name}を召し抱えず、放した` : `${WARRIORS[w.defId].name}に暇を出した`, s.player);
  if (isNamed(w.defId)) { Object.assign(w, { faction: 'neutral', status: 'ronin', territory: null, role: 'defense' }); delete w.star; s.exiles[w.id] = s.turn; } else delete s.warriors[w.id];
  admit(s);
  return true;
}
/** Several at once. Those turned away go first, so that nobody is taken in only to be sent off again. */
export function dismissAll(s: GameState, ids: string[]): boolean {
  const waits = (id: string) => Number(s.warriors[id]?.status === 'held');
  return ids.length > 0 && [...ids].sort((a, b) => waits(b) - waits(a)).map((id) => dismiss(s, id)).every(Boolean);
}
/** Everyone who could be let go, in the order to think about it: those who can be hired again tomorrow, other ordinary people, spirits, the named; the weakest first. Nobody is left out. */
export function partingOrder(s: GameState): WarriorState[] {
  const rank = (w: WarriorState) => (isNamed(w.defId) ? 3 : !RECRUIT_RULES[w.defId] ? 2 : handOpen(s, w.defId) ? 0 : 1);
  return roster(s, s.player).sort((a, b) => rank(a) - rank(b) || strength(a) - strength(b));
}
/**
 * Named warriors the player has let go come back as enemies in time: not at once, never for certain, and likelier the further the campaign
 * has come. From here on the ways of the world take over: one whose nation still stands joins it again when its next general takes the
 * field (ai.arrive), everyone else settles in the open country like all who have no lord (settleWanderers).
 */
export function returnExiles(s: GameState) {
  for (const [id, since] of Object.entries(s.exiles)) {
    const w = s.warriors[id];
    if (w?.status === 'ronin' && (s.turn - since < P.exileRest || !chance(s, P.exileChance * stageOf(s).id))) continue;
    delete s.exiles[id];
    if (w?.status === 'ronin' && rivals(s).includes(w.homeFaction as MajorId)) { w.faction = w.homeFaction; w.status = 'away'; }
  }
}
/** Named warriors without a lord take over spaces of the independent groups, so that they can be met and captured. */
export function settleWanderers(s: GameState) {
  for (const w of Object.values(s.warriors)) {
    // Also those of no nation who lost their place, and prisoners of the independent groups.
    if (!isNamed(w.defId) || w.faction !== 'neutral' || w.territory || w.status === 'dead' || w.id in s.exiles || !chance(s, P.wandererChance)) continue;
    const all = territoriesOf(s, 'neutral'), open = all.filter((t) => !guardOf(s, t)), free = open.length ? open : all.filter((t) => WARRIORS[guardOf(s, t)!.defId].mob && !starAt(s, t));
    if (!free.length) return;
    const t = pick(s, free);
    if (w.status === 'ronin') w.status = 'alive';
    place(s, w, t);
    log(s, `${WARRIORS[w.defId].name}が${TERRITORIES[t].name}に身を寄せた`, 'neutral', true);
  }
  tidyRaiders(s);
}

// ---------- save / load ----------
export const serialize = (s: GameState) => JSON.stringify(s);
/** A battle in progress goes on under the new rules, with everyone's HP, cards and statuses as they were. */
function reviseBattle(s: GameState, b: BattleState) {
  b.crit = 0;
  b.stances = modernMods(b.stances as Record<string, number>);
  b.land = { ally: playerMods(s), enemy: b.attacker === s.player || b.kind === 'boss' ? landBonus(s, b.defender === s.player ? 'heaven' : b.defender) : landBonus(s, b.attacker) };
  Object.assign(b.count, { skills: 0, bigs: 0 });
  for (const u of b.units) {
    for (const k of ['atk', 'def', 'luck']) delete (u as unknown as Record<string, unknown>)[k];
    u.level = Math.min(u.side === 'ally' ? maxLevel(u.defId) : Infinity, u.level);
    u.grow = Math.round(u.grow / 6);
    u.mods = u.side === 'ally' ? sumMods(traitsAt(u.defId, u.level).map((t) => t.mods)) : {};
  }
}
/** Cards and relics that moved to the black nation, and what the others have instead. */
const NOW_FREE: Record<string, string> = { houroku: 'kagyuu', teppou: 'touseki', kunikuzushi: 'hajoutsui', tamabukuro: 'shokoku', hinawa: 'sakigake' };
/** A campaign from before the fourth nation: it raises its banner in the great castle if nobody has taken it; otherwise its people wander, and the castle counts as taken. */
function foundBlack(s: GameState) {
  const f = 'black', seat = FACTIONS[f].capital!, over = s.phase === 'bossSelect' || s.phase === 'victory' || s.battle?.kind === 'boss' || (s.result?.kind === 'boss');
  Object.assign(s, { progress: 0, stageSeen: 1, idle: {}, sieges: 0, respite: 0, settled: null });
  const land = TERRITORY_IDS.filter((t) => s.owner[t] !== 'neutral').length;
  s.progress = Math.min(P.oldSaveProgress, s.turn - 1 + Math.max(0, Math.floor((land - 15) / 4))); s.stageSeen = stageAt(s.progress).id; // no old campaign wakes up among legends
  const stands = !over && s.owner[seat] === 'neutral';
  for (const id of ROSTER_IDS) {
    const d = WARRIORS[id], w = s.warriors[id];
    if (w && !(d.faction === f && w.faction !== s.player && w.status !== 'dead')) continue;
    const own = d.faction === s.player, joins = own || (d.faction === f ? stands : !s.eliminated.includes(d.faction));
    if (w) { w.homeFaction = d.faction; if (s.battle?.units.some((u) => u.warriorId === id) || s.pending?.party.includes(id)) continue; }
    s.warriors[id] = { ...(w ?? { id, defId: id, level: d.startLevel, exp: 0, hp: maxHpAt(id, d.startLevel) }), homeFaction: d.faction, faction: joins ? d.faction : 'neutral', status: !joins ? 'ronin' : d.faction === f ? 'away' : 'alive', territory: null, role: 'defense' };
  }
  if (stands) {
    for (const t of TERRITORY_IDS) if (TERRITORIES[t].owner === f && s.owner[t] === 'neutral' && s.battle?.territory !== t && s.event?.site !== t) {
      const g = guardOf(s, t);
      if (g) { g.territory = null; if (isNamed(g.defId)) g.status = 'ronin'; }
      s.owner[t] = f;
    }
    arrive(s, f, Infinity);
    for (const w of roster(s, f)) { w.level = Math.min(maxLevel(w.defId), Math.max(1, w.level + edgeOf(s, f).level)); w.hp = maxHpOf(w); }
    s.warriors[ARRIVALS[f][0]].territory = seat;
    for (const t of territoriesOf(s, f)) if (!guardOf(s, t)) spawn(s, pick(s, MUSTER[f][stageOf(s).id].soldiers), f).territory = t;
    log(s, `${FACTIONS[f].name}が${TERRITORIES[seat].name}に旗を揚げた`, f, true);
  } else {
    if (!s.eliminated.includes(f)) s.eliminated.push(f);
    if ((over || s.owner[seat] === s.player) && !s.conqueredCapitals.includes(seat)) s.conqueredCapitals.push(seat);
  }
  tidyRaiders(s);
  const now = (id: string) => NOW_FREE[id] ?? id, card = (c: HandCard) => { c.id = now(c.id); };
  s.deck = s.deck.map(now); s.relics = s.relics.map(now);
  if (s.shop) for (const i of [...s.shop.cards, ...s.shop.free, ...s.shop.relics]) i.id = now(i.id);
  if (s.event) s.event.cards = s.event.cards.map(now);
  if (s.result) Object.assign(s.result, { cards: s.result.cards.map(now), relics: s.result.relics.map(now) });
  if (s.battle) { s.battle = { ...freshArts(), ...s.battle }; for (const p of [s.battle.draw, s.battle.hand, s.battle.discard, s.battle.exhausted]) p.forEach(card); for (const u of s.battle.units) u.status = { ...u.status }; }
}
/** Cards that left the game when each nation's pool was redrawn around its styles (data/styles.ts), and what took their place. */
export const HEIRS: Record<string, string> = {
  bukiotoshi: 'ikkatsu', nadegiri: 'koubou', tsujikaze: 'kijinran', daijoudan: 'kabutowari', kamaekuzushi: 'yoroidoshi', shukyuu: 'saedachi', kaishaku: 'kenbu',
  kimachi: 'karuwaza', fuiuchi: 'yamiuchi', senpuku: 'zanei', ninken: 'kasumigiri', futokoro: 'kirigakure', saiki: 'kisaku', suiton: 'karakuri',
  hoshiura: 'maen', yobimodoshi: 'ooharae', tamagurai: 'reiki', kimon: 'yakuyoke',
  buntori: 'tsurube', joumon: 'yoroikudaki', tanebi: 'danyakuko',
  shinsui: 'nenbutsu', amagoi: 'meisou', kamioroshi: 'meisou', mangan: 'reidan',
};
/** The same for relics: 髑髏の金盃 did what 苦痛の印 does, only with curses. */
const RELIC_HEIRS: Record<string, string> = { dokurohai: 'kutsuu' };
/** Replaces cards wherever a campaign keeps them. Reads saves of every version, so most places may be missing. */
function recast(s: GameState, heirs: Record<string, string>) {
  const now = (id: string) => heirs[id] ?? id, each = (l?: Array<{ id: string }>) => { for (const x of l ?? []) x.id = now(x.id); };
  s.deck = s.deck.map(now);
  each(s.shop?.cards); each(s.shop?.free);
  const relic = (id: string) => RELIC_HEIRS[id] ?? id;
  if (s.relics) s.relics = s.relics.map(relic);
  if (s.result?.relics) s.result.relics = s.result.relics.map(relic);
  const chests = Object.values(s.dungeons ?? {}).map((d) => (d.open?.kind === 'chest' ? d.open.loot : null));
  for (const x of [s.event, s.result, s.dungeon?.spoils, ...chests]) if (x?.cards) x.cards = x.cards.map(now);
  const b = s.battle;
  if (b) { for (const p of [b.draw, b.hand, b.discard, b.exhausted, b.choice?.offer]) each(p); if (b.playing?.used) each([b.playing.used]); delete (b.land?.ally as Record<string, number> | undefined)?.startCurse; } // what 髑髏の金盃 did has happened already
}
export function deserialize(text: string): GameState | null {
  try {
    const s = JSON.parse(text) as GameState;
    if (s.version < 16) recast(s, HEIRS);
    if (s.version < 12) for (const w of Object.values(s.warriors)) w.role = 'defense'; // whoever held a place so far was its guard
    if ((s.version as number) === 3) { // same map and warriors; only the newer systems are missing
      Object.assign(s, freshExtras(), { version: 4, event: null, phase: s.phase === 'event' ? 'player' : s.phase });
      if (s.result) s.result.fought = true;
    }
    if ((s.version as number) === 4) {
      for (const w of Object.values(s.warriors)) w.hp = oldMaxHp(w.defId, WARRIORS[w.defId].hp, w.level);
      s.version = 5;
    }
    if ((s.version as number) === 5) {
      s.looted = TERRITORY_IDS.filter((t) => TERRITORIES[t].kind !== 'circle' && s.owner[t] === s.player);
      for (const w of Object.values(s.warriors)) if (w.faction === 'neutral' && WARRIORS[w.defId].mob) { const e = ENCOUNTERS.find((x) => x.foes[0] === w.defId); if (e) w.band = e.id; }
      if (s.result) Object.assign(s.result, { relics: [], gold: 0 });
      s.version = 6;
    }
    if ((s.version as number) === 6) { // the schools were redrawn: every card of another nation becomes one of the player's own
      const own = SCHOOL_OF[s.player], pool = poolOf(own).filter((c) => c.rarity !== 'rare');
      const now = (id: string) => {
        if (id === 'naguru') return `naguru_${s.player}`;
        if (id === 'mamoru' || id === 'jingamae') return `mamoru_${s.player}`;
        const c = CARDS[id];
        if (c && [own, 'free', 'curse', 'status'].includes(c.school)) return id;
        return id === 't_shuriken' ? id : pool[[...id].reduce((n, x) => (n * 31 + x.charCodeAt(0)) % 9973, 7) % pool.length].id;
      };
      s.deck = s.deck.map(now);
      if (s.shop) { s.shop.free = []; for (const i of s.shop.cards) i.id = now(i.id); }
      if (s.event) s.event.cards = s.event.cards.map(now);
      if (s.result) Object.assign(s.result, { cards: s.result.cards.map(now), curses: [] });
      if (s.battle) {
        for (const p of [s.battle.draw, s.battle.hand, s.battle.discard, s.battle.exhausted ?? []]) for (const c of p) c.id = now(c.id);
        upgradeBattle(s.battle, own, s.money);
      }
      s.version = 7;
    }
    if ((s.version as number) === 7) { // attack and defence are gone: wounds keep their share, levels their place on the new road
      s.promotions = [];
      for (const w of Object.values(s.warriors)) {
        const share = w.hp / oldMaxHp(w.defId, WARRIORS[w.defId].hp, w.level);
        if (!WARRIORS[w.defId].mob || WARRIORS[w.defId].recruit) w.level = Math.min(maxLevel(w.defId), w.level);
        if (w.level >= maxLevel(w.defId) || w.exp >= expToNext(w.level)) w.exp = 0;
        w.hp = Math.min(maxHpOf(w), Math.max(1, Math.round(maxHpOf(w) * share)));
      }
      s.omens = s.omens.map((o) => ({ ...o, mods: modernMods(o.mods as Record<string, number>) }));
      for (const x of s.event?.todo ?? []) if (x.t === 'omen') x.mods = modernMods(x.mods as Record<string, number>);
      for (const e of s.result?.exp ?? []) e.catchUp = 0;
      if (s.battle) reviseBattle(s, s.battle);
      s.version = 8;
    }
    if ((s.version as number) === 8) {
      foundBlack(s);
      s.version = 9;
    }
    if ((s.version as number) === 9) { // consumable items
      Object.assign(s, { items: [...P.startItems], itemLuck: P.itemChance });
      if (s.shop) s.shop.items = [];
      if (s.result) s.result.items = [];
      if (s.battle) s.battle = { ...freshArts(), ...s.battle, items: [...s.items] };
      s.version = 10;
    }
    if ((s.version as number) === 10) { // several actions a turn, territories that can be built up, labyrinths
      const old = s as unknown as { attacked?: boolean };
      Object.assign(s, { actions: maxActions(s) - (old.attacked ? 1 : 0), built: {}, dungeons: freshDungeons(), dungeon: null });
      delete old.attacked;
      s.version = 11;
    }
    if ((s.version as number) === 11) { // only the undeployed march out by now; those who had left a post for a sortie keep it
      const old = s as unknown as { posts?: Record<string, string> };
      for (const [id, post] of Object.entries(old.posts ?? {})) { const w = s.warriors[id]; if (w && usable(w) && w.faction === s.player && s.owner[post] === s.player && !guardOf(s, post)) w.territory = post; }
      delete old.posts;
      if (s.result) s.result.admins = [];
      s.version = 12;
    }
    if ((s.version as number) === 12) { // one administrator a place: the ablest stays, the others are free again. Who is over the thirtieth place is for the player to say (mustPart)
      s.exiles = {};
      if (s.result) s.result.hands = [];
      for (const t of TERRITORY_IDS) for (const w of adminsOf(s, t).sort((a, b) => adminBlock(b) - adminBlock(a)).slice(CONFIRMED.adminSeats)) {
        place(s, w, null);
        log(s, `内政は1つの地に1人となり、${WARRIORS[w.defId].name}は${TERRITORIES[t].name}から待機に戻った`, s.player, true);
      }
      s.version = 13;
    }
    if ((s.version as number) === 13) { // development goes by itself; what had been built stays
      s.works = {};
      s.version = 14;
    }
    if ((s.version as number) === 14 || (s.version as number) === 15) s.version = 16; // cards and relics were taken care of at the start
    if ((s.version as number) === 16) { // a step of development takes half as long, there are no debts any more
      s.unpaid = [];
      s.money = Math.max(0, s.money);
      for (const [t, n] of Object.entries(s.works)) if (n > 1) s.works[t] = Math.floor(n / 2); else delete s.works[t];
      s.version = 17;
    }
    if ((s.version as number) === 17) { // land that was taken before stays at peace; each nation is as large as it has been so far as anybody remembers
      delete (s as unknown as { governance?: unknown }).governance;
      s.version = 18;
    }
    if ((s.version as number) === 18) { // the stars that would have fallen so far do not fall any more. Whoever stood before the lord of the heavens already has the first two battles behind them only if the fight had begun
      Object.assign(s, { stars: [], news: [], finale: null });
      const fought = s.battle?.kind === 'boss' ? s.battle.units.filter((u) => u.side === 'ally' && u.warriorId).map((u) => u.warriorId!) : s.result?.kind === 'boss' ? s.result.exp.map((x) => x.warriorId) : null;
      if (fought || s.phase === 'bossSelect') s.finale = { ...freshFinale(), ...(fought ? { teams: [[], [], fought], at: 2, beaten: [true, true], tries: 1 } : {}) };
      if (s.battle?.kind === 'boss') for (const u of s.battle.units) if (u.defId === RANKS[2].foes[0]) u.forms = 0;
      s.version = 19;
    }
    if ((s.version as number) === 19) { // nobody has kept track of people so far; the order in which the seats fell is all that is known
      Object.assign(s, { born: s.rng, uniting: false, deeds: {}, annals: taken(s).sort((a, b) => s.conqueredCapitals.indexOf(FACTIONS[a].capital!) - s.conqueredCapitals.indexOf(FACTIONS[b].capital!)).map((f) => ({ turn: 0, k: 'seat', of: f, at: FACTIONS[f].capital! })) });
      // Supports, ambitions and restless land have come and gone; people who had risen are a group like any other now.
      for (const k of ['unrest', 'revolts', 'peak', 'rice', 'ambitions']) delete (s as unknown as Record<string, unknown>)[k];
      s.news = s.news.filter((x) => x.kind === 'star');
      for (const w of Object.values(s.warriors)) if (w.band?.startsWith('ikki')) { const b = w.territory && !s.battle ? wildBand(s, w.territory) : ENCOUNTERS[0]; Object.assign(w, { band: b.id, defId: b.foes[0] }); w.hp = maxHpOf(w); if (!w.territory) delete s.warriors[w.id]; }
      for (const f of rivals(s)) drill(s, f);
      s.version = SAVE_VERSION;
    }
    if (s.version !== SAVE_VERSION || !MAJORS.includes(s.player)) return null;
    if (s.pending) s.pending.party = s.pending.party.filter((id) => s.warriors[id]); // the oldest saves: some who were on the march have no place in the world of today
    const wrong = flaw(s); // it refers to content which no longer exists, or its scene is missing
    if (wrong) console.warn(`A save was refused: ${wrong}`);
    return wrong ? null : s;
  } catch (e) { console.warn('A save was refused:', e); return null; }
}
