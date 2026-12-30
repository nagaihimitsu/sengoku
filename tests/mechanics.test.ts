import { describe, expect, it } from 'vitest';
import { CARDS, SCHOOL_OF, startingDeck } from '../src/data/cards';
import { MAJORS } from '../src/data/factions';
import { PROVISIONAL as P } from '../src/data/config';
import { RELICS } from '../src/data/relics';
import { TERRITORIES } from '../src/data/territories';
import { cardDamage, choose, endTurn, livePreview, moveOf, playCard, techniqueOf, useTechnique } from '../src/engine/battle';
import * as G from '../src/engine/strategy';
import type { GameState, Move, StatusId } from '../src/engine/types';
import { foeOf } from '../src/data/foes';
import { PASSIVE_TEXT } from '../src/data/text';
import { battle, give, worth } from './helpers';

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
    const { b, r } = battle(); give(b, 'togi', 'inazuma', 'inazuma', 'inazuma', 'inazuma'); b.energy = 9;
    b.units[0].status.focus = 1; playCard(b, 901, 3, r); expect(lost(b, 3)).toBe(12);
    playCard(b, 902, 3, r); expect(lost(b, 3)).toBe(18);
    b.units[3].status.evade = 1; playCard(b, 903, 3, r); expect([lost(b, 3), b.units[3].status.evade]).toEqual([18, 0]);
    b.units[3].status.bleed = 4; playCard(b, 904, 3, r); expect(lost(b, 3)).toBe(28);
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
    const { b, r } = facing('nobushi', 0); b.units[1].status.taunt = 1; b.units[1].status.thorns = 3;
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
    const { b, r } = battle(); give(b, 'reifu', 'shingari', 'naguru_red', 'sutemi');
    playCard(b, 900, null, r); expect(b.exhausted.map((c) => c.id)).toEqual(['reifu']);
    playCard(b, 903, 3, r); expect(lost(b, 0)).toBe(CARDS.sutemi.blood);
    b.units.forEach((x) => { x.hp = x.maxHp = 999; });
    endTurn(b, r); expect(b.hand.some((c) => c.id === 'shingari')).toBe(true); expect(b.hand.some((c) => c.uid === 902)).toBe(false);
    for (let i = 0; i < 10; i++) expect(battle({ deck: [...startingDeck('red'), ...startingDeck('red'), 'gunshin'] }).b.hand.some((c) => c.id === 'gunshin')).toBe(true);
    const weak = battle(); give(weak.b, 'sutemi'); weak.b.units[0].hp = 5; expect(playCard(weak.b, 900, 3, weak.r)).toBeNull();
  });
  it('scaling cards show the number they deal', () => {
    for (const id of ['tsubame', 'tatezuki', 'hyaku', 'haisui', 'kakuyoku', 'ichii', 'reimyaku']) {
      const { b, r } = battle(); give(b, id, 'naguru_red', 'naguru_red'); b.energy = 4; b.count.attacks = 2; b.exhausted = [{ uid: 1, id: 'reifu' }, { uid: 2, id: 'reifu' }]; b.units[1].block = 9; b.units[0].hp -= 20; b.units[3].hp = b.units[3].maxHp = 999;
      const shown = Number(livePreview(b, b.hand[0])); playCard(b, 900, 3, r);
      expect(lost(b, 3), id).toBe(shown);
    }
  });
  it('居合 is strong only as the first attack, 急所突き only against 破れ', () => {
    const { b, r } = battle(); give(b, 'iai', 'iai', 'noroikugi', 'noroikugi'); b.energy = 9; const n = cardDamage(b, worth('iai'));
    playCard(b, 900, 3, r); expect(lost(b, 3)).toBe(n * 2); playCard(b, 901, 3, r); expect(lost(b, 3)).toBe(n * 3);
    playCard(b, 902, 4, r); expect(lost(b, 4)).toBe(cardDamage(b, worth('noroikugi'))); b.units[4].status.doom = 1; const was = lost(b, 4); playCard(b, 903, 4, r); expect(lost(b, 4) - was).toBeGreaterThanOrEqual(worth('noroikugi') * 2);
  });
  it('hand and discard tricks: 奥義継承, 影戻し, 軍議, 手裏剣の束', () => {
    const { b, r } = battle(); give(b, 'keishou', 'kagemodoshi', 'shuriken'); b.discard = [{ uid: 1, id: 'inazuma' }, { uid: 2, id: 'kemuri' }, { uid: 3, id: 'kabutowari' }];
    playCard(b, 900, null, r); choose(b, [3], r); expect(b.hand.find((c) => c.id === 'kabutowari')).toMatchObject({ cost: 0 });
    playCard(b, 901, null, r); expect(['inazuma', 'kemuri'].every((id) => b.hand.some((c) => c.id === id))).toBe(true);
    playCard(b, 902, null, r); expect(b.hand.filter((c) => c.id === 't_shuriken').length).toBe(3);
    const c = battle(); give(c.b, 'gungi', 'naguru_red', 'mamoru_red'); playCard(c.b, 900, null, c.r);
    expect(c.b.hand.length).toBe(2); expect(c.b.hand.every((x) => x.uid < 900)).toBe(true);
  });
  it('構え last for the battle and add up', () => {
    const { b, r } = battle({ deck: [...startingDeck('red'), ...startingDeck('red')] }); give(b, 'gunshin', 'senken'); b.energy = 9; b.mana = 200; b.units.forEach((x) => { x.hp = x.maxHp = 999; });
    playCard(b, 900, null, r); playCard(b, 901, null, r); endTurn(b, r);
    const want = [3 + worth('gunshin'), 5 + worth('senken')]; expect([b.energy, b.hand.length]).toEqual(want); endTurn(b, r); expect([b.energy, b.hand.length]).toEqual(want);
  });
  it('drawing in a loop cannot make endless energy: rewards for shuffling and playing on come once a turn', () => {
    const land = { ally: { shuffleEnergy: 1, tenthEnergy: 1, shuffleBlock: 7 }, enemy: {} };
    const { b, r } = battle({ deck: ['shakyou', 'shakyou', 'shakyou'], land }); b.units.forEach((x) => { x.block = 0; }); let won = 0;
    for (let i = 0; i < 40; i++) { b.energy = 1; if (!b.hand.length) give(b, 'shakyou'); expect(playCard(b, b.hand[0].uid, null, r)).not.toBeNull(); won += b.energy; }
    expect(won).toBeLessThanOrEqual(2); expect(b.units[0].block).toBeLessThanOrEqual(8);
  });
});

