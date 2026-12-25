import { CARDS, STARTING_DECK } from '../data/cards';
import { bossLevel, capitalParams, CONFIRMED, expToNext, PROVISIONAL as P } from '../data/config';
import { EVENTS } from '../data/events';
import { FACTIONS, MAJORS } from '../data/factions';
import { TERRITORIES, TERRITORY_IDS } from '../data/territories';
import { BOSS_PARTY, mobIds, ROSTER_IDS, WARRIORS, YOKAI_BODIES } from '../data/warriors';
import { createBattle, statsAt, type UnitSeed } from './battle';
import { chance, pick, rand, shuffle } from './rng';
import type { BattleEvent, BattleResult, BattleState, FactionId, GameState, LeaderMod, MajorId, WarriorState } from './types';

export const SAVE_VERSION = 3; // 3: landmarks and full opening garrisons

export function newGame(player: MajorId, seed: number): GameState {
  const warriors: Record<string, WarriorState> = {};
  const posts = new Map(TERRITORY_IDS.filter((t) => TERRITORIES[t].guard).map((t) => [TERRITORIES[t].guard, t]));
  for (const id of ROSTER_IDS) {
    const d = WARRIORS[id];
    const ronin = d.faction === 'neutral' && !posts.has(id);
    warriors[id] = {
      id, defId: id, faction: d.faction, homeFaction: d.faction, level: d.startLevel, exp: 0,
      status: ronin ? 'ronin' : 'alive', territory: posts.get(id) ?? null,
    };
  }
  const s: GameState = {
    version: SAVE_VERSION, rng: seed | 0, turn: 1, phase: 'player', player, money: P.startMoney,
    owner: Object.fromEntries(TERRITORY_IDS.map((t) => [t, TERRITORIES[t].owner])),
    governance: Object.fromEntries(TERRITORY_IDS.map((t) => [t, 100])), // placeholder: governance rules are undecided
    eliminated: [], warriors, nextId: 1, deck: [...STARTING_DECK], cardGained: false, attacked: false,
    conqueredCapitals: [], queue: [], battle: null, pending: null, result: null, event: null, economy: null, log: [],
  };
  for (const t of TERRITORY_IDS) if (WARRIORS[TERRITORIES[t].guard]?.mob) {
    const w = spawnNeutral(s, TERRITORIES[t].guard);
    Object.assign(w, { territory: t, faction: s.owner[t], homeFaction: s.owner[t] });
  }
  log(s, `${FACTIONS[player].name}の天下統一が始まった`, player, true);
  return s;
}

// ---------- queries ----------
export const usable = (w: WarriorState) => w.status === 'alive' || w.status === 'captured';
export const roster = (s: GameState, f: FactionId) => Object.values(s.warriors).filter((w) => w.faction === f && usable(w));
export const reserves = (s: GameState, f: FactionId) => roster(s, f).filter((w) => !w.territory);
export const guardOf = (s: GameState, tid: string) => Object.values(s.warriors).find((w) => w.territory === tid && usable(w)) ?? null;
export const territoriesOf = (s: GameState, f: FactionId) => TERRITORY_IDS.filter((t) => s.owner[t] === f);
export const targetsOf = (s: GameState, f: FactionId) =>
  TERRITORY_IDS.filter((t) => s.owner[t] !== f && TERRITORIES[t].adjacent.some((a) => s.owner[a] === f));
