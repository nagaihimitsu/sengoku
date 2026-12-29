export type MajorId = 'red' | 'blue' | 'yellow' | 'black';
export type FactionId = MajorId | 'neutral';
export type Terrain = 'castle' | 'plain' | 'forest' | 'mountain' | 'cave' | 'waste' | 'sea' | 'heaven'
  /** deep under the four castles */ | 'abyss' | 'grotto' | 'mine' | 'crypt';


// ---------- effects (shared by cards and unique techniques) ----------
export type StatusId =
  | 'power' | 'weak' | 'vuln' | 'poison' | 'stun'
  /** bleed: every hit taken hurts more. doom: falls once it reaches the remaining HP. seal: no special moves. */
  | 'bleed' | 'doom' | 'seal'
  /** trap: goes off when the bearer attacks. confuse: the next attack hits the bearer's own side. */
  | 'trap' | 'confuse'
  /** evade: the next hits miss. focus: the next hit counts double. taunt: draws single attacks. */
  | 'evade' | 'focus' | 'taunt' | 'regen' | 'thorns'
  /** riposte: thorns until the bearer's next turn. mist: every hit does 1 damage until the bearer's next turn. */
  | 'riposte' | 'mist';
export type Target = 'one' | 'all' | 'random' | 'self' | 'ally' | 'allies';
/** What a scaling effect counts. energy, mana and kenki are spent completely by the card. poison, doom and ills are the target's. */
export type Per = 'hand' | 'attacks' | 'block' | 'missing' | 'poison' | 'exhausted' | 'energy' | 'mana'
  | 'kenki' | 'discarded' | 'cards' | 'shiki' | 'junk' | 'dice' | 'doom' | 'ills' | 'maxDoom' | 'ammo' | 'cannons'
  /** riposte: the highest of the party. evade: all of the party's together. Neither is spent. */ | 'riposte' | 'evade';
/** Doubles the damage of a card. hurt: the leader is at half HP or less. lowHand: at most two other cards in hand. idle: the target
 * is not about to attack. evading: someone in the party has 身かわし. halfHp: the target is at half HP or less. wounded: the enemies'
 * last turn drew blood. noAmmo: none left. guarded: the target has block. spirit: the target is a creature or comes from the heavens. */
export type Cond = 'hurt' | 'lowHand' | 'idle' | 'evading' | 'halfHp' | 'wounded' | 'noAmmo' | 'guarded' | 'spirit';
/** Familiars called by the yellow nation; they act at the end of every turn and once more, strongly, when released. */
export type Shiki = 'fire' | 'water' | 'wind' | 'dark';
export type Pile = 'hand' | 'draw' | 'discard' | 'exhausted';

