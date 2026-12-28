/** The stars of ill omen, when the player calls the lord of the heavens, the three battles at the end, and the saves from before all that. */
import { describe, expect, it } from 'vitest';
import { PROVISIONAL as P } from '../src/data/config';
import { DUNGEON_SITES } from '../src/data/dungeons';
import { ENCOUNTER } from '../src/data/encounters';
import { FACTIONS, MAJORS } from '../src/data/factions';
import { RANKS } from '../src/data/finale';
import { foeOf } from '../src/data/foes';
import { stepsFrom, TERRITORIES, TERRITORY_IDS } from '../src/data/territories';
import { WARRIORS } from '../src/data/warriors';
import { planMajor, planNeutral } from '../src/engine/ai';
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

describe('stars of ill omen', () => {
  it('fall on a castle or landmark nobody of the player holds; the first on one with a labyrinth', () => {
    for (let seed = 1; seed < 25; seed++) for (const f of MAJORS) {
      const s = game(f, seed); s.progress = 6; const t = G.fallStar(s)!;
      expect(DUNGEON_SITES).toContain(t); expect([s.owner[t], G.guardOf(s, t)!.band]).toEqual(['neutral', 'hoshi2']); expect(s.news).toEqual([{ kind: 'star', of: t }]);
      s.progress = 13; const u = G.fallStar(s)!; expect(u).not.toBe(t); expect([TERRITORIES[u].kind === 'circle', !!TERRITORIES[u].capital]).toEqual([false, false]); expect(G.guardOf(s, u)!.band).toBe('hoshi3'); expect(G.burning(s).length).toBe(2);
      expect(Object.values(s.warriors).filter((w) => w.territory === t).map((w) => w.defId)).toEqual(ENCOUNTER.hoshi2.foes);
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

describe('when the last rival has fallen', () => {
  /** The last seat is stormed and the spoils have been put away. */
  const alone = () => { const s = game(); for (const x of ['red', 'yellow'] as const) give(s, FACTIONS[x].capital!, 'blue'); const seat = FACTIONS.black.capital!; s.owner[TERRITORIES[seat].adjacent[0]] = 'blue'; s.phase = 'player'; s.actions = 2; expect(G.startAttack(s, seat, G.sortiePool(s).slice(0, 3).map((w) => w.id))).toBeTruthy(); settle(s, true); G.closeResult(s, null); return s; };
  it('the player says when the lord of the heavens comes; until then nothing is lost', () => {
    const s = alone(); expect([s.phase, s.finale, G.mayCall(s)]).toEqual(['bossSelect', null, true]); expect(G.beginFinale(s, G.suggestTeams(s))).toBe(false); expect(G.restBeforeFinale(s)).toBe(false);
    const t = G.deserialize(G.serialize(s))!; expect(t).toEqual(s); // it can be put down before it is decided
    G.openFinale(t); expect([t.phase, t.finale?.nights, G.mayCall(t)]).toEqual(['bossSelect', 0, false]); expect(G.uniteFirst(t)).toBe(false); expect(G.beginFinale(t, G.suggestTeams(t))).toBe(true);
  });
  it('the rest of the country can be united first, on the map as always and without hurry', () => {
    const s = alone(); expect(G.uniteFirst(s)).toBe(true); expect([s.phase, s.uniting, s.finale]).toEqual(['player', true, null]); expect(G.uniteFirst(s)).toBe(false);
    const lands = G.territoriesOf(s, 'blue').length; for (let i = 0; i < 3; i++) { s.phase = 'ai'; s.queue = []; G.stepAi(s); expect([s.phase, s.finale]).toEqual(['player', null]); } expect(G.territoriesOf(s, 'blue').length).toBeGreaterThanOrEqual(lands);
    const t = G.targetsOf(s, 'blue').find((x) => G.guardOf(s, x) && G.canAttack(s, x))!; s.actions = 2; s.merchant.wins = -99; expect(G.startAttack(s, t, G.sortiePool(s).slice(0, 3).map((w) => w.id))).toBeTruthy(); settle(s, true); G.closeResult(s, null);
    expect(['player', 'event', 'shop']).toContain(s.phase); s.phase = 'player'; expect(G.deserialize(G.serialize(s))).toEqual(s); // a victory out there does not bring the question back
    expect(G.mayCall(s)).toBe(true); G.openFinale(s); expect([s.phase, !!s.finale]).toEqual(['bossSelect', true]);
  });
  it('holding every single place is told once, and written into the scroll', () => {
    const s = alone(); G.uniteFirst(s); const rest = TERRITORY_IDS.filter((t) => s.owner[t] !== 'blue'); expect(rest.length).toBeGreaterThan(3);
    for (const t of rest.slice(1)) give(s, t, 'blue'); expect([G.united(s), s.news.some((n) => n.kind === 'unite')]).toEqual([false, false]);
    give(s, rest[0], 'blue'); expect(G.united(s)).toBe(true); expect(s.news.filter((n) => n.kind === 'unite').length).toBe(1); expect(s.annals.filter((a) => a.k === 'unite').length).toBe(1);
    G.seeNews(s); expect(s.news).toEqual([]);
  });
  it('is not asked as long as a rival stands', () => { const s = game(); expect(G.mayCall(s)).toBe(false); expect(G.uniteFirst(s)).toBe(false); for (const x of ['red', 'yellow'] as const) give(s, FACTIONS[x].capital!, 'blue'); expect(G.mayCall(s)).toBe(false); });
});

describe('the last battle', () => {
  it('needs everybody once, the best against the lord of the heavens; one can hold a rank, nobody cannot', () => {
    const s = last(), teams = G.suggestTeams(s), all = G.roster(s, 'blue').sort(G.byStrength).map((w) => w.id); expect(teams[2]).toEqual(all.slice(0, 3)); expect(new Set(teams.flat()).size).toBe(teams.flat().length);
    expect(G.beginFinale(s, [teams[2], [], teams[2]])).toBe(false); expect(G.beginFinale(s, [teams[0], teams[1], []])).toBe(false); expect(G.beginFinale(s, [[], ['nobody'], teams[2]])).toBe(false);
    expect(G.beginFinale(s, [[], [], teams[2]])).toBe(false); expect(G.beginFinale(s, [teams[0].slice(0, 1), teams[1], teams[2]])).toBe(true); G.fightFinale(s);
    expect(s.battle!.units.filter((u) => u.side === 'ally').map((u) => u.warriorId)).toEqual(teams[0].slice(0, 1)); expect(s.battle!.units.filter((u) => u.side === 'enemy').map((u) => u.defId)).toEqual(RANKS[0].foes);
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
  it('is only for those who are ready for it', () => {
    const s = game(), [a, b, c] = G.roster(s, 'blue'); for (const w of G.roster(s, 'blue')) w.level = 1; expect(G.heavenFit(s)).toEqual([]);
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
  it('under a torn sky no star falls and nobody gives up their land', () => {
    const s = last(); s.progress = 12; for (const w of G.roster(s, 'blue')) { w.level = 10; w.hp = G.maxHpOf(w); } expect(G.restBeforeFinale(s)).toBe(true); expect([s.stars.length, s.news.length, s.log.some((l) => l.text.includes('戦わずに降った'))]).toEqual([0, 0, false]);
  });
});

describe('older saves', () => {
  const old = (s: GameState) => { const o = JSON.parse(G.serialize(s)); o.version = 18; for (const k of ['stars', 'news', 'finale', 'uniting']) delete o[k]; return o; };
  it('go on without stars that fell before', () => {
    const s = game(); s.progress = 14; s.stageSeen = 3; const n = G.deserialize(JSON.stringify(old(s)))!; expect([n.version, n.stars, n.news, n.finale]).toEqual([G.SAVE_VERSION, [], [], null]);
    n.phase = 'ai'; n.queue = []; G.stepAi(n); expect(n.stars).toEqual([]);
  });
  it('before the last battle they come to the new one', () => {
    const o = old(last()); expect(o.phase).toBe('bossSelect'); const n = G.deserialize(JSON.stringify(o))!; expect(n.finale).toMatchObject({ teams: null, tries: 0 }); expect(G.beginFinale(n, G.suggestTeams(n))).toBe(true);
  });
  it('in the middle of the old one it is fought to its end', () => {
    for (const won of [true, false]) {
      const s = last(); expect(G.beginFinale(s, G.suggestTeams(s))).toBe(true); s.finale!.at = 2; G.fightFinale(s); const o = old(s); for (const u of o.battle.units) delete u.forms;
      const n = G.deserialize(JSON.stringify(o))!; expect(n.finale).toMatchObject({ at: 2, beaten: [true, true] }); settle(n, won); G.closeResult(n, null); expect(n.phase).toBe(won ? 'victory' : 'bossSelect');
    }
  });
});
