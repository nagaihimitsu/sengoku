import { describe, expect, it } from 'vitest';
import { MAJORS } from '../src/data/factions';
import { STYLES } from '../src/data/styles';
import { MIXED } from './draft';
import { CELLS, measure } from './styles';

/**
 * Every style against the enemies of a campaign, with decks as they come by chance, a careful player, no relics and no items; tests/styles.ts
 * prints the whole table. A lord is meant to take two or three attempts, so that is what is asked of each style: to get there within three,
 * and of all of them together, not to walk through at the first.
 */
describe('a style fights its way through the campaign', () => {
  const first: number[] = [], cell = CELLS.find((c) => c.name === '大名2')!;
  it.each(STYLES.map((s) => [s.name, s] as const))('%s wins early on and breaks a lord within three attempts', (_, s) => {
    expect(measure(s, CELLS[0], 3).win).toBe(100);
    const r = measure(s, cell, 6, 0, 3); first.push(r.win); expect(r.within).toBeGreaterThanOrEqual(66);
  }, 60000);
  it('a lord seldom falls at the first attempt', () => {
    expect(first.length).toBe(STYLES.length); const mean = first.reduce((n, x) => n + x, 0) / first.length; expect(mean).toBeGreaterThan(20); expect(mean).toBeLessThan(75);
  });
  it('knows what a deck without a plan looks like', () => { expect(MIXED.length).toBe(MAJORS.length); });
});
