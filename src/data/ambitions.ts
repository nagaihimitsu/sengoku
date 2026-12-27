import type { MajorId } from '../engine/types';

/**
 * What each of the four lords is after when a rival leads the nation (engine/ambition.ts). Either to hold so many
 * of a set of places at the same time, or to break so many places of other nations that a named warrior defends. A lord who gets there is stronger for the rest of the campaign, and worth more
 * to whoever takes their seat. How much is in config.ts. PROVISIONAL places and numbers.
 */
export interface AmbitionDef { name: string; /** what the lord does for it, as the end of a sentence */ aim: string; want: number; /** without them it is a matter of duels */ places?: string[]; /** said when it has come true */ done: string }
export const AMBITIONS: Record<MajorId, AmbitionDef> = {
  red: { name: '強き者を討つ', aim: 'よその国の名将が守る地を三つ破る', want: 3, done: '三たび名のある将を破り、覇王の太刀に迷いが消えた。' },
  blue: { name: '水の道を結ぶ', aim: '四つの水辺のうち三つを押さえる', want: 3, places: ['koto', 'iseki', 'shima', 'todai'], done: '湖から海までが、ひとすじの水の道で結ばれた。' },
  yellow: { name: '霊場を巡る', aim: '四つの霊場のうち三つを押さえる', want: 3, places: ['rai', 'inari', 'yu', 'kofun'], done: '四方の霊場の力が、金嶺の結界に流れ込んだ。' },
  black: { name: '諸城の主となる', aim: '主のない四つの城のうち三つを押さえる', want: 3, places: ['kurogane', 'shiomi', 'soukai', 'mukuro'], done: '四方の城に大筒が据えられ、天元の砲列が天下を囲んだ。' },
};
