import { describe, expect, it } from 'vitest';
import { PROVISIONAL as P } from '../src/data/config';
import { FACTIONS, MAJORS } from '../src/data/factions';
import { DUNGEONS } from '../src/data/dungeons';
import { SITE_EVENTS } from '../src/data/sites';
import { GROUND_IDS, RECRUIT_RULES } from '../src/data/recruits';
import { TERRITORIES, TERRITORY_IDS } from '../src/data/territories';
import { FOLK_IDS, RECRUIT_IDS, ROSTER_IDS, WARRIORS } from '../src/data/warriors';
import * as G from '../src/engine/strategy';
import type { GameState, Ground, MajorId, Phase } from '../src/engine/types';

const game = (seed = 5) => { const s = G.newGame('blue', seed); s.money = 50000; return s; };
/** The same with all the open country in hand and well developed, except n19: everybody answers the call. */
const vast = (seed = 5, f: MajorId = 'blue') => { const s = G.newGame(f, seed); s.money = 50000; for (const t of G.territoriesOf(s, 'neutral')) if (t !== 'n19') { G.conquer(s, t, f); } for (const t of G.territoriesOf(s, f)) s.built[t] = 3; return s; };
const power = (defId: string) => G.unitPower({ warriorId: null, defId, level: 1 });
const kinds = (s: GameState, id: string) => G.roster(s, 'blue').filter((w) => w.defId === id).length;