export type Effect =
  | {
    type: 'damage'; target: 'one' | 'all' | 'random' | /** those this foe holds in its hands (passive grip) */ 'held'; value: number; hits?: number; /** once for every head, or tail, that is there at the moment */ each?: 'head' | 'tail'; pierce?: boolean; drain?: number;
    per?: Per; /** double against a target with this status */ versus?: StatusId; /** double as the turn's first attack card */ first?: boolean;
    /** energy gained when this fells the target */ killEnergy?: number;
    when?: Cond; /** a sweep of the legs: if it lands, all block of the target is gone first */ trip?: boolean; /** never fells: stops at 1 HP */ spare?: boolean; /** an enemy's blow that is the same at every level */ flat?: boolean; /** one blow per energy spent, or per round of ammunition */ flurry?: boolean | 'ammo';
    /** every blow also bursts: this much damage to each other enemy, softened by block, never dodged */ splash?: number;
    /** as many more blows as this counts */ more?: Per;
    /** powder counts this many times in every blow */ heft?: number;
  }
  | { type: 'drawDamage'; target: 'one'; value: number; draw: number }
  | { type: 'block'; target: 'self' | 'ally' | 'allies'; value: number; per?: Per }
  | { type: 'heal'; target: 'self' | 'ally' | 'allies'; value: number }
  | { type: 'status'; target: Target; status: StatusId; value: number; /** random targets drawn this many times */ hits?: number; /** double if already there */ stack?: boolean }
  | { type: 'draw'; value: number; /** until this many cards are in hand */ upTo?: boolean }
  | { type: 'energy'; value: number }
  | { type: 'mana'; value: number }
  /** A clogging card without any use. */
  | { type: 'junk' }
  /** Sword spirit: every blow of an attack card is this much stronger, until a card spends it all. */
  | { type: 'kenki'; value: number }
  | { type: 'kenkiDouble' }
  /** The next card of this kind takes effect twice. */
  | { type: 'echo'; what: 'any' | 'attack' | 'skill'; value: number }
  /** toss: hand to discard pile. burn: hand to 放棄. junk: every state and curse in hand. `turnInto` gives a card for each one lost, `sting` damage to a random enemy. */
  | { type: 'toss' | 'burn'; what: 'choose' | 'random' | 'all' | 'junk'; value: number; turnInto?: string; sting?: number }
  /** Choose cards from a pile and take them in hand. */
  | { type: 'fetch'; from: 'draw' | 'discard' | 'exhausted'; value: number; attack?: boolean; free?: boolean; /** only from this many cards at the top of the pile */ top?: number }
  /** Choose one of three cards that are not in the deck; it is free this turn and gone after the battle. */
  | { type: 'discover'; pool: 'own' | 'other'; only?: 'attack' | 'rare' }
  /** Draws cards that are free this turn. */
  | { type: 'gamble'; value: number }
  /** Moves everything bad on the own side to one enemy. */
  | { type: 'transfer'; target: 'one' }
  /** Choose a card in hand and take copies of it. */
  | { type: 'copy'; value: number }
  /** Look at the top of the draw pile and discard any of it. */
  | { type: 'scry'; value: number }
  | { type: 'summon'; kind: Shiki | 'random' | 'every'; value: number }
  | { type: 'release'; value: number }
  /** Arrives with the next turn. */
  | { type: 'next'; what: 'energy' | 'draw' | 'block' | 'mana'; value: number }
  /** Black nation. load: rounds of ammunition (`full` = as many as can be carried). powder: the next card that fires adds this to every blow.
   * cannon: a shot at all enemies that goes off by itself at the start of a later turn. fire: the next ones go off at once. */
  | { type: 'load'; value: number; full?: boolean }
  | { type: 'powder'; value: number }
  | { type: 'cannon'; value: number; turns: number }
  | { type: 'fire'; value: number; boost?: number }
  | { type: 'saveEnergy' }
  | { type: 'execute'; value: number }
  | { type: 'gouge'; target: 'one'; value: number }
  | { type: 'spread'; target: 'one' }
  /** Every card of the kind in hand costs less this turn. */
  | { type: 'cheapen'; attack?: boolean; value: number }
  | { type: 'reshuffle' }
  | { type: 'freeTech'; /** how many of them */ uses?: number }
  | { type: 'recapture' }
  | { type: 'swapLeader'; target: 'ally' }
  | { type: 'gold'; value: number }
  /** What burdens do. */
  | { type: 'loseHp'; target: 'leader' | 'allies'; value: number; per?: 'hand' }
  | { type: 'loseEnergy'; value: number }
  /** Lasts for the rest of the battle. */
  | { type: 'stance'; mod: LeaderMod; value: number }
  | { type: 'amplify'; target: 'one' | 'all' | 'allies'; status: StatusId; times: number }
  /** Every trap goes off at once, without waiting for an attack. */
  | { type: 'spring' }
  /** Poison acts at once without getting weaker. */
  | { type: 'burst'; target: 'all' }
  | { type: 'recall'; what: 'last' | 'zero' }
  | { type: 'cycle' }
  | { type: 'create'; id: string; value: number; to?: 'hand' | 'draw' | 'discard' }
  | { type: 'fortify'; target: 'ally' }
  | { type: 'cleanse' }
  | { type: 'strip'; target: 'one' | 'all' }
  // --- what items do ---
  /** More maximum HP for this battle, and as much HP. */
  | { type: 'vigor'; target: 'ally'; value: number }
  /** Every blow of an enemy is this much weaker for the rest of the battle. */
  | { type: 'wane'; target: 'one'; value: number }
  /** The next cards that cost energy cost none. */
  | { type: 'freeCards'; value: number }
  /** Choose a card in hand. hone: more damage or block. awaken: no energy. Both last for the battle. */
  | { type: 'hone'; value: number }
  | { type: 'awaken' }
  /** Fills the gauge of 会心. */
  | { type: 'crit'; value: number }
  // --- used by enemies only ---
  | { type: 'litter'; id: string; value: number } // puts cards into the player's discard pile
  | { type: 'drainMana'; value: number }
  | { type: 'afflict' }                           // a curse that stays in the deck after the battle
  | { type: 'chill'; value: number }              // less energy next turn
  | { type: 'snare'; value: number }              // fewer cards next turn
  | { type: 'grow'; target: 'self' | 'allies'; value: number }
  | { type: 'flee' }
  | { type: 'salve'; value: number }              // heals the player's party by this share of what blows have cost it in this round
  /** The snowball grows by one size, or at once to the last of them (passive swell). */
  | { type: 'swell' }
  /** The free hands close round as many of the party (passive grip). */
  | { type: 'grasp' }
  /** The next hand of the player has this many more cards tied up. */
  | { type: 'web'; value: number }
  | { type: 'call'; id: string; value: number }   // friends step into the places of those who fell
  | { type: 'scorch'; value: number }             // cards from the top of the draw pile are gone for this battle
  | { type: 'tax'; value: number };               // the first cards drawn next turn cost 1 more

export interface Technique { name: string; mana: number; effects: Effect[] }

/**
 * Lasting effects: leader skills, traits, relics, landmarks, stances and omens are all built from these, so each needs one rule
 * and one description. Numbers are flat amounts the player can add up; sums are additive.
 */
