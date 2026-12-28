import type { LeaderMod, MajorId, RelicDef, RelicIcon, RelicPerk, RelicRarity } from '../engine/types';

/**
 * Relics (家宝) last for the whole campaign. `mods` use the same modifiers as leader skills, stances and landmarks and
 * apply to every battle of the player; `perks` act on the map and in the shop. All numbers are PROVISIONAL.
 *   common / uncommon / rare  spoils of castles and landmarks, stories, the merchant
 *   shop                      the merchant only
 *   treasure                  one of three may be taken for a rival capital: strong, with a price to pay
 *   unique                    the story of one place only
 *   depth                     the lord of a labyrinth
 * Those that name a nation at the end feed its own cards and are found by that nation alone.
 */
type Mods = Partial<Record<LeaderMod, number>>;
type Perks = Partial<Record<RelicPerk, number>>;
const list: RelicDef[] = [];
const of = (rarity: RelicRarity) => (id: string, name: string, icon: RelicIcon, tint: string, mods: Mods, perks?: Perks, home?: MajorId) => {
  list.push({ id, name, rarity, icon, tint, ...(Object.keys(mods).length ? { mods } : {}), ...(perks ? { perks } : {}), ...(home ? { home } : {}) });
};

const c = of('common');
c('mamorifuda', '鉄の守り札', 'charm', '#7b8794', { startBlock: 9 });
c('yakurou', '漆の薬籠', 'box', '#4a9c5a', { winHealPct: 8 });
c('onigawara', '鬼瓦', 'mask', '#7a7f94', { thorns: 2 });
c('shuzaya', '朱塗りの鞘', 'sword', '#d8433c', { swordBonus: 1 }, undefined, 'red');
c('kunai', '黒塗りの苦無', 'arrow', '#4a4a5e', { ninjaBonus: 1 }, undefined, 'blue');
c('juzu', '水晶の数珠', 'beads', '#8a7ce0', { magicBonus: 2 }, undefined, 'yellow');
c('shokoku', '諸国の兵法書', 'scroll', '#8a94a8', { freeBonus: 4 });
c('tamabukuro', '早合の弾袋', 'bag', '#8a6a3a', { startAmmo: 2 }, undefined, 'black');
c('sakujou', '黒鉄の槊杖', 'arrow', '#5a6070', { gunBonus: 1 }, undefined, 'black');
c('nanbandou', '南蛮胴', 'armor', '#8fa3b8', { thirdBlock: 12, turnBlock: 1 });
c('hyourou', '兵糧袋', 'bag', '#c89a5a', { maxHpPct: 8 });
c('magatama', '翠の勾玉', 'jewel', '#3aa87a', { techCost: 10 });
c('takanoha', '鷹の羽', 'feather', '#a8683a', { critGauge: 1 });
c('tetsubishi', '鉄菱', 'stone', '#6a7080', { openingBleed: 3 });
c('waraji', '早駆けの草鞋', 'charm', '#c8a050', { firstDraw: 2 });
c('kagurasuzu', '神楽鈴', 'bell', '#e2a820', { techBlock: 6 });
c('nioibukuro', '毒草の匂い袋', 'bag', '#7cae4a', { poisonBonus: 1 }, undefined, 'blue');
c('jingane', '陣鐘', 'bell', '#b9713a', { startEnergy: 1 });
c('komayosai', '剣聖の木刀', 'sword', '#a87a4a', { startKenki: 3 }, undefined, 'red');
c('sageo', '忍びの下げ緒', 'charm', '#3a5a8a', { discardBlock: 2 }, undefined, 'blue');
c('shikibako', '式神の文箱', 'box', '#e2b83a', { startShiki: 1 }, undefined, 'yellow');
c('soroban', '金の算盤', 'box', '#e2a820', {}, { incomePct: 10 });
c('warifu', '商人の割符', 'charm', '#b9713a', {}, { discountPct: 20 });
c('jizou', '道端の地蔵', 'statue', '#9aa0a8', {}, { deathPct: 50 });
c('yunohana', '湯の花の包み', 'gourd', '#e8a0a8', {}, { restPct: 5 });

