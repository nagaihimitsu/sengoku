import { createBattle, type BattleSetup } from '../src/engine/battle';
import { capitalParams } from '../src/data/config';
import { CARDS, SCHOOL_OF, startingDeck } from '../src/data/cards';
import { assign, companions, guardOf, reserves } from '../src/engine/strategy';
import type { GameState, MajorId, WarriorState } from '../src/engine/types';

export const rng = { rng: 1 };
export function battle(o: Partial<BattleSetup> = {}, taken: MajorId[] = [], traits = false) {
  const r = { rng: 42 };
  const u = (defId: string) => ({ warriorId: null, defId, level: 1 });
  const { battle: b, events } = createBattle({
    kind: 'offense', attacker: 'blue', defender: 'neutral', territory: null, terrain: 'plain', deck: startingDeck('red'), school: 'sword', params: capitalParams(taken),
    allies: ['ashigaru', 'isogai', 'shizuku'].map(u), enemies: ['ashigaru', 'ishikura_g', 'yubana'].map(u), ...o,
  }, r);
  if (!traits) for (const x of b.units) x.mods = {}; // exact numbers; tests about traits ask for them
  return { b, r, events };
}
/** Somebody undeployed takes over the administration of a place of the player's. */
export function govern(s: GameState, tid: string): WarriorState {
  const w = reserves(s, s.player)[0];
  if (!assign(s, w.id, tid, 'admin')) throw new Error(`nobody can govern ${tid}`);
  return w;
}
/** How many stand at a place nobody has fought for yet: three, or as many as there are in the group that lives there. */
export const groupSize = (s: GameState, tid: string): number => { const g = guardOf(s, tid)!; return 1 + ((s.owner[tid] === 'neutral' && companions(g)) || ['', '']).length; };
/** Puts specific cards into the hand. */
export function give(b: ReturnType<typeof battle>['b'], ...ids: string[]) { b.hand = ids.map((id, i) => ({ uid: 900 + i, id })); }
/** The number written on a card, so that exact tests of a rule do not have to follow every change of balance. */
export const worth = (id: string): number => (CARDS[id].effect as { value: number }).value;
/** A nation's whole book of about 75 cards, starting cards included. */
export const bookOf = (f: MajorId) => Object.values(CARDS).filter((d) => d.school === SCHOOL_OF[f] && d.rarity !== 'token' && d.rarity !== 'legend');