export type LeaderMod =
  // --- both sides ---
  | 'might' | 'armor' | 'desperate' | 'techBonus' | 'leaderTechBonus' | 'maxHpPct' | 'startBlock' | 'turnBlock' | 'turnHeal' | 'keepBlockPct'
  | 'thorns' | 'startEvade' | 'openingPower' /** on the own side: what the labyrinths leave behind */ | 'startPoison' | 'startWeak' | 'startVuln' | 'startBleed' | 'openingWeak' | 'openingVuln' | 'openingPoison' | 'openingBleed' | 'openingDoom' | 'openingSeal' | 'techCost' | 'expPct'
  // --- the following act through cards and turns, so they only matter on the player's side ---
  | 'blockBonus' | 'swordBonus' | 'ninjaBonus' | 'magicBonus' | 'freeBonus' | 'zeroBonus' | 'bigBonus' | 'firstAttack' | 'fullManaBonus' | 'illBonus' | 'vulnBonus' | 'woundedMight' | 'critGauge'
  | 'poisonBonus' | 'bleedBonus' | 'doomBonus' | 'trapBonus' | 'healBonus' | 'attackBleed' | 'attackPoison' | 'attackBlock' | 'attackHeal' | 'openerWeak' | 'openerVuln'
  | 'combo3Block' | 'combo3Strike' | 'combo3Draw' | 'comboEnergy' | 'tenthEnergy' | 'noAttackEnergy' | 'emptyDraw' | 'shuffleBlock' | 'shuffleEnergy'
  | 'exhaustBlock' | 'exhaustStrike' | 'exhaustDraw' | 'exhaustMana' | 'techBlock' | 'techDraw' | 'techEnergy' | 'techStrike' | 'killMana' | 'killEnergy' | 'killDraw' | 'killHeal'
  | 'firstDraw' | 'startEnergy' | 'startKenki' | 'startShiki' | 'startStar' | 'startFocus' | 'startWound' | 'thirdBlock' | 'mendTurn'
  | 'turnEnergy' | 'turnDraw' | 'manaRegen' | 'turnPoison' | 'turnDoom' | 'turnStar' | 'turnEcho' | 'turnShiki' | 'kenkiTurn' | 'riposteTurn' | 'keepHand'
  | 'kenkiHurt' | 'bloodEnergy' | 'discardStrike' | 'discardBlock' | 'evadeStrike' | 'evadeDraw' | 'cardBlock' | 'cardPoison' | 'skillBlock' | 'skillMana' | 'skillCheap' | 'bigCheap' | 'bigBlock'
  | 'poisonSpread' | 'poisonKeep' | 'bleedKeep' | 'doomSpread' | 'shikiBonus' | 'shikiSlots' | 'summonBlock' | 'manaBlock' | 'manaStrike' | 'junkStrike'
  // --- black nation: ammunition, cannons, bursts ---
  | 'gunBonus' | 'startAmmo' | 'ammoMax' | 'loadTurn' | 'loadBlock' | 'emptyLoad' | 'shotStrike' | 'volley' | 'cannonBonus' | 'splashBonus' | 'powderTurn' | 'gunPierce' /** what is left of a deadly shot goes on to the strongest foe */ | 'gunThrough' | 'startCannon' | 'killAmmo'
  /** a bombardment of all enemies as every turn begins; block softens it */ | 'barrage'
  // --- what turns a mechanic into a way to win: each belongs to one style (data/styles.ts) ---
  /** percent of 剣気 left when a card spends it all */ | 'kenkiKeep' /** block for all whenever 剣気 is gained */ | 'kenkiGuard' /** damage to all enemies whenever a card is paid for with HP */ | 'bloodStrike'
  /** cards next turn for every blow answered with a riposte */ | 'riposteDraw' /** ripostes last until the battle ends */ | 'riposteKeep' /** percent of a trap left after it has gone off */ | 'trapKeep' | 'turnTrap' /** for the leader */ | 'turnEvade'
  /** block for all for every burden drawn */ | 'junkBlock' /** burdens can be played: no energy, used up, and this many cards drawn */ | 'junkFuel' /** burdens that come to hand every turn */ | 'turnJunk' /** guards and arts cost no energy and are used up */ | 'skillBurn' /** random cards of the own school for every card used up */ | 'exhaustCard'
  /** single shots burst as well */ | 'gunSplash'
  | 'secondWind' | 'winHealPct' | 'winGold' | 'itemDraw'
  // --- for the bearer of a trait alone ---
  | 'selfBlock' | 'selfArmor' | 'selfHeal' | 'selfThorns' | 'selfTaunt' | 'selfEvade' | 'selfEvade3';
export type Mods = Partial<Record<LeaderMod, number>>;
export interface LeaderSkill { name: string; mods: Mods }
/** Works for the whole party while its bearer is standing. See data/growth.ts. */
export interface Trait { name: string; mods: Mods }
export interface GrowthDef {
  /** Maximum HP gained per level. */ hp: number;
  trait: Trait; /** the same trait, grown stronger */ up: Trait;
  /** Named warriors only: one of two is chosen. */ paths?: [Trait, Trait];
  /** What the technique gains: something more, or a lower price. */ rider: Effect | { mana: number };
  /** Named warriors only: the ability that defines them. */ peak?: Trait;
}