describe('recruiting', () => {
  it('answers the call of its own nation only: rivals’ people are never for hire, those without a nation always', () => {
    const homes = new Set(RECRUIT_IDS.map((id) => WARRIORS[id].home).filter(Boolean)); expect([...homes].sort()).toEqual(['black', 'blue', 'red', 'yellow']);
    for (const f of MAJORS) {
      const s = vast(5, f), list = G.recruitsOf(f);
      expect(list.length).toBeGreaterThanOrEqual(20); expect(list.filter((id) => WARRIORS[id].home === f).length).toBeGreaterThanOrEqual(3);
      for (const id of RECRUIT_IDS) {
        const h = WARRIORS[id].home, rival = !!h && h !== f;
        if (G.ownsKind(s, id)) continue; // one of them serves from the start
        expect(list.includes(id), `${f} ${id}`).toBe(!rival); expect(!!G.recruit(structuredClone(s), id), `${f} ${id}`).toBe(!rival);
      }
      for (const m of MAJORS) if (m !== f) for (const id of list) expect(WARRIORS[id].name + WARRIORS[id].title).not.toContain(FACTIONS[m].name);
    }
  });
  it('offers ordinary people only: 野武士, 浪人, 町人, soldiers of each nation, common generals', () => {
    const names = RECRUIT_IDS.map((id) => WARRIORS[id].name);
    expect(names).toEqual(expect.arrayContaining(['野武士', '浪人', '町人', '赤ノ国の武士', '青ノ国の武士', '黄ノ国の武士', '侍大将']));
    expect(new Set(names).size).toBe(names.length);
    for (const id of RECRUIT_IDS) expect(ROSTER_IDS).not.toContain(id);
    const s = game(); G.conquer(s, 'hinomiya', 'blue'); // the named warriors of a fallen nation are not for sale either
    for (const id of [...ROSTER_IDS, 'tenma', 'kooni', 'nobody']) expect(G.recruit(s, id), id).toBeNull();
    expect(s.money).toBe(50000);
  });
  it('ordinary people are weaker than named warriors and cannot be captured', () => {
    const named = ROSTER_IDS.map(power).sort((a, b) => a - b), median = named[named.length >> 1];
    for (const id of RECRUIT_IDS) { expect(power(id), id).toBeLessThan(median); expect(WARRIORS[id].capturable).toBe(false); }
    const avg = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
    expect(avg(RECRUIT_IDS.map(power))).toBeLessThan(avg(named) * 0.65);
  });
  it('the price follows ability, and is taken exactly once', () => {
    const s = vast(), price = (id: string) => G.recruitPrice(s, id);
    for (const a of RECRUIT_IDS) for (const b of RECRUIT_IDS) {
      if (power(a) > power(b) && WARRIORS[a].worth >= WARRIORS[b].worth && WARRIORS[a].income >= WARRIORS[b].income) expect(price(a), `${a} ${b}`).toBeGreaterThanOrEqual(price(b));
    }
    expect(price('c_samuraidai')).toBeGreaterThan(price('c_rounin')); expect(price('c_rounin')).toBeGreaterThan(price('c_chounin'));
    s.money = price('c_rounin') - 1; expect(G.recruit(s, 'c_rounin')).toBeNull();
    s.money++; const w = G.recruit(s, 'c_rounin')!;
    expect([s.money, w.faction, w.status, w.territory]).toEqual([0, 'blue', 'alive', null]);
    expect(G.forecast(s).salary).toBe(G.forecast(vast()).salary + WARRIORS.c_rounin.salary);
  });
  it('allows one of each kind; different kinds do not block each other', () => {
    const s = vast(); s.owner.n39 = 'neutral'; Object.values(G.newGame('blue', 5).warriors).filter((w) => w.defId === 'nobushi').slice(0, 1).forEach((w) => { s.warriors[w.id] = w; });
    expect(G.recruit(s, 'nobushi')).not.toBeNull();
    const money = s.money;
    expect(G.recruit(s, 'nobushi')).toBeNull();
    expect(s.money).toBe(money);
    expect(G.recruit(s, 'c_rounin')).not.toBeNull();
    expect([kinds(s, 'nobushi'), kinds(s, 'c_rounin')]).toEqual([1, 1]);
    // Enemies of the same kind elsewhere on the map do not count as owned.
    expect(Object.values(s.warriors).filter((w) => w.defId === 'nobushi' && w.faction === 'neutral').length).toBeGreaterThan(0);
  });
  it('a kind can be hired again after a death in battle or any other loss, also after reloading', () => {
    let s = vast();
    const party = ['c_rounin', 'c_ao', 'c_kiba'].map((id) => G.recruit(s, id)!.id);
    let died: string | undefined;
    for (let i = 0; i < 80 && !died; i++) { // lose battles until one of them falls for good
      s.phase = 'player'; s.actions = 2;
      expect(G.startAttack(s, 'n19', party)).not.toBeNull();
      s.battle!.units.filter((u) => u.side === 'ally').forEach((u) => { u.state = 'down'; u.hp = 0; });
      s.battle!.phase = 'lost';
      died = G.finishBattle(s)!.dead.find((id) => party.includes(id)); G.closeResult(s, null);
    }
    const kind = s.warriors[died!].defId;
    s = G.deserialize(G.serialize(s))!;
    expect(kinds(s, kind)).toBe(0);
    expect(G.recruit(s, kind)).not.toBeNull();
    expect(G.recruit(s, kind)).toBeNull();
    const other = G.recruit(s, 'c_souhei')!; other.faction = 'red'; other.status = 'captured';
    expect(G.recruit(s, 'c_souhei')).not.toBeNull();
  });
  it('is open at every point of a running campaign, and the hired hand can serve at once', () => {
    const phases: Phase[] = ['player', 'event', 'shop', 'ai', 'defenseSelect', 'battle', 'result', 'bossSelect'];
    const s = vast();
    phases.forEach((p, i) => { s.phase = p; expect(G.recruit(s, G.recruitsOf('blue')[i + 1]), p).not.toBeNull(); expect(s.phase).toBe(p); });
    s.phase = 'player';
    const w = G.recruit(s, 'c_samuraidai')!;
    expect(G.assign(s, w.id, 'n5')).toBe(true); expect(G.guardOf(s, 'n5')).toBe(w);
    G.assign(s, w.id, null);
    expect(G.startAttack(s, 'n19', [w.id, ...G.reserves(s, 'blue').filter((x) => x !== w).slice(0, 2).map((x) => x.id)])).not.toBeNull();
    s.phase = 'gameover'; expect(G.recruit(s, 'c_chounin')).toBeNull();
  });
  it('hiring in the middle of a battle touches nothing there but the purse', () => {
    const s = vast(); G.startAttack(s, 'n19', G.reserves(s, 'blue').slice(0, 3).map((w) => w.id));
    const before = JSON.parse(JSON.stringify(s.battle)) as typeof s.battle, price = G.recruitPrice(s, 'c_souhei');
    const w = G.recruit(s, 'c_souhei')!;
    expect(s.battle).toEqual({ ...before, purse: before!.purse - price });
    s.battle!.units.filter((u) => u.side === 'enemy').forEach((u) => { u.state = 'down'; u.hp = 0; }); s.battle!.phase = 'won';
    G.finishBattle(s); expect(G.usable(s.warriors[w.id])).toBe(true);
  });
  it('the same gold is never spent twice: neither on a hire after it went into a battle, nor in the battle after a hire', () => {
    const s = vast(); G.startAttack(s, 'n19', G.reserves(s, 'blue').slice(0, 3).map((w) => w.id)); const b = s.battle!, price = G.recruitPrice(s, 'c_souhei');
    s.money = b.purse = price + 50; b.gold = -100; expect([G.goldAtHand(s), G.recruitRefusal(s, 'c_souhei'), G.recruit(s, 'c_souhei')]).toEqual([price - 50, 'money', null]);
    b.gold = 400; expect(G.goldAtHand(s)).toBe(price + 50); // won in the battle, but not paid out yet
    b.gold = -50; expect(G.recruit(s, 'c_souhei')).toBeTruthy(); expect([s.money, b.purse, b.purse + b.gold]).toEqual([50, 50, 0]);
    b.units.filter((u) => u.side === 'enemy').forEach((u) => { u.state = 'down'; u.hp = 0; }); b.phase = 'won'; G.finishBattle(s); expect(s.money).toBeGreaterThanOrEqual(0);
  });
  it('named warriors without a lord settle on neutral land, where they can be captured', () => {
    const s = game(); G.conquer(s, 'hinomiya', 'blue');
    const lost = Object.values(s.warriors).filter((w) => w.status === 'ronin').map((w) => w.id);
    expect(lost.length).toBeGreaterThan(7);
    for (let i = 0; i < 60; i++) G.settleWanderers(s);
    for (const id of lost) {
      const w = s.warriors[id];
      expect([w.status, w.faction, s.owner[w.territory!], WARRIORS[id].capturable]).toEqual(['alive', 'neutral', 'neutral', true]);
      expect(G.guardOf(s, w.territory!)).toBe(w);
    }
  });
});

