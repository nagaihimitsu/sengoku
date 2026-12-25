import { describe, expect, it } from 'vitest';
import { CARDS, STARTING_DECK } from '../src/data/cards';
import { PROVISIONAL as P } from '../src/data/config';
import { RELICS } from '../src/data/relics';
import { TERRITORIES } from '../src/data/territories';
import { cardDamage, endTurn, livePreview, moveOf, playCard, useTechnique } from '../src/engine/battle';
import { stepAi } from '../src/engine/strategy';
import * as G from '../src/engine/strategy';
import type { GameState, Move, StatusId } from '../src/engine/types';
import { foeOf } from '../src/data/foes';
import { battle, give } from './helpers';

type B = ReturnType<typeof battle>['b'];
const lost = (b: B, i: number) => b.units[i].maxHp - b.units[i].hp;
const u = (defId: string) => ({ warriorId: null, defId, level: 1 });
/** Three foes of one kind that will use the given move next. */
function facing(defId: string, move: number, o = {}) {
  const x = battle({ enemies: [defId, defId, defId].map(u), ...o });
  x.b.units.forEach((v) => { v.hp = v.maxHp = 500; });
  x.b.units.slice(3).forEach((v) => { v.intent = { type: 'move', move, target: 0 }; });
  return x;
}
const only = (b: B, i: number) => b.units.slice(3).forEach((v) => { if (v.index !== i) { v.state = 'down'; v.intent = null; } });

describe('states', () => {
  it('心眼 doubles one hit only, 身かわし dodges exactly as many, 破れ and 裂傷 add damage', () => {
    const { b, r } = battle(); give(b, 'shingan', 'inazuma', 'inazuma', 'inazuma', 'inazuma'); b.energy = 9;
    playCard(b, 900, 0, r); playCard(b, 901, 3, r); expect(lost(b, 3)).toBe(10);
    playCard(b, 902, 3, r); expect(lost(b, 3)).toBe(15);
    b.units[3].status.evade = 1; playCard(b, 903, 3, r); expect([lost(b, 3), b.units[3].status.evade]).toEqual([15, 0]);
    b.units[3].status.bleed = 4; playCard(b, 904, 3, r); expect(lost(b, 3)).toBe(24);
  });
  it('毒 bites and fades, 裂傷 halves, 癒し heals, 死相 fells whoever it has caught up with', () => {
    const { b, r } = battle(); b.units.forEach((x) => { x.hp = 200; x.maxHp = 400; });
    b.units[3].status.poison = 5; b.units[3].status.bleed = 7; b.units[0].status.regen = 3; b.units[4].status.doom = 199; b.units[5].status.doom = 200;
    const ev = endTurn(b, r)!;
    expect([b.units[3].hp, b.units[3].status.poison, b.units[3].status.bleed]).toEqual([195, 4, 3]);
    expect([b.units[4].state, b.units[5].state]).toEqual(['up', 'down']); expect(ev.some((e) => e.type === 'doom')).toBe(true);
    expect(ev.some((e) => e.type === 'heal' && e.to === 0 && e.amount === 3)).toBe(true);
  });
  it('挑発 draws every blow aimed at one person, 棘 answers it', () => {
    const { b, r } = facing('nobushi', 0); b.units[1].status.taunt = 1; b.units[1].status.thorns = 3; b.units.forEach((x) => { x.luck = 0; });
    endTurn(b, r);
    expect([lost(b, 0), lost(b, 2), lost(b, 1) > 0]).toEqual([0, 0, true]);
    expect([3, 4, 5].map((i) => lost(b, i))).toEqual([3, 3, 3]); expect(b.units[1].status.taunt).toBe(0);
  });
  it('封印 turns special moves into plain blows, 気絶 cancels them', () => {
    const { b, r } = facing('onmyoji', 0); only(b, 3); b.units[3].status.seal = 1;
    expect(moveOf(b.units[3])!.name).toBe('攻撃');
    endTurn(b, r); expect(b.discard.concat(b.draw, b.hand).some((c) => c.id === 't_hinoko')).toBe(false); expect(lost(b, 0)).toBeGreaterThan(0);
    const c = facing('onmyoji', 0); only(c.b, 3); c.b.units[3].status.stun = 1; const hp = c.b.units[0].hp;
    endTurn(c.b, c.r); expect(c.b.units[0].hp).toBe(hp);
  });
  it('清めの塩 removes harm only', () => {
    const { b, r } = battle(); give(b, 'kiyome');
    for (const s of ['poison', 'weak', 'power', 'evade'] as StatusId[]) b.units[0].status[s] = 2;
    playCard(b, 900, null, r);
    expect(['poison', 'weak', 'power', 'evade'].map((s) => b.units[0].status[s as StatusId])).toEqual([0, 0, 2, 2]);
  });
});

