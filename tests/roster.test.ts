import { describe, expect, it } from 'vitest';
import { ARRIVALS } from '../src/data/campaign';
import { CONFIRMED, PROVISIONAL as P } from '../src/data/config';
import { MAJORS } from '../src/data/factions';
import { RECRUIT_IDS, ROSTER_IDS, WARRIORS } from '../src/data/warriors';
import { arrive } from '../src/engine/ai';
import * as G from '../src/engine/strategy';
import type { GameState, MajorId, WarriorState } from '../src/engine/types';

/** Thirty places for everyone who serves; letting people go; and what happens when more would come than there is room for. */
const MAX = CONFIRMED.maxWarriors, SEAT = 'aomine', FIELD = 'n4';
/** The blue nation with `n` people: their own, then folk of every kind. */
function crowd(n: number, seed = 7) {
  const s = G.newGame('blue', seed), left = [...RECRUIT_IDS]; s.money = 1e6;
  while (G.roster(s, 'blue').length < n) { const id = left.shift()!; if (!G.ownsKind(s, id)) G.enlist(s, id); }
  expect(G.roster(s, 'blue').length).toBe(n);
  return s;
}
/** A won attack in which these enemies were captured. Named warriors stand in for whoever would have been met. */
function victory(s: GameState, prey: string[], fallen = 0) {
  const t = G.targetsOf(s, 'blue').find((x) => G.guardOf(s, x))!;
  s.phase = 'player'; s.actions = 2; expect(G.startAttack(s, t, G.reserves(s, 'blue').slice(0, 3).map((w) => w.id))).not.toBeNull();
  const foes = s.battle!.units.filter((u) => u.side === 'enemy'), us = s.battle!.units.filter((u) => u.side === 'ally');
  foes.forEach((u, i) => { u.state = 'down'; u.hp = 0; if (!prey[i]) return; Object.assign(s.warriors[prey[i]], { status: 'alive', territory: null }); u.warriorId = u.defId = prey[i]; u.state = 'captured'; u.hp = 5; });
  us.slice(0, fallen).forEach((u) => { u.state = 'down'; u.hp = 0; });
  s.battle!.phase = 'won';
  return G.finishBattle(s)!;
}
const PREY = ['akane', 'tsubame', 'rasetsu'];

describe('thirty places', () => {
  it('hiring stops at thirty, whoever they are, and goes on once somebody has left', () => {
    const s = crowd(MAX); expect(MAX).toBe(30); expect(G.openPlaces(s)).toBe(0); expect(G.mustPart(s)).toBe(false);
    for (const t of G.territoriesOf(s, 'neutral').slice(0, 40)) s.owner[t] = 'blue';
    const id = G.openHands(s).find((x) => !G.ownsKind(s, x))!, money = s.money;
    expect(G.recruitRefusal(s, id)).toBe('full'); expect(G.recruit(s, id)).toBeNull(); expect(s.money).toBe(money);
    expect(G.dismiss(s, G.partingOrder(s)[0].id)).toBe(true); expect(G.openPlaces(s)).toBe(1);
    expect(G.recruit(s, id)).not.toBeNull(); expect(G.roster(s, 'blue').length).toBe(MAX); expect(G.recruitRefusal(s, G.openHands(s).find((x) => !G.ownsKind(s, x)) ?? id)).toMatch(/full|owned/);
  });
  it('captives count like everybody else', () => {
    const s = crowd(MAX - 1); victory(s, ['akane']); expect(G.mustPart(s)).toBe(false);
    expect([s.warriors.akane.status, s.warriors.akane.faction, G.roster(s, 'blue').length, G.openPlaces(s)]).toEqual(['captured', 'blue', MAX, 0]);
  });
});

