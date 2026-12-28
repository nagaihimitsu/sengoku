import { describe, expect, it } from 'vitest';
import { CARDS, FREE_POOL, isJunk, poolOf, SCHOOL_OF } from '../src/data/cards';
import { PROVISIONAL as P } from '../src/data/config';
import { MAJORS } from '../src/data/factions';
import { foeOf, MOB_FOES, NAMED_FOES } from '../src/data/foes';
import { RELICS } from '../src/data/relics';
import { cardsOf, leanings, STYLES, stylesFor, stylesOf } from '../src/data/styles';
import { describeCard } from '../src/data/text';
import { cardDamage, choose, costOf, endTurn, foresee, livePreview, playCard, refusal } from '../src/engine/battle';
import { deserialize, HEIRS, HEIRS_21, newGame, SAVE_VERSION, serialize } from '../src/engine/strategy';
import type { CardDef, Effect, LeaderMod } from '../src/engine/types';
import { battle, give, worth } from './helpers';

type B = ReturnType<typeof battle>['b'];
const all = (c: CardDef): Effect[] => [c.effect, ...(c.plus ? [c.plus] : []), ...(c.onDiscard ? [c.onDiscard] : []), ...(c.onBurn ? [c.onBurn] : [])];
const lost = (b: B, i: number) => b.units[i].maxHp - b.units[i].hp;
const sturdy = (b: B) => { b.units.forEach((x) => { x.hp = x.maxHp = 500; x.block = 0; }); b.energy = 30; b.mana = 100; };
/** Plays the hand from left to right; attacks and curses go to the first enemy, help to the first ally. */
function play(b: B, r: { rng: number }, ...ids: string[]) {
  give(b, ...ids);
  ids.forEach((id, i) => { for (const t of [3, 0, null]) if (playCard(b, 900 + i, t, r)) { while (b.choice) choose(b, b.choice.uids.slice(0, b.choice.min), r); return; } throw new Error(`${id} refused`); });
}
const fresh = () => { const x = battle(); sturdy(x.b); return x; };

describe('styles: every card belongs to a plan', () => {
  it('each nation has three to five styles, and every one of its cards serves at least one', () => {
    for (const f of MAJORS) {
      expect(stylesOf(f).length).toBeGreaterThanOrEqual(3); expect(stylesOf(f).length).toBeLessThanOrEqual(5);
      for (const c of poolOf(SCHOOL_OF[f])) expect(stylesFor(c).length, c.name).toBeGreaterThan(0);
    }
    expect(new Set(STYLES.map((s) => s.id)).size).toBe(STYLES.length); expect(new Set(STYLES.map((s) => s.short)).size).toBe(STYLES.length);
  });
  it.each(STYLES.map((s) => [s.name, s] as const))('%s can be recognised early, built from many cards and finished in more than one way', (_, s) => {
    const own = cardsOf(s), of = (r: string) => own.filter((id) => CARDS[id].rarity === r).length;
    for (const id of own) { expect(CARDS[id], id).toBeTruthy(); expect(CARDS[id].school, id).toBe(SCHOOL_OF[s.nation]); }
    for (const id of s.free) expect(CARDS[id].school, id).toBe('free');
    expect(new Set([...own, ...s.free]).size).toBe(own.length + s.free.length);
    expect(own.length).toBeGreaterThanOrEqual(13); expect(of('common')).toBeGreaterThanOrEqual(3);
    expect(s.key.some((id) => CARDS[id].rarity === 'common')).toBe(true); expect(s.key.every((id) => ['common', 'uncommon', 'rare'].includes(CARDS[id].rarity))).toBe(true);
    // Not hanging on one rare card: two finishes at least, one of them common or uncommon.
    expect(s.payoff.length).toBeGreaterThanOrEqual(2); expect(s.payoff.some((id) => ['common', 'uncommon'].includes(CARDS[id].rarity))).toBe(true);
    // A way to live and a way to keep going.
    const cards = own.map((id) => CARDS[id]), effects = cards.flatMap(all);
    expect(cards.filter((c) => all(c).some((e) => ['block', 'heal', 'amplifyBlock'].includes(e.type) || (e.type === 'damage' && e.drain) || (e.type === 'status' && ['evade', 'weak', 'riposte', 'regen', 'mist', 'stun', 'seal', 'confuse'].includes(e.status)) || (e.type === 'stance' && /Block|Guard|Evade|Heal/.test(e.mod)) || (e.type === 'summon'))).length, 'defence').toBeGreaterThanOrEqual(3);
    expect(cards.filter((c) => c.energy === 0).length + effects.filter((e) => ['draw', 'energy', 'fetch', 'create', 'next', 'reshuffle'].includes(e.type) || (e.type === 'summon' && ['wind', 'every'].includes(e.kind)) || (e.type === 'stance' && /Draw|Energy|Cheap/.test(e.mod))).length, 'flow').toBeGreaterThanOrEqual(3);
    for (const t of [s.core, s.flow, s.win, s.weak]) expect(t.length).toBeGreaterThan(8);
    // What the text names exists under that name and belongs to the style.
    for (const [, name] of `${s.flow}${s.win}`.matchAll(/「([^」]+)」/g)) { const c = Object.values(CARDS).find((x) => x.name === name); expect(c, name).toBeTruthy(); if (!isJunk(c!)) expect([...own, ...s.free], name).toContain(c!.id); }
  });
  it('most colourless cards help some style of every nation, and a deck shows where it leans', () => {
    for (const f of MAJORS) expect(new Set(stylesOf(f).flatMap((s) => s.free)).size).toBeGreaterThanOrEqual(6);
    expect(FREE_POOL.filter((c) => STYLES.some((s) => s.free.includes(c.id))).length / FREE_POOL.length).toBeGreaterThan(0.7);
    expect(leanings(['naguru_red', 'togi', 'togi', 'kijin', 'sutemi', 'hyoutan'], 'red').map((x) => [x.style.id, x.n])).toEqual([['kiha', 3], ['shura', 2]]);
  });
  it('one effect to a card, one rider at most', () => {
    for (const c of Object.values(CARDS)) { expect(Array.isArray(c.effect), c.name).toBe(false); expect(describeCard(c).split('。').length, c.name).toBeLessThanOrEqual(4); }
  });
});