const u = of('uncommon');
u('gunbai', '采配の軍配', 'fan', '#d8433c', { combo3Draw: 1, combo3Block: 3 });
u('tsuba', '透かし鍔', 'wheel', '#7a7f94', { combo3Block: 4 });
u('kagemusha', '影武者の面', 'mask', '#5a5a70', { startEvade: 1 });
u('hiuchi', '火打石', 'stone', '#d86a3a', { killEnergy: 1 });
u('utsubo', '首取りの矢筒', 'arrow', '#a8683a', { killDraw: 2 });
u('chibata', '血染めの旗', 'banner', '#a81c34', { killHeal: 5 });
u('kusazuri', '灰かぶりの草摺', 'armor', '#6a6a78', { exhaustBlock: 2 });
u('kouro', '返魂の香炉', 'lantern', '#a05ac0', { exhaustStrike: 3 });
u('fudou', '不動明王の像', 'statue', '#3a5a8a', { noAttackEnergy: 1 });
u('tokei', 'からくり時計', 'wheel', '#c8a050', { tenthEnergy: 1 });
u('sugoroku', '双六の賽', 'dice', '#f0ece0', { shuffleEnergy: 1 });
u('yatagarasu', '八咫烏の羽', 'feather', '#3a3450', { shuffleBlock: 7 });
u('kote', '剛力の籠手', 'armor', '#a84a3a', { bigBonus: 8 });
u('sakigake', '先駆けの鉢巻', 'banner', '#d8433c', { firstAttack: 9 });
u('hinawa', '長い火縄', 'flute', '#d88a3a', { powderTurn: 2 }, undefined, 'black');
u('igata', '弾の鋳型', 'box', '#4a4e5a', { killAmmo: 2, ammoMax: 1 }, undefined, 'black');
u('houza', '城の砲座', 'wheel', '#6a5a48', { cannonBonus: 6 }, undefined, 'black');
u('shimenawa', '神域の注連縄', 'charm', '#e8dcb0', { fullManaBonus: 2 });
u('waraningyou', '藁人形', 'charm', '#c8a860', { doomBonus: 4 }, undefined, 'yellow');
u('koiguchi', '返しの鯉口', 'armor', '#b83a4a', { riposteTurn: 3 }, undefined, 'red');
u('wana', '罠師の工具箱', 'box', '#4a6a5a', { trapBonus: 4 }, undefined, 'blue');
u('gofu', '五芒の護符', 'scroll', '#f0c83a', { manaBlock: 1 }, undefined, 'yellow');
u('tessen', '鉄扇', 'fan', '#5a6a80', { blockBonus: 1 });
u('chaki', '青磁の茶器', 'cup', '#5ab8a8', {}, { salaryPct: 15 });
u('jindaiko', '陣太鼓', 'drum', '#d8433c', { expPct: 25 });
u('hyoutan', '千成瓢箪', 'gourd', '#e2a820', {}, { winGold: 150 });
u('dounran', '忍びの胴乱', 'bag', '#5a6a8a', {}, { itemSlots: 1 });

const r = of('rare');
r('meitou', '名刀・暁', 'sword', '#f0a03a', { openingPower: 2 });
r('reikyou', '霊鏡', 'mirror', '#7c8ae0', { techBonus: 8 });
r('mikazuki', '三日月の太刀', 'sword', '#8fb8f0', { attackBleed: 1 }, undefined, 'red');
r('menuki', '飛燕の目貫', 'jewel', '#e05a3a', { kenkiTurn: 1 }, undefined, 'red');
r('raimei', '名筒・雷鳴', 'flute', '#3f4454', { volley: 10 }, undefined, 'black');
r('hiragumo', '平蜘蛛の釜', 'cup', '#5a5060', { emptyDraw: 3 });
r('hachiman', '八幡の白旗', 'banner', '#e8e4f0', { combo3Strike: 5 });
r('yashamen', '夜叉の面', 'mask', '#d8433c', { zeroBonus: 2 }, undefined, 'blue');
r('fushichou', '不死鳥の兜', 'helmet', '#f06a3a', { secondWind: 1 });
r('youhen', '曜変天目', 'cup', '#3a4ab0', { techEnergy: 2 });
r('ryuuteki', '龍笛', 'flute', '#3aa0a8', { manaRegen: 15 }, undefined, 'yellow');
r('dokutsubo', '蟲毒の壺', 'gourd', '#7a4a9a', { turnPoison: 1 }, undefined, 'blue');
r('ryakuzu', '十二式の略図', 'scroll', '#d8a83a', { shikiSlots: 1, shikiBonus: 1 }, undefined, 'yellow');
r('koboku', '古木の枝', 'branch', '#7a5a3a', { exhaustCard: 1 });
r('kuji', '九字の護符', 'scroll', '#d8433c', { openingSeal: 1 });
r('oomon', '城門の閂', 'box', '#8a5a38', { keepBlockPct: 40 });
r('heihousho', '兵法の秘伝書', 'scroll', '#7c48b4', {}, { extraChoice: 1 });
r('nanatsudougu', '七つ道具の箱', 'box', '#3a3a52', { itemDraw: 1 });

