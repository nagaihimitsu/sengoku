import { describe, expect, it } from 'vitest';
import { FORTIFIED, LORDS, STAGES } from '../src/data/campaign';
import { CONFIRMED, PROVISIONAL as P } from '../src/data/config';
import { FACTIONS, MAJORS } from '../src/data/factions';
import { TERRITORIES, TERRITORY_IDS } from '../src/data/territories';
import { WARRIORS } from '../src/data/warriors';
import * as G from '../src/engine/strategy';
import type { GameState, WarriorState } from '../src/engine/types';
import { govern } from './helpers';

/** Defence, administration and the undeployed; what administrators do for a place and what becomes of them; how rivals fortify theirs. */
const SEAT = 'aomine', FIELD = 'n4'; // the seat of the blue nation, and an ordinary place of theirs beside it
const game = (seed = 11) => G.newGame('blue', seed);
const free = (s: GameState, n: number) => G.reserves(s, 'blue').slice(0, n).map((w) => w.id);
const foe = (s: GameState) => G.targetsOf(s, 'blue').find((x) => G.guardOf(s, x))!;
/** An attack on a place of the player that has a defender. */
const under = (s: GameState, t = SEAT) => { s.phase = 'defenseSelect'; s.pending = { attacker: 'red', territory: t, party: ['akane', 'tsubame', 'rasetsu'] }; for (const id of s.pending.party) Object.assign(s.warriors[id], { status: 'alive', territory: null }); return s; };
const end = (s: GameState, won: boolean) => { for (const u of s.battle!.units) if ((u.side === 'enemy') === won) { u.state = 'down'; u.hp = 0; } s.battle!.phase = won ? 'won' : 'lost'; return G.finishBattle(s)!; };
/** Red, whose land reaches up to the place, marches on it: the dice are chosen on a copy so that it wants this place and no other. */
function raid(s: GameState, t: string) {
  for (const a of TERRITORIES[t].adjacent) if (s.owner[a] === 'neutral') s.owner[a] = 'red';
  Object.assign(s, { turn: 9, settled: 'red', phase: 'ai', queue: ['red'] }); s.idle.red = 99;
  for (let i = 0; i < 90; i++) { s.rng = (s.rng + 7919) | 0; if (G.stepAi(structuredClone(s))!.territory === t) return G.stepAi(s)!; }
  throw new Error('red never came');
}