// ---------- static definitions ----------
export interface SpriteSpec {
  body: 'samurai' | 'robe' | 'ninja' | 'oni' | 'kappa' | 'fox' | 'skeleton' | 'tengu' | 'flame' | 'golem' | 'dragon' | 'tenma'
    | 'spider' | 'wall' | 'umbrella' | 'wheel' | 'wave' | 'centipede' | 'beast' | 'serpent' | 'lantern' | /** what is left of a skeleton for a while */ 'bones'
    /** those who live in the labyrinths; drawn in ui/deep-art.ts */
    | 'crab' | 'jelly' | 'octopus' | 'shellfish' | 'fish' | 'boat' | 'chest' | 'bell' | 'doll' | 'cart' | 'furnace' | 'hand' | 'coffin' | 'moth' | 'rat' | 'mermaid' | 'colossus' | 'pillar';
  main: string; sub: string; hair?: string; skin?: string;
  head?: 'crescent' | 'horns' | 'antlers' | 'sun' | 'plain' | 'jingasa' | 'topknot' | 'long' | 'pony' | 'cowl' | 'hood' | 'straw' | 'spike';
  weapon?: 'katana' | 'spear' | 'bow' | 'fan' | 'staff' | 'gun' | 'club' | 'naginata' | 'dual' | 'none';
  beard?: boolean; eyepatch?: boolean; faceless?: boolean;
  /** Signs of rank among creatures and soldiers of one kind: how many tails, what burns around them, a mark of the highest. */
  tails?: number; /** how many of its necks still carry a head */ heads?: number; aura?: string; crown?: boolean; /** what sort of beast */ kin?: 'wolf' | 'boar' | 'bear' | 'ape' | 'tanuki' | 'weasel';
  /** The dish of a kappa: full to the brim for those whose water halves a blow, dry once it is spilt. */ dish?: 'full' | 'dry'; /** rolls a snowball, of one of three sizes */ ball?: 1 | 2 | 3;
}
export interface WarriorDef {
  id: string; name: string; title: string; faction: FactionId; /** gold per turn */ salary: number; /** what a human of this standing would be paid: how much they count for in a battle nobody plays, and the price of a hire */ worth: number;
  /** Maximum HP at level 1. income: percent of a territory's income while they govern it (as its defender they earn nothing). */ hp: number; income: number;
  technique: Technique; leaderSkill: LeaderSkill;
  capturable: boolean; startLevel: number; /** Not in the world before a rival takes them into its service (ai.recruitFamed). */ famed?: boolean; sprite: SpriteSpec;
  /** Generic soldier used to fill an incomplete party; never part of a roster on its own. */
  mob?: 'human' | 'yokai' | 'heaven';
  /** Ordinary person: hired for gold if human (data/recruits.ts says when), met in stories if not. Named warriors must never have this: they are won by capture. */
  recruit?: boolean;
  /** Recruits only: serves this nation alone, so no other nation can hire them. */
  home?: MajorId;
  /** A spirit or creature: asks for hardly any salary. */
  yokai?: boolean;
}
/** What a place is like, apart from who holds it: it decides which people live there and can be hired (data/recruits.ts). A place can be several of them. */
export type Ground = 'town' | 'castle' | 'road' | 'waste' | 'wild' | 'water' | 'temple';
/** One condition for hiring somebody. `on`: places the player owns, each with all of these grounds. Either so many of them, or so many steps of development in them together; `places`: exactly these. */
export type Need = { on: Ground[]; count: number } | { on: Ground[]; built: number } | { places: string[] };
export interface RecruitRule { /** where such people come from: how the list is grouped */ from: Ground | 'start'; /** any one of these ways will do, and all of its conditions have to be met; none = from the beginning */ ways: Need[][] }
export interface CardDef {
  id: string; name: string; energy: number; mana: number; effect: Effect;
  /** legend: only the lord of a labyrinth gives one up. */ rarity: 'starter' | 'common' | 'uncommon' | 'rare' | 'legend' | 'curse' | 'status' | 'token';
  school: School; art: string;
  /** Rounds of ammunition it fires; 'all' = everything left, at least one. */ ammo?: number | 'all';
  /** A rider on the main effect, with the same target. */
  plus?: Effect;
  /** keep: stays in hand. once: leaves the deck for the rest of the battle when played. first: always in the opening hand. */
  keep?: boolean; once?: boolean; first?: boolean;
  /** HP paid by the leader; gold paid by the treasury. */
  blood?: number; gold?: number;
  /** Damage gained with every use in this battle; block gained with every turn it is kept. */
  grow?: number; keepGrow?: number;
  /** Costs 1 less for each attack card used, or card discarded, this turn. */
  cheaper?: 'attacks' | 'discarded';
  /** When this card fells an enemy: `back` returns it to the hand. */
  onKill?: Effect | 'back';
  onDiscard?: Effect; /** used up in whatever way: thrown into the fire or spent for good */ onBurn?: Effect; onDraw?: Effect; /** in hand as the turn ends */ onEnd?: Effect;
  /** Vanishes for the battle if still in hand as the turn ends. */
  fleeting?: boolean;
  unplayable?: boolean;
  /** While in hand: at most this many cards per turn, or HP lost by the leader for every card used. */
  limit?: number; toll?: number;
  /** Gold lost after every battle while in the deck. */
  tithe?: number;
  /** No one can take it out of the deck. */
  bound?: boolean;
}
/** The four nations' arts, the colourless cards all share, and the two kinds of harmful cards. */
export type School = 'sword' | 'ninja' | 'magic' | 'gun' | 'free' | 'status' | 'curse';
// ---------- how enemies behave ----------
export interface Move {
  name: string; icon: 'attack' | 'guard' | 'buff' | 'debuff'; effects: Effect[];
  /** Stopped by 封印. */ special?: boolean; /** Goes for the warrior with the least HP. */ hunt?: boolean; /** Goes for whoever a companion is about to trip. */ follow?: boolean;
}
export type PassiveId =
  | 'steal' | 'explode' | 'revive' | 'shun' | 'shell' | 'guardian' | 'avenge' | 'ritual' | 'pack' | 'thorns' | 'evade' | 'venom' | 'cutting'
  /** counter: strikes back at every third attack card of a turn. cap: no blow does more than this. tempo: grows with every card after the fifth
   * of a turn. regrow: heals every round. resist: poison, bleeding and doom take only half. manabite: its wounds drain mana. battery: guns
   * fire at the whole party every round. clock: counts the cards used, over the turns, and ends the turn whenever so many have been. beat:
   * every card used costs the whole party HP. The last two, with counter, cap and tempo, are what the game sets against endless turns:
   * nothing limits those by rule. */
  | 'counter' | 'cap' | 'tempo' | 'regrow' | 'resist' | 'manabite' | 'battery' | 'clock' | 'beat'
  /** Postures: something the player can break by the way they play, not by damage alone. dish: water that halves every blow until it spills, by
   * one blow of at least this much or because the player let a turn pass without striking anybody. kindle: whoever stands right beside it
   * burns for this much when it falls. loner: leaves as soon as nobody of its side is left. */
  /** bones: falls into a heap that gets up again after two rounds, with this percent of its HP and half as much every time after; the battle is
   * won once nobody stands. swell: rolls a snowball whose size is the place in its pattern; with this chance in percent
   * a push makes it as big as it gets. web: this many cards in hand are tied up every turn; an attack card cuts one thread. veil: its next move is not
   * shown, but the order of its moves never changes. */
  /** heads: so many at full health, and one less for every such share of its HP that is lost, never to grow back; it bites once with each. grip:
   * holds so many of the party in its hands; whoever is held has no unique technique until they shake it off, for energy, or it falls. march:
   * for so many rounds the whole side only walks past, and a tail or three more light up every round, unless somebody lays hands on them. */
  | 'dish' | 'kindle' | 'loner' | 'bones' | 'swell' | 'web' | 'veil' | 'heads' | 'grip' | 'march';
export interface FoeDef { moves: Move[]; pattern: number[]; passive?: Partial<Record<PassiveId, number>>; tip: string;
  /** The pattern is everything it does; warriors without this also use their unique technique every few turns. */
  own?: boolean;
  /** What a trait is called when the usual name does not suit its bearer. */
  calls?: Partial<Record<PassiveId, string>>;
  /** Later forms of a great foe, in order. Which of them are known depends on the stage of the campaign. */ phases?: PhaseDef[] }