const s = of('shop');
s('toishi', '古い砥石', 'stone', '#8a94a0', {}, { removalFlat: 1 });
s('kuranokagi', '口入れ屋の帳面', 'scroll', '#4a7a5a', {}, { recruitPct: 25, salaryPct: 10 });
s('manekineko', '招き猫', 'statue', '#f4ece4', {}, { winGold: 100, discountPct: 10 });
s('geta', '一本歯の下駄', 'comb', '#a8683a', { firstDraw: 1, startEnergy: 1 });
s('kusuribako', '南蛮の薬箱', 'box', '#d8d8e0', {}, { restPct: 8 });

// Every treasure gives something no other relic does, and takes something away.
const t = of('treasure');
t('tenkafubu', '天下布武の印', 'coin', '#d8433c', { turnEnergy: 1, armor: -2 });
t('kutsuu', '苦痛の印', 'brand', '#a81c34', { turnEnergy: 1, startWound: 2 });
t('chashitsu', '黄金の茶室', 'lantern', '#f0c04a', { turnEnergy: 1 }, { incomePct: -25 });
t('muyoku', '無欲の袈裟', 'charm', '#8a7a5a', { turnEnergy: 1 }, { extraChoice: -2 });
t('youchuu', '妖蟲の具足', 'armor', '#6a3a8a', { turnDraw: 2, maxHpPct: -15 });
t('keppan', '血判状', 'scroll', '#a81c34', { might: 3 }, { restPct: -8 });
t('kijin', '鬼神の角', 'helmet', '#7a1c50', { firstAttack: 12, bigBonus: 8, blockBonus: -2 });
t('ryuuou', '龍王の宝珠', 'jewel', '#3a7ae0', { manaRegen: 35, techBonus: 8 }, { salaryPct: -30 });

// --- one per place ---
const q = of('unique');
q('youtou', '妖刀・緋鴉', 'sword', '#7a1c50', { might: 2, armor: -1 });
q('gekirin', '龍の逆鱗', 'scale', '#3aa0a8', { openingVuln: 1, thorns: 1 });
q('sara', '河童の皿', 'cup', '#4a9a5a', { turnBlock: 2 });
q('kanzashi', '雪女の簪', 'comb', '#8fc4ee', { openingWeak: 2 });
q('hishaku', '底なしの柄杓', 'cup', '#2a5a7a', { openingPoison: 3 });
q('bachi', '雷神の撥', 'drum', '#f4c83a', { killMana: 20, techStrike: 8 });
q('onihai', '鬼の大盃', 'cup', '#d0483a', { maxHpPct: 15, armor: -1 });
q('kitsunemen', '白狐の面', 'mask', '#f4ece4', { startEvade: 1, evadeDraw: 1 });
q('maekake', '泣き地蔵の前掛け', 'charm', '#d8433c', {}, { deathPct: 100 });
q('uroko', '人魚の鱗', 'scale', '#e88ac0', { winHealPct: 15 });
q('tomuraigane', '葬列の鐘', 'bell', '#6a5a80', { openingDoom: 12 });
q('mari', '座敷童の手毬', 'wheel', '#e85a7a', {}, { incomePct: 12, winGold: 80 });
q('biwagami', '付喪神の琵琶', 'flute', '#a8683a', { techDraw: 2 });
q('kakashi', '一本足の案山子', 'statue', '#c8a050', { thirdBlock: 10, startEvade: 1 });

// --- the hoards of the four labyrinths: as strong as a treasure, without its price ---
const d = of('depth');
d('shiomitsu', '潮満珠', 'jewel', '#3a8ae0', { manaRegen: 25, turnDraw: 1 });
d('arashisuzu', '嵐封じの鈴', 'bell', '#4ac0b0', { startEvade: 1, startEnergy: 2, killEnergy: 1 });
d('shintetsu', '神鉄の心臓', 'stone', '#f08a3a', { turnEnergy: 1 });
d('honemen', '無明の面', 'mask', '#8a6ac8', { secondWind: 1, killHeal: 5, openingDoom: 8 });
export const RELICS: Record<string, RelicDef> = Object.fromEntries(list.map((x) => [x.id, x]));
