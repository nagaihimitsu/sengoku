import { AMBITIONS, type AmbitionDef } from '../data/ambitions';
import { ARRIVALS } from '../data/campaign';
import { FACTIONS } from '../data/factions';
import { PROVISIONAL as P } from '../data/config';
import { stepsFrom, TERRITORIES, TERRITORY_IDS } from '../data/territories';
import { WARRIORS } from '../data/warriors';
import { autoBattle, garrison } from './ai';
import { chance } from './rng';
import { starAt } from './stars';
import { defenseParty, fillParty, guardOf, isNamed, isVacant, log, targetsOf, territoriesOf, winChance } from './strategy';
import type { GameState, MajorId, WarriorState } from './types';

/**
 * Every rival lord is after something of their own (data/ambitions.ts). Besides its march of the round, a nation that has not got there yet
 * takes one more step on the way to it, against anyone but the player; whether the player's land lies in the way as well shows in where it
 * marches otherwise. The player can keep a lord from it by holding one of the places, or let them have it: the lord is harder to beat then
 * and the nation turns on the player, but its seat holds a treasure more.
 */
export interface Ambition { def: AmbitionDef; have: number; want: number; done: boolean; places: Array<{ id: string; held: boolean }> }
export const fulfilled = (s: GameState, f: MajorId) => s.ambitions[f]?.done !== undefined;
/** How far a lord has come; null for the player's own nation and for those that have fallen. */
export function ambitionOf(s: GameState, f: MajorId): Ambition | null {
  if (f === s.player || s.eliminated.includes(f)) return null;
  const def = AMBITIONS[f], done = fulfilled(s, f), places = (def.places ?? []).map((id) => ({ id, held: s.owner[id] === f })), want = def.want;
  return { def, want, done, places, have: done ? want : Math.min(want, def.places ? places.filter((x) => x.held).length : s.ambitions[f]?.duels ?? 0) };
}
/** The lord whose ambition has to do with this place, if there is one who still wants it. */
export const covetedBy = (s: GameState, tid: string): MajorId[] => (Object.keys(AMBITIONS) as MajorId[]).filter((f) => { const a = ambitionOf(s, f); return !!a && !a.done && a.places.some((x) => x.id === tid); });
/** Where a nation would have to go next: the places it still wants, or those of other nations with a named warrior to beat. */
function aimsOf(s: GameState, f: MajorId): string[] {
  const { places } = AMBITIONS[f];
  return (places ?? TERRITORY_IDS.filter((t) => { const g = guardOf(s, t); return s.owner[t] !== 'neutral' && !!g && isNamed(g.defId); })).filter((t) => s.owner[t] !== f && !TERRITORIES[t].capital && !starAt(s, t));
}
/** Of the places next door, those that begin the shortest way to the nearest of its aims. */
export function strideOf(s: GameState, f: MajorId): Set<string> {
  if (fulfilled(s, f)) return new Set();
  const far = stepsFrom(aimsOf(s, f), (t) => s.owner[t] !== f && !TERRITORIES[t].capital && !starAt(s, t)), next = targetsOf(s, f).filter((t) => t in far), least = Math.min(...next.map((t) => far[t]));
  return new Set(next.filter((t) => far[t] === least));
}
/** An extra step of the round. Returns the place it has taken. */
export function quest(s: GameState, f: MajorId, party: WarriorState[]): string | null {
  if (s.turn < P.questFrom || !party.length || fulfilled(s, f) || !chance(s, P.questChance)) return null;
  const seeds = fillParty(s, f, party), odds = (t: string) => winChance(seeds, defenseParty(s, t));
  const target = [...strideOf(s, f)].filter((t) => s.owner[t] !== s.player && !isVacant(s, t) && guardOf(s, t)).map((t) => ({ t, p: odds(t) })).filter((x) => x.p >= P.questMinWinChance).sort((a, b) => b.p - a.p)[0]?.t;
  if (!target || !autoBattle(s, f, target, party)) return null;
  garrison(s, f, target, party.map((w) => w.id));
  return target;
}
/** A place of another nation defended by a named warrior has been taken by force. */
export function creditDuel(s: GameState, f: MajorId) {
  if (AMBITIONS[f].places || f === s.player || fulfilled(s, f)) return;
  (s.ambitions[f] ??= { duels: 0 }).duels++;
  strive(s, f);
}
/** Whether a nation has just got what it wanted. Called whenever land has changed hands. */
export function strive(s: GameState, f: MajorId) {
  const a = ambitionOf(s, f);
  if (!a || a.done || a.have < a.want) return;
  (s.ambitions[f] ??= { duels: 0 }).done = s.turn;
  s.news.push({ kind: 'ambition', of: f });
  log(s, `${FACTIONS[f].name}の${WARRIORS[ARRIVALS[f][0]].name}の野望「${a.def.name}」が成った`, f, true);
}
/** How many more places of the player the rivals together may attack in a round, as soon as one lord who has what they wanted turns on the player. */
export const emboldened = (s: GameState) => ((Object.keys(AMBITIONS) as MajorId[]).some((f) => f !== s.player && !s.eliminated.includes(f) && fulfilled(s, f) && territoriesOf(s, f).length) ? P.ambitionSieges : 0);
