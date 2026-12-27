/** What the rival lords are after, the stars of ill omen, the three battles at the end, and the saves from before all that. */
import { describe, expect, it } from 'vitest';
import { AMBITIONS } from '../src/data/ambitions';
import { PROVISIONAL as P } from '../src/data/config';
import { DUNGEON_SITES } from '../src/data/dungeons';
import { ENCOUNTER } from '../src/data/encounters';
import { FACTIONS, MAJORS } from '../src/data/factions';
import { RANKS } from '../src/data/finale';
import { foeOf } from '../src/data/foes';
import { stepsFrom, TERRITORIES, TERRITORY_IDS } from '../src/data/territories';
import { WARRIORS } from '../src/data/warriors';
import { autoBattle, planMajor, planNeutral } from '../src/engine/ai';
import { attemptCapture, canCapture, endTurn } from '../src/engine/battle';
import { doorOpen, enterDungeon, dungeonPool, entryCost, entryRefusal } from '../src/engine/dungeon';
import { siteStatus } from '../src/engine/sites';
import * as G from '../src/engine/strategy';
import type { GameState, MajorId } from '../src/engine/types';

const game = (f: MajorId = 'blue', seed = 5) => { const s = G.newGame(f, seed); s.merchant.wins = -99; for (const w of Object.values(s.warriors)) w.exp = -1e5; return s; };
/** Land changes hands without a battle; whoever stood there is gone. */
const give = (s: GameState, t: string, f: MajorId) => { const g = G.guardOf(s, t); G.conquer(s, t, f); if (g && g.faction !== f) g.territory = null; };
const settle = (s: GameState, won: boolean) => { for (const u of s.battle!.units) if ((u.side === 'enemy') === won) { u.hp = 0; u.state = 'down'; } s.battle!.phase = won ? 'won' : 'lost'; G.finishBattle(s); };
const last = (f: MajorId = 'blue', seed = 5) => { const s = game(f, seed); for (const x of MAJORS) if (x !== f) give(s, FACTIONS[x].capital!, f); G.openFinale(s); return s; };

