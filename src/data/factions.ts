import type { FactionDef, FactionId, MajorId } from '../engine/types';

export const FACTIONS: Record<FactionId, FactionDef> = {
  red: { id: 'red', name: '赤ノ国', short: '赤', color: '#e23d3d', dark: '#8c1a24', capital: 'hinomiya',
    intro: '国の中心を押さえる武闘派。攻めに秀でるが、四方から狙われる。' },
  blue: { id: 'blue', name: '青ノ国', short: '青', color: '#2f7fe0', dark: '#174a96', capital: 'soukai',
    intro: '西海を背にした水軍の国。守りが固く、領地がひと続きで戦いやすい。' },
  yellow: { id: 'yellow', name: '黄ノ国', short: '黄', color: '#efb21a', dark: '#94640a', capital: 'kinrei',
    intro: '交易で栄える東国。術と富に長けるが、領地が南北に分かれている。' },
  neutral: { id: 'neutral', name: '無', short: '無', color: '#8d7fa8', dark: '#4c4163', capital: null, intro: '' },
};
export const MAJORS: MajorId[] = ['red', 'blue', 'yellow'];