describe('the chains that make a style', () => {
  it('気刃流: gathering guards, spending strikes, and 納刀 leaves half for the next time', () => {
    const { b, r } = fresh(); play(b, r, 'kiyoroi', 'noutou', 'togi', 'meikyou'); expect(b.kenki).toBe(8); expect(b.units[0].block).toBe(2 * worth('kiyoroi'));
    give(b, 'kijin'); const shown = Number(livePreview(b, b.hand[0])); expect(shown).toBe(8 * worth('kijin')); playCard(b, 900, 3, r); expect([lost(b, 3), b.kenki]).toEqual([shown, 4]);
  });
  it('修羅道: every payment gives 剣気, energy and fire, but blood runs out', () => {
    const { b, r } = fresh(); play(b, r, 'chishio', 'shura', 'chitagiri'); const e = b.energy;
    play(b, r, 'ketsuro', 'moroha'); expect([b.kenki, b.energy - e, lost(b, 0)]).toEqual([2, 2, 7]); expect([lost(b, 4), lost(b, 5)]).toEqual([2 * worth('chitagiri'), 2 * worth('chitagiri')]);
    b.units[0].hp = 4; give(b, 'ketsuro'); expect(playCard(b, 900, null, r)).toBeNull();
  });
  it('乱刃: three attacks bring a card, and with 癒えぬ傷 wounds stay open', () => {
    const { b, r } = fresh(); play(b, r, 'renkan', 'ienukizu', 'inazuma', 'inazuma'); expect(b.hand.length).toBe(0); play(b, r, 'inazuma'); expect(b.hand.length).toBe(worth('renkan'));
    const n = b.units[3].status.bleed; expect(n).toBeGreaterThan(0); endTurn(b, r); expect(b.units[3].status.bleed).toBe(n);
  });
  it('後の先: ripostes double, strike without waiting, and stay with 不動心', () => {
    const { b, r } = fresh(); play(b, r, 'fudoushin', 'suigetsu', 'kaeshigokui'); const n = 2 * (worth('suigetsu') + 4); expect(b.units.slice(0, 3).map((u) => u.status.riposte)).toEqual([n, n, n]);
    play(b, r, 'gonosen'); expect([3, 4, 5].map((i) => lost(b, i))).toEqual([n, n, n]); expect(b.units[0].status.riposte).toBe(n);
    b.units.slice(3).forEach((u) => { u.status.stun = 1; }); endTurn(b, r); expect(b.units[1].status.riposte).toBe(n);
    const w = fresh(); play(w.b, w.r, 'suigetsu'); w.b.units.slice(3).forEach((u) => { u.status.stun = 1; }); endTurn(w.b, w.r); expect(w.b.units[0].status.riposte).toBe(0);
  });
  it('一刀必殺: heavy cards get cheaper, heavier and cover their own opening', () => {
    const { b, r } = fresh(); play(b, r, 'hatsudachi', 'oowaza', 'zanshin'); const e = b.energy; play(b, r, 'kabutowari'); expect(e - b.energy).toBe(1); expect(lost(b, 3)).toBe(worth('kabutowari') + worth('oowaza')); expect(b.units[0].block).toBe(worth('zanshin'));
  });
  it('毒殺: doubled and set off without fading', () => {
    const { b, r } = fresh(); play(b, r, 'dokuya', 'kodoku', 'dokubaze'); expect([b.units[3].status.poison, lost(b, 3)]).toEqual([2 * worth('dokuya'), 2 * worth('dokuya')]);
  });
  it('飛刃: every card played makes 飛刃乱舞 heavier', () => {
    const { b, r } = fresh(); play(b, r, 'shuriken'); for (const c of [...b.hand]) playCard(b, c.uid, 4, r); give(b, 'hijin'); const n = Number(livePreview(b, b.hand[0])); expect(n).toBeGreaterThanOrEqual(20); playCard(b, 900, 3, r); expect(lost(b, 3)).toBe(n);
  });
  it('霞渡り: evasion is a store of damage, and dodging brings cards', () => {
    const { b, r } = fresh(); play(b, r, 'utsusemi_g', 'kawarimi', 'kasumigiri', 'kirigakure'); const n = b.units.slice(0, 3).reduce((k, u) => k + u.status.evade, 0); expect(n).toBe(2);
    const was = lost(b, 3); give(b, 'zanei', 'ansatsu'); playCard(b, 900, 3, r); expect(lost(b, 3) - was).toBe(16); playCard(b, 901, 4, r); expect(lost(b, 4)).toBe(48);
    b.units.slice(3).forEach((u) => { u.status.stun = 1; }); endTurn(b, r); expect(b.units[0].status.evade).toBe(3);
  });
  it('罠師: 起爆 sets traps off at once, and 二重の罠 leaves half of them', () => {
    const { b, r } = fresh(); play(b, r, 'nijuu', 'otoshiana', 'shikakenaoshi', 'kibaku'); const laid = worth('otoshiana') * 2 + worth('kibaku'); expect([lost(b, 3), b.units[3].status.trap]).toEqual([laid, laid / 2]); play(b, r, 'karakuri'); b.units.slice(3).forEach((u) => { u.status.stun = 1; }); endTurn(b, r); expect(b.units[4].status.trap).toBe(worth('karakuri') + worth('kibaku') / 2);
  });
  it('身軽: what is thrown away pays for the throw', () => {
    const { b, r } = fresh(); play(b, r, 'nagareya'); give(b, 'karuwaza', 'kisaku'); b.draw = []; b.discard = []; const e = b.energy; playCard(b, 900, null, r); choose(b, [901], r); expect(b.energy).toBe(e); expect([3, 4, 5].reduce((n, i) => n + lost(b, i), 0)).toBe(worth('nagareya'));
  });
  it('霊力注ぎ: mana spent is damage and block', () => {
    const { b, r } = fresh(); play(b, r, 'reiki', 'gofuuheki'); b.mana = 100; play(b, r, 'hyakki'); expect(b.units[0].block).toBe((CARDS.hyakki.mana / 5) * worth('gofuuheki')); expect([3, 4, 5].reduce((n, i) => n + lost(b, i), 0)).toBe((CARDS.hyakki.mana / 5) * worth('reiki'));
  });
  it('厄神: burdens are called, guarded against, played as fuel and burned', () => {
    const { b, r } = fresh(); play(b, r, 'kinju'); expect(b.hand.map((c) => c.id)).toEqual(['t_tatari']); play(b, r, 'maen'); expect(b.discard.filter((c) => c.id === 't_tatari').length).toBe(1);
    play(b, r, 'yakuyoke', 'yakujin'); b.units.forEach((u) => { u.block = 0; }); const was = lost(b, 4); b.hand = []; b.draw = [{ uid: 1, id: 't_tatari' }]; b.discard = []; give(b, 'fumikomi'); playCard(b, 900, 3, r); expect(b.hand.map((c) => c.id)).toEqual(['t_tatari']); expect(b.units[1].block).toBeGreaterThan(0); expect(lost(b, 4) - was).toBe(12);
    give(b, 't_tatari'); expect(playCard(b, 900, null, r)).toBeNull(); play(b, r, 'magatsu'); b.draw = [{ uid: 5, id: 'reifu' }, { uid: 6, id: 'reifu' }]; const e = b.energy; give(b, 't_tatari'); expect(playCard(b, 900, null, r)).not.toBeNull(); expect([b.energy, b.hand.length, b.exhausted.some((c) => c.id === 't_tatari')]).toEqual([e, 2, true]);
    const o = fresh(); give(o.b, 'ooharae', 't_tatari', 'onnen', 'reifu'); playCard(o.b, 900, null, o.r); expect(o.b.hand.map((c) => c.id)).toEqual(['reifu']); expect([3, 4, 5].reduce((n, i) => n + lost(o.b, i), 0)).toBe(40);
  });
  it('一発必中: powder counts four times in 千貫筒', () => {
    const { b, r } = fresh(); b.ammo = 6; play(b, r, 'chougou'); expect(b.powder).toBe(worth('chougou')); give(b, 'senganzutsu'); const n = cardDamage(b, worth('senganzutsu'), CARDS.senganzutsu); expect(n).toBe(worth('senganzutsu') + 4 * worth('chougou')); playCard(b, 900, 3, r); expect([lost(b, 3), b.powder]).toEqual([n, 0]);
    play(b, r, 'tekkou'); b.units[4].hp = 5; b.units[5].hp = 480; b.units[3].hp = 200; give(b, 'shikin'); b.ammo = 3; playCard(b, 900, 4, r); expect([b.units[4].state, b.units[5].hp]).toEqual(['down', 480 - (worth('shikin') + worth('tekkou') * 0 + 14 - 5)]);
  });
  it('焙烙火攻め and 籠城: single shots burst, and a full belt strikes without being fired', () => {
    const { b, r } = fresh(); b.ammo = 6; const s = worth('hourokujikomi'); play(b, r, 'hourokujikomi', 'shikin'); expect([lost(b, 3), lost(b, 4), lost(b, 5)]).toEqual([worth('shikin'), s, s]); play(b, r, 'tsutsusaki'); expect([b.ammo, lost(b, 4)]).toEqual([5, s + 5 * worth('tsutsusaki')]);
  });
});

