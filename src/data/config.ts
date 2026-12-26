/**
 * Game balance.
 * CONFIRMED  = fixed by the design specification; do not change without a design decision.
 * PROVISIONAL = placeholder so the prototype is playable; expected to be tuned or replaced.
 */
export const CONFIRMED = {
  partySize: 3,
  energy: 3, energyPerCapital: 1,
  draw: 5, drawPerCapital: 1,
  manaStart: 100, manaMax: 100, manaRegen: 50, manaRegenPerCapital: 25,
  captureHp: 10,
  cardsPerTurn: 1, attacksPerTurn: 1,
} as const;

export const PROVISIONAL = {
  startMoney: 3000,
  /** Processing order of the two per-turn money steps is undecided. */
  economyOrder: 'incomeFirst' as 'incomeFirst' | 'salaryFirst',
  handLimit: 10,
  shikiSlots: 3,              // familiars that can serve at the same time
  gougeMax: 80,               // 下剋上 never takes more than this

  // --- combat: a card deals the damage written on it; everything else that counts is a visible amount or one of these ---
  powerMultiplier: 1.3, weakMultiplier: 0.75, vulnMultiplier: 1.4,
  critFull: 10, critMultiplier: 2,   // 会心: the gauge fills with attack cards and doubles the next one
  foeBlowPerLevel: 0.05,      // enemies strike this much harder per level above the first; the announced number includes it
  foeHpPerLevel: 2,           // maximum HP gained per level by those who are nobody's warrior
  furyFrom: 9, furyStep: 2,   // from this round on every enemy blow gains this much each round, so battles end
  enemyHpMultiplier: 2.2,     // enemy side only, on top of the warrior's own HP
  salaryScale: 1.5,
  enemyTechniqueEvery: 3,     // enemy warriors use their unique technique every N turns
  captureAttemptsPerTurn: 1,
  enemyCaptureChance: 0.35,   // chance an enemy tries to capture an ally at 10 HP or lower

  // --- progression (abilities per level: growth.ts) ---
  expWin: 60, expLoss: 25, expPerEnemyLevel: 5, leaderExpMultiplier: 1.2,
  expBase: 90, expStep: 35,
  catchUpPct: 20, catchUpMax: 100,   // extra experience per level below the best warrior of the same nation

  // --- wounds: HP carries over from battle to battle, for every faction ---
  deepWound: 0.4,             // below this share of HP a warrior counts as nursing wounds; still free to fight, but warned about
  recoveryPct: 20,            // share of maximum HP regained at the end of each full turn
  autoWoundWin: 0.6,          // automatically resolved battles: winner loses this × the loser's odds of winning
  autoWoundLoss: 0.8,         // ... and the loser this share of maximum HP

  // --- death / capture consequences (undecided in the design) ---
  deathChance: 0.12,          // a warrior reduced to 0 HP dies with this chance, otherwise survives with 1 HP
  autoCaptureChance: 0.1,     // loser's warrior captured in an automatically resolved battle
  autoDeathChance: 0.05,

  // --- AI ---
  aiAttackChance: 0.8, aiMinWinChance: 0.45,
  graceTurns: 1,              // rival factions hold back during the first N turns
  raiderTierEvery: 7,         // neutral raiders come from a stronger tier of encounters every N turns
  neutralLevelEvery: 4,       // neutral raiders gain one level every N turns
  reservesWanted: 3,
  autoBattleExponent: 4,      // higher = fewer upsets when AI factions fight each other

  // --- gold: prices and rewards grow with every rival capital taken, as income does ---
  priceGrowthPerCapital: 1.25,

  // --- stories tied to a place ---
  noticeChance: 0.5,          // per turn, for each stationed place whose story is untold
  noticeMax: 2,               // stories signalled at the same time
  siteFoeLevel: 5, siteFoeLevelPerTurns: 4,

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
  cardChance: { rare: 0.12, uncommon: 0.38 },          // the rest is common
  freeRare: 0.3,              // colourless cards are uncommon or rare
  // --- spoils ---
  relicChance: { rare: 0.15, uncommon: 0.35 },         // first conquest of a castle or landmark
  treasureChoices: 3,         // offered for each rival capital; one may be taken
  maxLog: 80,
};
export const bossLevel = 12; // PROVISIONAL

export interface CapitalParams { energy: number; draw: number; manaRegen: number }
export function capitalParams(conquered: number): CapitalParams {
  const c = CONFIRMED;
  return { energy: c.energy + c.energyPerCapital * conquered, draw: c.draw + c.drawPerCapital * conquered, manaRegen: c.manaRegen + c.manaRegenPerCapital * conquered };
}
export const expToNext = (level: number) => PROVISIONAL.expBase + PROVISIONAL.expStep * (level - 1);
