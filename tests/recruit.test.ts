import { describe, expect, it } from 'vitest';
import { FACTIONS, MAJORS } from '../src/data/factions';
import { RECRUIT_IDS, ROSTER_IDS, WARRIORS } from '../src/data/warriors';
import * as G from '../src/engine/strategy';
import type { GameState, Phase } from '../src/engine/types';

const game = (seed = 5) => { const s = G.newGame('blue', seed); s.money = 50000; return s; };
const power = (defId: string) => G.unitPower({ warriorId: null, defId, level: 1 });
const kinds = (s: GameState, id: string) => G.roster(s, 'blue').filter((w) => w.defId === id).length;

describe('recruiting', () => {
  it('answers the call of its own nation only: rivals’ people are never for hire, those without a nation always', () => {
    const homes = new Set(RECRUIT_IDS.map((id) => WARRIORS[id].home).filter(Boolean)); expect([...homes].sort()).toEqual(['black', 'blue', 'red', 'yellow']);
    for (const f of MAJORS) {
      const s = G.newGame(f, 5), list = G.recruitsOf(f); s.money = 50000;
      expect(list.length).toBeGreaterThanOrEqual(20); expect(list.filter((id) => WARRIORS[id].home === f).length).toBeGreaterThanOrEqual(3);
      for (const id of RECRUIT_IDS) {
        const h = WARRIORS[id].home, rival = !!h && h !== f;
        if (G.ownsKind(s, id)) continue; // one of them serves from the start
        expect(list.includes(id), `${f} ${id}`).toBe(!rival); expect(!!G.recruit(s, id), `${f} ${id}`).toBe(!rival);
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
    const s = game(), price = (id: string) => G.recruitPrice(s, id);
    for (const a of RECRUIT_IDS) for (const b of RECRUIT_IDS) {
      if (power(a) > power(b) && WARRIORS[a].worth >= WARRIORS[b].worth && WARRIORS[a].income >= WARRIORS[b].income) expect(price(a), `${a} ${b}`).toBeGreaterThanOrEqual(price(b));
    }
    expect(price('c_samuraidai')).toBeGreaterThan(price('c_rounin')); expect(price('c_rounin')).toBeGreaterThan(price('c_chounin'));
    s.money = price('c_rounin') - 1; expect(G.recruit(s, 'c_rounin')).toBeNull();
    s.money++; const w = G.recruit(s, 'c_rounin')!;
    expect([s.money, w.faction, w.status, w.territory]).toEqual([0, 'blue', 'alive', null]);
    expect(G.forecast(s).salary).toBe(G.forecast(game()).salary + WARRIORS.c_rounin.salary);
  });
  it('allows one of each kind; different kinds do not block each other', () => {
    const s = game();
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
    let s = game();
    const party = ['c_rounin', 'c_ao', 'c_kiba'].map((id) => G.recruit(s, id)!.id);
    let died: string | undefined;
    for (let i = 0; i < 80 && !died; i++) { // lose battles until one of them falls for good
      s.phase = 'player'; s.attacked = false;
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
    const s = game();
    phases.forEach((p, i) => { s.phase = p; expect(G.recruit(s, G.recruitsOf('blue')[i + 1]), p).not.toBeNull(); expect(s.phase).toBe(p); });
    s.phase = 'player';
    const w = G.recruit(s, 'c_samuraidai')!;
    expect(G.assign(s, w.id, 'n5')).toBe(true); expect(G.guardOf(s, 'n5')).toBe(w);
    G.assign(s, w.id, null);
    expect(G.startAttack(s, 'n19', [w.id, ...G.reserves(s, 'blue').filter((x) => x !== w).slice(0, 2).map((x) => x.id)])).not.toBeNull();
    s.phase = 'gameover'; expect(G.recruit(s, 'c_chounin')).toBeNull();
  });
  it('hiring in the middle of a battle leaves that battle alone', () => {
    const s = game(); G.startAttack(s, 'n19', G.reserves(s, 'blue').slice(0, 3).map((w) => w.id));
    const before = JSON.stringify(s.battle);
    const w = G.recruit(s, 'c_souhei')!;
    expect(JSON.stringify(s.battle)).toBe(before);
    s.battle!.units.filter((u) => u.side === 'enemy').forEach((u) => { u.state = 'down'; u.hp = 0; }); s.battle!.phase = 'won';
    G.finishBattle(s); expect(G.usable(s.warriors[w.id])).toBe(true);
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