export const canAttack = (s: GameState, tid: string) => s.phase === 'player' && !s.attacked && targetsOf(s, s.player).includes(tid);
export const territoryIncome = (s: GameState, tid: string) => {
  const g = guardOf(s, tid);
  return Math.round(TERRITORIES[tid].income * (g ? statsAt(g.defId, g.level).income / 100 : 1));
};
export function forecast(s: GameState) {
  return {
    income: territoriesOf(s, s.player).reduce((n, t) => n + territoryIncome(s, t), 0),
    salary: roster(s, s.player).reduce((n, w) => n + WARRIORS[w.defId].salary, 0),
  };
}
/** Bonuses from the landmarks a nation holds. The neutral groups are not united, so they get none. */
export function landBonus(s: GameState, f: FactionId | 'heaven'): BattleState['land']['ally'] {
  const sum: BattleState['land']['ally'] = {};
  if (f === 'neutral' || f === 'heaven') return sum;
  for (const t of territoriesOf(s, f)) for (const [k, v] of Object.entries(TERRITORIES[t].bonus ?? {})) sum[k as LeaderMod] = (sum[k as LeaderMod] ?? 0) + v;
  return sum;
}
export const params = (s: GameState) => capitalParams(s.conqueredCapitals.length);
export function unitPower(u: UnitSeed): number {
  const st = statsAt(u.defId, u.level);
  return (st.hp * st.atk * (1 + st.def * 0.03) * (1 + st.luck * 0.005)) / 1000;
}
const seedOf = (w: WarriorState): UnitSeed => ({ warriorId: w.id, defId: w.defId, level: w.level });
const strength = (w: WarriorState) => unitPower(seedOf(w));
const byStrength = (a: WarriorState, b: WarriorState) => strength(b) - strength(a);
export function winChance(att: UnitSeed[], def: UnitSeed[]): number {
  const a = att.reduce((n, u) => n + unitPower(u), 0) ** P.autoBattleExponent;
  const d = def.reduce((n, u) => n + unitPower(u), 0) ** P.autoBattleExponent;
  return a / (a + d);
}
export function log(s: GameState, text: string, faction?: FactionId, important = false) {
  s.log.unshift({ turn: s.turn, text, faction, important });
  if (s.log.length > P.maxLog) s.log.length = P.maxLog;
}

// ---------- parties ----------
/** A party always has three members; generic soldiers fill any gap. */
export function fillParty(s: GameState, f: FactionId, party: WarriorState[]): UnitSeed[] {
  const seeds = party.map(seedOf);
  const lead = seeds[0];
  const level = lead?.level ?? neutralLevel(s);
  const yokai = lead && YOKAI_BODIES.has(WARRIORS[lead.defId].sprite.body);
  while (seeds.length < CONFIRMED.partySize) {
    const defId = f === 'neutral' ? pick(s, mobIds(yokai ? 'yokai' : 'human').filter((m) => m !== 'ashigaru')) : 'ashigaru';
    seeds.push({ warriorId: null, defId, level });
  }
  return seeds;
}
export function defenseParty(s: GameState, tid: string): UnitSeed[] {
  const f = s.owner[tid];
  const g = guardOf(s, tid);
  const helpers = f === 'neutral' ? [] : reserves(s, f).sort(byStrength).slice(0, 2);
  if (f !== 'neutral' && helpers.length < 2) {
    const near = TERRITORIES[tid].adjacent.map((a) => guardOf(s, a)).filter((w): w is WarriorState => !!w && w.faction === f);
    helpers.push(...near.sort(byStrength).slice(0, 2 - helpers.length));
  }
  return fillParty(s, f, g ? [g, ...helpers] : helpers);
}
const neutralLevel = (s: GameState) => 1 + Math.floor(s.turn / P.neutralLevelEvery);
function spawnNeutral(s: GameState, defId = pick(s, [...mobIds('yokai'), 'nobushi'])): WarriorState {
  const w: WarriorState = {
    id: `${defId}#${s.nextId++}`, defId, faction: 'neutral', homeFaction: 'neutral', level: neutralLevel(s), exp: 0, status: 'alive', territory: null,
  };
  s.warriors[w.id] = w;
  return w;
}

