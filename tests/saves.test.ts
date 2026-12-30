// A campaign belongs to the player for good: whatever was saved can be taken up again, at any moment and from every version there has been.
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { ENCOUNTER } from '../src/data/encounters';
import { RECRUIT_IDS } from '../src/data/warriors';
import * as G from '../src/engine/strategy';
import { HEIRS_21 } from '../src/engine/save';
import type { GameState, MajorId } from '../src/engine/types';
import { Dice, faults, pressOn } from './anyone';
import { botGame } from './bot';
// One campaign under way for every version of the save, written by the game of that time (`commit`) and packed (JSON, gzip, base64).
// Whoever raises SAVE_VERSION adds one of the version before; the ones that are here never change.
import KEPT from './old-saves.json';

const people = (s: GameState) => Object.values(s.warriors).filter((w) => w.faction === s.player && w.status !== 'dead').map((w) => w.id).sort();

describe('a save from before', () => {
  it('is kept here for every version', () => { const v = KEPT.map((x) => x.version); expect(v).toEqual(v.map((_, i) => i + 3)); expect(v.at(-1)).toBeGreaterThanOrEqual(G.SAVE_VERSION - 1); });
  it.each(KEPT)('of version $version (commit $commit) still has all that was won, and can be played on', ({ version, save }) => {
    const text = gunzipSync(Buffer.from(save, 'base64')).toString(), was = JSON.parse(text) as GameState, s = G.deserialize(text)!; expect(was.version).toBe(version); expect(s).not.toBeNull();
    expect([s.phase, s.turn, s.money, s.deck.length, s.relics.length]).toEqual([was.phase, was.turn, was.money, was.deck.length, was.relics?.length ?? 0]);
    expect(people(s)).toEqual(expect.arrayContaining(people(was))); expect(G.territoriesOf(s, s.player)).toEqual(expect.arrayContaining(Object.keys(was.owner).filter((t) => was.owner[t] === was.player)));
    expect(faults(s)).toEqual([]); expect(G.deserialize(G.serialize(s))).toEqual(s);
    botGame(s, s.turn + 1, (x) => { expect(faults(x)).toEqual([]); }); expect(G.deserialize(G.serialize(s))).toEqual(s);
  });
  it('of version 24 keeps one snow child in every group, and somebody else stands where the ball was', () => {
    const was = JSON.parse(gunzipSync(Buffer.from(KEPT.find((x) => x.version === 24)!.save, 'base64')).toString()) as GameState, s = G.deserialize(JSON.stringify(was))!; expect(JSON.stringify(s)).not.toContain('"yukidama"'); // only their numbers still carry the name
    const at = (x: GameState) => Object.fromEntries(Object.keys(x.owner).map((t) => [t, Object.values(x.warriors).filter((w) => w.territory === t).length])); expect(at(s)).toEqual(at(was));
    const groups = Object.keys(s.owner).map((t) => Object.values(s.warriors).filter((w) => w.territory === t && w.defId === 'yukinko').length); expect(Math.max(...groups)).toBe(1);
    const foes = s.battle!.units.filter((u) => u.side === 'enemy'); expect(was.battle!.units.some((u) => u.defId === 'yukidama')).toBe(true); expect(foes.filter((u) => u.defId === 'yukinko').length).toBe(1); expect(foes.map((u) => [u.state, u.hp])).toEqual(was.battle!.units.filter((u) => u.side === 'enemy').map((u) => [u.state, u.hp]));
    for (const u of foes) if (u.warriorId) expect(s.warriors[u.warriorId].defId).toBe(u.defId);
  });
  it('of version 25 has one 鎌鼬 in every group, and others of the place where its brothers were', () => {
    const was = JSON.parse(gunzipSync(Buffer.from(KEPT.find((x) => x.version === 25)!.save, 'base64')).toString()) as GameState, s = G.deserialize(JSON.stringify(was))!; expect(JSON.stringify(was)).toContain('"kama_yaku"'); expect(JSON.stringify(s)).not.toMatch(/"kama_(ten|yaku)"/);
    for (const [id, w] of Object.entries(was.warriors)) if (/^kama_/.test(w.defId)) { const n = s.warriors[id]; expect([n.territory, n.role]).toEqual([w.territory, w.role]); expect(ENCOUNTER[n.band!].foes).toContain(n.defId); expect(n.hp).toBe(G.maxHpOf(n)); }
    const at = s.battle!.territory!, foes = s.battle!.units.filter((u) => u.side === 'enemy'); expect(G.holders(s, at).map((w) => w.defId).sort()).toEqual([...ENCOUNTER[G.guardOf(s, at)!.band!].foes].sort());
    expect(foes.map((u) => [u.state, u.hp])).toEqual(was.battle!.units.filter((u) => u.side === 'enemy').map((u) => [u.state, u.hp])); for (const u of foes) expect(s.warriors[u.warriorId!].defId).toBe(u.defId);
    // a campaign that had met one of the two groups which are called otherwise today, and one brother who was about to leave
    Object.values(was.warriors).filter((w) => w.band === '石段の風').forEach((w) => { w.band = '風紋の三兄弟'; }); const last = was.battle!.units.find((u) => u.defId === 'kama_yaku')!; (last.intent as { type: string }).type = 'leave';
    const t = G.deserialize(JSON.stringify(was))!; expect(G.guardOf(t, at)!.band).toBe('風紋の主'); expect(t.battle!.units[last.index].intent!.type).toBe('move');
  });
  it('of version 26 has 鬼火 with their old HP, as wounded as they were', () => {
    const was = JSON.parse(gunzipSync(Buffer.from(KEPT.find((x) => x.version === 26)!.save, 'base64')).toString()) as GameState, s = G.deserialize(JSON.stringify(was))!, busy = new Set(was.battle!.units.map((u) => u.warriorId)); let n = 0;
    for (const w of Object.values(was.warriors)) if (w.defId === 'onibi' && !busy.has(w.id)) { n++; expect(s.warriors[w.id].hp).toBe(Math.max(1, w.hp - 8)); expect(s.warriors[w.id].hp).toBeLessThanOrEqual(G.maxHpOf(s.warriors[w.id])); }
    expect(n).toBeGreaterThan(0); expect(was.battle!.units.some((u) => u.defId === 'onibi')).toBe(true); expect(s.battle).toEqual(was.battle);
  });
  it.each([7, 8, 20])('of version %i that stopped in the middle of a choice with 焙烙玉 can be read, though the card has left', (version) => {
    const was = JSON.parse(gunzipSync(Buffer.from(KEPT.find((x) => x.version === version)!.save, 'base64')).toString()); was.deck.push('houroku');
    if (was.battle) was.battle.choice = { ...was.battle.choice, kind: 'discover', offer: [{ uid: 9001, id: 'houroku', cost: 0 }] };
    const s = G.deserialize(JSON.stringify(was))!; expect(s).not.toBeNull(); const heir = version < 9 ? 'kagyuu' : HEIRS_21.houroku; expect(s.deck.at(-1)).toBe(heir);
    if (was.battle) expect(s.battle!.choice!.offer!.map((c) => c.id)).toEqual([heir]);
  });
});