describe('the arts of the three nations', () => {
  const pick = (b: B, r: { rng: number }, ...ids: string[]) => choose(b, ids.map((id) => b.choice!.uids.find((u) => [...b.hand, ...b.draw, ...b.discard, ...b.exhausted, ...b.choice!.offer].find((c) => c.uid === u)!.id === id)!), r);
  it('赤 剣気 sharpens every blow and is spent by 気刃; the leader’s blood feeds the desperate', () => {
    const { b, r } = battle(); give(b, 'togi', 'nidan', 'kijin'); b.energy = 9;
    playCard(b, 900, null, r); expect(b.kenki).toBe(4);
    playCard(b, 901, 3, r); expect(lost(b, 3)).toBe(22); // (7 + 4) twice
    const shown = Number(livePreview(b, b.hand[0])); playCard(b, 902, 4, r); expect([lost(b, 4), b.kenki]).toEqual([shown, 0]); expect(shown).toBeGreaterThanOrEqual(24);
    const s = battle(); give(s.b, 'chishio', 'chigiri'); playCard(s.b, 900, null, s.r); playCard(s.b, 901, null, s.r); expect([s.b.kenki, s.b.energy, lost(s.b, 0)]).toEqual([1, 4, 6]);
  });
  it('赤 a card can grow, or get cheaper with every attack', () => {
    const { b, r } = battle(); give(b, 'inazuma', 'inazuma', 'inazuma', 'tatamikake', 'saedachi'); b.energy = 9; b.units.forEach((x) => { x.hp = x.maxHp = 500; });
    for (const n of [900, 901, 902]) playCard(b, n, 4, r); const e = b.energy; playCard(b, 903, 4, r); expect(e - b.energy).toBe(0);
    const was = lost(b, 5); playCard(b, 904, 5, r); expect(lost(b, 5) - was).toBe(worth('saedachi')); b.hand = [b.discard.find((c) => c.id === 'saedachi')!]; b.energy = 9; playCard(b, b.hand[0].uid, 5, r); expect(lost(b, 5) - was).toBe(2 * worth('saedachi') + 8);
  });
  it('青 罠 springs on the attacker, 惑い turns a blow on its own side, 伝染 and 疫病 carry poison on', () => {
    const a = facing('nobushi', 0); only(a.b, 3); a.b.units[3].status.trap = 14; endTurn(a.b, a.r); expect([lost(a.b, 3), a.b.units[3].status.trap]).toEqual([14, 0]);
    const c = facing('nobushi', 0); c.b.units[5].state = 'down'; c.b.units[4].status.stun = 1; c.b.units[3].status.confuse = 1; endTurn(c.b, c.r); expect([0, 1, 2].map((i) => lost(c.b, i))).toEqual([0, 0, 0]); expect(lost(c.b, 4)).toBeGreaterThan(0);
    const d = battle(); give(d.b, 'ekibyou', 'inazuma'); d.b.units[3].status.poison = 6; d.b.units[3].hp = 1; playCard(d.b, 900, null, d.r); playCard(d.b, 901, 3, d.r); expect([4, 5].map((i) => d.b.units[i].status.poison)).toEqual([6, 6]);
  });
  it('青 discarding pays: 隠し刃 strikes, 流れ矢 follows, 捨て鉢 counts', () => {
    const { b, r } = battle(); give(b, 'nagareya', 'nagesute', 'enton', 'sutebachi'); b.energy = 9; b.units.slice(4).forEach((x) => { x.state = 'down'; });
    playCard(b, 900, null, r); playCard(b, 901, 3, r); expect(b.choice).toMatchObject({ act: 'toss', min: 1 });
    expect([playCard(b, 903, null, r), endTurn(b, r)]).toEqual([null, null]); // nothing else until it is decided
    pick(b, r, 'enton'); expect([b.choice, lost(b, 3)]).toEqual([null, worth('nagesute') + worth('nagareya')]);
    playCard(b, 903, null, r); expect(lost(b, 3)).toBe(worth('nagesute') + worth('nagareya') + worth('sutebachi'));
  });
  it('青 clones: the next card works twice; 手裏剣 are blows of their own', () => {
    const { b, r } = battle(); give(b, 'bunshin', 'tezuma', 'anki'); b.energy = 9; playCard(b, 900, null, r); playCard(b, 901, null, r);
    expect([b.echo.any, b.hand.filter((c) => c.id === 't_shuriken').length]).toEqual([0, 4]);
    playCard(b, 902, null, r); playCard(b, b.hand.find((c) => c.id === 't_shuriken')!.uid, 3, r); expect(lost(b, 3)).toBe(5 + worth('anki'));
    const m = battle(); give(m.b, 'kagami', 'kagami', 'kemuri'); playCard(m.b, 900, null, m.r); expect(m.b.choice).toBeNull(); expect(m.b.hand.map((c) => c.id)).toEqual(['kagami', 'kemuri', 'kemuri', 'kemuri']); // it cannot copy itself
    expect(b.exhausted.some((c) => c.id === 't_shuriken')).toBe(false); // they vanish, they are not given up
  });
  it('黄 familiars act at the end of the turn, and once more when a new one drives them out', () => {
    const { b, r } = battle(); b.units.forEach((x) => { x.hp = x.maxHp = 500; }); give(b, 'hishiki', 'kyuubi', 'yobimizu', 'shikizeme'); b.energy = 9;
    playCard(b, 900, null, r); expect(b.shiki).toEqual(['fire']);
    const foe = () => [3, 4, 5].reduce((n, i) => n + lost(b, i), 0); playCard(b, 901, null, r); expect(b.shiki).toEqual(['water', 'wind', 'dark']); expect(foe()).toBeGreaterThan(0);
    playCard(b, 902, null, r); expect(b.shiki).toEqual(['wind', 'dark']); const n = lost(b, 3); playCard(b, 903, 3, r); expect(lost(b, 3) - n).toBe(2 * worth('shikizeme'));
    const f = facing('nobushi', 1); f.b.shiki = ['fire']; f.b.units.slice(3).forEach((v) => { v.status.stun = 1; }); endTurn(f.b, f.r); expect([3, 4, 5].reduce((k, i) => k + lost(f.b, i), 0)).toBeGreaterThan(0);
  });
  it('黄 giving cards up feeds 護摩行, 成仏 and 火生三昧; clutter becomes a weapon', () => {
    const { b, r } = battle(); b.units.forEach((x) => { x.block = 0; }); give(b, 'goma', 'kashou', 'yakubarai', 't_doro', 'yakugaeshi', 'onnen'); b.energy = 9;
    playCard(b, 900, null, r); const early = b.units[0].block; playCard(b, 901, null, r); playCard(b, 902, null, r); pick(b, r, 't_doro');
    expect(b.units[0].block).toBeGreaterThan(early + 5); expect(lost(b, 4)).toBeGreaterThanOrEqual(4);
    const was = lost(b, 4); playCard(b, 904, null, r); expect(lost(b, 4) - was).toBeGreaterThanOrEqual(6); expect(b.exhausted.some((c) => c.id === 't_doro')).toBe(true);
  });
  it('colourless: borrows from other nations, delays energy, stakes gold and moves command', () => {
    const { b, r } = battle(); give(b, 'taryuu', 'hyoutan', 'toki', 'zenitsubute'); b.purse = 0;
    playCard(b, 900, null, r); expect(b.choice!.offer.length).toBe(3); expect(b.choice!.offer.every((c) => !['sword', 'free'].includes(CARDS[c.id].school))).toBe(true);
    choose(b, [b.choice!.uids[0]], r); expect(b.hand.at(-1)!.cost).toBe(0);
    expect(playCard(b, 903, 3, r)).toBeNull(); b.purse = 9999; expect(playCard(b, 903, 3, r)).not.toBeNull(); expect(b.gold).toBeLessThan(0);
    const left = b.energy; expect(left).toBeGreaterThan(0); playCard(b, 901, null, r); expect([b.energy, b.next.energy]).toEqual([0, left + 1]);
  });
});

