import { ARRIVALS, LORDS, MUSTER, STAGES, type LordDef } from '../data/campaign';
import { FACTIONS } from '../data/factions';
import { foeOf } from '../data/foes';
import { edgeOf } from './ai';
import type { UnitSeed } from './battle';
import { guardOf, hpShare } from './strategy';
import type { GameState, MajorId, Stage, WarriorState } from './types';

/**
 * The lord of a rival nation at the seat they hold. They are at the height of their strength from the first turn on and do not grow with the
 * campaign: only a rival seat the player has taken makes the next lord harder (LORDS in data/campaign.ts). So it is the player who catches up,
 * by experience, cards, relics and people, all of which come from taking land; whoever marches straight at a seat meets all of it at once.
 * What a lost battle has cost a lord stays: as long as they hold the seat their wounds do not heal.
 */
/** The rival whose own seat this is, as long as they hold it. A seat that has changed hands is a castle like any other. */
export const seatOf = (s: GameState, tid: string): MajorId | null => { const f = s.owner[tid]; return f !== 'neutral' && f !== s.player && FACTIONS[f].capital === tid ? f : null; };
/** The lord who stands there in person. */
export const lordAt = (s: GameState, tid: string): WarriorState | null => { const f = seatOf(s, tid), g = f && guardOf(s, tid); return g && g.defId === ARRIVALS[f][0] ? g : null; };
/** What the next lord is made of. */
export const lordDef = (s: GameState): LordDef => LORDS[Math.min(LORDS.length, s.conqueredCapitals.length + 1) - 1];
/** The two beside the lord. */
export const bodyguards = (s: GameState, f: MajorId) => MUSTER[f][Math.min(STAGES.length, lordDef(s).guard + edgeOf(s, f).guard) as Stage].guard;
/** How many later forms a lord can take. */
export const formsOf = (s: GameState, f: MajorId) => Math.min(lordDef(s).forms, foeOf(ARRIVALS[f][0]).phases?.length ?? 0);
/** Everything about a lord that is not in the warrior: how much HP there is to each point of theirs, and the forms. */
export const lordSeed = (s: GameState, f: MajorId): Pick<UnitSeed, 'bulk' | 'forms'> => ({ bulk: lordDef(s).bulk * edgeOf(s, f).bulk, forms: formsOf(s, f) });
/** Percent of the HP the lord there still has. */
export const lordLeft = (s: GameState, tid: string): number => { const w = lordAt(s, tid); return w ? Math.max(1, Math.round(hpShare(w) * 100)) : 0; };
