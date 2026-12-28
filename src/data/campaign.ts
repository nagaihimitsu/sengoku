import type { MajorId, Stage } from '../engine/types';

/**
 * How the world grows more dangerous. Everything about the four stages is data in this file: when they begin, who takes the field, how
 * bold the rivals are, which soldiers they send and what the creatures of the open country grow into. PROVISIONAL numbers.
 *
 * What drives it is `GameState.progress`, the same for every campaign: one point a round, and one for every CONSOLIDATION spaces that the
 * four nations together have added to what they held at the start. It only rises, and it never asks which nation has fallen or how many
 * have, so no order of conquest and no waiting makes the world stand still. A new stage does not change everything at once either:
 * generals arrive one a round, soldiers are replaced a few at a time, and groups of the open country grow up one by one.
 */
export interface StageDef {
  id: Stage; name: string; /** progress at which the stage begins */ from: number;
  /** told to the player when it begins, and in the window about the campaign */ text: string; signs: string[];
  /** a rival's named warriors in the field, its lord included */ generals: number;
  /** soldiers a rival can raise in one round, whatever its purse; more when it has hardly anyone left */ levy: number;
  /** guarded places of the player that the rivals together may attack in one round */ sieges: number;
  /** rounds after such an attack in which the rivals leave the player's guarded places alone and turn on others */ respite: number;
  /** chance that a rival with a promising target marches */ boldness: number;
  /** chance that the independent groups act */ unrest: number;
  /** spaces up to which a rival takes land from the independent groups; beyond, it turns on its fellow nations */ reach: number;
}
export const STAGES: StageDef[] = [
  { id: 1, name: '群雄割拠', from: 0, text: '各国は足軽を集め、野には若い妖と獣がうろつく。今のうちに足場を固めよう。',
    signs: ['敵国の兵は足軽と一般武士', '野には小鬼、子狐、小河童、山犬', 'ただし、本拠の大名だけは初めから手ごわい'],
    generals: 2, levy: 2, sieges: 1, respite: 1, boldness: 0.75, unrest: 0.4, reach: 9 },
  { id: 2, name: '戦火拡大', from: 6, text: '名のある将が戦場に現れ、各国が得意の兵種を繰り出す。妖も群れの頭を持ち始めた。',
    signs: ['敵国の武将が次々に参陣する', '抜刀隊、罠師、呪符師、鉄砲衆など専門の兵', '妖狐、大河童、赤鬼、狼、骸武者'],
    generals: 4, levy: 3, sieges: 1, respite: 1, boldness: 0.8, unrest: 0.5, reach: 11 },
  { id: 3, name: '妖魔跳梁', from: 13, text: '各国の精鋭が前に立ち、札そのものを狙う技が増える。深山からは古い妖が下りてきた。',
    signs: ['剣豪、上忍、陰陽師、大筒組などの精鋭', '札を重くする、山札を奪う、斬り返す技', '白狐、黒河童、獄卒鬼、千疋狼、骸将'],
    generals: 6, levy: 3, sieges: 1, respite: 1, boldness: 0.85, unrest: 0.6, reach: 12 },
  { id: 4, name: '天下争乱', from: 21, text: '伝説の者たちが目を覚ました。どの国も、残る力のすべてを戦場へ送り出す。',
    signs: ['剣聖の高弟、影衆、護法神将、神雷組', '天狐、地獄河童、大嶽丸、大蛇、がしゃどくろ', '敵国の軍勢が、自国を一度に何か所も攻める'],
    generals: 9, levy: 4, sieges: 2, respite: 1, boldness: 0.9, unrest: 0.7, reach: 13 },
];
export const CONSOLIDATION = 4;
/** One level for everyone under arms for this much progress: independent groups, rivals, and the people for hire. */
export const LEVEL_EVERY = 4;
/** Those without a name stop here; the named have their own last level (growth.ts). */
export const LEVEL_CAP = 12;

/**
 * What the defenders of a place that is not the player's have made ready: block for each of them at the start, by the kind of place and the
 * stage. Castles and landmarks always have some, whoever holds them. Ordinary places of a nation begin without; each is fortified once the
 * campaign has come far enough, at its own time between `from` and `to` (points of progress, spread over the map), so some never are.
 */