// ---------- assignment ----------
export function assign(s: GameState, warriorId: string, tid: string | null): boolean {
  const w = s.warriors[warriorId];
  if (s.phase !== 'player' || !w || w.faction !== s.player || !usable(w)) return false;
  if (tid !== null && s.owner[tid] !== s.player) return false;
  place(s, w, tid);
  return true;
}
function place(s: GameState, w: WarriorState, tid: string | null) {
  if (tid) { const old = guardOf(s, tid); if (old) old.territory = null; }
  w.territory = tid;
}

// ---------- conquest ----------
export function conquer(s: GameState, tid: string, by: FactionId): { eliminated: FactionId | null; bonus: boolean } {
  const prev = s.owner[tid];
  const take = (t: string) => {
    s.owner[t] = by;
    s.governance[t] = 100;
    for (const w of Object.values(s.warriors)) if (w.territory === t) w.territory = null;
  };
  take(tid);
  log(s, `${FACTIONS[by].name}が${TERRITORIES[tid].name}を制圧`, by);
  let eliminated: FactionId | null = null;
  // Taking a faction's own capital hands over everything that faction owns.
  if (prev !== 'neutral' && FACTIONS[prev].capital === tid && !s.eliminated.includes(prev)) {
    eliminated = prev;
    s.eliminated.push(prev);
    territoriesOf(s, prev).forEach(take);
    for (const w of roster(s, prev)) {
      if (WARRIORS[w.defId].mob && prev !== s.player) { delete s.warriors[w.id]; continue; } // foot soldiers scatter
      w.territory = null; if (prev !== s.player) { w.status = 'ronin'; w.faction = 'neutral'; }
    }
    log(s, `${FACTIONS[prev].name}滅亡！ 全領地が${FACTIONS[by].name}のものに`, by, true);
  }
  let bonus = false;
  if (by === s.player) {
    for (const f of MAJORS) {
      const cap = FACTIONS[f].capital!;
      if (f !== s.player && s.owner[cap] === s.player && !s.conqueredCapitals.includes(cap)) { s.conqueredCapitals.push(cap); bonus = true; }
    }
  }
  return { eliminated, bonus };
}
export const finalReady = (s: GameState) => {
  const rivals = MAJORS.filter((f) => f !== s.player);
  return rivals.every((f) => s.eliminated.includes(f) && s.conqueredCapitals.includes(FACTIONS[f].capital!));
};
const playerLost = (s: GameState) => s.owner[FACTIONS[s.player].capital!] !== s.player;

