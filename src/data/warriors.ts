import { PROVISIONAL } from './config';
import type { Effect, FactionId, LeaderMod, SpriteSpec, Stats, WarriorDef } from '../engine/types';

/**
 * PROVISIONAL numbers throughout. To add a warrior, append one w(...) entry: descriptions, combat,
 * sprites and the roster screen are all derived from this data.
 */
type S = [hp: number, atk: number, def: number, luck: number, income: number, governance: number];
interface Extra { lv?: number; capturable?: boolean; mob?: WarriorDef['mob']; recruit?: boolean }

const GROWTH: Record<string, Partial<Stats>> = {
  剛撃型: { hp: 2, atk: 0.9, def: 0.2, luck: 0.1 },
  鉄壁型: { hp: 3, atk: 0.3, def: 1.0, luck: 0.1 },
  頑健型: { hp: 5, atk: 0.4, def: 0.4, luck: 0.1 },
  均整型: { hp: 3, atk: 0.5, def: 0.5, luck: 0.3 },
  幸運型: { hp: 2, atk: 0.5, def: 0.2, luck: 1.0 },
  内政型: { hp: 2, atk: 0.3, def: 0.4, luck: 0.2, income: 3, governance: 2 },
};
const w = (
  id: string, name: string, title: string, faction: FactionId, s: S, salary: number, growthLabel: keyof typeof GROWTH & string,
  tech: [string, number, ...Effect[]], leader: [string, Partial<Record<LeaderMod, number>>], sprite: SpriteSpec, x: Extra = {},
): WarriorDef => ({
  id, name, title, faction, salary: Math.round((salary * PROVISIONAL.salaryScale) / 10) * 10, growthLabel, growth: GROWTH[growthLabel], sprite,
  base: { hp: s[0], atk: s[1], def: s[2], luck: s[3], income: s[4], governance: s[5] },
  technique: { name: tech[0], mana: tech[1], effects: tech.slice(2) as Effect[] },
  leaderSkill: { name: leader[0], mods: leader[1] },
  capturable: x.capturable ?? true, startLevel: x.lv ?? 1, mob: x.mob, recruit: x.recruit,
});
const hit = (value: number, o: { hits?: number; pierce?: boolean; drain?: number } = {}): Effect => ({ type: 'damage', target: 'one', value, ...o });
const sweep = (value: number, hits?: number): Effect => ({ type: 'damage', target: 'all', value, ...(hits ? { hits } : {}) });
const flurry = (value: number, hits: number): Effect => ({ type: 'damage', target: 'random', value, hits });
const guard = (value: number, target: 'self' | 'allies' = 'allies'): Effect => ({ type: 'block', target, value });
const heal = (value: number, target: 'self' | 'allies' = 'allies'): Effect => ({ type: 'heal', target, value });
const st = (status: 'power' | 'weak' | 'vuln' | 'poison' | 'stun', target: 'one' | 'all' | 'self' | 'allies', value: number): Effect => ({ type: 'status', status, target, value });

/** An ordinary person without a name of their own: weaker than named warriors, hired for gold, never captured. */
const hire = (id: string, name: string, title: string, s: S, salary: number, growth: Parameters<typeof w>[6], tech: Parameters<typeof w>[7], leader: Parameters<typeof w>[8], sprite: SpriteSpec) =>
  w(id, name, title, 'neutral', s, salary, growth, tech, leader, sprite, { capturable: false, recruit: true });

