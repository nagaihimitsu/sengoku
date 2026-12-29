import { CARDS, CURSES, isJunk, isX, POOL, poolOf } from '../data/cards';
import { CONFIRMED, PROVISIONAL as P, type CapitalParams } from '../data/config';
import { foeIn, foeOf, opening } from '../data/foes';
import { ITEMS } from '../data/items';
import { growthHp, techniqueAt, traitsAt } from '../data/growth';
import { SHIKI } from '../data/shiki';
import { isSpirit, WARRIORS } from '../data/warriors';
import { chance, pick, rand, shuffle, type HasRng } from './rng';
import type {
  BattleEvent, BattleState, CardDef, Choice, Cond, Effect, Fate, HandCard, LeaderMod, Mods, Move, PassiveId, Per, PhaseDef, School, Shiki, Side, Stage, StatusId, Technique, Terrain, Unit,
} from './types';

export interface UnitSeed { warriorId: string | null; defId: string; level: number; /** current HP out of maxHpAt(...); full when left out */ hp?: number; /** the path taken at the fork */ path?: number; /** share of the HP a great foe has at this stage */ bulk?: number; /** how many later forms it can take, whatever the stage says */ forms?: number }
export interface BattleSetup {
  kind: BattleState['kind']; attacker: BattleState['attacker']; defender: BattleState['defender'];
  territory: string | null; terrain: Terrain; allies: UnitSeed[]; enemies: UnitSeed[]; deck: string[]; params: CapitalParams;
  land?: BattleState['land'];
  /** The nation whose arts can be called on in battle, and the gold at hand. */
  school?: School; purse?: number; goldScale?: number;
  /** Consumable items on the belt. */ items?: string[];
  /** Stage of the campaign: which later forms great foes know. */ stage?: Stage; reserve?: BattleState['reserve'];
  /** 防壁 for every enemy that lasts for the first exchange only. */ ward?: number;
}
export const STATUSES: StatusId[] = ['power', 'focus', 'evade', 'taunt', 'riposte', 'mist', 'regen', 'thorns', 'weak', 'vuln', 'bleed', 'poison', 'doom', 'trap', 'confuse', 'seal', 'stun'];
/** What a lord shakes off when they take another form. */
const HAMPER: StatusId[] = ['weak', 'vuln', 'confuse', 'seal', 'stun'];
const GOOD: StatusId[] = ['power', 'focus', 'evade', 'taunt', 'riposte', 'mist', 'regen', 'thorns'];
export const freshStatus = () => Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<StatusId, number>;

/** Maximum HP at a level: the only number a level raises. Everything else it gives is an ability (data/growth.ts). */
export const maxHpAt = (defId: string, level: number): number => WARRIORS[defId].hp + (WARRIORS[defId].mob === undefined || WARRIORS[defId].recruit ? growthHp(defId) : P.foeHpPerLevel) * (level - 1);

// HP outside and inside a battle: leader skills, relics and the enemy multiplier change the maximum, so the share is kept.
export const hpIntoBattle = (hp: number, own: number, max: number) => Math.min(max, Math.max(1, Math.round((max * hp) / own)));
export function hpAfterBattle(u: Unit, before: number, own: number): number {
  if (u.state === 'down' && !u.fled) return 1;
  if (u.hp === hpIntoBattle(before, own, u.maxHp)) return before; // untouched: no rounding drift
  return Math.min(own, Math.max(1, Math.round((own * u.hp) / u.maxHp)));
}