describe('whatever is pressed', () => {
  const seen = new Set<string>();
  /** Plays on and on; every state on the way is sound and can be read, and a campaign that was read goes on exactly like the one that never stopped. */
  function wander(f: MajorId, seed: number, steps: number, crowded: boolean) {
    for (let i = 0; i < steps; seed += 10) {
      const s = G.newGame(f, seed), dice = new Dice(seed); if (crowded) s.money = 1e5;
      for (; i < steps && s.phase !== 'gameover' && s.phase !== 'victory'; i++) {
        if (crowded && s.phase === 'player') for (const id of RECRUIT_IDS) if (G.openPlaces(s) > 0 && !G.ownsKind(s, id)) G.enlist(s, id); // every captive is one too many
        const text = G.serialize(s), at = dice.at, where = `${f} ${seed}, step ${i}, turn ${s.turn}, ${s.phase}`, twin = G.deserialize(text); seen.add(G.mustPart(s) ? 'part' : s.phase);
        expect(twin, `cannot be read: ${where}`).not.toBeNull();
        pressOn(s, dice); expect(faults(s), where).toEqual([]);
        const same = new Dice(at); pressOn(twin!, same); expect(G.serialize(twin!), `goes on differently: ${where}`).toBe(G.serialize(s)); expect(same.at).toBe(dice.at);
      }
    }
  }
  it.each<[MajorId, number]>([['red', 3], ['blue', 4], ['yellow', 5], ['black', 6]])('the campaign of %s stays sound and can be taken up again after every step', (f, seed) => { wander(f, seed, 800, true); wander(f, seed + 100, 800, false); });
  it('and it was not the same thing over and over', () => { for (const p of ['player', 'ai', 'defenseSelect', 'battle', 'result', 'part', 'event', 'shop']) expect([...seen]).toContain(p); });
});
