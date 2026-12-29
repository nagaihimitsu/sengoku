import { ARRIVALS, CONSOLIDATION, EDGE, EDGE_AGAINST, grownForm, LEVEL_CAP, LEVEL_EVERY, MUSTER, NO_EDGE, stageAt, type Edge, type StageDef } from '../data/campaign';
import { CONFIRMED, PROVISIONAL as P } from '../data/config';
import { ENCOUNTER, ENCOUNTERS, RETINUE } from '../data/encounters';
import { FACTIONS, MAJORS } from '../data/factions';
import { maxLevel } from '../data/growth';
import { HOMES } from '../data/homes';
import { TERRITORIES, TERRITORY_IDS } from '../data/territories';
import { FAMED, WARRIORS } from '../data/warriors';
import { maxHpAt } from './battle';
import { bodyguards, lordAt, lordDef, seatOf } from './lords';
import { chance, pick, rand, shuffle } from './rng';
import { starAt } from './stars';
import {
  byStrength, captureWarrior, companions, conquer, defenseParty, emptyResult, escortsOf, garrisonOf, guardOf, holders, hpShare, isNamed, isVacant, log, maxHpOf, place, playerLost, reserves, roster, seedsOf, startNextTurn, targetsOf, territoriesOf, vacantFor, winChance, type Tidings,
} from './strategy';
import type { EncounterDef, FactionId, GameState, MajorId, Stage, WarriorState } from './types';

/**
 * The world without the player: what the campaign does round by round, how rivals raise soldiers, spread and march, and how the independent
 * groups strike. Numbers and names are data (data/campaign.ts, data/config.ts).
 */

// ---------- the campaign ----------
export const stageOf = (s: GameState): StageDef => stageAt(s.progress);
export const campaignLevel = (s: GameState) => Math.min(LEVEL_CAP, 1 + Math.floor(s.progress / LEVEL_EVERY));
export function edgeOf(s: GameState, f: FactionId): Edge {
  if (f === s.player || f === 'neutral') return NO_EDGE;
  return EDGE[f] ?? EDGE_AGAINST[s.player] ?? NO_EDGE;
}
const HELD = TERRITORY_IDS.filter((t) => TERRITORIES[t].owner !== 'neutral').length;
/** Rounds that have passed, and how much of the open country the nations have divided among themselves at its highest. */
export function advance(s: GameState) {
  const settled = s.progress - (s.turn - 2); // called after the turn has been counted up
  const land = TERRITORY_IDS.filter((t) => s.owner[t] !== 'neutral').length;
  s.progress = s.turn - 1 + Math.max(settled, Math.floor((land - HELD) / CONSOLIDATION));
  for (const f of rivals(s)) { arrive(s, f, 1); drill(s, f); }
  drill(s, 'neutral');
  for (const t of TERRITORY_IDS) train(s, t);
}
export const rivals = (s: GameState) => MAJORS.filter((f) => f !== s.player && !s.eliminated.includes(f));
const lordOf = (f: MajorId) => ARRIVALS[f][0];
/** Named warriors of a rival who have not taken the field come as the stages allow, `most` at a time. */
export function arrive(s: GameState, f: MajorId, most: number) {
  const want = stageOf(s).generals + edgeOf(s, f).generals, out = ARRIVALS[f].slice(0, want).filter((id) => s.warriors[id]?.status === 'away' && s.warriors[id].faction === f);
  for (const id of out.slice(0, most)) {
    s.warriors[id].status = 'alive';
    if (s.turn > 1) log(s, `${FACTIONS[f].name}の${WARRIORS[id].name}が参陣した`, f, true);
  }
}
/** Rivals and independent warriors keep pace with the campaign, not with the battles they happen to have fought. */
export function drill(s: GameState, f: FactionId) {
  const extra = Math.max(0, campaignLevel(s) - 1 + edgeOf(s, f).level);
  for (const w of roster(s, f)) {
    if (w.territory && w.role === 'escort' && !isNamed(w.defId)) continue; // see train
    const to = isNamed(w.defId) ? f !== 'neutral' && w.defId === lordOf(f) ? Math.min(maxLevel(w.defId), lordDef(s).level) : Math.min(maxLevel(w.defId), WARRIORS[w.defId].startLevel + Math.floor(extra * (f === 'neutral' ? 0.75 : 1))) : 1 + extra;
    if (to > w.level) become(w, { level: to });
  }
}
/** Another level or another kind of soldier. Wounds stay in proportion: nobody recovers by growing. */
function become(w: WarriorState, to: Partial<Pick<WarriorState, 'level' | 'defId'>>) {
  const share = hpShare(w);
  if (to.level) w.exp = 0;
  Object.assign(w, to);
  w.hp = Math.max(1, Math.round(maxHpOf(w) * share));
}

