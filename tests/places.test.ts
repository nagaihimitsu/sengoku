import { describe, expect, it } from 'vitest';
import { CARDS, FREE_POOL, poolOf, SCHOOL_OF } from '../src/data/cards';
import { PROVISIONAL as P } from '../src/data/config';
import { MAJORS } from '../src/data/factions';
import { RELICS } from '../src/data/relics';
import { SITE_EVENTS, SITES } from '../src/data/sites';
import { TERRITORIES, TERRITORY_IDS } from '../src/data/territories';
import { describeRelic } from '../src/data/text';
import { WARRIORS } from '../src/data/warriors';
import { endTurn } from '../src/engine/battle';
import { stepAi } from '../src/engine/ai';
import * as Shop from '../src/engine/shop';
import * as Sites from '../src/engine/sites';
import * as G from '../src/engine/strategy';
import type { GameState, SiteFx } from '../src/engine/types';
import { battle, give, govern } from './helpers';

const game = (seed = 5) => { const s = G.newGame('blue', seed); s.money = 9000; return s; };
/** The player holds the place, somebody governs it and has noticed something. */
function ready(s: GameState, site: string) {
  if (s.owner[site] !== 'blue') G.conquer(s, site, 'blue');
  s.phase = 'player';
  if (!G.adminsOf(s, site).length) govern(s, site);
  s.sites.noticed = [site];
  return s;
}
const party = (s: GameState, tid: string) => G.roster(s, 'blue').filter((w) => w !== G.adminsOf(s, tid)[0]).slice(0, 2).map((w) => w.id);
function settle(s: GameState, won: boolean) {
  s.battle!.units.filter((u) => u.side === (won ? 'enemy' : 'ally')).forEach((u) => { u.state = 'down'; u.hp = 0; });
  s.battle!.phase = won ? 'won' : 'lost';
  G.finishBattle(s);
}

describe('stories of places: data', () => {
  it('cover every castle and landmark, and a few of the round spaces, one story each', () => {
    const special = TERRITORY_IDS.filter((t) => TERRITORIES[t].kind !== 'circle');
    const sites = SITE_EVENTS.map((e) => e.site);
    expect(new Set(sites).size).toBe(sites.length);
    for (const t of [...special, 'n11']) expect(sites, t).toContain(t);
    expect(sites.length).toBeGreaterThanOrEqual(30); expect(sites.length).toBeLessThanOrEqual(50);
    expect(new Set(SITE_EVENTS.map((e) => e.title)).size).toBe(sites.length);
    expect(TERRITORIES.n11.name).toBe('五重塔');
  });
  it('refer to content that exists, always offer a choice, and never grant two cards at once', () => {
    for (const e of SITE_EVENTS) {
      expect(WARRIORS[e.who], e.who).toBeTruthy();
      for (const [id, n] of Object.entries(e.nodes)) {
        expect(n.options.length, e.site).toBeGreaterThanOrEqual(2);
        expect(n.options.some((o) => !o.cost), `${e.site}/${id} is never a dead end`).toBe(true);
        for (const o of n.options.flatMap((x) => x.outcomes)) {
          if (o.goto) expect(e.nodes[o.goto]).toBeTruthy(); else expect(o.text).not.toBe('');
          const cards = (l: SiteFx[]) => l.filter((x) => x.t === 'pick' || x.t === 'gain').length;
          expect(cards(o.fx)).toBeLessThanOrEqual(1);
          for (const x of o.fx) {
            if (x.t === 'gain') expect(CARDS[x.id] ?? (x.id === 'curse'), `${e.site} ${x.id}`).toBeTruthy();
            if (x.t === 'relic') expect(RELICS[x.id] || ['common', 'uncommon', 'rare'].includes(x.id)).toBeTruthy();
            if (x.t === 'fight') { expect(cards([...x.win, ...x.lose])).toBe(0); x.foes.forEach((f) => expect(WARRIORS[f]).toBeTruthy()); }
          }
        }
      }
    }
  });
  it('mix risk and reward: every story has a price, a gamble, a fight or a harmful side', () => {
    const harm = (x: SiteFx): boolean => (x.t === 'gold' && x.n < 0) || x.t === 'fight' || (x.t === 'gain' && (x.id === 'curse' || CARDS[x.id].rarity === 'curse')) || (x.t === 'omen' && Object.values(x.mods).some((n) => n! < 0));
    for (const e of SITE_EVENTS) expect(Object.values(e.nodes).flatMap((n) => n.options).some((o) => o.cost || o.outcomes.some((q) => q.fx.some(harm))), e.site).toBe(true);
  });
});

