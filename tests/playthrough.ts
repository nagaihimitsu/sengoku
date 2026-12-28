/** Whole campaigns played by the bot. Each nation has a test file of its own, so that they run side by side. */
import { describe, expect, it } from 'vitest';
import { CARDS, SCHOOL_OF } from '../src/data/cards';
import { ENCOUNTERS } from '../src/data/encounters';
import { ITEMS, itemsFor } from '../src/data/items';
import { RELICS } from '../src/data/relics';
import { SITE_EVENTS } from '../src/data/sites';
import { WARRIORS } from '../src/data/warriors';
import { DUNGEONS } from '../src/data/dungeons';
import { MAJORS } from '../src/data/factions';
import { TERRITORIES, TERRITORY_IDS } from '../src/data/territories';
import * as G from '../src/engine/strategy';
import type { GameState, MajorId } from '../src/engine/types';
import { botGame } from './bot';

/** Rules that must hold after every single step of a whole campaign. */
function invariants(s: GameState) {
  const posts = Object.values(s.warriors).filter((w) => w.territory), guards = posts.filter((w) => w.role === 'defense');
  expect(new Set(guards.map((w) => w.territory)).size).toBe(guards.length); // one defender a place, one administrator, and those only with the player
  for (const w of posts) if (w.role === 'admin') { expect(w.faction).toBe(s.player); expect(G.adminsOf(s, w.territory!).length).toBe(1); }
  // Never more than thirty, except while the player is being asked who has to go; nobody waits any longer than that. Those let go are where nobody can meet them.
  if (!G.mustPart(s) && !s.dungeon && !s.event) { expect(G.roster(s, s.player).length).toBeLessThanOrEqual(30); expect(G.held(s)).toEqual([]); }
  for (const id of Object.keys(s.exiles)) expect([s.warriors[id].status, s.warriors[id].faction, s.warriors[id].territory]).toEqual(['ronin', 'neutral', null]);
  // Sorties are for the undeployed; a place is held by its defender in command and by defenders from next door.
  if (s.battle?.kind === 'offense' || s.battle?.kind === 'defense') {
    const own = s.battle.units.filter((u) => u.side === 'ally'), who = own.filter((u) => u.warriorId).map((u) => s.warriors[u.warriorId!]);
    if (s.battle.kind === 'offense') expect(who.every((w) => !w.territory)).toBe(true);
    else { expect(own[0].leader && who[0].territory).toBe(s.battle.territory); expect(who.every((w) => w.territory && w.role === 'defense')).toBe(true); }
  }
  for (const w of posts) { expect(s.owner[w.territory!]).toBe(w.faction); expect(G.usable(w)).toBe(true); }
  for (const w of Object.values(s.warriors)) { expect(Number.isInteger(w.hp)).toBe(true); expect(w.hp).toBeGreaterThanOrEqual(1); expect(w.hp).toBeLessThanOrEqual(G.maxHpOf(w)); }
  for (const f of s.eliminated) expect(TERRITORY_IDS.filter((t) => s.owner[t] === f)).toEqual([]);
  for (const c of s.conqueredCapitals) expect(TERRITORIES[c].capital).toBe(true);
  expect(new Set(s.sites.done).size).toBe(s.sites.done.length);
  expect(new Set(s.relics).size).toBe(s.relics.length);
  expect(s.deck.length).toBeGreaterThanOrEqual(5);
  for (const id of s.items) expect(itemsFor(s.player)).toContain(ITEMS[id]);
  // Only cards of the own nation, colourless ones and curses; states never outlive a battle.
  for (const id of s.deck) expect([SCHOOL_OF[s.player], 'free', 'curse']).toContain(CARDS[id].school);
  expect(!!s.event).toBe(s.phase === 'event' || s.battle?.kind === 'event' || s.result?.kind === 'event' || (s.phase === 'shop' && s.shop!.next === 'event') || !!(s.dungeon && s.event));
  expect(s.actions).toBeGreaterThanOrEqual(0); expect(s.actions).toBeLessThanOrEqual(G.maxActions(s));
  for (const t of Object.keys(s.built)) { expect(s.built[t]).toBeGreaterThan(0); expect(s.built[t]).toBeLessThanOrEqual(3); }
  for (const t of Object.keys(s.works)) { expect(s.works[t]).toBeGreaterThan(0); expect(s.works[t]).toBeLessThan(3); }
  // A labyrinth: a party of one to three only while somebody is inside, two encounters a floor at most, no event twice, one hoard.
  if (s.phase === 'dungeon') expect(s.dungeon).not.toBeNull();
  if (['player', 'ai', 'defenseSelect'].includes(s.phase)) expect(s.dungeon).toBeNull();
  if (s.dungeon) { expect(new Set(s.dungeon.party).size).toBe(s.dungeon.party.length); expect(s.dungeon.party.length).toBeGreaterThan(0); expect(s.dungeon.party.length).toBeLessThanOrEqual(3); expect(s.dungeons[s.dungeon.site].found).toBe(true); }
  for (const d of Object.values(s.dungeons)) {
    expect(d.steps).toBeLessThanOrEqual(2); expect(d.floor).toBeLessThanOrEqual(5); expect(new Set(d.events).size).toBe(d.events.length);
    for (let f = 1; f <= 5; f++) { const met = d.trail.filter((x) => x.floor === f).map((x) => x.kind); expect(met.length).toBeLessThanOrEqual(3); expect(met.indexOf('stairs')).toBe(met.includes('stairs') ? met.length - 1 : -1); }
    if (d.rewarded) expect(d.bossDown).toBe(true);
  }
  if (s.battle) { for (const x of ['ally', 'enemy']) { const n = s.battle.units.filter((u) => u.side === x).length; expect(n).toBeGreaterThan(0); expect(n).toBeLessThanOrEqual(3); } expect(s.battle.mana).toBeLessThanOrEqual(100); }
  if (s.phase === 'victory' || s.phase === 'bossSelect') expect(s.conqueredCapitals.length).toBe(MAJORS.length - 1);
}
// Rules and content are shared by every game in a session: nothing may change them while playing.
const freeze = (o: unknown) => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(freeze); } };
[CARDS, WARRIORS, RELICS, DUNGEONS, ITEMS, SITE_EVENTS, ENCOUNTERS, TERRITORIES, TERRITORY_IDS].forEach(freeze);
export const campaign = (f: MajorId) => describe('whole campaign', () => {
  it(`${f} can be played to an ending without breaking any rule`, () => {
    const ends = [1, 2, 3, 4].map((seed) => {
      const own = (g: GameState) => g.deck.filter((id) => CARDS[id].school !== 'curse').length; // curses are a burden, not a gain
      const s = G.newGame(f, seed * 101); let size = own(s), bad = 0, free = false;
      botGame(s, 140, (g) => { invariants(g); const left = g.deck.length - own(g); if (!free && g.phase !== 'shop' && !g.dungeon) expect(own(g) - size).toBeLessThanOrEqual(1 + Math.max(0, bad - left)); /* one card at a time; a curse that a story turns into a card is an exchange, and what is bought or found in a labyrinth is apart */ free = g.phase === 'shop' || !!g.dungeon; bad = left; size = own(g); }, { hands: seed === 4 ? 40 : 16 }); // the last one hires whoever comes, up to the limit
      return s.phase;
    });
    expect(ends.every((e) => e === 'victory' || e === 'gameover')).toBe(true);
    expect(ends).toContain('victory');
  });
});
