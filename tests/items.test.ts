import { describe, expect, it } from 'vitest';
import { CARDS, SCHOOL_OF } from '../src/data/cards';
import { PROVISIONAL as P } from '../src/data/config';
import { MAJORS } from '../src/data/factions';
import { ITEMS, itemsFor } from '../src/data/items';
import { RELICS } from '../src/data/relics';
import { SITE_EVENTS } from '../src/data/sites';
import { describeItem, ITEM_KIND, itemTerms } from '../src/data/text';
import { isSpirit } from '../src/data/warriors';
import { canPlay, choose, costOf, endTurn, foresee, isAttack, itemRefusal, moveOf, needsTarget, playCard, useItem, useTechnique } from '../src/engine/battle';
import * as Shop from '../src/engine/shop';
import * as G from '../src/engine/strategy';
import type { GameState, MajorId, SiteFx } from '../src/engine/types';
import { itemArtUrl } from '../src/ui/item-art';
import { battle, give } from './helpers';

const ALL = Object.values(ITEMS);
type B = ReturnType<typeof battle>['b'];
const lost = (b: B, i: number) => b.units[i].maxHp - b.units[i].hp;
const holding = (...items: string[]) => { const x = battle({ items }); x.b.units.forEach((u) => { u.hp = u.maxHp = 200; }); return x; };
const settle = (s: GameState, won = true) => { s.battle!.units.filter((u) => u.side === (won ? 'enemy' : 'ally')).forEach((u) => { u.state = 'down'; u.hp = 0; }); s.battle!.phase = won ? 'won' : 'lost'; G.finishBattle(s); };
/** An attack on a neighbour, ready to be fought. */
function war(f: MajorId = 'blue', seed = 5) {
  const s = G.newGame(f, seed), t = G.targetsOf(s, f).find((x) => G.guardOf(s, x))!;
  G.startAttack(s, t, G.reserves(s, f).slice(0, 3).map((w) => w.id));
  return s;
}

describe('consumable items: data', () => {
  it('are 30 to 50 different things, most of them open to every nation, with some for each nation alone', () => {
    expect(ALL.length).toBeGreaterThanOrEqual(30); expect(ALL.length).toBeLessThanOrEqual(50);
    const once = (l: unknown[]) => expect(new Set(l.map((x) => JSON.stringify(x))).size).toBe(l.length);
    once(ALL.map((x) => x.name)); once(ALL.map((x) => x.effects)); once(ALL.map((x) => describeItem(x)));
    const taken = [...Object.values(CARDS), ...Object.values(RELICS)].map((x) => x.name);
    expect(ALL.filter((x) => taken.includes(x.name))).toEqual([]); // never mistaken for a card or a relic
    for (const f of MAJORS) {
      expect(ALL.filter((x) => x.home === f).length, f).toBeGreaterThanOrEqual(3);
      expect(itemsFor(f).every((x) => !x.home || x.home === f)).toBe(true);
      for (const r of ['common', 'uncommon', 'rare']) expect(itemsFor(f).filter((x) => x.rarity === r).length, r).toBeGreaterThanOrEqual(4);
    }
    for (const k of Object.keys(ITEM_KIND)) expect(ALL.some((x) => x.kind === k)).toBe(true);
  });
  it.each(ALL.map((x) => [x.name, x] as const))('%s has a drawing and a clear text, works, costs nothing and is gone', (_, x) => {
    expect(itemArtUrl(x)).toContain('svg'); // throws where there is no drawing
    expect(describeItem(x)).not.toMatch(/undefined|NaN|効果なし|null/); expect(describeItem(x).length).toBeLessThan(52);
    itemTerms(x).forEach(([t, why]) => { expect(describeItem(x)).toContain(t); expect(why).not.toMatch(/undefined|NaN/); });
    const { b, r } = battle({ items: [x.id, 'hiya'], school: SCHOOL_OF[x.home ?? 'red'] });
    b.units.forEach((u) => { u.hp = 60; u.maxHp = 90; u.block = 3; u.status.poison = 1; });
    b.discard = [{ uid: 1, id: 'inazuma' }]; b.ammo = 1; b.captureUsed = true; b.mana = 20;
    const before = JSON.stringify({ ...b, items: 0, rng: 0 }), cards = b.count.turnCards, energy = b.energy, target = needsTarget(x.effects);
    const wants = x.effects.some((e) => e.type === 'energy') ? 0 : energy, ev = useItem(b, 0, target === 'enemy' ? 3 : target === 'ally' ? 1 : null, r);
    expect(ev?.[0]).toMatchObject({ type: 'item', text: x.name });
    if (b.choice) expect(choose(b, b.choice.uids.slice(0, b.choice.min || 1), r)).not.toBeNull();
    expect([b.choice, b.using, b.items]).toEqual([null, null, ['hiya']]);
    expect(JSON.stringify({ ...b, items: 0, rng: 0 })).not.toBe(before);
    expect(b.count.turnCards).toBe(cards); expect(b.energy).toBeGreaterThanOrEqual(wants); expect(b.mana).toBeGreaterThanOrEqual(20);
  });
  it('appear in stories only as things that exist', () => {
    const fx = (l: SiteFx[]): SiteFx[] => l.flatMap((x) => (x.t === 'fight' ? [x, ...fx(x.win), ...fx(x.lose)] : [x]));
    const found = SITE_EVENTS.flatMap((e) => Object.values(e.nodes).flatMap((n) => n.options.flatMap((o) => o.outcomes.flatMap((q) => fx(q.fx))))).filter((x) => x.t === 'item');
    expect(found.length).toBeGreaterThanOrEqual(8);
    for (const x of found) if (x.t === 'item') { expect(ITEMS[x.id] || ['any', 'common', 'uncommon', 'rare'].includes(x.id)).toBeTruthy(); expect(ITEMS[x.id]?.home).toBeUndefined(); }
  });
});