/** From `at` percent of its HP on it fights another way. The blow that brings it there stops at that point. */
export interface PhaseDef { at: number; /** known from this stage on */ stage: Stage; name: string; tip: string; enter: Effect[]; moves: Move[]; pattern: number[]; passive?: FoeDef['passive'] }
/** The four stages of a campaign; see data/campaign.ts. */
export type Stage = 1 | 2 | 3 | 4;
/** Who stands on the other side: one, two or three. The first leads. */
export type Party = [string, ...string[]];
export interface EncounterDef { id: string; name: string; foes: Party; tier: Stage; terrain: Terrain[]; tip: string; /** what this group becomes as the campaign goes on */ grows?: string }
/** Campaign-long treasures. */
export type RelicPerk = 'incomePct' | 'salaryPct' | 'discountPct' | 'extraChoice' | 'restPct' | 'winGold' | 'recruitPct' | 'deathPct' | 'removalFlat' | 'itemSlots';
/** common/uncommon/rare: found and sold. shop: sold only. treasure: offered for a rival capital, each with a price. unique: one story each. depth: the hoard of a labyrinth's lord. */
export type RelicRarity = 'common' | 'uncommon' | 'rare' | 'shop' | 'treasure' | 'unique' | 'depth';
export type RelicIcon = 'charm' | 'box' | 'mask' | 'sword' | 'armor' | 'bag' | 'jewel' | 'feather' | 'fan' | 'mirror' | 'banner' | 'scroll' | 'drum' | 'cup' | 'scale'
  | 'bell' | 'lantern' | 'coin' | 'statue' | 'gourd' | 'beads' | 'dice' | 'comb' | 'helmet' | 'wheel' | 'arrow' | 'stone' | 'flute' | 'branch' | 'brand';
export interface RelicDef {
  id: string; name: string; rarity: RelicRarity; icon: RelicIcon; tint: string;
  mods?: Mods; perks?: Partial<Record<RelicPerk, number>>;
  /** Only turns up for this nation, whose cards it feeds. */
  home?: MajorId;
}

// ---------- consumable items; see data/items.ts ----------
export type ItemKind = 'mend' | 'fire' | 'ninja' | 'charm' | 'war' | 'book' | 'spirit';
export interface ItemDef {
  id: string; name: string; kind: ItemKind; rarity: 'common' | 'uncommon' | 'rare'; effects: Effect[];
  /** Only turns up for this nation, whose cards it works with. */ home?: MajorId;
}

// ---------- stories tied to one place ----------
export type SiteFx =
  | { t: 'gold'; n: number }
  | { t: 'pick'; pool: 'any' | 'rare' | 'free' } // choose one of three cards; free: colourless ones
  | { t: 'gain'; id: string }                  // a specific card; 'curse' = any curse
  | { t: 'remove' } | { t: 'swap'; pool: 'any' | 'rare' }
  | { t: 'relic'; id: string }                 // a relic id or a rarity
  | { t: 'item'; id: string }                  // an item id or a rarity; 'any' = whatever turns up
  /** The stationed warrior, or everyone. In a labyrinth: whoever walks ahead, the whole party (`all`), or anyone of it (`any`). */
  | { t: 'heal'; pct: number; all: boolean; any?: boolean } | { t: 'hurt'; pct: number; all: boolean; any?: boolean }
  | { t: 'offer' }                             // an item of the player's choice is given away
  | { t: 'lose'; n: number }                   // items lost at random
  | { t: 'dungeon' }                           // the way down lies open
  | { t: 'join'; id: string }                  // an ordinary person joins for free
  | { t: 'exp'; n: number; all: boolean }      // the stationed warrior, or everyone
  | { t: 'omen'; name: string; battles: number; mods: Mods }
  | { t: 'fight'; foes: Party; tier: number; win: SiteFx[]; lose: SiteFx[] };
export interface SiteOutcome { weight?: number; text: string; fx: SiteFx[]; goto?: string }
export interface SiteOption { label: string; cost?: number; outcomes: SiteOutcome[];
  /** In a labyrinth nobody knows how things will end: only this is told beforehand. */ hint?: string; /** cannot be chosen without */ needs?: 'item' }
/** A story: who tells it, and where each choice leads. */
export interface TaleDef { title: string; who: string; nodes: Record<string, { text: string; options: SiteOption[] }> & { start: { text: string; options: SiteOption[] } } }
export interface SiteEventDef extends TaleDef { site: string }

// ---------- labyrinths ----------
/** What one step into the dark may bring. */
export type StepKind = 'stairs' | 'enemy' | 'chest' | 'trap' | 'event';
export interface DungeonPack { name: string; foes: Party; /** first and last floor */ floors: [number, number]; tip: string }
export interface DungeonDef {
  site: string; name: string; /** one line under the name */ motto: string; terrain: Terrain; tint: string;
  /** What each of the five floors is called and looks like. */ floors: Array<{ name: string; text: string }>;
  /** The second story of the castle, which reveals the way down. */ door: TaleDef;
  /** Said while walking on. */ steps: string[]; /** what the stairs look like here */ stairs: string;
  packs: DungeonPack[]; /** what hides in the chests; the chest itself comes first */ mimic: { foes: [string, string, string]; text: string }; chest: string;
  traps: Record<string, TaleDef>; events: Record<string, TaleDef>;
  boss: { foes: [string, string, string]; title: string; gate: string; intro: string; fall: string };
  /** The two halves of the hoard: one relic, or one of three cards. */ relic: string; card: string;
}
/** An encounter that is not settled yet. It waits, also when the party was beaten back. */
export type DungeonOpen =
  | { kind: 'enemy'; pack: number }
  /** mimic: decided when the lid is touched. loot: decided when it is open. */ | { kind: 'chest'; mimic?: boolean; beaten?: boolean; loot?: DungeonLoot }
  | { kind: 'trap' | 'event'; id: string };
