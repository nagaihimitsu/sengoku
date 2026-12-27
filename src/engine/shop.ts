import { CARDS, FREE_POOL } from '../data/cards';
import { PROVISIONAL as P } from '../data/config';
import { FACTIONS } from '../data/factions';
import { ITEMS, itemsFor } from '../data/items';
import { RELICS } from '../data/relics';
import { rivals } from './ai';
import { isAttack } from './battle';
import { chance, pick, rand, shuffle } from './rng';
import { beltFull, findable, gainItem, gainRelic, log, perk, priceScale, relicFits, rollRarity } from './strategy';
import { supportsOf } from './supports';
import type { GameState, ItemDef, MajorId, Phase, RelicDef, ShopItem } from './types';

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
  const cards = (['common', 'uncommon', 'rare'] as const).flatMap((rarity) => {
    const pool = shuffle(s, findable(s, 'any').filter((c) => c.rarity === rarity));
    // Both an attack and a support card where there is room, so there is always something to weigh up.
    const first = pick(s, pool);
    const out = [first, pool.find((c) => isAttack(c) !== isAttack(first))!];
    out.push(...pool.filter((c) => !out.includes(c)));
    return out.slice(0, P.shopCards[rarity]).map((c): ShopItem => ({ id: c.id, base: base(P.cardPrice[rarity]), sold: false, sale: false }));
  });
  const free = (['uncommon', 'rare'] as const).flatMap((rarity) => shuffle(s, FREE_POOL.filter((c) => c.rarity === rarity)).slice(0, P.shopFree[rarity])
    .map((c): ShopItem => ({ id: c.id, base: base(P.freePrice[rarity]), sold: false, sale: false })));
  pick(s, cards).sale = true;
  // A sold-out class is replaced by a rare piece.
  const left = shuffle(s, Object.values(RELICS).filter((r) => !s.relics.includes(r.id) && relicFits(s, r)));
  const chosen: RelicDef[] = [];
  for (const want of ['common', 'uncommon', 'shop'] as const) {
    const r = [want, 'rare', 'uncommon', 'common'].map((k) => left.find((x) => x.rarity === k && !chosen.includes(x))).find(Boolean);
    if (r) chosen.push(r);
  }
  const relics = chosen.map((r): ShopItem => ({ id: r.id, base: base(P.relicPrice[r.rarity as keyof typeof P.relicPrice]), sold: false, sale: false }));
  s.shop = { cards, free, relics, items: stockItems(s), removed: false, next };
  s.phase = 'shop';
}
/** Consumables: always different ones. */
export function stockItems(s: GameState): ShopItem[] {
  const left = shuffle(s, itemsFor(s.player)), out: ItemDef[] = [];
  for (let i = 0; i < P.shopItems; i++) { const want = rollRarity(s, P.itemOdds); out.push(left.find((x) => x.rarity === want && !out.includes(x))!); }
  return out.map((x): ShopItem => ({ id: x.id, base: P.itemPrice[x.rarity] * (1 + (rand(s) * 2 - 1) * P.priceSpread), sold: false, sale: false }));
}
const priced = (s: GameState, n: number) => Math.round((n * priceScale(s) * (1 - perk(s, 'discountPct') / 100)) / 10) * 10;
export const itemPrice = (s: GameState, i: ShopItem) => priced(s, i.base * (i.sale ? P.saleFactor : 1));
export const removalPrice = (s: GameState) => priced(s, P.removalPrice + (perk(s, 'removalFlat') ? 0 : P.removalStep * s.merchant.removals));
export const canRemove = (s: GameState) => !!s.shop && !s.shop.removed && s.deck.length > P.minDeck && s.money >= removalPrice(s);

export type Shelf = 'cards' | 'free' | 'relics' | 'items';
export function buy(s: GameState, kind: Shelf, index: number): boolean {
  const i = s.shop?.[kind][index];
  if (s.phase !== 'shop' || !i || i.sold || s.money < itemPrice(s, i) || (kind === 'items' && beltFull(s))) return false;
  s.money -= itemPrice(s, i);
  i.sold = true;
  if (kind === 'items') { gainItem(s, i.id); log(s, `旅商人から道具「${ITEMS[i.id].name}」を買った`, s.player); } else if (kind !== 'relics') { s.deck.push(i.id); log(s, `旅商人から札「${CARDS[i.id].name}」を買った`, s.player); } else gainRelic(s, i.id);
  return true;
}
export function buyRemoval(s: GameState, deckIndex: number): boolean {
  if (s.phase !== 'shop' || !canRemove(s) || !s.deck[deckIndex] || CARDS[s.deck[deckIndex]].bound) return false;
  s.money -= removalPrice(s);
  s.shop!.removed = true;
  s.merchant.removals++;
  const [old] = s.deck.splice(deckIndex, 1);
  log(s, `旅商人に札「${CARDS[old].name}」を引き取らせた`, s.player);
  return true;
}
// ---------- rice ----------
/** Nations whose rice could still be bought up, which takes a support from under their lord (supports.ts). */
export const riceToBuy = (s: GameState): MajorId[] => rivals(s).filter((f) => !supportsOf(s, f).rice.down);
export const ricePrice = (s: GameState) => priced(s, P.ricePrice);
export function buyRice(s: GameState, f: MajorId): boolean {
  if (s.phase !== 'shop' || !riceToBuy(s).includes(f) || s.money < ricePrice(s)) return false;
  s.money -= ricePrice(s);
  s.rice.push(f);
  log(s, `旅商人に金を払い、${FACTIONS[f].name}の米を買い占めた`, s.player, true);
  return true;
}
export function leaveShop(s: GameState): boolean {
  if (s.phase !== 'shop' || !s.shop) return false;
  s.phase = s.shop.next;
  s.shop = null;
  return true;
}