export const FORTS: Record<'castle' | 'landmark' | 'circle', [number, number, number, number]> = {
  castle: [7, 10, 13, 16], landmark: [5, 8, 11, 14], circle: [4, 7, 10, 12],
};
export const FORTIFIED = { from: 2, to: 30 };

/**
 * The lord at the seat of a rival nation: the first the player goes against, the second and the third. Time does not change them, and neither
 * does the land the player holds: they are as strong on the first turn as on the thirtieth. A nation of six places finds them all but
 * unbeatable, one that has grown on the way finds them hard.
 */
export interface LordDef { level: number; /** this many times the HP of their level */ bulk: number; /** later forms they can take */ forms: number; /** the stage the two beside them are from */ guard: Stage; /** block for each of the three at the start */ fort: number }
export const LORDS: LordDef[] = [
  { level: 7, bulk: 2.9, forms: 2, guard: 3, fort: 60 }, // the thickest wall of the three: it is met by whoever marches straight there, and land taken on the way is the answer to it
  { level: 8, bulk: 3.35, forms: 3, guard: 3, fort: 34 },
  { level: 8, bulk: 6, forms: 3, guard: 4, fort: 46 },
];

export const stageAt = (progress: number): StageDef => [...STAGES].reverse().find((x) => progress >= x.from) ?? STAGES[0];
export const nextStage = (progress: number): StageDef | null => STAGES.find((x) => x.from > progress) ?? null;

/** A nation that is stronger than its fellows wherever it is not the player's own. The guns of the great castle count for about one step. */
export interface Edge { /** the bodyguards of its lord are those of this many stages later */ guard: number; level: number; levy: number; generals: number; bulk: number }
export const EDGE: Partial<Record<MajorId, Edge>> = { black: { guard: 1, level: 2, levy: 1, generals: 1, bulk: 1.1 } };
/** Whoever leads that nation meets rivals who are a little stronger in turn, or a little weaker, so that the campaign is much the same contest for all four. */
export const EDGE_AGAINST: Partial<Record<MajorId, Edge>> = {
  blue: { guard: 0, level: 0, levy: 0, generals: 0, bulk: 0.75 }, yellow: { guard: 0, level: 2, levy: 0, generals: 0, bulk: 0.95 }, black: { guard: 0, level: -2, levy: 0, generals: 0, bulk: 0.65 },
};
export const NO_EDGE: Edge = { guard: 0, level: 0, levy: 0, generals: 0, bulk: 1 };