// ---------- garrisons: who stands beside a guard ----------
/**
 * The escorts of a place are people like everyone else, who fight, bleed and die. They are raised here when somebody settles, and nowhere else:
 * what a battle has cost a garrison is never made up for. All that changes later is their training (train).
 */
export function foundGarrison(s: GameState, tid: string) {
  const g = guardOf(s, tid), f = s.owner[tid];
  if (!g || f === s.player || escortsOf(s, tid).length) return;
  for (const id of f === 'neutral' ? companions(g, stageOf(s).id) ?? wildBand(s, tid).foes.slice(-2) : seatOf(s, tid) ? bodyguards(s, f) : garrisonOf(s, f, tid)) {
    const w = spawn(s, id, f), level = escortLevel(s, tid, g);
    Object.assign(w, { territory: tid, role: 'escort', level, hp: maxHpAt(id, level), ...(g.band ? { band: g.band } : {}) });
  }
}
export const foundGarrisons = (s: GameState) => TERRITORY_IDS.forEach((t) => foundGarrison(s, t));
const escortLevel = (s: GameState, tid: string, g: WarriorState) => (g.faction === 'neutral' || seatOf(s, tid) ? g.level : Math.max(1, g.level - P.garrisonLag));
/** Those who are still there keep up with their guard and with the campaign. (Bands without a name grow together: see stirBands.) */
function train(s: GameState, tid: string) {
  const g = guardOf(s, tid), f = s.owner[tid];
  if (!g || f === s.player) return;
  const two = escortsOf(s, tid).filter((w) => !isNamed(w.defId)), seat = seatOf(s, tid), level = escortLevel(s, tid, g);
  const want: string[] = f === 'neutral' ? [] : seat ? bodyguards(s, seat) : garrisonOf(s, f, tid), fine = f === 'neutral' ? [] : seat ? want : MUSTER[f][stageOf(s).id].soldiers;
  two.forEach((w, i) => {
    const defId = f !== 'neutral' ? (fine.includes(w.defId) ? w.defId : want[i % want.length]) : RETINUE[g.defId] ? grownForm(w.defId, stageOf(s).id) : w.defId;
    if (defId !== w.defId || level > w.level) become(w, { defId, ...(level > w.level ? { level } : {}) });
  });
}
/** Where the guard is gone, the best of those who are left takes over. */
export function closeRanks(s: GameState, tid: string) {
  if (s.owner[tid] === s.player || guardOf(s, tid)) return;
  const next = escortsOf(s, tid).sort(byStrength)[0];
  if (next) next.role = 'defense';
}