// ---------- player attack / defence ----------
export function startAttack(s: GameState, tid: string, partyIds: string[]): BattleEvent[] | null {
  if (!canAttack(s, tid)) return null;
  if (!guardOf(s, tid)) { // undefended territory falls without a battle
    s.attacked = true;
    const r = conquer(s, tid, s.player);
    if (r.eliminated || r.bonus) {
      s.result = emptyResult(tid, s.player, r);
      s.phase = 'result';
    }
    return [];
  }
  const free = reserves(s, s.player);
  const party = [...new Set(partyIds)].map((id) => free.find((w) => w.id === id));
  if (party.some((w) => !w) || party.length !== Math.min(CONFIRMED.partySize, free.length)) return null;
  s.attacked = true;
  return begin(s, 'offense', tid, s.player, fillParty(s, s.player, party as WarriorState[]), defenseParty(s, tid));
}
export function startDefense(s: GameState, helperIds: string[]): BattleEvent[] | null {
  const p = s.pending;
  if (s.phase !== 'defenseSelect' || !p) return null;
  const guard = guardOf(s, p.territory)!;
  const pool = roster(s, s.player).filter((w) => w.id !== guard.id);
  const helpers = [...new Set(helperIds)].map((id) => pool.find((w) => w.id === id));
  if (helpers.some((w) => !w) || helpers.length !== Math.min(CONFIRMED.partySize - 1, pool.length)) return null;
  const enemies = fillParty(s, p.attacker, p.party.map((id) => s.warriors[id]));
  return begin(s, 'defense', p.territory, p.attacker, fillParty(s, s.player, [guard, ...(helpers as WarriorState[])]), enemies);
}
export function startBoss(s: GameState, partyIds: string[]): BattleEvent[] | null {
  if (s.phase !== 'bossSelect') return null;
  const pool = roster(s, s.player);
  const party = [...new Set(partyIds)].map((id) => pool.find((w) => w.id === id));
  if (party.some((w) => !w) || party.length !== Math.min(CONFIRMED.partySize, pool.length)) return null;
  const { battle, events } = createBattle({
    kind: 'boss', attacker: 'heaven', defender: s.player, territory: null, terrain: 'heaven', deck: s.deck, params: params(s), land: { ally: landBonus(s, s.player), enemy: {} },
    allies: fillParty(s, s.player, party as WarriorState[]), enemies: BOSS_PARTY.map((defId) => ({ warriorId: null, defId, level: bossLevel })),
  }, s);
  s.battle = battle;
  s.phase = 'battle';
  return events;
}
function begin(s: GameState, kind: 'offense' | 'defense', tid: string, attacker: FactionId, allies: UnitSeed[], enemies: UnitSeed[]) {
  const { battle, events } = createBattle({
    kind, attacker, defender: s.owner[tid], territory: tid, terrain: TERRITORIES[tid].terrain, allies, enemies, deck: s.deck, params: params(s),
    land: { ally: landBonus(s, s.player), enemy: landBonus(s, kind === 'offense' ? s.owner[tid] : attacker) },
  }, s);
  s.battle = battle;
  s.phase = 'battle';
  return events;
}
const emptyResult = (tid: string | null, attacker: FactionId, r: { eliminated: FactionId | null; bonus: boolean }): BattleResult => ({
  won: true, kind: 'offense', territory: tid, ownerChanged: true, attacker, exp: [], dead: [], captured: [], lostCaptured: [],
  eliminated: r.eliminated, capitalBonus: r.bonus, cards: [], cardBlocked: false,
});

export function gainExp(w: WarriorState, amount: number): number {
  let levels = 0;
  w.exp += amount;
  while (w.level < P.maxLevel && w.exp >= expToNext(w.level)) { w.exp -= expToNext(w.level); w.level++; levels++; }
  if (w.level >= P.maxLevel) w.exp = 0;
  return levels;
}
function battleExp(won: boolean, enemyLevel: number, leader: boolean, bonusPct = 0) {
  const base = (won ? P.expWin : P.expLoss) + P.expPerEnemyLevel * enemyLevel;
  return Math.round(base * (leader ? P.leaderExpMultiplier : 1) * (1 + bonusPct / 100));
}
/** Provisional treatment: a captured warrior serves the captor; recapturing one of your own restores them. */
export function captureWarrior(w: WarriorState, by: FactionId) {
  w.faction = by;
  w.territory = null;
  w.status = by === w.homeFaction ? 'alive' : 'captured';
}
function kill(w: WarriorState) { w.status = 'dead'; w.territory = null; }

export function rollCards(s: GameState, source: 'battle' | 'event'): string[] {
  const pool = Object.values(CARDS).filter((c) => c.source.includes(source));
  const out: string[] = [];
  while (out.length < 3) {
    const rare = chance(s, P.rareChance);
    const c = pick(s, pool.filter((x) => (x.rarity === 'rare') === rare));
    if (!out.includes(c.id)) out.push(c.id);
  }
  return out;
}
export function gainCard(s: GameState, id: string): boolean {
  if (s.cardGained || !CARDS[id]) return false;
  s.deck.push(id);
  s.cardGained = true;
  log(s, `札「${CARDS[id].name}」を得た`, s.player);
  return true;
}

