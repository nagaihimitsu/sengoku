import { CARDS } from '../data/cards';
import { PROVISIONAL as P } from '../data/config';
import { RELICS } from '../data/relics';
import { chance, pick, rand, shuffle } from './rng';
import { gainRelic, log, perk, priceScale } from './strategy';
import type { CardDef, GameState, Phase, ShopItem } from './types';

/**
 * The travelling merchant: may arrive after a won battle, once its rewards are settled. Unlike the stories of places
 * this is a plain shop. Bought cards are outside the one-new-card-per-turn limit, which covers free gains only.
 */
/** Never right after a visit, then more likely with every win until the merchant comes. */
export function merchantChance(s: GameState): number {
  const w = s.merchant.wins;
  return w <= 0 ? 0 : Math.min(1, P.merchantFirst + P.merchantStep * (w - 1));
}
/** Call once per won battle. Opens the shop and remembers which phase follows it. */
export function rollMerchant(s: GameState, next: Phase): boolean {
  const come = chance(s, merchantChance(s));
  s.merchant.wins++;
  if (!come) return false;
  s.merchant.wins = 0;
  openShop(s, next);
  return true;
}
export function openShop(s: GameState, next: Phase): void {
  const base = (n: number) => n * (1 + (rand(s) * 2 - 1) * P.priceSpread);
  const kind = (c: CardDef) => (c.effect.type === 'damage' || c.effect.type === 'drawDamage' ? 'attack' : 'support');
  const cards = (['common', 'rare'] as const).flatMap((rarity) => {
    const pool = shuffle(s, Object.values(CARDS).filter((c) => c.rarity === rarity));
    // Both an attack and a support card in every price class, so there is always something to weigh up.
    const first = pick(s, pool);
    const out = [first, pool.find((c) => kind(c) !== kind(first))!];
    out.push(...pool.filter((c) => !out.includes(c)));
    return out.slice(0, P.shopCards[rarity]).map((c): ShopItem => ({ id: c.id, base: base(P.cardPrice[rarity]), sold: false, sale: false }));
  });
  pick(s, cards).sale = true;
  const relics = (['common', 'rare'] as const).flatMap((rarity) =>
    shuffle(s, Object.values(RELICS).filter((r) => r.rarity === rarity && !s.relics.includes(r.id))).slice(0, P.shopRelics[rarity])
      .map((r): ShopItem => ({ id: r.id, base: base(P.relicPrice[rarity]), sold: false, sale: false })));
  s.shop = { cards, relics, removed: false, next };
  s.phase = 'shop';
}
const priced = (s: GameState, n: number) => Math.round((n * priceScale(s) * (1 - perk(s, 'discountPct') / 100)) / 10) * 10;
export const itemPrice = (s: GameState, i: ShopItem) => priced(s, i.base * (i.sale ? P.saleFactor : 1));
export const removalPrice = (s: GameState) => priced(s, P.removalPrice + P.removalStep * s.merchant.removals);
export const canRemove = (s: GameState) => !!s.shop && !s.shop.removed && s.deck.length > P.minDeck && s.money >= removalPrice(s);

export function buy(s: GameState, kind: 'cards' | 'relics', index: number): boolean {
  const i = s.shop?.[kind][index];
  if (s.phase !== 'shop' || !i || i.sold || s.money < itemPrice(s, i)) return false;
  s.money -= itemPrice(s, i);
  i.sold = true;
  if (kind === 'cards') { s.deck.push(i.id); log(s, `旅商人から札「${CARDS[i.id].name}」を買った`, s.player); } else gainRelic(s, i.id);
  return true;
}
export function buyRemoval(s: GameState, deckIndex: number): boolean {
  if (s.phase !== 'shop' || !canRemove(s) || !s.deck[deckIndex]) return false;
  s.money -= removalPrice(s);
  s.shop!.removed = true;
  s.merchant.removals++;
  const [old] = s.deck.splice(deckIndex, 1);
  log(s, `旅商人に札「${CARDS[old].name}」を引き取らせた`, s.player);
  return true;
}
export function leaveShop(s: GameState): boolean {
  if (s.phase !== 'shop' || !s.shop) return false;
  s.phase = s.shop.next;
  s.shop = null;
  return true;
}