describe('what the lords are after', () => {
  it('each lord wants something of their own, in places that can be reached and belong to nobody at first', () => {
    const all = MAJORS.flatMap((f) => AMBITIONS[f].places ?? []); expect(new Set(all).size).toBe(all.length);
    for (const f of MAJORS) { const a = AMBITIONS[f]; expect([a.name, a.aim, a.done].every(Boolean)).toBe(true); for (const t of a.places ?? []) expect([TERRITORIES[t].kind === 'circle', !!TERRITORIES[t].capital, game().owner[t]]).toEqual([false, false, 'neutral']); if (a.places) expect(a.places.length).toBeGreaterThan(a.want); }
  });
  it('comes true when enough of the places are held at once, and stays true', () => {
    const s = game(), [a, b, c] = AMBITIONS.yellow.places!;
    give(s, a, 'yellow'); give(s, b, 'yellow'); expect(G.ambitionOf(s, 'yellow')).toMatchObject({ have: 2, want: 3, done: false }); expect(s.news).toEqual([]);
    give(s, a, 'blue'); give(s, c, 'yellow'); expect(G.ambitionOf(s, 'yellow')).toMatchObject({ have: 2, done: false }); // the player holds one of them
    give(s, a, 'yellow'); expect(G.fulfilled(s, 'yellow')).toBe(true); expect(s.news).toEqual([{ kind: 'ambition', of: 'yellow' }]);
    give(s, a, 'blue'); expect(G.ambitionOf(s, 'yellow')).toMatchObject({ have: 3, done: true }); G.seeNews(s); expect(s.news).toEqual([]);
    expect(G.ambitionOf(s, 'blue')).toBeNull(); // the player has none
  });
  it('the red lord counts places of other nations that a named warrior held', () => {
    const s = game(), t = TERRITORIES.kinrei.adjacent.find((x) => s.owner[x] === 'yellow')!, party = () => G.roster(s, 'red').sort(G.byStrength).slice(0, 3), named = G.roster(s, 'yellow').find((w) => G.isNamed(w.defId) && w.territory !== 'kinrei')!;
    for (const w of Object.values(s.warriors)) if (w.territory === t) w.territory = null;
    named.territory = t; named.hp = 1;
    for (let i = 0; i < 40 && s.owner[t] === 'yellow'; i++) autoBattle(s, 'red', t, party());
    expect([s.owner[t], G.ambitionOf(s, 'red')!.have]).toEqual(['red', 1]);
    const free = TERRITORY_IDS.find((x) => s.owner[x] === 'neutral' && G.guardOf(s, x))!; for (let i = 0; i < 40 && s.owner[free] === 'neutral'; i++) autoBattle(s, 'red', free, party());
    expect(G.ambitionOf(s, 'red')!.have).toBe(1); // the wild ones do not count
  });
  it('a lord who has it is harder to beat, and leaves two treasures instead of one', () => {
    const seat = FACTIONS.red.capital!, s = game(), before = G.defenseParty(s, seat)[0], sieges = G.emboldened(s);
    s.ambitions.red = { duels: 3, done: 4 }; const after = G.defenseParty(s, seat)[0];
    expect(after.bulk! / before.bulk!).toBeCloseTo(P.ambitionBulk); expect(after.forms! - before.forms!).toBe(P.ambitionForms); expect([sieges, G.emboldened(s)]).toEqual([0, P.ambitionSieges]);
    give(s, TERRITORIES[seat].adjacent[0], 'blue'); G.startAttack(s, seat, G.reserves(s, 'blue').slice(0, 3).map((w) => w.id)); settle(s, true);
    expect([s.result!.picks, s.result!.relics.length]).toEqual([2, P.treasureChoices + 1]);
    const [a, b, c] = s.result!.relics; G.closeResult(s, null, [a, b, c]); expect([a, b, c].map((x) => s.relics.includes(x))).toEqual([true, true, false]);
  });
  it('only heads for it by land of others, and never takes a step against the player on the way', () => {
    for (let seed = 1; seed < 8; seed++) {
      const s = game('blue', seed), mine = G.territoriesOf(s, 'blue').join(); s.turn = 5;
      for (let i = 0; i < 6; i++) for (const f of ['red', 'yellow', 'black'] as const) { for (const t of G.strideOf(s, f)) expect(s.owner[t]).not.toBe(f); G.quest(s, f, G.roster(s, f).sort(G.byStrength).slice(0, 3)); }
      expect(G.territoriesOf(s, 'blue').join()).toBe(mine);
    }
  });
});

