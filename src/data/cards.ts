import type { CardDef } from '../engine/types';

/** Every card has exactly ONE effect. All numbers are PROVISIONAL except 殴る (1 energy, 10 damage). */
const list: CardDef[] = [
  // --- starting deck ---
  { id: 'naguru', name: '殴る', energy: 1, mana: 0, effect: { type: 'damage', target: 'one', value: 10 }, rarity: 'starter', source: [] },
  { id: 'mamoru', name: '守る', energy: 1, mana: 0, effect: { type: 'block', target: 'ally', value: 10 }, rarity: 'starter', source: [] },
  { id: 'jingamae', name: '陣構え', energy: 1, mana: 0, effect: { type: 'block', target: 'allies', value: 5 }, rarity: 'starter', source: ['battle'] },
  // --- cards that also cost mana (kept rare) ---
  { id: 'ryouiki', name: '呪術・領域切断', energy: 1, mana: 80, effect: { type: 'damage', target: 'all', value: 28 }, rarity: 'rare', source: ['battle', 'event'] },
  { id: 'drawattack', name: '2ドロー＆攻撃', energy: 1, mana: 20, effect: { type: 'drawDamage', target: 'one', value: 11, draw: 2 }, rarity: 'common', source: ['battle', 'event'] },
  { id: 'kamikakushi', name: '神隠し', energy: 1, mana: 50, effect: { type: 'status', target: 'one', status: 'stun', value: 1 }, rarity: 'rare', source: ['event'] },
  // --- energy only ---
  { id: 'kenbu', name: '奥義・剣舞', energy: 3, mana: 0, effect: { type: 'damage', target: 'one', value: 42 }, rarity: 'rare', source: ['battle', 'event'] },
  { id: 'nagiharai', name: '薙ぎ払い', energy: 1, mana: 0, effect: { type: 'damage', target: 'all', value: 7 }, rarity: 'common', source: ['battle'] },
  { id: 'renzan', name: '三連斬', energy: 1, mana: 0, effect: { type: 'damage', target: 'random', value: 5, hits: 3 }, rarity: 'common', source: ['battle'] },
  { id: 'yoroidoshi', name: '鎧通し', energy: 1, mana: 0, effect: { type: 'damage', target: 'one', value: 10, pierce: true }, rarity: 'common', source: ['battle'] },
  { id: 'kabutowari', name: '兜割り', energy: 2, mana: 0, effect: { type: 'damage', target: 'one', value: 23 }, rarity: 'common', source: ['battle'] },
  { id: 'hiya', name: '火矢の雨', energy: 2, mana: 0, effect: { type: 'damage', target: 'all', value: 14 }, rarity: 'common', source: ['battle'] },
  { id: 'inazuma', name: '稲妻突き', energy: 0, mana: 0, effect: { type: 'damage', target: 'one', value: 5 }, rarity: 'common', source: ['battle'] },
  { id: 'ranbu', name: '乱れ突き', energy: 2, mana: 0, effect: { type: 'damage', target: 'random', value: 6, hits: 5 }, rarity: 'rare', source: ['battle'] },
  { id: 'chisui', name: '血吸いの刃', energy: 2, mana: 0, effect: { type: 'damage', target: 'one', value: 16, drain: 50 }, rarity: 'rare', source: ['battle', 'event'] },
  { id: 'teppou', name: '鉄砲三段', energy: 3, mana: 0, effect: { type: 'damage', target: 'all', value: 9, hits: 3 }, rarity: 'rare', source: ['battle'] },
  { id: 'tetsuheki', name: '鉄壁', energy: 2, mana: 0, effect: { type: 'block', target: 'allies', value: 12 }, rarity: 'common', source: ['battle'] },
  { id: 'oodate', name: '大盾', energy: 1, mana: 0, effect: { type: 'block', target: 'ally', value: 15 }, rarity: 'common', source: ['battle'] },
  { id: 'migawari', name: '空蝉', energy: 0, mana: 0, effect: { type: 'block', target: 'ally', value: 6 }, rarity: 'common', source: ['battle'] },
  { id: 'yakusou', name: '薬草', energy: 1, mana: 0, effect: { type: 'heal', target: 'ally', value: 9 }, rarity: 'common', source: ['battle', 'event'] },
  { id: 'jintou', name: '陣中食', energy: 2, mana: 0, effect: { type: 'heal', target: 'allies', value: 8 }, rarity: 'rare', source: ['battle', 'event'] },
  { id: 'gunryaku', name: '軍略', energy: 1, mana: 0, effect: { type: 'draw', value: 3 }, rarity: 'common', source: ['battle', 'event'] },
  { id: 'hayauma', name: '早馬', energy: 0, mana: 0, effect: { type: 'draw', value: 1 }, rarity: 'common', source: ['battle'] },
  { id: 'kiai', name: '気合', energy: 0, mana: 0, effect: { type: 'energy', value: 1 }, rarity: 'rare', source: ['battle', 'event'] },
  { id: 'meisou', name: '瞑想', energy: 1, mana: 0, effect: { type: 'mana', value: 30 }, rarity: 'common', source: ['battle', 'event'] },
  { id: 'toki', name: '鬨の声', energy: 1, mana: 0, effect: { type: 'status', target: 'allies', status: 'power', value: 2 }, rarity: 'common', source: ['battle'] },
  { id: 'ikaku', name: '威嚇', energy: 1, mana: 0, effect: { type: 'status', target: 'all', status: 'weak', value: 1 }, rarity: 'common', source: ['battle'] },
  { id: 'suki', name: '隙を突く', energy: 1, mana: 0, effect: { type: 'status', target: 'one', status: 'vuln', value: 3 }, rarity: 'common', source: ['battle'] },
  { id: 'dokuya', name: '毒矢', energy: 1, mana: 0, effect: { type: 'status', target: 'one', status: 'poison', value: 6 }, rarity: 'common', source: ['battle'] },
  { id: 'dokugiri', name: '毒霧', energy: 2, mana: 0, effect: { type: 'status', target: 'all', status: 'poison', value: 5 }, rarity: 'rare', source: ['battle', 'event'] },
  // --- harmful; only from the stories of certain places ---
  { id: 'onnen', name: '怨念', energy: 1, mana: 0, effect: { type: 'curse', value: 3 }, rarity: 'curse', source: [] },
];

export const CARDS: Record<string, CardDef> = Object.fromEntries(list.map((c) => [c.id, c]));
export const STARTING_DECK = [
  'naguru', 'naguru', 'naguru', 'naguru', 'naguru', 'mamoru', 'mamoru', 'mamoru', 'jingamae', 'drawattack',
];
