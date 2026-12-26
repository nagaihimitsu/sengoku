import type { DungeonDef, TaleDef } from '../engine/types';
import { kurogane } from './dungeons/kurogane';
import { mukuro } from './dungeons/mukuro';
import { shiomi } from './dungeons/shiomi';
import { soukai } from './dungeons/soukai';

/**
 * The labyrinths under four castles, five floors each; their rules are in engine/dungeon.ts. A new one needs a file like the four in
 * dungeons/ (ten events, traps, groups of enemies for every floor, a lord), its enemies in foes.ts and warriors.ts, one relic and one card.
 */
export const DUNGEONS: Record<string, DungeonDef> = { soukai, shiomi, kurogane, mukuro };
export const DUNGEON_SITES = Object.keys(DUNGEONS);
/** Every story told in or about them. The one that reveals the way down is called `<site>.door`. */
export const TALES: Record<string, TaleDef> = Object.fromEntries(Object.values(DUNGEONS).flatMap((d) => [[`${d.site}.door`, d.door], ...Object.entries(d.events), ...Object.entries(d.traps)]));
/** Enemies met in a labyrinth, with the first floor they are met on; its lord last. */
export const dungeonFoesOf = (site: string): Array<[string, number]> => {
  const d = DUNGEONS[site], seen = new Map<string, number>();
  for (const p of d.packs) for (const id of p.foes) seen.set(id, Math.min(p.floors[0], seen.get(id) ?? 9));
  for (const id of [...d.mimic.foes]) if (!seen.has(id)) seen.set(id, 1);
  for (const id of [...d.boss.foes].reverse()) if (!seen.has(id)) seen.set(id, 5);
  return [...seen].sort((a, b) => a[1] - b[1] || Number(a[0] === d.boss.foes[0]) - Number(b[0] === d.boss.foes[0]));
};