describe('a lord who takes another form', () => {
  const lord = (hp = 400) => { const { b, r } = battle({ stage: 4, enemies: [{ warriorId: null, defId: 'enjou', level: 5 }] }); const u = b.units[3]; u.maxHp = u.hp = hp; b.energy = 30; b.mana = 100; return { b, r, u }; };
  it('shakes off what hampers, not what was laid on patiently: poison, wounds, death marks and traps', () => {
    const { b, r, u } = lord(); u.hp = 301; Object.assign(u.status, { poison: 9, bleed: 4, doom: 80, trap: 12, weak: 2, vuln: 2, stun: 1, seal: 1, confuse: 1 }); play(b, r, 'inazuma');
    expect(u.phase).toBe(1); expect([u.status.poison, u.status.bleed, u.status.doom, u.status.trap]).toEqual([9, 4, 80, 12]); expect([u.status.weak, u.status.vuln, u.status.stun, u.status.seal, u.status.confuse]).toEqual([0, 0, 0, 0, 0]);
  });
  it('keeps its feet in the round after a stun, and can be stunned again after that; lesser foes cannot', () => {
    const daze = (id: string) => { const { b, r } = battle({ stage: 1, enemies: [{ warriorId: null, defId: id, level: 5 }] }); const u = b.units[3], held: boolean[] = []; for (const x of b.units) x.maxHp = x.hp = 9999;
      for (let i = 0; i < 4; i++) { b.mana = 100; b.energy = 5; play(b, r, 'tokidome'); held.push(u.status.stun > 0); endTurn(b, r); } return held; };
    expect(daze('enjou')).toEqual([true, false, true, false]); expect(daze('nobushi')).toEqual([true, true, true, true]);
  });
  it('death marks fell one form after the other', () => {
    const { b, r, u } = lord(); u.status.doom = 400; const seen = []; for (let i = 0; i < 4 && b.phase === 'player'; i++) { b.units.slice(0, 3).forEach((x) => { x.hp = x.maxHp = 9999; }); endTurn(b, r); seen.push(u.hp > 0 ? u.phase : 'down'); } expect(seen).toEqual([1, 2, 3, 'down']);
  });
  it('feels the rest of a great blow in the new form, but never beyond it', () => {
    const { b, r, u } = lord(); u.hp = 310; b.kenki = 100; play(b, r, 'inazuma'); const guard = 310 - 106 - u.hp; expect(u.phase).toBe(1); expect(u.hp).toBeGreaterThanOrEqual(204); expect(-guard).toBeLessThan(60); // its new guard may take a part
    const w = lord(); w.b.kenki = 5000; play(w.b, w.r, 'inazuma'); expect([w.u.hp, w.u.phase]).toEqual([200, 2]);
  });
});

