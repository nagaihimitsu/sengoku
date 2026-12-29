import { CARDS, isJunk } from '../src/data/cards';
import { PROVISIONAL as P } from '../src/data/config';
import { foeOf } from '../src/data/foes';
import { mustChoose } from '../src/data/growth';
import { DUNGEONS, DUNGEON_SITES } from '../src/data/dungeons';
import { ITEMS } from '../src/data/items';
import { leanings, stylesFor, stylesOf } from '../src/data/styles';
import { alive, attackPreview, ballOf, attemptCapture, breakFree, canBreakFree, canCapture, canPlay, canUseTechnique, choose, costOf, effectsOf, endTurn, heldBy, hitsOf, isAttack, isAttacking, itemRefusal, marching, moveOf, needsTarget, passive, playCard, tailsOf, techniqueOf, useItem, useTechnique, wet } from '../src/engine/battle';
import * as D from '../src/engine/dungeon';
import * as Shop from '../src/engine/shop';
import * as Sites from '../src/engine/sites';
import * as G from '../src/engine/strategy';
import { TERRITORIES } from '../src/data/territories';
import { FACTIONS, MAJORS } from '../src/data/factions';
import type { BattleState, GameState, LeaderMod, Unit, WarriorState } from '../src/engine/types';
import type { HasRng } from '../src/engine/rng';

/** Road steps from every space to the nearest rival capital still standing. */
function distances(s: GameState, stars = false): Record<string, number> {
  const q = [...MAJORS.filter((f) => f !== s.player && s.owner[FACTIONS[f].capital!] !== s.player).map((f) => FACTIONS[f].capital!), ...(stars ? G.burning(s).map((x) => x.site) : [])];
  const d: Record<string, number> = Object.fromEntries(q.map((t) => [t, 0]));
  for (const u of q) for (const v of TERRITORIES[u].adjacent) if (!(v in d)) { d[v] = d[u] + 1; q.push(v); }
  return d;
}

/** Enemy damage announced against each ally, before block. A confused enemy is no danger to the party. */
export function threat(b: BattleState): Map<number, number> {
  const m = new Map<number, number>(), add = (i: number, n: number) => m.set(i, (m.get(i) ?? 0) + n);
  const us = alive(b, 'ally'), bait = us.find((a) => a.status.taunt > 0);
  for (const f of alive(b, 'enemy')) {
    if (f.status.stun || !f.intent || (f.status.confuse && isAttacking(f)) || (f.status.trap >= f.hp && isAttacking(f)) || f.status.doom >= f.hp) continue;
    const mv = moveOf(f);
    if (!mv) { if (f.intent.type === 'technique' && !f.status.seal) us.forEach((a) => add(a.index, 9)); continue; }
    for (const e of mv.effects) if (e.type === 'damage') {
      const hits = hitsOf(f, e), one = attackPreview(b, f);
      const on = (a: Unit) => add(a.index, a.status.mist ? hits : one * Math.max(0, hits - a.status.evade) * (a.status.vuln ? 1.4 : 1));
      if (e.target === 'all') us.forEach(on); else if (e.target === 'held') heldBy(b, f).forEach(on); else on(bait ?? b.units[f.intent.target!]);
    }
  }
  return m;
}
/** Worth per remaining round of one unit of everything that lasts, in points of damage. */
const LASTING: Partial<Record<LeaderMod, number>> = {
  combo3Block: 0.8, attackBlock: 5, kenkiHurt: 5, bigBonus: 0.5, desperate: 0.5, combo3Strike: 0.8, attackBleed: 6, kenkiTurn: 6, comboEnergy: 4, bloodEnergy: 3, riposteTurn: 1.6,
  zeroBonus: 2.5, attackPoison: 7, trapBonus: 0.8, discardStrike: 1.6, discardBlock: 4.5, evadeStrike: 0.6, poisonSpread: 4, vulnBonus: 1.2, turnPoison: 6, turnEcho: 11, cardBlock: 9, cardPoison: 7, turnStar: 7, keepHand: 6,
  exhaustBlock: 2, exhaustCard: 6, skillBurn: 9, turnJunk: -1, manaBlock: 9, junkStrike: 0.5, exhaustDraw: 4, turnDoom: 1.4, exhaustStrike: 1.5, manaRegen: 0.35, shikiSlots: 3, shikiBonus: 4, turnShiki: 9, doomSpread: 0.3,
  critGauge: 2.2, noAttackEnergy: 3, openerVuln: 8, magicBonus: 1.2, summonBlock: 1.3, poisonBonus: 1.8, shuffleEnergy: 2.5, turnBlock: 1.8, armor: 2.2,
  emptyDraw: 2, keepBlockPct: 0.12, might: 3, turnDraw: 6, turnEnergy: 11, secondWind: 3,
  gunBonus: 2, loadTurn: 4, loadBlock: 2, emptyLoad: 2.4, shotStrike: 3.5, volley: 1.6, cannonBonus: 1.6, splashBonus: 1.1, powderTurn: 1, gunPierce: 4, gunThrough: 5, barrage: 2.1,
  kenkiKeep: 0.09, kenkiGuard: 2.6, bloodStrike: 1.5, riposteKeep: 9, riposteDraw: 6, trapKeep: 0.1, turnTrap: 1.5, turnEvade: 9, junkBlock: 0.8, junkFuel: 3.5, gunSplash: 1.7, combo3Draw: 5, bigBlock: 1.3, bigCheap: 5, bleedKeep: 9, evadeDraw: 5, manaStrike: 3.5,
};
/** Worth of one unit for every technique that is still to be used: each works once in a battle. */
const PER_TECHNIQUE: Partial<Record<LeaderMod, number>> = { techBlock: 1.1, techStrike: 1.4, techDraw: 4, techEnergy: 5 };
/** Lasting effects that make use of states and curses. */
const junky = (b: BattleState) => !!(b.stances.junkStrike || b.stances.junkBlock || b.stances.junkFuel);
/** What one card used up is worth later on: a good deal to those who own a card that counts them. */
const ashes = (b: BattleState) => ([...b.hand, ...b.draw, ...b.discard].some((c) => { const e = CARDS[c.id].effect; return e.type === 'damage' && e.per === 'exhausted'; }) ? 2.5 : 0.2);
/** Worth of a measure of powder: more to those who own a gun that makes the most of it. */
const hefty = (b: BattleState) => ([...b.hand, ...b.draw, ...b.discard].some((c) => { const e = CARDS[c.id].effect; return e.type === 'damage' && (e.heft ?? 1) > 1; }) ? 1.1 : 0.75);
/**
 * 剣気 strengthens every blow for the rest of the battle: its worth is the rounds it saves. It must never outweigh the blows themselves, or
 * the bot would hoard it and stop striking (it did, and lost every battle of a party that gains a lot of it).
 */
