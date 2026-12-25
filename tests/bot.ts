import { CARDS } from '../src/data/cards';
import { RECRUIT_IDS, WARRIORS } from '../src/data/warriors';
import { alive, attackPreview, attemptCapture, canCapture, canPlay, canUseTechnique, cardDamage, countPer, endTurn, isAttack, moveOf, passive, playCard, techniqueCost, useTechnique } from '../src/engine/battle';
import * as Shop from '../src/engine/shop';
import * as Sites from '../src/engine/sites';
import * as G from '../src/engine/strategy';
import { TERRITORIES } from '../src/data/territories';
import { FACTIONS, MAJORS } from '../src/data/factions';
import type { BattleState, GameState, Unit } from '../src/engine/types';
import type { HasRng } from '../src/engine/rng';

/** Road steps from every space to the nearest rival capital still standing. */
function distances(s: GameState): Record<string, number> {
  const q = MAJORS.filter((f) => f !== s.player && s.owner[FACTIONS[f].capital!] !== s.player).map((f) => FACTIONS[f].capital!);
  const d: Record<string, number> = Object.fromEntries(q.map((t) => [t, 0]));
  for (const u of q) for (const v of TERRITORIES[u].adjacent) if (!(v in d)) { d[v] = d[u] + 1; q.push(v); }
  return d;
}