describe('letting somebody go', () => {
  const kinds = () => { const s = crowd(12); victory(s, ['akane']); G.closeResult(s, null); s.phase = 'player'; s.shop = null; const mine = G.roster(s, 'blue'); return { s, plain: mine.find((w) => WARRIORS[w.defId].recruit)!, named: mine.find((w) => G.isNamed(w.defId) && w.homeFaction === 'blue' && !w.territory)!, taken: s.warriors.akane }; };
  it('works for ordinary people, named warriors and captives alike', () => {
    const { s, plain, named, taken } = kinds(), n = G.roster(s, 'blue').length;
    for (const w of [plain, named, taken]) expect(G.dismiss(s, w.id)).toBe(true);
    expect(G.roster(s, 'blue').length).toBe(n - 3); for (const w of [plain, named, taken]) { expect(G.roster(s, 'blue')).not.toContain(w); expect(G.dismiss(s, w.id)).toBe(false); }
    expect([s.warriors[plain.id], named.status, named.faction]).toEqual([undefined, 'ronin', 'neutral']); expect(G.ownsKind(s, plain.defId)).toBe(false);
  });
  it('clears the post, and nothing refers to it any more', () => {
    for (const role of ['defense', 'admin'] as const) for (const pick of ['plain', 'named', 'taken'] as const) {
      const k = kinds(), { s } = k, w = k[pick]; w.star = true; expect(G.assign(s, w.id, FIELD, role)).toBe(true);
      expect(G.dismiss(s, w.id)).toBe(true);
      expect([w.id === G.guardOf(s, FIELD)?.id, G.adminsOf(s, FIELD), G.reinforcements(s, SEAT).includes(w), G.sortiePool(s).includes(w)]).toEqual([false, [], false, false]);
      const x = s.warriors[w.id]; if (x) expect([x.territory, x.star]).toEqual([null, undefined]);
      expect(G.assign(s, w.id, FIELD, role)).toBe(false); expect(G.deserialize(G.serialize(s))).toEqual(s);
    }
  });
  it('is not possible in the middle of things, nor with people of others', () => {
    const { s, plain } = kinds();
    for (const p of ['battle', 'ai', 'defenseSelect', 'event', 'dungeon', 'shop'] as const) { s.phase = p; expect(G.dismiss(s, plain.id), p).toBe(false); }
    s.phase = 'player'; for (const id of ['enjou', 'tsubame', 'nobody']) expect(G.dismiss(s, id)).toBe(false);
  });
});

describe('named warriors who were let go', () => {
  const gone = (id: string, seed = 7) => { const s = crowd(12, seed); if (s.warriors[id].faction !== 'blue') { victory(s, [id]); G.closeResult(s, null); s.shop = null; } s.phase = 'player'; expect(G.dismiss(s, id)).toBe(true); return s; };
  it('are remembered as enemies to come, and ordinary people are not', () => {
    const s = gone('akane'); expect(s.exiles).toEqual({ akane: s.turn }); expect(G.deserialize(G.serialize(s))!.exiles).toEqual(s.exiles);
    G.dismiss(s, G.roster(s, 'blue').find((w) => WARRIORS[w.defId].recruit)!.id); expect(Object.keys(s.exiles)).toEqual(['akane']);
  });
  /** The turn on which each came back, over many campaigns; null = not within the time. */
  const back = (id: string, stage: number, turns = 25, n = 80) => Array.from({ length: n }, (_, i) => {
    const s = gone(id, i + 1); s.progress = [0, 16, 32, 50][stage - 1];
    for (let t = 1; t <= turns; t++) { s.turn++; G.returnExiles(s); G.settleWanderers(s); if (!(id in s.exiles)) return t; expect([s.warriors[id].status, s.warriors[id].faction, s.warriors[id].territory]).toEqual(['ronin', 'neutral', null]); }
    return null;
  });
  it('do not come back at once, nor for certain, and sooner late in a campaign', () => {
    const early = back('akane', 1), late = back('akane', 4);
    for (const t of [...early, ...late]) if (t !== null) expect(t).toBeGreaterThanOrEqual(P.exileRest);
    const share = (l: Array<number | null>) => l.filter((t) => t !== null).length / l.length;
    expect(share(early)).toBeGreaterThan(0.3); expect(share(early)).toBeLessThan(0.9); expect(share(late)).toBeGreaterThan(share(early));
  });
  it('join their own nation while it stands, and take the field with its next general; there is never a second one', () => {
    const s = gone('akane'), all = Object.keys(s.warriors).length; for (let i = 0; 'akane' in s.exiles && i < 400; i++) { s.turn++; G.returnExiles(s); }
    expect([s.warriors.akane.faction, s.warriors.akane.status, 'akane' in s.exiles]).toEqual(['red', 'away', false]);
    s.progress = 99; for (const id of ARRIVALS.red) arrive(s, 'red', 9), expect(s.warriors[id].status).not.toBe('away');
    expect(s.warriors.akane.status).toBe('alive'); expect(Object.keys(s.warriors).length).toBe(all); expect(Object.values(s.warriors).filter((w) => w.defId === 'akane').length).toBe(1);
    Object.assign(s, { phase: 'player' }); victory(s, ['akane']); expect([s.warriors.akane.faction, s.warriors.akane.status]).toEqual(['blue', 'captured']); // and can be won again
  });
  it('otherwise settle in the open country as an enemy: those of the own nation, and those whose nation has fallen', () => {
    for (const id of ['isogai', 'akane']) {
      const s = gone(id); if (id === 'akane') s.eliminated.push('red');
      for (let i = 0; !s.warriors[id].territory && i < 600; i++) { s.turn++; G.returnExiles(s); G.settleWanderers(s); }
      const w = s.warriors[id]; expect([w.faction, w.status, s.owner[w.territory!], WARRIORS[id].capturable]).toEqual(['neutral', 'alive', 'neutral', true]); expect(G.guardOf(s, w.territory!)).toBe(w);
    }
  });
  it('everyone a rival can lose has a place in the order in which its generals arrive', () => { for (const f of MAJORS) expect([...ARRIVALS[f]].sort()).toEqual(ROSTER_IDS.filter((id) => WARRIORS[id].faction === f).sort()); });
});