/** Applies a finished battle to the strategic state. */
export function finishBattle(s: GameState): BattleResult | null {
  const b = s.battle;
  if (!b || b.phase === 'player') return null;
  const won = b.phase === 'won';
  const res: BattleResult = {
    won, kind: b.kind, territory: b.territory, ownerChanged: false, attacker: b.attacker, exp: [], dead: [], captured: [], lostCaptured: [],
    eliminated: null, capitalBonus: false, cards: [], cardBlocked: false,
  };
  const avg = (side: 'ally' | 'enemy') => { const u = b.units.filter((x) => x.side === side); return u.reduce((n, x) => n + x.level, 0) / u.length; };
  const levels = { ally: avg('ally'), enemy: avg('enemy') };
  const allyLeader = b.units.find((u) => u.side === 'ally' && u.leader)!;
  const expBonus = (WARRIORS[allyLeader.defId].leaderSkill.mods.expPct ?? 0) + (b.land.ally.expPct ?? 0);
  for (const u of b.units) {
    const w = u.warriorId ? s.warriors[u.warriorId] : null;
    if (!w) continue;
    const ally = u.side === 'ally';
    const sideWon = ally === won;
    if (u.state === 'captured' && !sideWon) {
      captureWarrior(w, ally ? (b.attacker === s.player ? b.defender : b.attacker) as FactionId : s.player);
      (ally ? res.lostCaptured : res.captured).push(w.id);
    } else if (u.state === 'down' && b.kind !== 'boss' && chance(s, P.deathChance)) {
      kill(w);
      res.dead.push(w.id);
      log(s, `${WARRIORS[w.defId].name}、討死`, w.faction, true);
      continue;
    }
    const gained = battleExp(sideWon, levels[ally ? 'enemy' : 'ally'], u.leader, ally ? expBonus : 0);
    const up = gainExp(w, gained);
    if (ally) res.exp.push({ warriorId: w.id, gained, levels: up, level: w.level });
  }
  if (b.territory) {
    const attackerWon = b.kind === 'offense' ? won : !won;
    if (attackerWon) {
      const by = b.attacker as FactionId;
      const r = conquer(s, b.territory, by);
      Object.assign(res, { ownerChanged: true, eliminated: r.eliminated, capitalBonus: r.bonus });
      if (by !== s.player) garrison(s, by, b.territory, s.pending?.party ?? []);
    } else log(s, `${FACTIONS[b.defender as FactionId].name}が${TERRITORIES[b.territory].name}を守り抜いた`, b.defender as FactionId);
  }
  if (won && b.kind !== 'boss') {
    if (s.cardGained) res.cardBlocked = true;
    else res.cards = rollCards(s, 'battle');
  }
  tidyRaiders(s);
  s.pending = null;
  s.battle = null;
  s.result = res;
  s.phase = 'result';
  return res;
}
/** Leaves the result screen, optionally taking one of the offered cards. */
export function closeResult(s: GameState, card: string | null): void {
  const r = s.result;
  if (s.phase !== 'result' || !r) return;
  if (card && r.cards.includes(card)) gainCard(s, card);
  s.result = null;
  if (r.kind === 'boss') s.phase = r.won ? 'victory' : 'bossSelect'; // provisional: the boss can be challenged again
  else if (playerLost(s)) s.phase = 'gameover';
  else if (finalReady(s)) s.phase = 'bossSelect';
  else s.phase = r.kind === 'offense' ? 'player' : 'ai';
}

// ---------- turn flow ----------
export function endPlayerTurn(s: GameState): boolean {
  if (s.phase !== 'player') return false;
  s.queue = [...MAJORS.filter((f) => f !== s.player && !s.eliminated.includes(f)), 'neutral'];
  s.phase = 'ai';
  return true;
}
export interface AiReport { faction: FactionId | null; text: string; territory: string | null; conquered: boolean }