describe('three deployments', () => {
  it('are told apart, and defence and administration are kept apart', () => {
    const s = game(), [a, b] = G.reserves(s, 'blue'), old = G.guardOf(s, FIELD)!;
    expect(G.deploymentOf(a)).toBe('undeployed');
    expect(G.assign(s, a.id, FIELD)).toBe(true);
    expect([G.deploymentOf(a), G.guardOf(s, FIELD), G.deploymentOf(old)]).toEqual(['defense', a, 'undeployed']); // one post of defence, whose holder is relieved
    expect(G.assign(s, b.id, FIELD, 'admin')).toBe(true);
    expect([G.guardOf(s, FIELD), G.adminsOf(s, FIELD)]).toEqual([a, [b]]); // an administrator relieves nobody
  });
  it('there is one administrator a place: another one is refused until the first has left', () => {
    const s = game(), [a, b, c] = G.reserves(s, 'blue'); G.assign(s, a.id, FIELD); G.assign(s, b.id, FIELD, 'admin'); expect(CONFIRMED.adminSeats).toBe(1);
    for (const w of [a, c]) { const was = [w.territory, w.role]; expect(G.canGovern(s, w, FIELD)).toBe(false); expect(G.assign(s, w.id, FIELD, 'admin')).toBe(false); expect([w.territory, w.role]).toEqual(was); } // not even the defender of the same place
    expect(G.adminsOf(s, FIELD)).toEqual([b]);
    expect(G.assign(s, c.id, SEAT, 'admin')).toBe(true); expect(G.assign(s, c.id, FIELD, 'admin')).toBe(false); expect([c.territory, c.role]).toEqual([SEAT, 'admin']); // elsewhere is another seat
    G.assign(s, b.id, null);
    expect(G.assign(s, a.id, FIELD, 'admin')).toBe(true); // the same person changes sides, and is never both
    expect([G.guardOf(s, FIELD), G.adminsOf(s, FIELD)]).toEqual([null, [a]]);
    expect(G.assign(s, b.id, 'n19', 'admin')).toBe(false); expect(G.deploymentOf(b)).toBe('undeployed'); // not the player's land
  });
  it('neither defenders nor administrators can be sent on a sortie, not even next door; the undeployed can', () => {
    for (const role of ['defense', 'admin'] as const) for (const t of G.territoriesOf(game(), 'blue')) {
      const s = game(), w = G.reserves(s, 'blue')[0], target = foe(s);
      G.assign(s, w.id, t, role);
      expect(G.sortiePool(s)).not.toContain(w);
      expect(G.startAttack(s, target, [w.id, ...free(s, 2)])).toBeNull();
      expect([s.actions, s.battle, w.territory, w.role]).toEqual([2, null, t, role]); // refused without a trace
      G.assign(s, w.id, null);
      expect(G.sortiePool(s)).toContain(w);
      expect(G.startAttack(s, target, [w.id, ...free(s, 3).filter((id) => id !== w.id).slice(0, 2)])).not.toBeNull();
    }
  });
  it('nobody marches when nobody is free', () => {
    const s = game(), lands = G.territoriesOf(s, 'blue');
    G.reserves(s, 'blue').forEach((w, i) => expect(G.assign(s, w.id, lands[i], 'admin')).toBe(true));
    expect(G.sortiePool(s)).toEqual([]);
    expect(G.startAttack(s, foe(s), [])).toBeNull(); expect([s.battle, s.actions]).toEqual([null, 2]);
  });
  it('restore no HP, in whatever order they are changed; only the end of a turn does, as before', () => {
    const s = game(), w = G.reserves(s, 'blue')[0]; w.hp = 7;
    for (const role of ['defense', 'admin', 'admin', 'defense'] as const) for (const t of [SEAT, null, FIELD, SEAT]) { G.assign(s, w.id, t, role); expect(w.hp).toBe(7); }
    const twin = JSON.parse(JSON.stringify(w)) as WarriorState; G.assign(s, w.id, FIELD, 'admin'); s.warriors.twin = { ...twin, id: 'twin', territory: null };
    s.actions = 0; G.recover(s); expect(w.hp).toBe(7 + G.recoveryOf(w, s)); expect(s.warriors.twin.hp).toBe(w.hp); // the same at a post as without one
  });
  it('survive saving; a save from before puts everybody stationed on the defence, also those on a sortie', () => {
    const s = game(), w = govern(s, SEAT);
    expect(G.deserialize(G.serialize(s))).toEqual(s);
    const old = JSON.parse(G.serialize(s)), gone = Object.values(old.warriors as Record<string, WarriorState>).find((x) => x.territory === FIELD)!;
    old.version = 11; gone.territory = null; old.posts = { [gone.id]: FIELD }; for (const x of Object.values(old.warriors) as Array<Partial<WarriorState>>) delete x.role;
    old.warriors[w.id].territory = null; old.result = { returned: [], vacated: [], exp: [], dead: [], captured: [], lostCaptured: [], cards: [], curses: [], relics: [], items: [] };
    const n = G.deserialize(JSON.stringify(old))!;
    expect([n.version, G.guardOf(n, FIELD)?.id, G.guardOf(n, SEAT)?.defId, 'posts' in n, n.result!.admins]).toEqual([G.SAVE_VERSION, gone.id, 'kaidou', false, []]);
    expect(Object.values(n.warriors).every((x) => x.role === 'defense' || (x.role === 'escort' && x.faction !== n.player))).toBe(true);
  });
});

