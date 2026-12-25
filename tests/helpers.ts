import { createBattle, type BattleSetup } from '../src/engine/battle';
import { capitalParams } from '../src/data/config';
import { startingDeck } from '../src/data/cards';

export const rng = { rng: 1 };
export function battle(o: Partial<BattleSetup> = {}, conquered = 0) {
  const r = { rng: 42 };
  const u = (defId: string) => ({ warriorId: null, defId, level: 1 });
  const { battle: b, events } = createBattle({
    kind: 'offense', attacker: 'blue', defender: 'neutral', territory: null, terrain: 'plain', deck: startingDeck('red'), school: 'sword', params: capitalParams(conquered),
    allies: ['ashigaru', 'isogai', 'shizuku'].map(u), enemies: ['ashigaru', 'ishikura_g', 'yubana'].map(u), ...o,
  }, r);
  // Remove luck so numbers are exact; tests that need it set it explicitly.
  for (const x of b.units) { x.luck = 0; x.def = 0; x.atk = 10; }
  return { b, r, events };
}
/** Puts specific cards into the hand. */
export function give(b: ReturnType<typeof battle>['b'], ...ids: string[]) { b.hand = ids.map((id, i) => ({ uid: 900 + i, id })); }
