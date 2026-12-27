/**
 * The last battle: three battles in a row against those who come down from the heavens, each fought by three warriors of the player, nobody
 * twice (engine/finale.ts). PROVISIONAL foes and levels.
 */
export interface Rank { name: string; foes: [string, string, string]; level: number; /** said while the player sets up */ text: string }
export const RANKS: [Rank, Rank, Rank] = [
  { name: '一の陣', foes: ['nichirin', 'tenhei_y', 'tenhei_y'], level: 13, text: '日輪ノ将が、陽の天兵を率いて降りてくる。' },
  { name: '二の陣', foes: ['gachirin', 'tenhei_i', 'tenhei_i'], level: 16, text: '月輪ノ将が、陰の天兵の後ろで月を待つ。' },
  { name: '三の陣', foes: ['tenma', 'tenhei_y', 'tenhei_i'], level: 20, text: '天魔アマツカミ。すべての凶星は、この者のために落ちた。' },
];