const list: WarriorDef[] = [
  // ===== 赤ノ国 =====
  w('enjou', '炎城 景虎', '緋の覇王', 'red', [66, 14, 9, 8, 105, 60], 420, '剛撃型', ['紅蓮一閃', 60, hit(30)], ['覇王の号令', { damagePct: 20 }],
    { body: 'samurai', main: '#c8302e', sub: '#f0c040', head: 'crescent', weapon: 'katana', beard: true }, { lv: 3 }),
  w('akane', '茜 御前', '戦場に咲く薙刀', 'red', [54, 12, 7, 14, 110, 65], 330, '均整型', ['紅葉乱舞', 50, sweep(12)], ['凛の構え', { evasion: 10, crit: 5 }],
    { body: 'robe', main: '#d8434a', sub: '#ffd9d0', head: 'long', hair: '#2a1a22', weapon: 'naginata' }, { lv: 2 }),
  w('gondou', '権藤 鉄斎', '不動の大盾', 'red', [78, 9, 14, 4, 85, 50], 340, '鉄壁型', ['仁王立ち', 40, guard(13)], ['不動陣', { guardPct: 15 }],
    { body: 'samurai', main: '#7d2230', sub: '#c9a27a', head: 'horns', weapon: 'club', beard: true }, { lv: 2 }),
  w('hibiki', '響 小太郎', '火薬の寵児', 'red', [48, 13, 5, 12, 90, 40], 300, '剛撃型', ['大筒乱れ撃ち', 55, flurry(9, 4)], ['先駆けの狼煙', { openingPower: 2 }],
    { body: 'ninja', main: '#e06a2c', sub: '#3a2a2a', head: 'pony', hair: '#7a3b1a', weapon: 'gun' }, { lv: 2 }),
  w('benimaru', '紅田 弥助', '田を守る槍', 'red', [60, 10, 9, 8, 125, 75], 260, '内政型', ['五月雨突き', 40, hit(8, { hits: 3 })], ['兵糧の備え', { turnHeal: 3 }],
    { body: 'samurai', main: '#b5483a', sub: '#e8d8a0', head: 'jingasa', weapon: 'spear' }),
  w('hiiragi', '柊 宗玄', '赤備えの軍師', 'red', [46, 8, 6, 12, 140, 85], 320, '内政型', ['火計', 50, st('poison', 'all', 6)], ['機先の采配', { firstDraw: 2 }],
    { body: 'robe', main: '#a03a4a', sub: '#f4e8d0', head: 'topknot', hair: '#6d6a72', weapon: 'fan', beard: true }),
  w('rasetsu', '羅刹丸', '片目の狂犬', 'red', [58, 15, 5, 7, 65, 20], 310, '剛撃型', ['血煙斬り', 50, hit(20, { drain: 50 })], ['窮鼠の牙', { desperatePct: 45 }],
    { body: 'samurai', main: '#4a2530', sub: '#d03030', head: 'spike', hair: '#c0392b', weapon: 'dual', eyepatch: true }, { lv: 2 }),
  // ===== 青ノ国 =====
  w('kaidou', '海堂 龍臣', '蒼海の龍', 'blue', [68, 12, 11, 9, 115, 75], 420, '均整型', ['蒼龍波', 60, sweep(16)], ['龍神の加護', { startBlock: 12, blockPct: 10 }],
    { body: 'samurai', main: '#2468c8', sub: '#e8f0ff', head: 'horns', weapon: 'katana' }, { lv: 3 }),
  w('shizuku', '雫', '水鏡の巫女', 'blue', [48, 8, 7, 14, 115, 80], 310, '幸運型', ['清流の祈り', 50, heal(12)], ['水鏡の癒し', { turnHeal: 4, maxHpPct: 5 }],
    { body: 'robe', main: '#4aa3e0', sub: '#ffffff', head: 'long', hair: '#1c2b54', weapon: 'staff' }, { lv: 2 }),
  w('isogai', '磯貝 剛右衛門', '水軍の大将', 'blue', [76, 12, 10, 5, 100, 45], 350, '頑健型', ['大錨落とし', 55, hit(20), st('vuln', 'one', 2)], ['荒波の意気', { maxHpPct: 15 }],
    { body: 'samurai', main: '#1d4a80', sub: '#d8a050', head: 'topknot', hair: '#222', weapon: 'club', beard: true }, { lv: 2 }),
  w('shigure', '時雨', '影走り', 'blue', [46, 13, 5, 18, 75, 30], 300, '幸運型', ['霧隠れの刃', 40, hit(17, { pierce: true })], ['影の先導', { evasion: 14 }],
    { body: 'ninja', main: '#27406e', sub: '#8fd0f0', head: 'hood', weapon: 'dual' }, { lv: 2 }),
  w('aomine_h', '蒼嶺 兵庫', '北嶺の城代', 'blue', [64, 10, 13, 6, 110, 80], 300, '鉄壁型', ['雪崩返し', 40, guard(9), st('weak', 'all', 1)], ['籠城の構え', { keepBlockPct: 50 }],
    { body: 'samurai', main: '#5a86b8', sub: '#f0f0f0', head: 'antlers', weapon: 'spear' }),
  w('minamo', '水面 千早', '湖上の射手', 'blue', [50, 12, 6, 13, 105, 60], 280, '均整型', ['流星の矢', 50, flurry(8, 4)], ['鷹の目', { crit: 15 }],
    { body: 'robe', main: '#3878b0', sub: '#ffe08a', head: 'pony', hair: '#30343f', weapon: 'bow' }),
  w('suishaya', '水車屋 徳兵衛', '算盤侍', 'blue', [54, 8, 8, 10, 150, 75], 270, '内政型', ['銭投げ', 30, flurry(6, 4)], ['倹約の知恵', { techCostPct: 20 }],
    { body: 'robe', main: '#3c5e8a', sub: '#e8c860', head: 'topknot', hair: '#333', weapon: 'katana' }),
  // ===== 黄ノ国 =====
  w('kinjou', '金城 光政', '黄金の獅子', 'yellow', [66, 13, 10, 10, 130, 70], 440, '均整型', ['金獅子咆哮', 60, sweep(11), st('power', 'allies', 2)], ['黄金の威光', { openingWeak: 1, damagePct: 10 }],
    { body: 'samurai', main: '#d89a1c', sub: '#7a2e2e', head: 'sun', weapon: 'katana' }, { lv: 3 }),
  w('kohaku', '琥珀', '陰陽の麒麟児', 'yellow', [46, 11, 6, 14, 95, 55], 330, '幸運型', ['式神招来', 50, flurry(10, 4)], ['陰陽の理', { techPowerPct: 30 }],
    { body: 'robe', main: '#f0d880', sub: '#7a4ab0', head: 'long', hair: '#b07a30', weapon: 'fan' }, { lv: 2 }),
  w('raizan', '雷山', '荒法師', 'yellow', [76, 13, 9, 5, 70, 45], 340, '頑健型', ['雷槌', 60, hit(16), st('stun', 'one', 1)], ['金剛力', { leaderDamagePct: 45 }],
    { body: 'robe', main: '#c9a040', sub: '#5a4030', head: 'cowl', weapon: 'club', beard: true }, { lv: 2 }),
  w('tsubaki', '椿', '毒花のくノ一', 'yellow', [48, 11, 5, 16, 85, 40], 300, '幸運型', ['毒花粉', 45, st('poison', 'all', 5), st('weak', 'all', 1)], ['忍び毒', { openingPoison: 4 }],
    { body: 'ninja', main: '#a83a6a', sub: '#f0c040', head: 'pony', hair: '#2a1a2a', weapon: 'dual' }, { lv: 2 }),
  w('kogane_t', '黄金原 忠勝', '平原の騎将', 'yellow', [68, 12, 10, 7, 110, 65], 310, '均整型', ['一騎駆け', 45, hit(24)], ['騎馬の突撃', { openingVuln: 2 }],
    { body: 'samurai', main: '#b8862a', sub: '#f4ead0', head: 'antlers', weapon: 'spear' }),
  w('inaho_m', '稲穂 実盛', '里の守り手', 'yellow', [62, 9, 11, 9, 135, 85], 260, '内政型', ['豊穣の舞', 40, heal(7), guard(5)], ['里の絆', { blockPct: 25 }],
    { body: 'samurai', main: '#8a9a3a', sub: '#f0dc80', head: 'straw', weapon: 'naginata' }),
  w('gojuu_e', '慧雲', '五重塔の僧正', 'yellow', [56, 9, 10, 11, 120, 95], 280, '鉄壁型', ['護摩祈祷', 50, guard(10), st('power', 'allies', 1)], ['五重の結界', { turnBlock: 4 }],
    { body: 'robe', main: '#e8a040', sub: '#fff4d0', head: 'cowl', weapon: 'staff' }),
  // ===== 無（独立勢力）=====
  w('munechika', '天元 宗近', '中央に座す孤高の城主', 'neutral', [74, 14, 12, 12, 120, 75], 440, '均整型', ['天元・乱れ桜', 60, sweep(10), st('weak', 'all', 1)], ['中央の采配', { guardPct: 10, startBlock: 8 }],
    { body: 'samurai', main: '#5b5670', sub: '#e9d7a0', hair: '#c9c6d6', head: 'long', weapon: 'katana' }, { lv: 4 }),
  w('kurogane_d', '黒鉄 弾正', '山城の独眼竜', 'neutral', [72, 14, 12, 8, 100, 60], 400, '剛撃型', ['黒鉄砕き', 60, hit(28, { pierce: true })], ['鉄の軍律', { guardPct: 10, damagePct: 10 }],
    { body: 'samurai', main: '#3a3a4a', sub: '#c0c4d0', head: 'crescent', weapon: 'katana', eyepatch: true }, { lv: 3 }),
  w('yubana', '湯花', '湯守の姉御', 'neutral', [56, 9, 8, 13, 135, 75], 250, '内政型', ['秘湯の恵み', 45, heal(10)], ['湯治の心得', { turnHeal: 3, startBlock: 5 }],
    { body: 'robe', main: '#e88a90', sub: '#fff0e8', head: 'pony', hair: '#5a3020', weapon: 'fan' }),
  w('takimaru', '瀧丸', '龍ヶ滝の幼龍', 'neutral', [70, 13, 9, 9, 80, 35], 330, '頑健型', ['瀑布の息吹', 60, sweep(15)], ['龍鱗', { thorns: 4 }],
    { body: 'dragon', main: '#3aa0a8', sub: '#c8f0e0', weapon: 'none' }, { lv: 2 }),
  w('tengu', '霞坊', '霞岳の大天狗', 'neutral', [58, 13, 7, 16, 75, 40], 320, '幸運型', ['天狗風', 50, sweep(8), st('vuln', 'all', 2)], ['神通力', { evasion: 8, techPowerPct: 15 }],
    { body: 'tengu', main: '#6a4a8a', sub: '#f0e0c0', skin: '#d8443a', hair: '#e8e8e8', weapon: 'fan' }, { lv: 2 }),
  w('shuten', '朱天', '鬼ヶ窟の頭領', 'neutral', [84, 14, 8, 5, 60, 20], 380, '頑健型', ['鬼殺し', 60, hit(26), st('power', 'self', 2)], ['百鬼の酒宴', { drainPct: 15 }],
    { body: 'oni', main: '#d0483a', sub: '#e8c040', weapon: 'club' }, { lv: 3 }),
  w('kuzunoha', '葛ノ葉', '千年狐', 'neutral', [54, 11, 7, 18, 120, 60], 330, '幸運型', ['狐火', 45, flurry(7, 5)], ['化かし上手', { evasion: 8, openingWeak: 2 }],
    { body: 'fox', main: '#f4f0f0', sub: '#e05a3a', weapon: 'none' }, { lv: 2 }),
  w('kodama', '木霊', '谷の古樹', 'neutral', [74, 8, 12, 6, 95, 70], 240, '鉄壁型', ['森の息吹', 40, heal(6), guard(6)], ['大樹の根', { maxHpPct: 10, turnHeal: 2 }],
    { body: 'golem', main: '#5a7a3a', sub: '#a8d060', weapon: 'none' }),
  w('mukuro_o', '骸ノ王', '落城の亡将', 'neutral', [70, 15, 9, 4, 50, 15], 360, '剛撃型', ['冥府の一太刀', 60, hit(22, { drain: 50 })], ['死してなお', { desperatePct: 30, drainPct: 8 }],
    { body: 'skeleton', main: '#5a3a6a', sub: '#e8e4d0', head: 'horns', weapon: 'katana' }, { lv: 3 }),
  w('sunagami', '砂神', '古墳の土偶', 'neutral', [80, 10, 14, 3, 70, 30], 290, '鉄壁型', ['砂嵐', 50, sweep(8), st('weak', 'all', 1)], ['砂の鎧', { startBlock: 8, thorns: 2 }],
    { body: 'golem', main: '#c8a060', sub: '#6ad0d0', weapon: 'none' }),
  w('sabaku', '砂守 迅八', '流浪の傭兵頭', 'neutral', [62, 13, 8, 11, 90, 45], 310, '均整型', ['疾風二段', 40, hit(12, { hits: 2 })], ['傭兵の流儀', { expPct: 40 }],
    { body: 'samurai', main: '#a07840', sub: '#d04040', head: 'straw', weapon: 'dual' }),
  w('tsuji', '辻 風之介', '辻斬り剣客', 'neutral', [54, 15, 5, 14, 70, 25], 300, '剛撃型', ['居合・風断ち', 45, hit(25)], ['修羅の間合い', { crit: 10, damagePct: 5 }],
    { body: 'robe', main: '#4a6a5a', sub: '#d8d8c8', head: 'pony', hair: '#20242a', weapon: 'katana' }),
  w('nagi', '凪', '灯台守の銛使い', 'neutral', [58, 11, 8, 12, 115, 60], 250, '均整型', ['銛投げ', 40, hit(14), st('vuln', 'one', 2)], ['導きの灯', { firstDraw: 1, startBlock: 4 }],
    { body: 'ninja', main: '#e8e8f0', sub: '#3878c0', head: 'topknot', hair: '#b08040', weapon: 'spear' }),
  w('ishikura_g', '石倉 巌', '石切り場の番人', 'neutral', [72, 10, 12, 5, 105, 55], 260, '頑健型', ['岩石落とし', 50, sweep(10), guard(8, 'self')], ['石垣の守り', { blockPct: 15, guardPct: 5 }],
    { body: 'samurai', main: '#6a6a70', sub: '#b8a888', head: 'jingasa', weapon: 'club' }),
  w('kawataro', '河太郎', '汐見城に棲む湖の主', 'neutral', [60, 11, 9, 12, 95, 40], 270, '均整型', ['尻子玉抜き', 45, hit(14, { drain: 50 }), st('weak', 'one', 2)], ['水底の誘い', { killMana: 30 }],
    { body: 'kappa', main: '#4a9a5a', sub: '#e8d070', weapon: 'staff' }),
  w('okitsu', '沖津', '海城の巫', 'neutral', [52, 9, 8, 15, 110, 70], 270, '幸運型', ['潮騒の祝詞', 50, heal(8), st('power', 'allies', 1)], ['海神の守り', { turnBlock: 3, evasion: 4 }],
    { body: 'robe', main: '#f0f0f4', sub: '#d03a3a', head: 'long', hair: '#24304a', weapon: 'staff' }),
  w('rikka', '六花', '白嶺山の雪女', 'neutral', [54, 12, 7, 15, 85, 45], 320, '幸運型', ['細雪', 55, sweep(9), st('weak', 'all', 2)], ['氷の眼差し', { openingWeak: 1, evasion: 4 }],
    { body: 'robe', main: '#cfe6f8', sub: '#5a86c8', skin: '#eef4ff', head: 'long', hair: '#dfeaf8', weapon: 'fan' }, { lv: 2 }),
  w('raiga', '雷牙', '雷岳の雷獣', 'neutral', [60, 14, 6, 14, 70, 30], 340, '剛撃型', ['迅雷', 50, hit(9, { hits: 3 })], ['帯電', { thorns: 3, crit: 6 }],
    { body: 'fox', main: '#f4c83a', sub: '#4a5ad0', weapon: 'none' }, { lv: 2 }),
  w('kogetsu', '湖月', '湖心ノ塔の姫', 'neutral', [54, 10, 8, 14, 120, 75], 290, '内政型', ['水鏡', 45, guard(10)], ['凪の結界', { startBlock: 6, blockPct: 10 }],
    { body: 'robe', main: '#3a9ab0', sub: '#f4e0f0', head: 'long', hair: '#2a3a6a', weapon: 'staff' }, { lv: 2 }),
  w('iwakura', '磐座', '遺跡を守る石兵', 'neutral', [84, 11, 14, 3, 75, 35], 310, '鉄壁型', ['巨石の拳', 55, hit(20), guard(10, 'self')], ['不動の構え', { guardPct: 12 }],
    { body: 'golem', main: '#8a8a98', sub: '#f0a040', weapon: 'none' }, { lv: 2 }),
  w('okimaru', '沖丸', '離れ島の船幽霊', 'neutral', [62, 12, 8, 10, 80, 30], 290, '均整型', ['引き潮', 50, sweep(8), st('poison', 'all', 3)], ['底なしの柄杓', { openingPoison: 3 }],
    { body: 'skeleton', main: '#2a5a7a', sub: '#dfeae8', head: 'straw', weapon: 'spear' }, { lv: 2 }),
  // ===== 流浪の武将（無の地に身を寄せ、捕縛で仲間になる）=====
  w('r_musou', '無想 一刀', '旅の剣豪', 'neutral', [60, 15, 7, 12, 80, 40], 360, '剛撃型', ['無想剣', 60, hit(32)], ['一刀の極意', { leaderDamagePct: 30, crit: 5 }],
    { body: 'robe', main: '#5a5a7a', sub: '#e0e0e8', head: 'topknot', hair: '#888890', weapon: 'katana', beard: true }, { lv: 3 }),
  w('r_ayame', '菖蒲', '元御庭番', 'neutral', [50, 12, 6, 16, 100, 50], 300, '幸運型', ['影縫い', 55, hit(12), st('stun', 'one', 1)], ['忍びの差配', { firstDraw: 1, evasion: 5 }],
    { body: 'ninja', main: '#6a4a9a', sub: '#d0c0f0', head: 'long', hair: '#30244a', weapon: 'katana' }, { lv: 2 }),
  w('r_daikoku', '大黒屋 宗二', '隠居した豪商', 'neutral', [52, 8, 8, 14, 165, 80], 280, '内政型', ['大盤振る舞い', 40, guard(8), heal(4)], ['商いの才', { techCostPct: 10, killMana: 15 }],
    { body: 'robe', main: '#3a6a4a', sub: '#f0c850', head: 'topknot', hair: '#ccc', weapon: 'fan' }, { lv: 2 }),
  // ===== 補充兵（部隊が3人に満たない時だけ加わる）=====
  w('ashigaru', '足軽', '雑兵', 'neutral', [40, 8, 5, 5, 90, 30], 60, '均整型', ['槍衾', 40, hit(14)], ['烏合の衆', {}],
    { body: 'samurai', main: '#7a7060', sub: '#c8b890', head: 'jingasa', weapon: 'spear' }, { capturable: false, mob: 'human', recruit: true }),
  w('nobushi', '野武士', '山野の荒くれ', 'neutral', [44, 9, 5, 6, 80, 25], 160, '頑健型', ['荒くれ斬り', 40, hit(15)], ['山賊の勢い', { damagePct: 5 }],
    { body: 'samurai', main: '#6a5040', sub: '#a08860', head: 'spike', hair: '#3a2a20', weapon: 'katana', beard: true }, { capturable: false, mob: 'human', recruit: true }),
  w('onibi', '鬼火', '彷徨う魂', 'neutral', [34, 10, 3, 16, 60, 10], 120, '幸運型', ['燐火', 40, st('poison', 'all', 3)], ['揺らめき', { evasion: 5 }],
    { body: 'flame', main: '#4ab0f0', sub: '#e8f8ff', weapon: 'none' }, { capturable: false, mob: 'yokai' }),
  w('kooni', '小鬼', '窟の下っ端', 'neutral', [42, 9, 5, 7, 60, 10], 140, '頑健型', ['棍棒ぶん回し', 40, sweep(7)], ['小鬼の群れ', { maxHpPct: 5 }],
    { body: 'oni', main: '#4a8ac0', sub: '#c8a040', weapon: 'club' }, { capturable: false, mob: 'yokai' }),
  w('kogappa', '子河童', '水辺のいたずら者', 'neutral', [42, 8, 6, 9, 70, 15], 130, '均整型', ['水かけ', 40, hit(10), st('weak', 'one', 1)], ['川遊び', { startBlock: 3 }],
    { body: 'kappa', main: '#7ac06a', sub: '#f0b040', weapon: 'staff' }, { capturable: false, mob: 'yokai' }),
  w('kogitsune', '子狐', '草むらの化け狐', 'neutral', [36, 9, 4, 15, 75, 15], 130, '幸運型', ['小さな狐火', 40, flurry(5, 3)], ['化け遊び', { evasion: 4 }],
    { body: 'fox', main: '#e8a050', sub: '#8a4a2a', weapon: 'none' }, { capturable: false, mob: 'yokai' }),
  w('gaikotsu', '骸兵', '荒れ地の亡者', 'neutral', [40, 10, 4, 4, 50, 10], 130, '剛撃型', ['錆び刀', 40, hit(16)], ['死者の行軍', { damagePct: 5 }],
    { body: 'skeleton', main: '#6a6058', sub: '#e4dcc4', head: 'jingasa', weapon: 'katana' }, { capturable: false, mob: 'yokai' }),
  // ===== 募兵で雇える普通の人々（固有名のない者だけ。同じ者は1人まで。捕縛の対象にはならない）=====
  hire('c_chounin', '町人', '腕に覚えのある商家の若衆', [34, 6, 4, 8, 125, 60], 70, '内政型', ['石つぶて', 30, flurry(4, 3)], ['町の寄り合い', { turnHeal: 1 }],
    { body: 'robe', main: '#5a7a8a', sub: '#e8e0c8', head: 'topknot', hair: '#2a2a30', weapon: 'club' }),
  hire('c_nouhei', '農兵', '鍬を槍に持ち替えた百姓', [42, 7, 5, 6, 110, 45], 70, '頑健型', ['畑仕込み', 35, hit(12)], ['村の結束', { maxHpPct: 4 }],
    { body: 'robe', main: '#8a7a4a', sub: '#d8d0a8', head: 'straw', weapon: 'spear' }),
  hire('c_miko', '見習い巫女', '修行中の社の娘', [36, 7, 5, 12, 105, 60], 90, '幸運型', ['お祓い', 35, guard(5)], ['祈りの声', { startBlock: 3 }],
    { body: 'robe', main: '#f0f0f0', sub: '#d85050', head: 'pony', hair: '#3a2a2a', weapon: 'staff' }),
  hire('c_kusuri', '薬売り', '諸国をめぐる行商人', [38, 7, 5, 10, 115, 50], 100, '内政型', ['万能膏', 40, heal(5)], ['常備薬', { turnHeal: 2 }],
    { body: 'robe', main: '#6a9a6a', sub: '#f0e8d0', head: 'hood', weapon: 'staff' }),
  hire('c_ryoushi', '猟師', '山を知る射手', [38, 9, 4, 10, 95, 30], 100, '均整型', ['獣射ち', 35, hit(10, { pierce: true })], ['風読み', { crit: 3 }],
    { body: 'robe', main: '#7a5a3a', sub: '#c8b080', head: 'cowl', weapon: 'bow' }),
  hire('c_teppou', '鉄砲足軽', '火縄銃の撃ち手', [38, 11, 3, 6, 80, 25], 130, '剛撃型', ['狙い撃ち', 50, hit(19)], ['火蓋を切れ', { damagePct: 4 }],
    { body: 'samurai', main: '#4a5a6a', sub: '#c8a860', head: 'jingasa', weapon: 'gun' }),
  hire('c_genin', '下忍', '里を出た若い忍び', [38, 11, 4, 14, 70, 20], 150, '幸運型', ['手裏剣', 40, flurry(6, 3)], ['忍び足', { evasion: 4 }],
    { body: 'ninja', main: '#4a4a58', sub: '#a8a8b8', head: 'hood', weapon: 'katana' }),
  hire('c_rounin', '浪人', '主家を失った剣士', [46, 11, 5, 8, 70, 25], 160, '剛撃型', ['袈裟斬り', 45, hit(18)], ['捨て身の剣', { damagePct: 6 }],
    { body: 'robe', main: '#6a6058', sub: '#b8b0a0', head: 'pony', hair: '#2a2420', weapon: 'katana', beard: true }),
  hire('c_yamabushi', '山伏', '霊山で修行を積む行者', [46, 9, 7, 8, 85, 40], 150, '鉄壁型', ['法螺の音', 45, guard(4), st('weak', 'one', 1)], ['山の行', { blockPct: 6 }],
    { body: 'robe', main: '#d8c8a0', sub: '#8a5a3a', head: 'topknot', hair: '#4a4038', weapon: 'staff', beard: true }),
  hire('c_souhei', '僧兵', '寺を守る荒法師たち', [54, 10, 7, 4, 75, 35], 180, '頑健型', ['薙ぎ払い', 45, sweep(8)], ['仏敵退散', { guardPct: 4 }],
    { body: 'robe', main: '#e8e0d0', sub: '#4a4a50', head: 'cowl', weapon: 'naginata' }),
  hire('c_jizamurai', '地侍', '土地に根を張る小領主', [50, 10, 7, 6, 110, 55], 190, '均整型', ['一番槍', 45, hit(16)], ['地の利', { startBlock: 4 }],
    { body: 'samurai', main: '#7a8a5a', sub: '#d8c898', head: 'topknot', hair: '#2a2a2a', weapon: 'spear' }),
  hire('c_aka', '赤ノ国の武士', '赤ノ国に連なる一般武士', [50, 12, 5, 6, 85, 35], 200, '剛撃型', ['赤備えの突き', 45, hit(19)], ['攻めの陣', { damagePct: 6 }],
    { body: 'samurai', main: '#b83a3a', sub: '#e8c8a0', head: 'jingasa', weapon: 'katana' }),
  hire('c_ao', '青ノ国の武士', '青ノ国に連なる一般武士', [52, 10, 8, 7, 90, 45], 200, '鉄壁型', ['水際の構え', 45, guard(7)], ['守りの陣', { startBlock: 5 }],
    { body: 'samurai', main: '#3a6ab0', sub: '#d0e0f0', head: 'jingasa', weapon: 'spear' }),
  hire('c_ki', '黄ノ国の武士', '黄ノ国に連なる一般武士', [50, 10, 6, 9, 105, 45], 200, '均整型', ['金の一振り', 45, hit(14), guard(4, 'self')], ['勢いの陣', { crit: 5 }],
    { body: 'samurai', main: '#c8982a', sub: '#f0e0b0', head: 'jingasa', weapon: 'naginata' }),
  hire('c_kiba', '騎馬武者', '馬上槍の使い手', [54, 12, 6, 7, 80, 35], 230, '剛撃型', ['騎馬突き', 50, hit(21)], ['駆け足', { openingVuln: 1 }],
    { body: 'samurai', main: '#6a4a3a', sub: '#d8b070', head: 'antlers', weapon: 'spear' }),
  hire('c_ashigarudai', '足軽大将', '雑兵をまとめる古強者', [56, 11, 8, 6, 90, 50], 240, '頑健型', ['突撃の下知', 50, sweep(9)], ['足並みの号令', { maxHpPct: 7 }],
    { body: 'samurai', main: '#5a5a4a', sub: '#d8c070', head: 'horns', weapon: 'spear' }),
  hire('c_samuraidai', '侍大将', '一隊を預かる一般の武将', [58, 11, 9, 7, 95, 55], 270, '均整型', ['采配一閃', 50, hit(20)], ['隊伍の采配', { damagePct: 5, guardPct: 4 }],
    { body: 'samurai', main: '#4a4a6a', sub: '#e0b050', head: 'crescent', weapon: 'katana' }),
  // ===== 最終決戦（PROVISIONAL：詳細未確定）=====
  w('tenma', '天魔 アマツカミ', '天より降りし侵略者', 'neutral', [440, 12, 10, 8, 0, 0], 0, '均整型', ['天罰', 0, sweep(16)], ['天上の威', { guardPct: 8 }],
    { body: 'tenma', main: '#f0e8ff', sub: '#b04ae0', weapon: 'none' }, { capturable: false }),
  w('tenhei_y', '天兵・陽', '天魔の従者', 'neutral', [110, 10, 7, 6, 0, 0], 0, '均整型', ['陽光刃', 0, hit(15)], ['—', {}],
    { body: 'samurai', main: '#f0f0ff', sub: '#f0c040', skin: '#c8d8f0', head: 'sun', weapon: 'spear' }, { capturable: false }),
  w('tenhei_i', '天兵・陰', '天魔の従者', 'neutral', [110, 9, 7, 6, 0, 0], 0, '均整型', ['月影の加護', 0, guard(8), st('weak', 'all', 1)], ['—', {}],
    { body: 'samurai', main: '#4a4a7a', sub: '#c0b0ff', skin: '#c8d8f0', head: 'crescent', weapon: 'naginata' }, { capturable: false }),
];

export const WARRIORS: Record<string, WarriorDef> = Object.fromEntries(list.map((d) => [d.id, d]));
export const BOSS_PARTY = ['tenma', 'tenhei_y', 'tenhei_i'];
/** Named warriors, each existing once in the world. Mobs, hired hands and boss units are created on demand. */
export const ROSTER_IDS = list.filter((d) => !d.mob && !d.recruit && !BOSS_PARTY.includes(d.id)).map((d) => d.id);
export const mobIds = (kind: 'human' | 'yokai') => list.filter((d) => d.mob === kind).map((d) => d.id);
export const YOKAI_BODIES = new Set(['oni', 'kappa', 'fox', 'skeleton', 'tengu', 'flame', 'golem', 'dragon']);
export const RECRUIT_IDS = list.filter((d) => d.recruit).map((d) => d.id);