describe('more captives than places', () => {
  it('nobody is dropped and nobody goes unasked: the result stays open until the player has chosen', () => {
    const s = crowd(MAX), before = G.roster(s, 'blue').map((w) => w.id), r = victory(s, ['akane']);
    expect(r.captured).toEqual(['akane']); expect([G.surplus(s), G.mustPart(s), G.held(s).map((w) => w.id)]).toEqual([1, true, ['akane']]);
    expect(G.roster(s, 'blue').map((w) => w.id)).toEqual(before); // thirty, and all of them still there
    G.closeResult(s, null); expect([s.phase, s.result]).toEqual(['result', r]);
    const t = G.deserialize(G.serialize(s))!; expect(t).toEqual(s); expect(G.mustPart(t)).toBe(true); // also after reloading
    const out = G.partingOrder(s)[3]; expect(G.dismissAll(s, [out.id])).toBe(true);
    expect([s.warriors.akane.status, s.warriors.akane.faction, G.roster(s, 'blue').length, G.mustPart(s), G.held(s)]).toEqual(['captured', 'blue', MAX, false, []]);
    expect(G.roster(s, 'blue').map((w) => w.id)).toEqual(expect.arrayContaining(before.filter((id) => id !== out.id)));
    G.closeResult(s, null); expect(s.phase).not.toBe('result');
  });
  it('several at once need as many places as there are', () => {
    const s = crowd(MAX - 1), r = victory(s, PREY); expect(r.captured).toEqual(PREY); expect(G.surplus(s)).toBe(2); expect(G.roster(s, 'blue').length).toBe(MAX); // the first took the free place
    const [a, b] = G.partingOrder(s); G.dismiss(s, a.id); expect([G.surplus(s), G.roster(s, 'blue').length]).toEqual([1, MAX]); G.closeResult(s, null); expect(s.phase).toBe('result'); // one is not enough
    G.dismiss(s, b.id); expect([G.surplus(s), G.roster(s, 'blue').length, G.held(s).length]).toEqual([0, MAX, 0]);
    for (const id of PREY) expect(s.warriors[id].status).toBe('captured'); G.closeResult(s, null); expect(s.phase).not.toBe('result');
  });
  it('also somebody who has just fought can go, and the campaign can still be taken up from the same page', () => {
    const s = crowd(MAX), plain = G.reserves(s, 'blue').filter((w) => !G.isNamed(w.defId)).slice(0, 3).map((w) => w.id), t = G.targetsOf(s, 'blue').find((x) => G.guardOf(s, x))!;
    expect(G.startAttack(s, t, plain)).not.toBeNull(); Object.assign(s.warriors.akane, { status: 'alive', territory: null });
    s.battle!.units.filter((u) => u.side === 'enemy').forEach((u, i) => Object.assign(u, i ? { state: 'down', hp: 0 } : { warriorId: 'akane', defId: 'akane', state: 'captured', hp: 5 })); s.battle!.phase = 'won';
    const r = G.finishBattle(s)!; expect(r.exp.map((x) => x.warriorId)).toEqual(plain); expect(G.mustPart(s)).toBe(true);
    expect(G.dismiss(s, plain[0])).toBe(true); expect(s.warriors[plain[0]]).toBeUndefined(); // ordinary people are forgotten, the account of the battle still names them
    const again = G.deserialize(G.serialize(s)); expect(again).toEqual(s); G.closeResult(again!, null); expect(again!.phase).not.toBe('result');
  });
  it('those who fell in the same battle leave their places to the captives', () => {
    for (let seed = 1; seed < 40; seed++) { const s = crowd(MAX, seed), r = victory(s, ['akane'], 3); if (!r.dead.length) continue; expect([G.mustPart(s), s.warriors.akane.status, G.roster(s, 'blue').length]).toEqual([false, 'captured', MAX + 1 - r.dead.length]); return; }
    throw new Error('nobody ever fell');
  });
  it('the captive can be turned away as well, and is then a named warrior like any other who was let go', () => {
    const s = crowd(MAX); victory(s, PREY); const keep = G.roster(s, 'blue').map((w) => w.id), out = G.partingOrder(s)[0].id;
    expect(G.dismissAll(s, [out, 'akane', 'rasetsu'])).toBe(true);
    expect(G.roster(s, 'blue').map((w) => w.id).sort()).toEqual([...keep.filter((id) => id !== out), 'tsubame'].sort()); expect(Object.keys(s.exiles).sort()).toEqual(['akane', 'rasetsu']);
  });
  it('the list shows those who can be hired again first and named warriors last, and leaves nobody out', () => {
    const s = crowd(MAX); s.owner.n12 = 'blue'; const list = G.partingOrder(s), rank = (w: WarriorState) => (G.isNamed(w.defId) ? 3 : G.handOpen(s, w.defId) ? 0 : 1);
    G.enlist(s, 'y_kappa'); // a spirit waits for one of their places
    expect(list.map(rank)).toEqual(list.map(rank).sort()); expect(new Set(list.map(rank)).size).toBe(3);
    expect(list.length).toBe(MAX); expect(list.filter((w) => rank(w) === 3).length).toBeGreaterThanOrEqual(5);
    for (const w of list.filter((x) => rank(x) === 3)) { const c = structuredClone(s); expect(G.dismiss(c, w.id)).toBe(true); expect(c.exiles[w.id]).toBe(c.turn); expect(G.roster(c, 'blue').length).toBe(MAX); }
  });
  it('somebody who joins in a story waits the same way, and nothing else goes on before the choice', () => {
    const s = crowd(MAX); s.phase = 'player'; const w = G.enlist(s, 'y_tanuki'); expect(w.status).toBe('held');
    expect([G.mustPart(s), G.canAct(s), G.endPlayerTurn(s), s.phase]).toEqual([true, false, false, 'player']);
    G.dismiss(s, G.partingOrder(s)[0].id); expect([w.status, G.mustPart(s), G.canAct(s)]).toEqual(['alive', false, true]);
  });
});

