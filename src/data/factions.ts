import type { FactionDef, FactionId, MajorId } from '../engine/types';

export const FACTIONS: Record<FactionId, FactionDef> = {
  red: { id: 'red', name: '赤ノ国', short: '赤', color: '#e23d3d', dark: '#8c1a24', capital: 'hinomiya',
    intro: '南の平原を治める武闘派。剣術と攻めの固有技で、一気に攻め落とすのが得意。' },
  blue: { id: 'blue', name: '青ノ国', short: '青', color: '#2f7fe0', dark: '#174a96', capital: 'aomine',
    intro: '北西の雪嶺を背にした忍びの国。毒と罠を仕掛け、守りと癒しで粘り強く戦う。' },
  yellow: { id: 'yellow', name: '黄ノ国', short: '黄', color: '#efb21a', dark: '#94640a', capital: 'kinrei',
    intro: '北東の交易路で栄える国。呪術で敵を崩し、収入にも恵まれる。' },
  neutral: { id: 'neutral', name: '無', short: '無', color: '#8d7fa8', dark: '#4c4163', capital: null, intro: '' },
};
export const MAJORS: MajorId[] = ['red', 'blue', 'yellow'];