/** Runs one faction's turn (at most one attack). Call repeatedly while phase === 'ai'. */
export function stepAi(s: GameState): AiReport | null {
  if (s.phase !== 'ai') return null;
  const f = s.queue.shift();
  if (!f) { startNextTurn(s); return { faction: null, text: `第${s.turn}ターン`, territory: null, conquered: false }; }
  if (s.eliminated.includes(f)) return { faction: f, text: '', territory: null, conquered: false };
  if (f !== 'neutral') staff(s, f);
  const plan = f === 'neutral' ? planNeutral(s) : planMajor(s, f);
  if (!plan) return { faction: f, text: `${FACTIONS[f].name}は動かず`, territory: null, conquered: false };
  const { target, party } = plan;
  const name = TERRITORIES[target].name;
  const defender = s.owner[target];
  const who = FACTIONS[f].name;
  if (!guardOf(s, target)) {
    conquer(s, target, f);
    garrison(s, f, target, party.map((w) => w.id));
    tidyRaiders(s);
    if (playerLost(s)) s.phase = 'gameover';
    return { faction: f, text: `${who}が守りのない${name}を占領！`, territory: target, conquered: true };
  }
  if (defender === s.player) {
    s.pending = { attacker: f, territory: target, party: party.map((w) => w.id) };
    s.phase = 'defenseSelect';
    return { faction: f, text: `${who}が${name}に攻め寄せた！`, territory: target, conquered: false };
  }
  const won = autoBattle(s, f, target, party);
  tidyRaiders(s);
  return { faction: f, text: won ? `${who}が${name}を攻め落とした` : `${who}が${name}攻めに失敗`, territory: target, conquered: won };
}

function planMajor(s: GameState, f: FactionId): { target: string; party: WarriorState[] } | null {
  if (s.turn <= P.graceTurns || !chance(s, P.aiAttackChance)) return null;
  const party = reserves(s, f).sort(byStrength).slice(0, CONFIRMED.partySize);
  if (!party.length) return null;
  const seeds = fillParty(s, f, party);
  let best: { target: string; score: number } | null = null;
  for (const target of targetsOf(s, f)) {
    const p = guardOf(s, target) ? winChance(seeds, defenseParty(s, target)) : 1;
    if (p < P.aiMinWinChance) continue;
    const score = p + TERRITORIES[target].income / 4000 + (TERRITORIES[target].capital ? 0.3 : 0) + rand(s) * 0.5;
    if (!best || score > best.score) best = { target, score };
  }
  return best && { target: best.target, party };
}
/** All independent groups together get one randomly chosen action per full turn. */
function planNeutral(s: GameState): { target: string; party: WarriorState[] } | null {
  const targets = targetsOf(s, 'neutral');
  if (!targets.length) return null;
  const party = reserves(s, 'neutral').sort(byStrength).slice(0, CONFIRMED.partySize);
  return { target: pick(s, targets), party: party.length ? party : [spawnNeutral(s)] };
}
function autoBattle(s: GameState, f: FactionId, target: string, party: WarriorState[]): boolean {
  const def = defenseParty(s, target);
  const att = fillParty(s, f, party);
  const defender = s.owner[target];
  const won = chance(s, winChance(att, def));
  const settle = (side: UnitSeed[], foe: UnitSeed[], win: boolean, captor: FactionId) => side.forEach((u, i) => {
    const w = u.warriorId ? s.warriors[u.warriorId] : null;
    if (!w) return;
    gainExp(w, battleExp(win, foe.reduce((n, x) => n + x.level, 0) / foe.length, i === 0));
    if (win) return;
    const r = rand(s);
    if (r < P.autoDeathChance) kill(w);
    else if (r < P.autoDeathChance + P.autoCaptureChance && WARRIORS[w.defId].capturable) captureWarrior(w, captor);
  });
  settle(att, def, won, defender);
  settle(def, att, !won, f);
  if (won) { conquer(s, target, f); garrison(s, f, target, party.map((w) => w.id)); }
  else log(s, `${FACTIONS[defender].name}が${TERRITORIES[target].name}を守り抜いた`, defender);
  return won;
}
/** After a conquest the attacking leader stays to hold the territory. */
function garrison(s: GameState, f: FactionId, tid: string, party: string[]) {
  if (f === s.player || s.owner[tid] !== f) return;
  const w = party.map((id) => s.warriors[id]).find((x) => x && usable(x) && x.faction === f) ?? (f === 'neutral' ? spawnNeutral(s) : null);
  if (w) place(s, w, tid);
}
/** Generic neutral raiders that hold no territory disperse. */
function tidyRaiders(s: GameState) {
  for (const w of Object.values(s.warriors)) if (WARRIORS[w.defId].mob && w.faction === 'neutral' && !w.territory) delete s.warriors[w.id];
}
/** Basic AI: free interior guards, always man the capital, then the frontier, keeping a strike force. */
function staff(s: GameState, f: FactionId) {
  const frontier = (t: string) => TERRITORIES[t].adjacent.some((a) => s.owner[a] !== f);
  const capital = FACTIONS[f].capital;
  const mine = territoriesOf(s, f);
  for (const t of mine) if (t !== capital && !frontier(t)) { const g = guardOf(s, t); if (g) g.territory = null; }
  const empty = mine.filter((t) => !guardOf(s, t) && (t === capital || frontier(t)))
    .sort((a, b) => Number(b === capital) - Number(a === capital) || TERRITORIES[b].income - TERRITORIES[a].income);
  for (const t of empty) {
    const free = reserves(s, f).sort(byStrength);
    if (!free.length) return;
    if (t === capital) place(s, free[0], t);
    else if (free.length > P.reservesWanted) place(s, free[free.length - 1], t);
  }
}

