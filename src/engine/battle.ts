import { CARDS, isX } from '../data/cards';
import { CONFIRMED, PROVISIONAL as P, type CapitalParams } from '../data/config';
import { foeOf } from '../data/foes';
import { WARRIORS } from '../data/warriors';
import { chance, pick, rand, shuffle, type HasRng } from './rng';
import type {
  BattleEvent, BattleState, CardDef, Effect, HandCard, LeaderMod, Move, PassiveId, Per, Side, Stats, StatusId, Terrain, Unit,
} from './types';

export interface UnitSeed { warriorId: string | null; defId: string; level: number; /** current HP out of statsAt(...).hp; full when left out */ hp?: number }
export interface BattleSetup {
  kind: BattleState['kind']; attacker: BattleState['attacker']; defender: BattleState['defender'];
  territory: string | null; terrain: Terrain; allies: UnitSeed[]; enemies: UnitSeed[]; deck: string[]; params: CapitalParams;
  land?: BattleState['land'];
}
export const STATUSES: StatusId[] = ['power', 'focus', 'evade', 'taunt', 'regen', 'thorns', 'weak', 'vuln', 'bleed', 'poison', 'doom', 'seal', 'stun'];
const GOOD: StatusId[] = ['power', 'focus', 'evade', 'taunt', 'regen', 'thorns'];
export const freshStatus = () => Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<StatusId, number>;

export function statsAt(defId: string, level: number): Stats {
  const { base, growth } = WARRIORS[defId];
  const out = { ...base };
  for (const k of Object.keys(growth) as (keyof Stats)[]) out[k] = Math.round(base[k] + (growth[k] ?? 0) * (level - 1));
  return out;
}

// HP outside and inside a battle: leader skills, relics and the enemy multiplier change the maximum, so the share is kept.
export const hpIntoBattle = (hp: number, own: number, max: number) => Math.min(max, Math.max(1, Math.round((max * hp) / own)));
export function hpAfterBattle(u: Unit, before: number, own: number): number {
  if (u.state === 'down' && !u.fled) return 1;
  if (u.hp === hpIntoBattle(before, own, u.maxHp)) return before; // untouched: no rounding drift
  return Math.min(own, Math.max(1, Math.round((own * u.hp) / u.maxHp)));
}

// ---------- queries ----------
export const alive = (b: BattleState, side: Side) => b.units.filter((u) => u.side === side && u.state === 'up');
const other = (s: Side): Side => (s === 'ally' ? 'enemy' : 'ally');
export function leaderMod(b: BattleState, side: Side, mod: LeaderMod): number {
  // Landmarks, relics and stances always apply. Only the leader's skill is ever consulted, and only while the leader is standing.
  const l = b.units.find((u) => u.side === side && u.leader);
  return (b.land[side][mod] ?? 0) + (side === 'ally' ? b.stances[mod] ?? 0 : 0) + (l && l.state === 'up' ? WARRIORS[l.defId].leaderSkill.mods[mod] ?? 0 : 0);
}
/** Traits belong to enemies: the same person on the player's side fights with their technique instead. */
export const passive = (u: Unit, id: PassiveId): number => (u.side === 'enemy' ? foeOf(u.defId).passive?.[id] ?? 0 : 0);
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
export const isAttack = (c: CardDef) => c.effect.type === 'damage' || c.effect.type === 'drawDamage';
const payer = (b: BattleState) => b.units.find((u) => u.side === 'ally' && u.leader && u.state === 'up') ?? alive(b, 'ally')[0];
export function canPlay(b: BattleState, c: CardDef): boolean {
  return b.phase === 'player' && b.energy >= c.energy && b.mana >= c.mana && (!c.blood || (payer(b)?.hp ?? 0) > c.blood);
}
export function canUseTechnique(b: BattleState, u: Unit): boolean {
  return b.phase === 'player' && u.side === 'ally' && u.state === 'up' && u.status.stun === 0 && b.mana >= techniqueCost(b, u);
}
export function canCapture(b: BattleState, u: Unit): boolean {
  return b.phase === 'player' && u.side === 'enemy' && u.state === 'up' && u.capturable && !b.captureUsed && captureChance(u.hp) > 0;
}