// ---------- queries ----------
export const alive = (b: BattleState, side: Side) => b.units.filter((u) => u.side === side && u.state === 'up');
/** Those right beside someone in their own line. A gap between two is a gap: fire does not jump over it. */
const beside = (b: BattleState, u: Unit) => alive(b, u.side).filter((x) => Math.abs(x.index - u.index) === 1);
/** How far somebody has rolled a snowball: 1 small, 2 as tall as they are, 3 about to come down on everybody. 0 for whoever rolls none. */
export const ballOf = (u: Unit): number => (passive(u, 'swell') ? (u.step % habits(u).pattern.length) + 1 : 0);
/** How many heads are left to bite. What has been cut off never grows back, whatever heals. */
export const headsOf = (u: Unit): number => { const n = passive(u, 'heads'); return n && Math.min(u.heads ?? n, Math.max(1, Math.ceil((u.hp / u.maxHp) * n))); };
/** How many tails a fox shows that leads a procession: three, three more for every round it walked past in peace, and all nine once its eyes are open. */
export const tailsOf = (u: Unit): number => (u.side === 'enemy' && foeOf(u.defId).passive?.march ? (u.phase ? 9 : u.tails ?? P.marchTails) : 0);
/** Heads or tails, whichever it has: as many as the drawing shows, and as many as it strikes with. */
export const partsOf = (u: Unit): number => headsOf(u) || tailsOf(u);
/** How often a blow of this one lands. */
export const hitsOf = (u: Unit, e: Extract<Effect, { type: 'damage' }>): number => (e.each ? partsOf(u) || 1 : e.hits ?? 1);
/** Those of the party a foe holds in its hands. */
export const heldBy = (b: BattleState, u: Unit): Unit[] => alive(b, 'ally').filter((a) => a.held === u.index);
/** Whether the other side only walks past for now: nobody there strikes until they are struck, or the procession is over. */
export const marching = (b: BattleState): Unit | undefined => alive(b, 'enemy').find((u) => u.march);
/** Whether the next move of an enemy is hidden from the player. A stunned one hides nothing, and neither does one about to make a prisoner. */
export const veiled = (u: Unit): boolean => u.intent?.type === 'move' && !u.status.stun && passive(u, 'veil') > 0;
/** What an enemy's blow is worth before anything is added: some hit with the thickness of their wall. */
const weight = (u: Unit, e: Extract<Effect, { type: 'damage' }>): number => (e.per === 'block' ? u.block * e.value : e.value);
/** Whether there is water left in its dish. */
export const wet = (u: Unit): boolean => !u.dry && passive(u, 'dish') > 0;
const other = (s: Side): Side => (s === 'ally' ? 'enemy' : 'ally');
/** Everything lasting that a side can count on: landmarks and relics, stances, the leader's skill while the leader stands, and the traits of everyone standing. */
export function leaderMod(b: BattleState, side: Side, mod: LeaderMod): number {
  let n = (b.land[side][mod] ?? 0) + (side === 'ally' ? b.stances[mod] ?? 0 : 0);
  for (const u of b.units) if (u.side === side && u.state === 'up') n += (u.mods[mod] ?? 0) + (u.leader ? WARRIORS[u.defId].leaderSkill.mods[mod] ?? 0 : 0);
  return n;
}
export const sumMods = (list: Mods[]): Mods => {
  const out: Mods = {};
  for (const m of list) for (const [k, v] of Object.entries(m)) out[k as LeaderMod] = (out[k as LeaderMod] ?? 0) + v!;
  return out;
};
/** A trait that concerns its bearer alone. */
const own = (u: Unit, mod: LeaderMod): number => u.mods[mod] ?? 0;
export const techniqueOf = (u: { defId: string; level: number }): Technique => techniqueAt(u.defId, u.level);
/** Habits belong to enemies: the same person on the player's side has traits instead. */
export const passive = (u: Unit, id: PassiveId): number => (u.side === 'enemy' ? habits(u).passive?.[id] ?? 0 : 0);
/** How an enemy acts right now: great foes change with the form they have taken. */
export const habits = (u: { defId: string; phase?: number }) => foeIn(u.defId, u.phase ?? 0);
/** The form a great foe will take next, if it knows one at this stage of the campaign. */
export function nextPhase(b: BattleState, u: Unit): PhaseDef | null {
  const p = u.side === 'enemy' ? foeOf(u.defId).phases?.[u.phase ?? 0] : undefined;
  return p && (u.forms === undefined ? p.stage <= b.stage : (u.phase ?? 0) < u.forms) ? p : null;
}
/** Nothing takes it below this until it has changed; what a blow has left over then strikes the new form, down to the next change at most. */
const gateOf = (b: BattleState, u: Unit): number => { const p = nextPhase(b, u); return p ? Math.ceil((u.maxHp * p.at) / 100) : 0; };
/** A great foe that has just lost a round to a stun keeps its feet through the next, so that nobody is held still for a whole battle. */
export const steady = (b: BattleState, u: Unit): boolean => u.side === 'enemy' && u.dazed === b.turn - 1 && !!foeOf(u.defId).phases;
export function techniqueCost(b: BattleState, u: Unit): number {
  if (u.side === 'ally' && b.freeTech > 0) return 0;
  return Math.max(0, techniqueOf(u).mana - leaderMod(b, u.side, 'techCost'));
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
/** Cards are used by the leader: their wounds pay for them, and their statuses count. Someone else steps in while the leader is down. */
export const payer = (b: BattleState) => b.units.find((u) => u.side === 'ally' && u.leader && u.state === 'up') ?? alive(b, 'ally')[0];
/** Everything a card does, in order. */
export const effectsOf = (c: CardDef): Effect[] => (c.plus ? [c.effect, c.plus] : [c.effect]);
/** Energy needed to use a card right now. */
export const costOf = (b: BattleState, h: HandCard): number => (b.freeCards > 0 ? 0 : fullCost(b, h));
/** Whether a state or a curse can be thrown into the fire as if it were a card. */
const fuels = (b: BattleState, c: CardDef) => isJunk(c) && leaderMod(b, 'ally', 'junkFuel') > 0;
/** Whether a guard or an art is used up for no energy: attacks, stances and burdens never are. */
const smoulders = (b: BattleState, c: CardDef) => !isAttack(c) && !isJunk(c) && c.effect.type !== 'stance' && leaderMod(b, 'ally', 'skillBurn') > 0;
/** The same, before an item pays for it. */
function fullCost(b: BattleState, h: HandCard): number {
  const c = CARDS[h.id];
  if (fuels(b, c)) return 0;
  const less = (isAttack(c) || b.count.skills ? 0 : leaderMod(b, 'ally', 'skillCheap')) + (c.energy < 2 || b.count.bigs ? 0 : leaderMod(b, 'ally', 'bigCheap'));
  return Math.max(0, Math.min(smoulders(b, c) ? 0 : c.energy, h.cost ?? c.energy, h.price ?? c.energy) - (c.cheaper ? b.count[c.cheaper] : 0) - less) + (h.tax ?? 0);
}
export const goldCost = (b: BattleState, c: CardDef) => Math.round(((c.gold ?? 0) * b.goldScale) / 10) * 10;
export const ammoMax = (b: BattleState) => P.ammoMax + leaderMod(b, 'ally', 'ammoMax');
/** Rounds a card needs; one that fires everything needs at least one. */
export const ammoNeed = (c: CardDef): number => (c.ammo === 'all' ? 1 : c.ammo ?? 0);
/** Cards still in hand when the next turn begins. Burdens are never kept by 静中の動: they would fill the hand for the rest of the battle. */
export const staysInHand = (b: BattleState, c: HandCard) => !!CARDS[c.id].keep || (leaderMod(b, 'ally', 'keepHand') > 0 && !isJunk(CARDS[c.id]));
/** A card that spends all the energy there is: with none left it would only be lost, together with its rounds, mana or blood. */
const eatsEnergy = (c: CardDef) => (c.effect.type === 'damage' && c.effect.flurry === true) || ('per' in c.effect && c.effect.per === 'energy');
/** Why a card in hand cannot be used now, in the player's words; null when it can. */
export function refusal(b: BattleState, h: HandCard): string | null {
  const c = CARDS[h.id];
  if (!free(b)) return 'いまは使えない';
  if (c.unplayable && !fuels(b, c)) return 'この札は使えない';
  if (h.web) return '糸に巻かれている。攻撃札を使うたび、糸が1枚切れる';
  const limit = Math.min(...b.hand.map((x) => CARDS[x.id].limit ?? Infinity));
  if (b.count.turnCards >= limit) return `呪縛のため、この番はもう札を使えない（${limit}枚まで）`;
  if (b.energy < costOf(b, h)) return '気力が足りない';
  if (b.mana < c.mana) return '霊力が足りない';
  if (b.energy <= costOf(b, h) && !smoulders(b, c) && eatsEnergy(c)) return '使う気力がない';
  if ('per' in c.effect && c.effect.per === 'mana' && b.mana < 10 && !smoulders(b, c)) return '霊力が足りない';
  if (c.effect.type === 'awaken' && !awakenable(b).some((x) => x !== h)) return '気力のかかる札が手札にない';
  if (b.ammo < ammoNeed(c)) return '弾が足りない';
  if (c.gold && b.purse + b.gold < goldCost(b, c)) return '金が足りない';
  if (c.blood && (payer(b)?.hp ?? 0) <= c.blood) return '大将のHPが足りない';
  return null;
}
export const canPlay = (b: BattleState, h: HandCard): boolean => refusal(b, h) === null;
/** The player may act: it is their turn and no question is open. */
const free = (b: BattleState) => b.phase === 'player' && !b.choice;
/** Cards in hand an item could improve: those with a fixed amount of damage or block, or those that cost energy for the whole battle, not only by a price or a surcharge of this turn. */
export const honeable = (b: BattleState) => b.hand.filter((h) => { const e = CARDS[h.id].effect; return e.type === 'drawDamage' || ((e.type === 'damage' || e.type === 'block') && !e.per); });
export const awakenable = (b: BattleState) => b.hand.filter((h) => { const c = CARDS[h.id]; return !c.unplayable && !smoulders(b, c) && Math.min(c.energy, h.price ?? c.energy) > 0; });
/** Cards in hand that cost energy at this moment, whatever they cost otherwise. */
const costly = (b: BattleState) => b.hand.filter((h) => !CARDS[h.id].unplayable && fullCost(b, h) > 0);
/** Why one effect of an item would do nothing right now; null when it would do something. */
function idle(b: BattleState, e: Effect): string | null {
  const us = alive(b, 'ally');
  switch (e.type) {
    case 'heal': return us.some((u) => u.hp < u.maxHp) ? null : '傷ついた味方がいない';
    case 'cleanse': return us.some(ill) ? null : '消す悪い状態がない';
    case 'mana': return b.mana < CONFIRMED.manaMax ? null : '霊力はもう満ちている';
    case 'fetch': return (e.from === 'draw' ? b.draw.length + b.discard.length : b[e.from].length) ? null : e.from === 'draw' ? '山札がない' : '捨札がない';
    case 'cycle': return b.hand.length ? null : '手札がない';
    case 'hone': return honeable(b).length ? null : 'ダメージか防壁の札が手札にない';
    case 'awaken': return awakenable(b).length ? null : '気力のかかる札が手札にない';
    case 'cheapen': return costly(b).some((h) => !e.attack || isAttack(CARDS[h.id])) ? null : `気力のかかる${e.attack ? '攻撃札' : '札'}が手札にない`;
    case 'crit': return b.crit < P.critFull ? null : '会心の気はもう満ちている';
    case 'load': return b.ammo < ammoMax(b) ? null : '弾はもう満ちている';
    case 'draw': return b.hand.length < P.handLimit && b.draw.length + b.discard.length ? null : 'もう札を引けない';
    default: return null;
  }
}
/** Why an item cannot be used now, in the player's words; null when it can. */
export function itemRefusal(b: BattleState, id: string): string | null {
  if (!free(b)) return 'いまは使えない';
  const { effects } = ITEMS[id];
  if (effects.some((e) => e.type === 'loseHp' && (payer(b)?.hp ?? 0) <= e.value)) return '大将のHPが足りない';
  const why = effects.filter((e) => e.type !== 'loseHp').map((e) => idle(b, e));
  return why.every(Boolean) ? why[0] : null;
}
/** Why somebody cannot use their technique now, in words for the player; null when they can. The player's people have it once in a battle. */
export function techniqueRefusal(b: BattleState, u: Unit): string | null {
  if (u.techUsed) return '固有技は一戦に一度だけ。もう使った';
  if (u.status.stun > 0) return '気絶している';
  if (u.held !== undefined) return `握られている。気力${P.gripCost}で振りほどける`;
  return b.mana < techniqueCost(b, u) ? '霊力が足りない' : null;
}
export const canUseTechnique = (b: BattleState, u: Unit): boolean => free(b) && u.side === 'ally' && u.state === 'up' && !techniqueRefusal(b, u);
/** Whether somebody can wrench themselves out of the hand that holds them. */
export const canBreakFree = (b: BattleState, u: Unit): boolean => free(b) && u.side === 'ally' && u.state === 'up' && u.held !== undefined && !u.status.stun && b.energy >= P.gripCost;
export function canCapture(b: BattleState, u: Unit): boolean {
  return free(b) && u.side === 'enemy' && u.state === 'up' && u.capturable && !b.captureUsed && captureChance(u.hp) > 0;
}

/** Whoever acts: `unit` is the leader for cards. */
interface Source { side: Side; unit: number; technique?: Unit; card?: CardDef; /** the gauge was full when the card was played */ crit?: boolean; /** thrown or used by hand: the written numbers are final */ item?: boolean; /** no level, rage or company makes this blow any heavier */ flat?: boolean }
const SCHOOL_MOD = { sword: 'swordBonus', ninja: 'ninjaBonus', magic: 'magicBonus', gun: 'gunBonus', free: 'freeBonus', status: null, curse: null } as const;
/** How much harder enemies strike once a battle drags on; keeps anyone from healing up behind the last weak foe. */
export const fury = (b: BattleState) => Math.max(0, b.turn - P.furyFrom + 1) * P.furyStep;
/** One entry of the sum behind a blow, for the player to read: `add` is an amount, `mul` a factor. */
export interface Part { key: LeaderMod | 'kenki' | 'powder' | 'cap' | 'fury' | 'grow' | 'pack' | 'power' | 'weak' | 'focus' | 'crit' | 'vuln' | 'guardian' | 'dish' | 'level'; add?: number; mul?: number }
const ill = (u: Unit) => STATUSES.some((s) => !GOOD.includes(s) && u.status[s] > 0);
/**
 * The damage of one blow. A card deals what is written on it: first come visible flat bonuses, then the few statuses that multiply,
 * last what the target takes off. Without a target the result is what the card itself promises. Block is not part of it.
 */
export function blow(b: BattleState, src: Source, value: number, target: Unit | null = null, parts?: Part[]): number {
  const me = b.units[src.unit], mod = (m: LeaderMod) => leaderMod(b, src.side, m);
  let n = value;
  const add = (key: Part['key'], x: number) => { if (x) { n += x; parts?.push({ key, add: x }); } };
  const mul = (key: Part['key'], x: number) => { n *= x; parts?.push({ key, mul: x }); };
  if (src.side === 'enemy' && !src.flat) { n = Math.round(n * (1 + P.foeBlowPerLevel * (me.level - 1))); add('fury', fury(b)); add('grow', me.grow); add('pack', passive(me, 'pack') * (alive(b, 'enemy').length - 1)); }
  add('might', mod('might'));
  const lead = src.side === 'ally' ? payer(b) : b.units.find((u) => u.side === 'enemy' && u.leader);
  if (lead && lead.hp * 2 <= lead.maxHp) add('desperate', mod('desperate'));
  if (src.technique) { add('techBonus', mod('techBonus')); if (src.technique.leader) add('leaderTechBonus', mod('leaderTechBonus')); }
  if (src.side === 'ally') {
    add('woundedMight', mod('woundedMight') * alive(b, 'ally').filter((u) => u.hp * 2 <= u.maxHp).length);
    if (src.card) {
      const c = src.card, school = SCHOOL_MOD[c.school];
      if (school) add(school, mod(school));
      if (c.energy === 0 && !isX(c)) add('zeroBonus', mod('zeroBonus'));
      if (c.energy >= 2) add('bigBonus', mod('bigBonus'));
      if (!b.count.firstAttack) add('firstAttack', mod('firstAttack'));
      if (b.mana >= CONFIRMED.manaMax) add('fullManaBonus', mod('fullManaBonus'));
      if (!('per' in c.effect && c.effect.per === 'kenki')) add('kenki', b.kenki); // what is spent does not count a second time
      if (c.ammo) add('powder', b.powder * (c.effect.type === 'damage' ? c.effect.heft ?? 1 : 1));
    }
    if (target?.status.vuln) add('vulnBonus', mod('vulnBonus'));
    if (target && ill(target)) add('illBonus', mod('illBonus'));
  }
  if (me.status.power > 0) mul('power', P.powerMultiplier);
  if (me.status.weak > 0) mul('weak', P.weakMultiplier);
  if (src.crit) mul('crit', P.critMultiplier);
  if (me.status.focus > 0) mul('focus', 2);
  if (target) {
    if (target.status.vuln > 0) mul('vuln', P.vulnMultiplier);
    if (alive(b, target.side).some((u) => u !== target && passive(u, 'guardian'))) mul('guardian', 0.5);
    if (wet(target)) mul('dish', 0.5);
    add('armor', -(leaderMod(b, target.side, 'armor') + own(target, 'selfArmor')));
    const cap = passive(target, 'cap');
    if (cap && n > cap) add('cap', cap - n);
  }
  return Math.max(1, Math.round(n));
}
/** Attack cards fill the gauge; when it is full the next attack card counts double. */
export const critReady = (b: BattleState) => b.crit >= P.critFull;
export const cardSource = (b: BattleState, card?: CardDef): Source => ({ side: 'ally', unit: payer(b)?.index ?? 0, card, crit: !!card && isAttack(card) && (b.playing ? !!b.playing.crit : critReady(b)) });
/** What one blow of a card in hand deals right now, and why. */
export const cardDamage = (b: BattleState, value: number, card?: CardDef, target: Unit | null = null, parts?: Part[]) => blow(b, cardSource(b, card), value, target, parts);
export const techniqueDamage = (b: BattleState, u: Unit, value: number, parts?: Part[]) => blow(b, { side: u.side, unit: u.index, technique: u }, value, null, parts);
const foeSource = (u: Unit): Source => ({ side: u.side, unit: u.index });
/** Real strength of one blow of an enemy, for descriptions of its moves. */
export const foeDamage = (b: BattleState, u: Unit, value: number, parts?: Part[]) => blow(b, foeSource(u), value, null, parts);
/** Whom an announced single attack will really hit. */
export const preyOf = (b: BattleState, u: Unit): Unit | null => alive(b, 'ally').find((a) => a.status.taunt > 0) ?? (u.intent?.target === undefined ? null : b.units[u.intent.target].state === 'up' ? b.units[u.intent.target] : null);
/** Damage of one blow of an enemy's next move, exactly as it will arrive; only block still stands in its way. */
export function attackPreview(b: BattleState, u: Unit): number {
  const e = moveOf(u)?.effects.find((x) => x.type === 'damage') as Extract<Effect, { type: 'damage' }> | undefined;
  return e ? blow(b, { ...foeSource(u), flat: e.flat }, weight(u, e), e.target === 'one' ? preyOf(b, u) : null) : 0;
}
/** What someone does who will not fight on alone. */
export const LEAVE: Move = { name: '風に乗って去る', icon: 'guard', effects: [{ type: 'flee' }] };
/** What a side does that only walks past. */
export const PASS: Move = { name: '嫁入りの行列', icon: 'guard', effects: [] };
export const PLAIN: Move = { name: '攻撃', icon: 'attack', effects: [{ type: 'damage', target: 'one', value: 10 }] };
/** The move an enemy has announced; sealed enemies fall back to a plain blow. */
export function moveOf(u: Unit): Move | null {
  if (u.intent?.type === 'leave') return LEAVE;
  if (u.intent?.type === 'pass') return PASS;
  if (u.intent?.type !== 'move') return null;
  const m = habits(u).moves[u.intent.move ?? 0] ?? PLAIN;
  return m.special && u.status.seal > 0 ? PLAIN : m;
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
    case 'kenki': return b.kenki;
    case 'discarded': return b.count.discarded;
    case 'cards': return b.count.turnCards;
    case 'shiki': return b.shiki.length;
    case 'junk': return [b.hand, b.draw, b.discard, b.exhausted].flat().filter((c) => isJunk(CARDS[c.id])).length;
    case 'dice': return 3.5; // the average; the throw itself happens when the card is used
    case 'doom': return target?.status.doom ?? 0;
    case 'ills': return target ? STATUSES.filter((x) => !GOOD.includes(x) && target.status[x] > 0).length : 0;
    case 'maxDoom': return Math.max(0, ...alive(b, 'enemy').map((u) => u.status.doom));
    case 'ammo': return b.ammo;
    case 'cannons': return b.cannons.length;
    case 'riposte': return Math.max(0, ...alive(b, 'ally').map((u) => u.status.riposte));
    case 'evade': return alive(b, 'ally').reduce((n, u) => n + u.status.evade, 0);
  }
}
/** A unique technique that wounds is never a surprise: whether this enemy will use its own next turn, as long as nobody holds it back. */
export const brewing = (u: Unit): boolean => u.side === 'enemy' && u.state === 'up' && !habits(u).own && !!u.intent && !['technique', 'leave', 'pass'].includes(u.intent.type)
  && u.charge + 1 >= P.enemyTechniqueEvery && !u.status.seal && !u.status.stun && techniqueOf(u).effects.some((e) => e.type === 'damage');
const trips = (u: Unit): boolean => !u.status.stun && !!moveOf(u)?.effects.some((e) => e.type === 'damage' && e.trip);
const OF_TARGET: Per[] = ['poison', 'doom', 'ills'];
export const isAttacking = (u: Unit): boolean => u.status.stun === 0 && (u.intent?.type === 'technique'
  ? techniqueOf(u).effects.some((e) => e.type === 'damage') : u.intent?.type === 'capture' || !!moveOf(u)?.effects.some((e) => e.type === 'damage'));
