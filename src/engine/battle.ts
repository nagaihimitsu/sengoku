import { CARDS } from '../data/cards';
import { CONFIRMED, PROVISIONAL as P, type CapitalParams } from '../data/config';
import { WARRIORS } from '../data/warriors';
import { chance, pick, rand, shuffle, type HasRng } from './rng';
import type {
  BattleEvent, BattleState, CardDef, Effect, HandCard, LeaderMod, Side, Stats, StatusId, Terrain, Unit,
} from './types';

export interface UnitSeed { warriorId: string | null; defId: string; level: number; /** current HP out of statsAt(...).hp; full when left out */ hp?: number }
export interface BattleSetup {
  kind: BattleState['kind']; attacker: BattleState['attacker']; defender: BattleState['defender'];
  territory: string | null; terrain: Terrain; allies: UnitSeed[]; enemies: UnitSeed[]; deck: string[]; params: CapitalParams;
  land?: BattleState['land'];
}

export function statsAt(defId: string, level: number): Stats {
  const { base, growth } = WARRIORS[defId];
  const out = { ...base };
  for (const k of Object.keys(growth) as (keyof Stats)[]) out[k] = Math.round(base[k] + (growth[k] ?? 0) * (level - 1));
  return out;
}

// HP outside and inside a battle: leader skills, relics and the enemy multiplier change the maximum, so the share is kept.
export const hpIntoBattle = (hp: number, own: number, max: number) => Math.min(max, Math.max(1, Math.round((max * hp) / own)));
export function hpAfterBattle(u: Unit, before: number, own: number): number {
  if (u.state === 'down') return 1;
  if (u.hp === hpIntoBattle(before, own, u.maxHp)) return before; // untouched: no rounding drift
  return Math.min(own, Math.max(1, Math.round((own * u.hp) / u.maxHp)));
}

// ---------- queries ----------
export const alive = (b: BattleState, side: Side) => b.units.filter((u) => u.side === side && u.state === 'up');
const other = (s: Side): Side => (s === 'ally' ? 'enemy' : 'ally');
export function leaderMod(b: BattleState, side: Side, mod: LeaderMod): number {
  // Landmark bonuses always apply. Only the leader's skill is ever consulted, and only while the leader is standing.
  const l = b.units.find((u) => u.side === side && u.leader);
  return (b.land[side][mod] ?? 0) + (l && l.state === 'up' ? WARRIORS[l.defId].leaderSkill.mods[mod] ?? 0 : 0);
}
/** Cards are used by the party as a whole, so they use the standing warriors' average Attack and Luck. */
export function partyAverage(b: BattleState, stat: 'atk' | 'luck'): number {
  const us = alive(b, 'ally');
  return us.length ? us.reduce((n, u) => n + u[stat], 0) / us.length : 0;
}
export function techniqueCost(b: BattleState, u: Unit): number {
  return Math.round(WARRIORS[u.defId].technique.mana * (1 - leaderMod(b, u.side, 'techCostPct') / 100));
}
export const needsTarget = (effects: Effect[]): 'enemy' | 'ally' | null => {
  for (const e of effects) {
    if ('target' in e && e.target === 'one') return 'enemy';
    if ('target' in e && e.target === 'ally') return 'ally';
  }
  return null;
};
export function captureChance(hp: number): number {
  return hp < 1 || hp > CONFIRMED.captureHp ? 0 : 100 - (hp - 1) * 10;
}
export function canPlay(b: BattleState, c: CardDef): boolean {
  return b.phase === 'player' && b.energy >= c.energy && b.mana >= c.mana;
}
export function canUseTechnique(b: BattleState, u: Unit): boolean {
  return b.phase === 'player' && u.side === 'ally' && u.state === 'up' && u.status.stun === 0 && b.mana >= techniqueCost(b, u);
}
export function canCapture(b: BattleState, u: Unit): boolean {
  return b.phase === 'player' && u.side === 'enemy' && u.state === 'up' && u.capturable && !b.captureUsed && captureChance(u.hp) > 0;
}