describe('stars of ill omen', () => {
  it('fall on a castle or landmark nobody of the player holds; the first on one with a labyrinth', () => {
    for (let seed = 1; seed < 25; seed++) for (const f of MAJORS) {
      const s = game(f, seed); s.progress = 6; const t = G.fallStar(s)!;
      expect(DUNGEON_SITES).toContain(t); expect([s.owner[t], G.guardOf(s, t)!.band]).toEqual(['neutral', 'hoshi2']); expect(s.news).toEqual([{ kind: 'star', of: t }]);
      s.progress = 13; const u = G.fallStar(s)!; expect(u).not.toBe(t); expect([TERRITORIES[u].kind === 'circle', !!TERRITORIES[u].capital]).toEqual([false, false]); expect(G.guardOf(s, u)!.band).toBe('hoshi3'); expect(G.burning(s).length).toBe(2);
      expect(Object.values(s.warriors).filter((w) => w.territory === t).length).toBe(1);
    }
  });
  it('fall when a stage begins, once each', () => {
    const s = game(); s.progress = 5; s.phase = 'ai'; s.queue = []; G.stepAi(s); expect([G.stageOf(s).id, s.stars.length]).toEqual([2, 1]);
    s.phase = 'ai'; s.queue = []; G.stepAi(s); expect(s.stars.length).toBe(1);
  });
  it('their soldiers stay, nobody else goes near them, and they are never replaced', () => {
    const s = game('blue', 3); s.progress = 13; s.turn = 9; const t = G.fallStar(s)!;
    for (let i = 0; i < 40; i++) { for (const f of ['red', 'yellow', 'black'] as const) expect(planMajor(s, f)?.target).not.toBe(t); const p = planNeutral(s); if (p) expect(p.party[0].territory).not.toBe(t); }
    for (let i = 0; i < 6; i++) { s.phase = 'ai'; s.queue = []; G.stepAi(s); s.phase = 'player'; } expect(G.guardOf(s, t)?.band).toMatch(/^hoshi/);
    for (const e of ['hoshi2', 'hoshi3', 'hoshi4']) for (const id of ENCOUNTER[e].foes) { expect(WARRIORS[id].mob).toBe('heaven'); expect(foeOf(id).moves.length).toBeGreaterThan(1); }
  });
  it('go out when the player takes the place, which opens the labyrinth below', () => {
    const s = game(); s.progress = 6; const t = G.fallStar(s)!; expect(G.dungeonSealed(s, t)).toBe(true);
    give(s, TERRITORIES[t].adjacent[0], 'blue'); s.actions = 2; G.startAttack(s, t, G.reserves(s, 'blue').slice(0, 3).map((w) => w.id)); settle(s, true);
    expect(s.result!.star).toBe(true); expect([G.starAt(s, t), G.burning(s).length, s.stars[0].out]).toEqual([null, 0, s.turn]);
    G.closeResult(s, null); s.phase = 'player'; expect([doorOpen(s, t), siteStatus(s, t), entryCost(s, t)]).toEqual([true, 'open', 0]);
    const w = G.reserves(s, 'blue')[0]; G.assign(s, w.id, t, 'admin'); for (const id of ['c_souhei', 'c_kiba', 'c_samuraidai']) G.enlist(s, id);
    expect(entryRefusal(s, t)).toBeNull(); expect(enterDungeon(s, t, dungeonPool(s, t).slice(0, 3).map((x) => x.id))).toBe(true);
  });
  it('taken by anybody else it burns on', () => { const s = game(); s.progress = 6; const t = G.fallStar(s)!; give(s, t, 'red'); expect(G.burning(s).length).toBe(1); });
});

