import { ARRIVALS, CONSOLIDATION, EDGE, EDGE_AGAINST, LEVEL_CAP, LEVEL_EVERY, MUSTER, NO_EDGE, stageAt, STAGES, type Edge, type StageDef } from '../data/campaign';
import { CONFIRMED, PROVISIONAL as P } from '../data/config';
import { ENCOUNTER, ENCOUNTERS } from '../data/encounters';
import { FACTIONS, MAJORS } from '../data/factions';
import { maxLevel } from '../data/growth';
import { TERRITORIES, TERRITORY_IDS } from '../data/territories';
import { WARRIORS } from '../data/warriors';
import { ambitionOf, creditDuel, emboldened, fulfilled, quest, strideOf } from './ambition';
import { maxHpAt } from './battle';
import { chance, pick, rand, shuffle } from './rng';
import { starAt } from './stars';
import {
  byStrength, conquer, defenseParty, emptyResult, fillParty, guardOf, hpShare, isNamed, isVacant, log, maxHpOf, place, playerLost, reserves, roster, startNextTurn, targetsOf, territoriesOf, vacantFor, winChance, type Tidings,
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
  const e = EDGE[f] ?? EDGE_AGAINST[s.player] ?? NO_EDGE;
  return fulfilled(s, f) ? { ...e, level: e.level + P.ambitionLevel, bulk: e.bulk * P.ambitionBulk } : e;
}
/** The two beside the lord at the seat of a nation. */
export const bodyguards = (s: GameState, f: MajorId) => MUSTER[f][Math.min(STAGES.length, stageOf(s).id + edgeOf(s, f).guard) as Stage].guard;
const HELD = TERRITORY_IDS.filter((t) => TERRITORIES[t].owner !== 'neutral').length;
/** Rounds that have passed, and how much of the open country the nations have divided among themselves at its highest. */
export function advance(s: GameState) {
  const settled = s.progress - (s.turn - 2); // called after the turn has been counted up
  const land = TERRITORY_IDS.filter((t) => s.owner[t] !== 'neutral').length;
  s.progress = s.turn - 1 + Math.max(settled, Math.floor((land - HELD) / CONSOLIDATION));
  for (const f of rivals(s)) { arrive(s, f, 1); drill(s, f); }
  drill(s, 'neutral');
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
    const to = isNamed(w.defId) ? Math.min(maxLevel(w.defId), WARRIORS[w.defId].startLevel + Math.floor(extra * (f === 'neutral' ? 0.75 : 1)) + (f !== 'neutral' && w.defId === lordOf(f) ? stageOf(s).lead : 0)) : 1 + extra;
    if (to <= w.level) continue;
    const share = hpShare(w);
    w.level = to; w.exp = 0; w.hp = Math.max(1, Math.round(maxHpOf(w) * share));
  }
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
  return w;
}
const bandsFor = (tid: string, tier: Stage) => ENCOUNTERS.filter((e) => e.tier === tier && e.terrain.includes(TERRITORIES[tid].terrain));
/** Some group that could live in a place now. */
export const wildBand = (s: GameState, tid: string) => pick(s, bandsFor(tid, tierOf(s, tid)));
/** The open country at the start: a group suited to the ground on every free space, each kind as rarely as possible. */
export function settleBands(s: GameState) {
  const used: Record<string, number> = {};
  for (const t of shuffle(s, TERRITORY_IDS.filter((x) => isVacant(s, x)))) {
    const e = shuffle(s, bandsFor(t, tierOf(s, t))).sort((a, b) => (used[a.id] ?? 0) - (used[b.id] ?? 0))[0];
    used[e.id] = (used[e.id] ?? 0) + 1;
    spawnBand(s, e, t);
  }
}
/** Bands of people who have risen against the player, and the one that rises at this stage. */
export const risen = (band?: string) => !!band?.startsWith('ikki');
export const risingNow = (s: GameState) => `ikki${stageOf(s).id}`;
export const risings = (s: GameState) => Object.values(s.warriors).filter((w) => risen(w.band) && w.territory).length;
/** Those who came down with a star. They hold the place where it fell. */
export const heavenly = (band?: string) => !!band?.startsWith('hoshi');
const isBand = (w: WarriorState | null): w is WarriorState => !!w && w.faction === 'neutral' && !!w.band && !isNamed(w.defId);
/** Between rounds some groups grow into their elder form, and new ones move into land that nobody has claimed. */
export function stirBands(s: GameState) {
  for (const t of territoriesOf(s, 'neutral')) {
    const w = guardOf(s, t), tier = tierOf(s, t);
    if (!w) { // a group that has been driven from its place comes first, wherever it finds ground that suits it
      if (!chance(s, P.resettleChance)) continue;
      const lost = Object.values(s.warriors).find((x) => x.status === 'away' && x.band && ENCOUNTER[x.band].terrain.includes(TERRITORIES[t].terrain));
      if (lost) Object.assign(lost, { status: 'alive', territory: t }); else spawnBand(s, wildBand(s, t), t);
      continue;
    }
    const now = isBand(w) ? ENCOUNTER[w.band!] : null;
    if (!now || now.tier >= tier || !chance(s, P.growChance)) continue;
    const up = (now.tier + 1) as Stage, own = now.grows ? ENCOUNTER[now.grows] : null;
    if (own && own.tier > tier) continue; // some lines skip a stage and wait for the next
    const e = own && (!own.terrain.length || own.terrain.includes(TERRITORIES[t].terrain)) ? own : pick(s, bandsFor(t, up));
    w.band = e.id; w.defId = e.foes[0]; w.hp = maxHpOf(w);
  }
}
/** Someone of no nation who has lost their place to a rival: the named wander on, a group moves next door if nobody lives there, or waits in the hills for vacant land. */
export function scatter(s: GameState, w: WarriorState, from: string) {
  if (isNamed(w.defId)) { w.status = 'ronin'; w.territory = null; return; }
  const next = TERRITORIES[from].adjacent.find((t) => isVacant(s, t));
  w.territory = next ?? null; if (!next) w.status = 'away';
}