// ---------- independent groups ----------
/** Road steps from every space to the nearest seat of a nation. */
export const REMOTENESS: Record<string, number> = (() => {
  const d: Record<string, number> = Object.fromEntries(MAJORS.map((f) => [FACTIONS[f].capital!, 0]));
  const q = Object.keys(d);
  for (const u of q) for (const v of TERRITORIES[u].adjacent) if (!(v in d)) { d[v] = d[u] + 1; q.push(v); }
  return d;
})();
/** Which kind of group a place can harbour now: that of the stage, and one higher far from every castle once the first stage is over. */
export const tierOf = (s: GameState, tid: string): Stage => { const n = stageOf(s).id; return (n > 1 && REMOTENESS[tid] >= P.remoteFrom ? Math.min(4, n + 1) : n) as Stage; };
export function spawn(s: GameState, defId: string, f: FactionId): WarriorState {
  const level = Math.max(1, campaignLevel(s) + edgeOf(s, f).level);
  const w: WarriorState = { id: `${defId}#${s.nextId++}`, defId, faction: f, homeFaction: f, level, exp: 0, hp: maxHpAt(defId, level), status: 'alive', territory: null, role: 'defense' };
  s.warriors[w.id] = w;
  return w;
}
export function spawnBand(s: GameState, band: EncounterDef | string, tid: string): WarriorState {
  const e = typeof band === 'string' ? ENCOUNTER[band] : band, w = spawn(s, e.foes[0], 'neutral');
  w.band = e.id; w.territory = tid;
  foundGarrison(s, tid);
  return w;
}
const bandsFor = (tid: string, tier: Stage) => ENCOUNTERS.filter((e) => e.tier === tier && e.terrain.includes(TERRITORIES[tid].terrain));
const faces = (e: EncounterDef) => [...e.foes].sort().join();
/** How hard a place is in this campaign, as an index into its lots (homes.ts). It follows from the campaign alone, so it is the same at every stage. */
export function hardness(s: GameState, tid: string): number {
  let seed = s.born; for (const c of tid) seed = Math.imul(seed ^ c.charCodeAt(0), 0x01000193);
  let at = rand({ rng: seed }) * P.bandOdds.reduce((n, x) => n + x, 0);
  return Math.max(0, P.bandOdds.findIndex((x) => (at -= x) < 0));
}
/** How hard a group is: where it stands now, or else in the place it has come from; if it has no place of its own, as hard as the ground it holds. */
function hardnessOf(s: GameState, e: EncounterDef, tid: string): number {
  for (const t of [tid, ...Object.keys(HOMES)]) { const i = HOMES[t]?.[e.tier].findIndex((l) => l.includes(e)) ?? -1; if (i >= 0) return i; }
  return hardness(s, tid);
}
/**
 * Some group that could live in a place now, with room for so many. Where people of its own live (homes.ts), it is one of those of the given difficulty (the
 * nearest one if they have no room); elsewhere it is whoever suits the ground. `used` counts who has been met already, so that the map repeats itself as little as possible.
 */