describe('states and curses', () => {
  it('states are thrown in by enemies and gone after the battle; curses stay in the deck', () => {
    const { b, r } = battle(); give(b, 't_doro', 't_kizu'); playCard(b, 900, null, r); expect(b.exhausted.map((c) => c.id)).toEqual(['t_doro']); expect(playCard(b, 901, null, r)).toBeNull();
    const s = G.newGame('red', 3); s.deck.push('onnen'); G.startAttack(s, G.targetsOf(s, 'red').find((t) => G.guardOf(s, t))!, G.reserves(s, 'red').slice(0, 3).map((w) => w.id));
    s.battle!.discard.push({ uid: 9999, id: 't_doro' }); s.battle!.units.slice(3).forEach((x) => { x.state = 'down'; x.hp = 0; }); s.battle!.phase = 'won'; G.finishBattle(s);
    expect(s.deck.includes('onnen')).toBe(true); expect(s.deck.some((id) => CARDS[id].school === 'status')).toBe(false);
  });
  it('each curse does its harm', () => {
    const curse = (id: string, more: string[] = []) => { const x = facing('nobushi', 1); only(x.b, 3); x.b.units[3].status.stun = 1; give(x.b, id, ...more); return x; };
    const a = curse('onnen'); endTurn(a.b, a.r); expect([0, 1, 2].map((i) => lost(a.b, i))).toEqual([3, 3, 3]);
    const k = curse('kaikon', ['naguru_red', 'naguru_red']); endTurn(k.b, k.r); expect(lost(k.b, 0)).toBe(3);
    const u1 = curse('uzuki', ['inazuma']); playCard(u1.b, 901, 3, u1.r); expect(lost(u1.b, 0)).toBe(1);
    const j = curse('jubaku', ['inazuma', 'inazuma', 'inazuma', 'inazuma']); for (const id of [901, 902, 903]) expect(playCard(j.b, id, 3, j.r)).not.toBeNull(); expect(playCard(j.b, 904, 3, j.r)).toBeNull();
    const f = curse('ashikase'); endTurn(f.b, f.r); expect(f.b.hand.some((c) => c.id === 'ashikase')).toBe(true);
  });
});