interface Source { side: Side; atk: number; luck: number; unit: number; technique?: Unit }
/** Outgoing damage before the target's defence; also used by the UI to show real numbers on cards. */
export function outgoing(b: BattleState, src: Source, base: number, power: boolean, weak: boolean): number {
  let pct = 100 + leaderMod(b, src.side, 'damagePct');
  const l = b.units.find((u) => u.side === src.side && u.leader);
  if (l && l.hp * 2 <= l.maxHp) pct += leaderMod(b, src.side, 'desperatePct');
  if (src.technique) {
    pct += leaderMod(b, src.side, 'techPowerPct');
    if (src.technique.leader) pct += leaderMod(b, src.side, 'leaderDamagePct');
  }
  return base * (src.atk / P.atkBaseline) * (pct / 100) * (power ? P.powerMultiplier : 1) * (weak ? P.weakMultiplier : 1);
}
export function cardSource(b: BattleState): Source {
  return { side: 'ally', atk: partyAverage(b, 'atk'), luck: partyAverage(b, 'luck'), unit: strikerIndex(b) };
}
/** For cards, buffs and debuffs count when at least half of the standing party carries them. */
const partyHas = (b: BattleState, s: StatusId) => {
  const us = alive(b, 'ally');
  return us.length > 0 && us.filter((u) => u.status[s] > 0).length * 2 >= us.length;
};
export const cardDamage = (b: BattleState, base: number) => Math.round(outgoing(b, cardSource(b), base, partyHas(b, 'power'), partyHas(b, 'weak')));
export const techniqueDamage = (b: BattleState, u: Unit, base: number) =>
  Math.round(outgoing(b, { side: u.side, atk: u.atk, luck: u.luck, unit: u.index, technique: u }, base, u.status.power > 0, u.status.weak > 0));
export const attackPreview = (b: BattleState, u: Unit) =>
  Math.round(outgoing(b, { side: u.side, atk: u.atk, luck: u.luck, unit: u.index }, P.enemyAttack, u.status.power > 0, u.status.weak > 0));
/** Which warrior visibly swings when a card is played (presentation only). */
function strikerIndex(b: BattleState): number {
  const us = alive(b, 'ally');
  return us.length ? us[(b.discard.length + b.turn) % us.length].index : 0;
}

// ---------- state changes ----------
class Runner {
  events: BattleEvent[] = [];
  constructor(public b: BattleState, public rng: HasRng) {}