export function wildBand(s: GameState, tid: string, tier = tierOf(s, tid), room = 1, hard = hardness(s, tid), used: Record<string, number> = {}): EncounterDef {
  const fits = (l: EncounterDef[]) => l.filter((e) => e.foes.length >= room), rarest = (l: EncounterDef[]) => { const n = Math.min(...l.map((e) => used[faces(e)] ?? 0)); return pick(s, l.filter((e) => (used[faces(e)] ?? 0) === n)); };
  const lots = (HOMES[tid]?.[tier] ?? []).map((l, i) => ({ l: fits(l), off: Math.abs(i - hard) })).filter((x) => x.l.length).sort((a, b) => a.off - b.off);
  return rarest(lots[0]?.l ?? fits(bandsFor(tid, tier)));
}
/** The open country at the start: one of its own groups on every free space. It stays until it is beaten or driven out, or grows with the world. */
export function settleBands(s: GameState) {
  const used: Record<string, number> = {};
  for (const t of shuffle(s, TERRITORY_IDS.filter((x) => isVacant(s, x)))) {
    const e = wildBand(s, t, tierOf(s, t), 1, undefined, used), who = faces(e);
    used[who] = (used[who] ?? 0) + 1;
    spawnBand(s, e, t);
  }
}
const isBand = (w: WarriorState | null): w is WarriorState => !!w && w.faction === 'neutral' && !!w.band && !isNamed(w.defId);
/** Between rounds some groups grow into their elder form, and new ones move into land that nobody has claimed. */
export function stirBands(s: GameState) {
  for (const t of territoriesOf(s, 'neutral')) {
    const w = guardOf(s, t), tier = tierOf(s, t);
    if (!w) { // a group that has been driven from its place comes first, wherever it finds ground that suits it
      if (!chance(s, P.resettleChance)) continue;
      const lost = Object.values(s.warriors).find((x) => x.status === 'away' && x.band && !x.lead && ENCOUNTER[x.band].terrain.includes(TERRITORIES[t].terrain));
      if (lost) settle(s, [lost, ...Object.values(s.warriors).filter((x) => x.lead === lost.id)], t); else spawnBand(s, wildBand(s, t), t);
      continue;
    }
    const now = isBand(w) ? ENCOUNTER[w.band!] : null;
    if (!now || now.tier >= tier || !chance(s, P.growChance)) continue;
    const up = (now.tier + 1) as Stage, heir = now.grows ? ENCOUNTER[now.grows] : null, own = heir && HOMES[t] && heir.terrain.length ? null : heir; // a place with people of its own finds the next of them itself, as hard as the last; only a star keeps its line
    if (own && own.tier > tier) continue; // some lines skip a stage and wait for the next
    const all = holders(s, t).filter((y) => !isNamed(y.defId)); // nobody is lost in growing up: a stranger's shape has to have room for everybody
    const e = own && (!own.terrain.length || own.terrain.includes(TERRITORIES[t].terrain)) ? own : wildBand(s, t, up, all.length, hardnessOf(s, now, t));
    const free = now.foes.map((_, i) => i); // each grows into the one who has their place in the elder form; a gap stays a gap
    for (const x of all) {
      const i = Math.max(0, free.findIndex((k) => now.foes[k] === x.defId));
      become(x, { defId: e.foes[free.splice(i, 1)[0] ?? 0] ?? e.foes.at(-1)! }); x.band = e.id;
    }
  }
}
/** Takes a group as it is to a place, the first in command. */
function settle(s: GameState, group: WarriorState[], tid: string) {
  group.forEach((w, i) => { w.status = 'alive'; place(s, w, tid, i ? 'escort' : 'defense'); });
}
/** People of no nation who have lost their place to a rival: the named wander on, a group moves next door if nobody lives there, or waits in the hills for vacant land. */
export function scatter(s: GameState, group: WarriorState[], from: string) {
  for (const w of group) { place(s, w, null); if (isNamed(w.defId)) w.status = 'ronin'; }
  const rest = group.filter((w) => !isNamed(w.defId) && w.band), next = TERRITORIES[from].adjacent.find((t) => isVacant(s, t));
  if (next) settle(s, rest, next); else rest.forEach((w, i) => { w.status = 'away'; if (i) w.lead = rest[0].id; });
}

// ---------- rivals: soldiers and posts ----------
/** Raises soldiers for the field army without asking what they cost. A nation that has hardly anyone left calls up everybody. */
export function muster(s: GameState, f: MajorId) {
  const st = stageOf(s), { soldiers: pool, guard } = MUSTER[f][st.id], all = roster(s, f), field = reserves(s, f).length;
  const n = Math.min(P.fieldArmy - field, st.levy + edgeOf(s, f).levy + (field < CONFIRMED.partySize ? P.emergencyLevy : 0));
  for (let i = 0; i < n; i++) spawn(s, pick(s, pool), f);
  // Old hands of a lower stage are taught or relieved, a few each round.
  const known = new Set([...pool, ...guard]);
  for (const w of shuffle(s, all.filter((x) => !isNamed(x.defId) && !known.has(x.defId))).slice(0, P.renewPerTurn)) become(w, { defId: pick(s, pool) });
}
/** What makes a place worth guarding: the way to the seat of the nation, the player next door, income. */
function weight(s: GameState, f: MajorId, t: string): number {
  const home = FACTIONS[f].capital!;
  return (TERRITORIES[t].adjacent.includes(home) ? 3 : 0) + (TERRITORIES[t].adjacent.some((a) => s.owner[a] === s.player) ? 2 : 0) + (TERRITORIES[t].kind === 'circle' ? 0 : 1.5) + TERRITORIES[t].income / 1000;
}
/** Generals who go wherever the war is: every second one of the first hour, and all who were taken into service later. */
export const marches = (f: MajorId, defId: string) => ARRIVALS[f].indexOf(defId) % 2 === 1 || (isNamed(defId) && !ARRIVALS[f].includes(defId));
/**
 * Every place has a guard of its own, so neither the war elsewhere nor an attack next door strips it. Land that was empty when it was taken is
 * given one; a garrison that has lost people stays as it is. The lord holds the seat of the nation, every second general one of its most
 * important places, where they can be met; the others march, and leave a place they have taken once somebody else holds it and the player is not next door.
 */