describe('saves from before the new cards', () => {
  it('exchange every card that is gone for its heir, wherever it lies', () => {
    const s = newGame('red', 5), old = JSON.parse(serialize(s)); old.version = 14; const gone = Object.keys(HEIRS); expect(gone.length).toBe(25); for (const id of gone) { expect(CARDS[id]).toBeUndefined(); expect(CARDS[HEIRS[id]], id).toBeTruthy(); }
    old.deck.push(...gone); old.phase = 'event'; old.event = { site: 'aomine', node: 'start', stage: 'pick', cards: ['shukyuu', 'togi'], todo: [], notes: [] };
    const n = deserialize(JSON.stringify(old))!; expect([n.version, n.deck.length]).toEqual([SAVE_VERSION, old.deck.length]); expect(n.deck.every((id) => CARDS[id])).toBe(true); expect(n.deck.slice(-25)).toEqual(gone.map((id) => HEIRS[id])); expect(n.event!.cards).toEqual(['saedachi', 'togi']);
  });
  it('from before the fire of 護摩: cards and the golden skull become what does the same now, also in a battle under way', () => {
    const s = newGame('yellow', 5); s.relics = ['kouro']; const old = JSON.parse(serialize(s)); old.version = 15; old.deck.push('shinsui', 'amagoi', 'kamioroshi', 'mangan', 'hyaku'); old.relics.push('dokurohai');
    const { b } = battle({ land: { ally: { turnEnergy: 1 }, enemy: {} } }); old.battle = JSON.parse(JSON.stringify(b)); old.battle.land.ally.startCurse = 2; old.battle.count.refills = 2; old.battle.discard.push({ uid: 777, id: 'mangan' });
    const n = deserialize(JSON.stringify(old))!; expect(n.version).toBe(SAVE_VERSION); expect(n.deck.slice(-5)).toEqual(['kekkai', 'meisou', 'meisou', 'reidan', 'hyaku']); expect(n.relics).toEqual(['kouro', 'kutsuu']); expect(n.battle!.land.ally).toEqual({ turnEnergy: 1 }); expect(n.battle!.discard.at(-1)!.id).toBe('reidan');
    expect(endTurn(n.battle!, n)).toBeTruthy();
  });
  it('from before the heavier cards: heirs stand in the deck, the shop, a battle and what a descent has brought so far', () => {
    const gone = Object.keys(HEIRS_21), s = newGame('red', 5), old = JSON.parse(serialize(s)); old.version = 20; expect(gone.length).toBeGreaterThan(30);
    for (const id of gone) { expect(CARDS[id], id).toBeUndefined(); expect(CARDS[HEIRS_21[id]], id).toBeTruthy(); } for (const id of Object.values(HEIRS)) expect(CARDS[id], id).toBeTruthy();
    old.deck.push(...gone); old.shop = { cards: [{ id: 'kiai', base: 100, sold: false, sale: false }], free: [{ id: 'kachidoki', base: 100, sold: false, sale: false }], relics: [], items: [], removed: false, next: 'player' }; old.phase = 'shop';
    const { b } = battle(); old.battle = null; const n = deserialize(JSON.stringify(old))!; expect(n.version).toBe(SAVE_VERSION); expect(n.deck.slice(-gone.length)).toEqual(gone.map((id) => HEIRS_21[id])); expect([n.shop!.cards[0].id, n.shop!.free[0].id]).toEqual([HEIRS_21.kiai, HEIRS_21.kachidoki]);
    const deep = newGame('yellow', 5), site = Object.keys(deep.dungeons)[0], v = JSON.parse(serialize(deep)); v.version = 20; v.phase = 'dungeon'; v.dungeon = { site, party: Object.values(deep.warriors).filter((w) => w.faction === 'yellow' && w.status === 'alive').slice(0, 1).map((w) => w.id), stage: 'gate', last: null, beaten: false, spoils: null, haul: [{ kind: 'card', id: 'ryouiki' }, { kind: 'item', id: deep.items[0] }], from: 1 };
    const m = deserialize(JSON.stringify(v)); expect(m?.dungeon!.haul).toEqual([{ kind: 'card', id: HEIRS_21.ryouiki }, { kind: 'item', id: deep.items[0] }]);
    v.phase = 'battle'; v.dungeon = null; v.battle = JSON.parse(JSON.stringify(b)); v.battle.hand = [{ uid: 1, id: 'ryouiki' }, { uid: 2, id: 'reifu' }]; const w = deserialize(JSON.stringify(v)); expect(w).not.toBeNull(); expect(w!.battle!.hand.map((c) => c.id)).toEqual([HEIRS_21.ryouiki, 'reifu']);
  });
  it('焙烙玉 becomes a card of the black nation, but was colourless before there was one', () => {
    const s = newGame('red', 5), old = JSON.parse(serialize(s)); old.version = 20; old.deck.push('houroku'); expect(deserialize(JSON.stringify(old))!.deck.at(-1)).toBe(HEIRS_21.houroku);
  });
});