  emit(e: Omit<BattleEvent, 'snap'>) {
    this.events.push({ ...e, snap: this.b.units.map((u) => ({ hp: u.hp, block: u.block, state: u.state, status: { ...u.status } })) });
  }
  draw(n: number) {
    const b = this.b;
    let drawn = 0;
    for (; drawn < n && b.hand.length < P.handLimit; drawn++) {
      if (!b.draw.length) {
        if (!b.discard.length) break;
        b.draw = shuffle(this.rng, b.discard);
        b.discard = [];
      }
      b.hand.push(b.draw.pop()!);
    }
    if (drawn) this.emit({ type: 'draw', amount: drawn });
  }
  addMana(n: number) { this.b.mana = Math.min(CONFIRMED.manaMax, this.b.mana + n); }
  loseHp(u: Unit, n: number) {
    u.hp = Math.max(0, u.hp - n);
  }
  checkDown(u: Unit) {
    if (u.state === 'up' && u.hp <= 0) {
      u.state = 'down'; u.block = 0; u.intent = null;
      this.emit({ type: 'down', to: u.index });
      if (u.side === 'enemy') this.addMana(leaderMod(this.b, 'ally', 'killMana'));
    }
    this.checkEnd();
  }
  checkEnd() {
    const b = this.b;
    if (b.phase !== 'player') return;
    if (!alive(b, 'enemy').length) b.phase = 'won';
    else if (!alive(b, 'ally').length) b.phase = 'lost';
    if (b.phase !== 'player') this.emit({ type: 'end' });
  }
  strike(src: Source, target: Unit, base: number, flags: { power: boolean; weak: boolean; pierce?: boolean; drain?: number }) {
    const { b } = this;
    if (target.state !== 'up' || b.phase !== 'player') return;
    const evade = Math.min(P.evasionCap, target.luck * P.evasionPerLuck + leaderMod(b, target.side, 'evasion'));
    if (target.status.stun === 0 && rand(this.rng) * 100 < evade) {
      this.emit({ type: 'dodge', from: src.unit, to: target.index });
      return;
    }
    const crit = rand(this.rng) * 100 < Math.min(P.critCap, src.luck * P.critPerLuck + leaderMod(b, src.side, 'crit'));
    let dmg = outgoing(b, src, base, flags.power, flags.weak);
    if (crit) dmg *= P.critMultiplier;
    if (target.status.vuln > 0) dmg *= P.vulnMultiplier;
    if (!flags.pierce) dmg *= 1 - Math.min(P.defCap, target.def * P.defPerPoint);
    dmg = Math.max(1, Math.round(dmg * (1 - leaderMod(b, target.side, 'guardPct') / 100)));
    const blocked = flags.pierce ? 0 : Math.min(target.block, dmg);
    target.block -= blocked;
    const dealt = Math.min(target.hp, dmg - blocked);
    this.loseHp(target, dealt);
    this.emit({ type: 'attack', from: src.unit, to: target.index, amount: dealt, blocked, crit });
    const drain = (flags.drain ?? 0) + leaderMod(b, src.side, 'drainPct');
    const attacker = b.units[src.unit];
    if (drain && dealt && attacker.state === 'up') this.heal(attacker, Math.round((dealt * drain) / 100));
    const thorns = leaderMod(b, target.side, 'thorns');
    this.checkDown(target);
    if (thorns && attacker.state === 'up' && b.phase === 'player') {
      this.loseHp(attacker, thorns);
      this.emit({ type: 'attack', from: target.index, to: attacker.index, amount: thorns, blocked: 0 });
      this.checkDown(attacker);
    }
  }
  heal(u: Unit, n: number) {
    const got = Math.min(n, u.maxHp - u.hp);
    if (u.state !== 'up' || got <= 0) return;
    u.hp += got;
    this.emit({ type: 'heal', to: u.index, amount: got });
  }
  block(u: Unit, n: number) {
    if (u.state !== 'up' || n <= 0) return;
    const v = Math.round(n * (1 + leaderMod(this.b, u.side, 'blockPct') / 100));
    u.block += v;
    this.emit({ type: 'block', to: u.index, amount: v });
  }
  status(u: Unit, s: StatusId, n: number) {
    if (u.state !== 'up') return;
    u.status[s] += n;
    this.emit({ type: 'status', to: u.index, amount: n, text: s });
  }
  apply(e: Effect, src: Source, target: Unit | null) {
    const { b } = this;
    const foes = () => alive(b, other(src.side));
    const mine = () => alive(b, src.side);
    const caster = src.technique;
    const flags = caster
      ? { power: caster.status.power > 0, weak: caster.status.weak > 0 }
      : { power: partyHas(b, 'power'), weak: partyHas(b, 'weak') };
    const foe = () => (target && target.side !== src.side && target.state === 'up' ? target : null);
    switch (e.type) {
      case 'damage':
        for (let i = 0; i < (e.hits ?? 1); i++) {
          const f = foes();
          if (!f.length) break;
          const ts = e.target === 'all' ? f : e.target === 'random' ? [pick(this.rng, f)] : [foe()];
          for (const t of ts) if (t) this.strike(src, t, e.value, { ...flags, pierce: e.pierce, drain: e.drain });
        }
        break;
      case 'drawDamage':
        if (src.side === 'ally') this.draw(e.draw);
        { const t = foe(); if (t) this.strike(src, t, e.value, flags); }
        break;
      case 'block': case 'heal': case 'status': {
        const self = caster ?? b.units[src.unit];
        const ts = e.target === 'self' ? [self]
          : e.target === 'ally' ? [target && target.side === src.side && target.state === 'up' ? target : self]
          : e.target === 'allies' ? mine()
          : e.target === 'all' ? foes()
          : e.target === 'random' ? foes().slice(0, 1) : [foe()];
        for (const t of ts) {
          if (!t) continue;
          if (e.type === 'block') this.block(t, e.value);
          else if (e.type === 'heal') this.heal(t, e.value);
          else this.status(t, e.status, e.value);
        }
        break;
      }
      // Hand, energy and mana belong to the player's party only.
      case 'draw': if (src.side === 'ally') this.draw(e.value); break;
      case 'energy': if (src.side === 'ally') { b.energy += e.value; this.emit({ type: 'resource' }); } break;
      case 'mana': if (src.side === 'ally') { this.addMana(e.value); this.emit({ type: 'resource' }); } break;
    }
  }
  technique(u: Unit, target: Unit | null) {
    const t = WARRIORS[u.defId].technique;
    this.emit({ type: 'technique', from: u.index, text: t.name });
    for (const e of t.effects) {
      if (u.state !== 'up' || this.b.phase !== 'player') break;
      this.apply(e, { side: u.side, atk: u.atk, luck: u.luck, unit: u.index, technique: u }, target);
    }
  }
  poison(side: Side) {
    for (const u of alive(this.b, side)) {
      if (u.status.poison > 0 && this.b.phase === 'player') {
        const n = Math.min(u.hp, u.status.poison);
        this.loseHp(u, n);
        u.status.poison--;
        this.emit({ type: 'poison', to: u.index, amount: n });
        this.checkDown(u);
      }
    }
  }
  curse(u: Unit, n: number) {
    const lost = Math.min(u.hp, n);
    this.loseHp(u, lost);
    this.emit({ type: 'curse', to: u.index, amount: lost });
    this.checkDown(u);
  }
  decay(side: Side, ids: StatusId[]) {
    for (const u of alive(this.b, side)) for (const s of ids) if (u.status[s] > 0) u.status[s]--;
  }
  clearBlock(side: Side) {
    const keep = leaderMod(this.b, side, 'keepBlockPct') / 100;
    for (const u of alive(this.b, side)) u.block = Math.floor(u.block * keep);
  }
  turnBonuses(side: Side) {
    const bl = leaderMod(this.b, side, 'turnBlock');
    const he = leaderMod(this.b, side, 'turnHeal');
    for (const u of alive(this.b, side)) { this.block(u, bl); if (he) this.heal(u, he); }
  }
  chooseIntents() {
    const allies = alive(this.b, 'ally');
    for (const u of alive(this.b, 'enemy')) {
      const prey = this.b.attacker !== 'heaven' ? allies.find((a) => a.capturable && captureChance(a.hp) > 0) : undefined;
      const target = pick(this.rng, allies).index;
      if (u.charge >= P.enemyTechniqueEvery) u.intent = { type: 'technique', target };
      else if (prey && chance(this.rng, P.enemyCaptureChance)) u.intent = { type: 'capture', target: prey.index };
      else u.intent = chance(this.rng, 0.78) ? { type: 'attack', target } : { type: 'guard' };
    }
  }
  startPlayerTurn() {
    const b = this.b;
    b.turn++;
    b.captureUsed = false;
    if (b.turn > 1) { this.clearBlock('ally'); this.addMana(b.manaRegen); }
    b.energy = b.energyPerTurn;
    this.emit({ type: 'turn', amount: b.turn, text: 'ally' });
    this.turnBonuses('ally');
    this.poison('ally');
    if (b.phase !== 'player') return;
    this.chooseIntents();
    this.draw(b.drawPerTurn + (b.turn === 1 ? leaderMod(b, 'ally', 'firstDraw') : 0));
  }
  enemyTurn() {
    const b = this.b;
    this.emit({ type: 'turn', amount: b.turn, text: 'enemy' });
    this.clearBlock('enemy');
    this.turnBonuses('enemy');
    this.poison('enemy');
    for (const u of b.units.filter((x) => x.side === 'enemy')) {
      if (b.phase !== 'player') return;
      if (u.state !== 'up' || !u.intent) continue;
      if (u.status.stun > 0) { this.emit({ type: 'stunned', to: u.index }); u.intent = null; continue; }
      const allies = alive(b, 'ally');
      const wanted = u.intent.target === undefined ? undefined : b.units[u.intent.target];
      const target = wanted?.state === 'up' ? wanted : pick(this.rng, allies);
      const { type } = u.intent;
      u.charge = type === 'technique' ? 0 : u.charge + 1;
      if (type === 'technique') this.technique(u, target);
      else if (type === 'guard') { this.emit({ type: 'guard', from: u.index }); this.block(u, P.enemyGuard); }
      else if (type === 'capture' && captureChance(target.hp) > 0 && target.capturable) this.capture(u.index, target);
      else this.strike({ side: 'enemy', atk: u.atk, luck: u.luck, unit: u.index }, target, P.enemyAttack, { power: u.status.power > 0, weak: u.status.weak > 0 });
      u.intent = null;
    }
    this.decay('enemy', ['power', 'weak', 'stun']);
    // Vulnerability on enemies is spent after the player has had a full turn to exploit it.
    this.decay('enemy', ['vuln']);
    this.decay('ally', ['vuln']);
  }
  capture(from: number, t: Unit) {
    const ok = rand(this.rng) * 100 < captureChance(t.hp);
    if (ok) { t.state = 'captured'; t.block = 0; t.intent = null; }
    this.emit({ type: ok ? 'captureOk' : 'captureFail', from, to: t.index, amount: captureChance(t.hp) });
    if (ok) this.checkEnd();
  }
}