export function staff(s: GameState, f: MajorId) {
  const home = FACTIONS[f].capital!, lord = s.warriors[lordOf(f)], mine = territoriesOf(s, f);
  if (mine.includes(home)) {
    if (lord?.faction === f && lord.status === 'alive') { if (lord.territory !== home) place(s, lord, home); }
    else if (!guardOf(s, home)) { const best = roster(s, f).filter((w) => !w.territory).sort(byStrength)[0]; if (best) place(s, best, home); }
  }
  const byWeight = mine.filter((t) => t !== home).sort((a, b) => weight(s, f, b) - weight(s, f, a)), captain = (t: string) => { const g = guardOf(s, t); return !!g && isNamed(g.defId); };
  for (const w of roster(s, f)) {
    const t = w.territory;
    if (!isNamed(w.defId) || w === lord || !marches(f, w.defId) || !t || t === home || holders(s, t).length < 2 || TERRITORIES[t].adjacent.some((a) => s.owner[a] === s.player)) continue;
    place(s, w, null); closeRanks(s, t);
  }
  for (const id of ARRIVALS[f].slice(1)) {
    const w = s.warriors[id];
    if (!w || w.faction !== f || w.status !== 'alive' || w.territory || marches(f, id)) continue;
    const t = byWeight.find((x) => !captain(x) && holders(s, x).length === CONFIRMED.partySize); // they relieve the guard of a whole garrison: nobody fills a gap
    if (t) place(s, w, t);
  }
  for (const t of byWeight) if (!guardOf(s, t)) {
    const spare = reserves(s, f).filter((w) => !isNamed(w.defId)).sort(byStrength);
    place(s, spare.length > P.fieldArmy ? spare[0] : spawn(s, pick(s, MUSTER[f][stageOf(s).id].soldiers), f), t);
  }
}