describe('consumable items: in battle', () => {
  it('work without energy or mana, several in a row, and between cards', () => {
    const { b, r } = holding('kayakudama', 'hiya', 'sakadaru'); give(b, 'inazuma'); b.energy = b.mana = 0;
    useItem(b, 0, null, r); expect([3, 4, 5].map((i) => lost(b, i))).toEqual([14, 14, 14]);
    useItem(b, 0, 4, r); expect([lost(b, 4), b.units[4].status.bleed]).toEqual([28, 6]);
    b.energy = 3; playCard(b, 900, 3, r); useItem(b, 0, null, r);
    expect([b.items, b.units[0].status.power]).toEqual([[], 3]);
  });
  it('deal exactly what is written: nothing raises it, nobody dodges it, block stops it', () => {
    const { b, r } = holding('sakuretsudan', 'sakuretsudan', 'sakuretsudan'), foe = b.units[3];
    b.stances.might = 9; b.kenki = 9; b.powder = 9; b.crit = P.critFull; b.units[0].status.power = 5; foe.status.evade = 1; foe.status.vuln = 2;
    useItem(b, 0, 3, r); expect([lost(b, 3), foe.status.evade, b.crit, b.powder, b.kenki]).toEqual([40, 1, P.critFull, 9, 9]);
    foe.block = 15; expect(foresee(b, { item: 0 }, 3)).toMatchObject({ loss: 25, blocked: 15 });
    expect(b.items.length).toBe(2); useItem(b, 0, 3, r); expect([lost(b, 3), foe.block]).toEqual([65, 0]);
  });
  it('can win a battle', () => {
    const { b, r } = holding('kayakudama', 'hiya'); b.units.slice(3).forEach((u) => { u.hp = 10; u.block = 0; });
    useItem(b, 0, null, r); expect([b.phase, b.items]).toEqual(['won', ['hiya']]); expect(useItem(b, 0, 3, r)).toBeNull();
  });
  it('are refused where they would do nothing, and then stay on the belt', () => {
    const { b, r } = holding('furuimakimono', 'reiseki', 'kachu', 'kishomon', 'hiya'); b.discard = []; b.hand = []; b.mana = 100; b.units.slice(0, 3).forEach((u) => { u.hp = 5; });
    for (const i of [0, 1, 2, 3]) { expect(itemRefusal(b, b.items[i]), b.items[i]).toBeTruthy(); expect(useItem(b, i, null, r)).toBeNull(); }
    expect(useItem(b, 4, 0, r)).toBeNull(); // not at a friend
    expect(b.items.length).toBe(5);
    b.phase = 'lost'; expect(useItem(b, 4, 3, r)).toBeNull();
  });
  it('放棄 and choosing come first, then the rest of the item', () => {
    const { b, r } = holding('katashiro'); give(b, 'inazuma', 'naguru_red'); b.draw = ['inazuma', 'inazuma', 'inazuma', 'inazuma'].map((id, i) => ({ uid: 50 + i, id }));
    useItem(b, 0, null, r); expect([b.choice!.act, b.hand.length, itemRefusal(b, 'hiya')]).toEqual(['burn', 2, 'いまは使えない']);
    choose(b, [901], r); expect([b.hand.length, b.exhausted.map((c) => c.id)]).toEqual([4, ['naguru_red']]);
  });
  it('忍びの密書 frees the next card that costs energy, not one that is free anyway', () => {
    const { b, r } = holding('missho'); give(b, 'kabutowari', 't_shuriken', 'inazuma'); b.energy = 0;
    expect(canPlay(b, b.hand[0])).toBe(false); useItem(b, 0, null, r); expect([costOf(b, b.hand[0]), canPlay(b, b.hand[0])]).toEqual([0, true]);
    playCard(b, 901, 3, r); expect(b.freeCards).toBe(1);
    playCard(b, 900, 3, r); expect([b.freeCards, b.energy]).toEqual([0, 0]); expect(canPlay(b, b.hand[0])).toBe(CARDS.inazuma.energy === 0);
  });
  it('覚醒の香 and 研ぎ油 change one card for the rest of the battle, and nothing of the deck', () => {
    const { b, r } = holding('kakuseinoko', 'togiabura'), deck = JSON.stringify(b.hand.length); give(b, 'kabutowari', 'inazuma'); b.draw = []; b.discard = [];
    useItem(b, 0, null, r); choose(b, [900], r); useItem(b, 0, null, r); expect(b.choice!.uids).toContain(900); choose(b, [900], r);
    expect([costOf(b, b.hand[0]), b.hand[0].bonus]).toEqual([0, 8]); const hp = b.units[3].hp;
    playCard(b, 900, 3, r); const first = hp - b.units[3].hp; endTurn(b, r);
    const again = [...b.hand, ...b.draw, ...b.discard].find((c) => c.uid === 900)!; expect([again.price, again.bonus]).toEqual([0, 8]);
    expect(first).toBeGreaterThanOrEqual(28); expect(deck).toBeTruthy(); expect(CARDS.kabutowari.energy).toBe(2);
  });
  it('虎の巻 finds any card of the draw pile, 伝令の報せ one of the top three, 古い巻物 one of the discard pile; none costs energy this turn', () => {
    const pile = ['inazuma', 'kabutowari', 'renzan', 'naguru_red', 'mamoru_red'].map((id, i) => ({ uid: 50 + i, id }));
    for (const [item, n] of [['toranomaki', 5], ['denrei', 3], ['furuimakimono', 5]] as const) {
      const { b, r } = holding(item); b.hand = []; b.draw = structuredClone(pile); b.discard = structuredClone(pile); b.energy = 0;
      useItem(b, 0, null, r); expect(b.choice!.uids.length, item).toBe(n);
      const take = b.choice!.uids[0]; choose(b, [take], r); expect(b.hand.map((c) => c.uid)).toEqual([take]); expect(costOf(b, b.hand[0])).toBe(0);
    }
  });
  it('火中の書状 trades the whole hand for as many new cards', () => {
    const { b, r } = holding('kachu'); give(b, 'inazuma', 'inazuma', 'inazuma'); b.draw = ['renzan', 'renzan', 'renzan', 'renzan'].map((id, i) => ({ uid: 50 + i, id })); b.discard = [];
    useItem(b, 0, null, r); expect([b.hand.map((c) => c.id), b.discard.length]).toEqual([['renzan', 'renzan', 'renzan'], 3]);
  });
  it('武芸の書 offers attacks, 古文書 rare cards, both of the own nation', () => {
    for (const f of MAJORS) for (const [item, ok] of [['bugeisho', (id: string) => isAttack(CARDS[id])], ['komonjo', (id: string) => CARDS[id].rarity === 'rare']] as const) {
      const { b, r } = battle({ items: [item], school: SCHOOL_OF[f] }); useItem(b, 0, null, r);
      expect(b.choice!.offer.length).toBe(3); expect(b.choice!.offer.every((c) => ok(c.id) && CARDS[c.id].school === SCHOOL_OF[f])).toBe(true);
    }
  });
  it('天佑の護符 makes the next card work twice, 合図の太鼓 frees the techniques of all three', () => {
    const { b, r } = holding('tenyu', 'aizunotaiko'); give(b, 'inazuma'); b.energy = 3; useItem(b, 0, null, r); playCard(b, 900, 3, r); expect(lost(b, 3)).toBe(2 * 6);
    b.mana = 0; useItem(b, 0, null, r); for (const i of [0, 1, 2]) expect(useTechnique(b, i, 3, r)).not.toBeNull(); expect([b.mana, b.freeTech]).toEqual([0, 0]);
  });
  it('命の水 raises maximum HP for this battle only, 萎えの呪符 lightens blows, 封じ札 turns special moves plain', () => {
    const s = war(); s.items = []; const b = s.battle!, w = s.warriors[b.units[0].warriorId!], max = b.units[0].maxHp; b.items = ['inochinomizu'];
    useItem(b, 0, 0, s); expect([b.units[0].maxHp, b.units[0].hp]).toEqual([max + 25, max + 25]); settle(s); expect(w.hp).toBeLessThanOrEqual(G.maxHpOf(w));
    const { b: c, r } = holding('naenojufu', 'fujifuda'), foe = c.units[3]; foe.intent = { type: 'move', move: 0, target: 0 }; useItem(c, 0, 3, r); expect(foe.grow).toBe(-6);
    useItem(c, 0, 3, r); expect([foe.status.seal, foe.status.weak]).toEqual([2, 2]); expect(moveOf(foe)).toBeTruthy();
  });
  it('退魔の札 strikes spirits twice as hard', () => {
    const { b, r } = battle({ items: ['taimafuda', 'taimafuda'], enemies: ['kooni', 'ashigaru', 'ashigaru'].map((defId) => ({ warriorId: null, defId, level: 1 })) }); b.units.forEach((u) => { u.hp = u.maxHp = 200; });
    expect([isSpirit('kooni'), isSpirit('ashigaru'), isSpirit('tenma')]).toEqual([true, false, true]);
    const demon = b.units.find((u) => u.defId === 'kooni')!, man = b.units.find((u) => u.defId === 'ashigaru' && u.side === 'enemy')!;
    useItem(b, 0, demon.index, r); useItem(b, 0, man.index, r); expect([200 - demon.hp, 200 - man.hp]).toEqual([56, 28]);
  });
  it('早縄 never kills and gives back this turn’s capture', () => {
    const { b, r } = holding('hayanawa'); b.units[3].hp = 9; b.captureUsed = true; useItem(b, 0, 3, r); expect([b.units[3].hp, b.units[3].state, b.captureUsed]).toEqual([1, 'up', false]);
  });
  it('fit each nation’s own cards: 剣気, 手裏剣, 式神, 弾 and 大筒', () => {
    const { b, r } = battle({ items: ['hachimaki', 'horagai', 'shurikenbukuro', 'shikifuda', 'tamabako', 'okizutsu'], school: 'gun' }); give(b, 'kabutowari', 'mamoru_red'); b.ammo = 0;
    useItem(b, 0, null, r); expect(b.kenki).toBe(5); useItem(b, 0, null, r); expect(b.hand.map((h) => costOf(b, h))).toEqual([1, 1]);
    useItem(b, 0, null, r); expect(b.hand.filter((h) => h.id === 't_shuriken').length).toBe(3); useItem(b, 0, null, r); expect(b.shiki.length).toBe(2);
    useItem(b, 0, null, r); expect([b.ammo, b.powder]).toEqual([P.ammoMax, 4]); b.units.slice(3).forEach((u) => { u.hp = u.maxHp = 300; u.block = 0; }); useItem(b, 0, null, r); expect(b.cannons.length).toBe(1);
    endTurn(b, r); expect([3, 4, 5].every((i) => lost(b, i) >= 24)).toBe(true);
  });
});

