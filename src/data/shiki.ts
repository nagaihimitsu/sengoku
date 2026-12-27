import type { Shiki } from '../engine/types';

/**
 * Familiars of the yellow nation. Each acts at the end of every turn (`turn`) and once more when it is released
 * (`release`): on purpose, or because a new one needs its place. All numbers are PROVISIONAL.
 */
export const SHIKI: Record<Shiki, { name: string; short: string; tint: string; turn: number; release: number; text: (turn: number, release: number) => string }> = {
  fire: { name: '火の式', short: '火', tint: '#f07a3a', turn: 5, release: 13, text: (t, r) => `番の終わりに、ランダムな敵に${t}ダメージ。解き放つと${r}ダメージ` },
  water: { name: '水の式', short: '水', tint: '#4aa8e8', turn: 2, release: 6, text: (t, r) => `番の終わりに、味方全員に防壁${t}。解き放つと防壁${r}` },
  wind: { name: '風の式', short: '風', tint: '#6ac88a', turn: 20, release: 2, text: (t, r) => `番の終わりに、霊力${t}を得る。解き放つと札を${r}枚引く` },
  dark: { name: '闇の式', short: '闇', tint: '#9a6ae0', turn: 6, release: 18, text: (t, r) => `番の終わりに、ランダムな敵に死相${t}。解き放つと死相${r}` },
};
