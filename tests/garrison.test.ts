/** Who is still there after a battle, and what a rival does with its turn: attack, take a general into service, or rest and then march. */
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { PROVISIONAL as P } from '../src/data/config';
import { MAJORS } from '../src/data/factions';
import { TERRITORIES, TERRITORY_IDS } from '../src/data/territories';
import { FAMED, FAMED_IDS, WARRIORS } from '../src/data/warriors';
import { advance, muster, recruitFamed, stepAi } from '../src/engine/ai';
import { endTurn } from '../src/engine/battle';
import * as G from '../src/engine/strategy';
import type { GameState, MajorId } from '../src/engine/types';
import KEPT from './old-saves.json';

const T = 'n19', SEAT = 'aomine';
const game = (seed = 5) => { const s = G.newGame('blue', seed); s.merchant.wins = -99; return s; };
const free = (s: GameState, n: number) => G.reserves(s, 'blue').slice(0, n).map((w) => w.id);
const at = (s: GameState, t: string) => G.holders(s, t).map((w) => w.id);
/** Ends the battle; besides the side that lost, these fall. */
function settle(s: GameState, won: boolean, felled: string[] = []) {
  for (const u of s.battle!.units) if ((u.side === 'enemy') === won || felled.includes(u.warriorId ?? '')) { u.hp = 0; u.state = 'down'; }
  s.battle!.phase = won ? 'won' : 'lost';
  const r = G.finishBattle(s)!; G.closeResult(s, null); return r;
}
/** Rounds of the world without anybody attacking anybody. */
const years = (s: GameState, n: number) => { for (let i = 0; i < n; i++) { s.turn++; advance(s); } };
/** An attack of three red soldiers on a place of the player. */
function invaded(s: GameState, t: string, n = 3) {
  muster(s, 'red'); const party = G.roster(s, 'red').filter((w) => !w.territory && !G.isNamed(w.defId)).slice(0, n).map((w) => w.id); expect(party.length).toBe(n);
  s.phase = 'defenseSelect'; s.pending = { attacker: 'red', territory: t, party }; return party;
}

