/** The sentences that lead a newcomer through the first three turns. That they can be followed is checked in the browser (tests/e2e.mjs). */
import { describe, expect, it } from 'vitest';
import { FACTIONS, MAJORS } from '../src/data/factions';
import { TERRITORIES } from '../src/data/territories';
import * as G from '../src/engine/strategy';
import { easiest, FAREWELL, nearestSeat, STEPS } from '../src/ui/guide-steps';

const said = (t: string) => t.replace(/<\/?b>/g, '');
describe('the guide', () => {
  it('says one short thing at a time, each once', () => {
    expect(new Set(STEPS.map((x) => x.id)).size).toBe(STEPS.length);
    for (const f of MAJORS) { const g = G.newGame(f, 3); for (const x of STEPS) { const t = said(typeof x.text === 'function' ? x.text(g) : x.text); expect(t.length, x.id).toBeLessThanOrEqual(80); expect(t).toMatch(/。$/); expect(t).not.toMatch(/undefined|null|</); } }
    expect(said(FAREWELL).length).toBeLessThanOrEqual(60);
    for (const x of STEPS) if (x.until) expect(STEPS.some((y) => y.id === x.until)).toBe(true);
  });
  it('starts with a place that can really be attacked, and an easy one', () => {
    for (const f of MAJORS) for (const seed of [1, 2, 3]) { const g = G.newGame(f, seed), t = easiest(g)!; expect(G.canAttack(g, t)).toBe(true); expect(TERRITORIES[t].kind).toBe('circle'); expect(STEPS.filter((x) => x.when(g) && !x.at.toString().includes('tpanel') && x.id !== 'march')[0].id).toBe('first'); }
  });
  it('ends at the seat of a rival', () => { for (const f of MAJORS) { const g = G.newGame(f, 3), t = nearestSeat(g); expect(MAJORS.filter((x) => x !== f).map((x) => FACTIONS[x].capital)).toContain(t); g.eliminated.push(g.owner[t]); g.owner[t] = f; expect(nearestSeat(g)).not.toBe(t); } });
});