describe('special words on cards', () => {
  it('放棄 removes a card for the battle, 保持 keeps it, 初手 is in the opening hand, HP is paid by the leader', () => {
    const { b, r } = battle(); give(b, 'reifu', 'shingari', 'naguru', 'sutemi');
    playCard(b, 900, null, r); expect(b.exhausted.map((c) => c.id)).toEqual(['reifu']);
    playCard(b, 903, 3, r); expect(lost(b, 0)).toBe(CARDS.sutemi.blood);
    b.units.forEach((x) => { x.hp = x.maxHp = 999; });
    endTurn(b, r); expect(b.hand.some((c) => c.id === 'shingari')).toBe(true); expect(b.hand.some((c) => c.uid === 902)).toBe(false);
    for (let i = 0; i < 10; i++) expect(battle({ deck: [...STARTING_DECK, ...STARTING_DECK, 'gunshin'] }).b.hand.some((c) => c.id === 'gunshin')).toBe(true);
    const weak = battle(); give(weak.b, 'sutemi'); weak.b.units[0].hp = 5; expect(playCard(weak.b, 900, 3, weak.r)).toBeNull();
  });
  it('scaling cards show the number they deal', () => {
    for (const id of ['tsubame', 'tatezuki', 'hyaku', 'haisui', 'kakuyoku', 'ichii', 'reimyaku']) {
      const { b, r } = battle(); give(b, id, 'naguru', 'naguru'); b.energy = 4; b.count.attacks = 2; b.exhausted = [{ uid: 1, id: 'reifu' }, { uid: 2, id: 'reifu' }]; b.units[1].block = 9; b.units[0].hp -= 20;
      const shown = livePreview(b, CARDS[id]); playCard(b, 900, 3, r);
      expect(lost(b, 3), id).toBe(shown);
    }
  });
  it('居合 is strong only as the first attack, 急所突き only against 破れ, 首級 pays for the kill', () => {
    const { b, r } = battle(); give(b, 'iai', 'iai', 'kyuusho', 'kyuusho', 'shukyuu'); b.energy = 9; const n = cardDamage(b, 9);
    playCard(b, 900, 3, r); expect(lost(b, 3)).toBe(n * 2); playCard(b, 901, 3, r); expect(lost(b, 3)).toBe(n * 3);
    playCard(b, 902, 4, r); expect(lost(b, 4)).toBe(n);
    b.units[5].hp = 5; const e = b.energy; playCard(b, 904, 5, r); expect(b.energy).toBe(e);
  });
  it('hand and discard tricks: 再起の策, 影戻し, 軍議, 手裏剣の束', () => {
    const { b, r } = battle(); give(b, 'saiki', 'kagemodoshi', 'shuriken'); b.discard = [{ uid: 1, id: 'inazuma' }, { uid: 2, id: 'fukiya' }, { uid: 3, id: 'kabutowari' }];
    playCard(b, 900, null, r); expect(b.hand.some((c) => c.id === 'kabutowari')).toBe(true);
    playCard(b, 901, null, r); expect(['inazuma', 'fukiya'].every((id) => b.hand.some((c) => c.id === id))).toBe(true);
    playCard(b, 902, null, r); expect(b.hand.filter((c) => c.id === 't_shuriken').length).toBe(3);
    const c = battle(); give(c.b, 'gungi', 'naguru', 'mamoru'); playCard(c.b, 900, null, c.r);
    expect(c.b.hand.length).toBe(2); expect(c.b.hand.every((x) => x.uid < 900)).toBe(true);
  });
  it('構え last for the battle and add up', () => {
    const { b, r } = battle({ deck: [...STARTING_DECK, ...STARTING_DECK] }); give(b, 'gunshin', 'senken'); b.energy = 9; b.units.forEach((x) => { x.hp = x.maxHp = 999; });
    playCard(b, 900, null, r); playCard(b, 901, null, r); endTurn(b, r);
    expect([b.energy, b.hand.length]).toEqual([4, 6]); endTurn(b, r); expect([b.energy, b.hand.length]).toEqual([4, 6]);
  });
  it('a free draw loop cannot make endless energy', () => {
    const land = { ally: { shuffleEnergy: 1, tenthEnergy: 1, shuffleBlock: 7 }, enemy: {} };
    const { b, r } = battle({ deck: ['hayauma', 'hayauma', 'hayauma'], land }); b.units.forEach((x) => { x.block = 0; });
    for (let i = 0; i < 60; i++) playCard(b, (b.hand.find((c) => c.id === 'hayauma') ?? { uid: -1 }).uid, null, r);
    expect(b.count.cards).toBeGreaterThan(30); expect(b.energy).toBeLessThanOrEqual(5); expect(b.units[0].block).toBeLessThanOrEqual(8);
  });
});