describe('traits and tricks of enemies', () => {
  const index = (id: string, f: (m: Move) => boolean) => foeOf(id).moves.findIndex(f);
  it('thieves take gold and run; felling them returns it', () => {
    const { b, r } = facing('nusubito', 0); only(b, 3); endTurn(b, r);
    expect(b.units[3].stolen).toBe(80);
    b.units[3].intent = { type: 'move', move: 2 }; const ev = endTurn(b, r)!;
    expect(ev.some((e) => e.type === 'flee')).toBe(true); expect([b.phase, b.units[3].fled, b.units[3].stolen]).toEqual(['won', true, 80]);
    const c = facing('nusubito', 0); c.b.units[3].stolen = 80; c.b.units[3].hp = 1; give(c.b, 'naguru_red'); playCard(c.b, 900, 3, c.r); expect(c.b.units[3].stolen).toBe(0);
  });
  it('block stands in the way of an explosion like in that of any blow, and what is left of it hurts', () => {
    const { b, r } = facing('houkahei', 0); [0, 5, 14].forEach((n, i) => { b.units[i].block = n; }); b.units[3].hp = 1; give(b, 'naguru_red');
    const ev = playCard(b, 900, 3, r)!, blasts = ev.slice(ev.findIndex((e) => e.type === 'explode')).filter((e) => e.type === 'attack');
    expect([0, 1, 2].map((i) => lost(b, i))).toEqual([9, 4, 0]); expect([0, 1, 2].map((i) => b.units[i].block)).toEqual([0, 0, 5]);
    expect(blasts.map((e) => [e.amount, e.blocked])).toEqual([[9, 0], [4, 5], [0, 9]]);
    expect(PASSIVE_TEXT.explode.text(9)).toContain('防壁で防げる');
    // Harm that has always ignored block still does: a trap, a counterblow, poison.
    const c = facing('nobushi', 0); c.b.units[3].block = 30; c.b.units[3].status.poison = 4; const hp = c.b.units[3].hp; endTurn(c.b, c.r); expect(hp - c.b.units[3].hp).toBe(4);
  });
  it('the last enemy to fall explodes as well: the wounds stay, and the battle is won all the same', () => {
    for (const how of ['card', 'poison'] as const) {
      const { b, r } = facing('houkahei', 0); only(b, 3); b.units.forEach((x) => { x.block = 0; }); b.units[3].hp = 1; give(b, 'naguru_red'); if (how === 'poison') b.units[3].status.poison = 3;
      const ev = how === 'card' ? playCard(b, 900, 3, r)! : endTurn(b, r)!; expect([b.phase, lost(b, 0), lost(b, 1), lost(b, 2)], how).toEqual(['won', 9, 9, 9]);
      expect(ev.filter((e) => e.type === 'end').length).toBe(1); expect(ev.at(-1)!.type).toBe('end');
    }
    const w = facing('houkahei', 0); only(w.b, 3); w.b.units.forEach((x) => { x.hp = 1; x.block = 0; }); give(w.b, 'naguru_red'); playCard(w.b, 900, 3, w.r); expect([w.b.phase, w.b.units.some((x) => x.state === 'up')]).toEqual(['won', false]); // both sides fall: it is won
    const l = facing('houkahei', 0); l.b.units.forEach((x) => { x.block = 0; if (x.index < 4) x.hp = 1; }); give(l.b, 'naguru_red'); playCard(l.b, 900, 3, l.r); expect(l.b.phase).toBe('lost'); // others of them still stand
  });
  it('what a card, a technique or a stance does besides also counts when it fells the last enemy', () => {
    const last = (...ids: string[]) => { const x = facing('nobushi', 0); only(x.b, 3); x.b.units[3].hp = 1; x.b.energy = 9; x.b.mana = 100; give(x.b, ...ids); return x; };
    const a = facing('nobushi', 0); a.b.units[5].state = 'down'; a.b.units[3].hp = a.b.units[4].hp = 1; a.b.energy = 9; give(a.b, 'naguru_red', 'kenshou'); // one falls to a plain blow, the last one to the price on its head
    playCard(a.b, 900, 3, a.r); expect([a.b.phase, a.b.gold]).toEqual(['player', 0]); const ev = playCard(a.b, 901, 4, a.r)!; expect([a.b.phase, a.b.gold]).toEqual(['won', 250]); expect(ev.map((e) => e.type).slice(-2)).toEqual(['gold', 'end']);
    const h = last('naguru_red'); h.b.stances.attackHeal = 3; h.b.units[0].hp = 400; playCard(h.b, 900, 3, h.r); expect([h.b.phase, h.b.units[0].hp]).toEqual(['won', 403]);
    const t = last('naguru_red'); t.b.units[3].status.thorns = 6; playCard(t.b, 900, 3, t.r); expect([t.b.phase, lost(t.b, 0)]).toEqual(['won', 6]);
    const d = last('fumikomi', 'naguru_red'), n = d.b.draw.length; playCard(d.b, 900, 3, d.r); expect([d.b.phase, d.b.draw.length, d.b.choice]).toEqual(['won', n, null]); // nobody draws cards on an empty field
    const y = battle({ allies: [{ warriorId: null, defId: 'benimaru', level: 10 }, u('isogai'), u('shizuku')], enemies: [u('nobushi')] }); y.b.mana = 100; y.b.units[3].hp = 1; y.b.units[1].hp = 20;
    expect(techniqueOf(y.b.units[0]).effects.at(-1)).toMatchObject({ type: 'heal', target: 'allies' }); useTechnique(y.b, 0, 3, y.r); expect([y.b.phase, y.b.units[1].hp > 20]).toEqual(['won', true]);
  });
  it('焙烙兵 explode, 骸武者 rise once, 塗壁 or 楯持ち shelter their friends', () => {
    const a = facing('houkahei', 0); a.b.units.forEach((x) => { x.block = 0; }); a.b.units[3].hp = 1; give(a.b, 'naguru_red'); playCard(a.b, 900, 3, a.r); expect([0, 1, 2].map((i) => lost(a.b, i))).toEqual([9, 9, 9]);
    const c = facing('musha_g', 0); give(c.b, 'naguru_red', 'kenbu'); c.b.energy = 9; c.b.units[3].hp = 1; playCard(c.b, 900, 3, c.r); expect(c.b.units[3].state).toBe('up'); c.b.units[3].hp = 1; playCard(c.b, 901, 3, c.r); expect(c.b.units[3].state).toBe('down');
    const g = battle({ enemies: ['tatemochi', 'nobushi', 'nobushi'].map(u) }); g.b.units.forEach((x) => { x.block = 0; }); expect(foeOf('tatemochi').passive!.guardian).toBeTruthy();
    give(g.b, 'naguru_red', 'naguru_red'); playCard(g.b, 900, 4, g.r); expect(lost(g.b, 4)).toBe(5); g.b.units[3].state = 'down'; playCard(g.b, 901, 4, g.r); expect(lost(g.b, 4)).toBe(15);
  });
  it('clog the deck, drain mana, freeze energy and snare the draw for one turn', () => {
    const { b, r } = facing('onmyoji', 0); only(b, 3); const n = [...b.draw, ...b.hand, ...b.discard].length; endTurn(b, r);
    expect([...b.draw, ...b.hand, ...b.discard].length).toBe(n + 2);
    b.units[3].intent = { type: 'move', move: 1, target: 0 }; b.mana = 40; endTurn(b, r); expect(b.mana).toBe(10 + b.manaRegen);
    for (const [kind, want] of [['chill', [2, 5]], ['snare', [3, 4]]] as const) {
      const id = ['kogitsune', 'umibouzu'].find((x) => index(x, (m) => m.effects.some((e) => e.type === kind)) >= 0)!;
      expect(id, kind).toBeTruthy();
      const c = facing(id, index(id, (m) => m.effects.some((e) => e.type === kind))); only(c.b, 3); endTurn(c.b, c.r);
      const e = foeOf(id).moves.flatMap((m) => m.effects).find((x) => x.type === kind) as { value: number };
      expect([c.b.energy, c.b.hand.length], kind).toEqual(kind === 'chill' ? [3 - e.value, want[1]] : [want[0], 5 - e.value]);
      c.b.units[3].status.stun = 1; endTurn(c.b, c.r); expect([c.b.energy, c.b.hand.length]).toEqual([3, 5]);
    }
  });
  it('a drawn-out battle turns against the player', () => {
    const { b, r } = facing('nobushi', 1); b.turn = P.furyFrom + 3; b.units[3].grow = 0; only(b, 3); b.units[3].intent = { type: 'move', move: 0, target: 0 };
    endTurn(b, r); const late = lost(b, 0); const c = facing('nobushi', 0); only(c.b, 3); endTurn(c.b, c.r); expect(late).toBeGreaterThan(lost(c.b, 0));
  });
});