/** A rival's named warriors in the order they take the field. The lord comes first and never leaves the seat of the nation. */
export const ARRIVALS: Record<MajorId, string[]> = {
  red: ['enjou', 'gondou', 'benimaru', 'akane', 'hiiragi', 'tsubame', 'rasetsu'],
  blue: ['kaidou', 'suishaya', 'aomine_h', 'minamo', 'shizuku', 'isogai', 'shigure'],
  yellow: ['kinjou', 'inaho_m', 'gojuu_e', 'kogane_t', 'raizan', 'tsubaki', 'kohaku'],
  black: ['tenzen', 'ishido', 'chizuru', 'suzume', 'goroza', 'hibiki', 'izayoi', 'r_tetsu', 'danzou'],
};
/** Soldiers a rival raises at each stage, and the two who stand beside a leader without followers: at the seat of the nation, always these. */
export interface Muster { soldiers: string[]; guard: [string, string] }
export const MUSTER: Record<MajorId, Record<Stage, Muster>> = {
  red: {
    1: { soldiers: ['ashigaru', 'ashigaru', 'c_monjin', 'c_aka'], guard: ['c_aka', 'c_monjin'] },
    2: { soldiers: ['aka_batto', 'aka_yari', 'aka_yari', 'c_aka'], guard: ['aka_yari', 'aka_batto'] },
    3: { soldiers: ['aka_kengou', 'aka_hatamoto', 'aka_yari', 'aka_batto'], guard: ['aka_hatamoto', 'aka_kengou'] },
    4: { soldiers: ['aka_kensei', 'aka_hatamoto', 'aka_kengou'], guard: ['aka_hatamoto', 'aka_kensei'] },
  },
  blue: {
    1: { soldiers: ['ashigaru', 'ashigaru', 'c_genin', 'c_ao'], guard: ['c_ao', 'c_genin'] },
    2: { soldiers: ['ao_chuunin', 'ao_wana', 'ao_chuunin', 'c_ao'], guard: ['ao_chuunin', 'ao_wana'] },
    3: { soldiers: ['ao_jounin', 'ao_genjutsu', 'ao_wana', 'ao_chuunin'], guard: ['ao_jounin', 'ao_genjutsu'] },
    4: { soldiers: ['ao_kage', 'ao_jounin', 'ao_genjutsu'], guard: ['ao_kage', 'ao_genjutsu'] },
  },
  yellow: {
    1: { soldiers: ['ashigaru', 'ashigaru', 'c_deshi', 'c_ki'], guard: ['c_ki', 'c_deshi'] },
    2: { soldiers: ['ki_jufu', 'ki_souhei', 'ki_jufu', 'c_ki'], guard: ['ki_souhei', 'ki_jufu'] },
    3: { soldiers: ['ki_onmyou', 'ki_juso', 'ki_souhei', 'ki_jufu'], guard: ['ki_souhei', 'ki_juso'] },
    4: { soldiers: ['ki_shinshou', 'ki_onmyou', 'ki_juso'], guard: ['ki_shinshou', 'ki_onmyou'] },
  },
  black: {
    1: { soldiers: ['ashigaru', 'c_teppou', 'c_kuro', 'teppoushu'], guard: ['c_kuro', 'c_teppou'] },
    2: { soldiers: ['teppoushu', 'houkahei', 'c_kuro', 'kuro_tetsu'], guard: ['kuro_tetsu', 'teppoushu'] },
    3: { soldiers: ['kuro_tetsu', 'kuro_oozutsu', 'teppoushu', 'houkahei'], guard: ['kuro_tetsu', 'kuro_oozutsu'] },
    4: { soldiers: ['kuro_jinrai', 'kuro_oozutsu', 'kuro_tetsu'], guard: ['kuro_tetsu', 'kuro_jinrai'] },
  },
};

/**
 * What the creatures of the open country grow into, one form for each stage: other shapes, names and tricks, not larger copies. The groups in
 * encounters.ts follow these lines; the companions of the named spirits are looked up here directly.
 */
export const LINEAGES: Array<{ name: string; forms: [string, string, string, string] }> = [
  { name: '狐', forms: ['kogitsune', 'youko', 'byakko', 'tenko'] },
  { name: '河童', forms: ['kogappa', 'oogappa', 'kurogappa', 'jigokugappa'] },
  { name: '鬼', forms: ['kooni', 'akaoni', 'gokusotsu', 'ootake'] },
  { name: '狼', forms: ['yamainu', 'ookami', 'senbiki', 'makami'] },
  { name: '山の獣', forms: ['inoshishi', 'kibajishi', 'onikuma', 'makami'] },
  { name: '骸', forms: ['gaikotsu', 'musha_g', 'gaishou', 'gasha'] },
  { name: '火の妖', forms: ['onibi', 'tsurube', 'wanyudo', 'kasha'] },
  { name: '蜘蛛', forms: ['tsuchigumo', 'tsuchigumo', 'ushioni', 'jorou'] },
  { name: '山の風', forms: ['kamaitachi', 'karasu', 'karasu', 'daitengu'] },
  { name: '水の主', forms: ['kogappa', 'umibouzu', 'mizuchi', 'orochi'] },
  { name: '野の剣客', forms: ['nobushi', 'nukenin', 'hitokiri', 'gedou'] },
];
/** The form a companion of a named spirit has reached: never one of the legends, who follow nobody. */
export function grownForm(defId: string, stage: Stage): string {
  const line = LINEAGES.find((x) => x.forms.includes(defId))?.forms;
  return line ? line[Math.max(line.indexOf(defId), Math.min(2, stage - 1))] : defId;
}