describe('stories of places: rules', () => {
  it('are found by administrators of a place that has been developed: not by its defender, not by the undeployed, not by those who govern elsewhere', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const s = game(seed), roll = () => { Sites.findStories(s); return s.sites.noticed; };
      s.built.aomine = 1;
      expect(roll()).toEqual([]); // the seat has a story and a defender, and nobody who governs
      G.conquer(s, 'yu', 'blue'); expect(roll()).toEqual([]); // held but empty, with people at hand
      G.assign(s, G.reserves(s, 'blue')[0].id, 'yu'); expect(roll()).toEqual([]); // a defender does not find out either
      const w = govern(s, 'yu'); for (let i = 0; i < 9; i++) roll(); expect(roll()).toEqual([]); // nor somebody who has only just begun
      s.built.yu = 1; expect(roll()).toEqual(['yu']); expect(roll()).toEqual(['yu']);
      expect([s.sites.noticed, Sites.siteStatus(s, 'yu'), w.role]).toEqual([['yu'], 'available', 'admin']);
      G.assign(s, w.id, 'aomine'); expect([Sites.siteStatus(s, 'yu'), Sites.canVisit(s, 'yu')]).toEqual(['dormant', false]); // the same person as a defender: no
    }
  });
  it('are found for certain on the turn a step of the development is done, however many at once, and each only once', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const s = game(seed), at = ['aomine', 'yu', 'yuki'];
      at.forEach((t) => { if (s.owner[t] !== 'blue') G.conquer(s, t, 'blue'); govern(s, t); });
      const next = () => { s.phase = 'ai'; s.queue = []; stepAi(s); };
      for (let i = 1; i < P.buildTurns[0]; i++) { next(); expect(s.sites.noticed).toEqual([]); }
      next(); expect(at.map((t) => s.built[t])).toEqual([1, 1, 1]); expect([...s.sites.noticed].sort()).toEqual([...at].sort());
      const told = s.sites.noticed.length; next(); expect(s.sites.noticed.length).toBe(told);
    }
  });
  it('need the warrior to be there and the player’s turn, but no action', () => {
    const s = ready(game(), 'yu');
    expect(Sites.siteStatus(s, 'yu')).toBe('available');
    const w = G.adminsOf(s, 'yu')[0]; G.assign(s, w.id, null);
    expect([Sites.siteStatus(s, 'yu'), Sites.visitSite(s, 'yu')]).toEqual(['dormant', false]);
    G.assign(s, w.id, 'yu', 'admin'); s.actions = 0; s.phase = 'ai';
    expect(Sites.visitSite(s, 'yu')).toBe(false);
    s.phase = 'player'; expect(Sites.canVisit(s, 'yu')).toBe(true); s.owner.yu = 'red';
    expect(Sites.visitSite(s, 'yu')).toBe(false);
    expect(Sites.siteStatus(s, 'n4')).toBe('none');
  });
  it('cost no action, happen once, and stay finished through saving, losing and retaking the land', () => {
    let s = ready(game(), 'yu');
    expect(Sites.visitSite(s, 'yu')).toBe(true);
    expect([s.actions, G.canAttack(s, 'n19')]).toEqual([2, false]); // nothing else while the story is being told
    s = G.deserialize(G.serialize(s))!; // a reload in the middle of the story continues it
    expect([s.phase, Sites.siteStatus(s, 'yu')]).toEqual(['event', 'done']);
    expect(Sites.visitSite(s, 'yu')).toBe(false);
    expect(Sites.chooseOption(s, 0)).toBe(true);
    expect(Sites.chooseOption(s, 0)).toBe(false);
    expect(Sites.leaveSite(s)).toBe(true);
    expect([s.phase, s.event, s.queue]).toEqual(['player', null, []]);
    expect([s.actions, G.canAttack(s, 'n19')]).toEqual([2, true]); // and then the turn goes on
    s = G.deserialize(G.serialize(s))!;
    G.conquer(s, 'yu', 'red'); G.conquer(s, 'yu', 'blue'); s.phase = 'player'; s.actions = 2;
    govern(s, 'yu');
    s.built.yu = 3; Sites.findStories(s);
    expect(Sites.siteStatus(s, 'yu')).toBe('done');
    expect(s.sites.noticed).not.toContain('yu');
  });
  it('every choice of every story reaches its end and applies what it says', () => {
    for (const e of SITE_EVENTS) for (let choice = 0; choice < 3; choice++) for (let seed = 1; seed <= 12; seed++) {
      const s = ready(game(seed * 31), e.site), deck = s.deck.length;
      s.merchant.wins = -9; // keep the merchant away
      expect(Sites.visitSite(s, e.site)).toBe(true);
      for (let i = 0; s.phase !== 'player'; i++) {
        expect(i, `${e.site} ${choice}`).toBeLessThan(20);
        const st = s.phase === 'event' ? s.event!.stage : '';
        if (st === 'choose') expect(Sites.chooseOption(s, Math.min(choice, Sites.currentOptions(s).length - 1))).toBe(true);
        else if (st === 'pick') expect(Sites.pickSiteCard(s, s.event!.cards[0])).toBe(true);
        else if (st === 'remove' || st === 'swap') expect(Sites.giveUpCard(s, 0)).toBe(true);
        else if (st === 'party') { expect(Sites.startSiteFight(s, party(s, e.site))).not.toBeNull(); expect(s.battle!.units[0].warriorId).toBe(G.adminsOf(s, e.site)[0].id); settle(s, seed % 2 === 0); }
        else if (s.phase === 'result') G.closeResult(s, s.result!.cards[0] ?? null);
        else { expect(s.event!.notes.length + s.event!.text.length).toBeGreaterThan(0); expect(Sites.leaveSite(s)).toBe(true); }
      }
      expect(s.deck.length - deck).toBeLessThanOrEqual(1);
      expect(s.money).toBeGreaterThanOrEqual(0);
      expect(s.owner[e.site]).toBe('blue');
    }
  });
  it('win and story rewards show cards of the own nation; colourless ones come from stories and first conquests', () => {
    for (const f of MAJORS) for (let i = 0; i < 60; i++) {
      const s = G.newGame(f, i + 1); expect(G.rollCards(s, 'battle').every((id) => CARDS[id].school === SCHOOL_OF[f])).toBe(true);
      expect(G.rollCards(s, 'event', 'free').every((id) => CARDS[id].school === 'free')).toBe(true);
    }
    expect(SITE_EVENTS.filter((e) => JSON.stringify(e.nodes).includes('"pool":"free"')).length).toBeGreaterThanOrEqual(4);
  });
  it('refuses a choice that cannot be paid, and never robs an empty treasury', () => {
    const s = ready(game(), 'tengen'); s.money = 100;
    Sites.visitSite(s, 'tengen');
    expect(Sites.chooseOption(s, 0)).toBe(false);
    expect([s.money, s.event!.stage]).toEqual([100, 'choose']);
  });
  it('omens change the next battles only', () => {
    const s = game(); s.omens = [{ name: '疲労', battles: 1, mods: { might: -2 } }];
    G.startAttack(s, 'n19', G.reserves(s, 'blue').slice(0, 3).map((w) => w.id));
    expect(s.battle!.land.ally.might).toBe(-2);
    settle(s, true);
    expect(s.omens).toEqual([]);
  });
});

