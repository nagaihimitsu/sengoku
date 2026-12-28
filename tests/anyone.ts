// Somebody who presses whatever can be pressed, sensible or not: for tests about the state, not about balance (that is what bot.ts is for).
import { CARDS } from '../src/data/cards';
import { FACTIONS } from '../src/data/factions';
import { ITEMS } from '../src/data/items';
import { TERRITORY_IDS } from '../src/data/territories';
import * as B from '../src/engine/battle';
import * as D from '../src/engine/dungeon';
import * as Shop from '../src/engine/shop';
import * as Sites from '../src/engine/sites';
import * as G from '../src/engine/strategy';
import type { BattleState, Effect, GameState } from '../src/engine/types';
import { botBattle } from './bot';

/** Their own dice, apart from those of the campaign: the same number in front makes them do the same again. */
export class Dice {
  constructor(public at: number) {}
  roll() { this.at = (this.at * 1103515245 + 12345) & 0x7fffffff; return this.at / 0x7fffffff; }
  maybe(share: number) { return this.roll() < share; }
  below(n: number) { return Math.floor(this.roll() * n); }
  of<T>(list: readonly T[]): T { return list[this.below(list.length)]; }
  some<T>(list: readonly T[], n: number): T[] { const left = [...list], out: T[] = []; while (left.length && out.length < n) out.push(left.splice(this.below(left.length), 1)[0]); return out; }
}