/** Enemy damage announced against each ally, before block. */
export function threat(b: BattleState): Map<number, number> {
  const m = new Map<number, number>(), add = (i: number, n: number) => m.set(i, (m.get(i) ?? 0) + n);
  const bait = alive(b, 'ally').find((a) => a.status.taunt > 0);
  for (const f of alive(b, 'enemy')) {
    if (f.status.stun || !f.intent) continue;
    const mv = moveOf(f);
    if (!mv) { if (f.intent.type === 'technique') alive(b, 'ally').forEach((a) => add(a.index, 9)); continue; }
    for (const e of mv.effects) if (e.type === 'damage') {
      const n = attackPreview(b, f) * (e.hits ?? 1);
      if (e.target === 'all') alive(b, 'ally').forEach((a) => add(a.index, n)); else add(bait?.index ?? f.intent.target!, n);
    }
  }
  return m;
}
/** Rough worth of playing a card now, in points of damage. Knows every kind of effect, so any deck can be measured. */
export function cardWorth(b: BattleState, id: string): { worth: number; target: number } {
  const c = CARDS[id], e = c.effect, foes = alive(b, 'enemy').sort((x, y) => x.hp - y.hp), us = alive(b, 'ally');
  const t = threat(b), danger = us.map((u) => ({ u, d: Math.max(0, (t.get(u.index) ?? 0) - u.block) })).sort((x, y) => y.d - x.d);
  const open = danger.reduce((n, x) => n + x.d, 0), weakest = danger[0];
  const long = Math.max(0, 6 - b.turn), attacks = b.hand.filter((x) => isAttack(CARDS[x.id])).length;
  // Shields first: whoever protects the others is the best target; then the one closest to falling.
  const aim = (f: (u: Unit) => number) => foes.map((u) => ({ u, w: f(u) })).sort((x, y) => y.w - x.w)[0];
  const foe = (u: Unit) => (u.hp < 40 ? 1.15 : 1) * (passive(u, 'guardian') ? 1.25 : 1) * (1 - Math.min(0.5, u.def * 0.012));
  const out = (worth: number, target = foes[0].index) => ({ worth: worth - (c.blood ?? 0) * 0.8 - c.mana * 0.12, target });
  switch (e.type) {
    case 'damage': {
      const per = e.per && e.per !== 'poison' ? countPer(b, e.per) : 1, hits = e.hits ?? 1;
      const on = (u: Unit) => {
        let base = e.value * (e.per === 'poison' ? u.status.poison : per);
        if (e.versus && u.status[e.versus]) base *= 2;
        if (e.first && !b.count.attacks) base *= 2;
        const one = cardDamage(b, base, c) * (u.status.vuln ? 1.4 : 1) + u.status.bleed;
        const n = one * (e.target === 'random' ? hits / foes.length : hits);
        const net = Math.min(u.hp, Math.max(0, n - (e.pierce ? 0 : u.block))) * (u.status.evade ? 0.3 : 1);
        return (net + (n - (e.pierce ? 0 : u.block) >= u.hp ? 12 : 0)) * foe(u);
      };
      if (e.target === 'one') { const a = aim(on); return out(a.w, a.u.index); }
      return out(foes.reduce((n, u) => n + on(u), 0));
    }
    case 'drawDamage': { const a = aim((u) => cardDamage(b, e.value, c) * foe(u)); return out(a.w + 8, a.u.index); }
    case 'block': {
      const n = e.value * (e.per ? countPer(b, e.per) : 1);
      return e.target === 'allies' ? out(danger.reduce((s, x) => s + Math.min(n, x.d), 0) * 1.1) : out(Math.min(n, weakest.d) * 1.1, weakest.u.index);
    }
    case 'fortify': { const a = us.map((u) => ({ u, w: Math.min(u.block, Math.max(0, (t.get(u.index) ?? 0) - u.block)) })).sort((x, y) => y.w - x.w)[0]; return out(a.w, a.u.index); }
    case 'heal': { const hurt = us.map((u) => ({ u, w: Math.min(e.value, u.maxHp - u.hp) })).sort((x, y) => y.w - x.w); return e.target === 'allies' ? out(hurt.reduce((n, x) => n + x.w, 0)) : out(hurt[0].w, hurt[0].u.index); }
    case 'status': {
      const v = e.value, big = foes[foes.length - 1];
      switch (e.status) {
        case 'poison': { const w = (u: Unit) => Math.min(u.hp, (v * (v + 1 + 2 * Math.min(4, u.status.poison))) / 2) * 0.75; return e.target === 'all' ? out(foes.reduce((n, u) => n + w(u), 0)) : out(w(big), big.index); }
        case 'doom': { const w = (u: Unit) => (u.status.doom + v >= u.hp ? u.hp * 0.5 + 15 : v * 0.75); if (e.target === 'all') return out(foes.reduce((n, u) => n + w(u), 0)); const a = aim(w); return out(a.w, a.u.index); }
        case 'bleed': { const h = b.hand.reduce((n, x) => { const d = CARDS[x.id].effect; return n + (d.type === 'damage' ? (d.hits ?? 1) : 0); }, 0); return e.target === 'all' ? out(v * h * 0.6 * 1.3) : out(v * Math.min(3, h) * 0.7, foes[0].index); }
        case 'vuln': return out((e.target === 'all' ? 14 : 9) * Math.min(1, attacks / 3), big.index);
        case 'weak': return out(open * 0.25);
        case 'power': return out(attacks >= 2 ? 9 : 3);
        case 'focus': return out(attacks && b.energy >= 2 ? 11 : 0, us[0].index);
        case 'evade': return e.target === 'allies' ? out(Math.min(30, open)) : out(Math.min(28, weakest.d), weakest.u.index);
        case 'taunt': { const s = [...us].sort((x, y) => y.block - x.block)[0]; return out(open && s.block > 15 ? 6 : 0, s.index); }
        case 'regen': return out(us.reduce((n, u) => n + Math.min(6, u.maxHp - u.hp), 0) * 0.8);
        case 'thorns': return out(long * 3);
        case 'stun': return e.target === 'all' ? out(open * 1.2) : out(Math.max(...foes.map((f) => attackPreview(b, f))) , foes.map((f) => f).sort((x, y) => attackPreview(b, y) - attackPreview(b, x))[0].index);
        case 'seal': { const s = foes.find((f) => moveOf(f)?.special || f.intent?.type === 'technique'); return out(s ? 9 : 2, (s ?? foes[0]).index); }
      }
      return out(5);
    }
    case 'amplify': { const a = aim((u) => u.status[e.status] * (e.status === 'doom' ? 0.8 : 1.6)); return out(a.w, a.u.index); }
    case 'burst': return out(foes.reduce((n, u) => n + Math.min(u.hp, u.status.poison), 0));
    case 'draw': return out(b.energy > c.energy || !c.energy ? 6 + e.value * 3.5 : 1);
    case 'energy': return out(b.hand.length > 1 ? 40 : 0);
    case 'mana': return out(b.mana <= 100 - e.value ? 9 : 0);
    case 'create': return out(e.value * 5.5);
    case 'stance': return out(long * (e.mod === 'turnEnergy' ? 9 : 5) + 1);
    case 'recall': return out(b.discard.length ? 7 : 0);
    case 'cycle': return out(b.hand.length > 2 && b.energy > 1 && attacks === 0 ? 5 : 0);
    case 'cleanse': return out(us.reduce((n, u) => n + u.status.poison + u.status.doom * 0.5 + u.status.bleed + u.status.weak + u.status.vuln, 0));
    case 'strip': return out(foes.reduce((n, u) => n + u.block * 0.7 + (u.status.focus ? 10 : 0) + (u.status.evade ? 5 : 0), 0));
    case 'curse': return out(e.value * 2.5);
    case 'junk': return out(1.5);
    default: return out(0);
  }
}
/**
 * The most valuable set of cards the energy allows, and which of it to play first. Ranking cards one by one starves
 * dear or merely decent cards, so they would never be played and never be measured. `favour` marks a card under test.
 */