// ---------- marching ----------
export interface AiReport { faction: FactionId | null; text: string; territory: string | null; conquered: boolean; /** the player's turn begins, and there is something to tell about it */ news?: 'good' | 'bad' }
interface Plan { target: string; party: WarriorState[] }
/** The three who would march now. The badly wounded stay behind. */
const fieldParty = (s: GameState, f: FactionId) => reserves(s, f).filter((w) => hpShare(w) >= P.fitToMarch).sort(byStrength).slice(0, CONFIRMED.partySize);
/** How often the rivals together may attack guarded places of the player in one turn: a wide realm is open at more than one point. */
export const siegesAllowed = (s: GameState) => stageOf(s).sieges + Math.floor(territoriesOf(s, s.player).length / P.landPerSiege);
const siegeOpen = (s: GameState, t: string) => s.owner[t] !== s.player || !guardOf(s, t) || (!s.respite && s.sieges < siegesAllowed(s));
/** Places next door that a nation may take by force: neither the soldiers of the heavens nor the seat of a rival, which falls only to the player. */
const preyOf = (s: GameState, f: MajorId) => targetsOf(s, f).filter((t) => !isVacant(s, t) && !starAt(s, t) && !(TERRITORIES[t].capital && s.owner[t] !== s.player));
/** Scores every place next door by the chance to win it and what it is worth; the longer a rival has sat still, the more it dares. */
export function planMajor(s: GameState, f: MajorId): Plan | null {
  const st = stageOf(s), idle = s.idle[f] ?? 0;
  if (s.turn <= P.graceTurns) return null;
  const party = fieldParty(s, f);
  if (!party.length) return null;
  const seeds = seedsOf(party), home = FACTIONS[f].capital!, land = territoriesOf(s, f).length;
  const least = Math.max(P.aiMinWinFloor, P.aiMinWinChance - idle * P.idleDares);
  let best: { target: string; score: number } | null = null;
  for (const target of preyOf(s, f)) {
    const t = TERRITORIES[target], owner = s.owner[target];
    if (!siegeOpen(s, target)) continue;
    if (owner === 'neutral' && land >= st.reach && idle < P.idleMax) continue;
    const p = guardOf(s, target) ? winChance(seeds, defenseParty(s, target)) : 1;
    if (p < (t.capital ? Math.max(least, P.aiCapitalWinChance) : least)) continue;
    const score = p + t.income / 4000 + (t.capital ? 0.3 : 0) + (t.adjacent.includes(home) ? 0.3 : 0) + (t.kind === 'circle' ? 0 : 0.15) + (owner === 'neutral' ? 0 : 0.05 * st.id) + rand(s) * 0.4;
    if (!best || score > best.score) best = { target, score };
  }
  return best && { target: best.target, party };
}
/** The march a rival owes after a rest: against anyone next door, whatever the odds. Null only when there is nobody to attack. */
export function planForced(s: GameState, f: MajorId): Plan | null {
  const prey = preyOf(s, f), field = reserves(s, f).sort(byStrength), fit = fieldParty(s, f), party = fit.length ? fit : field.slice(0, CONFIRMED.partySize);
  return prey.length && party.length ? { target: pick(s, prey), party } : null;
}
/**
 * All independent groups together get one action a round: a group leaves its own space for the one beside it. They hate whoever is about to
 * unite the country, which is the player: first the player's places in their reach, the unguarded and weakly held before the strong, those
 * that matter before those that do not. Only when none is in reach do they turn on another nation.
 */
export function planNeutral(s: GameState): (Plan & { from: string }) | null {
  if (s.turn <= P.graceTurns || !chance(s, stageOf(s).unrest)) return null;
  const raids: Array<{ target: string; from: string; score: number }> = [];
  for (const from of territoriesOf(s, 'neutral')) {
    const w = guardOf(s, from);
    if (!isBand(w) || starAt(s, from)) continue;
    for (const target of TERRITORIES[from].adjacent) {
      const owner = s.owner[target], t = TERRITORIES[target];
      if (owner === 'neutral' || (t.capital && owner !== s.player)) continue;
      const g = guardOf(s, target), p = g ? winChance(seedsOf(holders(s, from)), defenseParty(s, target)) : 1;
      if (g && p < P.raidMinWinChance && owner !== s.player) continue;
      raids.push({ target, from, score: (owner === s.player ? 10 : 0) + (g ? p * 2 : 4) + t.income / 1500 + (t.capital ? -0.5 : 0) + rand(s) * 0.5 });
    }
  }
  const best = raids.sort((a, b) => b.score - a.score)[0];
  return best ? { target: best.target, from: best.from, party: holders(s, best.from) } : null;
}

/**
 * A battle between nations nobody plays. It decides who holds the land and nothing else: nobody is wounded, taken or killed, so a war
 * elsewhere never wears a nation down. The losing side marches home.
 */