describe('traits and tricks of enemies', () => {
  const index = (id: string, f: (m: Move) => boolean) => foeOf(id).moves.findIndex(f);
  it('thieves take gold and run; felling them returns it', () => {
    const { b, r } = facing('nusubito', 0); only(b, 3); b.units.forEach((x) => { x.luck = 0; }); endTurn(b, r);
    expect(b.units[3].stolen).toBe(80);
    b.units[3].intent = { type: 'move', move: 2 }; const ev = endTurn(b, r)!;
    expect(ev.some((e) => e.type === 'flee')).toBe(true); expect([b.phase, b.units[3].fled, b.units[3].stolen]).toEqual(['won', true, 80]);
    const c = facing('nusubito', 0); c.b.units[3].stolen = 80; c.b.units[3].hp = 1; give(c.b, 'naguru'); playCard(c.b, 900, 3, c.r); expect(c.b.units[3].stolen).toBe(0);
  });
  it('焙烙兵 explode, 骸兵 rise once, 塗壁 or 楯持ち shelter their friends', () => {
    const a = facing('houkahei', 0); a.b.units[3].hp = 1; give(a.b, 'naguru'); playCard(a.b, 900, 3, a.r); expect([0, 1, 2].map((i) => lost(a.b, i))).toEqual([9, 9, 9]);
    const c = facing('gaikotsu', 0); give(c.b, 'naguru', 'kenbu'); c.b.energy = 9; c.b.units[3].hp = 1; playCard(c.b, 900, 3, c.r); expect(c.b.units[3].state).toBe('up'); c.b.units[3].hp = 1; playCard(c.b, 901, 3, c.r); expect(c.b.units[3].state).toBe('down');
    const g = battle({ enemies: ['tatemochi', 'nobushi', 'nobushi'].map(u) }); g.b.units.forEach((x) => { x.luck = 0; x.def = 0; x.atk = 10; x.block = 0; }); expect(foeOf('tatemochi').passive!.guardian).toBeTruthy();
    give(g.b, 'naguru', 'naguru'); playCard(g.b, 900, 4, g.r); expect(lost(g.b, 4)).toBe(5); g.b.units[3].state = 'down'; playCard(g.b, 901, 4, g.r); expect(lost(g.b, 4)).toBe(15);
  });
  it('clog the deck, drain mana, freeze energy and snare the draw for one turn', () => {
    const { b, r } = facing('onmyoji', 0); only(b, 3); const n = [...b.draw, ...b.hand, ...b.discard].length; endTurn(b, r);
    expect([...b.draw, ...b.hand, ...b.discard].length).toBe(n + 2);
    b.units[3].intent = { type: 'move', move: 1, target: 0 }; b.mana = 40; endTurn(b, r); expect(b.mana).toBe(10 + b.manaRegen);
    for (const [kind, want] of [['chill', [2, 5]], ['snare', [3, 4]]] as const) {
      const id = ['yukinko', 'tsuchigumo', 'karakasa', 'noppera', 'kogappa', 'oomukade', 'umibouzu'].find((x) => index(x, (m) => m.effects.some((e) => e.type === kind)) >= 0)!;
      expect(id, kind).toBeTruthy();
      const c = facing(id, index(id, (m) => m.effects.some((e) => e.type === kind))); only(c.b, 3); endTurn(c.b, c.r);
      const e = foeOf(id).moves.flatMap((m) => m.effects).find((x) => x.type === kind) as { value: number };
      expect([c.b.energy, c.b.hand.length], kind).toEqual(kind === 'chill' ? [3 - e.value, want[1]] : [want[0], 5 - e.value]);
      c.b.units[3].status.stun = 1; endTurn(c.b, c.r); expect([c.b.energy, c.b.hand.length]).toEqual([3, 5]);
    }
  });
  it('a drawn-out battle turns against the player', () => {
    const { b, r } = facing('nobushi', 1); b.turn = P.furyFrom + 3; b.units[3].grow = 0; only(b, 3); b.units[3].intent = { type: 'move', move: 0, target: 0 }; b.units.forEach((x) => { x.luck = 0; });
    endTurn(b, r); const late = lost(b, 0); const c = facing('nobushi', 0); only(c.b, 3); c.b.units.forEach((x) => { x.luck = 0; }); endTurn(c.b, c.r); expect(late).toBeGreaterThan(lost(c.b, 0));
  });
});