interface Source { side: Side; atk: number; luck: number; unit: number; technique?: Unit; card?: CardDef; /** move values are written with 10 = an ordinary blow */ scale?: number }
const SCHOOL_MOD = { sword: 'swordPct', ninja: 'ninjaPct', magic: 'magicPct', war: 'warPct', tactics: null, none: null } as const;
const schoolPct = (b: BattleState, c?: CardDef) => { const m = c && SCHOOL_MOD[c.school]; return m ? leaderMod(b, 'ally', m) : 0; };
/** How much stronger enemies strike once a battle drags on; keeps anyone from healing up behind the last weak foe. */
export const fury = (b: BattleState) => Math.max(0, b.turn - P.furyFrom + 1) * P.furyPct;
/** Outgoing damage before the target's defence; also used by the UI to show real numbers on cards. */
export function outgoing(b: BattleState, src: Source, base: number, power: boolean, weak: boolean): number {
  let pct = 100 + leaderMod(b, src.side, 'damagePct');
  const l = b.units.find((u) => u.side === src.side && u.leader);
  if (l && l.hp * 2 <= l.maxHp) pct += leaderMod(b, src.side, 'desperatePct');
  if (src.technique) {
    pct += leaderMod(b, src.side, 'techPowerPct');
    if (src.technique.leader) pct += leaderMod(b, src.side, 'leaderDamagePct');
  }
  if (src.side === 'ally') {
    if (b.mana >= CONFIRMED.manaMax) pct += leaderMod(b, 'ally', 'fullManaPct');
    if (src.card) {
      pct += schoolPct(b, src.card) + (src.card.energy >= 2 ? leaderMod(b, 'ally', 'bigCostPct') : 0) + (b.count.firstAttack ? 0 : leaderMod(b, 'ally', 'firstAttackPct'));
      if (src.card.energy === 0 && !isX(src.card)) base += leaderMod(b, 'ally', 'zeroBonus');
    }
  } else {
    const u = b.units[src.unit];
    pct += fury(b) + u.grow + passive(u, 'pack') * (alive(b, 'enemy').length - 1);
  }
  return base * (src.scale ?? 1) * (src.atk / P.atkBaseline) * (Math.max(10, pct) / 100) * (power ? P.powerMultiplier : 1) * (weak ? P.weakMultiplier : 1);
}
export function cardSource(b: BattleState, card?: CardDef): Source {
  return { side: 'ally', atk: partyAverage(b, 'atk'), luck: partyAverage(b, 'luck'), unit: strikerIndex(b), card };
}
/** For cards, buffs and debuffs count when at least half of the standing party carries them. */
const partyHas = (b: BattleState, s: StatusId) => {
  const us = alive(b, 'ally');
  return us.length > 0 && us.filter((u) => u.status[s] > 0).length * 2 >= us.length;
};
export const cardDamage = (b: BattleState, base: number, card?: CardDef) => Math.round(outgoing(b, cardSource(b, card), base, partyHas(b, 'power'), partyHas(b, 'weak')));
export const techniqueDamage = (b: BattleState, u: Unit, base: number) =>
  Math.round(outgoing(b, { side: u.side, atk: u.atk, luck: u.luck, unit: u.index, technique: u }, base, u.status.power > 0, u.status.weak > 0));
