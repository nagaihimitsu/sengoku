export type MajorId = 'red' | 'blue' | 'yellow';
export type FactionId = MajorId | 'neutral';
export type Terrain = 'castle' | 'plain' | 'forest' | 'mountain' | 'cave' | 'waste' | 'sea' | 'heaven';

export interface Stats { hp: number; atk: number; def: number; luck: number; income: number; governance: number }

// ---------- effects (shared by cards and unique techniques) ----------
export type StatusId =
  | 'power' | 'weak' | 'vuln' | 'poison' | 'stun'
  /** bleed: every hit taken hurts more. doom: falls once it reaches the remaining HP. seal: no special moves. */
  | 'bleed' | 'doom' | 'seal'
  /** evade: the next hits miss. focus: the next hit counts double. taunt: draws single attacks. */
  | 'evade' | 'focus' | 'taunt' | 'regen' | 'thorns';
export type Target = 'one' | 'all' | 'random' | 'self' | 'ally' | 'allies';
/** What a scaling effect counts. energy and mana are spent completely by the card. */
export type Per = 'hand' | 'attacks' | 'block' | 'missing' | 'poison' | 'exhausted' | 'energy' | 'mana';

export type Effect =
  | {
    type: 'damage'; target: 'one' | 'all' | 'random'; value: number; hits?: number; pierce?: boolean; drain?: number;
    per?: Per; /** double against a target with this status */ versus?: StatusId; /** double as the turn's first attack card */ first?: boolean;
    /** energy gained when this fells the target */ killEnergy?: number;
  }
  | { type: 'drawDamage'; target: 'one'; value: number; draw: number }
  | { type: 'block'; target: 'self' | 'ally' | 'allies'; value: number; per?: Per }
  | { type: 'heal'; target: 'self' | 'ally' | 'allies'; value: number }
  | { type: 'status'; target: Target; status: StatusId; value: number }
  | { type: 'draw'; value: number }
  | { type: 'energy'; value: number }
  | { type: 'mana'; value: number }
  /** Hurts the whole party if still in hand when the turn ends; playing it only gets rid of it for now. */
  | { type: 'curse'; value: number }
  /** A clogging card without any use. */
  | { type: 'junk' }
  /** Lasts for the rest of the battle. */
  | { type: 'stance'; mod: LeaderMod; value: number }
  | { type: 'amplify'; target: 'one' | 'all'; status: StatusId; times: number }
  /** Poison acts at once without getting weaker. */
  | { type: 'burst'; target: 'all' }
  | { type: 'recall'; what: 'last' | 'zero' }
  | { type: 'cycle' }
  | { type: 'create'; id: string; value: number }
  | { type: 'fortify'; target: 'ally' }
  | { type: 'cleanse' }
  | { type: 'strip'; target: 'one' | 'all' }
  // --- used by enemies only ---
  | { type: 'litter'; id: string; value: number } // puts cards into the player's discard pile
  | { type: 'drainMana'; value: number }
  | { type: 'chill'; value: number }              // less energy next turn
  | { type: 'snare'; value: number }              // fewer cards next turn
  | { type: 'grow'; target: 'self' | 'allies'; value: number }
  | { type: 'flee' };

export interface Technique { name: string; mana: number; effects: Effect[] }

/** Leader-only passive modifiers. Percentages are additive. */
export type LeaderMod =
  | 'damagePct' | 'guardPct' | 'maxHpPct' | 'evasion' | 'crit' | 'startBlock' | 'turnBlock' | 'turnHeal'
  | 'firstDraw' | 'techCostPct' | 'techPowerPct' | 'killMana' | 'thorns' | 'drainPct' | 'expPct' | 'blockPct'
  | 'desperatePct' | 'openingPower' | 'openingWeak' | 'openingVuln' | 'openingPoison' | 'keepBlockPct' | 'leaderDamagePct'
  // --- the following act through cards and turns, so they only matter on the player's side ---
  | 'swordPct' | 'ninjaPct' | 'magicPct' | 'warPct' | 'zeroBonus' | 'bigCostPct' | 'firstAttackPct' | 'fullManaPct'
  | 'poisonBonus' | 'bleedBonus' | 'doomBonus' | 'attackBleed'
  | 'combo3Block' | 'combo3Strike' | 'combo3Draw' | 'tenthEnergy' | 'noAttackEnergy' | 'emptyDraw' | 'shuffleBlock' | 'shuffleEnergy'
  | 'exhaustBlock' | 'exhaustStrike' | 'techBlock' | 'techDraw' | 'techEnergy' | 'killEnergy' | 'killDraw' | 'killHeal'
  | 'startEnergy' | 'startEvade' | 'thirdBlock' | 'turnEnergy' | 'turnDraw' | 'manaRegen' | 'turnPoison' | 'turnDoom' | 'keepHand'
  | 'openingBleed' | 'openingDoom' | 'openingSeal' | 'secondWind' | 'startCurse' | 'winHealPct';