describe('a place of the player under attack', () => {
  it('is always commanded by its own defender, whoever comes to help', () => {
    for (const f of MAJORS) for (const t of G.territoriesOf(G.newGame(f, 11), f)) {
      const s = G.newGame(f, 11), g = G.guardOf(s, t)!; s.phase = 'defenseSelect'; s.pending = { attacker: MAJORS.find((x) => x !== f)!, territory: t, party: [] };
      const help = G.reinforcements(s, t); for (const w of help) w.level = 9; // stronger than the commander, and still only helpers
      expect(G.startDefense(s, [...help.slice(0, 1), g].map((w) => w.id))).toBeNull(); // the commander is not among those chosen
      expect(G.startDefense(s, help.slice(0, 2).map((w) => w.id))).not.toBeNull();
      const us = s.battle!.units.filter((u) => u.side === 'ally');
      expect(us.map((u) => u.leader)).toEqual([true, false, false].slice(0, 1 + help.length)); expect(us[0].warriorId).toBe(g.id);
      expect(us.slice(1, 1 + Math.min(2, help.length)).map((u) => u.warriorId)).toEqual(help.slice(0, 2).map((w) => w.id));
    }
  });
  it('is helped by defenders from right beside it, and by nobody else', () => {
    const s = under(game()), near = TERRITORIES[SEAT].adjacent.filter((a) => s.owner[a] === 'blue');
    expect(G.reinforcements(s, SEAT).map((w) => w.territory).sort()).toEqual(near.filter((a) => G.guardOf(s, a)).sort());
    s.phase = 'player';
    const [spare, there, beside] = G.reserves(s, 'blue'); G.assign(s, there.id, SEAT, 'admin'); G.assign(s, beside.id, near[0], 'admin');
    under(s);
    const helper = G.reinforcements(s, SEAT)[0];
    for (const w of [spare, there, beside]) { expect(G.reinforcements(s, SEAT)).not.toContain(w); expect(G.startDefense(s, [helper.id, w.id])).toBeNull(); expect(G.defenseParty(s, SEAT).map((u) => u.warriorId)).not.toContain(w.id); }
    expect(s.battle).toBeNull();
  });
  it('gives every defender the block its administrator adds: more for talent and for experience', () => {
    const walls = (n: number, m?: (w: WarriorState) => void) => {
      const s = game(); for (let i = 0; i < n; i++) { const w = govern(s, SEAT); m?.(w); }
      const sum = G.adminsOf(s, SEAT).reduce((x, w) => x + G.adminBlock(w), 0), expected = P.homeBlock + sum;
      expect(G.wallsOf(s, SEAT)).toBe(expected);
      under(s); G.startDefense(s, G.reinforcements(s, SEAT).slice(0, 2).map((w) => w.id));
      expect(s.battle!.land.ally.startBlock).toBeGreaterThanOrEqual(expected);
      for (const u of s.battle!.units.slice(0, 3)) expect(u.block).toBeGreaterThanOrEqual(expected);
      expect(s.battle!.units.some((u) => G.adminsOf(s, SEAT).some((w) => w.id === u.warriorId))).toBe(false); // they do not fight
      return s.battle!.units[1].block;
    };
    const [none, one] = [0, 1].map((n) => walls(n)); expect(one).toBeGreaterThanOrEqual(none + 4);
    expect(walls(1, (w) => { w.level = 9; })).toBeGreaterThan(one);
    const by = (income: (n: number) => boolean) => G.adminBlock({ defId: Object.values(WARRIORS).find((d) => d.capturable && income(d.income))!.id, level: 1 }); expect(by((n) => n >= 140)).toBeGreaterThan(by((n) => n > 0 && n <= 70));
    for (const d of Object.values(WARRIORS)) expect(G.adminBlock({ defId: d.id, level: 12 })).toBeLessThanOrEqual(15); // a help, not a wall that nobody gets over
  });
  it('only the place they govern profits', () => { const s = game(), was = G.wallsOf(s, FIELD); govern(s, SEAT); expect(G.wallsOf(s, FIELD)).toBe(was); });
});