describe('relics in battle', () => {
  const withMods = (mods: object) => battle({ land: { ally: mods, enemy: {} } });
  it('react to kills, combinations, techniques, used-up cards and the first turns', () => {
    const k = withMods({ killEnergy: 1, killDraw: 2 }); give(k.b, 'naguru_red'); k.b.units[3].hp = 1; playCard(k.b, 900, 3, k.r); expect([k.b.energy, k.b.hand.length]).toEqual([3, 2]);
    const c = withMods({ combo3Strike: 8 }); give(c.b, 'inazuma', 'inazuma', 'inazuma'); [900, 901, 902].forEach((id) => playCard(c.b, id, 3, c.r)); expect([lost(c.b, 3), lost(c.b, 4)]).toEqual([26, 8]);
    const x = withMods({ exhaustBlock: 2, exhaustStrike: 3 }); give(x.b, 'reifu'); const bl = x.b.units[0].block; playCard(x.b, 900, null, x.r); expect([x.b.units[0].block - bl, lost(x.b, 5)]).toEqual([2, 3]);
    const t = withMods({ techEnergy: 1, techDraw: 1 }); useTechnique(t.b, 1, 3, t.r); expect([t.b.energy, t.b.hand.length]).toEqual([4, 6]);
    expect(withMods({ startEnergy: 1, firstDraw: 2, startEvade: 1 }).b).toMatchObject({ energy: 4 }); { const { b } = withMods({ startWound: 2 }); expect([...b.draw, ...b.hand].filter((q) => q.id === 't_kizu').length).toBe(2); }
  });
  it('school bonuses lift only their own school', () => {
    const { b } = withMods({ swordBonus: 5 }); expect([cardDamage(b, 10, CARDS.naguru_red), cardDamage(b, 10, CARDS.kitsunebi)]).toEqual([15, 10]);
  });
  it('不死 effects hold a falling friend at 1 HP once', () => {
    const { b, r } = withMods({ secondWind: 1 }); give(b, 'onnen'); b.units.slice(0, 3).forEach((v) => { v.hp = 1; }); const ev = endTurn(b, r)!;
    expect(ev.filter((e) => e.type === 'revive').length).toBe(1);
  });
});