export interface LeaderSkill { name: string; mods: Partial<Record<LeaderMod, number>> }

// ---------- static definitions ----------
export interface SpriteSpec {
  body: 'samurai' | 'robe' | 'ninja' | 'oni' | 'kappa' | 'fox' | 'skeleton' | 'tengu' | 'flame' | 'golem' | 'dragon' | 'tenma'
    | 'spider' | 'wall' | 'umbrella' | 'wheel' | 'wave' | 'centipede';
  main: string; sub: string; hair?: string; skin?: string;
  head?: 'crescent' | 'horns' | 'antlers' | 'sun' | 'plain' | 'jingasa' | 'topknot' | 'long' | 'pony' | 'cowl' | 'hood' | 'straw' | 'spike';
  weapon?: 'katana' | 'spear' | 'bow' | 'fan' | 'staff' | 'gun' | 'club' | 'naginata' | 'dual' | 'none';
  beard?: boolean; eyepatch?: boolean; faceless?: boolean;
}
export interface WarriorDef {
  id: string; name: string; title: string; faction: FactionId; base: Stats; salary: number;
  technique: Technique; leaderSkill: LeaderSkill;
  /** Added per level gained. */
  growth: Partial<Stats>; growthLabel: string;
  capturable: boolean; startLevel: number; sprite: SpriteSpec;
  /** Generic soldier used to fill an incomplete party; never part of a roster on its own. */
  mob?: 'human' | 'yokai' | 'heaven';
  /** Ordinary person anyone can hire. Named warriors must never have this: they are won by capture. */
  recruit?: boolean;
}
export interface CardDef {
  id: string; name: string; energy: number; mana: number; effect: Effect;
  rarity: 'starter' | 'common' | 'uncommon' | 'rare' | 'curse' | 'token'; source: Array<'battle' | 'event'>;
  school: School; art: string;
  /** keep: stays in hand. once: leaves the deck for the rest of the battle when played. first: always in the opening hand. */
  keep?: boolean; once?: boolean; first?: boolean;
  /** HP paid by the leader. */
  blood?: number;
}
export type School = 'sword' | 'ninja' | 'magic' | 'war' | 'tactics' | 'none';
// ---------- how enemies behave ----------
export interface Move {
  name: string; icon: 'attack' | 'guard' | 'buff' | 'debuff'; effects: Effect[];
  /** Stopped by 封印. */ special?: boolean; /** Goes for the warrior with the least HP. */ hunt?: boolean;
}
export type PassiveId =
  | 'steal' | 'explode' | 'revive' | 'shun' | 'shell' | 'guardian' | 'avenge' | 'ritual' | 'pack' | 'thorns' | 'evade' | 'venom' | 'cutting';
export interface FoeDef { moves: Move[]; pattern: number[]; passive?: Partial<Record<PassiveId, number>>; tip: string;
  /** The pattern is everything it does; warriors without this also use their unique technique every few turns. */
  own?: boolean }