describe('a deck may go round for as long as it can', () => {
  // The tightest circles in the game: what is spent comes back, and the deck is thin enough to draw all of it. Nothing stops them by rule.
  const circles: Array<[string, string[], string[]]> = [
    ['energy for discarding', ['nagareya'], ['karuwaza', 'karuwaza', 'karuwaza', 'kisaku', 'kisaku', 'kisaku']],
    ['cards for discarding', ['nagareya'], ['hayagawari', 'hayagawari', 'kakuremino', 'kakuremino', 'hayagawari']],
    ['blood drunk again', ['shura', 'chitagiri', 'chishio'], ['ketsuro', 'ketsuro', 'chisui', 'chisui', 'ketsuro']],
  ];
  /** Plays whatever can be played, up to so many cards; the turn is never ended. */
  const spin = (b: B, r: { rng: number }, cards: string[], most: number) => {
    let n = 0;
    for (let on = true; on && n < most;) { on = false; for (const c of [...b.hand].sort((x, y) => cards.indexOf(x.id) - cards.indexOf(y.id))) if ([3, 0, null].some((t) => playCard(b, c.uid, t, r))) { while (b.choice) choose(b, [...b.choice.uids].sort((x, y) => Number(!!CARDS[b.hand.find((h) => h.uid === y)!.id].onDiscard) - Number(!!CARDS[b.hand.find((h) => h.uid === x)!.id].onDiscard)).slice(0, b.choice.min), r); n++; on = true; break; } }
    return n;
  };
  const loaded = (b: B, cards: string[]) => { b.draw = cards.map((id, i) => ({ uid: 100 + i, id })); b.discard = []; b.hand = b.draw.splice(0, 3); };
  it.each(circles)('%s: the discard pile is shuffled in again however often the draw pile runs dry', (_, stances, cards) => {
    const { b, r } = fresh(); play(b, r, ...stances); b.energy = 3; loaded(b, cards); b.units.forEach((u) => { u.hp = u.maxHp = 99999; }); const turn = b.turn;
    expect(spin(b, r, cards, 200)).toBe(200); expect(b.turn).toBe(turn); expect(b.phase).toBe('player');
    endTurn(b, r); expect(b.turn).toBe(turn + 1);
  });
  it('a circle that hurts wins the battle', () => {
    const { b, r } = fresh(), cards = circles[0][2]; play(b, r, 'nagareya'); b.energy = 3; loaded(b, cards); spin(b, r, cards, 2000); expect(b.phase).toBe('won'); expect(b.turn).toBe(1);
  });
  const duel = (defId: string, phase = 0) => { const { b, r } = battle({ stage: 4, kind: 'boss', enemies: [{ warriorId: null, defId, level: 10 }] }); b.units.forEach((u) => { u.hp = u.maxHp = 99999; u.block = 0; }); Object.assign(b.units[3], { phase }); b.energy = 30; return { b, r, u: b.units[3] }; };
  it('刻限: the lord of the dead ends the turn at every twelfth card, counts on from turn to turn and grows', () => {
    const { b, r, u } = duel('d_meiou', 2), cards = circles[0][2]; play(b, r, 'nagareya'); expect(u.tally).toBe(1); b.energy = 3; loaded(b, cards); const grow = u.grow;
    for (let i = 0; i < 10; i++) expect(spin(b, r, cards, 1)).toBe(1); expect([b.turn, u.tally]).toEqual([1, 11]);
    b.hand.push({ uid: 700, id: 'inazuma' }); const ev = playCard(b, 700, 3, r)!; expect([b.turn, u.tally, u.grow - grow]).toEqual([2, 0, P.clockGrow]); expect(b.hand.some((c) => c.uid >= 100 && c.uid < 700)).toBe(true);
    expect(ev.filter((e) => e.type === 'turn').map((e) => e.text)).toEqual(['enemy', 'ally']);
    b.energy = 9; b.hand = []; b.draw = []; b.discard = []; play(b, r, 'inazuma', 'inazuma'); endTurn(b, r); expect(u.tally).toBe(2);
  });
  it('刻限: a card that waits for a choice is finished first, and a preview does not count the next turn', () => {
    const { b, r, u } = duel('d_meiou', 2); u.tally = 11; give(b, 'karuwaza', 'inazuma'); playCard(b, 900, null, r); expect([b.turn, !!b.choice]).toEqual(b.choice ? [1, true] : [2, false]); while (b.choice) choose(b, b.choice.uids.slice(0, b.choice.min), r); expect(b.turn).toBe(2);
    u.tally = 11; b.units[0].status.riposte = 50; b.units[0].block = 0; give(b, 'inazuma'); expect(foresee(b, { uid: 900 }, 3)!.loss).toBe(cardDamage(b, worth('inazuma'), CARDS.inazuma, u));
  });
  it('威圧: every card used at 天魔 costs the whole party HP, unless there is block', () => {
    const { b, r, u } = duel('tenma'); expect(u.defId).toBe('tenma'); play(b, r, 'inazuma', 'inazuma', 'inazuma'); expect([0, 1, 2].map((i) => lost(b, i))).toEqual([3, 3, 3]);
    b.units[1].block = 2; play(b, r, 'inazuma', 'inazuma', 'inazuma'); expect([0, 1, 2].map((i) => lost(b, i))).toEqual([6, 4, 6]);
    b.units[2].hp = 1; play(b, r, 'inazuma'); expect(b.units[2].state).toBe('down');
  });
  it('both belong to great foes that everybody can meet, and to nobody else', () => {
    const with_ = (k: 'clock' | 'beat') => [...MOB_FOES, ...NAMED_FOES].filter((id) => { const f = foeOf(id); return f.passive?.[k] || f.phases?.some((p) => p.passive?.[k]); });
    expect(with_('clock')).toEqual(['d_meiou']); expect(with_('beat')).toEqual(['tenpeichou', 'araboshi', 'tenma']);
  });
});