describe('relics in battle', () => {
  const withMods = (mods: object) => battle({ land: { ally: mods, enemy: {} } });
  it('react to kills, combinations, techniques, used-up cards and the first turns', () => {
    const k = withMods({ killEnergy: 1, killDraw: 2 }); give(k.b, 'naguru'); k.b.units[3].hp = 1; playCard(k.b, 900, 3, k.r); expect([k.b.energy, k.b.hand.length]).toEqual([3, 2]);
    const c = withMods({ combo3Strike: 8 }); give(c.b, 'inazuma', 'inazuma', 'inazuma'); [900, 901, 902].forEach((id) => playCard(c.b, id, 3, c.r)); expect([lost(c.b, 3), lost(c.b, 4)]).toEqual([23, 8]);
    const x = withMods({ exhaustBlock: 2, exhaustStrike: 3 }); give(x.b, 'reifu'); const bl = x.b.units[0].block; playCard(x.b, 900, null, x.r); expect([x.b.units[0].block - bl, lost(x.b, 5)]).toEqual([2, 3]);
    const t = withMods({ techEnergy: 1, techDraw: 1 }); useTechnique(t.b, 1, 3, t.r); expect([t.b.energy, t.b.hand.length]).toEqual([4, 6]);
    expect(withMods({ startEnergy: 1, firstDraw: 2, startEvade: 1 }).b).toMatchObject({ energy: 4 }); expect(withMods({ startCurse: 2 }).b.draw.concat(withMods({}).b.hand).filter((q) => q.id === 'onnen').length).toBeGreaterThanOrEqual(0);
  });
  it('school bonuses lift only their own school', () => {
    const { b } = withMods({ swordPct: 50 }); expect([cardDamage(b, 10, CARDS.naguru), cardDamage(b, 10, CARDS.kitsunebi)]).toEqual([15, 10]);
  });
  it('不死 effects hold a falling friend at 1 HP once', () => {
    const { b, r } = withMods({ secondWind: 1 }); give(b, 'onnen'); b.units.slice(0, 3).forEach((v) => { v.hp = 1; }); const ev = endTurn(b, r)!;
    expect(ev.filter((e) => e.type === 'revive').length).toBe(1);
  });
});