/** Whether a card's condition holds. Conditions about the target are false until one is known. */
export function holds(b: BattleState, w: Cond, t?: Unit | null): boolean {
  const l = payer(b);
  switch (w) {
    case 'hurt': return !!l && l.hp * 2 <= l.maxHp;
    case 'lowHand': return b.hand.length <= (b.playing ? 2 : 3); // the card itself does not count
    case 'idle': return !!t && !isAttacking(t);
    case 'evading': return alive(b, 'ally').some((u) => u.status.evade > 0);
    case 'halfHp': return !!t && t.hp * 2 <= t.maxHp;
    case 'wounded': return b.count.wounded;
    case 'noAmmo': return b.ammo === 0;
    case 'guarded': return !!t && t.block > 0;
    case 'spirit': return !!t && isSpirit(t.defId);
  }
}
/** What a scaling or conditional card in hand would be worth if played now; null when it does not scale or depends on the target. */
export function livePreview(b: BattleState, h: HandCard): string | null {
  const c = CARDS[h.id], e = c.effect;
  if (e.type === 'damage' && e.when && !['idle', 'halfHp', 'guarded'].includes(e.when)) return holds(b, e.when) ? `${cardDamage(b, (e.value + (h.bonus ?? 0)) * 2, c)}` : null;
  if (e.type === 'damage' && e.more) return `${(e.hits ?? 1) + countPer(b, e.more)}回`;
  if (e.type === 'damage' && e.flurry) return `${e.flurry === 'ammo' ? b.ammo : b.energy}回`;
  if (!('per' in e) || !e.per || OF_TARGET.includes(e.per) || e.per === 'dice') return null;
  const n = e.value * (countPer(b, e.per) - (e.per === 'hand' ? 1 : 0));
  return String(e.type === 'damage' ? cardDamage(b, n, c) : Math.round(n));
}
/** Flat bonuses included: what a card or technique of the player really inflicts, blocks and heals. */
export function realStatus(b: BattleState, s: StatusId, n: number, card?: CardDef): number {
  const mod = (m: LeaderMod) => leaderMod(b, 'ally', m);
  return s === 'doom' ? n + mod('doomBonus') + (card?.school === 'magic' ? mod('magicBonus') : 0) : s === 'trap' ? n + mod('trapBonus') : s === 'poison' ? n + mod('poisonBonus') : s === 'bleed' ? n + mod('bleedBonus') : n;
}
export const realBlock = (b: BattleState, n: number) => (n > 0 ? Math.max(1, n + leaderMod(b, 'ally', 'blockBonus')) : n);
export const realHeal = (b: BattleState, n: number) => n + leaderMod(b, 'ally', 'healBonus');
export const shikiSlots = (b: BattleState) => P.shikiSlots + leaderMod(b, 'ally', 'shikiSlots');
/** What one familiar does at the end of a turn, or when it is released. */
export function shikiPower(b: BattleState, k: Shiki, released: boolean): number {
  const d = SHIKI[k];
  return (released ? d.release : d.turn) + (released && k === 'wind' ? 0 : leaderMod(b, 'ally', 'shikiBonus'));
}

// ---------- state changes ----------
class Runner {
  events: BattleEvent[] = [];
  private foesMove = false; /** what blows have cost each of the player's people in this round of the enemies, and who was tripped in it */ private cuts: Record<number, number> = {}; private tripped: number | null = null; /** the technique under way */ private art: string | null = null;
  constructor(public b: BattleState, public rng: HasRng) {}