/** Damage of one blow of an enemy's next move, before the target's defence. */
export function attackPreview(b: BattleState, u: Unit): number {
  const e = moveOf(u)?.effects.find((x) => x.type === 'damage') as Extract<Effect, { type: 'damage' }> | undefined;
  if (!e) return 0;
  const n = outgoing(b, foeSource(u), e.per === 'block' ? u.block * e.value : e.value, u.status.power > 0, u.status.weak > 0);
  return Math.round(n * (u.status.focus > 0 ? 2 : 1));
}
const foeSource = (u: Unit): Source => ({ side: u.side, atk: u.atk, luck: u.luck, unit: u.index, scale: P.enemyAttack / 10 });
/** Real strength of one blow of an enemy, for descriptions of its moves. */
export const foeDamage = (b: BattleState, u: Unit, base: number) => Math.round(outgoing(b, foeSource(u), base, u.status.power > 0, u.status.weak > 0));
export const PLAIN: Move = { name: '攻撃', icon: 'attack', effects: [{ type: 'damage', target: 'one', value: 10 }] };
/** The move an enemy has announced; sealed enemies fall back to a plain blow. */
export function moveOf(u: Unit): Move | null {
  if (u.intent?.type !== 'move') return null;
  const m = foeOf(u.defId).moves[u.intent.move ?? 0] ?? PLAIN;
  return m.special && u.status.seal > 0 ? PLAIN : m;
}
/** Which warrior visibly swings when a card is played (presentation only). */
function strikerIndex(b: BattleState): number {
  const us = alive(b, 'ally');
  return us.length ? us[(b.discard.length + b.turn) % us.length].index : 0;
}
/** The number a scaling card counts right now. */
export function countPer(b: BattleState, per: Per, target?: Unit | null): number {
  switch (per) {
    case 'hand': return b.hand.length;
    case 'attacks': return b.count.attacks;
    case 'block': return Math.max(0, ...alive(b, 'ally').map((u) => u.block));
    case 'missing': { const l = payer(b); return l ? l.maxHp - l.hp : 0; }
    case 'poison': return target?.status.poison ?? 0;
    case 'exhausted': return b.exhausted.length;
    case 'energy': return b.energy;
    case 'mana': return Math.floor(b.mana / 10);
  }
}
/** What a scaling card in hand would be worth if played now; null when it does not scale or depends on the target. */
export function livePreview(b: BattleState, c: CardDef): number | null {
  const e = c.effect;
  if (!('per' in e) || !e.per || e.per === 'poison') return null;
  const n = Math.round(e.value * (countPer(b, e.per) - (e.per === 'hand' ? 1 : 0)));
  return e.type === 'damage' ? cardDamage(b, n, c) : n;
}

// ---------- state changes ----------
class Runner {
  events: BattleEvent[] = [];
  constructor(public b: BattleState, public rng: HasRng) {}

