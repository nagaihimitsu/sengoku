import type { MajorId } from '../engine/types';
import { CAPITAL_BONUS } from './factions';

/**
 * Game balance.
 * CONFIRMED  = fixed by the design specification; do not change without a design decision.
 * PROVISIONAL = placeholder so the prototype is playable; expected to be tuned or replaced.
 */
export const CONFIRMED = {
  partySize: 3,
  energy: 3, draw: 5,
  manaStart: 100, manaMax: 100, manaRegen: 50,
  captureHp: 10,
  /** Everyone who serves the player counts, hired, captured or born into it. */ maxWarriors: 30,
  /** Who can govern one territory. */ adminSeats: 1,
  /** What can be done on the map in one turn (marching out, a place's story or labyrinth), and what every rival capital taken adds. */
  actions: 2, actionsPerCapital: 1,

  /** Labyrinths: five floors, a party of exactly three, what a step brings (in percent), how much else can come before the stairs, and how many chests bite. */
  dungeonFloors: 5, dungeonParty: 3, stepOdds: { stairs: 40, enemy: 30, chest: 10, trap: 10, event: 10 }, stepsBeforeStairs: 2, mimicChance: 0.5,
} as const;

export const PROVISIONAL = {
  startMoney: 3000,
  handLimit: 10,
  shikiSlots: 3,              // familiars that can serve at the same time
  gougeMax: 60,               // 下剋上 never takes more than this
  ammoMax: 6, startAmmo: 3, ammoPerTurn: 1, // black nation: rounds that can be carried, at hand when a battle begins, and loaded by themselves each turn
  cannonSlots: 4,             // cannons that can stand ready at the same time
  tempoFrom: 5,               // enemies with 見切り grow with every card after this many in a turn
  gripCost: 1,                // がしゃどくろ: energy it takes to shake off the hand that holds somebody
  marchTails: 3,              // 天狐: tails it shows at first, and how many more light up for every round its procession walks past
  bonesRest: 2,               // 骨の山: rounds a heap of bones lies there before it gets up
  clockGrow: 3,               // 刻限: what every ring of the bell adds to each blow of whoever tolls it

  // --- combat: a card deals the damage written on it; everything else that counts is a visible amount or one of these ---
  powerMultiplier: 1.3, weakMultiplier: 0.75, vulnMultiplier: 1.4,
  blockMost: 999, // block that never goes and is doubled again and again would outgrow the screen
  critFull: 10, critMultiplier: 2,   // 会心: the gauge fills with attack cards and doubles the next one
  foeBlowPerLevel: 0.04,      // enemies strike this much harder per level above the first; the announced number includes it
  foeHpPerLevel: 2,           // maximum HP gained per level by those who are nobody's warrior
  furyFrom: 9, furyStep: 2,   // from this round on every enemy blow gains this much each round, so battles end
  enemyHpMultiplier: 1.85,    // enemy side only, on top of the warrior's own HP
  salaryScale: 1.5,
  yokaiSalaryPct: 15,         // spirits ask for this share of what a human of the same standing is paid
  enemyTechniqueEvery: 4,     // enemy warriors use their unique technique every N turns; the player's people have theirs once in a battle
  enemyCaptureChance: 0.35,   // chance an enemy tries to capture an ally at 10 HP or lower

  // --- progression (abilities per level: growth.ts) ---
  expWin: 60, expLoss: 25, expPerEnemyLevel: 5, leaderExpMultiplier: 1.2,
  expBase: 90, expStep: 35,
  catchUpPct: 20, catchUpMax: 100,   // extra experience per level below the best warrior of the same nation

  // --- wounds: HP carries over from battle to battle, for every faction ---
  deepWound: 0.4,             // below this share of HP a warrior counts as nursing wounds; still free to fight, but warned about
  recoveryPct: 20,            // share of maximum HP regained at the end of each full turn
  idleRecoveryPct: [50, 100], // the same for the player's people when one action was left unspent, or two and more

  // --- death / capture consequences (undecided in the design) ---
  deathChance: 0.12,          // a warrior reduced to 0 HP dies with this chance, otherwise survives with 1 HP

  // --- the other nations and the independent groups (engine/ai.ts); what depends on the stage of the campaign is in data/campaign.ts ---
  graceTurns: 1,              // nobody marches during the first N rounds
  fieldArmy: 4,               // people a rival wants for marching, apart from the garrisons, which every place raises for itself
  emergencyLevy: 2,           // extra soldiers a round for a rival that has hardly anyone left to march
  renewPerTurn: 2,            // soldiers of a lower stage replaced per round
  fitToMarch: 0.5,            // share of HP needed to be sent out
  aiMinWinChance: 0.5, aiMinWinFloor: 0.25, idleDares: 0.08, // a rival marches at this chance to win, and at less the longer it has sat still
  idleMax: 3,                 // after this many quiet rounds a rival marches whatever its mood
  winOverChance: 0.2,         // a general in a place attacked by a rival goes over to it, whatever becomes of the battle
  restBlock: 20,              // 防壁 for each of a rested rival in its next battle, for the first exchange only
  aiCapitalWinChance: 0.45,   // but never on the player's capital with less than this
  raidMinWinChance: 0.25,     // independent groups bother nations other than the player only with this chance to win
  bandOdds: [0.25, 0.5, 0.25], // how often a place is held by an easy, a usual and a hard group of those that live there (homes.ts)
  growChance: 0.3,            // per round: a group of a lower stage grows into its elder form
  landPerSiege: 8,            // for so many places the player holds, the rivals together may attack one more of them in a round
  // --- stars of ill omen, and the last battle (engine/stars.ts, engine/finale.ts) ---
  starSpread: 3,              // a star falls on one of so many places nearest to the player's land; the first on one fewer
  starBulk: 0.15,             // HP the lord of the heavens gains for every star that still burns
  finaleLevel: 6, finaleHp: 0.7, // who counts as ready for the last battle, in the warning before the last seat
  finaleAgainst: { red: 1.05, blue: 1.3, yellow: 1, black: 0.8 } as Partial<Record<MajorId, number>>, // HP of everybody in the last battle, by the nation of the player
  darkFirst: 3, darkGrowth: 2, // places the dark swallows the first time, and how many times as many each time after

  yieldOdds: 1.5, yieldLand: 8, // a nameless group on open ground gives up its place to a party this many times as strong; one group a turn for every so many places the player's nation holds
  resettleChance: 0.3,        // per round: a new group moves into land nobody has claimed
  remoteFrom: 5,              // road steps from every great castle: groups there are one stage ahead from the second stage on
  autoBattleExponent: 4,      // higher = fewer upsets when nations fight each other
  oldSaveProgress: 12,        // campaigns from before the stages existed start no further than this

  garrisonLag: 0,             // the two beside the guard of a place that is not the player's are this many levels below them; not at the seat of a nation
  homeBlock: 12,              // block for each of the player's defenders at the start: they know the ground
  adminBlock: 5, adminBlockPerLevel: 0.3, // block the administrator adds for every defender there: the first x their talent (WarriorDef.income, 1 = 100%), and more with every level

  // --- building up a territory: whoever governs it does so by themselves, turn after turn. No action, no gold, no button ---
  buildTurns: [3, 3, 3],      // turns of administration that each step takes. As many steps as there are numbers
  buildIncome: 200, buildBlock: 4, // income before the guard's share is counted, and block for every defender there, per step

  // --- labyrinths ---
  signChance: 0.3, signStep: 0.15, // chance a turn that the way down is noticed after the first story, and what every further turn adds
  dungeonFoeLevel: 4, dungeonFoeDepth: 1.4, dungeonFoeLevelPer: 6, dungeonLordLevel: 0, // level = first + second x floor + progress of the campaign / third
  dungeonHealChance: 0.45, dungeonItemChance: 0.2, // after a victory: something that heals, or else anything (above ground: see itemChance)

  // --- gold: prices and rewards grow with every rival capital taken, as income does ---
  priceGrowthPerCapital: 1.25,

  // --- stories tied to a place ---
  siteFoeLevel: 5, siteFoeLevelPer: 4, // level of the foes in a story, and progress of the campaign for one more

  // --- travelling merchant ---
  merchantFirst: 0.3,         // chance after the first win; also the chance two wins after a visit
  merchantStep: 0.2,          // added for each further win without a visit; never twice in a row
  shopCards: { common: 3, uncommon: 2, rare: 1 }, // of the player's nation
  shopFree: { uncommon: 2, rare: 1 },             // colourless, on a shelf of their own
  cardPrice: { common: 450, uncommon: 750, rare: 1200 }, freePrice: { uncommon: 900, rare: 1500 }, relicPrice: { common: 1400, uncommon: 1900, rare: 2600, shop: 1700 },
  priceSpread: 0.12, saleFactor: 0.5,
  removalPrice: 500, removalStep: 250,
  minDeck: 5,                 // cards cannot be removed below this size

  // --- recruiting ordinary people: price = what they are worth at the level they join with ---
  recruitBase: 250, recruitPerSalary: 3.4, recruitPerLevel: 0.12, recruitPerIncome: 3, recruitIncomeFrom: 60,
  recruitGrowthPerCapital: 0.5,

  // --- named warriors without a lord ---
  wandererChance: 0.35,       // per turn and warrior: takes over a neutral space, where they can be captured
  exileRest: 4, exileChance: 0.04, // those the player let go: turns they keep out of sight, then the chance per turn and stage of the campaign that they come back as an enemy
  cardChance: { rare: 0.12, uncommon: 0.38 },          // the rest is common
  freeRare: 0.3,              // colourless cards are uncommon or rare
  // --- spoils ---
  treasureChoices: 3,         // offered for each rival capital; one may be taken
  // --- consumable items (their effects: items.ts) ---
  itemSlots: 3,               // how many fit on the belt
  startItems: ['kizugusuri'],
  itemChance: 0.4, itemChanceStep: 0.1, // after a victory; less after a find, more after none
  itemOdds: { rare: 0.1, uncommon: 0.32 }, // the rest is common
  scavengeChance: 0.25,       // when vacant land is taken without a fight
  shopItems: 3, itemPrice: { common: 300, uncommon: 450, rare: 700 },
  maxLog: 80,
};

export interface CapitalParams { energy: number; draw: number; manaRegen: number }
/** What the player has to work with each turn, given the nations whose capitals have been taken. Gifts that are not numbers of these three are modifiers; see strategy.playerMods. */
export function capitalParams(taken: MajorId[] = []): CapitalParams {
  const c = CONFIRMED, sum = (k: 'energy' | 'draw' | 'mana') => taken.reduce((n, f) => n + (CAPITAL_BONUS[f][k] ?? 0), 0);
  return { energy: c.energy + sum('energy'), draw: c.draw + sum('draw'), manaRegen: c.manaRegen + sum('mana') };
}
export const expToNext = (level: number) => PROVISIONAL.expBase + PROVISIONAL.expStep * (level - 1);