export interface DungeonLoot { item: string | null; relic: string | null; cards: string[] }
/** Everything a labyrinth remembers for the rest of the campaign. */
export interface DungeonState {
  /** chance that the next turn betrays the way down; it grows while someone is stationed there */ hunch: number;
  /** the stationed warrior has noticed something */ noticed: boolean; found: boolean; /** the turn in which an attack broke it open: a descent is then part of that action; otherwise 0 */ door: number;
  /** The floor being explored; 0 = the entrance. stairs: its staircase has been found. steps: what else has been met on it, two at most. */ floor: number; stairs: boolean; steps: number;
  /** The unsettled encounter of this floor. */ open: DungeonOpen | null;
  /** What has been met, in order. */ trail: Array<{ floor: number; kind: StepKind }>;
  packs: number[]; events: string[]; traps: string[]; chests: number; wins: number; falls: number;
  bossDown: boolean; /** the hoard has been taken: nothing is left here */ rewarded: boolean;
}
/** A party on its way through a labyrinth. */
export interface DungeonRun {
  site: string; party: string[];
  /** gate: at a staircase or the entrance. walk: on a floor. foe, chest, loot, boss, spoils: something wants an answer. out: back above ground. (Traps and events use GameState.event.) */
  stage: 'gate' | 'walk' | 'foe' | 'chest' | 'loot' | 'boss' | 'spoils' | 'out';
  /** what the last step brought */ last: StepKind | null; beaten: boolean; spoils: DungeonLoot | null;
  /** taken home on this visit */ haul: Array<{ kind: 'card' | 'relic' | 'item'; id: string }>; from: number;
}

export interface FactionDef { id: FactionId; name: string; short: string; color: string; dark: string; capital: string | null; intro: string }
export interface TerritoryDef {
  id: string; name: string; owner: FactionId; capital: boolean; income: number; terrain: Terrain;
  /** circle = one of the round spaces painted on the map; castle = a castle on the road network. */
  kind: 'circle' | 'castle' | 'landmark'; guard: string; grounds: Ground[];
  /** Landmarks only: applies to every battle of the player or rival that holds it. */
  bonus?: Mods;
  adjacent: string[]; x: number; y: number;
}

// ---------- battle ----------
export type Side = 'ally' | 'enemy';
export interface Intent { type: 'technique' | 'capture' | 'move' | 'leave' | /** walks past without a blow (passive march) */ 'pass'; move?: number; target?: number }
export interface Unit {
  index: number; side: Side; warriorId: string | null; defId: string; name: string; level: number;
  maxHp: number; hp: number; block: number; leader: boolean;
  /** Summed traits; empty for enemies, who have their own habits (data/foes.ts). */ mods: Mods; path?: number;
  capturable: boolean; status: Record<StatusId, number>; state: 'up' | 'down' | 'captured'; intent: Intent | null; charge: number;
  /** Enemies: position in their pattern, damage gained per blow during the battle, stolen gold. */
  step: number; grow: number; stolen: number; revived?: boolean; fled?: boolean; /** the water in its dish has spilled (passive dish) */ dry?: boolean; /** a heap of bones: rounds until it gets up, and how often it has done so (passive bones) */ bones?: number; risen?: number; /** one of the player's people has used their technique: it works once in a battle */ techUsed?: boolean; /** cards counted towards the next ring of the bell (passive clock) */ tally?: number; /** great foes: the round they last lost to a stun */ dazed?: number;
  /** Heads it had when last counted (passive heads); rounds it still walks past, and the tails it shows (passive march). */ heads?: number; march?: number; tails?: number;
  /** One of the party: the foe who holds them fast (passive grip). */ held?: number;
  /** How they fell or were captured. */ end?: Fate;
  /** Which later form it has taken; 0 = none. */ phase?: number; /** how many it knows, where that is not for the stage of the campaign to say */ forms?: number;
}
/** What struck somebody down: a word for it, the card if it was one, and who did it. */
export interface Fate { how: string; card?: string; /** index in the battle, and who stood there */ by?: number; whose?: string }
export interface HandCard { uid: number; id: string; /** damage or block gained in this battle */ bonus?: number; /** price for this turn only */ cost?: number; /** price for the rest of the battle */ price?: number; /** made dearer for this turn */ tax?: number; /** tied up by a spider until an attack card cuts the thread, or the turn is over */ web?: boolean }
/** A card waits for the player to pick cards. `rest` still has to happen afterwards. */
export interface Choice {
  act: 'toss' | 'burn' | 'fetch' | 'copy' | 'scry' | 'discover' | 'hone' | 'awaken'; from: Pile | 'offer'; uids: number[]; offer: HandCard[];
  min: number; max: number; /** copies taken, or strength gained */ value: number; free?: boolean; turnInto?: string; /** the pile keeps its order */ top?: boolean;
}
/** The card being resolved: what of it is still to happen once a choice has been made. */
export interface Playing { used: HandCard; from: number; target: number | null; queue: Array<{ effect: Effect; times: number }>; felled: number; /** counts double */ crit?: boolean }
/** The item being used, like Playing for cards. */
export interface Using { id: string; target: number | null; queue: Effect[] }
export interface BattleState {
  /** The belt: consumable items at hand, apart from all cards. */ items: string[]; using: Using | null;
  /** So many of the next cards that cost energy cost none. */ freeCards: number;
  /** Summed landmark bonuses of each side. */
  land: Record<Side, Mods>;
  kind: 'offense' | 'defense' | 'event' | 'dungeon' | 'boss'; attacker: FactionId | 'heaven'; defender: FactionId | 'heaven';
  territory: string | null; terrain: Terrain; turn: number; phase: 'player' | 'won' | 'lost';
  energy: number; energyPerTurn: number; mana: number; manaRegen: number; drawPerTurn: number;
  draw: HandCard[]; hand: HandCard[]; discard: HandCard[]; exhausted: HandCard[]; units: Unit[]; captureUsed: boolean;
  uid: number; stances: Mods; /** 防壁 the enemies have from a rest: gone when the first exchange is over, whatever else lets them keep theirs */ ward?: number;
  /** Fills with every attack card; at ten the next one counts double. */ crit: number;
  /** Which nation's cards this side draws on. */
  school: School; kenki: number; shiki: Shiki[];
  /** Rounds at hand, loose powder for the next shot, and cannons that will go off by themselves. */ ammo: number; powder: number; cannons: Array<{ value: number; turns: number }>;
  /** Stage of the campaign: how much of their art the enemies command. */ stage: Stage; /** Enemies who wait behind the three: one steps into every place that falls vacant, and all of them have to be beaten. */ reserve?: Array<{ defId: string; level: number; hp?: number }>; /** Those whose places were taken by others; they still count when the battle is over. */ fallen: Unit[];
  echo: Record<'any' | 'attack' | 'skill', number>; freeTech: number; choice: Choice | null; playing: Playing | null;
  /** Gold at hand when the battle began, and what was won or spent since. */
  purse: number; gold: number; goldScale: number;
  /** Curses laid on the player for good during this battle. */
  afflicted: string[];
  /** attacks and flags count within one turn; cards and firstAttack for the whole battle. */
  count: { attacks: number; /** cards that are no attack, and cards of 2 energy or more, used this turn */ skills: number; bigs: number; cards: number; turnCards: number; discarded: number; /** rounds fired in this battle */ shots: number; /** the empty gun has reloaded itself this turn */ reloaded: boolean; /** did the enemies' last turn draw blood */ wounded: boolean; /** whether the player has aimed a blow at anybody this turn */ struck?: boolean; firstAttack: boolean; emptied: boolean; shuffled: boolean; tenth: boolean; secondWind: number };
  next: { energy: number; draw: number; block: number; mana: number; tax: number; /** cards a spider will tie up besides those it always does */ web?: number };
}
export interface UnitSnap { dry?: boolean; bones?: number; ball?: number; /** heads or tails */ parts?: number; held?: boolean; /** who stands there: a fallen enemy can be replaced in the course of a turn */ defId: string; maxHp: number; hp: number; block: number; state: Unit['state']; status: Record<StatusId, number> }
export type BattleEventType =
  | 'attack' | 'technique' | 'beat' | 'dodge' | 'block' | 'heal' | 'status' | 'poison' | 'curse' | 'down' | 'stunned' | 'guard'
  | 'trap' | 'shiki' | 'kenki' | 'crit' | 'dice' | 'gold'
  | 'load' | 'cannon' | 'phase' | 'call' | 'lop' | 'grasp' | 'free' | 'march'
  | 'doom' | 'revive' | 'flee' | 'spill' | 'swell' | 'web' | 'grow' | 'explode' | 'steal' | 'drain' | 'litter' | 'stance'
  | 'captureOk' | 'captureFail' | 'turn' | 'card' | 'item' | 'draw' | 'end' | 'resource';