const spirited = (b: BattleState) => { const left = alive(b, 'enemy').reduce((n, u) => n + u.hp + u.block * 0.6, 0); return 12 * left * (1 / 30 - 1 / (30 + 3 * b.kenki)); };
/** With RUDE=1 the bot knows nothing of the enemies' ways: it strikes at the water in the dish of a kappa, and thinks neither of bones that get up again nor of a snowball that grows. */
const RUDE = !!globalThis.process?.env.RUDE;
/** How good a position is for the party, in points of damage. Knows statuses, resources and lasting effects, not single cards. */
export function outlook(b: BattleState): number {
  if (b.phase === 'won') return 900 + b.units.filter((u) => u.side === 'ally').reduce((n, u) => n + u.hp, 0);
  if (b.phase === 'lost') return -900;
  const foes = alive(b, 'enemy'), us = alive(b, 'ally'), t = threat(b);
  const long = Math.max(0.5, Math.min(6, foes.reduce((n, u) => n + u.hp + u.block, 0) / 38)), attacks = b.hand.filter((c) => isAttack(CARDS[c.id])).length;
  let v = 0;
  for (const u of b.units) if (u.bones && !RUDE) { // a heap that gets up again is work still to be done, unless the others are down before that
    const work = foes.reduce((n, x) => n + x.hp + x.block, 0), late = Math.min(1, work / (34 * u.bones));
    v -= late * 0.6 * ((u.maxHp * passive(u, 'bones')) / 100 / 2 ** (u.risen ?? 0) + 16);
  }
  for (const u of foes) {
    if (passive(u, 'swell') && !RUDE) v -= 70 * us.length * 0.62 ** (3 - ballOf(u)) * (0.35 + 0.65 * (u.hp + u.block) / u.maxHp) * (u.status.stun || (ballOf(u) === 3 && u.status.seal) ? 0.6 : 1); // three rounds to stop it
    const s = u.status, rot = Math.min(u.hp, (s.poison * (s.poison + 1)) / 2 * 0.8), marked = s.doom >= u.hp ? u.hp * 0.85 + 8 : Math.min(u.hp, s.doom) * 0.62;
    const left = Math.max(0, u.hp - Math.max(rot, marked) - Math.min(rot, marked) * 0.6);
    v -= left * (passive(u, 'guardian') ? 1.15 : 1) + 14 + (u.hp < 45 ? 0 : 4) + u.block * 0.6;
    v += Math.min(u.hp, s.trap) * (isAttacking(u) && !s.stun ? 0.9 : 0.6) + s.bleed * (1 + attacks * 0.6) + Math.min(4, s.vuln) * (1.5 + attacks) + Math.min(4, s.weak) * 2.2 + (s.seal ? (moveOf(u)?.special || u.intent?.type === 'technique' || foeSpecial(u) ? 7 : 1.5) : 0) + (s.confuse ? 8 : 0);
    if (passive(u, 'revive') && !u.revived) v -= (u.maxHp * passive(u, 'revive')) / 100 + 22; // it will rise again: that work is still to be done
    v -= (s.evade + s.focus) * 5 + u.grow * 0.6 + s.power * 2;
  }
  for (const u of us) {
    const d = (t.get(u.index) ?? 0), hurt = Math.max(0, d - u.block), s = u.status;
    v += u.hp * 0.9 - Math.min(u.hp, hurt) * 1.05 - (hurt >= u.hp ? 25 : 0) + Math.min(Math.max(0, u.block - d), 40) * (0.04 + (b.stances.keepBlockPct ?? 0) * 0.006);
    v += (b.stances.riposteKeep ? Math.min(60, s.riposte) * Math.min(2.5, long) * (d > 0 ? 0.6 : 0.35) : d > 0 ? s.riposte * 0.9 : s.riposte * 0.2) + s.thorns * long * 0.8 + Math.min(8, s.regen) * 1.2 + s.power * 1.6 + (s.focus ? 8 : 0) + s.evade * (d > 0 ? 2 : 5) + s.mist;
    v -= s.poison * 2 + s.bleed + s.weak * 2 + s.vuln * 3 + (s.doom >= u.hp ? 40 : s.doom * 0.6);
  }
  v += b.energy * 5 + Math.min(b.mana, 50) * 0.12 + Math.max(0, b.mana - 50) * 0.04 + b.gold * 0.03 + spirited(b) + b.freeTech * 5 + b.crit * 0.9 + b.echo.any * 9 + b.echo.attack * 9 + b.echo.skill * 8;
  if (b.school === 'gun') { // rounds are worth a shot each, as long as there is time and room to fire them
    const guns = [...b.hand, ...b.draw, ...b.discard].filter((c) => CARDS[c.id].ammo).length;
    v += Math.min(b.ammo, guns ? 6 : 0) * 3.4 + Math.min(b.powder, 40) * (guns ? hefty(b) : 0);
    for (const c of b.cannons) v += foes.reduce((n, u) => n + Math.min(u.hp + u.block * 0.6, c.value + (b.stances.cannonBonus ?? 0)), 0) * (c.turns > 1 ? 0.7 : 0.82);
  }
  v += b.next.energy * 8 + b.next.draw * 4 + b.next.block * us.length * 0.6 + b.next.mana * 0.1;
  for (const c of b.hand) { const d = CARDS[c.id]; v += c.web ? 0.5 : isJunk(d) ? (b.stances.junkFuel ? 3 : -1.5) : costOf(b, c) <= b.energy && d.mana <= b.mana ? (c.cost === 0 && d.energy ? 9 : d.rarity === 'token' ? 4.5 : 3.2) : d.keep ? 2 : 0.8; }
  for (const k of b.shiki) v += { fire: 5, water: 4.5, wind: 3, dark: 4.5 }[k] * Math.min(3, long) * 0.8 + 5;
  for (const [k, n] of Object.entries(b.stances)) v += (LASTING[k as LeaderMod] ?? 0) * n! * Math.max(0, long - 0.4) * 0.8;
  v -= [...b.draw, ...b.discard].filter((c) => isJunk(CARDS[c.id])).length * 2.5 * (junky(b) ? 0 : 1);
  v += b.exhausted.length * ashes(b) + b.freeCards * 4;
  for (const c of b.hand) v += (c.bonus ?? 0) * 0.6 + (c.price === 0 ? CARDS[c.id].energy * 3 : 0);
  v += b.items.reduce((n, id) => n + KEEP[ITEMS[id].rarity], 0); // an item in the bag is worth keeping for a harder fight
  // A technique works once in a battle: it waits until it can do most of what it is able to, unless the battle is nearly over.
  const unused = us.filter((u) => !u.techUsed), late = Math.min(1, long / 2);
  for (const u of unused) v += 0.6 * promise(u, foes.length, us.length) * late * (u.held === undefined ? 1 : 0.3);
  { const fox = marching(b); if (fox && !RUDE) v -= tailsOf(fox) * 3 - 12; } // what every round of peace costs later
  for (const [k, n] of Object.entries(PER_TECHNIQUE)) v += n * (b.stances[k as LeaderMod] ?? 0) * unused.length * late * 0.7;
  return v;
}
const KEEP = { common: 7, uncommon: 9, rare: 11 };
/** What a technique can do at its best, in points of damage: every blow landing, every wound there to be healed. */
const promise = (u: Unit, foes: number, friends: number) => techniqueOf(u).effects.reduce((n, e) => {
  const many = 'target' in e ? (e.target === 'all' ? foes : e.target === 'allies' ? friends : 1) : 1;
  return n + (e.type === 'damage' ? e.value * (e.hits ?? 1) * many : e.type === 'heal' ? e.value * many * 0.9 : e.type === 'block' ? e.value * many * 0.7 : e.type === 'status' && e.status === 'regen' ? e.value * many * 1.2 : 5);
}, 0);
const foeSpecial = (u: Unit) => foeOf(u.defId).moves.some((m) => m.special);
/** A battle is plain data all the way down. */
const clone = (x: unknown): unknown => {
  if (typeof x !== 'object' || x === null) return x;
  if (Array.isArray(x)) { const l = new Array(x.length); for (let i = 0; i < x.length; i++) l[i] = clone(x[i]); return l; }
  const o: Record<string, unknown> = {};
  for (const k in x) o[k] = clone((x as Record<string, unknown>)[k]);
  return o;
};
const copy = (b: BattleState) => clone(b) as BattleState;
/** Which cards to give up, keep or fetch when a card asks. */
const appeal = (id: string) => { const d = CARDS[id]; return isJunk(d) ? -5 : { starter: 0, token: 1, common: 2, uncommon: 3, rare: 4, legend: 6, curse: -5, status: -5 }[d.rarity] + d.energy * 0.3; };
export function answer(b: BattleState): number[] {
  const c = b.choice!, pile = c.from === 'offer' ? c.offer : b[c.from], cards = c.uids.map((u) => pile.find((x) => x.uid === u)!).sort((x, y) => appeal(y.id) - appeal(x.id));
  if (c.act === 'scry') return cards.filter((x) => appeal(x.id) < 0.5).map((x) => x.uid).slice(0, c.max);
  if (c.act === 'toss' || c.act === 'burn') { const glad = (x: { id: string }) => Number(!!CARDS[x.id][c.act === 'toss' ? 'onDiscard' : 'onBurn']); return cards.sort((x, y) => glad(x) - glad(y)).slice(-c.min).map((x) => x.uid); }
  return cards.slice(0, c.min).map((x) => x.uid);
}
type Act = { kind: 'card' | 'tech' | 'item' | /** out of the hand that holds them */ 'wrench'; id: string; uid: number; target: number | null };
export function perform(b: BattleState, a: Act, rng: HasRng): boolean {
  const ev = a.kind === 'card' ? playCard(b, a.uid, a.target, rng) : a.kind === 'item' ? useItem(b, a.uid, a.target, rng) : a.kind === 'wrench' ? breakFree(b, a.uid, rng) : useTechnique(b, a.uid, a.target, rng);
  while (ev && b.choice && b.phase === 'player') choose(b, answer(b), rng);
  return !!ev;
}
/** Everything that can be done now. */
function actsOf(b: BattleState): Act[] {
  const acts: Act[] = [], seen = new Set<string>();
  const add = (kind: Act['kind'], id: string, uid: number, need: 'enemy' | 'ally' | null) => { for (const t of need ? alive(b, need).map((u) => u.index) : [null]) acts.push({ kind, id, uid, target: t }); };
  for (const c of b.hand) { const key = `${c.id}/${c.bonus ?? 0}/${c.cost ?? ''}`; if (!canPlay(b, c) || seen.has(key)) continue; seen.add(key); add('card', c.id, c.uid, needsTarget(effectsOf(CARDS[c.id]))); }
  for (const u of alive(b, 'ally')) if (canUseTechnique(b, u)) add('tech', u.defId, u.index, needsTarget(techniqueOf(u).effects));
  for (const u of alive(b, 'ally')) if (canBreakFree(b, u)) add('wrench', u.defId, u.index, null);
  b.items.forEach((id, i) => { if (b.items.indexOf(id) === i && !itemRefusal(b, id)) add('item', id, i, needsTarget(ITEMS[id].effects)); });
  return acts;
}
/** What the hand and the energy left count for in the outlook: nothing any more once the turn is over. */
const idle = (b: BattleState) => { const x = { ...b, energy: 0, hand: b.hand.filter((c) => CARDS[c.id].keep) }; return b.phase === 'player' ? outlook(x) : outlook(b); };
/**
 * Thinks the whole turn through before the first move, the best few lines at a time: what a careful person does who sets one card up for
 * another. Used where the interplay of the cards is measured (tests/styles.ts); the campaigns are played move by move.
 */
