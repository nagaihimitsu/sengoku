import { describe, expect, it } from 'vitest';
import { CARDS, FREE_POOL, isJunk, poolOf, SCHOOL_OF } from '../src/data/cards';
import { PROVISIONAL as P } from '../src/data/config';
import { MAJORS } from '../src/data/factions';
import { cardsOf, leanings, STYLES, stylesFor, stylesOf } from '../src/data/styles';
import { describeCard } from '../src/data/text';
import { cardDamage, choose, endTurn, livePreview, playCard } from '../src/engine/battle';
import { deserialize, HEIRS, newGame, SAVE_VERSION, serialize } from '../src/engine/strategy';
import type { CardDef, Effect } from '../src/engine/types';
import { MIXED } from './draft';
import { battle, give, worth } from './helpers';
import { CELLS, measure } from './styles';

type B = ReturnType<typeof battle>['b'];
const all = (c: CardDef): Effect[] => [c.effect, ...(c.plus ? [c.plus] : []), ...(c.onDiscard ? [c.onDiscard] : [])];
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
    const { b, r } = fresh(); play(b, r, 'kiyoroi', 'noutou', 'togi', 'meikyou'); expect(b.kenki).toBe(8); expect(b.units[0].block).toBe(2 * 3);
    give(b, 'kijin'); const shown = Number(livePreview(b, b.hand[0])); expect(shown).toBe(8 * worth('kijin')); playCard(b, 900, 3, r); expect([lost(b, 3), b.kenki]).toEqual([shown, 4]);
  });
  it('修羅道: every payment gives 剣気, energy and fire, but blood runs out', () => {
    const { b, r } = fresh(); play(b, r, 'chishio', 'shura', 'chitagiri'); const e = b.energy;
    play(b, r, 'ketsuro', 'moroha'); expect([b.kenki, b.energy - e, lost(b, 0)]).toEqual([2, 2, 7]); expect([lost(b, 4), lost(b, 5)]).toEqual([2 * worth('chitagiri'), 2 * worth('chitagiri')]);
    b.units[0].hp = 4; give(b, 'ketsuro'); expect(playCard(b, 900, null, r)).toBeNull();
  });
  it('乱刃: three attacks bring a card, and with 癒えぬ傷 wounds stay open', () => {
    const { b, r } = fresh(); play(b, r, 'renkan', 'ienukizu', 'inazuma', 'inazuma'); expect(b.hand.length).toBe(0); play(b, r, 'inazuma'); expect(b.hand.length).toBe(1);
    const n = b.units[3].status.bleed; expect(n).toBeGreaterThan(0); endTurn(b, r); expect(b.units[3].status.bleed).toBe(n);
  });
  it('後の先: ripostes double, strike without waiting, and stay with 不動心', () => {
    const { b, r } = fresh(); play(b, r, 'fudoushin', 'suigetsu', 'kaeshigokui'); const n = 2 * worth('suigetsu'); expect(b.units.slice(0, 3).map((u) => u.status.riposte)).toEqual([n, n, n]);
    play(b, r, 'gonosen'); expect([3, 4, 5].map((i) => lost(b, i))).toEqual([n, n, n]); expect(b.units[0].status.riposte).toBe(n);
    b.units.slice(3).forEach((u) => { u.status.stun = 1; }); endTurn(b, r); expect(b.units[1].status.riposte).toBe(n);
    const w = fresh(); play(w.b, w.r, 'suigetsu'); w.b.units.slice(3).forEach((u) => { u.status.stun = 1; }); endTurn(w.b, w.r); expect(w.b.units[0].status.riposte).toBe(0);
  });
  it('一刀必殺: heavy cards get cheaper, heavier and cover their own opening', () => {
    const { b, r } = fresh(); play(b, r, 'hatsudachi', 'oowaza', 'zanshin'); const e = b.energy; play(b, r, 'kabutowari'); expect(e - b.energy).toBe(1); expect(lost(b, 3)).toBe(worth('kabutowari') + worth('oowaza')); expect(b.units[0].block).toBe(8);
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
    const { b, r } = fresh(); play(b, r, 'nijuu', 'otoshiana', 'shikakenaoshi', 'kibaku'); const laid = worth('otoshiana') * 2; expect([lost(b, 3), b.units[3].status.trap]).toEqual([laid, laid / 2]); play(b, r, 'karakuri'); b.units.slice(3).forEach((u) => { u.status.stun = 1; }); endTurn(b, r); expect(b.units[4].status.trap).toBe(worth('karakuri'));
  });
  it('身軽: what is thrown away pays for the throw', () => {
    const { b, r } = fresh(); play(b, r, 'nagareya'); give(b, 'karuwaza', 'kisaku'); b.draw = []; b.discard = []; const e = b.energy; playCard(b, 900, null, r); choose(b, [901], r); expect(b.energy).toBe(e); expect([3, 4, 5].reduce((n, i) => n + lost(b, i), 0)).toBe(worth('nagareya'));
  });
  it('霊力注ぎ: mana spent is damage and block', () => {
    const { b, r } = fresh(); play(b, r, 'reiki', 'gofuuheki'); b.mana = 100; play(b, r, 'ryouiki'); expect(b.units[0].block).toBe((CARDS.ryouiki.mana / 10) * worth('gofuuheki')); expect([3, 4, 5].reduce((n, i) => n + lost(b, i), 0)).toBe(3 * cardDamage(b, worth('ryouiki')) + (CARDS.ryouiki.mana / 10) * worth('reiki'));
  });
  it('厄神: burdens are called, guarded against, played as fuel and burned', () => {
    const { b, r } = fresh(); play(b, r, 'kinju'); expect(b.discard.filter((c) => c.id === 't_tatari').length).toBe(1);
    play(b, r, 'yakuyoke', 'yakujin'); b.units.forEach((u) => { u.block = 0; }); const was = lost(b, 4); b.hand = []; b.draw = [{ uid: 1, id: 't_tatari' }]; b.discard = []; give(b, 'fumikomi'); playCard(b, 900, 3, r); expect(b.hand.map((c) => c.id)).toEqual(['t_tatari']); expect(b.units[1].block).toBeGreaterThan(0); expect(lost(b, 4) - was).toBe(12);
    give(b, 't_tatari'); expect(playCard(b, 900, null, r)).toBeNull(); play(b, r, 'magatsu'); b.draw = [{ uid: 5, id: 'reifu' }, { uid: 6, id: 'reifu' }]; const e = b.energy; give(b, 't_tatari'); expect(playCard(b, 900, null, r)).not.toBeNull(); expect([b.energy, b.hand.length, b.exhausted.some((c) => c.id === 't_tatari')]).toEqual([e, 2, true]);
    const o = fresh(); give(o.b, 'ooharae', 't_tatari', 'onnen', 'reifu'); playCard(o.b, 900, null, o.r); expect(o.b.hand.map((c) => c.id)).toEqual(['reifu']); expect([3, 4, 5].reduce((n, i) => n + lost(o.b, i), 0)).toBe(40);
  });
  it('一発必中: powder counts three times in 千貫筒', () => {
    const { b, r } = fresh(); b.ammo = 6; play(b, r, 'chougou'); expect(b.powder).toBe(worth('chougou')); give(b, 'senganzutsu'); const n = cardDamage(b, 20, CARDS.senganzutsu); expect(n).toBe(20 + 3 * worth('chougou')); playCard(b, 900, 3, r); expect([lost(b, 3), b.powder]).toEqual([n, 0]);
    play(b, r, 'tekkou'); b.units[4].hp = 5; b.units[5].hp = 480; b.units[3].hp = 200; give(b, 'nukidama'); b.ammo = 3; playCard(b, 900, 4, r); expect([b.units[4].state, b.units[5].hp]).toEqual(['down', 480 - (worth('nukidama') - 5)]);
  });
  it('焙烙火攻め and 籠城: single shots burst, and a full belt strikes without being fired', () => {
    const { b, r } = fresh(); b.ammo = 6; play(b, r, 'hourokujikomi', 'nukidama'); expect([lost(b, 3), lost(b, 4), lost(b, 5)]).toEqual([17, 7, 7]); play(b, r, 'tsutsusaki'); expect([b.ammo, lost(b, 4)]).toEqual([5, 7 + 5 * worth('tsutsusaki')]);
  });
});