export interface BattleEvent {
  type: BattleEventType; from?: number; to?: number; amount?: number; crit?: boolean; blocked?: number; text?: string;
  snap: UnitSnap[];
}

// ---------- strategic state ----------
/**
 * What a warrior is at their territory for: to fight for it, or to govern it. The third state, undeployed, is having no territory at all;
 * strategy.ts tells the three apart in deploymentOf and moves people only through place(), which never touches their HP.
 */
export type Role = 'defense' | 'admin' | /** Beside the guard of a place that is not the player's: see strategy.escortsOf. */ 'escort';
export interface WarriorState {
  id: string; defId: string; faction: FactionId; homeFaction: FactionId; level: number; exp: number;
  /** Which of the two paths was taken at the fork; see data/growth.ts. */ path?: number;
  /** Current HP on the scale of the warrior's own maximum. Carried from battle to battle; see maxHpOf. */
  hp: number;
  /** captured = alive but serving the faction that captured them. ronin = a named warrior wandering without a lord. away = a rival's general who has not taken the field yet.
   * held = would join the player, who has no place left for them: taken in as soon as somebody has been let go. */
  status: 'alive' | 'captured' | 'dead' | 'ronin' | 'away' | 'held'; territory: string | null; role: Role;
  /** Neutral groups: which encounter they fight as (see data/encounters.ts). */
  band?: string;
  /** Neutral groups on the road: the leader whom an escort follows until they settle again. */ lead?: string;
  /** Marked by the player: always at the head of every list. */ star?: boolean;
}
/** What one of the player's people has done: battles won, enemies struck down, turns of administration. */
export interface Deed { wins: number; felled: number; govern: number }
/** One event worth telling at the end (engine/annals.ts). People are given as defId, places as territory id. Turn 0: nobody remembers when. */
export type Annal = { turn: number } & (
  | { k: 'seat'; of: MajorId; at: string; by?: string[]; lord?: string; end?: Fate }
  | { k: 'ruin'; of: MajorId; by: FactionId }
  | { k: 'fell'; who: string; at: string | null; by?: string; deep?: boolean }
  | { k: 'join' | 'lost'; who: string; at: string | null }
  | { k: 'star' | 'out' | 'deep'; at: string }
  | { k: 'unite' }
  | { k: 'rank'; n: number; won: boolean; by: string[]; end?: Fate }
  | { k: 'dark'; places: string[] });
export type Phase =
  | 'player' | 'event' | 'dungeon' | 'shop' | 'ai' | 'defenseSelect' | 'battle' | 'result' | 'bossSelect' | 'victory' | 'gameover';
