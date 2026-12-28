// Which saves are taken up again, and which are refused before they can leave the player in front of an empty screen.
import { beforeAll, describe, expect, it } from 'vitest';
import { PROVISIONAL as P } from '../src/data/config';
import { TERRITORY_IDS } from '../src/data/territories';
import * as G from '../src/engine/strategy';
import type { GameState, Phase } from '../src/engine/types';
import { botGame } from './bot';

type Raw = Record<string, any>;
/** One save of a real campaign for every phase it went through, and a number of others. */
const seen = new Map<Phase, string>(); let read = 0; const refused: string[] = [];
beforeAll(() => {
  for (const f of ['red', 'black'] as const) {
    let n = 0;
    botGame(G.newGame(f, 11), 14, (s) => { if (seen.has(s.phase) && ++n % 25) return; const t = G.serialize(s); read++; if (!G.deserialize(t)) refused.push(s.phase); if (!seen.has(s.phase)) seen.set(s.phase, t); });
  }
}, 60000);
const broken = (phase: Phase, spoil: (s: Raw) => void) => { const s = JSON.parse(seen.get(phase)!) as Raw; spoil(s); return G.deserialize(JSON.stringify(s)); };

describe('a save', () => {
  it('of a campaign that was really played is always taken, whatever was going on', () => {
    expect(read).toBeGreaterThan(20); expect(refused).toEqual([]); for (const p of ['player', 'battle', 'result', 'ai'] as Phase[]) expect(seen.has(p), p).toBe(true);
    const s = G.deserialize(seen.get('battle')!)!; expect(JSON.parse(G.serialize(s))).toEqual(JSON.parse(seen.get('battle')!)); // looking at it changes nothing
  });
  it.each<[string, Phase, (s: Raw) => void]>([
    ['the battle is missing', 'battle', (s) => { s.battle = null; }],
    ['the result is missing', 'result', (s) => { s.result = null; }],
    ['somebody is missing in the battle', 'battle', (s) => { s.battle.units.shift(); }],
    ['one side of the battle is empty', 'battle', (s) => { s.battle.units = s.battle.units.filter((u: Raw) => u.side === 'ally'); }],
    ['a card in the hand is not known', 'battle', (s) => { s.battle.hand.push({ uid: 9999, id: 'nothing' }); }],
    ['a card in the deck is not known', 'player', (s) => { s.deck.push('nothing'); }],
    ['a relic is not known', 'player', (s) => { s.relics.push('nothing'); }],
    ['a warrior is not known', 'player', (s) => { (Object.values(s.warriors)[0] as Raw).defId = 'nothing'; }],
    ['a place belongs to nobody known', 'player', (s) => { s.owner[TERRITORY_IDS[0]] = 'nothing'; }],
    ['a list is missing', 'player', (s) => { delete s.stars; }],
    ['the money is no number', 'player', (s) => { s.money = null; }],
    ['the phase is not known', 'player', (s) => { s.phase = 'nothing'; }],
    ['a rival who acts next is not known', 'ai', (s) => { s.queue.push('nothing'); }],
    ['an omen has no effect', 'player', (s) => { s.omens.push({ name: '前触れ', battles: 2 }); }],
    ['a labyrinth has lost its floor', 'player', (s) => { s.dungeons = Object.fromEntries(Object.entries(s.dungeons).map(([t, d]) => [t, { ...(d as Raw), floor: null }])); }],
    ['the last battle has lost count', 'player', (s) => { s.finale = { ...G.freshFinale(), at: 3 }; }],
    ['somebody in the battle stands in the wrong place', 'battle', (s) => { s.battle.units.reverse(); }],
    ['an enemy aims at nobody', 'battle', (s) => { s.battle.units[4].intent = { type: 'move', move: 0, target: 9 }; }],
    ['somebody in the battle has lost their block', 'battle', (s) => { delete s.battle.units[0].block; }],
    ['a story goes on with a fight against nobody', 'event', (s) => { s.event.todo = [{ t: 'fight', foes: [], tier: 1, win: [], lose: [] }]; }],
    ['the merchant leads nowhere', 'shop', (s) => { s.shop.next = 'nothing'; }],
  ])('is refused when %s', (_, phase, spoil) => { expect(G.deserialize(seen.get(phase)!)).not.toBeNull(); expect(broken(phase, spoil)).toBeNull(); });
  it('in which an attacker no longer exists calls the attack off', () => {
    const s = broken('player', (x) => { x.phase = 'defenseSelect'; x.pending = { attacker: 'neutral', territory: Object.keys(x.owner).find((t) => x.owner[t] === x.player), party: ['gone'] }; })!;
    expect([s.pending, s.phase]).toEqual([null, 'ai']); // nobody makes up for them
  });
});

describe('what the player is told', () => {
  const game = (): GameState => G.newGame('blue', 5);
  it('about attacks is the number the rivals keep to: it grows with the realm', () => {
    const s = game(), few = G.siegesAllowed(s); expect(few).toBe(G.stageOf(s).sieges + Math.floor(G.territoriesOf(s, 'blue').length / P.landPerSiege));
    let n = P.landPerSiege; for (const t of TERRITORY_IDS) if (n && s.owner[t] !== 'blue') { s.owner[t] = 'blue'; n--; } expect(G.siegesAllowed(s)).toBe(few + 1);
  });
  it('about unpaid warriors ends with the last battle, to which everybody marches', () => {
    const s = game(); for (const t of TERRITORY_IDS) if (s.owner[t] === 'blue' && t !== 'aomine') s.owner[t] = 'red'; for (const id of ['c_souhei', 'c_kiba', 'c_samuraidai', 'c_rounin']) G.enlist(s, id);
    const twin = JSON.parse(JSON.stringify(s)) as GameState; s.money = twin.money = 0; G.settleEconomy(s); expect(s.unpaid.length).toBeGreaterThan(0);
    twin.finale = G.freshFinale(); G.settleEconomy(twin); expect(twin.unpaid).toEqual([]); expect(twin.log.some((l) => l.text.includes('出陣を拒んだ'))).toBe(false); expect(twin.money).toBe(s.money);
  });
});