// ---------- rivals: soldiers and posts ----------
/** Raises soldiers for the field army without asking what they cost. A nation that has hardly anyone left calls up everybody. */
export function muster(s: GameState, f: MajorId) {
  const st = stageOf(s), { soldiers: pool, guard } = MUSTER[f][st.id], all = roster(s, f), field = reserves(s, f).length;
  const n = Math.min(P.fieldArmy - field, st.levy + edgeOf(s, f).levy + (field < CONFIRMED.partySize ? P.emergencyLevy : 0));
  for (let i = 0; i < n; i++) spawn(s, pick(s, pool), f);
  // Old hands of a lower stage are taught or relieved, a few each round.
  const known = new Set([...pool, ...guard]);
  for (const w of shuffle(s, all.filter((x) => !isNamed(x.defId) && !known.has(x.defId))).slice(0, P.renewPerTurn)) {
    const share = hpShare(w);
    w.defId = pick(s, pool); w.hp = Math.max(1, Math.round(maxHpOf(w) * share));
  }
}
/** What makes a place worth guarding: the way to the seat of the nation, the player next door, income. */
function weight(s: GameState, f: MajorId, t: string): number {
  const home = FACTIONS[f].capital!;
  return (TERRITORIES[t].adjacent.includes(home) ? 3 : 0) + (TERRITORIES[t].adjacent.some((a) => s.owner[a] === s.player) ? 2 : 0) + (TERRITORIES[t].kind === 'circle' ? 0 : 1.5) + TERRITORIES[t].income / 1000;
}
/**
 * Every place has a guard of its own, who stays there and is replaced on the spot, so neither the war elsewhere nor an attack next door strips it.
 * The lord holds the seat of the nation, every second general one of its most important places, where they can be met; the others march.
 */