export interface EncounterDef { id: string; name: string; foes: [string, string, string]; tier: 1 | 2 | 3; terrain: Terrain[]; tip: string }
/** Campaign-long treasures. */
export type RelicPerk = 'incomePct' | 'salaryPct' | 'discountPct' | 'extraChoice' | 'restPct' | 'winGold' | 'recruitPct' | 'deathPct' | 'removalFlat';
/** common/uncommon/rare: found and sold. shop: sold only. treasure: offered for a rival capital, each with a price. unique: one story each. */
export type RelicRarity = 'common' | 'uncommon' | 'rare' | 'shop' | 'treasure' | 'unique';
export type RelicIcon = 'charm' | 'box' | 'mask' | 'sword' | 'armor' | 'bag' | 'jewel' | 'feather' | 'fan' | 'mirror' | 'banner' | 'scroll' | 'drum' | 'cup' | 'scale'
  | 'bell' | 'lantern' | 'coin' | 'statue' | 'gourd' | 'beads' | 'dice' | 'comb' | 'helmet' | 'wheel' | 'arrow' | 'stone' | 'flute';
export interface RelicDef {
  id: string; name: string; rarity: RelicRarity; icon: RelicIcon; tint: string;
  mods?: Partial<Record<LeaderMod, number>>; perks?: Partial<Record<RelicPerk, number>>;
}

// ---------- stories tied to one place ----------
export type SiteFx =
  | { t: 'gold'; n: number }
  | { t: 'pick'; pool: 'any' | 'rare' }        // choose one of three cards
  | { t: 'gain'; id: string }                  // a specific card
  | { t: 'remove' } | { t: 'swap'; pool: 'any' | 'rare' }
  | { t: 'relic'; id: string }                 // a relic id or a rarity
  | { t: 'heal'; pct: number; all: boolean } | { t: 'hurt'; pct: number; all: boolean } // the stationed warrior, or everyone
  | { t: 'join'; id: string }                  // an ordinary person joins for free
  | { t: 'exp'; n: number; all: boolean }      // the stationed warrior, or everyone
  | { t: 'omen'; name: string; battles: number; mods: Partial<Record<LeaderMod, number>> }
  | { t: 'fight'; foes: [string, string, string]; tier: number; win: SiteFx[]; lose: SiteFx[] };
export interface SiteOutcome { weight?: number; text: string; fx: SiteFx[]; goto?: string }
export interface SiteOption { label: string; cost?: number; outcomes: SiteOutcome[] }
export interface SiteEventDef { site: string; title: string; who: string; nodes: Record<string, { text: string; options: SiteOption[] }> & { start: { text: string; options: SiteOption[] } } }

export interface FactionDef { id: FactionId; name: string; short: string; color: string; dark: string; capital: string | null; intro: string }
export interface TerritoryDef {
  id: string; name: string; owner: FactionId; capital: boolean; income: number; terrain: Terrain;
  /** circle = one of the round spaces painted on the map; castle = a castle on the road network. */
  kind: 'circle' | 'castle' | 'landmark'; guard: string;
  /** Landmarks only: applies to every battle of the player or rival that holds it. */
  bonus?: Partial<Record<LeaderMod, number>>;
  adjacent: string[]; x: number; y: number;
}

// ---------- battle ----------
export type Side = 'ally' | 'enemy';
export interface Intent { type: 'technique' | 'capture' | 'move'; move?: number; target?: number }
export interface Unit {
  index: number; side: Side; warriorId: string | null; defId: string; name: string; level: number;
  maxHp: number; hp: number; block: number; atk: number; def: number; luck: number; leader: boolean;
  capturable: boolean; status: Record<StatusId, number>; state: 'up' | 'down' | 'captured'; intent: Intent | null; charge: number;
  /** Enemies: position in their pattern, attack gained during the battle (percent), stolen gold. */
  step: number; grow: number; stolen: number; revived?: boolean; fled?: boolean;
}
export interface HandCard { uid: number; id: string }
export interface BattleState {
  /** Summed landmark bonuses of each side. */
  land: Record<Side, Partial<Record<LeaderMod, number>>>;
  kind: 'offense' | 'defense' | 'event' | 'boss'; attacker: FactionId | 'heaven'; defender: FactionId | 'heaven';
  territory: string | null; terrain: Terrain; turn: number; phase: 'player' | 'won' | 'lost';
  energy: number; energyPerTurn: number; mana: number; manaRegen: number; drawPerTurn: number;
  draw: HandCard[]; hand: HandCard[]; discard: HandCard[]; exhausted: HandCard[]; units: Unit[]; captureUsed: boolean;
  uid: number; stances: Partial<Record<LeaderMod, number>>;
  /** attacks and flags count within one turn; cards and firstAttack for the whole battle. */
  count: { attacks: number; cards: number; firstAttack: boolean; emptied: boolean; tech: boolean; shuffled: boolean; tenth: boolean; secondWind: number };
  next: { energy: number; draw: number };
}
export interface UnitSnap { hp: number; block: number; state: Unit['state']; status: Record<StatusId, number> }
export type BattleEventType =
  | 'attack' | 'technique' | 'dodge' | 'block' | 'heal' | 'status' | 'poison' | 'curse' | 'down' | 'stunned' | 'guard'
  | 'doom' | 'revive' | 'flee' | 'grow' | 'explode' | 'steal' | 'drain' | 'litter' | 'stance'
  | 'captureOk' | 'captureFail' | 'turn' | 'card' | 'draw' | 'end' | 'resource';