  emit(e: Omit<BattleEvent, 'snap'>) {
    this.events.push({ ...e, snap: this.b.units.map((u) => ({ defId: u.defId, maxHp: u.maxHp, hp: u.hp, block: u.block, state: u.state, status: { ...u.status }, ...(u.dry ? { dry: true } : {}), ...(u.bones ? { bones: u.bones } : {}), ...(ballOf(u) ? { ball: ballOf(u) } : {}), ...(partsOf(u) ? { parts: partsOf(u) } : {}), ...(u.held !== undefined ? { held: true } : {}) })) });
  }
  mod(m: LeaderMod) { return leaderMod(this.b, 'ally', m); }
  blockAll(n: number) { if (n) for (const u of alive(this.b, 'ally')) this.block(u, n); }
  /** Harm that ignores defence, evasion and block. */
  prick(u: Unit, n: number, type: BattleEvent['type'] = 'attack', text?: string) {
    if (this.b.phase !== 'player' || u.state !== 'up' || n <= 0) return;
    const lost = Math.min(u.hp, n);
    this.loseHp(u, lost);
    this.emit({ type, to: u.index, amount: lost, blocked: 0, ...(text ? { text } : {}) });
    this.checkDown(u);
  }
  /** A blast: nobody aims it, so it cannot be dodged, but a wall stands in its way like in that of any blow. */
  blast(from: Unit | null, side: Side, n: number, why: string, spared?: Unit) {
    if (n <= 0 || this.b.phase !== 'player') return;
    this.emit({ type: 'explode', text: why, ...(from ? { from: from.index } : {}) });
    for (const u of alive(this.b, side)) {
      if (this.b.phase !== 'player') return;
      if (u === spared) continue;
      this.hurl(u, n);
    }
  }
  /** The heartbeat of the last foe: a little of every card comes back at the whole party, at one stroke. Block stands in its way. */
  pulse(from: Unit, n: number) {
    if (!n || this.b.phase !== 'player') return;
    const us = alive(this.b, 'ally');
    for (const u of us) { const blocked = Math.min(u.block, n); u.block -= blocked; this.loseHp(u, Math.min(u.hp, n - blocked)); }
    this.emit({ type: 'beat', from: from.index, amount: n });
    for (const u of us) this.checkDown(u);
  }
  /** Damage nobody aims: exactly this much, never dodged, but block stands in its way. */
  hurl(u: Unit, n: number, spare = false) {
    const cap = passive(u, 'cap'), hurt = cap ? Math.min(n, cap) : n;
    const blocked = Math.min(u.block, hurt), lost = Math.min(spare ? u.hp - 1 : u.hp, hurt - blocked);
    u.block -= blocked;
    this.loseHp(u, lost);
    this.emit({ type: 'attack', to: u.index, amount: lost, blocked });
    this.checkDown(u);
    if (wet(u) && n >= passive(u, 'dish')) this.spill(u);
  }
  /** The water is gone for good. Whoever was so proud of it stands there dazed for a round, and open to every blow. */
  spill(u: Unit, bow = false) {
    if (u.state !== 'up' || this.b.phase !== 'player') return;
    u.dry = true;
    this.emit({ type: 'spill', to: u.index, text: bow ? 'お辞儀' : '水がこぼれた' });
    if (!u.status.stun) this.status(u, 'stun', 1);
    this.status(u, 'vuln', 2);
  }
  sting(side: Side, n: number) { if (n) for (const u of alive(this.b, side)) this.prick(u, n); }
  strayHit(n: number) { const f = alive(this.b, 'enemy'); if (n && f.length) this.prick(pick(this.rng, f), n); }
  /** Ammunition: what does not fit is left behind. */
  load(n: number, full = false) {
    const b = this.b, got = Math.min(ammoMax(b) - b.ammo, full ? Infinity : n);
    if (got <= 0) return;
    b.ammo += got;
    this.emit({ type: 'load', amount: got });
    this.blockAll(this.mod('loadBlock'));
  }
  /** Rounds leave the barrel before the card takes effect; every third one of the battle can call for a volley. */
  fireRounds(n: number) {
    const b = this.b, before = b.count.shots;
    b.ammo -= n; b.count.shots += n;
    for (let i = 0; i < n && b.phase === 'player'; i++) this.strayHit(this.mod('shotStrike'));
    for (let i = Math.floor(b.count.shots / 3) - Math.floor(before / 3); i > 0; i--) this.blast(null, 'enemy', this.mod('volley'), '一斉射');
  }
  addPowder(n: number) { if (n > 0) { this.b.powder += n; this.emit({ type: 'load', amount: n, text: 'powder' }); } }
  /** A cannon is aimed now and goes off later. There is room for a few; the oldest makes way by firing. */
  setCannon(value: number, turns: number) {
    if (this.b.cannons.length >= P.cannonSlots) this.fireCannon(0);
    if (this.b.phase !== 'player') return;
    this.b.cannons.push({ value, turns });
    this.emit({ type: 'cannon' });
  }
  fireCannon(i: number, boost = 0) {
    const [c] = this.b.cannons.splice(i, 1);
    if (c) this.blast(null, 'enemy', c.value + boost + this.mod('cannonBonus'), '大筒');
  }
  /**
   * Another form: what hampered it falls off, and it shows at once what it will do. What was patiently laid on it (poison, death marks,
   * wounds, traps) stays: otherwise every plan built on such things would lose its work three times against the very foes it is meant for.
   */
  enterPhase(u: Unit, p: PhaseDef) {
    u.phase = (u.phase ?? 0) + 1; u.step = 0; u.charge = 0;
    for (const s of HAMPER) u.status[s] = 0;
    this.emit({ type: 'phase', to: u.index, text: p.name });
    for (const e of p.enter) this.apply(e, foeSource(u), null);
    if (u.intent) this.chooseIntents([u]);
  }
  /** Fresh enemies take the places of those who are out of the fight. */
  call(from: Unit, id: string, n: number) {
    const b = this.b;
    for (const old of b.units.filter((u) => u.side === 'enemy' && u.state !== 'up' && !u.bones).slice(0, n)) { // a heap of bones keeps its place
      const u = makeUnit({ warriorId: null, defId: id, level: from.level }, 'enemy', old.index, false);
      u.maxHp = u.hp = Math.round(u.maxHp * (b.kind === 'boss' ? 1 : P.enemyHpMultiplier)); u.capturable = false;
      this.stepIn(u, old, from.index);
    }
  }
  stepIn(u: Unit, old: Unit, from?: number) {
    this.b.fallen.push(old); this.b.units[old.index] = u; delete old.bones;
    this.status(u, 'evade', passive(u, 'evade')); this.status(u, 'thorns', passive(u, 'thorns'));
    this.emit({ type: 'call', from, to: u.index, text: u.name });
  }
  /** Those in the second line step into the places that have fallen vacant: at the start of a turn, and at once when nobody else is left standing. */
  relieve() {
    const b = this.b;
    for (const old of b.units.filter((u) => u.side === 'enemy' && u.state !== 'up')) {
      const next = b.reserve?.shift();
      if (!next) return;
      const u = makeUnit({ warriorId: null, ...next }, 'enemy', old.index, false);
      this.stepIn(u, old);
      if (!this.foesMove && alive(b, 'ally').length) this.chooseIntents([u]);
    }
  }
  /** The discard pile goes back under the draw pile, as often as it takes: a deck that never runs dry is an achievement, and some foes have an answer. */
  shuffleIn() {
    const b = this.b;
    b.draw = shuffle(this.rng, [...b.draw, ...b.discard]);
    b.discard = [];
    if (!b.count.shuffled) { b.count.shuffled = true; this.blockAll(this.mod('shuffleBlock')); b.energy += this.mod('shuffleEnergy'); }
  }
  /** Returns the cards drawn, so that a card can do something to them. */
  draw(n: number): HandCard[] {
    const b = this.b, got: HandCard[] = [];
    while (got.length < n && b.hand.length < P.handLimit) {
      if (!b.draw.length) { if (!b.discard.length) break; this.shuffleIn(); }
      const c = b.draw.pop()!;
      b.hand.push(c); got.push(c);
    }
    if (got.length) this.emit({ type: 'draw', amount: got.length });
    for (const c of got) {
      if (b.phase !== 'player') break;
      const d = CARDS[c.id];
      if (d.onDraw) { this.emit({ type: 'guard', text: d.name }); this.apply(d.onDraw, cardSource(b), null); }
      if (isJunk(d)) { this.blockAll(this.mod('junkBlock')); this.sting('enemy', this.mod('junkStrike')); }
    }
    return got;
  }
  /** Out of the hand by an effect, not by the end of the turn. */
  toss(cards: HandCard[]) {
    const b = this.b;
    b.hand = b.hand.filter((c) => !cards.includes(c));
    for (const c of cards) { delete c.cost; b.discard.push(c); b.count.discarded++; }
    this.emit({ type: 'draw', amount: -cards.length });
    for (const c of cards) {
      if (b.phase !== 'player') return;
      const e = CARDS[c.id].onDiscard;
      if (e) this.apply(e, cardSource(b, CARDS[c.id]), null);
      this.strayHit(this.mod('discardStrike'));
      this.blockAll(this.mod('discardBlock'));
    }
  }
  /** Used up for the rest of the battle (放棄). */
  burn(cards: HandCard[]) {
    const b = this.b;
    b.hand = b.hand.filter((c) => !cards.includes(c));
    for (const c of cards) { delete c.cost; b.exhausted.push(c); this.burnt(CARDS[c.id]); }
  }
  /** What follows whenever a card is used up: first what the card itself leaves behind, then everything that feeds on the fire. */
  burnt(card: CardDef) {
    if (card.onBurn && this.b.phase === 'player') this.apply(card.onBurn, cardSource(this.b, card), null);
    if (this.b.phase !== 'player') return;
    this.blockAll(this.mod('exhaustBlock'));
    this.addMana(this.mod('exhaustMana'));
    this.sting('enemy', this.mod('exhaustStrike'));
    if (this.b.phase !== 'player') return;
    this.draw(this.mod('exhaustDraw'));
    const n = this.mod('exhaustCard');
    for (let i = 0; i < n; i++) this.add(pick(this.rng, poolOf(this.b.school)).id, 'hand');
    if (n) this.emit({ type: 'draw', amount: n });
  }
  addKenki(n: number) { if (n > 0) { this.b.kenki += n; this.emit({ type: 'kenki', amount: n }); this.blockAll(this.mod('kenkiGuard')); } }
  spendMana(n: number) {
    if (n <= 0) return;
    this.b.mana = Math.max(0, this.b.mana - n);
    this.blockAll(Math.floor((n / 5) * this.mod('manaBlock')));
    this.strayHit(Math.floor((n / 5) * this.mod('manaStrike')));
  }
  summon(k: Shiki) {
    const b = this.b;
    if (b.shiki.length >= shikiSlots(b)) this.release(1);
    if (b.phase !== 'player') return;
    b.shiki.push(k);
    this.emit({ type: 'shiki', text: `${SHIKI[k].name}を呼び出した` });
    this.blockAll(this.mod('summonBlock'));
  }
  release(n: number) {
    for (; n > 0 && this.b.shiki.length && this.b.phase === 'player'; n--) this.act(this.b.shiki.shift()!, true);
  }
  act(k: Shiki, released: boolean) {
    const b = this.b, n = shikiPower(b, k, released), foes = alive(b, 'enemy');
    if (b.phase !== 'player' || !foes.length) return;
    this.emit({ type: 'shiki', text: released ? `${SHIKI[k].name}を解き放った` : `${SHIKI[k].name}が働く` });
    if (k === 'fire') this.prick(pick(this.rng, foes), n);
    else if (k === 'dark') this.status(pick(this.rng, foes), 'doom', n);
    else if (k === 'water') this.blockAll(n);
    else if (released) this.draw(n);
    else { this.addMana(n); this.emit({ type: 'resource' }); }
  }
  add(id: string, to: 'hand' | 'discard' | 'draw') {
    const b = this.b, card = { uid: b.uid++, id };
    if (to === 'hand' && b.hand.length >= P.handLimit) to = 'discard';
    if (to === 'draw') b.draw.splice(Math.floor(rand(this.rng) * (b.draw.length + 1)), 0, card); else b[to].push(card);
  }
  addMana(n: number) { this.b.mana = Math.max(0, Math.min(CONFIRMED.manaMax, this.b.mana + n)); }
  loseHp(u: Unit, n: number) {
    if (u.side === 'enemy' && n > 0) this.affront();
    u.hp = Math.max(gateOf(this.b, u), u.hp - n);
    if (u.side === 'ally' && n > 0) { if (this.foesMove) this.b.count.wounded = true; if (u.hp > 0) this.addKenki(this.mod('kenkiHurt')); }
  }
  /** Somebody has laid hands on the procession: from now on its people fight, and at once. */
  affront() {
    const b = this.b, fox = marching(b);
    if (!fox) return;
    for (const u of b.units) delete u.march;
    this.emit({ type: 'march', to: fox.index, amount: -1 });
    const idle = alive(b, 'enemy').filter((u) => u.intent?.type === 'pass');
    if (!this.foesMove && idle.length) this.chooseIntents(idle);
  }
  /** The hands of this one open. */
  letGo(u: Unit) { for (const a of this.b.units) if (a.side === 'ally' && a.held === u.index) { delete a.held; if (a.state === 'up') this.emit({ type: 'free', to: a.index }); } }
  checkDown(u: Unit, cause?: 'doom') {
    const b = this.b, p = nextPhase(b, u);
    if (u.state === 'up' && u.hp > 0 && headsOf(u) < (u.heads ?? passive(u, 'heads'))) { u.heads = headsOf(u); this.emit({ type: 'lop', to: u.index, amount: u.heads }); }
    if (p && u.state === 'up' && u.hp <= gateOf(b, u)) { u.hp = gateOf(b, u); this.enterPhase(u, p); return; }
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
      const first = !u.risen; // whoever gets up again is worth something only once: nobody grows fat on felling the same bones
      u.end = this.blame(u);
      u.state = 'down'; u.block = 0; u.intent = null; this.letGo(u); delete u.held;
      if (passive(u, 'bones')) u.bones = P.bonesRest;
      this.emit({ type: 'down', to: u.index });
      if (u.side === 'enemy') {
        if (b.playing && first) b.playing.felled++;
        const ill = this.mod('poisonSpread') ? u.status.poison : 0, curse = cause === 'doom' ? this.mod('doomSpread') : 0;
        for (const f of alive(b, 'enemy')) { this.status(f, 'poison', ill); this.status(f, 'doom', curse); }
        const boom = passive(u, 'explode');
        u.stolen = 0; // a felled thief drops the loot
        for (const f of alive(b, 'enemy')) { const n = passive(f, 'avenge'); if (n) { f.grow += n; this.emit({ type: 'grow', to: f.index, amount: n }); } }
        if (first) { this.addMana(this.mod('killMana')); b.energy += this.mod('killEnergy'); this.load(this.mod('killAmmo')); }
        const h = first ? this.mod('killHeal') : 0;
        if (h) for (const a of alive(b, 'ally')) this.heal(a, h);
        this.checkEnd();
        if (b.phase === 'player') {
          if (first) this.draw(this.mod('killDraw'));
          const heat = passive(u, 'kindle'), next = beside(b, u);
          if (heat && next.length) { this.emit({ type: 'explode', from: u.index, text: '燃え移り' }); for (const f of next) if (f.state === 'up' && b.phase === 'player') this.hurl(f, heat); }
          if (boom) this.blast(u, 'ally', boom, '自爆');
          this.lonely(); this.loosen();
        }
      }
    }
    this.checkEnd();
  }
  /** Some do not fight on alone. It shows at once, so that there is still time to stop them. */
  lonely() {
    const left = alive(this.b, 'enemy');
    if (!this.foesMove && left.length === 1 && left[0].intent && left[0].intent.type !== 'leave' && passive(left[0], 'loner') && !this.b.reserve?.length) this.chooseIntents(left);
  }
  /** With the last spider all threads fall. */
  loosen() { if (!alive(this.b, 'enemy').some((u) => passive(u, 'web'))) for (const c of this.b.hand) delete c.web; }
  /**
   * Threads round the hand that has just been dealt: always the dearest cards, so that it can be reckoned with, and never the last attack that
   * could still cut them.
   */
  spin(n: number) {
    const b = this.b, attacks = () => b.hand.filter((c) => isAttack(CARDS[c.id]) && !c.web && canPlay(b, c)).length;
    let tied = 0;
    for (const c of b.hand.filter((x) => !CARDS[x.id].unplayable).sort((x, y) => fullCost(b, y) - fullCost(b, x))) {
      if (tied >= n) break;
      if (isAttack(CARDS[c.id]) && canPlay(b, c) && attacks() < 2) continue;
      c.web = true; tied++;
    }
    if (tied) this.emit({ type: 'web', amount: tied });
  }
  /** Bones that have lain long enough. */
  rise() {
    for (const u of this.b.units) {
      if (!u.bones || --u.bones) continue;
      delete u.bones; delete u.end;
      const share = passive(u, 'bones') / 2 ** (u.risen ?? 0);
      u.risen = (u.risen ?? 0) + 1; u.state = 'up'; u.status = freshStatus(); u.hp = Math.max(1, Math.round((u.maxHp * share) / 100));
      this.emit({ type: 'revive', to: u.index, amount: u.hp });
    }
  }
  /** What has struck somebody down, as it will be told: the last thing that happened to them says it. Poison and the like count for whoever leads the other side. */
  private blame(u: Unit): Fate {
    const b = this.b, last = this.events.filter((e) => e.to === u.index && e.type !== 'status').at(-1), card = b.playing ? CARDS[b.playing.used.id] : null;
    const by = last?.from !== undefined && b.units[last.from].side !== u.side ? b.units[last.from] : u.side === 'enemy' ? payer(b) : b.units.find((x) => x.side === 'enemy' && x.leader) ?? alive(b, 'enemy')[0];
    const slow = last && SLOW[last.type];
    return { how: slow ?? card?.name ?? this.art ?? (b.using ? ITEMS[b.using.id].name : '一撃'), ...(card && !slow ? { card: card.id } : {}), ...(by ? { by: by.index, whose: by.defId } : {}) };
  }
  checkEnd() {
    const b = this.b;
    if (b.phase !== 'player') return;
    if (!alive(b, 'enemy').length && b.reserve?.length) this.relieve();
    if (!alive(b, 'enemy').length) b.phase = 'won';
    else if (!alive(b, 'ally').length) b.phase = 'lost';
    if (b.phase !== 'player') this.emit({ type: 'end' });
  }
  strike(src: Source, target: Unit, value: number, o: { pierce?: boolean; drain?: number; spare?: boolean; trip?: boolean } = {}) {
    const { b } = this, attacker = b.units[src.unit];
    if (target.state !== 'up' || b.phase !== 'player') return;
    if (src.side === 'ally') { b.count.struck = true; if (target.side === 'enemy') this.affront(); } // also a blow that is dodged was no courtesy
    if (target.status.evade > 0 && target.status.stun === 0) {
      target.status.evade--;
      this.emit({ type: 'dodge', from: src.unit, to: target.index });
      if (target.side === 'ally' && src.side === 'enemy') { b.next.draw += this.mod('evadeDraw'); this.prick(attacker, this.mod('evadeStrike')); }
      return;
    }
    let dmg = blow(b, src, value, target);
    const heavyEnough = wet(target) && blow(b, src, value, { ...target, dry: true }) >= passive(target, 'dish');
    if (o.trip) { this.tripped = target.index; if (target.block) { target.block = 0; this.emit({ type: 'block', to: target.index, amount: 0 }); } }
    const heavy = !!src.crit || attacker.status.focus > 0;
    if (attacker.status.focus > 0) attacker.status.focus--;
    if (target.status.mist > 0) dmg = 1;
    const blocked = o.pierce || (src.card?.ammo && this.mod('gunPierce')) ? 0 : Math.min(target.block, dmg);
    target.block -= blocked;
    const full = dmg - blocked + (target.status.mist > 0 ? 0 : target.status.bleed), dealt = Math.min(o.spare ? target.hp - 1 : target.hp, full);
    const had = target.hp;
    this.loseHp(target, dealt);
    const rest = dealt - (had - target.hp);
    if (this.foesMove && target.side === 'ally') this.cuts[target.index] = (this.cuts[target.index] ?? 0) + dealt;
    this.emit({ type: 'attack', from: src.unit, to: target.index, amount: dealt, blocked, crit: heavy });
    if (o.drain && dealt && attacker.state === 'up') this.heal(attacker, Math.round((dealt * o.drain) / 100));
    if (target.hp > 0) {
      if (src.card && target.side === 'enemy') { this.status(target, 'bleed', this.mod('attackBleed')); this.status(target, 'poison', this.mod('attackPoison')); }
      if (dealt && passive(attacker, 'venom')) this.status(target, 'poison', passive(attacker, 'venom'));
      if (dealt && passive(attacker, 'cutting')) this.status(target, 'bleed', passive(attacker, 'cutting'));
      const sip = dealt && target.side === 'ally' ? Math.min(b.mana, passive(attacker, 'manabite')) : 0;
      if (sip) { this.addMana(-sip); this.emit({ type: 'drain', from: attacker.index, amount: sip }); }
    }
    if (dealt && target.side === 'ally' && passive(attacker, 'steal')) { attacker.stolen += passive(attacker, 'steal'); this.emit({ type: 'steal', from: attacker.index, amount: passive(attacker, 'steal') }); }
    const thorns = attacker.side === target.side ? 0 : leaderMod(b, target.side, 'thorns') + own(target, 'selfThorns') + target.status.thorns + target.status.riposte;
    this.checkDown(target);
    if (heavyEnough) this.spill(target);
    if (rest > 0 && target.state === 'up' && b.phase === 'player') { // a great blow goes on into the next form, though never through that one too
      const stopped = Math.min(target.block, rest), was = target.hp;
      target.block -= stopped; this.loseHp(target, rest - stopped);
      this.emit({ type: 'attack', from: src.unit, to: target.index, amount: was - target.hp, blocked: stopped });
      this.checkDown(target);
    }
    if (src.card?.ammo && target.hp <= 0 && full > dealt && this.mod('gunThrough')) { const next = alive(b, 'enemy').sort((x, y) => y.hp - x.hp)[0]; if (next) this.prick(next, full - dealt); }
    if (thorns && attacker.state === 'up' && b.phase === 'player') {
      if (target.side === 'ally' && target.status.riposte) b.next.draw += this.mod('riposteDraw');
      const n = Math.min(attacker.hp, thorns);
      this.loseHp(attacker, n);
      this.emit({ type: 'attack', from: target.index, to: attacker.index, amount: n, blocked: 0 });
      this.checkDown(attacker);
    }
  }
  heal(u: Unit, n: number) {
    const got = Math.min(n > 0 && u.side === 'ally' ? realHeal(this.b, n) : n, u.maxHp - u.hp);
    if (u.state !== 'up' || n <= 0 || got <= 0) return;
    u.hp += got;
    this.emit({ type: 'heal', to: u.index, amount: got });
  }
  block(u: Unit, n: number) {
    if (u.state !== 'up' || n <= 0) return;
    const got = Math.min(n, P.blockMost - u.block); if (got <= 0) return;
    u.block += got;
    this.emit({ type: 'block', to: u.index, amount: got });
  }
  status(u: Unit, s: StatusId, n: number) {
    if (u.state !== 'up' || n <= 0) return;
    if ((s === 'poison' || s === 'bleed' || s === 'doom') && passive(u, 'resist')) n = Math.ceil(n / 2);
    if (s === 'stun' && steady(this.b, u)) { this.emit({ type: 'guard', from: u.index, text: '踏みとどまる' }); return; }
    u.status[s] += n;
    this.emit({ type: 'status', to: u.index, amount: n, text: s });
  }
  /** Bonuses apply to what the player's cards and techniques inflict. */
  inflict(src: Source, t: Unit, s: StatusId, n: number) { if (src.side === 'ally' && t.side === 'enemy') this.affront(); this.status(t, s, src.side === 'ally' && t.side === 'enemy' ? realStatus(this.b, s, n, src.card) : n); }
  apply(e: Effect, src: Source, target: Unit | null, times = 1) {
    const { b } = this;
    // A confused enemy lashes out at its own side, or at itself when nobody else is left.
    const lost = src.side === 'enemy' && b.units[src.unit].status.confuse > 0 && e.type === 'damage' ? alive(b, 'enemy').filter((u) => u.index !== src.unit) : null;
    const foes = () => (lost ? (lost.length ? lost.filter((u) => u.state === 'up') : [b.units[src.unit]]) : alive(b, other(src.side)));
    const mine = () => alive(b, src.side);
    const caster = src.technique ?? (src.side === 'enemy' ? b.units[src.unit] : undefined);
    const foe = () => (lost ? pick(this.rng, foes()) ?? null : target && target.side !== src.side && target.state === 'up' ? target : null);
    const self = caster ?? b.units[src.unit];
    const friend = () => (target && target.side === src.side && target.state === 'up' ? target : self);
    switch (e.type) {
      case 'damage': {
        const hits = hitsOf(self, e); // heads that fall while it bites have bitten already
        if (e.target === 'held' && !heldBy(b, self).length) { this.emit({ type: 'guard', from: self.index, text: '空を掴む手' }); break; }
        for (let i = 0; i < (e.flurry ? times : (e.each ? hits : e.hits ?? 1) + (e.more ? countPer(b, e.more) : 0)); i++) {
          const f = foes();
          if (!f.length || b.phase !== 'player') break;
          const ts = e.target === 'all' ? f : e.target === 'random' ? [pick(this.rng, f)] : e.target === 'held' ? heldBy(b, self) : [foe()];
          for (const t of ts) {
            if (!t) continue;
            const n = e.per && OF_TARGET.includes(e.per) ? e.value * countPer(b, e.per, t) : src.side === 'enemy' && e.per === 'block' ? weight(self, e) : e.value * (e.flurry ? 1 : times);
            const twice = (e.versus && t.status[e.versus] > 0) || (e.first && b.count.attacks === 0) || (e.when && holds(b, e.when, t));
            if (src.item) { b.count.struck = true; this.hurl(t, n * (twice ? 2 : 1), e.spare); continue; }
            this.strike(e.flat ? { ...src, flat: true } : src, t, n * (twice ? 2 : 1), { pierce: e.pierce, drain: e.drain, spare: e.spare, trip: e.trip });
            const burst = (e.splash ?? 0) + (src.side === 'ally' && src.card?.ammo && e.target !== 'all' ? this.mod('gunSplash') : 0);
            if (burst) this.blast(null, t.side, burst + (src.side === 'ally' ? this.mod('splashBonus') : 0), '爆発', t);
            if (e.killEnergy && t.state === 'down' && b.phase === 'player') { b.energy += e.killEnergy; this.emit({ type: 'resource' }); }
          }
        }
        break;
      }
      case 'drawDamage':
        if (src.side === 'ally') this.draw(e.draw);
        { const t = foe(); if (t) this.strike(src, t, e.value); }
        break;
      case 'block': case 'heal': case 'status': {
        for (let i = 0; i < (e.type === 'status' ? e.hits ?? 1 : 1); i++) {
          const ts = e.target === 'self' ? [self]
            : e.target === 'ally' ? [friend()]
            : e.target === 'allies' ? mine()
            : e.target === 'all' ? foes()
            : e.target === 'random' ? (foes().length ? [pick(this.rng, foes())] : []) : [foe()];
          for (const t of ts) {
            if (!t) continue;
            if (e.type === 'block') { const n = Math.round(e.value * times); this.block(t, src.item ? n : src.side === 'ally' ? realBlock(b, n) : Math.round(n * (1 + P.foeBlowPerLevel * (self.level - 1)))); }
            else if (e.type === 'heal') this.heal(t, e.value);
            else this.inflict(src, t, e.status, e.value * (e.stack && t.status[e.status] > 0 ? 2 : 1));
          }
        }
        break;
      }
      case 'spring': for (const t of foes()) if (b.phase === 'player') this.springTrap(t); break;
      case 'amplify': for (const t of e.target === 'all' ? foes() : e.target === 'allies' ? mine() : [foe()]) if (t && t.status[e.status]) this.status(t, e.status, Math.round(t.status[e.status] * (e.times - 1))); break;
      case 'burst': for (const t of foes()) if (t.status.poison > 0 && b.phase === 'player') this.bite(t, t.status.poison); break;
      case 'strip': for (const t of e.target === 'all' ? foes() : [foe()]) if (t) { t.block = 0; for (const s of GOOD) t.status[s] = 0; this.emit({ type: 'block', to: t.index, amount: 0 }); } break;
      case 'fortify': { const t = friend(); this.block(t, t.block); break; }
      case 'cleanse': for (const t of mine()) for (const s of STATUSES) if (!GOOD.includes(s)) t.status[s] = 0; this.emit({ type: 'resource' }); break;
      case 'grow': for (const t of e.target === 'allies' ? mine() : [self]) { t.grow += e.value; this.emit({ type: 'grow', to: t.index, amount: e.value }); } break;
      // Hand, energy, mana and stances belong to the player's party only.
      case 'draw': if (src.side === 'ally') this.draw(e.upTo ? e.value - b.hand.length : e.value); break;
      case 'energy': if (src.side === 'ally') { b.energy += e.value; this.emit({ type: 'resource' }); } break;
      case 'mana': if (src.side === 'ally') { this.addMana(e.value); this.emit({ type: 'resource' }); } break;
      case 'stance': if (src.side === 'ally') { b.stances[e.mod] = (b.stances[e.mod] ?? 0) + e.value; this.emit({ type: 'stance' }); } break;
      case 'create': for (let i = 0; i < e.value; i++) this.add(e.id, e.to ?? 'hand'); this.emit({ type: 'draw', amount: e.value }); break;
      case 'cycle': { const n = b.hand.length; this.toss([...b.hand]); this.draw(n); break; }
      case 'recall': {
        const back = e.what === 'zero' ? b.discard.filter((c) => CARDS[c.id].energy === 0 && !CARDS[c.id].mana && !isX(CARDS[c.id])) : b.discard.slice(-1);
        for (const c of back) if (b.hand.length < P.handLimit) { b.discard.splice(b.discard.indexOf(c), 1); b.hand.push(c); }
        this.emit({ type: 'draw', amount: back.length });
        break;
      }
      // Enemy tricks.
      case 'call': this.call(self, e.id, e.value); break;
      case 'scorch': { const lost = b.draw.splice(-e.value); b.exhausted.push(...lost); if (lost.length) this.emit({ type: 'litter', from: src.unit, amount: -lost.length }); break; }
      case 'tax': b.next.tax += e.value; this.emit({ type: 'stance' }); break;
      case 'litter': for (let i = 0; i < e.value; i++) this.add(e.id, 'discard'); this.emit({ type: 'litter', from: src.unit, amount: e.value, text: CARDS[e.id].name }); break;
      case 'drainMana': { const n = Math.min(b.mana, e.value); this.addMana(-n); this.emit({ type: 'drain', from: src.unit, amount: n }); break; }
      case 'chill': b.next.energy -= e.value; this.emit({ type: 'stance' }); break;
      case 'snare': b.next.draw -= e.value; this.emit({ type: 'stance' }); break;
      case 'salve': for (const t of alive(b, 'ally')) { const n = Math.min(Math.floor(((this.cuts[t.index] ?? 0) * e.value) / 100), t.maxHp - t.hp); if (n > 0) { t.hp += n; this.emit({ type: 'heal', from: self.index, to: t.index, amount: n }); } } break;
      case 'swell': { // the step it has just made is counted already; now and then the ball runs off and is as big as it gets
        const last = habits(self).pattern.length, runs = ballOf(self) < last && chance(this.rng, passive(self, 'swell') / 100);
        if (runs) self.step += last - ballOf(self);
        this.emit({ type: 'swell', to: self.index, amount: ballOf(self), ...(runs ? { text: '一気に' } : {}) });
        break;
      }
      case 'grasp':
        for (const t of shuffle(this.rng, alive(b, 'ally').filter((a) => a.held === undefined)).slice(0, passive(self, 'grip') - heldBy(b, self).length)) {
          if (t.status.evade > 0 && !t.status.stun) { t.status.evade--; this.emit({ type: 'dodge', from: self.index, to: t.index }); continue; }
          t.held = self.index;
          this.emit({ type: 'grasp', from: self.index, to: t.index });
        }
        break;
      case 'web': b.next.web = (b.next.web ?? 0) + e.value; this.emit({ type: 'stance' }); break;
      case 'flee': self.state = 'down'; self.fled = true; self.intent = null; this.letGo(self); this.emit({ type: 'flee', to: self.index, text: self.stolen ? '金を持って逃げ去った' : '風に乗って去った' }); this.checkEnd(); break;
      case 'afflict': {
        if (b.afflicted.length) break; // never more than one in a battle
        const c = pick(this.rng, CURSES.filter((x) => !x.bound));
        b.afflicted.push(c.id);
        this.add(c.id, 'discard');
        this.emit({ type: 'litter', from: src.unit, amount: 1, text: c.name });
        break;
      }
      case 'junk': break;
      // The nations' own arts.
      case 'load': if (src.side === 'ally') this.load(e.value, e.full); break;
      case 'powder': if (src.side === 'ally') this.addPowder(e.value); break;
      case 'cannon': if (src.side === 'ally') this.setCannon(e.value, e.turns); break;
      case 'fire': if (b.cannons.length) b.count.struck = true; for (let i = 0; i < e.value && b.cannons.length && b.phase === 'player'; i++) this.fireCannon(0, e.boost); break;
      case 'kenki': this.addKenki(e.value); break;
      case 'kenkiDouble': this.addKenki(b.kenki); break;
      case 'echo': b.echo[e.what] += e.value; this.emit({ type: 'stance' }); break;
      case 'summon': for (let i = 0; i < e.value && b.phase === 'player'; i++) for (const k of e.kind === 'every' ? KINDS : [e.kind === 'random' ? pick(this.rng, KINDS) : e.kind]) this.summon(k); break;
      case 'release': this.release(e.value); break;
      case 'next': b.next[e.what] += e.value; this.emit({ type: 'stance' }); break;
      case 'saveEnergy': b.next.energy += b.energy; b.energy = 0; this.emit({ type: 'stance' }); break;
      case 'execute': { const t = foe(); b.count.struck = true; if (t && t.hp <= e.value) this.prick(t, t.hp); break; }
      case 'gouge': { const t = foe(); b.count.struck = true; if (t) this.prick(t, Math.min(P.gougeMax, Math.ceil((t.hp * e.value) / 100))); break; }
      case 'spread': { const t = foe(); if (t) for (const f of foes()) if (f !== t) this.status(f, 'poison', t.status.poison); break; }
      case 'transfer': {
        const t = foe();
        for (const u of t ? mine() : []) for (const s of STATUSES) if (!GOOD.includes(s) && u.status[s] > 0) { this.status(t!, s, u.status[s]); u.status[s] = 0; }
        this.emit({ type: 'resource' });
        break;
      }
      case 'reshuffle': this.shuffleIn(); this.emit({ type: 'resource' }); break;
      case 'freeTech': b.freeTech += e.uses ?? 1; this.emit({ type: 'stance' }); break;
      case 'freeCards': b.freeCards += e.value; this.emit({ type: 'stance' }); break;
      case 'vigor': { const t = friend(); t.maxHp += e.value; t.hp += e.value; this.emit({ type: 'heal', to: t.index, amount: e.value, text: 'max' }); break; }
      case 'wane': { const t = foe(); if (t) { t.grow -= e.value; this.emit({ type: 'grow', to: t.index, amount: -e.value }); } break; }
      case 'crit': b.crit = Math.min(P.critFull, b.crit + e.value); this.emit({ type: 'crit', amount: b.crit }); break;
      case 'hone': case 'awaken': this.ask({ act: e.type, from: 'hand', uids: (e.type === 'hone' ? honeable(b) : awakenable(b)).map((c) => c.uid), offer: [], min: 1, max: 1, value: e.type === 'hone' ? e.value : 1 }); break;
      case 'recapture': b.captureUsed = false; this.emit({ type: 'stance' }); break;
      case 'swapLeader': { const t = friend(); for (const u of b.units) if (u.side === src.side) u.leader = u === t; this.emit({ type: 'stance' }); break; }
      case 'gold': { const n = Math.round((e.value * b.goldScale) / 10) * 10; b.gold += n; this.emit({ type: 'gold', amount: n }); break; }
      case 'loseEnergy': b.energy = Math.max(0, b.energy - e.value); this.emit({ type: 'resource' }); break;
      case 'loseHp': { const n = e.value * (e.per ? countPer(b, e.per) : 1); for (const u of e.target === 'leader' ? [payer(b)] : mine()) if (u) this.prick(u, n, 'curse', src.item ? 'blood' : undefined); break; }
      case 'cheapen': for (const c of b.hand) if (!e.attack || isAttack(CARDS[c.id])) c.cost = Math.max(0, Math.min(c.cost ?? Infinity, CARDS[c.id].energy) - e.value); this.emit({ type: 'resource' }); break;
      case 'gamble': for (const c of this.draw(e.value)) c.cost = 0; this.emit({ type: 'resource' }); break;
      // Cards that make the player pick cards.
      case 'toss': case 'burn': {
        if (e.what === 'choose') { this.ask({ act: e.type, from: 'hand', uids: b.hand.map((c) => c.uid), offer: [], min: e.value, max: e.value, value: e.value, turnInto: e.turnInto }); break; }
        const cards = e.what === 'all' ? [...b.hand] : e.what === 'junk' ? b.hand.filter((c) => isJunk(CARDS[c.id])) : shuffle(this.rng, b.hand).slice(0, e.value);
        this[e.type](cards);
        for (let i = 0; i < cards.length; i++) { if (e.sting) this.strayHit(e.sting); if (e.turnInto) this.add(e.turnInto, 'hand'); }
        break;
      }
      case 'fetch':
        if (e.from === 'draw' && !b.draw.length && b.discard.length) this.shuffleIn();
        this.ask({ act: 'fetch', from: e.from, uids: b[e.from].slice(e.top ? -e.top : 0).filter((c) => !e.attack || isAttack(CARDS[c.id])).map((c) => c.uid), offer: [], min: e.value, max: e.value, value: e.value, free: e.free, top: !!e.top });
        break;
      case 'copy': this.ask({ act: 'copy', from: 'hand', uids: b.hand.filter((c) => CARDS[c.id].effect.type !== 'copy').map((c) => c.uid), offer: [], min: 1, max: 1, value: e.value }); break; // copying the copier would never end
      case 'scry': if (!b.draw.length && b.discard.length) this.shuffleIn(); this.ask({ act: 'scry', from: 'draw', uids: b.draw.slice(-e.value).map((c) => c.uid), offer: [], min: 0, max: e.value, value: e.value }); break;
      case 'discover': {
        const pool = shuffle(this.rng, POOL.filter((c) => (e.pool === 'own' ? c.school === b.school : c.school !== b.school && c.school !== 'free' && !(c.ammo && b.school !== 'gun')) && (!e.only || (e.only === 'attack' ? isAttack(c) : c.rarity === e.only)))).slice(0, 3);
        const offer = pool.map((c): HandCard => ({ uid: b.uid++, id: c.id, cost: 0 }));
        this.ask({ act: 'discover', from: 'offer', uids: offer.map((c) => c.uid), offer, min: 1, max: 1, value: 1 });
        break;
      }
    }
  }
  /** Stops for a choice, unless there is nothing to decide. */
  ask(c: Choice) {
    c.min = Math.min(c.min, c.uids.length); c.max = Math.min(c.max, c.uids.length);
    if (!c.max) return;
    this.b.choice = c;
    if (c.min === c.uids.length && c.act !== 'discover') this.choose(c.uids); else this.emit({ type: 'resource' });
  }
  choose(uids: number[]) {
    const b = this.b, c = b.choice!;
    b.choice = null;
    const take = (from: HandCard[]) => uids.map((u) => from.find((x) => x.uid === u)!);
    const hold = (h: HandCard) => (b.hand.length < P.handLimit ? b.hand : b.discard).push(h);
    switch (c.act) {
      case 'toss': case 'burn': this[c.act](take(b.hand)); if (c.turnInto) for (const _ of uids) this.add(c.turnInto, 'hand'); break;
      case 'scry': for (const h of take(b.draw)) { b.draw.splice(b.draw.indexOf(h), 1); b.discard.push(h); } this.emit({ type: 'resource' }); break;
      case 'copy': for (const h of take(b.hand)) for (let i = 0; i < c.value; i++) hold({ ...h, uid: b.uid++ }); this.emit({ type: 'draw', amount: c.value }); break;
      case 'discover': for (const h of take(c.offer)) hold(h); this.emit({ type: 'draw', amount: 1 }); break;
      case 'hone': for (const h of take(b.hand)) h.bonus = (h.bonus ?? 0) + c.value; this.emit({ type: 'stance' }); break;
      case 'awaken': for (const h of take(b.hand)) h.price = 0; this.emit({ type: 'stance' }); break;
      case 'fetch': {
        const pile = b[c.from as 'draw' | 'discard' | 'exhausted'];
        for (const h of take(pile)) { pile.splice(pile.indexOf(h), 1); if (c.free) h.cost = 0; hold(h); }
        if (c.from === 'draw' && !c.top) b.draw = shuffle(this.rng, b.draw);
        this.emit({ type: 'draw', amount: uids.length });
      }
    }
  }
  /** Works through the card being played until it is done or waits for a choice. */
  resume() {
    const b = this.b, p = b.playing!, card = CARDS[p.used.id];
    const src = { ...cardSource(b, card), unit: b.units[p.from].state === 'up' ? p.from : payer(b)?.index ?? p.from };
    while (p.queue.length && b.phase === 'player' && !b.choice) { const { effect, times } = p.queue.shift()!; this.apply(effect, src, p.target === null ? null : b.units[p.target], times); }
    if (b.choice && b.phase === 'player') return;
    // Tokens simply vanish; they do not count as cards used up. The pile is filled after the effect, so a card can never draw itself.
    const { used } = p, back = card.onKill === 'back' && p.felled > 0, fuel = fuels(b, card), gone = !!card.once || fuel || smoulders(b, card);
    delete used.cost; delete used.tax;
    if (card.grow) used.bonus = (used.bonus ?? 0) + card.grow;
    if (back && b.hand.length < P.handLimit) b.hand.push(used);
    else if (card.rarity !== 'token') (gone ? b.exhausted : b.discard).push(used);
    if (card.onKill && card.onKill !== 'back' && p.felled && b.phase === 'player') for (let i = 0; i < p.felled; i++) this.apply(card.onKill, src, null);
    b.playing = null;
    this.afterCard(card, gone);
    if (fuel && b.phase === 'player') this.draw(this.mod('junkFuel'));
    this.ring();
  }
  /** The bell: once it has counted enough cards, the turn is over, whatever is left in hand, and the blows of whoever tolls it grow. */
  ring() {
    const b = this.b, ringer = alive(b, 'enemy').find((u) => passive(u, 'clock') && (u.tally ?? 0) >= passive(u, 'clock'));
    if (!ringer || !free(b)) return;
    ringer.tally = 0; ringer.grow += P.clockGrow;
    this.emit({ type: 'guard', from: ringer.index, text: habits(ringer).calls?.clock ?? '刻限の鐘' });
    this.emit({ type: 'grow', to: ringer.index, amount: P.clockGrow });
    this.closeTurn();
  }
  /** Everything between two turns of the player. */
  closeTurn() {
    const { b } = this;
    this.decay('ally', ['power', 'weak', 'stun']);
    for (const c of [...b.hand]) { const d = CARDS[c.id]; if (d.onEnd && b.phase === 'player') { this.emit({ type: 'guard', text: d.name }); this.apply(d.onEnd, cardSource(b), null); } }
    for (const k of [...b.shiki]) this.act(k, false);
    if (b.phase !== 'player') return;
    if (!b.count.struck) for (const u of alive(b, 'enemy').filter(wet)) this.spill(u, true); // nobody was struck: a courtesy, and it is returned
    if (!b.count.attacks) b.next.energy += this.mod('noAttackEnergy');
    const fleeting = b.hand.filter((c) => CARDS[c.id].fleeting);
    if (fleeting.length) this.burn(fleeting);
    if (b.phase !== 'player') return;
    const stay = (c: HandCard) => staysInHand(b, c);
    for (const c of [...b.hand, ...b.discard, ...b.draw]) delete c.web;
    for (const c of b.hand) { delete c.cost; delete c.tax; const n = CARDS[c.id].keepGrow; if (n && stay(c)) c.bonus = (c.bonus ?? 0) + n; }
    b.discard.push(...b.hand.filter((c) => !stay(c)));
    b.hand = b.hand.filter(stay);
    this.enemyTurn();
    if (b.phase === 'player') this.startPlayerTurn();
  }
  /** Works through the item being used, like resume() for cards. */
  consume() {
    const b = this.b, u = b.using!;
    while (u.queue.length && free(b)) this.apply(u.queue.shift()!, { side: 'ally', unit: payer(b).index, item: true }, u.target === null ? null : b.units[u.target]);
    if (b.choice && b.phase === 'player') return;
    b.using = null;
    if (b.phase === 'player') this.draw(this.mod('itemDraw'));
  }
  technique(u: Unit, target: Unit | null) {
    const t = techniqueOf(u);
    if (u.side === 'ally') u.techUsed = true;
    this.emit({ type: 'technique', from: u.index, text: t.name });
    this.art = t.name;
    for (const e of t.effects) {
      if (u.state !== 'up' || this.b.phase !== 'player') break;
      this.apply(e, { side: u.side, unit: u.index, technique: u }, target);
    }
    this.art = null;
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
      if (u.status.poison > 0) this.bite(u, side === 'enemy' && this.mod('poisonKeep') ? u.status.poison : u.status.poison--);
      if (u.state === 'up' && u.status.doom >= u.hp && this.b.phase === 'player') { u.hp = 0; this.emit({ type: 'doom', to: u.index }); this.checkDown(u, 'doom'); }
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
    for (const u of alive(this.b, side)) { this.block(u, bl + own(u, 'selfBlock')); this.heal(u, he + own(u, 'selfHeal') + passive(u, 'regrow')); }
    if (side === 'ally' && this.mod('mendTurn')) this.heal(this.mostHurt(), this.mod('mendTurn'));
  }
  mostHurt() { return [...alive(this.b, 'ally')].sort((x, y) => x.hp / x.maxHp - y.hp / y.maxHp)[0]; }
  /** Hands that hold nobody close round somebody first, and full hands press instead of reaching out once more. */
  handy(u: Unit, move: number): number {
    const n = passive(u, 'grip'), { moves } = habits(u), held = n && heldBy(this.b, u).length, all = n && alive(this.b, 'ally').length;
    const press = moves.findIndex((m) => m.effects.some((e) => e.type === 'damage' && e.target === 'held')), reach = moves.findIndex((m) => m.effects.some((e) => e.type === 'grasp'));
    return !n ? move : move === press && !held ? reach : move === reach && held >= Math.min(n, all) ? press : move;
  }
  chooseIntents(whose = alive(this.b, 'enemy')) {
    const allies = alive(this.b, 'ally');
    const weakest = [...allies].sort((x, y) => x.hp - y.hp)[0];
    for (const u of whose) {
      const foe = habits(u);
      if (foe.passive?.loner && u.side === 'enemy' && alive(this.b, 'enemy').length === 1 && !this.b.reserve?.length) { u.intent = { type: 'leave', target: allies[0].index }; continue; }
      if (marching(this.b)) { u.intent = { type: 'pass', target: allies[0].index }; continue; }
      const prey = this.b.attacker !== 'heaven' ? allies.find((a) => a.capturable && captureChance(a.hp) > 0) : undefined;
      const target = pick(this.rng, allies).index;
      if (!foe.own && u.charge >= P.enemyTechniqueEvery && !u.status.seal) u.intent = { type: 'technique', target };
      else if (prey && chance(this.rng, P.enemyCaptureChance)) u.intent = { type: 'capture', target: prey.index };
      else {
        const move = this.handy(u, foe.pattern[u.step % foe.pattern.length]);
        const lead = foe.moves[move].follow ? alive(this.b, 'enemy').find((x) => trips(x)) : undefined; // the one who trips has chosen already: they stand in front
        u.intent = { type: 'move', move, target: lead?.intent?.target ?? (foe.moves[move].hunt ? weakest.index : target) };
      }
    }
  }
  startPlayerTurn() {
    const b = this.b;
    b.turn++;
    b.captureUsed = false;
    b.count.attacks = b.count.skills = b.count.bigs = b.count.turnCards = b.count.discarded = 0; b.count.struck = b.count.emptied = b.count.shuffled = b.count.tenth = false;
    if (b.turn > 1) { this.clearBlock('ally'); this.addMana(b.manaRegen + this.mod('manaRegen') + b.next.mana); }
    for (const u of alive(b, 'ally')) { u.status.mist = 0; if (!this.mod('riposteKeep')) u.status.riposte = 0; }
    b.energy = Math.max(0, b.energyPerTurn + this.mod('turnEnergy') + (b.turn === 1 ? this.mod('startEnergy') : 0) + b.next.energy);
    const cards = Math.max(1, b.drawPerTurn + this.mod('turnDraw') + (b.turn === 1 ? this.mod('firstDraw') : 0) + b.next.draw);
    const shield = b.next.block, tax = b.next.tax, threads = b.next.web ?? 0;
    b.count.reloaded = false;
    b.next = { energy: 0, draw: 0, block: 0, mana: 0, tax: 0 };
    this.emit({ type: 'turn', amount: b.turn, text: 'ally' });
    this.turnBonuses('ally');
    this.blockAll(shield);
    for (const u of alive(b, 'ally')) this.status(u, 'riposte', this.mod('riposteTurn'));
    if (b.turn % 3 === 0) for (const u of alive(b, 'ally')) this.status(u, 'evade', own(u, 'selfEvade3'));
    { const l = payer(b); if (l) this.status(l, 'evade', this.mod('turnEvade')); }
    this.addKenki(this.mod('kenkiTurn'));
    if (b.turn > 1) this.load((b.school === 'gun' ? P.ammoPerTurn : 0) + this.mod('loadTurn'));
    this.addPowder(this.mod('powderTurn'));
    if (b.turn === 3) this.blockAll(this.mod('thirdBlock'));
    this.upkeep('ally');
    // Guns that were set up earlier speak before anyone acts.
    this.blast(null, 'enemy', this.mod('barrage'), '砲撃');
    for (const c of b.cannons) c.turns--;
    while (b.phase === 'player' && b.cannons.some((c) => c.turns <= 0)) this.fireCannon(b.cannons.findIndex((c) => c.turns <= 0));
    if (b.phase !== 'player') return;
    this.relieve();
    for (const u of alive(b, 'enemy')) { this.status(u, 'poison', this.mod('turnPoison')); this.status(u, 'doom', this.mod('turnDoom')); this.status(u, 'trap', this.mod('turnTrap')); }
    this.chooseIntents();
    for (let i = this.mod('turnShiki'); i > 0; i--) this.summon(pick(this.rng, KINDS));
    const drawn = this.draw(cards);
    for (const c of drawn.filter((x) => !CARDS[x.id].unplayable).slice(0, tax)) c.tax = 1;
    for (let i = this.mod('turnJunk'); i > 0; i--) this.add('t_tatari', 'hand');
    { const n = alive(b, 'enemy').reduce((k, u) => k + passive(u, 'web'), 0); if (n) this.spin(n + threads); }
    for (let i = this.mod('turnStar') + (b.turn === 1 ? this.mod('startStar') : 0); i > 0; i--) this.add('t_shuriken', 'hand');
  }
  enemyTurn() {
    const b = this.b;
    b.count.wounded = false;
    this.foesMove = true; this.cuts = {}; this.tripped = null;
    this.emit({ type: 'turn', amount: b.turn, text: 'enemy' });
    if (b.ward) { for (const u of alive(b, 'enemy')) u.block = Math.max(0, u.block - b.ward); delete b.ward; }
    this.clearBlock('enemy');
    this.turnBonuses('enemy');
    this.upkeep('enemy');
    for (const u of b.units.filter((x) => x.side === 'enemy')) {
      if (b.phase !== 'player') return;
      if (u.state !== 'up' || !u.intent) continue;
      if (u.intent.type === 'pass') { u.intent = null; continue; }
      if (u.status.stun > 0) { this.emit({ type: 'stunned', to: u.index }); u.intent = null; u.dazed = b.turn; continue; }
      const allies = alive(b, 'ally');
      const bait = allies.find((a) => a.status.taunt > 0);
      const wanted = u.intent.target === undefined ? undefined : b.units[u.intent.target];
      const fallen = this.tripped !== null && moveOf(u)?.follow ? allies.find((a) => a.index === this.tripped) : undefined;
      const target = fallen ?? bait ?? (wanted?.state === 'up' ? wanted : pick(this.rng, allies));
      const { type } = u.intent, move = moveOf(u) ?? PLAIN;
      u.charge = type === 'technique' ? 0 : u.charge + 1;
      if (type === 'move') u.step++;
      const strikes = isAttacking(u);
      if (strikes) this.springTrap(u);
      if (u.state !== 'up' || b.phase !== 'player') continue;
      if (type === 'technique' && !u.status.seal) this.technique(u, target);
      else if (type === 'capture' && captureChance(target.hp) > 0 && target.capturable) this.capture(u.index, target);
      else {
        if (move.icon !== 'attack' || move.special) this.emit({ type: 'guard', from: u.index, text: move.name });
        for (const e of move.effects) { if (u.state !== 'up' || b.phase !== 'player') break; this.apply(e, foeSource(u), target); }
      }
      if (strikes && type !== 'capture' && u.status.confuse > 0) u.status.confuse--;
      u.intent = null;
    }
    for (const u of alive(b, 'enemy')) this.blast(u, 'ally', passive(u, 'battery'), habits(u).calls?.battery ?? '砲列');
    if (b.phase !== 'player') return;
    // Last, so that the blow the player saw announced is the blow that lands.
    const fox = marching(b);
    if (fox) { // another round in peace: three more tails are alight, and that is all that happens
      fox.march!--; fox.tails = Math.min(9, tailsOf(fox) + P.marchTails);
      this.emit({ type: 'march', to: fox.index, amount: fox.march });
      if (!fox.march) delete fox.march;
    } else for (const u of alive(b, 'enemy')) {
      this.block(u, passive(u, 'shell'));
      const n = passive(u, 'ritual');
      if (n) { u.grow += n; this.emit({ type: 'grow', to: u.index, amount: n }); }
    }
    this.rise();
    this.foesMove = false;
    // Vulnerability on enemies is spent after the player has had a full turn to exploit it.
    this.decay('enemy', ['power', 'weak', 'stun', 'vuln', 'seal']);
    this.decay('ally', ['vuln', 'taunt']);
    for (const u of b.units) if (u.side === 'ally' || !this.mod('bleedKeep')) u.status.bleed = Math.floor(u.status.bleed / 2);
  }
  /** Traps wait for the first attack of whoever they were laid for, or for the hand that laid them. */
  springTrap(u: Unit) {
    const n = u.status.trap;
    if (n <= 0) return;
    u.status.trap = Math.floor((n * Math.min(100, this.mod('trapKeep'))) / 100);
    this.prick(u, n, 'trap');
  }
  capture(from: number, t: Unit) {
    const ok = rand(this.rng) * 100 < captureChance(t.hp);
    if (ok) { t.state = 'captured'; t.block = 0; t.intent = null; t.end = { how: '捕縛', by: from, whose: this.b.units[from].defId }; }
    this.emit({ type: ok ? 'captureOk' : 'captureFail', from, to: t.index, amount: captureChance(t.hp) });
    if (ok) { this.checkEnd(); this.lonely(); this.loosen(); }
  }
  /** Those who watch the sword answer every third attack of a turn. */
  counterBlows() {
    const { b } = this;
    for (const u of alive(b, 'enemy')) {
      const n = passive(u, 'counter'), t = payer(b);
      if (!n || !t || u.status.stun || u.status.seal || b.phase !== 'player') continue;
      this.emit({ type: 'guard', from: u.index, text: '返し太刀' });
      this.strike(foeSource(u), t, n);
    }
  }
  /** Everything that reacts to a card having been played. */
  afterCard(card: CardDef, gone: boolean) {
    const { b } = this;
    if (card.ammo && isAttack(card)) b.powder = 0;
    if (card.ammo && !b.ammo && !b.count.reloaded && this.mod('emptyLoad')) { b.count.reloaded = true; this.load(this.mod('emptyLoad')); }
    b.count.cards++; b.count.turnCards++;
    if (card.energy >= 2) { b.count.bigs++; this.blockAll(this.mod('bigBlock')); }
    if (isAttack(card)) {
      b.count.attacks++; b.count.firstAttack = true;
      const tied = b.hand.filter((c) => c.web).sort((x, y) => fullCost(b, y) - fullCost(b, x))[0];
      if (tied) { delete tied.web; this.emit({ type: 'web', amount: -1, text: CARDS[tied.id].name }); }
      this.blockAll(this.mod('attackBlock'));
      if (this.mod('critGauge') && b.crit < P.critFull) { b.crit = Math.min(P.critFull, b.crit + Math.min(P.critFull / 2, this.mod('critGauge'))); this.emit({ type: 'crit', amount: b.crit }); }
      if (b.phase === 'player' && this.mod('attackHeal')) this.heal(this.mostHurt(), this.mod('attackHeal'));
      if (b.count.attacks === 1 && (this.mod('openerWeak') || this.mod('openerVuln'))) {
        const t = [...alive(b, 'enemy')].sort((x, y) => y.hp - x.hp)[0];
        if (t) { this.status(t, 'weak', this.mod('openerWeak')); this.status(t, 'vuln', this.mod('openerVuln')); }
      }
      if (b.count.attacks % 3 === 0 && b.phase === 'player') {
        this.blockAll(this.mod('combo3Block'));
        this.sting('enemy', this.mod('combo3Strike'));
        if (this.mod('comboEnergy')) { b.energy += this.mod('comboEnergy'); this.emit({ type: 'resource' }); }
        if (b.phase === 'player') this.draw(this.mod('combo3Draw'));
        this.counterBlows();
      }
    } else {
      b.count.skills++;
      this.blockAll(this.mod('skillBlock'));
      if (this.mod('skillMana')) { this.addMana(this.mod('skillMana')); this.emit({ type: 'resource' }); }
      for (const u of alive(b, 'enemy')) { const n = passive(u, 'shun'); if (n) { u.grow += n; this.emit({ type: 'grow', to: u.index, amount: n }); } }
    }
    if (gone) this.burnt(card);
    if (b.phase !== 'player') return;
    for (const u of alive(b, 'enemy')) { if (passive(u, 'clock')) u.tally = (u.tally ?? 0) + 1; this.pulse(u, passive(u, 'beat')); }
    if (b.phase !== 'player') return;
    if (b.count.turnCards > P.tempoFrom) for (const u of alive(b, 'enemy')) { const n = passive(u, 'tempo'); if (n) { u.grow += n; this.emit({ type: 'grow', to: u.index, amount: n }); } }
    this.blockAll(this.mod('cardBlock'));
    { const n = this.mod('cardPoison'), f = alive(b, 'enemy'); if (n && f.length) this.status(pick(this.rng, f), 'poison', n); }
    for (const c of b.hand) { const n = CARDS[c.id].toll, u = payer(b); if (n && u && u.hp > n) this.prick(u, n, 'curse'); }
    if (b.count.cards % 10 === 0 && !b.count.tenth && this.mod('tenthEnergy')) { b.count.tenth = true; b.energy += this.mod('tenthEnergy'); this.emit({ type: 'resource' }); }
    if (!b.hand.length && !b.count.emptied && this.mod('emptyDraw')) { b.count.emptied = true; this.draw(this.mod('emptyDraw')); }
  }
}
const KINDS = Object.keys(SHIKI) as Shiki[];