describe('travelling merchant', () => {
  const win = (s: GameState) => { G.startAttack(s, 'n19', G.reserves(s, 'blue').slice(0, 3).map((w) => w.id)); settle(s, true); };
  it('comes only after the rewards of a won battle are settled, then play goes on', () => {
    const s = game(); s.merchant.wins = 99;
    win(s);
    expect([s.phase, s.shop]).toEqual(['result', null]);
    const card = s.result!.cards[0];
    G.closeResult(s, card);
    expect(s.phase).toBe('shop'); expect(s.deck).toContain(card);
    expect(G.deserialize(G.serialize(s))).toEqual(s);
    expect(Shop.leaveShop(s)).toBe(true);
    expect([s.phase, s.shop]).toEqual(['player', null]);
    G.endPlayerTurn(s); expect(s.phase).toBe('ai');
  });
  it('returns to the rivals’ turn after a defence, and to the story after a fight in one', () => {
    const s = game(); s.merchant.wins = 99;
    s.phase = 'defenseSelect'; s.pending = { attacker: 'red', territory: 'aomine', party: ['akane'] };
    G.startDefense(s, G.reinforcements(s, 'aomine').slice(0, 2).map((w) => w.id)); settle(s, true); G.closeResult(s, null);
    expect(s.phase).toBe('shop'); Shop.leaveShop(s); expect(s.phase).toBe('ai');
    const t = ready(game(), 'yu'); t.merchant.wins = 99;
    Sites.visitSite(t, 'yu'); Sites.chooseOption(t, 2); Sites.startSiteFight(t, party(t, 'yu')); settle(t, true); G.closeResult(t, null);
    expect(t.phase).toBe('shop'); Shop.leaveShop(t);
    expect([t.phase, t.event!.stage]).toEqual(['event', 'end']);
  });
  it('never follows a defeat, a bloodless capture or its own last visit', () => {
    const s = game(); s.merchant.wins = 99;
    G.startAttack(s, 'n19', G.reserves(s, 'blue').slice(0, 3).map((w) => w.id)); settle(s, false); G.closeResult(s, null);
    expect(s.phase).toBe('player');
    const u = game(); u.merchant.wins = 99; G.guardOf(u, 'n19')!.territory = null; G.startAttack(u, 'n19', []);
    expect([u.phase, u.shop]).toEqual(['player', null]);
    u.merchant.wins = 0; expect(Shop.merchantChance(u)).toBe(0);
    const p = [1, 2, 3, 4].map((wins) => { u.merchant.wins = wins; return Shop.merchantChance(u); });
    expect(p.every((x, i) => x > 0 && x < 1 && (!i || x > p[i - 1]))).toBe(true);
  });
  it('stocks different cards and unowned relics, with one card at half price', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const s = game(seed); s.relics = ['soroban', 'meitou'];
      Shop.openShop(s, 'player');
      const { cards, relics } = s.shop!;
      expect([cards.length, relics.length, cards.filter((c) => c.sale).length]).toEqual([6, 3, 1]);
      expect(new Set(cards.map((c) => c.id)).size).toBe(6);
      expect(cards.every((c) => ['common', 'uncommon', 'rare'].includes(CARDS[c.id].rarity))).toBe(true);
      expect(relics.every((r) => !s.relics.includes(r.id) && !['unique', 'treasure'].includes(RELICS[r.id].rarity))).toBe(true);
      expect(new Set(cards.map((c) => CARDS[c.id].effect.type === 'damage' || CARDS[c.id].effect.type === 'drawDamage')).size).toBe(2);
    }
  });
  it('keeps a shelf of its own for colourless cards, apart from those of the nation, with its own prices', () => {
    const seen = new Set<string>(), sold = new Set<string>();
    for (const f of MAJORS) for (let seed = 1; seed <= 260; seed++) {
      const s = G.newGame(f, seed); Shop.openShop(s, 'player'); const { cards, free } = s.shop!;
      expect(cards.every((c) => CARDS[c.id].school === SCHOOL_OF[f])).toBe(true); expect(free.length).toBeGreaterThanOrEqual(2); expect(free.every((c) => CARDS[c.id].school === 'free')).toBe(true);
      free.forEach((c) => seen.add(c.id)); cards.forEach((c) => sold.add(c.id));
    }
    expect(seen.size).toBe(FREE_POOL.length); expect(sold.size).toBe(MAJORS.reduce((n, f) => n + poolOf(SCHOOL_OF[f]).length, 0)); // everything turns up sooner or later
    for (const rarity of ['uncommon', 'rare'] as const) expect(P.freePrice[rarity]).toBeGreaterThan(P.cardPrice[rarity]);
    const s = game(); Shop.openShop(s, 'player'); const id = s.shop!.free[0].id; expect(Shop.buy(s, 'free', 0)).toBe(true); expect([s.deck.at(-1), s.shop!.free[0].sold, Shop.buy(s, 'free', 0)]).toEqual([id, true, false]);
  });
  it('takes a curse away for the usual fee, except the one that never lets go', () => {
    const s = game(); s.deck.push('onnen', 'nanadai'); Shop.openShop(s, 'player');
    expect(Shop.buyRemoval(s, s.deck.indexOf('nanadai'))).toBe(false); expect(Shop.buyRemoval(s, s.deck.indexOf('onnen'))).toBe(true); expect(s.deck).toContain('nanadai');
  });
  it('sells once, only for enough gold, and what is bought goes into the deck', () => {
    const s = game(); Shop.openShop(s, 'player');
    const price = Shop.itemPrice(s, s.shop!.cards[0]), had = s.money;
    expect(Shop.buy(s, 'cards', 0)).toBe(true);
    expect([s.money, s.deck.length]).toEqual([had - price, 12]);
    expect(Shop.buy(s, 'cards', 0)).toBe(false);
    s.money = 10;
    expect(Shop.buy(s, 'relics', 0)).toBe(false);
    expect(s.money).toBe(10);
  });
  it('removes one card per visit for a fee that rises, down to a minimum deck', () => {
    const s = game(); s.money = 99999; Shop.openShop(s, 'player');
    const fee = Shop.removalPrice(s);
    expect(Shop.buyRemoval(s, 0)).toBe(true);
    expect([s.deck.length, s.money]).toEqual([10, 99999 - fee]);
    expect(Shop.buyRemoval(s, 0)).toBe(false);
    Shop.openShop(s, 'player');
    expect(Shop.removalPrice(s)).toBeGreaterThan(fee);
    s.deck = s.deck.slice(0, P.minDeck);
    expect(Shop.buyRemoval(s, 0)).toBe(false);
  });
  it('with 古い砥石 always takes a card away for 500, however often it was asked and however many seats have fallen', () => {
    const s = game(); s.money = 99999; s.relics.push('toishi'); s.conqueredCapitals = ['hinomiya']; s.merchant.removals = 4; Shop.openShop(s, 'player');
    expect(Shop.removalPrice(s)).toBe(P.removalPrice); expect(Shop.buyRemoval(s, 0)).toBe(true); expect([s.money, Shop.removalPrice(s)]).toEqual([99999 - P.removalPrice, P.removalPrice]);
    s.relics.push('warifu'); expect(Shop.removalPrice(s)).toBeLessThan(P.removalPrice); s.relics = []; expect(Shop.removalPrice(s)).toBeGreaterThan(P.removalPrice * 2);
  });
  it('prices follow the growth of the realm and the discount relic', () => {
    const s = game(); Shop.openShop(s, 'player');
    const i = s.shop!.relics[0], base = Shop.itemPrice(s, i);
    s.relics.push('warifu'); expect(Shop.itemPrice(s, i)).toBeLessThan(base);
    s.relics = []; s.conqueredCapitals = ['hinomiya']; expect(Shop.itemPrice(s, i)).toBeGreaterThan(base * 2);
  });
});