export function settleEconomy(s: GameState) {
  const { income, salary } = forecast(s);
  if (P.economyOrder === 'incomeFirst') { s.money += income; s.money -= salary; } else { s.money -= salary; s.money += income; }
  s.economy = { income, salary };
}
function startNextTurn(s: GameState) {
  s.turn++;
  s.attacked = false;
  s.cardGained = false;
  settleEconomy(s);
  s.phase = 'player';
  if (chance(s, P.eventChance)) {
    const ronin = shuffle(s, Object.values(s.warriors).filter((w) => w.status === 'ronin'))[0]?.id ?? null;
    const e = pick(s, EVENTS.filter((x) => x.needs !== 'ronin' || ronin));
    s.event = { id: e.id, cards: e.cardSource ? rollCards(s, 'event') : [], ronin: e.needs === 'ronin' ? ronin : null };
    s.phase = 'event';
  }
}
export function resolveEvent(s: GameState, option: number, card: string | null): boolean {
  if (s.phase !== 'event' || !s.event) return false;
  const o = EVENTS.find((e) => e.id === s.event!.id)!.options[option];
  const cost = o?.cost ? P[o.cost] : 0;
  if (!o || (cost && s.money < cost)) return false;
  if (o.action === 'card' && (!card || !s.event.cards.includes(card) || !gainCard(s, card))) return false;
  if (o.action === 'ronin') {
    const w = s.warriors[s.event.ronin!];
    w.faction = s.player; w.status = 'alive'; w.territory = null; w.homeFaction = s.player;
    log(s, `${WARRIORS[w.defId].name}が仕官した`, s.player, true);
  }
  if (o.action === 'money') s.money += P.harvestMoney;
  s.money -= cost;
  s.event = null;
  s.phase = 'player';
  return true;
}

// ---------- save / load ----------
export const serialize = (s: GameState) => JSON.stringify(s);
export function deserialize(text: string): GameState | null {
  try {
    const s = JSON.parse(text) as GameState;
    if (s.version !== SAVE_VERSION || !MAJORS.includes(s.player)) return null;
    // Reject saves that refer to content which no longer exists.
    const ok = TERRITORY_IDS.every((t) => s.owner[t]) && Object.values(s.warriors).every((w) => WARRIORS[w.defId]) && s.deck.every((c) => CARDS[c]);
    return ok ? s : null;
  } catch { return null; }
}