export function autoBattle(s: GameState, f: FactionId, target: string, party: WarriorState[]): boolean {
  const defender = s.owner[target], won = chance(s, winChance(seedsOf(party), defenseParty(s, target)));
  if (won) overrun(s, f, target, party); else log(s, `${FACTIONS[defender].name}が${TERRITORIES[target].name}を守り抜いた`, defender);
  return won;
}
/** The place falls, its defenders get away, and the victors stay. */
function overrun(s: GameState, f: FactionId, target: string, party: WarriorState[]) {
  const defender = s.owner[target], out = holders(s, target);
  conquer(s, target, f);
  if (defender === 'neutral') scatter(s, out, target);
  garrison(s, f, target, party.map((w) => w.id));
}
/** After a conquest those who took the place hold it: all who are still standing, and nobody else. */
export function garrison(s: GameState, f: FactionId, tid: string, party: string[]) {
  if (f === s.player || s.owner[tid] !== f) return;
  const fit = party.map((id) => s.warriors[id]).filter((x) => x && (x.status === 'alive' || x.status === 'captured') && x.faction === f);
  fit.forEach((w, i) => place(s, w, tid, i ? 'escort' : 'defense'));
}
/** Generic neutral raiders that hold no territory disperse, and the fallen without a name are forgotten. */
export function tidyRaiders(s: GameState) {
  for (const w of Object.values(s.warriors)) if (!isNamed(w.defId) && ((WARRIORS[w.defId].mob && w.faction === 'neutral' && !w.territory && w.status !== 'away') || (w.status === 'dead' && s.phase !== 'battle'))) delete s.warriors[w.id];
}

/** The morning report of the player: what was lost first, then what was gained, never more than fits on two lines. */
function dawn(s: GameState, { built, yielded }: Tidings): AiReport {
  const place = (l: string[], one: string, many: string) => (l.length ? [l.length > 1 ? `${l.length}か所${many}` : `${TERRITORIES[l[0]].name}${one}`] : []);
  const bad = [...(s.unpaid.length ? [`俸禄が足りず、${s.unpaid.length}人が出陣を拒んだ`] : [])];
  const good = [...place(yielded, 'が戦わずに降った', 'が戦わずに降った'), ...place(built, `の開発が${s.built[built[0]]}段に`, 'で開発が進んだ')];
  return { faction: null, text: [`第${s.turn}ターン`, ...[...bad, ...good].slice(0, 2)].join('　'), territory: null, conquered: false, ...(bad.length || good.length ? { news: bad.length ? 'bad' : 'good' } : {}) };
}
// ---------- the other things a rival can do with its turn ----------
/** One of the generals of its own that nobody has met yet enters its service. Each exists once: whoever has ever been taken in stays in `warriors`, dead or alive. */
export function recruitFamed(s: GameState, f: MajorId): WarriorState | null {
  const left = FAMED[f].filter((id) => !s.warriors[id]);
  if (!left.length) return null;
  const id = pick(s, left), level = WARRIORS[id].startLevel, w: WarriorState = { id, defId: id, faction: f, homeFaction: f, level, exp: 0, hp: maxHpAt(id, level), status: 'alive', territory: null, role: 'defense' };
  s.warriors[id] = w;
  drill(s, f);
  log(s, `${FACTIONS[f].name}が${WARRIORS[id].name}を登用した！`, f, true);
  return w;
}
/** Whoever is attacked by a rival may lose a general to it, whatever becomes of the battle. Lords do not go over, and the player's own people are taken in battle or not at all. */
function winOver(s: GameState, tid: string): WarriorState | null {
  if (s.owner[tid] === s.player || !chance(s, P.winOverChance)) return null;
  const there = holders(s, tid).filter((w) => isNamed(w.defId) && w !== lordAt(s, tid));
  return there.length ? pick(s, there) : null;
}
/** Leaves out whoever would act next, for a turn that cannot be played (ui/store.ts). False if it is the turn of nobody but the calendar. */
export function passOver(s: GameState): boolean { const next = s.queue.shift(); if (next) s.settled = null; return !!next; }
/**
 * Runs one faction's turn step by step. The independent groups raid. A rival walks into the land that is free for the taking and then does one of
 * three things: it attacks, takes a general into its service, or rests. A rest gathers 防壁 for its next battle with the player, and has to be
 * followed by an attack. Whatever cannot be done gives way to something that can. Call repeatedly while phase === 'ai'.
 */
