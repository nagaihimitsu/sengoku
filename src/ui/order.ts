import { FACTIONS } from '../data/factions';
import { personKind, PERSON_KIND } from '../data/text';
import { WARRIORS } from '../data/warriors';
import * as G from '../engine/strategy';
import type { GameState, WarriorState } from '../engine/types';

const seed = (w: WarriorState) => ({ warriorId: null, defId: w.defId, level: w.level, hp: w.hp });
/** Strongest first: what the lists show unless the player asks for something else. */
export const strongest = (a: WarriorState, b: WarriorState) => G.unitPower(seed(b)) - G.unitPower(seed(a));
export type SortKey = 'power' | 'duty' | 'level' | 'hp' | 'maxHp' | 'name' | 'kind' | 'faction' | 'rank';
const DUTIES: G.Duty[] = ['ready', 'hurt', 'unpaid', 'defense', 'admin', 'field', 'gone'];
const KINDS = Object.keys(PERSON_KIND);
/** Each compares so that what is usually looked for comes first. */
export const SORTS: Record<SortKey, { name: string; by: (g: GameState, a: WarriorState, b: WarriorState) => number }> = {
  power: { name: '頼れる順', by: () => 0 },
  duty: { name: '手の空き', by: (g, a, b) => DUTIES.indexOf(G.dutyOf(g, a)) - DUTIES.indexOf(G.dutyOf(g, b)) },
  level: { name: 'レベル', by: (_, a, b) => b.level - a.level },
  hp: { name: '今のHP', by: (_, a, b) => b.hp - a.hp },
  maxHp: { name: '最大HP', by: (_, a, b) => G.maxHpOf(b) - G.maxHpOf(a) },
  name: { name: '名前', by: (_, a, b) => WARRIORS[a.defId].name.localeCompare(WARRIORS[b.defId].name, 'ja') },
  kind: { name: '武者・忍び・術者…', by: (_, a, b) => KINDS.indexOf(personKind(WARRIORS[a.defId])) - KINDS.indexOf(personKind(WARRIORS[b.defId])) },
  faction: { name: '出身の国', by: (_, a, b) => home(a).localeCompare(home(b)) },
  rank: { name: '名将・雇われ', by: (_, a, b) => Number(G.isNamed(b.defId)) - Number(G.isNamed(a.defId)) },
};
const home = (w: WarriorState) => { const d = WARRIORS[w.defId]; return FACTIONS[d.home ?? d.faction].name; };
/** Marked warriors always lead; ties go to the stronger. */
export const sortWarriors = (g: GameState, list: WarriorState[], key: SortKey, back = false) =>
  [...list].sort((a, b) => Number(!!b.star) - Number(!!a.star) || SORTS[key].by(g, a, b) * (back ? -1 : 1) || strongest(a, b) * (back && key === 'power' ? -1 : 1));