// ---------- public API ----------
export const freshArts = (): Pick<BattleState, 'crit' | 'kenki' | 'shiki' | 'echo' | 'freeTech' | 'choice' | 'playing' | 'gold' | 'afflicted' | 'next' | 'count' | 'ammo' | 'powder' | 'cannons' | 'stage' | 'fallen' | 'items' | 'using' | 'freeCards'> => ({
  items: [], using: null, freeCards: 0,
  crit: 0, kenki: 0, shiki: [], ammo: 0, powder: 0, cannons: [], stage: 1, fallen: [], echo: { any: 0, attack: 0, skill: 0 }, freeTech: 0, choice: null, playing: null, gold: 0, afflicted: [], next: { energy: 0, draw: 0, block: 0, mana: 0, tax: 0 },
  count: { attacks: 0, skills: 0, bigs: 0, cards: 0, turnCards: 0, discarded: 0, shots: 0, reloaded: false, wounded: false, struck: false, firstAttack: false, emptied: false, shuffled: false, tenth: false, secondWind: 0 },
});
/** Harm that comes by itself, whatever is going on when it takes effect. */
const SLOW: Partial<Record<BattleEvent['type'], string>> = { poison: '毒', doom: '死相', trap: '罠', shiki: '式神', beat: '威圧' };
/** `beat`: where in its habits an enemy starts who has nothing special to show; all others open with what they are about, and the named follow with their unique technique. It depends on the place in its own line, not on how many stand opposite. */
function makeUnit(seed: UnitSeed, side: Side, index: number, leader: boolean, beat = index): Unit {
  const foe = side === 'enemy' ? foeOf(seed.defId) : null, first = foe ? opening(seed.defId) : -1;
  const def = WARRIORS[seed.defId], hp = Math.round(maxHpAt(seed.defId, seed.level) * (seed.bulk ?? 1));
  return {
    index, side, leader, warriorId: seed.warriorId, defId: seed.defId, name: def.name, level: seed.level,
    maxHp: hp, hp: seed.hp === undefined ? hp : Math.max(1, Math.round(seed.hp * (seed.bulk ?? 1))), block: 0, capturable: def.capturable, mods: side === 'ally' ? sumMods(traitsAt(seed.defId, seed.level, seed.path).map((t) => t.mods)) : {}, path: seed.path, ...(seed.forms === undefined ? {} : { forms: seed.forms }),
    status: freshStatus(), state: 'up', intent: null, charge: foe && !def.mob && !def.recruit && !foe.own && !foe.phases ? P.enemyTechniqueEvery - 1 : 1 + (beat % 2), step: first < 0 ? beat % 3 : first, grow: 0, stolen: 0,
  };
}
export function createBattle(s: BattleSetup, rng: HasRng): { battle: BattleState; events: BattleEvent[] } {
  let uid = 1;
  const cards: HandCard[] = s.deck.map((id) => ({ uid: uid++, id }));
  const shuffled = shuffle(rng, cards), opening = (c: HandCard) => !!CARDS[c.id].first;
  const battle: BattleState = {
    kind: s.kind, attacker: s.attacker, defender: s.defender, territory: s.territory, terrain: s.terrain,
    land: s.land ?? { ally: {}, enemy: {} },
    turn: 0, phase: 'player', energy: 0, energyPerTurn: s.params.energy, mana: CONFIRMED.manaStart,
    manaRegen: s.params.manaRegen, drawPerTurn: s.params.draw, draw: [...shuffled.filter((c) => !opening(c)), ...shuffled.filter(opening)], hand: [], discard: [], exhausted: [],
    units: [...s.allies.map((a, i) => makeUnit(a, 'ally', i, i === 0)), ...s.enemies.map((e, i) => makeUnit(e, 'enemy', i + s.allies.length, i === 0, i + CONFIRMED.partySize))],
    captureUsed: false, uid, stances: {}, school: s.school ?? 'free', purse: Math.max(0, s.purse ?? 0), goldScale: s.goldScale ?? 1, ...freshArts(), stage: s.stage ?? 1, items: [...(s.items ?? [])], ...(s.reserve?.length ? { reserve: s.reserve.map((x) => ({ ...x })) } : {}), ...(s.ward ? { ward: s.ward } : {}),
  };
  const r = new Runner(battle, rng);
  for (const side of ['ally', 'enemy'] as Side[]) {
    const hp = leaderMod(battle, side, 'maxHpPct');
    const scale = side === 'enemy' && s.kind !== 'boss' ? P.enemyHpMultiplier : 1;
    for (const u of alive(battle, side)) { const own = u.maxHp; u.maxHp = Math.round(own * scale * (1 + hp / 100)); u.hp = hpIntoBattle(u.hp, own, u.maxHp); }
  }
  for (const side of ['ally', 'enemy'] as Side[]) {
    for (const u of alive(battle, side)) {
      r.block(u, leaderMod(battle, side, 'startBlock') + (side === 'enemy' ? battle.ward ?? 0 : 0));
      r.status(u, 'power', leaderMod(battle, side, 'openingPower'));
      r.status(u, 'evade', leaderMod(battle, side, 'startEvade') + passive(u, 'evade') + own(u, 'selfEvade'));
      r.status(u, 'thorns', passive(u, 'thorns'));
      r.status(u, 'taunt', own(u, 'selfTaunt'));
      for (const [mod, id] of [['startPoison', 'poison'], ['startWeak', 'weak'], ['startVuln', 'vuln'], ['startBleed', 'bleed']] as const) r.status(u, id, leaderMod(battle, side, mod));
      if (side === 'ally' && u.leader) r.status(u, 'focus', leaderMod(battle, side, 'startFocus'));
    }
    for (const u of alive(battle, other(side))) {
      for (const [mod, id] of [['openingWeak', 'weak'], ['openingVuln', 'vuln'], ['openingPoison', 'poison'], ['openingBleed', 'bleed'], ['openingDoom', 'doom'], ['openingSeal', 'seal']] as const) {
        r.status(u, id, leaderMod(battle, side, mod));
      }
    }
  }
  for (let i = 0; i < leaderMod(battle, 'ally', 'startWound'); i++) r.add('t_kizu', 'draw');
  r.addKenki(leaderMod(battle, 'ally', 'startKenki'));
  if (battle.school === 'gun' || r.mod('startAmmo')) r.load((battle.school === 'gun' ? P.startAmmo : 0) + r.mod('startAmmo'));
  if (r.mod('startCannon')) r.setCannon(r.mod('startCannon'), 1);
  for (let i = 0; i < leaderMod(battle, 'ally', 'startShiki'); i++) r.summon(pick(rng, KINDS));
  // A lord who has been here before with less HP left stands in the form they were beaten into, without what comes with entering it.
  for (const u of alive(battle, 'enemy')) {
    let form = '';
    for (let p = nextPhase(battle, u); p && u.hp <= gateOf(battle, u); p = nextPhase(battle, u)) { u.phase = (u.phase ?? 0) + 1; form = p.name; }
    if (form) r.emit({ type: 'phase', to: u.index, text: form });
    const rounds = passive(u, 'march');
    if (rounds) u.march = rounds;
    if (passive(u, 'heads')) u.heads = headsOf(u);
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
  if (i < 0 || !canPlay(b, b.hand[i])) return null;
  const card = CARDS[b.hand[i].id], effects = effectsOf(card), cost = costOf(b, b.hand[i]), paid = fullCost(b, b.hand[i]) > 0, crit = isAttack(card) && critReady(b);
  const t = resolveTarget(b, effects, target);
  if (t === false) return null;
  const r = new Runner(b, rng), from = payer(b).index;
  const [used] = b.hand.splice(i, 1);
  b.playing = { used, from, target: t?.index ?? null, queue: [], felled: 0, crit };
  if (crit) b.crit = 0;
  if (b.freeCards > 0 && paid) b.freeCards--;
  r.emit({ type: 'card', from, text: card.name });
  b.energy -= cost;
  if (card.gold) { b.gold -= goldCost(b, card); r.emit({ type: 'gold', amount: -goldCost(b, card) }); }
  if (card.blood) {
    const u = payer(b);
    r.loseHp(u, card.blood);
    r.emit({ type: 'curse', to: u.index, amount: card.blood, text: 'blood' });
    if (r.mod('bloodEnergy')) { b.energy += r.mod('bloodEnergy'); r.emit({ type: 'resource' }); }
    r.sting('enemy', r.mod('bloodStrike'));
  }
  r.spendMana(card.mana);
  const rounds = card.ammo === 'all' ? b.ammo : card.ammo ?? 0;
  // How often it takes effect: doubled by whatever was prepared for it.
  const kind = isAttack(card) ? 'attack' : 'skill';
  let runs = 1;
  if (b.echo.any > 0) { b.echo.any--; runs++; } else if (b.echo[kind] > 0) { b.echo[kind]--; runs++; }
  if (b.count.turnCards < r.mod('turnEcho')) runs++;
  // What a card counts is settled once, and what it spends is spent once.
  const queue = effects.map((e) => {
    const own = e === card.effect && used.bonus && 'value' in e ? { ...e, value: e.value + used.bonus } as Effect : e;
    if (e.type === 'damage' && e.flurry === 'ammo') return { effect: own, times: rounds };
    if (e.type === 'damage' && e.flurry) { const n = b.energy; b.energy = 0; return { effect: own, times: n }; }
    const per = 'per' in e && e.per && !OF_TARGET.includes(e.per) ? e.per : null;
    if (!per) return { effect: own, times: 1 };
    let n = countPer(b, per);
    if (per === 'dice') { n = 1 + Math.floor(rand(rng) * 6); r.emit({ type: 'dice', from, amount: n }); }
    if (per === 'energy') b.energy = 0;
    if (per === 'mana') r.spendMana(n * 10);
    if (per === 'kenki') b.kenki = Math.floor((n * Math.min(100, r.mod('kenkiKeep'))) / 100);
    return { effect: own, times: n };
  });
  for (let k = 0; k < runs; k++) b.playing.queue.push(...queue);
  if (rounds) r.fireRounds(rounds);
  r.resume();
  return r.events;
}
/** Answers the choice a card has asked for. */
export function choose(b: BattleState, uids: number[], rng: HasRng): BattleEvent[] | null {
  const c = b.choice;
  if (!c || b.phase !== 'player' || uids.length < c.min || uids.length > c.max || new Set(uids).size !== uids.length || uids.some((u) => !c.uids.includes(u))) return null;
  const r = new Runner(b, rng);
  r.choose(uids);
  if (b.playing) r.resume(); else if (b.using) r.consume(); else r.ring();
  return r.events;
}
/** Uses an item from the belt. It costs nothing, counts as no card, and is gone; at any moment of the own turn, as often as there are items. */
export function useItem(b: BattleState, index: number, target: number | null, rng: HasRng): BattleEvent[] | null {
  const id = b.items[index];
  if (!id || itemRefusal(b, id)) return null;
  const t = resolveTarget(b, ITEMS[id].effects, target);
  if (t === false) return null;
  const r = new Runner(b, rng);
  b.items.splice(index, 1);
  b.using = { id, target: t?.index ?? null, queue: [...ITEMS[id].effects] };
  r.emit({ type: 'item', from: payer(b).index, text: ITEMS[id].name });
  r.consume();
  return r.events;
}

export function useTechnique(b: BattleState, index: number, target: number | null, rng: HasRng): BattleEvent[] | null {
  const u = b.units[index];
  if (!u || !canUseTechnique(b, u)) return null;
  const t = resolveTarget(b, techniqueOf(u).effects, target);
  if (t === false) return null;
  const r = new Runner(b, rng), cost = techniqueCost(b, u);
  if (b.freeTech > 0) b.freeTech--;
  r.spendMana(cost);
  r.technique(u, t);
  if (b.phase === 'player') {
    r.blockAll(r.mod('techBlock'));
    r.sting('enemy', r.mod('techStrike'));
  }
  if (b.phase === 'player') { b.energy += r.mod('techEnergy'); r.draw(r.mod('techDraw')); }
  return r.events;
}

/** Somebody wrenches themselves out of the hand that holds them: it costs energy, and gives them their unique technique back. */
export function breakFree(b: BattleState, index: number, rng: HasRng): BattleEvent[] | null {
  const u = b.units[index];
  if (!u || !canBreakFree(b, u)) return null;
  const r = new Runner(b, rng);
  b.energy -= P.gripCost;
  delete u.held;
  r.emit({ type: 'free', to: u.index });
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
  if (b.phase !== 'player' || b.choice) return null;
  const r = new Runner(b, rng);
  r.closeTurn();
  return r.events;
}

/** Giving up counts as a defeat. In a labyrinth there is nowhere to run. */
export const canRetreat = (b: BattleState) => b.kind !== 'dungeon';
export function retreat(b: BattleState): void {
  if (b.phase === 'player' && canRetreat(b)) b.phase = 'lost';
}

/** What a card, technique or item would do to one enemy, worked out on a copy of the battle. Null when chance decides. */
export function foresee(b: BattleState, act: { uid: number } | { unit: number } | { item: number }, target: number): { loss: number; blocked: number; down: boolean } | null {
  const h = 'uid' in act ? b.hand.find((c) => c.uid === act.uid) : null;
  const effects = 'uid' in act ? (h ? effectsOf(CARDS[h.id]) : []) : 'item' in act ? ITEMS[b.items[act.item]]?.effects ?? [] : techniqueOf(b.units[act.unit]).effects;
  if (!effects.some((e) => ['damage', 'drawDamage', 'execute', 'gouge'].includes(e.type)) || effects.some((e) => ('target' in e && e.target === 'random') || ('per' in e && e.per === 'dice'))) return null;
  const x: BattleState = JSON.parse(JSON.stringify(b)), rng = { rng: 1 };
  const ev = 'uid' in act ? playCard(x, act.uid, target, rng) : 'item' in act ? useItem(x, act.item, target, rng) : useTechnique(x, act.unit, target, rng);
  const over = ev?.findIndex((e) => e.type === 'turn') ?? -1, now = over < 0 ? ev : ev!.slice(0, over); // the bell may end the turn: what comes after is another matter
  const mine = now?.filter((e) => e.type === 'attack' && e.to === target && (e.from === undefined ? 'item' in act || effects.some((q) => q.type === 'execute' || q.type === 'gouge') : b.units[e.from].side === 'ally')) ?? [];
  return ev ? { loss: mine.reduce((n, e) => n + (e.amount ?? 0), 0), blocked: mine.reduce((n, e) => n + (e.blocked ?? 0), 0), down: (now!.at(-1)?.snap[target] ?? x.units[target]).state !== 'up' } : null;
}

/** Fills in what battles saved by an older version lack. */
export function upgradeBattle(b: BattleState, school: School, purse: number): void {
  const piles = () => [b.draw, b.hand, b.discard, b.exhausted ?? []];
  Object.assign(b, { exhausted: b.exhausted ?? [], uid: Math.max(0, ...piles().flat().map((c) => c.uid)) + 1, stances: b.stances ?? {}, ...freshArts(), school, purse: Math.max(0, purse), goldScale: 1 });
  for (const u of b.units) {
    if (u.step === undefined) Object.assign(u, { step: u.index % 3, grow: 0, stolen: 0 });
    u.status = { ...freshStatus(), ...u.status };
    if (u.intent && !['technique', 'capture', 'move', 'leave', 'pass'].includes(u.intent.type)) u.intent = { type: 'move', move: habits(u).pattern[u.step % habits(u).pattern.length], target: u.intent.target ?? 0 };
  }
}
