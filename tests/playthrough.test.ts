import { describe, expect, it } from 'vitest';
import { MAJORS } from '../src/data/factions';
import { TERRITORIES, TERRITORY_IDS } from '../src/data/territories';
import * as G from '../src/engine/strategy';
import type { GameState } from '../src/engine/types';
import { botGame } from './bot';

/** Rules that must hold after every single step of a whole campaign. */
function invariants(s: GameState) {
  const posts = Object.values(s.warriors).filter((w) => w.territory);
  expect(new Set(posts.map((w) => w.territory)).size).toBe(posts.length);
  for (const w of posts) { expect(s.owner[w.territory!]).toBe(w.faction); expect(G.usable(w)).toBe(true); }
  for (const w of Object.values(s.warriors)) { expect(Number.isInteger(w.hp)).toBe(true); expect(w.hp).toBeGreaterThanOrEqual(1); expect(w.hp).toBeLessThanOrEqual(G.maxHpOf(w)); }
  for (const f of s.eliminated) expect(TERRITORY_IDS.filter((t) => s.owner[t] === f)).toEqual([]);
  for (const c of s.conqueredCapitals) expect(TERRITORIES[c].capital).toBe(true);
  expect(new Set(s.sites.done).size).toBe(s.sites.done.length);
  expect(new Set(s.relics).size).toBe(s.relics.length);
  expect(s.deck.length).toBeGreaterThanOrEqual(5);
  expect(!!s.event).toBe(s.phase === 'event' || s.battle?.kind === 'event' || s.result?.kind === 'event' || (s.phase === 'shop' && s.shop!.next === 'event'));
  if (s.battle) { expect(s.battle.units.length).toBe(6); expect(s.battle.mana).toBeLessThanOrEqual(100); }
  if (s.phase === 'victory' || s.phase === 'bossSelect') expect(s.conqueredCapitals.length).toBe(2);
}
describe('whole campaign', () => {
  it.each(MAJORS)('%s can be played to an ending without breaking any rule', (f) => {
    const ends = [1, 2, 3, 4].map((seed) => {
      const s = G.newGame(f, seed * 101); let turn = 1, deck = s.deck.length, size = deck, shop = false;
      botGame(s, 80, (g) => { invariants(g); if (shop) deck += g.deck.length - size; /* bought cards are outside the limit */ shop = g.phase === 'shop'; size = g.deck.length; if (g.turn !== turn) { turn = g.turn; deck = g.deck.length; } expect(g.deck.length - deck).toBeLessThanOrEqual(1); });
      return s.phase;
    });
    expect(ends.every((e) => e === 'victory' || e === 'gameover')).toBe(true);
    expect(ends).toContain('victory');
  });
});
