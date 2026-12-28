import type { FactionDef, FactionId, LeaderMod, MajorId } from '../engine/types';

export const FACTIONS: Record<FactionId, FactionDef> = {
  red: { id: 'red', name: '赤ノ国', short: '赤', color: '#e23d3d', dark: '#8c1a24', capital: 'hinomiya',
    intro: '南の平原を治める武闘派。剣術と攻めの固有技で、一気に攻め落とすのが得意。' },
  blue: { id: 'blue', name: '青ノ国', short: '青', color: '#2f7fe0', dark: '#174a96', capital: 'aomine',
    intro: '北西の雪嶺を背にした忍びの国。毒と罠、身かわしと分身で惑わし、軽い札を次々に繰り出す。' },
  yellow: { id: 'yellow', name: '黄ノ国', short: '黄', color: '#efb21a', dark: '#94640a', capital: 'kinrei',
    intro: '北東の交易路で栄える国。式神と死相を操り、結界で身を守りながら呪いを深める。' },
  black: { id: 'black', name: '黒ノ国', short: '黒', color: '#3b3f4c', dark: '#16181f', capital: 'tengen',
    intro: '天下の真ん中に大城を構える砲術の国。弾を込め、撃ち、大筒の一斉射で戦場ごと吹き飛ばす。' },
  neutral: { id: 'neutral', name: '無', short: '無', color: '#8d7fa8', dark: '#4c4163', capital: null, intro: '' },
};
export const MAJORS: MajorId[] = ['red', 'blue', 'yellow', 'black'];

/**
 * What the player gains for good by taking a rival's capital: something of that nation's own art. Each is worth about one energy a turn,
 * but to a different kind of deck, so the order of conquest is a choice. PROVISIONAL amounts.
 *   red     the drive of the swordsmen     more to spend     for costly cards
 *   blue    the eyes of the ninja          more to choose    for cheap cards and combinations
 *   yellow  the vein of the sorcerers      mana and thunder  for techniques and mana cards
 *   black   the guns of the great castle   a bombardment     against many enemies, whatever the deck
 */
export interface CapitalBonus { name: string; energy?: number; draw?: number; mana?: number; mods?: Partial<Record<LeaderMod, number>>; text: string }
export const CAPITAL_BONUS: Record<MajorId, CapitalBonus> = {
  red: { name: '武門の気迫', energy: 1, text: '合ごとの気力+1' },
  blue: { name: '忍びの眼', draw: 2, text: '合ごとに引く札+2枚' },
  yellow: { name: '霊脈の恵み', mana: 40, mods: { techStrike: 12 }, text: '合ごとの霊力の回復+40。固有技を使うたび、敵全体に12ダメージ' },
  black: { name: '天元の大筒', mods: { barrage: 8 }, text: '合の始めに、敵全体へ8の砲撃' },
};
