import { createBattle, type BattleSetup } from '../src/engine/battle';
import { capitalParams } from '../src/data/config';
import { startingDeck } from '../src/data/cards';
import type { MajorId } from '../src/engine/types';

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
/** Puts specific cards into the hand. */
export function give(b: ReturnType<typeof battle>['b'], ...ids: string[]) { b.hand = ids.map((id, i) => ({ uid: 900 + i, id })); }