function fight(s: GameState, b: BattleState, dice: Dice) {
  if (b.phase !== 'player') { G.finishBattle(s); return; }
  if (b.choice) { B.choose(b, dice.some(b.choice.uids, b.choice.min + dice.below(b.choice.max - b.choice.min + 1)), s); return; }
  if (b.turn > 6 || dice.maybe(0.02)) { botBattle(b, s); return; } // enough of it: the bot sees it through
  if (dice.maybe(0.01) && B.canRetreat(b)) { B.retreat(b); return; }
  const at = (effects: Effect[]) => { const side = B.needsTarget(effects); return side ? dice.of(B.alive(b, side)).index : null; };
  const acts: Array<() => unknown> = [
    ...b.hand.filter((h) => B.canPlay(b, h)).map((h) => () => B.playCard(b, h.uid, at(B.effectsOf(CARDS[h.id])), s)),
    ...B.alive(b, 'ally').filter((u) => B.canUseTechnique(b, u)).map((u) => () => B.useTechnique(b, u.index, at(B.techniqueOf(u).effects), s)),
    ...b.items.flatMap((id, i) => (B.itemRefusal(b, id) ? [] : [() => B.useItem(b, i, at(ITEMS[id].effects), s)])),
    ...B.alive(b, 'enemy').filter((u) => B.canCapture(b, u)).map((u) => () => B.attemptCapture(b, u.index, s)),
  ];
  if (!acts.length || dice.maybe(0.12)) B.endTurn(b, s); else dice.of(acts)();
}
function onTheMap(s: GameState, dice: Dice) {
  const mine = G.territoriesOf(s, s.player), people = G.roster(s, s.player), best = (l: ReturnType<typeof G.roster>) => [...l].sort(G.byStrength).slice(0, 3).map((w) => w.id), what = dice.roll();
  if (what < 0.05) { const id = dice.of(G.recruitsOf(s.player).filter((x) => G.canRecruit(s, x))); if (id) G.recruit(s, id); }
  else if (what < 0.2) { const w = dice.of(people); if (w) G.assign(s, w.id, dice.maybe(0.2) ? null : dice.of(mine), dice.of(['defense', 'admin'] as const)); }
  else if (what < 0.25) G.applyPosts(s, G.suggestPosts(s));
  else if (what < 0.27) { const w = dice.of(people); if (w) G.dismiss(s, w.id); }
  else if (what < 0.4) { const t = Sites.availableSites(s)[0]; if (t) Sites.visitSite(s, t); }
  else if (what < 0.5) { const t = Object.keys(s.dungeons).find((x) => !D.entryRefusal(s, x)); if (t) D.enterDungeon(s, t, best(D.dungeonPool(s, t))); }
  else if (what < 0.85) { const t = dice.of(G.targetsOf(s, s.player)); if (t && !G.occupy(s, t)) G.startAttack(s, t, dice.maybe(0.8) ? best(G.sortiePool(s)) : dice.some(G.sortiePool(s), 1 + dice.below(3)).map((w) => w.id)); }
  else if (what < 0.87) { if (G.mayCall(s)) G.openFinale(s); }
  else { const seat = FACTIONS[s.player].capital!; if (!G.guardOf(s, seat) && people[0]) G.assign(s, people[0].id, seat); G.endPlayerTurn(s); }
}
/** One thing after another; everything goes through the same doors as the screens. */
export function pressOn(s: GameState, dice: Dice) {
  if (G.overladen(s)) { G.dropItem(s, dice.below(s.items.length)); return; }
  if (G.mustPart(s)) { // above all those who have just fought
    const ids = [...G.roster(s, s.player), ...G.held(s)].map((w) => w.id), fought = ids.filter((id) => s.result?.exp.some((x) => x.warriorId === id));
    G.dismissAll(s, dice.some(fought.length >= G.surplus(s) && dice.maybe(0.6) ? fought : ids, G.surplus(s))); return;
  }
  if (s.phase === 'player') onTheMap(s, dice);
  else if (s.phase === 'ai') G.stepAi(s);
  else if (s.phase === 'defenseSelect') { const t = s.pending!.territory; G.startDefense(s, dice.some(G.reinforcements(s, t), dice.below(3)).map((w) => w.id)); }
  else if (s.phase === 'battle') fight(s, s.battle!, dice);
  else if (s.phase === 'result') { const r = s.result!; G.closeResult(s, dice.maybe(0.5) ? r.cards[0] ?? null : null, r.capitalBonus ? r.relics[0] ?? null : null); }
  else if (s.phase === 'shop') { for (let i = 0; i < 4; i++) Shop.buy(s, dice.of(['cards', 'free', 'relics', 'items'] as const), dice.below(4)); if (dice.maybe(0.3)) Shop.buyRemoval(s, dice.below(s.deck.length)); Shop.leaveShop(s); }
  else if (s.phase === 'event') {
    const e = s.event!;
    if (e.stage === 'choose') { const l = Sites.currentOptions(s); Sites.chooseOption(s, dice.of(l.map((_, i) => i).filter((i) => Sites.affordable(s, l[i])))); }
    else if (e.stage === 'pick') Sites.pickSiteCard(s, dice.maybe(0.5) ? null : dice.of(e.cards));
    else if (e.stage === 'offer') Sites.giveUpItem(s, 0);
    else if (e.stage === 'remove' || e.stage === 'swap') Sites.giveUpCard(s, dice.below(s.deck.length));
    else if (e.stage !== 'party') Sites.leaveSite(s);
    else if (s.dungeon) D.fightInDungeon(s);
    else Sites.startSiteFight(s, dice.some(G.helpersAt(s, G.tellerOf(s, e.site)!), dice.below(3)).map((w) => w.id));
  } else if (s.phase === 'dungeon') {
    const { stage } = s.dungeon!;
    if (dice.maybe(0.1)) D.takeLead(s, dice.of(D.partyOf(s)).id);
    if (stage === 'gate') { if (dice.maybe(0.8)) D.descend(s); else D.goHome(s); }
    else if (stage === 'walk') D.explore(s);
    else if (stage === 'chest') { if ((dice.maybe(0.7) || !D.passChest(s)) && D.openChest(s) === 'mimic') D.fightInDungeon(s); }
    else if (stage === 'foe' || stage === 'boss') D.fightInDungeon(s);
    else if (stage === 'loot' || stage === 'spoils') { const l = D.lootNow(s)!, [kind, id] = dice.of([...(l.item ? [['item', l.item] as const] : []), ...(l.relic ? [['relic', l.relic] as const] : []), ...l.cards.map((c) => ['card', c] as const)]); D.takeLoot(s, kind, id); }
    else D.leaveDungeon(s);
  } else if (s.phase === 'bossSelect') {
    if (!s.finale) { if (dice.maybe(0.6)) G.uniteFirst(s); else G.openFinale(s); }
    else if (s.finale.teams) G.fightFinale(s);
    else if (dice.maybe(0.5) || !G.beginFinale(s, G.suggestTeams(s))) G.restBeforeFinale(s);
  }
}