describe('護摩: burdens are called, burned and turned into the finish', () => {
  const gone = (b: B) => b.exhausted.map((c) => c.id);
  it('curses come to hand with the ward and leave through the fire, which pays for them', () => {
    const { b, r } = fresh(); play(b, r, 'goma'); const n = gone(b).length; b.units.forEach((u) => { u.block = 0; }); play(b, r, 'kago'); expect(b.units.slice(0, 3).every((u) => u.block === worth('kago'))).toBe(true); expect(b.hand.map((c) => c.id)).toEqual(['t_tatari', 't_tatari']);
    b.hand.push({ uid: 800, id: 'yakubarai' }, { uid: 801, id: 'kuyou' }); b.mana = 0; playCard(b, 800, null, r); choose(b, [b.hand.find((c) => c.id === 't_tatari')!.uid], r); playCard(b, 801, null, r); if (b.choice) choose(b, [b.hand.find((c) => c.id === 't_tatari')!.uid], r);
    expect(gone(b).slice(n)).toEqual(['t_tatari', 't_tatari']); expect(b.units[1].block).toBe(worth('kago') + 5 + 2 * worth('goma')); expect([b.mana, b.hand.length]).toEqual([20, 0]);
  });
  it('some cards want to be burned: what they leave behind works however they are used up', () => {
    const w = fresh(); give(w.b, 'yakubarai', 'gomagi'); let e = w.b.energy; playCard(w.b, 900, null, w.r); while (w.b.choice) choose(w.b, w.b.choice.uids, w.r); expect(w.b.energy - e).toBe(-1 + 2);
    const o = fresh(); give(o.b, 'yakubarai', 'okuribi'); playCard(o.b, 900, null, o.r); while (o.b.choice) choose(o.b, o.b.choice.uids, o.r); expect([3, 4, 5].map((i) => lost(o.b, i))).toEqual([12, 12, 12]);
    const h = fresh(); give(h.b, 'yakubarai', 'hitogata'); playCard(h.b, 900, null, h.r); while (h.b.choice) choose(h.b, h.b.choice.uids, h.r); expect(h.b.units.slice(0, 3).map((u) => u.block)).toEqual([13, 13, 13]);
    // Thrown away or left in hand, they are ordinary cards.
    const d = fresh(); give(d.b, 'gomagi'); e = d.b.energy; endTurn(d.b, d.r); expect(d.b.discard.concat(d.b.hand, d.b.draw).some((c) => c.id === 'gomagi')).toBe(true); expect(gone(d.b)).toEqual([]);
  });
  it('火宅: guards and arts cost nothing and are used up; attacks, stances and curses are as before', () => {
    const { b, r } = fresh(); play(b, r, 'kataku'); const e = b.energy; b.mana = 0; play(b, r, 'gomagi', 'shakyou'); expect(gone(b)).toEqual(['kataku', 'gomagi', 'shakyou']); expect(b.energy).toBe(e + 2); // the wood pays when it burns
    give(b, 'hiwatari', 'goma', 't_tatari'); expect([costOf(b, b.hand[0]), costOf(b, b.hand[1]), refusal(b, b.hand[2])]).toEqual([1, 1, 'この札は使えない']); playCard(b, 900, 3, r); while (b.choice) choose(b, [902], r); expect(b.discard.some((c) => c.id === 'hiwatari')).toBe(true);
    give(b, 'shakyou'); b.hand[0].tax = 1; expect(costOf(b, b.hand[0])).toBe(1); // what an enemy makes dearer stays dearer
  });
  it('業火の契り: more energy, and firewood every turn that does not hurt until it is drawn again', () => {
    const { b, r } = fresh(); play(b, r, 'gouka'); b.units.slice(3).forEach((u) => { u.status.stun = 1; }); b.hand = []; b.draw = Array.from({ length: 9 }, (_, i) => ({ uid: 50 + i, id: 'reifu' })); b.discard = []; endTurn(b, r); expect(b.energy).toBe(b.energyPerTurn + 1); expect(b.hand.filter((c) => c.id === 't_tatari').length).toBe(1); expect(lost(b, 0)).toBe(0);
  });
  it('百物語 tells of everything that burned: ten for each, curses and stances included', () => {
    const { b, r } = fresh(); play(b, r, 'goma', 'kago', 'reifu'); give(b, 'gomadaki', 't_tatari', 't_tatari', 'juso'); playCard(b, 900, null, r); expect(b.exhausted.length).toBe(5); const was = lost(b, 3); give(b, 'hyaku'); expect(livePreview(b, b.hand[0])).toBe(`${5 * worth('hyaku')}`); playCard(b, 900, 3, r); expect(lost(b, 3) - was).toBe(5 * worth('hyaku'));
  });
});