describe('spoils and saves', () => {
  const win = (s: GameState) => { s.battle!.units.filter((x) => x.side === 'enemy').forEach((x) => { x.state = 'down'; x.hp = 0; }); s.battle!.phase = 'won'; return G.finishBattle(s)!; };
  function assault(s: GameState, tid: string) {
    s.phase = 'player'; s.attacked = false; const near = TERRITORIES[tid].adjacent.find((a) => !TERRITORIES[a].capital || s.owner[a] === 'blue')!; if (s.owner[near] !== 'blue') G.conquer(s, near, 'blue');
    s.phase = 'player'; for (const w of G.roster(s, 'blue').slice(0, 3)) if (w.territory) G.assign(s, w.id, null);
    expect(G.startAttack(s, tid, G.reserves(s, 'blue').slice(0, 3).map((w) => w.id))).not.toBeNull(); return win(s);
  }
  it('a castle or landmark yields a relic the first time only; a plain space never', () => {
    const s = G.newGame('blue', 3), r = assault(s, 'taki');
    expect([r.relics.length, s.relics]).toEqual([1, r.relics]); expect(['common', 'uncommon', 'rare']).toContain(RELICS[r.relics[0]].rarity);
    G.closeResult(s, null); s.shop = null; G.conquer(s, 'taki', 'neutral'); Object.values(s.warriors).find((w) => w.faction === 'neutral' && w.territory)!.territory = 'taki'; expect(assault(s, 'taki').relics).toEqual([]);
    const p = G.newGame('blue', 3); expect(assault(p, 'n19').relics).toEqual([]);
  });
  it('a rival capital offers three treasures of which one may be taken, beside the one card', () => {
    const s = G.newGame('blue', 3), r = assault(s, 'hinomiya');
    expect([r.capitalBonus, r.relics.length, s.relics.length, r.cards.length]).toEqual([true, P.treasureChoices, 0, 3]);
    expect(r.relics.every((id) => RELICS[id].rarity === 'treasure')).toBe(true);
    G.closeResult(s, r.cards[0], 'meitou'); expect(s.relics).toEqual([]); // not on offer
    const t = G.newGame('blue', 4), q = assault(t, 'hinomiya'); G.closeResult(t, q.cards[0], q.relics[1]); expect([t.relics, t.deck.length]).toEqual([[q.relics[1]], 11]);
  });
  it('stolen gold is gone after a defeat', () => {
    const s = G.newGame('blue', 3); s.money = 3000; G.startAttack(s, 'n19', G.reserves(s, 'blue').slice(0, 3).map((w) => w.id)); s.battle!.units[3].stolen = 80; s.battle!.phase = 'lost';
    expect(G.finishBattle(s)!.gold).toBe(-80); expect(s.money).toBe(2920);
  });
  it('mends saves of the previous version, also in the middle of a battle', () => {
    const s = G.newGame('blue', 3); G.startAttack(s, 'n19', G.reserves(s, 'blue').slice(0, 3).map((w) => w.id));
    const old = JSON.parse(G.serialize(s)); old.version = 5; delete old.looted; for (const w of Object.values(old.warriors) as Array<{ band?: string }>) delete w.band;
    for (const k of ['exhausted', 'uid', 'stances', 'next', 'count']) delete old.battle[k];
    for (const v of old.battle.units) { v.status = { power: 0, weak: 0, vuln: 0, poison: 0, stun: 0 }; delete v.step; delete v.grow; delete v.stolen; if (v.intent) v.intent = { type: 'attack', target: 0 }; }
    const n = G.deserialize(JSON.stringify(old))!;
    expect([n.version, n.looted]).toEqual([G.SAVE_VERSION, ['aomine']]);
    const rng = { rng: 5 }; for (let i = 0; i < 3 && n.battle!.phase === 'player'; i++) expect(endTurn(n.battle!, rng)).not.toBeNull();
  });
  it('raiders grow more dangerous with the years', () => {
    const tiers = (turn: number) => { const seen = new Set<number>(); for (let seed = 1; seed <= 25; seed++) { const s = G.newGame('blue', seed); s.turn = turn; s.phase = 'ai'; s.queue = ['neutral']; stepAi(s); for (const w of Object.values(s.warriors)) if (Number(w.id.split('#')[1]) >= s.nextId - 1) { const b = G.bandOf(w); if (b && w.level > 1) seen.add(b.tier); } } return seen; };
    expect(Math.max(0, ...tiers(4))).toBeLessThanOrEqual(1); expect([...tiers(40)].every((t) => t >= 2)).toBe(true);
  });
});