describe('who answers the call', () => {
  const START = ['ashigaru', 'c_chounin', 'c_nouhei'];
  /** Owns exactly these places and nothing else. */
  const holding = (lands: string[], built: Record<string, number> = {}) => { const s = game(); for (const t of TERRITORY_IDS) if (s.owner[t] === 'blue') s.owner[t] = 'neutral'; for (const t of lands) s.owner[t] = 'blue'; s.built = built; return s; };
  const lands = (...g: Ground[]) => TERRITORY_IDS.filter((t) => g.every((x) => TERRITORIES[t].grounds.includes(x)));
  it('townspeople, foot soldiers and peasants from the first day, wherever the nation lies; nobody else', () => {
    for (const f of MAJORS) { const s = G.newGame(f, 3); expect(G.openHands(s).sort(), f).toEqual(START); for (const id of G.recruitsOf(f)) if (!START.includes(id)) { s.money = 1e6; expect(G.recruitRefusal(s, id)).toMatch(/locked|owned/); expect(G.recruit(s, id)).toBeNull(); } }
    expect(G.openHands(holding([])).sort()).toEqual(START);
  });
  it('one table says when, for every human for hire and for nobody else', () => {
    expect(Object.keys(RECRUIT_RULES).sort()).toEqual([...RECRUIT_IDS].sort());
    for (const [id, r] of Object.entries(RECRUIT_RULES)) { // every condition can be met by the map there is, and is told apart by what it asks for
      expect(r.from === 'start', id).toBe(r.ways.length === 0);
      for (const way of r.ways) for (const n of way) { if ('places' in n) expect(n.places.every((t) => TERRITORIES[t])).toBe(true); else { const l = lands(...n.on).length; expect('count' in n ? l : l * 3, id).toBeGreaterThanOrEqual('count' in n ? n.count : n.built); } }
    }
    for (const t of TERRITORY_IDS) expect(TERRITORIES[t].grounds.length, t).toBeGreaterThan(0);
    for (const g of GROUND_IDS) expect(lands(g).length, g).toBeGreaterThanOrEqual(8);
    expect(TERRITORY_IDS.every((t) => TERRITORIES[t].grounds.includes('road') === (TERRITORIES[t].owner === 'neutral' && TERRITORIES[t].kind === 'circle'))).toBe(true);
  });
  it('what is owned, how much of it and how far it is developed each open their own doors', () => {
    const open = (l: string[], b?: Record<string, number>) => G.openHands(holding(l, b)), town = lands('town'), castle = lands('castle');
    expect(open(town.slice(0, 3))).not.toContain('c_shounin'); expect(open(town.slice(0, 4))).toContain('c_shounin'); // many towns
    expect(open([town[0]])).not.toContain('c_shounin'); expect(open([town[0]], { [town[0]]: 1 })).toContain('c_shounin'); // or a developed one
    expect(open(town.slice(0, 2), { [town[0]]: 1, [town[1]]: 1 })).toEqual(expect.arrayContaining(['c_funanori', 'c_karuwaza', 'c_shounin', 'c_kaji'])); // sailors, acrobats, merchants, craftsmen: the steps of all towns together
    for (const g of GROUND_IDS) { const [t] = lands(g).filter((x) => !TERRITORIES[x].capital), more = open([t], { [t]: 3 }).filter((id) => !open([t]).includes(id)); expect(more.some((id) => RECRUIT_RULES[id].from === g), g).toBe(true); } // every kind of land has somebody who comes for its development alone
    expect(open([castle[0]])).not.toContain('c_ao'); expect(open([castle[0]], { [castle[0]]: 1 })).toContain('c_ao');
    expect(open(castle.slice(0, 2))).toEqual(expect.arrayContaining(['c_ao', 'c_jizamurai', 'c_yumi'])); expect(open(castle.slice(0, 2))).not.toContain('c_kiba');
    expect(open(castle.slice(0, 4))).not.toContain('c_samuraidai'); // the highest need castles and development
    expect(open(castle.slice(0, 4), Object.fromEntries(castle.slice(0, 3).map((t) => [t, 1])))).toEqual(expect.arrayContaining(['c_samuraidai', 'c_ashigarudai', 'c_kiba']));
    expect(open(lands('road').slice(0, 1))).toContain('c_tabibito'); expect(open(lands('road'))).toEqual(expect.arrayContaining(['c_kusuri', 'c_hikyaku', 'c_biwa', 'c_tosei']));
    const barren = lands('road', 'waste'); expect(open(barren.slice(0, 3))).toEqual(expect.arrayContaining(['nobushi', 'c_rounin', 'c_burai'])); expect(open(lands('waste').filter((t) => !barren.includes(t)).slice(0, 2))).not.toContain('c_rounin'); // it takes a road that leads through barren land
    expect(open(lands('wild').slice(0, 3))).toEqual(expect.arrayContaining(['c_ryoushi', 'c_annai'])); expect(open(lands('water').slice(0, 4))).toEqual(expect.arrayContaining(['c_gyofu', 'c_sendou', 'c_suigun']));
    expect(open(['n11', 'na'])).toContain('c_souhei'); expect(open(['n11'])).not.toContain('c_souhei'); // two places that belong together
  });
  it('losing the land closes the door again, but nobody who serves leaves; taking and building tell who has come', () => {
    const s = game(), t = lands('road').find((x) => G.targetsOf(s, 'blue').includes(x))!;
    const r = G.conquer(s, t, 'blue'); expect(r.hands).toContain('c_tabibito'); expect(s.log.some((l) => l.text.includes('旅人'))).toBe(true);
    const w = G.recruit(s, 'c_tabibito')!; s.owner[t] = 'red';
    expect(G.handOpen(s, 'c_tabibito')).toBe(false); expect([G.usable(w), w.faction]).toEqual([true, 'blue']);
    G.dismiss(s, w.id); expect(G.recruit(s, 'c_tabibito')).toBeNull();
    expect(G.handOpen(s, 'c_ao')).toBe(false); G.assign(s, G.reserves(s, 'blue')[0].id, 'aomine', 'admin'); for (let i = 0; i < P.buildTurns[0]; i++) { expect(G.handOpen(s, 'c_ao')).toBe(false); G.develop(s); } expect(G.handOpen(s, 'c_ao')).toBe(true); expect(s.log.some((l) => l.text.includes(WARRIORS.c_ao.name))).toBe(true);
  });
  it('is never a spirit: those join in stories and labyrinths, each of them somewhere', () => {
    const spirits = FOLK_IDS.filter((id) => WARRIORS[id].yokai), told = JSON.stringify([SITE_EVENTS, DUNGEONS]); expect(spirits.length).toBeGreaterThanOrEqual(5);
    for (const f of MAJORS) { const s = vast(5, f); s.money = 1e6; for (const id of spirits) { expect(G.recruitsOf(f)).not.toContain(id); expect(G.openHands(s)).not.toContain(id); expect(G.recruit(s, id)).toBeNull(); } }
    for (const id of G.recruitsOf('blue')) expect([WARRIORS[id].yokai, WARRIORS[id].mob === 'yokai'], id).toEqual([undefined, false]);
    for (const id of spirits) expect(told, id).toContain(`{"t":"join","id":"${id}"}`);
  });
});