describe('administrators when their place falls', () => {
  /** What became of the administrators over many campaigns. */
  const fates = (fall: (seed: number) => { s: GameState; admins: WarriorState[]; dead: string[]; captured: string[] }) => {
    const n = { dead: 0, captured: 0, away: 0 };
    for (let seed = 1; seed <= 120; seed++) {
      const { s, admins, dead, captured } = fall(seed);
      for (const w of admins) {
        if (dead.includes(w.id)) { n.dead++; expect(w.status).toBe('dead'); } else if (captured.includes(w.id)) { n.captured++; expect([w.status, w.faction]).toEqual(['captured', 'red']); } else { n.away++; expect([w.status, w.faction, w.hp]).toEqual(['alive', 'blue', G.maxHpOf(w)]); expect(G.deploymentOf(w)).toBe('undeployed'); }
        expect(G.adminsOf(s, FIELD)).toEqual([]);
      }
    }
    return n;
  };
  const spread = (n: { dead: number; captured: number; away: number }) => {
    const all = n.dead + n.captured + n.away; expect(all).toBe(120);
    expect(n.captured / all).toBeGreaterThan(P.enemyCaptureChance - 0.14); expect(n.captured / all).toBeLessThan(P.enemyCaptureChance + 0.14); // the chances of the battlefield
    expect(n.dead).toBeGreaterThan(0); expect(n.dead / all).toBeLessThan(P.deathChance + 0.1); expect(n.away).toBeGreaterThan(all / 3);
  };
  const named = (s: GameState) => { const w = G.reserves(s, 'blue').find((x) => WARRIORS[x.defId].capturable)!; G.assign(s, w.id, FIELD, 'admin'); return [w]; };
  it('without a defender there is no battle: the enemy walks in, and they are captured, killed or get away', () => {
    let told = 0;
    spread(fates((seed) => {
      const s = game(seed), admins = named(s); G.assign(s, G.guardOf(s, FIELD)!.id, null);
      const near = G.reinforcements(s, FIELD); expect(near.length).toBeGreaterThan(0); // neighbours are at hand, and none of them is made commander
      const r = raid(s, FIELD);
      expect([r.territory, r.conquered, s.owner[FIELD], s.battle, s.pending]).toEqual([FIELD, true, 'red', null, null]);
      expect(s.phase).toBe('result'); told++;
      const res = s.result!; expect([res.fought, res.won, res.kind, res.attacker, res.admins]).toEqual([false, false, 'defense', 'red', admins.map((w) => w.id)]);
      expect(res.cards.length + res.items.length + res.relics.length).toBe(0);
      G.closeResult(s, null); expect([s.phase, s.shop, s.result]).toEqual(['ai', null, null]); // and the rivals go on
      return { s, admins, dead: res.dead, captured: res.lostCaptured };
    }));
    expect(told).toBe(120);
  });
  it('a lost defence has the same consequences for them, whatever became of the defenders', () => {
    spread(fates((seed) => {
      const s = under(game(seed), FIELD); s.phase = 'player'; const admins = named(s); under(s, FIELD);
      const guard = G.guardOf(s, FIELD)!;
      G.startDefense(s, G.reinforcements(s, FIELD).slice(0, 2).map((w) => w.id));
      const res = end(s, false);
      expect([res.ownerChanged, s.owner[FIELD], res.admins]).toEqual([true, 'red', admins.map((w) => w.id)]);
      expect(guard.territory).toBeNull();
      return { s, admins, dead: res.dead, captured: res.lostCaptured };
    }));
  });
  it('a defence that holds costs them nothing, and they stay where they are', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const s = game(seed), admins = named(s); under(s, FIELD);
      G.startDefense(s, G.reinforcements(s, FIELD).slice(0, 2).map((w) => w.id));
      const res = end(s, true); expect([res.admins, res.lostCaptured, G.adminsOf(s, FIELD)]).toEqual([[], [], admins]);
    }
  });
  it('charms against death protect them as they do on the battlefield', () => {
    let captured = 0;
    for (let seed = 1; seed <= 60; seed++) { const s = game(seed); s.relics = ['maekake']; const r = (named(s), G.conquer(s, FIELD, 'red')); expect(r.dead).toEqual([]); captured += r.captured.length; }
    expect(captured).toBeGreaterThan(0);
  });
  it('the seat of the nation without a defender is still the end', () => {
    const s = game(); G.assign(s, G.guardOf(s, SEAT)!.id, null); govern(s, SEAT); s.owner[TERRITORIES[SEAT].adjacent[0]] = 'blue';
    G.conquer(s, SEAT, 'red'); expect(G.playerLost(s)).toBe(true);
  });
});

