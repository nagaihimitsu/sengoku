import { PROVISIONAL as P } from '../data/config';
import { TERRITORIES, TERRITORY_IDS } from '../data/territories';
import { WARRIORS } from '../data/warriors';
import { risingNow, spawnBand, wildBand } from './ai';
import { adminsOf, guardOf, log } from './strategy';
import type { FactionId, GameState, MajorId, Unrest, WarriorState } from './types';

/**
 * Land taken from a rival nation is not the player's yet: it is restless and pays nothing until somebody has governed it for a while. How
 * long depends on that person's gift for government, and those who come from the nation themselves need half the time. A defender alone
 * keeps things as they are. Where nobody is posted the people rise after some turns, and the land belongs to no nation again.
 *
 * Unrest clings to the land, not to its owner: whoever lets a place go, or loses it to a rising, finds it as restless as it was when they
 * come back. Land that was never a rival's, and the player's own from the start, is never restless.
 */
/** What it takes to calm a place; divisible by every number of turns it can last. */
const CALM = 60;
export const unrestAt = (s: GameState, tid: string): Unrest | null => (s.owner[tid] === s.player ? s.unrest[tid] ?? null : null);
export const restless = (s: GameState) => TERRITORY_IDS.filter((t) => unrestAt(s, t));
/** Turns one person needs to calm a place from the beginning, by their gift for government. */
export const calmTurns = (governance: number) => P.calmTurns.find(([from]) => governance >= from)![1];
const pace = (w: Pick<WarriorState, 'defId' | 'homeFaction'>, from: MajorId) => (CALM / calmTurns(WARRIORS[w.defId].governance)) * (w.homeFaction === from ? 2 : 1);
/** Whether somebody comes from the nation the place belonged to, and so settles it in half the time. */
export const knowsLand = (s: GameState, w: Pick<WarriorState, 'homeFaction'>, tid: string) => s.unrest[tid]?.from === w.homeFaction;
/** Turns until a place is calm if this person governs it from now on. */
export const calmIn = (s: GameState, w: Pick<WarriorState, 'defId' | 'homeFaction'>, tid: string) => { const u = s.unrest[tid]; return u ? Math.ceil((CALM - u.done) / pace(w, u.from)) : 0; };
/** How things stand in a restless place: getting better, standing still, or heading for a rising, and how many turns are left. */
export function moodOf(s: GameState, tid: string): { way: 'better' | 'still' | 'worse'; left: number; /** 0 to 1 */ calm: number } | null {
  const u = unrestAt(s, tid);
  if (!u) return null;
  const ruler = adminsOf(s, tid)[0], calm = u.done / CALM;
  return ruler ? { way: 'better', left: calmIn(s, ruler, tid), calm } : guardOf(s, tid) ? { way: 'still', left: 0, calm } : { way: 'worse', left: P.revoltTurns - u.idle, calm };
}
/** Land that has just changed hands. */
export function stir(s: GameState, tid: string, prev: FactionId, by: FactionId) {
  if (by !== s.player) { if (by !== 'neutral') delete s.unrest[tid]; return; }
  if (TERRITORIES[tid].owner === s.player) { delete s.unrest[tid]; return; } // they were waiting for you
  if (prev !== 'neutral') s.unrest[tid] = { from: prev as MajorId, done: 0, idle: 0 };
  else if (s.unrest[tid]) s.unrest[tid].idle = 0;
}
/** A turn has passed. Returns what has come of it: the places that are calm now, and those that have risen. */
export function settleUnrest(s: GameState): { calmed: string[]; risen: string[] } {
  const calmed: string[] = [], risen: string[] = [];
  for (const t of restless(s)) {
    const u = s.unrest[t], ruler = adminsOf(s, t)[0], name = TERRITORIES[t].name;
    if (ruler) {
      u.idle = 0; u.done += pace(ruler, u.from);
      if (u.done >= CALM) { delete s.unrest[t]; calmed.push(t); log(s, `${WARRIORS[ruler.defId].name}の内政で、${name}が平穏になった`, s.player, true); }
    } else if (!guardOf(s, t) && ++u.idle >= P.revoltTurns) {
      leave(s, t); spawnBand(s, risingNow(s), t);
      s.revolts++; risen.push(t);
      log(s, `誰も置かなかった${name}で一揆が起き、手を離れた`, 'neutral', true);
    }
  }
  return { calmed, risen };
}
/** The place belongs to nobody again, and whoever was posted there is free. */
function leave(s: GameState, tid: string) {
  s.owner[tid] = 'neutral'; s.unrest[tid].idle = 0; delete s.works[tid];
  for (const w of Object.values(s.warriors)) if (w.territory === tid) w.territory = null;
}
/** Only what cannot be held together yet can be let go: land at peace does not ask to leave. */
export const canRelease = (s: GameState, tid: string) => s.phase === 'player' && !!unrestAt(s, tid);
/** Gives a restless place up of the player's own accord. It costs nothing, and an ordinary group of the open country moves in instead of a rising. */
export function release(s: GameState, tid: string): boolean {
  if (!canRelease(s, tid)) return false;
  leave(s, tid); spawnBand(s, wildBand(s, tid), tid);
  log(s, `治めきれない${TERRITORIES[tid].name}を手放した`, s.player);
  return true;
}