describe('saves from before', () => {
  it('one administrator stays at each place, the ablest; everybody over the thirtieth is asked about, not cut', () => {
    const s = crowd(MAX), extra = structuredClone(G.roster(s, 'blue')[20]); s.phase = 'player';
    const old = JSON.parse(G.serialize(s)) as Omit<GameState, 'exiles'> & { exiles?: unknown }, three = Object.values(old.warriors).filter((w) => w.faction === ('blue' as MajorId) && !w.territory).slice(0, 3);
    for (const w of three) Object.assign(w, { territory: FIELD, role: 'admin' }); three[1].level = 9; old.warriors.more = { ...extra, id: 'more', territory: null };
    delete old.exiles; Object.assign(old, { version: 12 });
    const n = G.deserialize(JSON.stringify(old))!;
    expect([n.version, n.exiles, G.adminsOf(n, FIELD).length]).toEqual([G.SAVE_VERSION, {}, 1]);
    expect(G.adminBlock(G.adminsOf(n, FIELD)[0])).toBe(Math.max(...three.map((w) => G.adminBlock(w)))); for (const w of three) expect(G.usable(n.warriors[w.id])).toBe(true);
    expect([G.roster(n, 'blue').length, G.surplus(n), G.mustPart(n)]).toEqual([MAX + 1, 1, true]);
    G.dismiss(n, 'more'); expect([G.roster(n, 'blue').length, G.mustPart(n)]).toEqual([MAX, false]);
  });
});