function bestPlay(b: BattleState, favour?: string): { id: string; uid: number; target: number } | null {
  const options = b.hand.filter((c) => canPlay(b, CARDS[c.id])).map((c) => {
    const d = CARDS[c.id], w = cardWorth(b, c.id), all = 'per' in d.effect && d.effect.per === 'energy';
    return { id: c.id, uid: c.uid, target: w.target, worth: w.worth > 0 && c.id === favour ? w.worth + 7 : w.worth, cost: all ? b.energy : d.energy, last: all };
  }).filter((x) => x.worth > 0);
  let best: { worth: number; set: typeof options } = { worth: 0, set: [] };
  const search = (i: number, energy: number, worth: number, set: typeof options) => {
    if (worth > best.worth) best = { worth, set };
    if (i === options.length) return;
    const o = options[i];
    if (o.cost <= energy) search(i + 1, energy - o.cost, worth + o.worth, [...set, o]);
    search(i + 1, energy, worth, set);
  };
  search(0, b.energy, 0, []);
  // What helps the other cards goes first, then the strongest; cards that empty the pool of energy go last.
  const order = (id: string) => { const e = CARDS[id].effect; return ['energy', 'draw', 'create', 'stance'].includes(e.type) ? 3 : e.type === 'status' && e.status !== 'poison' && e.status !== 'doom' ? 2 : e.type === 'block' ? 1 : 0; };
  return best.set.sort((x, y) => Number(x.last) - Number(y.last) || order(y.id) - order(x.id) || y.worth - x.worth)[0] ?? null;
}
/** Greedy player: used to exercise the whole game and to sanity-check balance. */
export function botBattle(b: BattleState, rng: HasRng, limit = 60, favour?: string, played = new Map<string, number>()): Map<string, number> {
  while (b.phase === 'player' && b.turn < limit) {
    for (let guard = 0; guard < 80 && b.phase === 'player'; guard++) {
      const foes = alive(b, 'enemy').sort((x, y) => x.hp - y.hp);
      const cap = foes.find((u) => canCapture(b, u));
      if (cap) { attemptCapture(b, cap.index, rng); continue; }
      // Keep mana for a card in hand that needs it; otherwise techniques come first.
      const saving = Math.max(0, ...b.hand.map((c) => CARDS[c.id]).filter((c) => c.energy <= b.energy).map((c) => c.mana));
      const ready = alive(b, 'ally').filter((u) => canUseTechnique(b, u) && (b.mana - techniqueCost(b, u) >= saving || !saving));
      const tech = ready.find((u) => ['damage', 'status'].includes(WARRIORS[u.defId].technique.effects[0].type)) ?? ready[0];
      if (tech && useTechnique(b, tech.index, foes[0].index, rng)) continue;
      const next = bestPlay(b, favour);
      if (!next || !playCard(b, next.uid, next.target, rng)) break;
      played.set(next.id, (played.get(next.id) ?? 0) + 1);
    }
    endTurn(b, rng);
  }
  if (b.phase === 'player') b.phase = 'lost';
  return played;
}
const RANK = { rare: 3, uncommon: 2, common: 1, starter: 0, token: 0, curse: -9 };
/** Prefers the school the deck already leans to, as a person building a deck would. */
export function favourite(s: GameState, ids: string[]): string | null {
  const lean = (id: string) => s.deck.filter((x) => CARDS[x].rarity !== 'starter' && CARDS[x].school === CARDS[id].school).length;
  return [...ids].sort((a, b) => RANK[CARDS[b].rarity] + 0.5 * lean(b) - RANK[CARDS[a].rarity] - 0.5 * lean(a))[0] ?? null;
}

