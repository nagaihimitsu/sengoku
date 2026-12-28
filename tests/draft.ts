import { CARDS, poolOf, SCHOOL_OF, startingDeck } from '../src/data/cards';
import { PROVISIONAL as P } from '../src/data/config';
import { STYLES, type StyleDef } from '../src/data/styles';
import { MAJORS } from '../src/data/factions';
import type { MajorId } from '../src/engine/types';
import { pick, rand, shuffle, type HasRng } from '../src/engine/rng';

/**
 * A deck as somebody would really come by it who has set their heart on a style: one of three random cards after every victory, with the
 * odds of the game, and now and then a plain blow handed over to the merchant. Nothing is picked by hand, so a style that only works with
 * one rare card shows as what it is.
 */
export function draft(style: StyleDef | MixedDef, picks: number, removals: number, rng: HasRng): string[] {
  const deck = startingDeck(style.nation), pool = poolOf(SCHOOL_OF[style.nation]), have = (id: string) => deck.filter((x) => x === id).length;
  const worth = (id: string): number => {
    const c = CARDS[id], n = have(id), role = !('key' in style) ? 2.4 : style.key.includes(id) ? 3.2 : style.payoff.includes(id) ? 3 : style.support.includes(id) ? 2.4 : 0;
    if (!role) return { common: deck.length < 14 ? 0.1 : 0, uncommon: 0.9, rare: 1.7 }[c.rarity as 'common'] - n; // nothing for the style: something good in itself
    const early = deck.length < 16 && 'key' in style && style.payoff.includes(id) && c.rarity !== 'common' ? -0.6 : 0; // first something to gather, then something to spend it on
    return role + { common: 0, uncommon: 0.4, rare: 0.9 }[c.rarity as 'common'] + early - n * (c.effect.type === 'stance' ? 1.1 : 0.7) - (c.energy >= 3 ? 0.4 : 0);
  };
  for (let i = 0; i < picks; i++) {
    const offer = new Set<string>();
    while (offer.size < 3) { const r = rand(rng), rank = r < P.cardChance.rare ? 'rare' : r < P.cardChance.rare + P.cardChance.uncommon ? 'uncommon' : 'common'; offer.add(pick(rng, pool.filter((c) => c.rarity === rank)).id); }
    const best = [...offer].sort((a, b) => worth(b) - worth(a))[0];
    if (worth(best) > 0) deck.push(best);
  }
  for (let i = 0; i < removals; i++) deck.splice(deck.indexOf(`naguru_${style.nation}`), 1);
  return deck;
}
/**
 * A deck that has come together: what the style is built around twice (lasting effects once), three finishers, and support up to the size.
 * Without a style, as many random cards of the same rarities.
 */
export function assemble(style: StyleDef | MixedDef, size: number, removals: number, rng: HasRng): string[] {
  const deck = startingDeck(style.nation), of = (n: number, l: string[]) => shuffle(rng, l).slice(0, n), pool = poolOf(SCHOOL_OF[style.nation]), rank = (r: string) => pool.filter((c) => c.rarity === r).map((c) => c.id);
  for (let i = 0; i < removals; i++) deck.splice(deck.indexOf(`naguru_${style.nation}`), 1);
  if (!('key' in style)) return [...deck, ...of(Math.round(size * 0.35), rank('common')), ...of(Math.round(size * 0.42), rank('uncommon')), ...of(Math.round(size * 0.23), rank('rare'))];
  const core = [...style.key, ...style.key.filter((id) => CARDS[id].effect.type !== 'stance'), ...of(3, style.payoff.filter((id) => CARDS[id].rarity !== 'legend'))];
  return [...deck, ...core, ...of(size - core.length, style.support.filter((id) => ['common', 'uncommon', 'rare'].includes(CARDS[id].rarity)))];
}
/** No plan at all: the rarest of the three every time. What a style has to beat, or its cards do not work together. */
export interface MixedDef { id: string; nation: MajorId; short: string }
export const MIXED: MixedDef[] = MAJORS.map((nation) => ({ id: `mixed-${nation}`, nation, short: '混成' }));
export const styleOf = (id: string): StyleDef => STYLES.find((s) => s.id === id)!;