describe('a lord who takes another form', () => {
  const lord = (hp = 400) => { const { b, r } = battle({ stage: 4, enemies: [{ warriorId: null, defId: 'enjou', level: 5 }] }); const u = b.units[3]; u.maxHp = u.hp = hp; b.energy = 30; b.mana = 100; return { b, r, u }; };
  it('shakes off what hampers, not what was laid on patiently: poison, wounds, death marks and traps', () => {
    const { b, r, u } = lord(); u.hp = 301; Object.assign(u.status, { poison: 9, bleed: 4, doom: 80, trap: 12, weak: 2, vuln: 2, stun: 1, seal: 1, confuse: 1 }); play(b, r, 'inazuma');
    expect(u.phase).toBe(1); expect([u.status.poison, u.status.bleed, u.status.doom, u.status.trap]).toEqual([9, 4, 80, 12]); expect([u.status.weak, u.status.vuln, u.status.stun, u.status.seal, u.status.confuse]).toEqual([0, 0, 0, 0, 0]);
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
    const s = newGame('red', 5), old = JSON.parse(serialize(s)); old.version = 14; const gone = Object.keys(HEIRS); expect(gone.length).toBe(21); for (const id of gone) { expect(CARDS[id]).toBeUndefined(); expect(CARDS[HEIRS[id]], id).toBeTruthy(); }
    old.deck.push(...gone); old.phase = 'event'; old.event = { site: 'aomine', node: 'start', stage: 'pick', cards: ['shukyuu', 'togi'] };
    const n = deserialize(JSON.stringify(old))!; expect([n.version, n.deck.length]).toEqual([SAVE_VERSION, old.deck.length]); expect(n.deck.every((id) => CARDS[id])).toBe(true); expect(n.deck.slice(-21)).toEqual(gone.map((id) => HEIRS[id])); expect(n.event!.cards).toEqual(['saedachi', 'togi']);
  });
});