export function stepAi(s: GameState): AiReport | null {
  if (s.phase !== 'ai') return null;
  const f = s.queue.shift();
  if (!f) return dawn(s, startNextTurn(s));
  if (s.eliminated.includes(f)) return { faction: f, text: '', territory: null, conquered: false };
  const who = FACTIONS[f].name;
  if (f !== 'neutral' && s.settled !== f) {
    muster(s, f);
    staff(s, f);
    const took: string[] = [];
    for (let v = vacantFor(s, f); v.length; v = vacantFor(s, f)) for (const t of v) { conquer(s, t, f); took.push(t); }
    if (took.length) {
      staff(s, f);
      s.settled = f; s.queue.unshift(f); s.idle[f] = 0;
      return { faction: f, text: `${who}が空いていた${took.slice(0, 2).map((t) => TERRITORIES[t].name).join('と')}${took.length > 2 ? `など${took.length}か所` : ''}に入った`, territory: took[0], conquered: true };
    }
  }
  s.settled = null;
  if (f === 'neutral' && !s.queue.length) stirBands(s);
  const still = (text: string): AiReport => ({ faction: f, text, territory: null, conquered: false });
  let plan: Plan | null, rested: GameState['rested'][MajorId];
  if (f === 'neutral') plan = planNeutral(s);
  else {
    rested = s.rested[f]; delete s.rested[f];
    plan = rested ? planForced(s, f) : (s.idle[f] ?? 0) >= P.idleMax || chance(s, stageOf(s).boldness) ? planMajor(s, f) : null;
    if (!plan) {
      if (s.turn > P.graceTurns) s.idle[f] = (s.idle[f] ?? 0) + 1;
      if (rested) return still(`${who}は攻める先がなく、動かず`);
      const w = chance(s, 0.5) ? recruitFamed(s, f) : null;
      if (w) return still(`${who}が${WARRIORS[w.defId].name}を登用した！`);
      s.rested[f] = 'ready';
      log(s, `${who}は兵を休め、次の戦に備えた`, f);
      return still(`${who}は兵を休め、次の戦に備えた`);
    }
    s.idle[f] = 0;
  }
  if (!plan) return still(`${who}は動かず`);
  const { target, party } = plan, name = TERRITORIES[target].name, defender = s.owner[target], turncoat = f === 'neutral' ? null : winOver(s, target);
  if (!guardOf(s, target)) { // nobody to fight: administrators do not, and neighbours have no commander to join
    const r = conquer(s, target, f);
    garrison(s, f, target, party.map((w) => w.id));
    tidyRaiders(s);
    if (playerLost(s)) s.phase = 'gameover';
    else if (r.admins.length) { s.result = { ...emptyResult(target, f, r), won: false, kind: 'defense' }; s.phase = 'result'; } // what became of them has to be told
    return { faction: f, text: `${who}が守りのない${name}を占領！`, territory: target, conquered: true };
  }
  if (defender === s.player) {
    s.pending = { attacker: f, territory: target, party: party.map((w) => w.id), ...(rested === 'ready' ? { ward: P.restBlock } : {}) };
    s.phase = 'defenseSelect';
    if (f !== 'neutral') s.sieges++;
    return { faction: f, text: `${who}が${name}に攻め寄せた！`, territory: target, conquered: false };
  }
  if (rested) overrun(s, f, target, party); // a march that was prepared goes through: between nations nobody plays it is not fought out
  const won = rested ? true : autoBattle(s, f, target, party);
  if (turncoat) { // decided apart from the battle, and after it
    captureWarrior(turncoat, f); closeRanks(s, target);
    log(s, `${who}が${name}で${WARRIORS[turncoat.defId].name}を捕らえ、召し抱えた！`, f, true);
  }
  tidyRaiders(s);
  return { faction: f, text: won ? `${who}が${name}を攻め落とした` : `${who}が${name}攻めに失敗`, territory: target, conquered: won };
}