export interface BattleResult {
  /** False when land changed hands without a battle. */
  fought: boolean;
  won: boolean; kind: BattleState['kind']; territory: string | null; ownerChanged: boolean; attacker: BattleState['attacker'];
  exp: Array<{ warriorId: string; gained: number; levels: number; level: number; /** extra share for those who lag behind, in percent */ catchUp: number }>;
  dead: string[]; /** enemies of name who were struck down */ felled?: string[]; captured: string[]; lostCaptured: string[]; eliminated: FactionId | null; capitalBonus: boolean;
  /** The player's administrators at a place that fell: they did not fight, but share its fate. Whoever is neither in `dead` nor in `lostCaptured` got away. */
  admins: string[];
  cards: string[];
  /** Curses that will stay in the deck. */
  curses: string[];
  /** People who can be hired now and could not before this land was taken. */ hands: string[];
  /** Relics offered: one is a gift, several are a choice. */
  relics: string[]; gold: number; /** consumable items found */ items: string[];
  /** A star of ill omen was put out with this. */ star?: boolean;
  /** The last battle: HP the leader on the other side came out with. */ left?: number;
  /** Enemies who left a won battle without having been beaten: experience and money are the less for it, the cards are not. */ fled?: number;
}
/** A place's story in progress. `todo` holds consequences that still have to be applied, in order. */
export interface SiteVisit {
  /** tale: a story of a labyrinth, or the one that reveals it (data/dungeons.ts); without it, the first story of the place. */
  site: string; tale?: string; node: string; stage: 'choose' | 'pick' | 'remove' | 'swap' | 'offer' | 'party' | 'end';
  text: string; notes: Array<{ text: string; good: boolean }>; todo: SiteFx[]; cards: string[];
}
export interface ShopItem { id: string; base: number; sold: boolean; sale: boolean }
export interface ShopState { cards: ShopItem[]; /** colourless cards */ free: ShopItem[]; relics: ShopItem[]; /** consumables */ items: ShopItem[]; removed: boolean; next: Phase }
/** A star of ill omen: where and when it fell, and when the player put it out (engine/stars.ts). */
export interface Star { site: string; turn: number; out?: number }
/** What the player still has to be told about the world. */
export type News = { kind: 'star'; of: string } | { kind: 'unite' };
/** The last battle (engine/finale.ts). It is saved between its three battles like everything else. */
export interface Finale {
  /** Who fights which battle; null while the player is still setting up. */ teams: [string[], string[], string[]] | null;
  /** the battle that comes next */ at: 0 | 1 | 2; /** the first two, once they are won: that lasts */ beaten: [boolean, boolean];
  /** Generals who won theirs and now stand behind the lord of the heavens, as they came out of it. */ joined: Array<{ defId: string; hp: number }>;
  tries: number; /** how often the dark has come over the land, and what it has swallowed */ nights: number; swallowed: string[];
}
export interface Omen { name: string; battles: number; mods: Mods }
export interface LogEntry { turn: number; text: string; faction?: FactionId; important?: boolean }
export interface GameState {
  version: number; rng: number; turn: number; phase: Phase; player: MajorId; money: number;
  owner: Record<string, FactionId>;
  stars: Star[]; news: News[]; /** from the fall of the last rival on */ finale: Finale | null; /** the last rival has fallen, and the player unites the rest of the country before calling the lord of the heavens (engine/finale.ts) */ uniting: boolean;
  eliminated: FactionId[]; warriors: Record<string, WarriorState>; nextId: number;
  /** The same number for the whole campaign, to tell its scroll from others. */ born: number;
  /** by defId */ deeds: Record<string, Deed>; annals: Annal[];
  deck: string[]; /** what can still be done on the map this turn; see maxActions */ actions: number; conqueredCapitals: string[];
  /** How far the player has built up a territory; whoever takes it from them destroys one step. */ built: Record<string, number>;
  /** Turns that administrators have worked there towards the next step. They stay when the administrator goes. */ works: Record<string, number>;
  queue: FactionId[]; battle: BattleState | null; pending: { attacker: FactionId; territory: string; party: string[]; /** 防壁 a rested rival brings along; see `rested` */ ward?: number } | null;
  result: BattleResult | null; event: SiteVisit | null; shop: ShopState | null;
  relics: string[]; omens: Omen[];
  /** Consumable items carried, apart from the deck. More than fit on the belt only until the player has chosen what to leave behind. */
  items: string[]; /** chance to find one after the next victory */ itemLuck: number;
  /** How far the world has come, whoever has fallen: it only rises (data/campaign.ts). stageSeen: the last stage told to the player. */
  progress: number; stageSeen: Stage;
  /** Rivals: rounds since each last marched, and how often the player's land was attacked in this round. */
  idle: Partial<Record<MajorId, number>>; sieges: number; /** rounds the player's guarded places are still left alone by them */ respite: number; /** the rival that has already taken vacant land in its turn */ settled: MajorId | null;
  /** Rivals that rested in their last turn and have to attack in the next. 'ready': the 防壁 they have gathered is still there; 'spent': a battle has used it (engine/ai.ts). */
  rested: Partial<Record<MajorId, 'ready' | 'spent'>>;
  /** Levels gained by the player's warriors that have not been shown yet. */
  promotions: Array<{ warriorId: string; from: number; to: number }>;
  /** Warriors of the player who have not been paid this turn and refuse to march. */ unpaid: string[];
  /** Named warriors the player has let go, with the turn it happened: they may turn up among the enemies one day (strategy.returnExiles). */
  exiles: Record<string, number>;
  /** Castles and landmarks whose treasury has been opened. */
  looted: string[];
  /** noticed = a stationed warrior is signalling; done = the story has happened and never returns. */
  sites: { noticed: string[]; done: string[] };
  /** The labyrinths under four castles, and the party that is inside one right now. */
  dungeons: Record<string, DungeonState>; dungeon: DungeonRun | null;
  /** wins since the merchant last came, and how many cards they have removed (each removal costs more). */
  merchant: { wins: number; removals: number }; economy: { income: number; salary: number } | null; log: LogEntry[];
}