describe('spoils and saves', () => {
  const win = (s: GameState) => { s.battle!.units.filter((x) => x.side === 'enemy').forEach((x) => { x.state = 'down'; x.hp = 0; }); s.battle!.phase = 'won'; return G.finishBattle(s)!; };
  function assault(s: GameState, tid: string) {
    s.phase = 'player'; s.actions = 2; const near = TERRITORIES[tid].adjacent.find((a) => !TERRITORIES[a].capital || s.owner[a] === 'blue')!; if (s.owner[near] !== 'blue') G.conquer(s, near, 'blue');
    s.phase = 'player'; for (const w of G.roster(s, 'blue').slice(0, 3)) if (w.territory) G.assign(s, w.id, null);
    expect(G.startAttack(s, tid, G.reserves(s, 'blue').slice(0, 3).map((w) => w.id))).not.toBeNull(); return win(s);
  }
  it('no ordinary battle yields a relic, neither at a castle or landmark nor anywhere else', () => {
    const s = G.newGame('blue', 3), r = assault(s, 'taki');
    expect([r.relics, s.relics, s.looted]).toEqual([[], [], ['taki']]);
    G.closeResult(s, null); s.shop = null; G.conquer(s, 'taki', 'neutral'); Object.values(s.warriors).find((w) => w.faction === 'neutral' && w.territory)!.territory = 'taki'; expect(assault(s, 'taki').relics).toEqual([]);
    const p = G.newGame('blue', 3); expect(assault(p, 'n19').relics).toEqual([]);
  });
  it('a rival capital offers three treasures of which one may be taken, beside the one card', () => {
    const s = G.newGame('blue', 3), r = assault(s, 'hinomiya');
    expect([r.capitalBonus, r.relics.length, s.relics.length, r.cards.length, r.cards.filter((id) => CARDS[id].school === 'free').length]).toEqual([true, P.treasureChoices, 0, 4, 1]);
    expect(r.relics.every((id) => RELICS[id].rarity === 'treasure')).toBe(true);
    G.closeResult(s, r.cards[0], 'meitou'); expect(s.relics).toEqual([]); // not on offer
    const t = G.newGame('blue', 4), q = assault(t, 'hinomiya'); G.closeResult(t, q.cards[0], q.relics[1]); expect([t.relics, t.deck.length]).toEqual([[q.relics[1]], 12]);
  });
  it('neither 貧乏神 nor thieves take more than what the battle has left', () => {
    const after = (money: number, spent: number, stolen = 0, deck = ['binbou']) => {
      const s = G.newGame('blue', 3); s.deck.push(...deck); G.startAttack(s, 'n19', G.reserves(s, 'blue').slice(0, 3).map((w) => w.id));
      s.money = s.battle!.purse = money; s.battle!.gold = spent; s.battle!.units[3].stolen = stolen; s.battle!.phase = 'lost'; G.finishBattle(s); return [s.money, s.result!.gold];
    };
    expect(after(100, -80)).toEqual([0, -100]); // it would have been -40
    expect([after(100, -80, 60, []), after(100, -10, 60)]).toEqual([[0, -100], [0, -100]]); // thieves alone, and both at once
    expect([after(1000, -80, 60, []), after(40, 0, 60, []), after(20, 100, 60, [])]).toEqual([[860, -140], [0, -40], [100, 80]]);
    expect([after(1000, -80), after(40, 0), after(20, 100), after(0, 0)]).toEqual([[860, -140], [0, -40], [100, 80], [0, 0]]); // everything else as before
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
  it('turns the decks of older saves into cards of the player’s own nation', () => {
    for (const f of MAJORS) {
      const s = G.newGame(f, 3); s.phase = 'result';
      const old = JSON.parse(G.serialize(s)); old.version = 6; old.deck = ['naguru', 'naguru', 'mamoru', 'jingamae', 'drawattack', 'renzan', 'dokuya', 'juso', 'tetsuheki', 'gunryaku', 'onnen', 'gunshin'];
      old.phase = 'shop'; old.shop = { cards: [{ id: 'hiya', base: 9, sold: false, sale: false }], relics: [], removed: false, next: 'player' };
      const n = G.deserialize(JSON.stringify(old))!; expect(n.deck.length).toBe(12); expect(n.shop!.free).toEqual([]);
      expect(n.deck.slice(0, 4)).toEqual([`naguru_${f}`, `naguru_${f}`, `mamoru_${f}`, `mamoru_${f}`]);
      for (const id of [...n.deck, n.shop!.cards[0].id]) expect([SCHOOL_OF[f], 'free', 'curse']).toContain(CARDS[id].school);
      for (const id of ['drawattack', 'onnen', 'gunshin', { red: 'renzan', blue: 'dokuya', yellow: 'juso', black: 'drawattack' }[f]]) expect(n.deck).toContain(id);
    }
  });
});