// ---------- public API ----------
export function createBattle(s: BattleSetup, rng: HasRng): { battle: BattleState; events: BattleEvent[] } {
  let uid = 1;
  const cards: HandCard[] = s.deck.map((id) => ({ uid: uid++, id }));
  const unit = (seed: UnitSeed, side: Side, index: number, leader: boolean): Unit => {
    const def = WARRIORS[seed.defId];
    const st = statsAt(seed.defId, seed.level);
    return {
      index, side, leader, warriorId: seed.warriorId, defId: seed.defId, name: def.name, level: seed.level,
      maxHp: st.hp, hp: seed.hp ?? st.hp, block: 0, atk: st.atk, def: st.def, luck: st.luck, capturable: def.capturable,
      status: { power: 0, weak: 0, vuln: 0, poison: 0, stun: 0 }, state: 'up', intent: null, charge: 1 + (index % 2),
    };
  };
  const battle: BattleState = {
    kind: s.kind, attacker: s.attacker, defender: s.defender, territory: s.territory, terrain: s.terrain,
    land: s.land ?? { ally: {}, enemy: {} },
    turn: 0, phase: 'player', energy: 0, energyPerTurn: s.params.energy, mana: CONFIRMED.manaStart,
    manaRegen: s.params.manaRegen, drawPerTurn: s.params.draw, draw: shuffle(rng, cards), hand: [], discard: [],
    units: [...s.allies.map((a, i) => unit(a, 'ally', i, i === 0)), ...s.enemies.map((e, i) => unit(e, 'enemy', i + s.allies.length, i === 0))],
    captureUsed: false,
  };
  const r = new Runner(battle, rng);
  for (const side of ['ally', 'enemy'] as Side[]) {
    const hp = leaderMod(battle, side, 'maxHpPct');
    const scale = side === 'enemy' && s.kind !== 'boss' ? P.enemyHpMultiplier : 1;
    for (const u of alive(battle, side)) { const own = u.maxHp; u.maxHp = Math.round(own * scale * (1 + hp / 100)); u.hp = hpIntoBattle(u.hp, own, u.maxHp); }
  }
  for (const side of ['ally', 'enemy'] as Side[]) {
    for (const u of alive(battle, side)) {
      r.block(u, leaderMod(battle, side, 'startBlock'));
      const power = leaderMod(battle, side, 'openingPower');
      if (power) r.status(u, 'power', power);
    }
    for (const u of alive(battle, other(side))) {
      for (const [mod, id] of [['openingWeak', 'weak'], ['openingVuln', 'vuln'], ['openingPoison', 'poison']] as const) {
        const n = leaderMod(battle, side, mod);
        if (n) r.status(u, id, n);
      }
    }
  }
  r.startPlayerTurn();
  return { battle, events: r.events };
}

