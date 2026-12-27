import { CONFIRMED, PROVISIONAL as P } from '../data/config';
import { FACTIONS } from '../data/factions';
import { TERRITORIES } from '../data/territories';
import { WARRIORS } from '../data/warriors';
import { adminsOf, assign, baseIncome, byStrength, guardOf, hpShare, reserves, sortiePool, strength, territoriesOf, worksOf } from './strategy';
import type { GameState, Role, WarriorState } from './types';
import { calmIn, unrestAt } from './unrest';

/**
 * Where everybody without a task could go, thought out in one go: defenders where the borders are, administrators where the people are
 * restless and then where the land is quiet. It is a proposal, which the player can strike lines from, and it never touches anybody who is
 * of use where they are; only defenders in the heart of the country, where nobody can attack, are asked to move.
 */
export interface Posting { id: string; tid: string; role: Role; /** where they stand now, if anywhere */ from: string | null }
interface Need { tid: string; role: Role; score: number }

const outside = (s: GameState, t: string) => TERRITORIES[t].adjacent.filter((a) => s.owner[a] !== s.player);
/** What there is to do, the most pressing first. */
function needs(s: GameState): Need[] {
  const seat = FACTIONS[s.player].capital!, out: Need[] = [];
  for (const t of territoriesOf(s, s.player)) {
    const beyond = outside(s, t), rivals = beyond.filter((a) => s.owner[a] !== 'neutral').length, guard = !!guardOf(s, t), u = unrestAt(s, t);
    if (!guard && t === seat) out.push({ tid: t, role: 'defense', score: 100 });
    else if (!guard && beyond.length) out.push({ tid: t, role: 'defense', score: rivals ? 55 + 5 * rivals + (TERRITORIES[t].adjacent.includes(seat) ? 8 : 0) : 35 });
    if (adminsOf(s, t).length) continue;
    if (u) out.push({ tid: t, role: 'admin', score: 50 + 8 * u.idle + baseIncome(s, t) / 100 });
    else if (worksOf(s, t).need && (guard || !beyond.length || t === seat)) out.push({ tid: t, role: 'admin', score: 15 + baseIncome(s, t) / 100 }); // nobody is sent to govern where the next march would catch them
  }
  return out.sort((a, b) => b.score - a.score);
}
/** The three who stay free to march. */
export const vanguardOf = (s: GameState): WarriorState[] => sortiePool(s).filter((w) => hpShare(w) >= P.deepWound).sort(byStrength).slice(0, CONFIRMED.partySize);
export function suggestPosts(s: GameState): Posting[] {
  const march = vanguardOf(s), seat = FACTIONS[s.player].capital!, out: Posting[] = [];
  const idle = territoriesOf(s, s.player).filter((t) => t !== seat && !outside(s, t).length).map((t) => guardOf(s, t)).filter((w): w is WarriorState => !!w);
  const pool = [...reserves(s, s.player).filter((w) => !march.includes(w)), ...idle];
  for (const { tid, role } of needs(s)) {
    if (!pool.length) break;
    const rank = (w: WarriorState) => (role === 'defense' ? -strength(w) * (hpShare(w) < P.deepWound ? 0.1 : 1) : unrestAt(s, tid) ? calmIn(s, w, tid) * 1000 + strength(w) : -WARRIORS[w.defId].income * 1000 + strength(w));
    const w = pool.reduce((a, b) => (rank(b) < rank(a) ? b : a));
    pool.splice(pool.indexOf(w), 1);
    out.push({ id: w.id, tid, role, from: w.territory });
  }
  return out;
}
export function applyPosts(s: GameState, list: Posting[]): number { return list.filter((p) => assign(s, p.id, p.tid, p.role)).length; }