const twice = (l: unknown[]) => new Set(l).size !== l.length, whole = (n: number, from: number, to = Infinity) => Number.isInteger(n) && n >= from && n <= to;
/** What is wrong with a state, whatever has been pressed before; nothing, as a rule. */
export function faults(s: GameState): string[] {
  const out: string[] = [], wrong = (is: boolean, what: string) => { if (is) out.push(what); }, people = Object.values(s.warriors), b = s.battle;
  for (const [id, w] of Object.entries(s.warriors)) {
    wrong(w.id !== id || !whole(w.hp, 1, G.maxHpOf(w)) || !whole(w.level, 1) || !whole(w.exp, 0), `${id}: ${w.hp} HP, level ${w.level}, ${w.exp} exp`);
    wrong(!!w.territory && (s.owner[w.territory] !== w.faction || !G.usable(w)), `${id} holds a post in ${w.territory}`);
    wrong(G.isNamed(w.defId) && people.some((x) => x !== w && x.defId === w.defId), `${id} exists twice`);
  }
  for (const t of TERRITORY_IDS) for (const role of ['defense', 'admin'] as const) wrong(people.filter((w) => w.territory === t && w.role === role).length > 1, `two people do the same in ${t}`);
  for (const t of TERRITORY_IDS) { const n = people.filter((w) => w.territory === t && w.role === 'escort').length; wrong(n > 2 || (n > 0 && (s.owner[t] === s.player || !G.guardOf(s, t))), `${n} escorts in ${t}`); }
  wrong(people.some((w) => w.role === 'escort' && !w.territory), 'an escort of nobody');
  for (const k of ['relics', 'eliminated', 'conqueredCapitals', 'looted'] as const) wrong(twice(s[k]), `${k} hold something twice`);
  for (const f of s.eliminated) wrong(G.territoriesOf(s, f).length > 0, `${f} is gone and still holds land`);
  wrong(!whole(s.money, 0), `money ${s.money}`); wrong(!whole(s.actions, 0, G.maxActions(s)), `actions ${s.actions}`);
  wrong(Object.values(s.built).some((n) => !whole(n, 1, 3)), 'a step of development that does not exist');
  for (const k of ['battle', 'result', 'shop'] as const) wrong(!!s[k] && s.phase !== k, `a ${k} is left behind in ${s.phase}`);
  wrong(s.phase === 'player' && !!(s.pending || s.event || s.dungeon || s.queue.length), 'something is left over on the map');
  if (b) {
    const cards = [...b.draw, ...b.hand, ...b.discard, ...b.exhausted, ...(b.playing ? [b.playing.used] : [])].map((c) => c.uid);
    wrong(twice(cards), 'a card exists twice'); wrong(b.purse !== s.money || b.purse + b.gold < 0, `purse ${b.purse}, gold ${b.gold}`); wrong(!whole(b.energy, 0) || !whole(b.mana, 0, 100), `energy ${b.energy}, mana ${b.mana}`);
    for (const u of b.units) wrong(!whole(u.hp, u.state === 'up' ? 1 : 0, u.maxHp) || !whole(u.block, 0) || Object.values(u.status).some((n) => !whole(n!, 0)), `${u.defId}: ${u.hp}/${u.maxHp} HP, ${u.block} block`);
  }
  return out;
}