/** Works through one step of a place's story with varied choices. True when it sends a party to fight. */
export function botSite(s: GameState): boolean {
  const e = s.event!;
  const weakest = () => { const order = ['onnen', 'ashikase', 'naguru', 'mamoru']; return Math.max(0, ...order.map((id) => s.deck.indexOf(id)).filter((i) => i >= 0).slice(0, 1)); };
  if (e.stage === 'choose') {
    const ok = Sites.currentOptions(s).map((o, i) => ({ o, i })).filter(({ o }) => Sites.affordable(s, o));
    if (!Sites.chooseOption(s, ok[(s.turn + s.sites.done.length) % ok.length].i)) throw new Error('choice refused');
  } else if (e.stage === 'pick') Sites.pickSiteCard(s, favourite(s, e.cards));
  else if (e.stage === 'remove' || e.stage === 'swap') Sites.giveUpCard(s, weakest());
  else if (e.stage === 'party') {
    const g = G.guardOf(s, e.site)!;
    const strong = (a: { defId: string; level: number; hp: number }, b: typeof a) => G.unitPower({ warriorId: null, ...b }) - G.unitPower({ warriorId: null, ...a });
    if (!Sites.startSiteFight(s, G.roster(s, s.player).filter((w) => w.id !== g.id).sort(strong).slice(0, 2).map((w) => w.id))) throw new Error('site fight refused');
    return true;
  } else Sites.leaveSite(s);
  return false;
}
/** Relics first, then thinning the deck, then one card; keeps a reserve for salaries. Returns the gold spent. */
export function botShop(s: GameState): number {
  const before = s.money, spare = (n: number) => s.money - n > 800;
  s.shop!.relics.forEach((r, i) => { if (spare(Shop.itemPrice(s, r))) Shop.buy(s, 'relics', i); });
  const junk = s.deck.findIndex((c) => c === 'onnen' || c === 'naguru');
  if (junk >= 0 && Shop.canRemove(s) && spare(Shop.removalPrice(s))) Shop.buyRemoval(s, junk);
  const c = s.shop!.cards.findIndex((x) => CARDS[x.id].rarity === 'rare' && spare(Shop.itemPrice(s, x)));
  if (c >= 0) Shop.buy(s, 'cards', c);
  Shop.leaveShop(s);
  return before - s.money;
}