describe('the last battle', () => {
  it('needs everybody once, the best against the lord of the heavens; foot soldiers fill the gaps', () => {
    const s = last(), teams = G.suggestTeams(s), all = G.roster(s, 'blue').sort(G.byStrength).map((w) => w.id); expect(teams[2]).toEqual(all.slice(0, 3)); expect(new Set(teams.flat()).size).toBe(teams.flat().length);
    expect(G.beginFinale(s, [teams[2], [], teams[2]])).toBe(false); expect(G.beginFinale(s, [teams[0], teams[1], []])).toBe(false); expect(G.beginFinale(s, [[], ['nobody'], teams[2]])).toBe(false);
    expect(G.beginFinale(s, [[], [], teams[2]])).toBe(true); G.fightFinale(s);
    expect(s.battle!.units.filter((u) => u.side === 'ally').map((u) => u.defId)).toEqual(['ashigaru', 'ashigaru', 'ashigaru']); expect(s.battle!.units.filter((u) => u.side === 'enemy').map((u) => u.defId)).toEqual(RANKS[0].foes);
  });
  it('a battle won stays won; a general who wins stands behind the lord of the heavens with the wounds they have', () => {
    const s = last(); G.beginFinale(s, G.suggestTeams(s));
    G.fightFinale(s); settle(s, true); G.closeResult(s, null); expect(s.finale).toMatchObject({ at: 1, beaten: [true, false], joined: [] });
    G.fightFinale(s); s.battle!.units.find((u) => u.defId === 'gachirin')!.hp = 77; settle(s, false); G.closeResult(s, null); expect(s.finale).toMatchObject({ at: 2, joined: [{ defId: 'gachirin', hp: 77 }] });
    const t = G.deserialize(G.serialize(s))!; expect(t.finale).toEqual(s.finale); // it can be put down here
    G.fightFinale(t); expect(t.battle!.reserve).toMatchObject([{ defId: 'gachirin', hp: 77 }]);
    const turn = t.turn, lands = G.territoriesOf(t, 'blue').length; settle(t, false); G.closeResult(t, null);
    expect(t).toMatchObject({ phase: 'bossSelect', turn: turn + 1, finale: { teams: null, at: 0, beaten: [true, false], joined: [], nights: 1 } }); expect(G.territoriesOf(t, 'blue').length).toBe(lands - P.darkFirst); expect(G.openRanks(t)).toEqual([1, 2]);
    expect(G.beginFinale(t, G.suggestTeams(t))).toBe(true); expect([t.finale!.at, t.finale!.teams![0]]).toEqual([1, []]);
  });
  it('whoever waits behind steps in for the fallen, even when nobody else is left', () => {
    const s = last(); G.beginFinale(s, G.suggestTeams(s)); s.finale!.at = 2; s.finale!.joined = [{ defId: 'nichirin', hp: 50 }, { defId: 'gachirin', hp: 60 }]; G.fightFinale(s);
    const b = s.battle!, foes = () => b.units.filter((u) => u.side === 'enemy'); for (const u of b.units) if (u.side === 'ally') { u.maxHp = u.hp = 9999; }
    const tenhei = foes()[1]; tenhei.hp = 0; tenhei.state = 'down'; endTurn(b, s); expect(foes()[1]).toMatchObject({ defId: 'nichirin', state: 'up' }); expect([foes()[1].hp <= 50, b.reserve!.length, !!foes()[1].intent]).toEqual([true, 1, true]);
    expect(canCapture(b, foes()[1])).toBe(false); expect(attemptCapture(b, foes()[1].index, s)).toBeNull();
    for (const u of foes()) { u.status.poison = 0; } foes()[1].hp = 0; foes()[1].state = 'down'; foes()[2].hp = 0; foes()[2].state = 'down'; foes()[0].hp = 1; foes()[0].forms = 0; foes()[0].status.poison = 50; b.reserve = [{ defId: 'gachirin', level: 15, hp: 60 }];
    endTurn(b, s); expect(b.phase).toBe('player'); expect(foes().some((u) => u.defId === 'gachirin' && u.state === 'up')).toBe(true);
  });
  it('every star left gives the lord of the heavens another form and more HP', () => {
    const boss = (n: number) => { const s = last(); s.stars = ['koto', 'taki', 'rai'].slice(0, n).map((site) => ({ site, turn: 3 })); G.beginFinale(s, G.suggestTeams(s)); s.finale!.at = 2; G.fightFinale(s); return s.battle!.units.find((u) => u.defId === 'tenma')!; };
    const base = boss(0); expect(base.forms).toBe(1); for (const n of [1, 2, 3]) { const u = boss(n); expect(u.forms).toBe(1 + n); expect(u.maxHp / base.maxHp).toBeCloseTo(1 + P.starBulk * n, 2); }
    expect(foeOf('tenma').phases!.length).toBe(4);
  });
  it('is announced before the last seat, with a count of those who are ready for it', () => {
    const s = game(), seat = (f: MajorId) => FACTIONS[f].capital!; give(s, seat('red'), 'blue'); expect([seat('yellow'), seat('black'), 'yu'].some((t) => G.lastSeat(s, t))).toBe(false);
    give(s, seat('yellow'), 'blue'); expect([G.lastSeat(s, seat('black')), G.lastSeat(s, 'yu'), G.lastSeat(s, seat('red'))]).toEqual([true, false, false]); expect(G.lastSeat(last(), seat('black'))).toBe(false);
    const [a, b, c] = G.roster(s, 'blue'); for (const w of G.roster(s, 'blue')) w.level = 1; expect(G.heavenFit(s)).toEqual([]);
    for (const w of [a, b, c]) { w.level = P.finaleLevel; w.hp = G.maxHpOf(w); } b.hp = 1; c.level--; expect(G.heavenFit(s)).toEqual([a]);
  });
  it('is evened out between the nations, for everybody in it, and a general who joins stays who they were', () => {
    const hp = (f: MajorId, at: 0 | 1 | 2) => { const s = last(f); G.beginFinale(s, G.suggestTeams(s)); s.finale!.at = at; G.fightFinale(s); return s.battle!.units.filter((u) => u.side === 'enemy').map((u) => u.maxHp); };
    for (const f of MAJORS) for (const at of [0, 1, 2] as const) hp(f, at).forEach((n, i) => expect(n / hp('red', at)[i]).toBeCloseTo((P.finaleAgainst[f] ?? 1) / (P.finaleAgainst.red ?? 1), 1));
    const s = last(); G.beginFinale(s, G.suggestTeams(s)); s.finale!.at = 2; s.finale!.joined = [{ defId: 'gachirin', hp: 60 }]; G.fightFinale(s); expect(s.battle!.reserve).toEqual([{ defId: 'gachirin', hp: 60, level: RANKS[1].level }]);
  });
  it('a turn of rest heals and lets the dark in, from the borders inwards, more every time, until it reaches the seat', () => {
    const s = last(), seat = FACTIONS.blue.capital!, far = stepsFrom([seat]), w = G.roster(s, 'blue')[0]; w.hp = 1; let took = P.darkFirst;
    for (let i = 0; i < 9 && s.phase === 'bossSelect'; i++) {
      const next = G.doomed(s), mine = G.territoriesOf(s, 'blue'), kept = mine.filter((t) => !next.includes(t)); expect(next.length).toBe(Math.min(took, mine.length));
      if (kept.length) { expect(Math.min(...next.map((t) => far[t]))).toBeGreaterThanOrEqual(Math.max(...kept.map((t) => far[t]))); expect(kept).toContain(seat); }
      expect(G.restBeforeFinale(s)).toBe(true); for (const t of next) { expect(s.owner[t]).toBe('neutral'); expect(G.roster(s, 'blue').some((x) => x.territory === t)).toBe(false); }
      took *= P.darkGrowth;
    }
    expect([s.phase, s.owner[seat]]).toEqual(['gameover', 'neutral']); expect(w.hp).toBeGreaterThan(1);
  });
  it('under a torn sky nobody rises and no star falls', () => {
    const s = last(); for (const t of G.restless(s)) s.unrest[t].idle = 99; const n = s.revolts; s.progress = 12; G.restBeforeFinale(s); expect([s.revolts, s.stars.length, s.news.length]).toEqual([n, 0, 0]);
  });
});