describe('a garrison is who has survived', () => {
  it('is made of real people from the start: three to a place, or as many as there are in the group that lives there', () => {
    for (const f of MAJORS) { const s = G.newGame(f, 7); for (const t of TERRITORY_IDS) expect(G.holders(s, t).length, t).toBe(s.owner[t] === f ? 1 : G.bandOf(G.guardOf(s, t)!)?.foes.length ?? 3); }
  });
  it('an enemy who falls in an attack the player loses does not come back, however long the player waits', () => {
    const s = game(), [a, b, c] = at(s, T); expect(G.startAttack(s, T, free(s, 3))).not.toBeNull(); settle(s, false, [a]);
    expect(s.owner[T]).toBe('neutral'); expect(new Set(at(s, T))).toEqual(new Set([b, c])); expect(G.guardOf(s, T)).not.toBeNull();
    years(s, 12); expect(at(s, T).length).toBe(2); expect(G.defenseParty(s, T).length).toBe(2);
    s.phase = 'player'; s.actions = 2; for (const w of G.roster(s, 'blue')) w.hp = G.maxHpOf(w); expect(G.startAttack(s, T, free(s, 3))).not.toBeNull(); expect(s.battle!.units.filter((u) => u.side === 'enemy').map((u) => u.warriorId)).toEqual(at(s, T));
    settle(s, false, [at(s, T)[0]]); expect(at(s, T).length).toBe(1); expect(G.deserialize(G.serialize(s))).toEqual(s);
  });
  it('the same holds in the land of a rival, where new soldiers are raised every turn', () => {
    const s = game(), t = G.territoriesOf(s, 'red').find((x) => !TERRITORIES[x].capital)!; s.owner[TERRITORIES[t].adjacent.find((x) => !TERRITORIES[x].capital)!] = 'blue';
    const [a] = at(s, t); expect(G.startAttack(s, t, free(s, 2))).not.toBeNull(); settle(s, false, [a]); const left = at(s, t); expect(left.length).toBe(2);
    for (let i = 0; i < 6; i++) { s.phase = 'ai'; s.queue = ['red']; while (s.queue.length && s.phase === 'ai') stepAi(s); s.pending = null; if (s.owner[t] === 'red') expect(at(s, t).length).toBeLessThanOrEqual(2); }
  });
  it('whoever takes a place of the player holds it with those who are left of the attack', () => {
    const s = game(), t = G.territoriesOf(s, 'blue').find((x) => x !== SEAT)!, [a, b, c] = invaded(s, t);
    expect(G.startDefense(s, [])).not.toBeNull(); settle(s, false, [a]);
    expect(s.owner[t]).toBe('red'); expect(new Set(at(s, t))).toEqual(new Set([b, c])); expect(s.warriors[a]?.status ?? 'dead').toBe('dead');
    years(s, 5); expect(at(s, t).length).toBe(2);
  });
  it('a single survivor holds a place alone, and a single attacker can take one', () => {
    const s = game(), t = G.territoriesOf(s, 'blue').find((x) => x !== SEAT)!, [a, b, c] = invaded(s, t); G.startDefense(s, []); settle(s, false, [a, b]); expect(at(s, t)).toEqual([c]);
    s.phase = 'player'; s.actions = 2; const [one] = free(s, 1); expect(G.startAttack(s, t, [one])).not.toBeNull(); expect(s.battle!.units.map((u) => u.warriorId)).toEqual([one, c]);
    endTurn(s.battle!, s); settle(s, true); expect([s.owner[t], s.warriors[c]?.status ?? 'dead']).toEqual(['blue', 'dead']);
  });
  it('one or two may march; nobody is added', () => {
    for (const n of [1, 2]) { const s = game(), who = free(s, n); G.startAttack(s, T, who); expect(s.battle!.units.filter((u) => u.side === 'ally').map((u) => u.warriorId)).toEqual(who); endTurn(s.battle!, s); expect(G.deserialize(G.serialize(s))).toEqual(s); settle(s, true); expect(s.owner[T]).toBe('blue'); }
  });
  it('a save from before, taken up in the middle of an attack, makes people of the two beside the guard: those who are fighting right now', () => {
    const text = gunzipSync(Buffer.from(KEPT.find((x) => x.version === 21)!.save, 'base64')).toString(), was = JSON.parse(text) as GameState, s = G.deserialize(text)!, t = s.battle!.territory!, foes = s.battle!.units.filter((u) => u.side === 'enemy');
    expect(was.battle!.units.filter((u) => !u.warriorId).length).toBe(2); expect(foes.map((u) => u.warriorId)).toEqual(expect.arrayContaining(at(s, t))); expect(foes.map((u) => s.warriors[u.warriorId!].defId)).toEqual(foes.map((u) => u.defId));
    for (const x of TERRITORY_IDS) expect(G.holders(s, x).length, x).toBe(s.owner[x] === s.player ? Number(!!G.guardOf(s, x)) : G.guardOf(s, x) ? G.bandOf(G.guardOf(s, x)!)?.foes.length ?? 3 : 0);
    settle(s, false, [foes[1].warriorId!]); expect(at(s, t).length).toBe(2);
  });
});