describe('relics, curse and saves', () => {
  it('relics act in battle and on the treasury, and all have a description', () => {
    for (const r of Object.values(RELICS)) expect(describeRelic(r)).not.toMatch(/undefined|効果なし/);
    const s = game(), before = G.forecast(s);
    G.gainRelic(s, 'mamorifuda'); G.gainRelic(s, 'soroban'); G.gainRelic(s, 'chaki');
    expect(G.gainRelic(s, 'soroban')).toBe(false);
    expect(G.forecast(s)).toEqual({ income: Math.round(before.income * 1.1), salary: Math.round(before.salary * 0.85) });
    G.startAttack(s, 'n19', G.reserves(s, 'blue').slice(0, 3).map((w) => w.id));
    expect(s.battle!.land).toEqual({ ally: { startBlock: RELICS.mamorifuda.mods!.startBlock }, enemy: {} });
    settle(s, true); G.gainRelic(s, 'heihousho');
    expect(G.rollCards(s, 'battle').length).toBe(4);
  });
  it('the curse hurts everyone when kept, and can be played away', () => {
    const { b, r } = battle(); give(b, 'onnen');
    const hp = b.units.slice(0, 3).map((u) => u.hp);
    const ev = endTurn(b, r)!;
    expect(ev.filter((e) => e.type === 'curse').map((e) => e.amount)).toEqual([3, 3, 3]);
    expect(ev.find((e) => e.type === 'curse')!.snap[0].hp).toBe(hp[0] - 3);
  });
  it('upgrades saves from the previous version', () => {
    for (const f of MAJORS) {
      const old = JSON.parse(G.serialize(G.newGame(f, 3)));
      for (const k of ['shop', 'relics', 'omens', 'sites', 'merchant']) delete old[k];
      for (const w of Object.values(old.warriors) as Array<{ hp?: number }>) delete w.hp;
      delete old.looted; for (const w of Object.values(old.warriors) as Array<{ band?: string }>) delete w.band;
      Object.assign(old, { version: 3, phase: 'event', event: { id: 'harvest', cards: [], ronin: null } });
      const s = G.deserialize(JSON.stringify(old))!;
      expect(Object.values(s.warriors).every((w) => ['gaikotsu', 'onibi'].includes(w.defId) || w.hp === G.maxHpOf(w))).toBe(true);
      expect([s.version, s.phase, s.event, s.relics, s.sites]).toEqual([G.SAVE_VERSION, 'player', null, [], { noticed: [], done: [] }]);
    }
  });
  it('SITES is keyed by place', () => { expect(SITES.taki.title).toBeTruthy(); });
});