function resolveTarget(b: BattleState, effects: Effect[], target: number | null): Unit | null | false {
  const need = needsTarget(effects);
  if (!need) return null;
  const options = alive(b, need);
  const t = target === null ? undefined : options.find((u) => u.index === target);
  return t ?? (options.length === 1 ? options[0] : false);
}

export function playCard(b: BattleState, uid: number, target: number | null, rng: HasRng): BattleEvent[] | null {
  const i = b.hand.findIndex((c) => c.uid === uid);
  if (i < 0) return null;
  const card = CARDS[b.hand[i].id];
  if (!canPlay(b, card)) return null;
  const t = resolveTarget(b, [card.effect], target);
  if (t === false) return null;
  b.energy -= card.energy;
  b.mana -= card.mana;
  const src = cardSource(b);
  const [used] = b.hand.splice(i, 1);
  const r = new Runner(b, rng);
  r.emit({ type: 'card', from: src.unit, text: card.name });
  r.apply(card.effect, src, t);
  b.discard.push(used); // after the effect, so a card can never draw itself
  return r.events;
}

export function useTechnique(b: BattleState, index: number, target: number | null, rng: HasRng): BattleEvent[] | null {
  const u = b.units[index];
  if (!u || !canUseTechnique(b, u)) return null;
  const t = resolveTarget(b, WARRIORS[u.defId].technique.effects, target);
  if (t === false) return null;
  b.mana -= techniqueCost(b, u);
  const r = new Runner(b, rng);
  r.technique(u, t);
  return r.events;
}

export function attemptCapture(b: BattleState, index: number, rng: HasRng): BattleEvent[] | null {
  const t = b.units[index];
  if (!t || !canCapture(b, t)) return null;
  b.captureUsed = true;
  const r = new Runner(b, rng);
  r.capture(alive(b, 'ally')[0].index, t);
  return r.events;
}

export function endTurn(b: BattleState, rng: HasRng): BattleEvent[] | null {
  if (b.phase !== 'player') return null;
  const r = new Runner(b, rng);
  for (const c of b.hand) {
    const e = CARDS[c.id].effect;
    if (e.type === 'curse') for (const u of alive(b, 'ally')) if (b.phase === 'player') r.curse(u, e.value);
  }
  if (b.phase !== 'player') return r.events;
  b.discard.push(...b.hand);
  b.hand = [];
  r.decay('ally', ['power', 'weak', 'stun']);
  r.enemyTurn();
  if (b.phase === 'player') r.startPlayerTurn();
  return r.events;
}

export function retreat(b: BattleState): void {
  if (b.phase === 'player') b.phase = 'lost';
}