  emit(e: Omit<BattleEvent, 'snap'>) {
    this.events.push({ ...e, snap: this.b.units.map((u) => ({ hp: u.hp, block: u.block, state: u.state, status: { ...u.status } })) });
  }
  mod(m: LeaderMod) { return leaderMod(this.b, 'ally', m); }
  blockAll(n: number) { if (n) for (const u of alive(this.b, 'ally')) this.block(u, n); }
  /** Harm that ignores defence, evasion and block. */
  sting(side: Side, n: number) {
    for (const u of alive(this.b, side)) {
      if (this.b.phase !== 'player') return;
      const lost = Math.min(u.hp, n);
      this.loseHp(u, lost);
      this.emit({ type: 'attack', to: u.index, amount: lost, blocked: 0 });
      this.checkDown(u);
    }
  }
  draw(n: number) {
    const b = this.b;
    let drawn = 0;
    for (; drawn < n && b.hand.length < P.handLimit; drawn++) {
      if (!b.draw.length) {
        if (!b.discard.length) break;
        b.draw = shuffle(this.rng, b.discard);
        b.discard = [];
        // Once per turn: a thin deck with free draw cards could otherwise reshuffle for ever.
        if (!b.count.shuffled) { b.count.shuffled = true; this.blockAll(this.mod('shuffleBlock')); b.energy += this.mod('shuffleEnergy'); }
      }
      b.hand.push(b.draw.pop()!);
    }
    if (drawn > 0) this.emit({ type: 'draw', amount: drawn });
  }
  add(id: string, to: 'hand' | 'discard' | 'draw') {
    const b = this.b, card = { uid: b.uid++, id };
    if (to === 'hand' && b.hand.length >= P.handLimit) to = 'discard';
    if (to === 'draw') b.draw.splice(Math.floor(rand(this.rng) * (b.draw.length + 1)), 0, card); else b[to].push(card);
  }
  addMana(n: number) { this.b.mana = Math.max(0, Math.min(CONFIRMED.manaMax, this.b.mana + n)); }
  loseHp(u: Unit, n: number) {
    u.hp = Math.max(0, u.hp - n);
  }
  checkDown(u: Unit) {
    const b = this.b;
    if (u.state === 'up' && u.hp <= 0) {
      if (u.side === 'ally' && b.count.secondWind < this.mod('secondWind')) {
        b.count.secondWind++; u.hp = 1; u.status.doom = 0;
        this.emit({ type: 'revive', to: u.index, amount: 1 });
        return;
      }
      const again = passive(u, 'revive');
      if (again && !u.revived) {
        u.revived = true; u.hp = Math.max(1, Math.round((u.maxHp * again) / 100)); u.status = freshStatus();
        this.emit({ type: 'revive', to: u.index, amount: u.hp });
        return;
      }
      u.state = 'down'; u.block = 0; u.intent = null;
      this.emit({ type: 'down', to: u.index });
      if (u.side === 'enemy') {
        const boom = passive(u, 'explode');
        u.stolen = 0; // a felled thief drops the loot
        for (const f of alive(b, 'enemy')) { const n = passive(f, 'avenge'); if (n) { f.grow += n; this.emit({ type: 'grow', to: f.index, amount: n }); } }
        this.addMana(this.mod('killMana'));
        b.energy += this.mod('killEnergy');
        const h = this.mod('killHeal');
        if (h) for (const a of alive(b, 'ally')) this.heal(a, h);
        this.checkEnd();
        if (b.phase === 'player') { this.draw(this.mod('killDraw')); if (boom) { this.emit({ type: 'explode', from: u.index }); this.sting('ally', boom); } }
      }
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
    if (target.status.stun === 0) {
      const evade = Math.min(P.evasionCap, target.luck * P.evasionPerLuck + leaderMod(b, target.side, 'evasion'));
      const shadow = target.status.evade > 0;
      if (shadow) target.status.evade--;
      if (shadow || rand(this.rng) * 100 < evade) { this.emit({ type: 'dodge', from: src.unit, to: target.index }); return; }
    }
    const crit = rand(this.rng) * 100 < Math.min(P.critCap, src.luck * P.critPerLuck + leaderMod(b, src.side, 'crit'));
    let dmg = outgoing(b, src, base, flags.power, flags.weak);
    if (crit) dmg *= P.critMultiplier;
    const focused = src.card ? alive(b, 'ally').find((u) => u.status.focus > 0) : b.units[src.unit].status.focus > 0 ? b.units[src.unit] : undefined;
    if (focused) { dmg *= 2; focused.status.focus--; }
    if (target.status.vuln > 0) dmg *= P.vulnMultiplier;
    if (alive(b, target.side).some((u) => u !== target && passive(u, 'guardian'))) dmg *= 0.5;
    if (!flags.pierce) dmg *= 1 - Math.min(P.defCap, target.def * P.defPerPoint);
    dmg = Math.max(1, Math.round(dmg * (1 - leaderMod(b, target.side, 'guardPct') / 100)));
    const blocked = flags.pierce ? 0 : Math.min(target.block, dmg);
    target.block -= blocked;
    const dealt = Math.min(target.hp, dmg - blocked + target.status.bleed);
    this.loseHp(target, dealt);
    this.emit({ type: 'attack', from: src.unit, to: target.index, amount: dealt, blocked, crit: crit || !!focused });
    const attacker = b.units[src.unit];
    const drain = (flags.drain ?? 0) + leaderMod(b, src.side, 'drainPct');
    if (drain && dealt && attacker.state === 'up') this.heal(attacker, Math.round((dealt * drain) / 100));
    if (target.hp > 0) {
      if (src.card && this.mod('attackBleed')) this.status(target, 'bleed', this.mod('attackBleed'));
      if (dealt && passive(attacker, 'venom')) this.status(target, 'poison', passive(attacker, 'venom'));
      if (dealt && passive(attacker, 'cutting')) this.status(target, 'bleed', passive(attacker, 'cutting'));
    }
    if (dealt && passive(attacker, 'steal')) { attacker.stolen += passive(attacker, 'steal'); this.emit({ type: 'steal', from: attacker.index, amount: passive(attacker, 'steal') }); }
    const thorns = leaderMod(b, target.side, 'thorns') + target.status.thorns;
    this.checkDown(target);
    if (thorns && attacker.state === 'up' && b.phase === 'player') {
      const n = Math.min(attacker.hp, thorns);
      this.loseHp(attacker, n);
      this.emit({ type: 'attack', from: target.index, to: attacker.index, amount: n, blocked: 0 });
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
    if (u.state !== 'up' || n <= 0) return;
    u.status[s] += n;
    this.emit({ type: 'status', to: u.index, amount: n, text: s });
  }
  /** Bonuses apply to what the player's cards and techniques inflict. */
  inflict(src: Source, t: Unit, s: StatusId, n: number) {
    if (src.side === 'ally' && t.side === 'enemy') {
      if (s === 'doom') n = Math.round(n * (1 + schoolPct(this.b, src.card) / 100)) + this.mod('doomBonus');
      if (s === 'poison') n += this.mod('poisonBonus');
      if (s === 'bleed') n += this.mod('bleedBonus');
    }
    this.status(t, s, n);
  }
  apply(e: Effect, src: Source, target: Unit | null, times = 1) {
    const { b } = this;
    const foes = () => alive(b, other(src.side));
    const mine = () => alive(b, src.side);
    const caster = src.technique ?? (src.side === 'enemy' ? b.units[src.unit] : undefined);
    const flags = caster
      ? { power: caster.status.power > 0, weak: caster.status.weak > 0 }
      : { power: partyHas(b, 'power'), weak: partyHas(b, 'weak') };
    const foe = () => (target && target.side !== src.side && target.state === 'up' ? target : null);
    const self = caster ?? b.units[src.unit];
    const friend = () => (target && target.side === src.side && target.state === 'up' ? target : self);
    switch (e.type) {
      case 'damage':
        for (let i = 0; i < (e.hits ?? 1); i++) {
          const f = foes();
          if (!f.length) break;
          const ts = e.target === 'all' ? f : e.target === 'random' ? [pick(this.rng, f)] : [foe()];
          for (const t of ts) {
            if (!t) continue;
            const n = e.per === 'poison' ? e.value * t.status.poison : e.per === 'block' && src.side === 'enemy' ? e.value * self.block : e.value * times;
            this.strike(src, t, n * (e.versus && t.status[e.versus] > 0 ? 2 : 1) * (e.first && b.count.attacks === 0 ? 2 : 1), { ...flags, pierce: e.pierce, drain: e.drain });
            if (e.killEnergy && t.state === 'down' && b.phase === 'player') { b.energy += e.killEnergy; this.emit({ type: 'resource' }); }
          }
        }
        break;
      case 'drawDamage':
        if (src.side === 'ally') this.draw(e.draw);
        { const t = foe(); if (t) this.strike(src, t, e.value, flags); }
        break;
      case 'block': case 'heal': case 'status': {
        const ts = e.target === 'self' ? [self]
          : e.target === 'ally' ? [friend()]
          : e.target === 'allies' ? mine()
          : e.target === 'all' ? foes()
          : e.target === 'random' ? foes().slice(0, 1) : [foe()];
        for (const t of ts) {
          if (!t) continue;
          if (e.type === 'block') this.block(t, Math.round(e.value * times));
          else if (e.type === 'heal') this.heal(t, e.value);
          else this.inflict(src, t, e.status, e.value);
        }
        break;
      }
      case 'amplify': for (const t of e.target === 'all' ? foes() : [foe()]) if (t && t.status[e.status]) this.status(t, e.status, Math.round(t.status[e.status] * (e.times - 1))); break;
      case 'burst': for (const t of foes()) if (t.status.poison > 0 && b.phase === 'player') this.bite(t, t.status.poison); break;
      case 'strip': for (const t of e.target === 'all' ? foes() : [foe()]) if (t) { t.block = 0; for (const s of GOOD) t.status[s] = 0; this.emit({ type: 'block', to: t.index, amount: 0 }); } break;
      case 'fortify': { const t = friend(); this.block(t, t.block); break; }
      case 'cleanse': for (const t of mine()) for (const s of STATUSES) if (!GOOD.includes(s)) t.status[s] = 0; this.emit({ type: 'resource' }); break;
      case 'grow': for (const t of e.target === 'allies' ? mine() : [self]) { t.grow += e.value; this.emit({ type: 'grow', to: t.index, amount: e.value }); } break;
      // Hand, energy, mana and stances belong to the player's party only.
      case 'draw': if (src.side === 'ally') this.draw(e.value); break;
      case 'energy': if (src.side === 'ally') { b.energy += e.value; this.emit({ type: 'resource' }); } break;
      case 'mana': if (src.side === 'ally') { this.addMana(e.value); this.emit({ type: 'resource' }); } break;
      case 'stance': if (src.side === 'ally') { b.stances[e.mod] = (b.stances[e.mod] ?? 0) + e.value; this.emit({ type: 'stance' }); } break;
      case 'create': for (let i = 0; i < e.value; i++) this.add(e.id, 'hand'); this.emit({ type: 'draw', amount: e.value }); break;
      case 'cycle': { const n = b.hand.length; b.discard.push(...b.hand); b.hand = []; this.draw(n); break; }
      case 'recall': {
        const back = e.what === 'zero' ? b.discard.filter((c) => CARDS[c.id].energy === 0 && !CARDS[c.id].mana && !isX(CARDS[c.id])) : b.discard.slice(-1);
        for (const c of back) if (b.hand.length < P.handLimit) { b.discard.splice(b.discard.indexOf(c), 1); b.hand.push(c); }
        this.emit({ type: 'draw', amount: back.length });
        break;
      }
      // Enemy tricks.
      case 'litter': for (let i = 0; i < e.value; i++) this.add(e.id, 'discard'); this.emit({ type: 'litter', from: src.unit, amount: e.value, text: CARDS[e.id].name }); break;
      case 'drainMana': { const n = Math.min(b.mana, e.value); this.addMana(-n); this.emit({ type: 'drain', from: src.unit, amount: n }); break; }
      case 'chill': b.next.energy -= e.value; this.emit({ type: 'stance' }); break;
      case 'snare': b.next.draw -= e.value; this.emit({ type: 'stance' }); break;
      case 'flee': self.state = 'down'; self.fled = true; self.intent = null; this.emit({ type: 'flee', to: self.index }); this.checkEnd(); break;
      case 'curse': case 'junk': break;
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
  bite(u: Unit, n: number) {
    n = Math.min(u.hp, n);
    this.loseHp(u, n);
    this.emit({ type: 'poison', to: u.index, amount: n });
    this.checkDown(u);
  }
  /** Lasting effects at the start of a side's turn: healing first, then poison, then doom. */
  upkeep(side: Side) {
    for (const u of alive(this.b, side)) {
      if (this.b.phase !== 'player') return;
      if (u.status.regen > 0) this.heal(u, u.status.regen--);
      if (u.status.poison > 0) this.bite(u, u.status.poison--);
      if (u.state === 'up' && u.status.doom >= u.hp && this.b.phase === 'player') { u.hp = 0; this.emit({ type: 'doom', to: u.index }); this.checkDown(u); }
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
    const keep = Math.min(100, leaderMod(this.b, side, 'keepBlockPct')) / 100;
    for (const u of alive(this.b, side)) if (!passive(u, 'shell')) u.block = Math.floor(u.block * keep);
  }
  turnBonuses(side: Side) {
    const bl = leaderMod(this.b, side, 'turnBlock');
    const he = leaderMod(this.b, side, 'turnHeal');
    for (const u of alive(this.b, side)) { this.block(u, bl); if (he) this.heal(u, he); }
  }
  chooseIntents() {
    const allies = alive(this.b, 'ally');
    const weakest = [...allies].sort((x, y) => x.hp - y.hp)[0];
    for (const u of alive(this.b, 'enemy')) {
      const foe = foeOf(u.defId);
      const prey = this.b.attacker !== 'heaven' ? allies.find((a) => a.capturable && captureChance(a.hp) > 0) : undefined;
      const target = pick(this.rng, allies).index;
      if (!foe.own && u.charge >= P.enemyTechniqueEvery && !u.status.seal) u.intent = { type: 'technique', target };
      else if (prey && chance(this.rng, P.enemyCaptureChance)) u.intent = { type: 'capture', target: prey.index };
      else {
        const move = foe.pattern[u.step % foe.pattern.length];
        u.intent = { type: 'move', move, target: foe.moves[move].hunt ? weakest.index : target };
      }
    }
  }
  startPlayerTurn() {
    const b = this.b;
    b.turn++;
    b.captureUsed = false;
    b.count.attacks = 0; b.count.emptied = b.count.tech = b.count.shuffled = b.count.tenth = false;
    if (b.turn > 1) { this.clearBlock('ally'); this.addMana(b.manaRegen + this.mod('manaRegen')); }
    b.energy = Math.max(0, b.energyPerTurn + this.mod('turnEnergy') + (b.turn === 1 ? this.mod('startEnergy') : 0) + b.next.energy);
    const cards = Math.max(1, b.drawPerTurn + this.mod('turnDraw') + (b.turn === 1 ? this.mod('firstDraw') : 0) + b.next.draw);
    b.next = { energy: 0, draw: 0 };
    this.emit({ type: 'turn', amount: b.turn, text: 'ally' });
    this.turnBonuses('ally');
    if (b.turn === 3) this.blockAll(this.mod('thirdBlock'));
    this.upkeep('ally');
    if (b.phase !== 'player') return;
    for (const u of alive(b, 'enemy')) { this.status(u, 'poison', this.mod('turnPoison')); this.status(u, 'doom', this.mod('turnDoom')); }
    this.chooseIntents();
    this.draw(cards);
  }
  enemyTurn() {
    const b = this.b;
    this.emit({ type: 'turn', amount: b.turn, text: 'enemy' });
    this.clearBlock('enemy');
    this.turnBonuses('enemy');
    this.upkeep('enemy');
    for (const u of alive(b, 'enemy')) {
      this.block(u, passive(u, 'shell'));
      const n = passive(u, 'ritual');
      if (n) { u.grow += n; this.emit({ type: 'grow', to: u.index, amount: n }); }
    }
    for (const u of b.units.filter((x) => x.side === 'enemy')) {
      if (b.phase !== 'player') return;
      if (u.state !== 'up' || !u.intent) continue;
      if (u.status.stun > 0) { this.emit({ type: 'stunned', to: u.index }); u.intent = null; continue; }
      const allies = alive(b, 'ally');
      const bait = allies.find((a) => a.status.taunt > 0);
      const wanted = u.intent.target === undefined ? undefined : b.units[u.intent.target];
      const target = bait ?? (wanted?.state === 'up' ? wanted : pick(this.rng, allies));
      const { type } = u.intent, move = moveOf(u) ?? PLAIN;
      u.charge = type === 'technique' ? 0 : u.charge + 1;
      if (type === 'move') u.step++;
      if (type === 'technique' && !u.status.seal) this.technique(u, target);
      else if (type === 'capture' && captureChance(target.hp) > 0 && target.capturable) this.capture(u.index, target);
      else {
        if (move.icon !== 'attack' || move.special) this.emit({ type: 'guard', from: u.index, text: move.name });
        for (const e of move.effects) { if (u.state !== 'up' || b.phase !== 'player') break; this.apply(e, foeSource(u), target); }
      }
      u.intent = null;
    }
    // Vulnerability on enemies is spent after the player has had a full turn to exploit it.
    this.decay('enemy', ['power', 'weak', 'stun', 'vuln', 'seal']);
    this.decay('ally', ['vuln', 'taunt']);
    for (const u of b.units) u.status.bleed = Math.floor(u.status.bleed / 2);
  }
  capture(from: number, t: Unit) {
    const ok = rand(this.rng) * 100 < captureChance(t.hp);
    if (ok) { t.state = 'captured'; t.block = 0; t.intent = null; }
    this.emit({ type: ok ? 'captureOk' : 'captureFail', from, to: t.index, amount: captureChance(t.hp) });
    if (ok) this.checkEnd();
  }
  /** Everything that reacts to a card having been played. */
  afterCard(card: CardDef, gone: boolean) {
    const { b } = this;
    b.count.cards++;
    if (isAttack(card)) {
      b.count.attacks++; b.count.firstAttack = true;
      if (b.count.attacks % 3 === 0 && b.phase === 'player') {
        this.blockAll(this.mod('combo3Block'));
        if (this.mod('combo3Strike')) this.sting('enemy', this.mod('combo3Strike'));
        if (b.phase === 'player') this.draw(this.mod('combo3Draw'));
      }
    } else for (const u of alive(b, 'enemy')) { const n = passive(u, 'shun'); if (n) { u.grow += n; this.emit({ type: 'grow', to: u.index, amount: n }); } }
    if (gone && b.phase === 'player') {
      this.blockAll(this.mod('exhaustBlock'));
      if (this.mod('exhaustStrike')) this.sting('enemy', this.mod('exhaustStrike'));
    }
    if (b.phase !== 'player') return;
    if (b.count.cards % 10 === 0 && !b.count.tenth && this.mod('tenthEnergy')) { b.count.tenth = true; b.energy += this.mod('tenthEnergy'); this.emit({ type: 'resource' }); }
    if (!b.hand.length && !b.count.emptied && this.mod('emptyDraw')) { b.count.emptied = true; this.draw(this.mod('emptyDraw')); }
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
      status: freshStatus(), state: 'up', intent: null, charge: 1 + (index % 2), step: index % 3, grow: 0, stolen: 0,
    };
  };
  const shuffled = shuffle(rng, cards), opening = (c: HandCard) => !!CARDS[c.id].first;
  const battle: BattleState = {
    kind: s.kind, attacker: s.attacker, defender: s.defender, territory: s.territory, terrain: s.terrain,
    land: s.land ?? { ally: {}, enemy: {} },
    turn: 0, phase: 'player', energy: 0, energyPerTurn: s.params.energy, mana: CONFIRMED.manaStart,
    manaRegen: s.params.manaRegen, drawPerTurn: s.params.draw, draw: [...shuffled.filter((c) => !opening(c)), ...shuffled.filter(opening)], hand: [], discard: [], exhausted: [],
    units: [...s.allies.map((a, i) => unit(a, 'ally', i, i === 0)), ...s.enemies.map((e, i) => unit(e, 'enemy', i + s.allies.length, i === 0))],
    captureUsed: false, uid, stances: {}, next: { energy: 0, draw: 0 },
    count: { attacks: 0, cards: 0, firstAttack: false, emptied: false, tech: false, shuffled: false, tenth: false, secondWind: 0 },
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
      r.status(u, 'power', leaderMod(battle, side, 'openingPower'));
      r.status(u, 'evade', leaderMod(battle, side, 'startEvade') + passive(u, 'evade'));
      r.status(u, 'thorns', passive(u, 'thorns'));
    }
    for (const u of alive(battle, other(side))) {
      for (const [mod, id] of [['openingWeak', 'weak'], ['openingVuln', 'vuln'], ['openingPoison', 'poison'], ['openingBleed', 'bleed'], ['openingDoom', 'doom'], ['openingSeal', 'seal']] as const) {
        r.status(u, id, leaderMod(battle, side, mod));
      }
    }
  }
  for (let i = 0; i < leaderMod(battle, 'ally', 'startCurse'); i++) r.add('onnen', 'draw');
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
  const card = CARDS[b.hand[i].id], e = card.effect;
  if (!canPlay(b, card)) return null;
  const t = resolveTarget(b, [e], target);
  if (t === false) return null;
  b.energy -= card.energy;
  b.mana -= card.mana;
  const src = cardSource(b, card);
  const [used] = b.hand.splice(i, 1);
  const r = new Runner(b, rng);
  r.emit({ type: 'card', from: src.unit, text: card.name });
  if (card.blood) { const u = payer(b); r.loseHp(u, card.blood); r.emit({ type: 'curse', to: u.index, amount: card.blood, text: 'blood' }); }
  const per = 'per' in e && e.per && e.per !== 'poison' ? e.per : null;
  const times = per ? countPer(b, per, t) : 1;
  if (per === 'energy') b.energy = 0;
  if (per === 'mana') b.mana %= 10;
  r.apply(e, src, t, times);
  // Tokens simply vanish; they do not count as cards used up. The pile is filled after the effect, so a card can never draw itself.
  if (card.rarity !== 'token') (card.once ? b.exhausted : b.discard).push(used);
  r.afterCard(card, !!card.once);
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
  if (b.phase === 'player') {
    r.blockAll(r.mod('techBlock'));
    if (!b.count.tech) { b.count.tech = true; b.energy += r.mod('techEnergy'); r.draw(r.mod('techDraw')); }
  }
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
  if (!b.count.attacks) b.next.energy += r.mod('noAttackEnergy');
  const stay = (c: HandCard) => !!CARDS[c.id].keep || (r.mod('keepHand') > 0 && CARDS[c.id].effect.type !== 'curse');
  b.discard.push(...b.hand.filter((c) => !stay(c)));
  b.hand = b.hand.filter(stay);
  r.decay('ally', ['power', 'weak', 'stun']);
  r.enemyTurn();
  if (b.phase === 'player') r.startPlayerTurn();
  return r.events;
}

export function retreat(b: BattleState): void {
  if (b.phase === 'player') b.phase = 'lost';
}

/** Fills in what battles saved by an older version lack. */
export function upgradeBattle(b: BattleState): void {
  const used = [...b.draw, ...b.hand, ...b.discard].map((c) => c.uid);
  Object.assign(b, { exhausted: [], uid: Math.max(0, ...used) + 1, stances: {}, next: { energy: 0, draw: 0 }, count: { attacks: 0, cards: 0, firstAttack: false, emptied: false, tech: false, shuffled: false, tenth: false, secondWind: 0 } });
  for (const u of b.units) {
    u.status = { ...freshStatus(), ...u.status };
    Object.assign(u, { step: u.index % 3, grow: 0, stolen: 0 });
    if (u.intent && u.intent.type !== 'technique' && u.intent.type !== 'capture') u.intent = { type: 'move', move: foeOf(u.defId).pattern[u.step % foeOf(u.defId).pattern.length], target: u.intent.target ?? 0 };
  }
}
