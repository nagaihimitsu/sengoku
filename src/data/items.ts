import type { ItemDef, MajorId } from '../engine/types';

/**
 * Consumable items: carried on a belt of their own, never part of the deck. They can be used at any moment of the own turn, cost
 * neither energy nor mana, do not count as a card, and are gone afterwards. Their damage is exactly the number written here: nothing
 * raises it, nobody dodges it, only block stands in its way. All numbers are PROVISIONAL.
 * A new item needs one entry here and one drawing in ui/item-art.ts; its text is made from the effects.
 */
const ALL: ItemDef[] = [
  // ---------- healing and strength ----------
  { id: 'kizugusuri', name: '傷薬', kind: 'mend', rarity: 'common', effects: [{ type: 'heal', target: 'ally', value: 20 }] },
  { id: 'koshibyoro', name: '腰兵糧', kind: 'mend', rarity: 'common', effects: [{ type: 'heal', target: 'ally', value: 12 }, { type: 'mana', value: 30 }] },
  { id: 'jinchuyaku', name: '陣中薬', kind: 'mend', rarity: 'uncommon', effects: [{ type: 'heal', target: 'allies', value: 10 }, { type: 'cleanse' }] },
  { id: 'inochinomizu', name: '命の水', kind: 'mend', rarity: 'uncommon', effects: [{ type: 'vigor', target: 'ally', value: 25 }] },
  { id: 'hiyaku', name: '秘薬', kind: 'mend', rarity: 'uncommon', effects: [{ type: 'stance', mod: 'might', value: 3 }] },
  // ---------- fire and poison ----------
  { id: 'hiya', name: '火矢', kind: 'fire', rarity: 'common', effects: [{ type: 'damage', target: 'one', value: 14 }, { type: 'status', target: 'one', status: 'bleed', value: 6 }] },
  { id: 'kayakudama', name: '火薬玉', kind: 'fire', rarity: 'common', effects: [{ type: 'damage', target: 'all', value: 14 }] },
  { id: 'sakuretsudan', name: '炸裂弾', kind: 'fire', rarity: 'uncommon', effects: [{ type: 'damage', target: 'one', value: 40 }] },
  { id: 'dokuyaku', name: '毒薬', kind: 'fire', rarity: 'common', effects: [{ type: 'status', target: 'one', status: 'poison', value: 10 }] },
  // ---------- tools of the ninja, open to all ----------
  { id: 'enmakudama', name: '煙幕玉', kind: 'ninja', rarity: 'rare', effects: [{ type: 'status', target: 'allies', status: 'evade', value: 1 }] },
  { id: 'metsubushi', name: '目潰しの粉', kind: 'ninja', rarity: 'common', effects: [{ type: 'status', target: 'all', status: 'weak', value: 2 }] },
  { id: 'makibishi', name: 'まきびし袋', kind: 'ninja', rarity: 'common', effects: [{ type: 'status', target: 'all', status: 'trap', value: 11 }] },
  { id: 'maruta', name: '変わり身の丸太', kind: 'ninja', rarity: 'common', effects: [{ type: 'status', target: 'ally', status: 'evade', value: 1 }, { type: 'status', target: 'ally', status: 'taunt', value: 1 }] },
  { id: 'hayanawa', name: '早縄', kind: 'ninja', rarity: 'uncommon', effects: [{ type: 'damage', target: 'one', value: 16, spare: true }, { type: 'recapture' }] },
  // ---------- charms ----------
  { id: 'fujifuda', name: '封じ札', kind: 'charm', rarity: 'common', effects: [{ type: 'status', target: 'one', status: 'seal', value: 2 }, { type: 'status', target: 'one', status: 'weak', value: 2 }] },
  { id: 'hamaya', name: '破魔矢', kind: 'charm', rarity: 'uncommon', effects: [{ type: 'strip', target: 'all' }, { type: 'status', target: 'all', status: 'vuln', value: 2 }] },
  { id: 'taimafuda', name: '退魔の札', kind: 'charm', rarity: 'uncommon', effects: [{ type: 'damage', target: 'one', value: 28, when: 'spirit' }] },
  { id: 'naenojufu', name: '萎えの呪符', kind: 'charm', rarity: 'common', effects: [{ type: 'wane', target: 'one', value: 6 }] },
  // ---------- things of war ----------
  { id: 'aizunotaiko', name: '合図の太鼓', kind: 'war', rarity: 'rare', effects: [{ type: 'freeTech', uses: 2 }] },
  { id: 'gunbai', name: '黒塗りの軍配', kind: 'war', rarity: 'common', effects: [{ type: 'next', what: 'energy', value: 2 }, { type: 'next', what: 'draw', value: 1 }] },
  { id: 'sakadaru', name: '酒樽', kind: 'war', rarity: 'common', effects: [{ type: 'status', target: 'allies', status: 'power', value: 3 }] },
  { id: 'gunki', name: '軍旗', kind: 'war', rarity: 'uncommon', effects: [{ type: 'block', target: 'allies', value: 10 }, { type: 'next', what: 'block', value: 10 }] },
  // ---------- books and letters: the cards themselves ----------
  { id: 'toranomaki', name: '虎の巻', kind: 'book', rarity: 'uncommon', effects: [{ type: 'fetch', from: 'draw', value: 1, free: true }] },
  { id: 'kensaku', name: '軍師の献策', kind: 'book', rarity: 'common', effects: [{ type: 'draw', value: 3 }] },
  { id: 'denrei', name: '伝令の報せ', kind: 'book', rarity: 'common', effects: [{ type: 'fetch', from: 'draw', top: 3, value: 1, free: true }] },
  { id: 'kachu', name: '火中の書状', kind: 'book', rarity: 'common', effects: [{ type: 'cycle' }] },
  { id: 'furuimakimono', name: '古い巻物', kind: 'book', rarity: 'uncommon', effects: [{ type: 'fetch', from: 'discard', value: 1, free: true }] },
  { id: 'missho', name: '忍びの密書', kind: 'book', rarity: 'common', effects: [{ type: 'freeCards', value: 1 }] },
  { id: 'togiabura', name: '研ぎ油', kind: 'book', rarity: 'uncommon', effects: [{ type: 'hone', value: 8 }] },
  { id: 'kakuseinoko', name: '覚醒の香', kind: 'book', rarity: 'rare', effects: [{ type: 'awaken' }] },
  { id: 'kyushohiden', name: '急所の秘伝書', kind: 'book', rarity: 'uncommon', effects: [{ type: 'crit', value: 10 }] },
  { id: 'tenyu', name: '天佑の護符', kind: 'charm', rarity: 'uncommon', effects: [{ type: 'echo', what: 'any', value: 1 }] },
  { id: 'bugeisho', name: '武芸の書', kind: 'book', rarity: 'common', effects: [{ type: 'discover', pool: 'own', only: 'attack' }] },
  { id: 'komonjo', name: '古文書', kind: 'book', rarity: 'rare', effects: [{ type: 'discover', pool: 'own', only: 'rare' }] },
  { id: 'torai', name: '渡来の秘伝書', kind: 'book', rarity: 'uncommon', effects: [{ type: 'discover', pool: 'other' }] },
  // ---------- energy and mana ----------
  { id: 'shukigan', name: '集気丸', kind: 'spirit', rarity: 'uncommon', effects: [{ type: 'energy', value: 3 }] },
  { id: 'reiseki', name: '霊石', kind: 'spirit', rarity: 'common', effects: [{ type: 'mana', value: 50 }] },
  { id: 'kishomon', name: '血染めの起請文', kind: 'spirit', rarity: 'common', effects: [{ type: 'loseHp', target: 'leader', value: 8 }, { type: 'energy', value: 2 }, { type: 'draw', value: 2 }] },
  // ---------- each nation's own ----------
  { id: 'hachimaki', name: '闘気の鉢巻', kind: 'war', rarity: 'common', home: 'red', effects: [{ type: 'kenki', value: 5 }] },
  { id: 'horagai', name: '突撃の法螺貝', kind: 'war', rarity: 'uncommon', home: 'red', effects: [{ type: 'cheapen', attack: true, value: 1 }] },
  { id: 'chizake', name: '荒武者の血酒', kind: 'mend', rarity: 'common', home: 'red', effects: [{ type: 'status', target: 'allies', status: 'riposte', value: 10 }] },
  { id: 'shurikenbukuro', name: '手裏剣袋', kind: 'ninja', rarity: 'common', home: 'blue', effects: [{ type: 'create', id: 't_shuriken', value: 3 }] },
  { id: 'dokuendama', name: '毒煙玉', kind: 'ninja', rarity: 'uncommon', home: 'blue', effects: [{ type: 'status', target: 'all', status: 'poison', value: 5 }] },
  { id: 'madowashi', name: '惑わしの香', kind: 'ninja', rarity: 'rare', home: 'blue', effects: [{ type: 'status', target: 'one', status: 'confuse', value: 1 }] },
  { id: 'shikifuda', name: '式神の札', kind: 'charm', rarity: 'common', home: 'yellow', effects: [{ type: 'summon', kind: 'random', value: 2 }] },
  { id: 'kurorosoku', name: '黒蝋燭', kind: 'charm', rarity: 'common', home: 'yellow', effects: [{ type: 'status', target: 'one', status: 'doom', value: 22 }] },
  { id: 'katashiro', name: '形代の束', kind: 'charm', rarity: 'uncommon', home: 'yellow', effects: [{ type: 'burn', what: 'choose', value: 1 }, { type: 'draw', value: 3 }] },
  { id: 'tamabako', name: '早込めの弾箱', kind: 'war', rarity: 'common', home: 'black', effects: [{ type: 'load', value: 0, full: true }, { type: 'powder', value: 4 }] },
  { id: 'jokayaku', name: '上物の火薬', kind: 'fire', rarity: 'common', home: 'black', effects: [{ type: 'powder', value: 12 }] },
  { id: 'okizutsu', name: '置き筒', kind: 'fire', rarity: 'uncommon', home: 'black', effects: [{ type: 'cannon', value: 24, turns: 1 }] },
];
export const ITEMS: Record<string, ItemDef> = Object.fromEntries(ALL.map((x) => [x.id, x]));
/** What can turn up for a nation: the common stock and its own. */
export const itemsFor = (f: MajorId): ItemDef[] => ALL.filter((x) => !x.home || x.home === f);