export interface BattleEvent {
  type: BattleEventType; from?: number; to?: number; amount?: number; crit?: boolean; blocked?: number; text?: string;
  snap: UnitSnap[];
}

// ---------- strategic state ----------
export interface WarriorState {
  id: string; defId: string; faction: FactionId; homeFaction: FactionId; level: number; exp: number;
  /** Current HP on the scale of the warrior's own maximum. Carried from battle to battle; see maxHpOf. */
  hp: number;
  /** captured = alive but serving the faction that captured them. ronin = a named warrior wandering without a lord. */
  status: 'alive' | 'captured' | 'dead' | 'ronin'; territory: string | null;
  /** Neutral groups: which encounter they fight as (see data/encounters.ts). */
  band?: string;
}
export type Phase =
  | 'player' | 'event' | 'shop' | 'ai' | 'defenseSelect' | 'battle' | 'result' | 'bossSelect' | 'victory' | 'gameover';
export interface BattleResult {
  /** False when land changed hands without a battle. */
  fought: boolean;
  won: boolean; kind: BattleState['kind']; territory: string | null; ownerChanged: boolean; attacker: BattleState['attacker'];
  exp: Array<{ warriorId: string; gained: number; levels: number; level: number }>;
  dead: string[]; captured: string[]; lostCaptured: string[]; eliminated: FactionId | null; capitalBonus: boolean;
  cards: string[]; cardBlocked: boolean;
  /** Relics offered: one is a gift, several are a choice. */
  relics: string[]; gold: number;
}
/** A place's story in progress. `todo` holds consequences that still have to be applied, in order. */
export interface SiteVisit {
  site: string; node: string; stage: 'choose' | 'pick' | 'remove' | 'swap' | 'party' | 'end';
  text: string; notes: Array<{ text: string; good: boolean }>; todo: SiteFx[]; cards: string[];
}
export interface ShopItem { id: string; base: number; sold: boolean; sale: boolean }
export interface ShopState { cards: ShopItem[]; relics: ShopItem[]; removed: boolean; next: Phase }
export interface Omen { name: string; battles: number; mods: Partial<Record<LeaderMod, number>> }
export interface LogEntry { turn: number; text: string; faction?: FactionId; important?: boolean }
export interface GameState {
  version: number; rng: number; turn: number; phase: Phase; player: MajorId; money: number;
  owner: Record<string, FactionId>; governance: Record<string, number>;
  eliminated: FactionId[]; warriors: Record<string, WarriorState>; nextId: number;
  deck: string[]; cardGained: boolean; attacked: boolean; conqueredCapitals: string[];
  queue: FactionId[]; battle: BattleState | null; pending: { attacker: FactionId; territory: string; party: string[] } | null;
  result: BattleResult | null; event: SiteVisit | null; shop: ShopState | null;
  relics: string[]; omens: Omen[];
  /** Castles and landmarks whose treasury has been opened. */
  looted: string[];
  /** noticed = a stationed warrior is signalling; done = the story has happened and never returns. */
  sites: { noticed: string[]; done: string[] };
  /** wins since the merchant last came, and how many cards they have removed (each removal costs more). */
  merchant: { wins: number; removals: number }; economy: { income: number; salary: number } | null; log: LogEntry[];
}