export function botGame(s: GameState, maxTurns: number, check: (s: GameState) => void = () => {}, ignoreWounds = false) {
  const stats = { battles: 0, wins: 0, turns: 0, bossTries: 0, battleTurns: 0, defenses: 0, defWins: 0, shops: 0, spent: 0, visits: 0, siteFights: 0, recruits: 0, wages: 0 };
  const strong = (a: { defId: string; level: number; hp: number }, b: typeof a) => G.unitPower({ warriorId: null, ...b, ...(ignoreWounds ? { hp: undefined } : {}) }) - G.unitPower({ warriorId: null, ...a, ...(ignoreWounds ? { hp: undefined } : {}) });
  for (let i = 0; i < 5000 && s.turn <= maxTurns && s.phase !== 'gameover' && s.phase !== 'victory'; i++) {
    if (s.phase === 'player') {
      const story = Sites.availableSites(s)[0];
      if (story && s.turn % 2 && Sites.visitSite(s, story)) { stats.visits++; check(s); continue; }
      const { income, salary } = G.forecast(s);
      const hire = RECRUIT_IDS.filter((id) => G.canRecruit(s, id) && G.recruitPrice(s, id) + 1000 < s.money).sort((a, b) => G.recruitPrice(s, b) - G.recruitPrice(s, a))[0];
      if (hire && income - salary > 300 && G.roster(s, s.player).length < 14) { stats.recruits++; stats.wages += G.recruitPrice(s, hire); G.recruit(s, hire); }
      const cap = G.territoriesOf(s, s.player).filter((t) => !G.guardOf(s, t) && TERRITORIES[t].adjacent.some((a) => s.owner[a] !== s.player));
      const far = distances(s);
      const target = G.targetsOf(s, s.player)
        .map((t) => ({ t, p: G.guardOf(s, t) ? G.winChance(G.reserves(s, s.player).sort(strong).slice(0, 3).map((w) => ({ warriorId: w.id, defId: w.defId, level: w.level, hp: ignoreWounds ? undefined : w.hp })), G.defenseParty(s, t)) + (TERRITORIES[t].capital ? 0.25 : 0) : 1 }))
        .filter((x) => x.p > 0.3)
        .sort((x, y) => y.p - far[y.t] * 0.25 - (x.p - far[x.t] * 0.25))[0]; // march on the nearest rival capital
      if (!s.attacked && target && target.p > 0.3) {
        const party = G.reserves(s, s.player).sort(strong).slice(0, 3).map((w) => w.id);
        if (!G.startAttack(s, target.t, party)) throw new Error('attack refused');
      } else {
        cap.sort((a, b) => Number(TERRITORIES[b].capital) - Number(TERRITORIES[a].capital));
        for (const t of cap) { const free = G.reserves(s, s.player).sort(strong); if (free.length > 3 || (TERRITORIES[t].capital && free.length)) G.assign(s, free[free.length - 1].id, t); }
        G.endPlayerTurn(s);
      }
    } else if (s.phase === 'ai') G.stepAi(s);
    else if (s.phase === 'defenseSelect') {
      const g = G.guardOf(s, s.pending!.territory)!;
      G.startDefense(s, G.roster(s, s.player).filter((w) => w.id !== g.id).sort(strong).slice(0, 2).map((w) => w.id));
    } else if (s.phase === 'bossSelect') { if (G.roster(s, s.player).sort(strong).slice(0, 3).some((w) => G.hpShare(w) < 0.9)) { G.restBeforeBoss(s); check(s); continue; } stats.bossTries++; if (stats.bossTries > 30) break; G.startBoss(s, G.roster(s, s.player).sort(strong).slice(0, 3).map((w) => w.id)); }
    else if (s.phase === 'battle') {
      const kind = s.battle!.kind;
      botBattle(s.battle!, s);
      stats.battles++; stats.battleTurns += s.battle!.turn; if (s.battle!.phase === 'won') stats.wins++;
      if (kind === 'defense') { stats.defenses++; if (s.battle!.phase === 'won') stats.defWins++; }
      G.finishBattle(s);
    } else if (s.phase === 'result') G.closeResult(s, s.deck.length < 24 ? favourite(s, s.result!.cards) : null, s.result!.relics[0] ?? null);
    else if (s.phase === 'event') { if (botSite(s)) stats.siteFights++; }
    else if (s.phase === 'shop') { stats.shops++; stats.spent += botShop(s); }
    check(s);
  }
  stats.turns = s.turn;
  return stats;
}