export function staff(s: GameState, f: MajorId) {
  const home = FACTIONS[f].capital!, lord = s.warriors[lordOf(f)], mine = territoriesOf(s, f);
  if (mine.includes(home)) {
    if (lord?.faction === f && lord.status === 'alive') { if (lord.territory !== home) place(s, lord, home); }
    else if (!guardOf(s, home)) { const best = roster(s, f).filter((w) => !w.territory).sort(byStrength)[0]; if (best) place(s, best, home); }
  }
  const byWeight = mine.filter((t) => t !== home).sort((a, b) => weight(s, f, b) - weight(s, f, a)), captain = (t: string) => { const g = guardOf(s, t); return !!g && isNamed(g.defId); };
  ARRIVALS[f].slice(1).forEach((id, i) => {
    const w = s.warriors[id];
    if (!w || w.faction !== f || w.status !== 'alive') return;
    if (i % 2 === 0) { if (w.territory && w.territory !== home) w.territory = null; } // marches
    else if (!w.territory) { const t = byWeight.find((x) => !captain(x)); if (t) place(s, w, t); }
  });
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
const siegeOpen = (s: GameState, t: string) => s.owner[t] !== s.player || !guardOf(s, t) || (!s.respite && s.sieges < stageOf(s).sieges + Math.floor(territoriesOf(s, s.player).length / P.landPerSiege) + emboldened(s)); // a wide realm is open to attack at more than one point
/** Scores every place next door by the chance to win it and what it is worth; the longer a rival has sat still, the more it dares. */
export function planMajor(s: GameState, f: MajorId): Plan | null {
  const st = stageOf(s), idle = s.idle[f] ?? 0;
  if (s.turn <= P.graceTurns || !(idle >= P.idleMax || chance(s, st.boldness))) return null;
  const party = fieldParty(s, f);
  if (!party.length) return null;
  const seeds = fillParty(s, f, party), home = FACTIONS[f].capital!, land = territoriesOf(s, f).length;
  const least = Math.max(P.aiMinWinFloor, P.aiMinWinChance - idle * P.idleDares);
  const stride = strideOf(s, f), pull = fulfilled(s, f) ? P.ambitionPull : 0;
  let best: { target: string; score: number } | null = null;
  for (const target of targetsOf(s, f)) {
    const t = TERRITORIES[target], owner = s.owner[target];
    if (isVacant(s, target) || !siegeOpen(s, target) || starAt(s, target)) continue; // no nation touches the soldiers of the heavens
    if (t.capital && owner !== s.player) continue; // rivals fight over land, but the seat of a nation falls only to the player
    if (owner === 'neutral' && land >= st.reach && idle < P.idleMax && !stride.has(target)) continue;
    const p = guardOf(s, target) ? winChance(seeds, defenseParty(s, target)) : 1;
    if (p < (t.capital ? Math.max(least, P.aiCapitalWinChance) : least)) continue;
    const score = p + t.income / 4000 + (t.capital ? 0.3 : 0) + (t.adjacent.includes(home) ? 0.3 : 0) + (t.kind === 'circle' ? 0 : 0.15) + (owner === 'neutral' ? 0 : 0.05 * st.id) + (stride.has(target) ? P.aimPull : 0) + (owner === s.player ? pull : 0) + rand(s) * 0.4;
    if (!best || score > best.score) best = { target, score };
  }
  return best && { target: best.target, party };
}
/**
 * All independent groups together get one action a round: a group leaves its own space for the one beside it. They hate whoever is about to
 * unite the country, which is the player: first the player's places in their reach, the unguarded and weakly held before the strong, those
 * that matter before those that do not. Only when none is in reach do they turn on another nation. People who have risen (unrest.ts) come first
 * and never hesitate, and the more of them there are the more often the groups move (strategy.endPlayerTurn).
 */
export function planNeutral(s: GameState): (Plan & { from: string }) | null {
  if (s.turn <= P.graceTurns || !(risings(s) || chance(s, stageOf(s).unrest))) return null;
  const raids: Array<{ target: string; from: string; score: number }> = [];
  for (const from of territoriesOf(s, 'neutral')) {
    const w = guardOf(s, from);
    if (!isBand(w) || starAt(s, from)) continue;
    for (const target of TERRITORIES[from].adjacent) {
      const owner = s.owner[target], t = TERRITORIES[target];
      if (owner === 'neutral' || (t.capital && owner !== s.player)) continue;
      const g = guardOf(s, target), p = g ? winChance(fillParty(s, 'neutral', [w]), defenseParty(s, target)) : 1;
      if (g && p < P.raidMinWinChance && owner !== s.player) continue;
      raids.push({ target, from, score: (owner === s.player ? 10 + (risen(w.band) ? 5 : 0) : 0) + (g ? p * 2 : 4) + t.income / 1500 + (t.capital ? -0.5 : 0) + rand(s) * 0.5 });
    }
  }
  const best = raids.sort((a, b) => b.score - a.score)[0];
  return best ? { target: best.target, from: best.from, party: [guardOf(s, best.from)!] } : null;
}

/**
 * A battle between nations nobody plays. It decides who holds the land and nothing else: nobody is wounded, taken or killed, so a war
 * elsewhere never wears a nation down. The losing side marches home.
 */
export function autoBattle(s: GameState, f: FactionId, target: string, party: WarriorState[]): boolean {
  const defender = s.owner[target], g = guardOf(s, target), won = chance(s, winChance(fillParty(s, f, party), defenseParty(s, target)));
  if (won) {
    const named = !!g && isNamed(g.defId);
    conquer(s, target, f);
    if (named && f !== 'neutral' && defender !== 'neutral') creditDuel(s, f);
    if (defender === 'neutral' && g) scatter(s, g, target);
    garrison(s, f, target, party.map((w) => w.id));
  } else log(s, `${FACTIONS[defender].name}が${TERRITORIES[target].name}を守り抜いた`, defender);
  return won;
}
/** After a conquest someone stays to hold the place: a soldier if there is one, else the leader. */
export function garrison(s: GameState, f: FactionId, tid: string, party: string[]) {
  if (f === s.player || s.owner[tid] !== f) return;
  const fit = party.map((id) => s.warriors[id]).filter((x) => x && (x.status === 'alive' || x.status === 'captured') && x.faction === f);
  const w = fit.find((x) => !isNamed(x.defId)) ?? fit[0] ?? (f === 'neutral' ? null : reserves(s, f).sort(byStrength).pop());
  if (w) place(s, w, tid);
}
/** Generic neutral raiders that hold no territory disperse, and the fallen without a name are forgotten. */
export function tidyRaiders(s: GameState) {
  for (const w of Object.values(s.warriors)) if (!isNamed(w.defId) && ((WARRIORS[w.defId].mob && w.faction === 'neutral' && !w.territory && w.status !== 'away') || (w.status === 'dead' && s.phase !== 'battle'))) delete s.warriors[w.id];
}

/** The morning report of the player: what was lost first, then what was gained, never more than fits on two lines. */
function dawn(s: GameState, { built, calmed, risen }: Tidings): AiReport {
  const place = (l: string[], one: string, many: string) => (l.length ? [l.length > 1 ? `${l.length}か所${many}` : `${TERRITORIES[l[0]].name}${one}`] : []);
  const bad = [...place(risen, 'で一揆が起きた', 'で一揆が起きた'), ...(s.unpaid.length ? [`俸禄が足りず、${s.unpaid.length}人が出陣を拒んだ`] : [])];
  const good = [...place(calmed, 'が平穏になった', 'が平穏になった'), ...place(built, `の開発が${s.built[built[0]]}段に`, 'で開発が進んだ')];
  return { faction: null, text: [`第${s.turn}ターン`, ...[...bad, ...good].slice(0, 2)].join('　'), territory: null, conquered: false, ...(bad.length || good.length ? { news: bad.length ? 'bad' : 'good' } : {}) };
}
/** Runs one faction's turn step by step: first the land that is free for the taking, then at most one attack. Call repeatedly while phase === 'ai'. */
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
    const known = s.news.length, stepped = quest(s, f, fieldParty(s, f));
    if (stepped || s.news.length > known) {
      const a = ambitionOf(s, f)!, lord = WARRIORS[lordOf(f)].name, prize = stepped && (a.places.some((x) => x.id === stepped) || !a.def.places), text = a.done && s.news.length > known ? `${lord}の野望「${a.def.name}」が成った！` : prize ? `${lord}が${TERRITORIES[stepped!].name}を落とした　野望 ${a.have}/${a.want}` : `${who}が${TERRITORIES[stepped!].name}を攻め落とした`;
      staff(s, f);
      s.settled = f; s.queue.unshift(f);
      return { faction: f, text, territory: stepped ?? null, conquered: true };
    }
    if (took.length) {
      staff(s, f);
      s.settled = f; s.queue.unshift(f); s.idle[f] = 0;
      return { faction: f, text: `${who}が空いていた${took.slice(0, 2).map((t) => TERRITORIES[t].name).join('と')}${took.length > 2 ? `など${took.length}か所` : ''}に入った`, territory: took[0], conquered: true };
    }
  }
  s.settled = null;
  if (f === 'neutral' && !s.queue.length) stirBands(s);
  const plan: (Plan & { from?: string }) | null = f === 'neutral' ? planNeutral(s) : planMajor(s, f);
  if (!plan) { if (f !== 'neutral' && s.turn > P.graceTurns) s.idle[f] = (s.idle[f] ?? 0) + 1; return { faction: f, text: `${who}は動かず`, territory: null, conquered: false }; }
  const { target, party } = plan, name = TERRITORIES[target].name, defender = s.owner[target];
  if (f !== 'neutral') s.idle[f] = 0;
  if (!guardOf(s, target)) { // nobody to fight: administrators do not, and neighbours have no commander to join
    const r = conquer(s, target, f);
    garrison(s, f, target, party.map((w) => w.id));
    tidyRaiders(s);
    if (playerLost(s)) s.phase = 'gameover';
    else if (r.admins.length) { s.result = { ...emptyResult(target, f, r), won: false, kind: 'defense' }; s.phase = 'result'; } // what became of them has to be told
    return { faction: f, text: `${who}が守りのない${name}を占領！`, territory: target, conquered: true };
  }
  if (defender === s.player) {
    s.pending = { attacker: f, territory: target, party: party.map((w) => w.id) };
    s.phase = 'defenseSelect';
    if (f !== 'neutral') s.sieges++;
    return { faction: f, text: `${who}が${name}に攻め寄せた！`, territory: target, conquered: false };
  }
  const won = autoBattle(s, f, target, party);
  tidyRaiders(s);
  return { faction: f, text: won ? `${who}が${name}を攻め落とした` : `${who}が${name}攻めに失敗`, territory: target, conquered: won };
}