export function bestLine(b: BattleState, rng: HasRng, width = 5): Act | null {
  let beam: Array<{ b: BattleState; first: Act | null }> = [{ b, first: null }], best: Act | null = null, top = idle(b) + 0.4;
  const seen = new Set<string>();
  for (let depth = 0; depth < 9 && beam.length; depth++) {
    const next: Array<{ b: BattleState; first: Act; v: number }> = [];
    for (const s of beam) for (const a of actsOf(s.b)) {
      const x = copy(s.b);
      if (!perform(x, a, { rng: rng.rng ^ 0x5bd1e995 })) continue;
      const key = `${x.hand.map((c) => c.uid).sort().join()}/${x.units.map((u) => `${u.hp}.${u.block}.${Object.values(u.status).join('')}`).join()}/${x.kenki}.${x.ammo}.${x.energy}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const first = s.first ?? a, end = idle(x);
      if (end > top) { top = end; best = first; }
      if (x.phase === 'player') next.push({ b: x, first, v: outlook(x) });
    }
    beam = next.sort((p, q) => q.v - p.v).slice(0, width);
  }
  return best;
}
/** Whether this turn is better spent without a blow: all who stand there have water in their dish. With somebody else among them who goes on striking, it is not worth it. */
const courteous = (b: BattleState) => !RUDE && !b.count.struck && alive(b, 'enemy').every(wet);
/**
 * Tries everything that can be done now on a copy of the battle and takes what improves the outlook most. `favour` marks a card under test.
 * When nothing is worth the energy any more, whatever is still better than letting the rest of it go to waste is played as well.
 */
function bestAct(b: BattleState, rng: HasRng, favour?: string): Act | null {
  const calm = courteous(b), acts = actsOf(b).map((a) => { const x = copy(b), done = perform(x, a, { rng: rng.rng ^ 0x5bd1e995 }); return { a, x: done && !(calm && x.count.struck) ? x : null }; });
  const top = (worth: (x: BattleState) => number, bonus: (a: Act) => number) => {
    let best: Act | null = null, gain = worth(b) + 0.4;
    for (const { a, x } of acts) if (x) { const v = worth(x) + bonus(a); if (v > gain) { gain = v; best = a; } }
    return best;
  };
  return top(outlook, (a) => (a.id === favour ? (a.kind === 'item' ? 12 : CARDS[a.id].effect.type === 'stance' ? 1 : 5) : 0)) ?? (b.energy > 0 ? top(idle, () => 0) : null);
}
/** Greedy player: used to exercise the whole game and to sanity-check balance. */
export function botBattle(b: BattleState, rng: HasRng, limit = 60, favour?: string, played = new Map<string, number>(), ahead = false): Map<string, number> {
  while (b.phase === 'player' && b.turn < limit) {
    for (let guard = 0; guard < 80 && b.phase === 'player'; guard++) {
      const cap = alive(b, 'enemy').sort((x, y) => x.hp - y.hp).find((u) => canCapture(b, u));
      if (cap) { attemptCapture(b, cap.index, rng); continue; }
      const next = ahead ? bestLine(b, rng) : bestAct(b, rng, favour);
      if (!next || !perform(b, next, rng)) break;
      if (next.kind === 'card' || next.kind === 'item') played.set(next.id, (played.get(next.id) ?? 0) + 1);
    }
    endTurn(b, rng);
  }
  if (b.phase === 'player') b.phase = 'lost';
  return played;
}
const RANK = { legend: 5, rare: 3, uncommon: 2, common: 1, starter: 0, token: 0, curse: -9, status: -9 };
/** Prefers cards of the styles the deck already leans to, as a person building a deck would; a mechanic without a style counts by its name. */
export function favourite(s: GameState, ids: string[]): string | null {
  const lean = Object.fromEntries(leanings(s.deck, s.player).map((x) => [x.style.id, x.n]));
  const fit = (id: string) => Math.max(0, ...stylesFor(CARDS[id]).map((x) => lean[x.id] ?? 0), ...stylesOf(s.player).filter((x) => x.free.includes(id)).map((x) => lean[x.id] ?? 0));
  return [...ids].sort((a, b) => RANK[CARDS[b].rarity] + 0.5 * fit(b) - RANK[CARDS[a].rarity] - 0.5 * fit(a))[0] ?? null;
}

/** Works through one step of a place's story with varied choices. True when it sends a party to fight. */
export function botSite(s: GameState): boolean {
  const e = s.event!;
  const weakest = () => { const at = (f: (id: string) => boolean) => s.deck.findIndex((id) => !CARDS[id].bound && f(id)); return [at((id) => isJunk(CARDS[id])), at((id) => id.startsWith('naguru')), at((id) => CARDS[id].rarity === 'starter'), at(() => true)].find((i) => i >= 0)!; };
  if (e.stage === 'choose') {
    const ok = Sites.currentOptions(s).map((o, i) => ({ o, i })).filter(({ o }) => Sites.affordable(s, o));
    if (!Sites.chooseOption(s, ok[(s.turn + s.sites.done.length) % ok.length].i)) throw new Error('choice refused');
  } else if (e.stage === 'pick') Sites.pickSiteCard(s, favourite(s, e.cards));
  else if (e.stage === 'remove' || e.stage === 'swap') Sites.giveUpCard(s, weakest());
  else if (e.stage === 'offer') Sites.giveUpItem(s, 0);
  else if (e.stage === 'party' && s.dungeon) { if (!D.fightInDungeon(s)) throw new Error('labyrinth fight refused'); return true; } else if (e.stage === 'party') {
    const g = G.tellerOf(s, e.site)!;
    const strong = (a: { defId: string; level: number; hp: number }, b: typeof a) => G.unitPower({ warriorId: null, ...b }) - G.unitPower({ warriorId: null, ...a });
    if (!Sites.startSiteFight(s, G.helpersAt(s, g).sort(strong).slice(0, 2).map((w) => w.id))) throw new Error('site fight refused');
    return true;
  } else Sites.leaveSite(s);
  return false;
}
/** Relics first, then thinning the deck, then one card; keeps a reserve for salaries. Returns the gold spent. */
export function botShop(s: GameState): number {
  const before = s.money, spare = (n: number) => s.money - n > 800;
  s.shop!.relics.forEach((r, i) => { if (spare(Shop.itemPrice(s, r))) Shop.buy(s, 'relics', i); });
  const junk = Math.max(s.deck.findIndex((c) => isJunk(CARDS[c]) && !CARDS[c].bound), s.deck.findIndex((c) => c.startsWith('naguru')));
  if (junk >= 0 && Shop.canRemove(s) && spare(Shop.removalPrice(s))) Shop.buyRemoval(s, junk);
  const c = s.shop!.cards.findIndex((x) => CARDS[x.id].rarity === 'rare' && spare(Shop.itemPrice(s, x)));
  if (c >= 0) Shop.buy(s, 'cards', c);
  const f = s.shop!.free.findIndex((x) => spare(Shop.itemPrice(s, x) + 600));
  if (f >= 0) Shop.buy(s, 'free', f);
  s.shop!.items.forEach((x, i) => { if (spare(Shop.itemPrice(s, x))) Shop.buy(s, 'items', i); });
  Shop.leaveShop(s);
  return before - s.money;
}

const seedsOf = (l: WarriorState[]) => l.map((w) => ({ warriorId: w.id, defId: w.defId, level: w.level, hp: w.hp }));
/** How the three would do against what waits further down, cards and relics included. */
const depthOdds = (s: GameState, site: string, party: WarriorState[]): number => {
  const d = s.dungeons[site], def = DUNGEONS[site], lord = D.nearLord(d), floor = lord ? 5 : D.restingFloor(d) + 1, level = D.dungeonLevel(s, floor) + (lord ? P.dungeonLordLevel : 0);
  const foes = lord ? def.boss.foes : def.packs.find((p) => p.floors[0] <= floor && floor <= p.floors[1])!.foes;
  return G.winChance(seedsOf(party), foes.map((defId, i) => ({ warriorId: null, defId, level: level + (i ? 0 : 1) }))) + 0.012 * (s.deck.length - 11 + 2 * s.relics.length);
};
/** One step in a labyrinth: on while the three are well, home when they are not. True when it leads to a fight. */
export function botDungeon(s: GameState): boolean {
  const r = s.dungeon!, d = s.dungeons[r.site], up = D.partyOf(s), worst = [...up].sort((a, b) => G.hpShare(a) - G.hpShare(b))[0], pill = s.items.findIndex((id) => D.healOf(id));
  if (r.stage !== 'out' && worst && G.hpShare(worst) < 0.5 && pill >= 0 && D.mend(s, pill, worst.id)) return false;
  if (r.stage === 'out') D.leaveDungeon(s);
  else if (r.stage === 'gate') { if (up.reduce((n, w) => n + G.hpShare(w), 0) / 3 < (D.nearLord(d) ? 0.85 : 0.6) || depthOdds(s, r.site, up) < 0.42) D.goHome(s); else D.descend(s); }
  else if (r.stage === 'walk') D.explore(s);
  else if (r.stage === 'loot' || r.stage === 'spoils') { const l = D.lootNow(s)!, card = favourite(s, l.cards); if (!(l.relic && (s.turn % 2 || !card) ? D.takeLoot(s, 'relic', l.relic) : card ? D.takeLoot(s, 'card', card) : D.takeLoot(s, 'item', l.item!))) throw new Error('loot refused'); }
  else if (r.stage === 'chest' && D.openChest(s) !== 'mimic') return false;
  else { if (!D.fightInDungeon(s)) throw new Error('labyrinth fight refused'); return true; }
  return false;
}

type ByStrength = (a: { defId: string; level: number; hp: number }, b: { defId: string; level: number; hp: number }) => number;
/** The three to march: of the undeployed, nobody close to falling. */
const marchers = (s: GameState, strong: ByStrength) => {
  const pool = G.sortiePool(s).sort(strong), fit = pool.filter((w) => G.hpShare(w) > 0.6);
  return (fit.length >= 3 ? fit : pool).slice(0, 3);
};
/** Before the rivals move: whoever holds the seat stays, everybody else is posted as the game itself proposes (engine/posting.ts), and three stay free to march. */
function station(s: GameState, govern = true) {
  const seat = FACTIONS[s.player].capital!, lord = G.guardOf(s, seat);
  for (const w of G.roster(s, s.player)) if (w.territory && !(w === lord && G.hpShare(w) > 0.5)) G.assign(s, w.id, null);
  const list = G.suggestPosts(s).filter((p) => govern || p.role === 'defense');
  if (G.applyPosts(s, list) !== list.length) throw new Error('posting refused');
}

/** Everything a campaign offers besides marching on the next capital. To find out what a thing is worth, the bot goes without it (tests/choices.ts). */
export type Pastime = 'cards' | 'shop' | 'stories' | 'recruits' | 'admins' | 'items' | 'dungeon' | 'stars';
export interface BotWays {
  /** sends the wounded out as if they were well */ ignoreWounds?: boolean; /** how many people it cares to pay */ hands?: number;
  without?: Pastime[]; /** takes the first card offered instead of one for its style */ anyCard?: boolean; /** leaves the capitals alone until it holds this many lands */ landsFirst?: number; /** unites the whole country before it calls the lord of the heavens */ unite?: boolean;
  /** a battle has been played and not yet settled */ fought?: (s: GameState, before: FightBefore) => void;
}
export interface FightBefore { /** at the seat of a nation: percent of their HP the lord there had left, which lord it is for the player, and how many places the player held */ seat?: { left: number; nth: number; lands: number }; turn: number; hp: number; owner: string | null; foes: string[]; cards: number; /** strength of the attackers over that of the defenders */ odds: number }
export function botGame(s: GameState, maxTurns: number, check: (s: GameState) => void = () => {}, ways: BotWays = {}) {
  const { ignoreWounds = false, hands = 16, landsFirst = 20, unite = false } = ways, off = (x: Pastime) => !!ways.without?.includes(x);
  const stats = { battles: 0, wins: 0, turns: 0, bossTries: 0, battleTurns: 0, defenses: 0, defWins: 0, shops: 0, spent: 0, visits: 0, siteFights: 0, recruits: 0, wages: 0, built: 0, descents: 0, deepFights: 0, deepWins: 0, lords: 0, lordWins: 0, parted: 0, rests: 0 };
  const strong = (a: { defId: string; level: number; hp: number }, b: typeof a) => G.unitPower({ warriorId: null, ...b, ...(ignoreWounds ? { hp: undefined } : {}) }) - G.unitPower({ warriorId: null, ...a, ...(ignoreWounds ? { hp: undefined } : {}) });
  let marched = s.turn; // the longer it has sat still, the more it dares
  let patience: number | undefined; // how long it gets its people ready for the last battle
  const might = (l: WarriorState[]) => l.reduce((n, w) => n + G.strength(w), 0), whole = (w: WarriorState) => ({ ...w, hp: G.maxHpOf(w) });
  /** A lord is worth an attempt with three who are in good shape, whatever the odds say: what they get done stays done. */
  const daring = () => { const best = G.roster(s, s.player).map(whole).sort(strong).slice(0, 3); return G.territoriesOf(s, s.player).length >= landsFirst && might(marchers(s, strong)) >= 0.6 * might(best); };
  for (let i = 0; i < 5000 && s.turn <= maxTurns && s.phase !== 'gameover' && s.phase !== 'victory'; i++) {
    while (G.overladen(s)) { const r = s.items.map((id) => KEEP[ITEMS[id].rarity]); G.dropItem(s, r.indexOf(Math.min(...r))); }
    if (G.mustPart(s)) { if (!G.dismissAll(s, [...G.roster(s, s.player), ...G.held(s)].sort(strong).slice(-G.surplus(s)).map((w) => w.id))) throw new Error('parting refused'); stats.parted++; check(s); }
    if (s.phase === 'player') {
      for (const w of G.roster(s, s.player)) if (mustChoose(w)) G.choosePath(s, w.id, (w.defId.length % 2) as 0 | 1);
      s.promotions = [];
      const story = off('stories') ? undefined : Sites.availableSites(s)[0];
      if (story && Sites.visitSite(s, story)) { stats.visits++; check(s); continue; }
      const { income, salary } = G.forecast(s);
      const hire = G.recruitsOf(s.player).filter((id) => G.canRecruit(s, id) && G.recruitPrice(s, id) + 1000 < s.money).sort((a, b) => G.recruitPrice(s, b) - G.recruitPrice(s, a))[0];
      if (!off('recruits') && hire && income - salary > 300 && G.roster(s, s.player).length < hands) { stats.recruits++; stats.wages += G.recruitPrice(s, hire); G.recruit(s, hire); }
      for (let free = G.territoriesOf(s, 'neutral').find((t) => G.canOccupy(s, t)); free; free = G.territoriesOf(s, 'neutral').find((t) => G.canOccupy(s, t))) if (!G.occupy(s, free)) throw new Error('occupation refused');
      const far = distances(s, !off('stars')), edge = Math.min(0.25, 0.012 * (s.deck.length - 11 + 2 * s.relics.length)); // cards and relics count too
      const able = G.targetsOf(s, s.player)
        .filter((t) => !G.guardOf(s, t) || G.sortiePool(s).length)
        .map((t) => ({ t, p: G.guardOf(s, t) ? G.winChance(marchers(s, strong).map((w) => ({ warriorId: w.id, defId: w.defId, level: w.level, hp: ignoreWounds ? undefined : w.hp })), G.defenseParty(s, t)) + edge : 1 }))
        .filter((x) => !G.seatOf(s, x.t))
        .filter((x) => x.p > 0.42 - 0.02 * Math.max(0, s.turn - marched - 2))
        .sort((x, y) => y.p - far[y.t] * 0.25 - (x.p - far[x.t] * 0.25)); // march on the nearest rival capital
      if (G.mayCall(s) && (!unite || G.united(s) || s.turn > 70) && (G.heavenFit(s).length >= 9 || s.turn >= (patience ??= s.turn + 6))) { G.openFinale(s); continue; }
      const seat = daring() ? G.targetsOf(s, s.player).filter((t) => G.seatOf(s, t)).sort((a, b) => G.lordLeft(s, a) - G.lordLeft(s, b))[0] : undefined, target = seat ? { t: seat, p: 1 } : able[0];
      for (const t of DUNGEON_SITES) if (!off('dungeon') && D.doorOpen(s, t) && s.owner[t] === s.player && !G.tellerOf(s, t)) { const w = G.reserves(s, s.player).sort(strong).slice(3).pop(); if (w) G.assign(s, w.id, t, 'admin'); } // somebody has to hold the castle over a labyrinth
      const deep = off('dungeon') ? undefined : DUNGEON_SITES.find((t) => !D.entryRefusal(s, t));
      if (deep) {
        const three = D.dungeonPool(s, deep).filter((w) => w.territory !== FACTIONS[s.player].capital && G.hpShare(w) > 0.8).sort(strong).slice(0, 3);
        if (three.length === 3 && depthOdds(s, deep, three) > 0.5 && D.enterDungeon(s, deep, three.map((w) => w.id))) { stats.descents++; check(s); continue; }
      }
      if (G.canAct(s) && target) {
        const party = marchers(s, strong).map((w) => w.id);
        marched = s.turn;
        if (!G.startAttack(s, target.t, G.guardOf(s, target.t) ? party : [])) throw new Error('attack refused');
      } else {
        station(s, !off('admins'));
        G.endPlayerTurn(s);
      }
    } else if (s.phase === 'ai') G.stepAi(s);
    else if (s.phase === 'defenseSelect') {
      if (!G.startDefense(s, G.reinforcements(s, s.pending!.territory).sort(strong).slice(0, 2).map((w) => w.id))) throw new Error('defence refused');
    } else if (s.phase === 'bossSelect' && !s.finale) {
      if (unite || G.heavenFit(s).length < 9) { if (!G.uniteFirst(s)) throw new Error('uniting refused'); } else G.openFinale(s);
    } else if (s.phase === 'bossSelect') {
      if (!s.finale!.teams) { // it waits while that costs little, and as long as those who matter are hurt
        const best = G.roster(s, s.player).sort(strong).slice(0, 9), well = best.reduce((n, w) => n + G.hpShare(w), 0) / Math.max(1, best.length);
        if (well < 0.85 && G.nextNight(s) * 3 <= G.territoriesOf(s, s.player).length) { G.restBeforeFinale(s); stats.rests++; check(s); continue; }
        stats.bossTries++;
        if (!G.beginFinale(s, G.suggestTeams(s))) throw new Error('teams refused');
      }
      if (!G.fightFinale(s)) throw new Error('last battle refused');
    }
    else if (s.phase === 'battle') {
      const kind = s.battle!.kind, lord = s.dungeon?.stage === 'boss';
      if (off('items')) s.battle!.items = [];
      const us = s.battle!.units.filter((u) => u.side === 'ally'), them = s.battle!.units.filter((u) => u.side === 'enemy'), power = (l: Unit[]) => l.reduce((n, u) => n + G.unitPower({ warriorId: null, defId: u.defId, level: u.level, hp: u.hp }), 0);
      const at = kind === 'offense' ? s.battle!.territory : null, before: FightBefore = { ...(at && G.seatOf(s, at) ? { seat: { left: G.lordLeft(s, at), nth: s.conqueredCapitals.length + 1, lands: G.territoriesOf(s, s.player).length } } : {}), turn: s.turn, hp: us.reduce((n, u) => n + u.hp / u.maxHp, 0) / us.length, owner: s.battle!.territory ? s.owner[s.battle!.territory] : null, foes: them.map((u) => u.defId), cards: 0, odds: power(us) / power(them) };
      before.cards = [...botBattle(s.battle!, s).values()].reduce((n, x) => n + x, 0);
      ways.fought?.(s, before);
      stats.battles++; stats.battleTurns += s.battle!.turn; if (s.battle!.phase === 'won') stats.wins++;
      if (kind === 'defense') { stats.defenses++; if (s.battle!.phase === 'won') stats.defWins++; }
      if (s.dungeon) { stats.deepFights++; stats.deepWins += Number(s.battle!.phase === 'won'); if (lord) { stats.lords++; stats.lordWins += Number(s.battle!.phase === 'won'); } }
      G.finishBattle(s);
    } else if (s.phase === 'result') G.closeResult(s, off('cards') || s.deck.length >= 24 ? null : ways.anyCard ? s.result!.cards[0] ?? null : favourite(s, s.result!.cards), s.result!.relics[0] ?? null);
    else if (s.phase === 'event') { if (botSite(s)) stats.siteFights++; }
    else if (s.phase === 'dungeon') botDungeon(s);
    else if (s.phase === 'shop') { stats.shops++; if (off('shop')) Shop.leaveShop(s); else stats.spent += botShop(s); }
    check(s);
  }
  stats.turns = s.turn; stats.built = Object.values(s.built).reduce((n, x) => n + x, 0);
  return stats;
}