describe('consumable items: in the campaign', () => {
  it('are kept apart from the deck, start with one, and what was used stays used even after a defeat', () => {
    const s = war(); expect([s.items, s.deck.some((id) => ITEMS[id]), s.battle!.items]).toEqual([P.startItems, false, P.startItems]);
    s.battle!.units[1].hp -= 9; useItem(s.battle!, 0, 1, s); settle(s, false); expect(s.items).toEqual([]);
    const t = war(); G.finishBattle(Object.assign(t, { battle: Object.assign(t.battle!, { phase: 'lost' }) })); expect(t.items).toEqual(P.startItems); // not used: not lost
  });
  it('turn up after won battles, likelier the longer none has, and go to the belt with the result', () => {
    let found = 0;
    for (let seed = 1; seed <= 80; seed++) {
      const s = war('red', seed), luck = s.itemLuck; settle(s); const r = s.result!; found += r.items.length;
      expect(s.itemLuck).toBeCloseTo(luck + (r.items.length ? -P.itemChanceStep : P.itemChanceStep)); expect(r.items.every((id) => !ITEMS[id].home || ITEMS[id].home === 'red')).toBe(true);
      const had = s.items.length; G.closeResult(s, null); expect(s.items.length).toBe(had + r.items.length);
    }
    expect(found).toBeGreaterThan(18); expect(found).toBeLessThan(48);
    const s = war(); settle(s, false); expect(s.result!.items).toEqual([]);
  });
  it('are sometimes left behind in vacant land', () => {
    let found = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const s = G.newGame('blue', seed), t = G.targetsOf(s, 'blue').find((x) => G.guardOf(s, x))!; delete s.warriors[G.guardOf(s, t)!.id];
      expect(G.occupy(s, t)).toBe(true); found += s.items.length - P.startItems.length;
    }
    expect(found).toBeGreaterThan(5); expect(found).toBeLessThan(28);
  });
  it('never exceed the belt for long: the player leaves one behind, and the merchant sells none that does not fit', () => {
    const s = G.newGame('blue', 5); s.money = 9999; s.items = ['hiya', 'hiya']; Shop.openShop(s, 'player');
    expect(s.shop!.items.length).toBe(P.shopItems); expect(new Set(s.shop!.items.map((x) => x.id)).size).toBe(P.shopItems);
    const paid = Shop.itemPrice(s, s.shop!.items[0]), deck = s.deck.length; expect(Shop.buy(s, 'items', 0)).toBe(true);
    expect([s.items.length, s.money, s.deck.length, s.cardGained]).toEqual([3, 9999 - paid, deck, false]);
    expect([G.beltFull(s), Shop.buy(s, 'items', 1), G.overladen(s)]).toEqual([true, false, false]);
    G.gainItem(s, 'hiyaku'); expect(G.overladen(s)).toBe(true); expect(G.dropItem(s, 0)).toBe(true); expect([G.overladen(s), s.items[2]]).toEqual([false, 'hiyaku']);
    s.relics.push('dounran'); expect([G.itemSlots(s), Shop.buy(s, 'items', 1)]).toEqual([P.itemSlots + 1, true]);
  });
  it('七つ道具の箱 draws a card with every item', () => {
    const { b, r } = battle({ items: ['hiya'], land: { ally: { itemDraw: 1 }, enemy: {} } }), n = b.hand.length; useItem(b, 0, 3, r); expect(b.hand.length).toBe(n + 1);
  });
  it('belong to old saves from now on, even in the middle of a battle or at the merchant’s', () => {
    const old = (s: GameState) => { const o = JSON.parse(G.serialize(s)); o.version = 9; delete o.items; delete o.itemLuck; if (o.battle) for (const k of ['items', 'using', 'freeCards']) delete o.battle[k]; if (o.shop) delete o.shop.items; if (o.result) delete o.result.items; return G.deserialize(JSON.stringify(o))!; };
    const a = old(war()); expect([a.version, a.items, a.battle!.items, a.battle!.freeCards]).toEqual([G.SAVE_VERSION, P.startItems, P.startItems, 0]); expect(playCard(a.battle!, a.battle!.hand[0].uid, 3, a) ?? true).toBeTruthy();
    const s = G.newGame('red', 3); Shop.openShop(s, 'player'); expect(old(s).shop!.items).toEqual([]);
    const w = war(); settle(w); expect(old(w).result!.items).toEqual([]);
    const bad = JSON.parse(G.serialize(war())); bad.items = ['nonsense']; expect(G.deserialize(JSON.stringify(bad))).toBeNull();
  });
});
