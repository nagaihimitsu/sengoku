import { ARRIVALS } from '../data/campaign';
import { PROVISIONAL as P } from '../data/config';
import { FACTIONS } from '../data/factions';
import { foeOf } from '../data/foes';
import { TERRITORIES, TERRITORY_IDS } from '../data/territories';
import { stageOf } from './ai';
import { fulfilled } from './ambition';
import type { GameState, MajorId, WarriorState } from './types';

/**
 * Three supports hold up the lord at the seat of a rival nation. Every one the player knocks away takes something definite out of the last
 * battle for it, and each asks for another way to play: land, people, or gold and raids. None of them has to fall: with all three standing
 * the assault is simply as hard as it gets. Nothing here is stored but what the merchant has sold and how large the nation once was.
 *
 * outer: the works around the seat fall when the player holds every place beside it, and the block its defenders start with goes with them.
 * wings: named warriors of the nation who serve the player now. Each turns one of the two beside the lord into a foot soldier.
 * rice: gone when the nation is down to half of the land it once had, or when the player has bought it all up. The lord knows one form less, and no
 * longer recovers from every wound by the next turn.
 */
export type Support = 'outer' | 'wings' | 'rice';
export interface Supports {
  outer: { held: number; of: number; down: boolean };
  wings: { turned: WarriorState[]; /** 0, 1 or 2 */ down: number };
  rice: { land: number; /** at so many places or fewer it is gone */ limit: number; bought: boolean; down: boolean };
}
export const landOf = (s: GameState, f: MajorId) => TERRITORY_IDS.filter((t) => s.owner[t] === f).length;
/** The rival whose own seat this is, as long as they hold it. A seat that has changed hands is a castle like any other. */
export const seatOf = (s: GameState, tid: string): MajorId | null => { const f = s.owner[tid]; return f !== 'neutral' && f !== s.player && FACTIONS[f].capital === tid ? f : null; };
export function supportsOf(s: GameState, f: MajorId): Supports {
  const beside = TERRITORIES[FACTIONS[f].capital!].adjacent, held = beside.filter((t) => s.owner[t] === s.player).length;
  const turned = Object.values(s.warriors).filter((w) => w.homeFaction === f && w.faction === s.player && (w.status === 'alive' || w.status === 'captured'));
  const land = landOf(s, f), limit = Math.floor((s.peak[f] ?? land) / 2), bought = s.rice.includes(f);
  return {
    outer: { held, of: beside.length, down: held === beside.length },
    wings: { turned, down: Math.min(2, turned.length) },
    rice: { land, limit, bought, down: bought || land <= limit },
  };
}
/** How many of the three have fallen; one of the wings counts for half. */
export const supportsDown = (x: Supports) => Number(x.outer.down) + x.wings.down / 2 + Number(x.rice.down);
/** How many later forms the lord of a nation can take now: one more than the stage teaches, another once their ambition has come true, and one less when the rice has run out. */
export function formsOf(s: GameState, f: MajorId): number {
  const all = foeOf(ARRIVALS[f][0]).phases ?? [], known = all.filter((p) => p.stage <= stageOf(s).id).length;
  return Math.min(all.length, known + 1 + (fulfilled(s, f) ? P.ambitionForms : 0)) - (supportsOf(s, f).rice.down ? 1 : 0);
}
/** A nation remembers how large it has been. Called whenever land changes hands. */
export function recall(s: GameState, f: MajorId) { s.peak[f] = Math.max(s.peak[f] ?? 0, landOf(s, f)); }