describe('places of the rivals', () => {
  const at = (stage: number, player: 'blue' | 'red' = 'blue') => { const s = G.newGame(player, 11); s.progress = STAGES[stage - 1].from; return s; };
  it('castles and landmarks always have a defensive bonus, whoever holds them, and it grows with every stage; that of a seat grows with the seats taken instead', () => {
    for (const t of TERRITORY_IDS.filter((x) => TERRITORIES[x].kind !== 'circle')) {
      const f = STAGES.map((st) => { const s = at(st.id, t === SEAT ? 'red' : 'blue'); return G.fortOf(s, t); });
      expect(f[0], t).toBeGreaterThan(0); if (G.seatOf(at(1, t === SEAT ? 'red' : 'blue'), t)) { expect(f, t).toEqual(STAGES.map(() => LORDS[0].fort)); continue; }
      f.slice(1).forEach((n, i) => expect(n, t).toBeGreaterThan(f[i]));
    }
  });
  it('ordinary ones start without and gain one here and there as the war goes on; none is as strong as a castle or landmark', () => {
    const land = TERRITORY_IDS.filter((t) => TERRITORIES[t].kind === 'circle'), count = (progress: number) => { const s = game(); for (const t of land) s.owner[t] = 'red'; s.progress = progress; return land.map((t) => G.fortOf(s, t)); };
    expect(count(0).every((n) => n === 0)).toBe(true);
    let before = count(0);
    for (let p = 1; p <= FORTIFIED.to; p++) { const now = count(p); now.forEach((n, i) => expect(n).toBeGreaterThanOrEqual(before[i])); before = now; } // nothing that stands is taken down
    const share = (p: number) => count(p).filter(Boolean).length / land.length;
    expect(share(STAGES[1].from)).toBeLessThan(0.25); expect(share(STAGES[3].from)).toBeGreaterThan(share(STAGES[2].from)); expect(share(STAGES[3].from)).toBeGreaterThan(0.3); expect(share(STAGES[3].from + 4)).toBeLessThan(0.9); expect(count(FORTIFIED.to).every(Boolean)).toBe(true);
    for (const st of STAGES) { const s = at(st.id), forts = TERRITORY_IDS.filter((t) => TERRITORIES[t].kind !== 'circle' && s.owner[t] !== 'blue').map((t) => G.fortOf(s, t)); expect(Math.max(...count(st.from))).toBeLessThan(Math.min(...forts)); }
    const wild = game(); wild.progress = 99; expect(land.filter((t) => wild.owner[t] === 'neutral').every((t) => G.fortOf(wild, t) === 0)).toBe(true); // nobody builds in the open country
  });
  it('the bonus shown before an attack is the block every defender starts with', () => {
    for (const st of STAGES) for (const seat of [FACTIONS.red.capital!, FACTIONS.black.capital!]) {
      const s = at(st.id); s.owner[TERRITORIES[seat].adjacent[0]] = 'blue';
      const shown = G.fortOf(s, seat); G.startAttack(s, seat, free(s, 3));
      expect(s.battle!.land.enemy.startBlock).toBeGreaterThanOrEqual(shown);
      for (const u of s.battle!.units.slice(3)) expect(u.block).toBeGreaterThanOrEqual(shown);
    }
    const s = game(), t = G.targetsOf(s, 'blue').find((x) => TERRITORIES[x].kind === 'circle' && G.guardOf(s, x))!; expect(G.fortOf(s, t)).toBe(0);
    G.startAttack(s, t, free(s, 3)); expect(s.battle!.land.enemy.startBlock ?? 0).toBe(0);
  });
  it('belongs to the defence only: rivals bring none along, and the own land knows no such bonus', () => {
    const s = under(game()); G.startDefense(s, G.reinforcements(s, SEAT).slice(0, 2).map((w) => w.id)); expect(s.battle!.land.enemy.startBlock ?? 0).toBe(0);
    for (const t of G.territoriesOf(s, 'blue')) expect(G.fortOf(s, t)).toBe(0);
  });
  it('nobody can tell who governs there', () => {
    for (const f of MAJORS) { const s = G.newGame(f, 3); for (const t of TERRITORY_IDS) if (s.owner[t] !== f) expect(G.adminsOf(s, t)).toEqual([]); }
  });
});

it('income follows whoever governs a place and never whoever defends it', () => {
  const s = game(), pct = (w: WarriorState) => WARRIORS[w.defId].income, [a, b] = G.reserves(s, 'blue').sort((x, y) => pct(x) - pct(y)).slice(-2), g = G.guardOf(s, FIELD)!, base = G.baseIncome(s, FIELD);
  expect(pct(g)).not.toBe(100); expect([G.stewardOf(s, FIELD), G.territoryIncome(s, FIELD)]).toEqual([null, base]); // only defended
  // Whoever defends it, gifted or not, changes nothing, with an administrator beside them or without.
  const best = G.reserves(s, 'blue').sort((x, y) => pct(y) - pct(x))[0], all = G.forecast(s).income;
  G.assign(s, best.id, FIELD, 'defense'); expect([G.territoryIncome(s, FIELD), G.forecast(s).income]).toEqual([base, all]);
  G.assign(s, best.id, null); G.assign(s, g.id, FIELD, 'defense');
  for (const w of [a, b]) { G.assign(s, w.id, FIELD, 'admin'); expect([G.stewardOf(s, FIELD)!.id, G.territoryIncome(s, FIELD)]).toEqual([w.id, Math.round((base * pct(w)) / 100)]); G.assign(s, w.id, null); }
  G.assign(s, a.id, FIELD, 'admin'); G.assign(s, g.id, null); expect(G.territoryIncome(s, FIELD)).toBe(Math.round((base * pct(a)) / 100)); // undefended, but governed
  G.assign(s, a.id, FIELD, 'defense'); expect(G.territoryIncome(s, FIELD)).toBe(base); // the same person at the other post
  G.assign(s, a.id, null); expect([G.stewardOf(s, FIELD), G.territoryIncome(s, FIELD)]).toEqual([null, base]);
  expect(CONFIRMED.partySize).toBe(3);
});