describe('older saves', () => {
  const old = (s: GameState) => { const o = JSON.parse(G.serialize(s)); o.version = 18; for (const k of ['ambitions', 'stars', 'news', 'finale']) delete o[k]; return o; };
  it('go on without stars that fell before, and with ambitions that begin now', () => {
    const s = game(); s.progress = 14; s.stageSeen = 3; const n = G.deserialize(JSON.stringify(old(s)))!; expect([n.version, n.ambitions, n.stars, n.news, n.finale]).toEqual([G.SAVE_VERSION, {}, [], [], null]);
    n.phase = 'ai'; n.queue = []; G.stepAi(n); expect(n.stars).toEqual([]);
  });
  it('before the last battle they come to the new one', () => {
    const o = old(last()); expect(o.phase).toBe('bossSelect'); const n = G.deserialize(JSON.stringify(o))!; expect(n.finale).toMatchObject({ teams: null, tries: 0 }); expect(G.beginFinale(n, G.suggestTeams(n))).toBe(true);
  });
  it('in the middle of the old one it is fought to its end', () => {
    for (const won of [true, false]) {
      const s = last(); G.beginFinale(s, [[], [], G.suggestTeams(s)[2]]); s.finale!.at = 2; G.fightFinale(s); const o = old(s); for (const u of o.battle.units) delete u.forms;
      const n = G.deserialize(JSON.stringify(o))!; expect(n.finale).toMatchObject({ at: 2, beaten: [true, true] }); settle(n, won); G.closeResult(n, null); expect(n.phase).toBe(won ? 'victory' : 'bossSelect');
    }
  });
});