describe('no combination goes round for ever', () => {
  // The tightest circles in the game: what is spent comes back, and the deck is thin enough to draw all of it.
  const circles: Array<[string, string[], string[]]> = [
    ['energy for discarding', ['nagareya'], ['karuwaza', 'karuwaza', 'karuwaza', 'kisaku', 'kisaku', 'kisaku']],
    ['cards for discarding', ['nagareya'], ['hayagawari', 'hayagawari', 'kakuremino', 'kakuremino', 'hayagawari']],
    ['blood drunk again', ['shura', 'chitagiri', 'chishio'], ['ketsuro', 'ketsuro', 'chisui', 'chisui', 'ketsuro']],
    ['rounds without end', ['hayagomegamae'], ['tamahiroi', 'tamahiroi', 'tamahiroi', 'tamahiroi']],
    ['attacks that pay for themselves', ['musou', 'musou', 'renkan', 'renkan'], ['fumikomi', 'fumikomi', 'fumikomi', 'fumikomi', 'fumikomi']],
  ];
  it.each(circles)('%s stops: the draw pile is filled again only so often in a turn', (_, stances, cards) => {
    const { b, r } = fresh(); play(b, r, ...stances); b.energy = 3; b.draw = cards.map((id, i) => ({ uid: 100 + i, id })); b.discard = []; b.hand = b.draw.splice(0, 3);
    b.units.forEach((u) => { u.hp = u.maxHp = 9999; }); let n = 0;
    for (let on = true; on && n < 500;) { on = false; for (const c of [...b.hand].sort((x, y) => cards.indexOf(x.id) - cards.indexOf(y.id))) if ([3, 0, null].some((t) => playCard(b, c.uid, t, r))) { while (b.choice) choose(b, [...b.choice.uids].sort((x, y) => Number(!!CARDS[b.hand.find((h) => h.uid === y)!.id].onDiscard) - Number(!!CARDS[b.hand.find((h) => h.uid === x)!.id].onDiscard)).slice(0, b.choice.min), r); n++; on = true; break; } }
    expect(b.count.refills).toBe(P.refillsPerTurn); expect(n).toBeLessThan(cards.length * (P.refillsPerTurn + 2)); // a good turn, but it ends
    endTurn(b, r); expect(b.count.refills).toBeLessThanOrEqual(1);
  });
});

describe('a style fights its way through the campaign', () => {
  // Decks as they come by chance, a careful player, no relics and no items: the whole table is printed by tests/styles.ts.
  it.each(STYLES.map((s) => [s.name, s] as const))('%s wins early on and stands up to a lord', (_, s) => {
    expect(measure(s, CELLS[0], 3).win).toBe(100); expect(measure(s, CELLS[4], 6).win).toBeGreaterThanOrEqual(50);
  }, 60000);
  it('knows what a deck without a plan looks like', () => { expect(MIXED.length).toBe(MAJORS.length); });
});