describe('relics that feed the fire', () => {
  const land = (ally: Partial<Record<LeaderMod, number>>, school: 'magic' | 'gun' = 'magic') => { const { b, r } = battle({ school, land: { ally, enemy: {} } }); sturdy(b); return { b, r }; };
  it('古木の枝: a card of the own school for every card used up, by hand, by fire or by its own nature', () => {
    const { b, r } = land(RELICS.koboku.mods!); play(b, r, 'reifu'); expect(b.hand.length).toBe(1); expect(CARDS[b.hand[0].id].school).toBe('magic');
    give(b, 'gomadaki', 't_tatari', 't_tatari', 'juso'); playCard(b, 900, null, r); expect(b.hand.length).toBe(3); expect(b.exhausted.length).toBe(4); expect(new Set(b.hand.map((c) => c.uid)).size).toBe(3);
    const g = land(RELICS.koboku.mods!, 'gun'); play(g.b, g.r, 'reifu'); expect(CARDS[g.b.hand[0].id].school).toBe('gun');
  });
  it('古木の枝: what the hand cannot hold goes to the discard pile', () => {
    const { b, r } = land({ exhaustCard: 3 }); give(b, 'reifu', ...Array(9).fill('juso')); b.discard = []; playCard(b, 900, null, r); expect([b.hand.length, b.discard.length]).toEqual([P.handLimit, 2]);
  });
  it('古木の枝 with 成仏 and 火宅: every guard and art brings two more', () => {
    const { b, r } = land(RELICS.koboku.mods!); play(b, r, 'joubutsu', 'kataku'); b.hand = []; b.draw = Array.from({ length: 5 }, (_, i) => ({ uid: 300 + i, id: 'shakyou' })); b.discard = []; give(b, 'gomagi'); playCard(b, 900, null, r); expect(b.hand.length).toBe(2); expect(b.hand[0].id).toBe('shakyou');
  });
  it('苦痛の印: one energy more every turn and two wounds among the cards, which the fire takes as well', () => {
    expect(RELICS.kutsuu.rarity).toBe('treasure'); const { b } = battle({ land: { ally: RELICS.kutsuu.mods!, enemy: {} } }); expect(b.energy).toBe(b.energyPerTurn + 1); expect([...b.draw, ...b.hand].filter((c) => c.id === 't_kizu').length).toBe(2); expect(CARDS.t_kizu.name).toBe('負傷');
    const w = land({}); play(w.b, w.r, 'yakujin'); w.b.draw = [{ uid: 1, id: 't_kizu' }]; play(w.b, w.r, 'fumikomi'); expect(lost(w.b, 4)).toBe(worth('yakujin')); give(w.b, 'ooharae', 't_kizu', 't_kizu'); playCard(w.b, 900, null, w.r); expect(w.b.exhausted.filter((c) => c.id === 't_kizu').length).toBe(2);
  });
});