describe('the turn of a rival', () => {
  const turn = (s: GameState, f: MajorId) => { s.phase = 'ai'; s.queue = [f]; let r = stepAi(s)!; while (s.queue.length && s.phase === 'ai') r = stepAi(s)!; return r; };
  it('is an attack, a general taken into service, or a rest; and after a rest comes an attack', () => {
    const seen = { attack: 0, recruit: 0, rest: 0 };
    for (let seed = 1; seed <= 40; seed++) {
      const s = game(seed); s.turn = 3; const r = turn(s, 'yellow');
      if (r.text.includes('登用した')) { seen.recruit++; expect(r.text).toMatch(/^黄ノ国が.+を登用した！$/); expect(s.log.some((l) => l.text === r.text)).toBe(true); }
      else if (r.text.includes('休め')) {
        seen.rest++; expect(s.rested.yellow).toBe('ready'); s.pending = null; s.idle.yellow = 0;
        const next = turn(s, 'yellow'); expect(next.territory, next.text).not.toBeNull(); expect(s.rested.yellow).toBeUndefined();
        if (s.pending) expect((s.pending as { ward?: number }).ward).toBe(P.restBlock); else expect(next.conquered).toBe(true); // between nations nobody plays it always goes through
      } else { seen.attack++; expect(r.territory).not.toBeNull(); }
    }
    expect(Math.min(seen.attack, seen.recruit, seen.rest)).toBeGreaterThan(3);
  });
  it('without anybody to attack it simply ends', () => {
    const s = game(); s.turn = 3; for (const t of TERRITORY_IDS) if (!TERRITORIES[t].capital) s.owner[t] = 'yellow'; s.rested.yellow = 'ready'; s.owner[SEAT] = 'red';
    expect(turn(s, 'yellow').text).toContain('動かず'); expect(s.rested.yellow).toBeUndefined();
  });
  it('knows ten generals a nation, all different, each taken into service once and never by the player', () => {
    expect(new Set(FAMED_IDS).size).toBe(40); expect(new Set(FAMED_IDS.map((id) => WARRIORS[id].name)).size).toBe(40);
    expect(new Set(FAMED_IDS.map((id) => JSON.stringify([WARRIORS[id].technique.effects, WARRIORS[id].leaderSkill.mods]))).size).toBe(40);
    const s = game(); for (const id of FAMED_IDS) expect(s.warriors[id]).toBeUndefined();
    const got = Array.from({ length: 10 }, () => { const w = recruitFamed(s, 'red')!; w.status = 'dead'; return w.id; });
    expect(got.sort()).toEqual([...FAMED.red].sort()); expect(recruitFamed(s, 'red')).toBeNull();
    while (s.turn < 12 && s.phase !== 'gameover') { if (s.phase === 'player') G.endPlayerTurn(s); else if (s.phase === 'ai') stepAi(s); else if (s.phase === 'defenseSelect') { s.pending = null; s.phase = 'ai'; } else G.closeResult(s, null); }
    expect(FAMED.blue.some((id) => s.warriors[id])).toBe(false);
  });
  it('one attack in five wins over a general of the place, never one of the player and never a lord', () => {
    let over = 0; const n = 400;
    for (let seed = 1; seed <= n; seed++) {
      const s = game(seed); s.turn = 3; s.rested.yellow = 'ready'; // a march for certain
      for (const t of G.targetsOf(s, 'yellow')) { const g = G.guardOf(s, t); if (g && s.owner[t] === 'neutral') { G.escortsOf(s, t).forEach((w, i) => { if (!i) { delete s.warriors[w.id]; s.warriors[`probe${t}`] = { ...w, id: `probe${t}`, defId: 'sakon' in WARRIORS ? 'sakon' : FAMED.red[0] }; } }); } }
      const r = turn(s, 'yellow'); if (r.territory && s.warriors[`probe${r.territory}`]?.faction === 'yellow') over++;
    }
    expect(over / n).toBeGreaterThan(0.1); expect(over / n).toBeLessThan(0.3);
  });
});

describe('the 防壁 of a rest', () => {
  const BLOCK = P.restBlock;
  it('covers every defender for the first exchange of the next attack of the player, and nothing after it', () => {
    const s = game(), t = G.territoriesOf(s, 'red').find((x) => !TERRITORIES[x].capital)!; s.owner[TERRITORIES[t].adjacent.find((x) => !TERRITORIES[x].capital)!] = 'blue';
    const plain = structuredClone(s); G.startAttack(plain, t, free(plain, 3)); const base = plain.battle!.units.filter((u) => u.side === 'enemy').map((u) => u.block);
    s.rested.red = 'ready'; expect(G.wardAt(s, t)).toBe(BLOCK); G.startAttack(s, t, free(s, 3));
    expect(s.battle!.units.filter((u) => u.side === 'enemy').map((u) => u.block)).toEqual(base.map((n) => n + BLOCK)); expect([s.rested.red, G.wardAt(s, t)]).toEqual(['spent', 0]);
    for (const u of s.battle!.units) { u.hp = u.maxHp = 999; u.intent = null; } endTurn(s.battle!, s); for (const u of s.battle!.units.filter((x) => x.side === 'enemy')) expect(u.block).toBeLessThan(BLOCK);
    settle(s, false); s.phase = 'player'; s.actions = 2; for (const w of G.roster(s, 'blue')) w.hp = G.maxHpOf(w); G.startAttack(s, t, free(s, 3)); // the second battle of the same turn
    expect(s.battle!.units.filter((u) => u.side === 'enemy').map((u) => u.block)).toEqual(base);
  });
  it('covers every attacker when the rested nation comes itself', () => {
    const s = game(); invaded(s, SEAT, 2); s.pending!.ward = BLOCK; expect(G.deserialize(G.serialize(s))).toEqual(s); G.startDefense(s, []);
    const foes = s.battle!.units.filter((u) => u.side === 'enemy'); expect(foes.length).toBe(2); for (const u of foes) expect(u.block).toBeGreaterThanOrEqual(BLOCK);
    for (const u of s.battle!.units) { u.hp = u.maxHp = 999; u.intent = null; } endTurn(s.battle!, s); for (const u of foes) expect(u.block).toBeLessThan(BLOCK);
  });
});