describe('heavier cards: nothing is lost by a slip of the finger', () => {
  it('a card that spends all the energy waits for some, unless 火宅 burns it', () => {
    const eaters = Object.values(CARDS).filter((c) => (c.effect.type === 'damage' && c.effect.flurry === true) || ('per' in c.effect && c.effect.per === 'energy')); expect(eaters.length).toBeGreaterThan(4);
    for (const c of eaters) { const { b } = fresh(); b.ammo = 6; give(b, c.id); expect(refusal(b, b.hand[0]), c.name).toBeNull(); b.energy = 0; expect(refusal(b, b.hand[0]), c.name).toBe('使う気力がない'); }
    for (const c of eaters) { const { b } = fresh(); b.ammo = 6; give(b, c.id); b.hand[0].tax = 1; b.energy = 1; expect(refusal(b, b.hand[0]), `${c.name}, dearer by a hex`).toBe('使う気力がない'); b.energy = 2; expect(refusal(b, b.hand[0]), c.name).toBeNull(); }
    const { b } = fresh(); b.stances.skillBurn = 1; b.energy = 0; give(b, 'kujiin'); expect(refusal(b, b.hand[0])).toBeNull();
  });
  it('a card that spends all the mana waits for the first ten', () => {
    const drinkers = Object.values(CARDS).filter((c) => 'per' in c.effect && c.effect.per === 'mana'); expect(drinkers.length).toBeGreaterThan(1);
    for (const c of drinkers) { const { b } = fresh(); give(b, c.id); b.mana = 9; expect(refusal(b, b.hand[0]), c.name).toBe('霊力が足りない'); b.mana = 10; expect(refusal(b, b.hand[0]), c.name).toBeNull(); }
  });
  it('妙手 waits for a card in hand that costs energy', () => {
    const { b, r } = fresh(), zero = Object.values(CARDS).find((c) => c.energy === 0 && c.rarity === 'common')!.id; give(b, 'myoushu', zero); expect(refusal(b, b.hand[0])).toBeTruthy();
    play(b, r, 'myoushu', 'saedachi'); expect(b.hand.length).toBe(0);
    for (const [cost, tax, id, ok] of [[0, 0, 'saedachi', true], [undefined, 1, zero, false]] as const) { const { b } = fresh(); give(b, 'myoushu', id); Object.assign(b.hand[1], cost === undefined ? {} : { cost }, tax ? { tax } : {}); expect(refusal(b, b.hand[0]) === null, `${id}: what counts is the price for the battle, not that of this turn`).toBe(ok); }
  });
  it('two copies of 開眼 double every second attack at most', () => {
    const { b, r } = fresh(); b.stances.critGauge = 10; const hit = () => { const h = b.units[3].hp; play(b, r, 'naguru_red'); return h - b.units[3].hp; }, d = [hit(), hit(), hit(), hit(), hit(), hit()];
    expect(d.filter((x) => x === 2 * Math.min(...d)).length).toBe(2);
  });
  it('他流試合 offers no card that needs rounds to those who have none', () => {
    for (let i = 0; i < 40; i++) { const { b, r } = fresh(); r.rng = i * 7919; b.energy = 30; give(b, 'taryuu'); playCard(b, 900, null, r); for (const h of b.choice!.offer!) expect(CARDS[h.id].ammo, CARDS[h.id].name).toBeFalsy(); }
  });
});

describe('heavier cards: what the new ones do, in numbers', () => {
  it('静中の動 keeps the hand over the turn, but neither curses nor states, and drops what was cheaper for one turn', () => {
    const { b, r } = fresh(); play(b, r, 'seichuu'); b.hand = [{ uid: 1, id: 'kabutowari', cost: 0 }, { uid: 2, id: 't_hinoko' }, { uid: 3, id: 'onnen' }]; b.draw = Array.from({ length: 9 }, (_, i) => ({ uid: 50 + i, id: 'reifu' })); b.discard = [];
    endTurn(b, r); expect(b.hand[0].uid).toBe(1); expect(b.hand[0].cost).toBeUndefined(); expect(b.hand.some((c) => c.uid === 2 || c.uid === 3)).toBe(false); expect(b.hand.length).toBeGreaterThan(1);
  });
  it('鳥兜: every dose that is laid on is larger', () => {
    const { b, r } = fresh(); play(b, r, 'torikabuto'); b.units[3].status.poison = 0; play(b, r, 'dokudama'); expect(b.units[3].status.poison).toBe(worth('dokudama') + worth('torikabuto'));
  });
  it('車懸かりの陣 gives its energy for the first shuffle of a turn only', () => {
    const { b, r } = fresh(), e = b.energy; play(b, r, 'kuruma'); expect(b.energy).toBe(e - CARDS.kuruma.energy + worth('kuruma')); const f = b.energy;
    b.draw = []; b.discard = Array.from({ length: 5 }, (_, i) => ({ uid: 70 + i, id: 'reifu' })); play(b, r, 'fumikomi'); expect(b.energy).toBe(f - CARDS.fumikomi.energy);
  });
  it('二の玉 comes back to the hand from a deadly shot, and only from one', () => {
    const { b, r } = fresh(); b.ammo = 6; give(b, 'ninotama'); playCard(b, 900, 3, r); expect(b.hand.length).toBe(0); b.units[3].hp = 1; give(b, 'ninotama'); playCard(b, 900, 3, r); expect(b.hand.map((c) => c.id)).toEqual(['ninotama']);
  });
  it('待ち伏せ: a turn without an attack brings energy, one with an attack does not', () => {
    for (const hit of [false, true]) { const { b, r } = fresh(); play(b, r, 'machibuse'); if (hit) play(b, r, 'naguru_red'); endTurn(b, r); expect(b.energy).toBe(b.energyPerTurn + (hit ? 0 : 1)); }
  });
  it('不落の城 lets block pile up, but not beyond what the screen can show', () => {
    const { b, r } = fresh(); play(b, r, 'furaku'); for (let i = 0; i < 12; i++) { b.energy = 3; b.mana = 100; play(b, r, 'ishigaki'); } expect(Math.max(...b.units.slice(0, 3).map((u) => u.block))).toBe(P.blockMost);
  });
});
