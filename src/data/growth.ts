import type { Effect, GrowthDef, LeaderMod, StatusId, Technique, Trait } from '../engine/types';
import { WARRIORS } from './warriors';

/**
 * How warriors develop. There is no attack or defence to raise: a level gives maximum HP, and at the milestones a trait
 * (特性) appears, sharpens or is joined by another. Traits work for the whole party while the warrior is standing, whoever leads.
 *   named warriors     Lv1 trait - Lv3 the same trait, stronger - Lv5 one of two paths, chosen by the player
 *                      - Lv7 the technique gains something - Lv10 the ability that defines them
 *   ordinary people    Lv1 trait - Lv4 stronger - Lv7 the technique gains something (their last level)
 * All numbers are PROVISIONAL. Descriptions are generated from the data.
 */
export const RUNGS = { named: { up: 3, path: 5, tech: 7, peak: 10 }, plain: { up: 4, path: Infinity, tech: 7, peak: Infinity } } as const;
type Mods = Partial<Record<LeaderMod, number>>;
type Rider = Effect | { mana: number };
const st = (status: StatusId, target: 'one' | 'all' | 'self' | 'allies', value: number): Effect => ({ type: 'status', status, target, value });
const guard = (value: number, target: 'self' | 'allies' = 'allies'): Effect => ({ type: 'block', target, value });
const heal = (value: number, target: 'self' | 'allies' = 'allies'): Effect => ({ type: 'heal', target, value });
const stars = (value: number): Effect => ({ type: 'create', id: 't_shuriken', value });
const kenki = (value: number): Effect => ({ type: 'kenki', value });
const cheaper = (mana: number): Rider => ({ mana });
const T = (name: string, mods: Mods): Trait => ({ name, mods });

export const GROWTH: Record<string, GrowthDef> = {};
/** hp per level, the first trait and its stronger form, the two paths, what the technique gains, the last ability */
const g = (id: string, hp: number, name: string, base: Mods, up: Mods, a: Trait, b: Trait, rider: Rider, peak: Trait) => { GROWTH[id] = { hp, trait: T(name, base), up: T(name, up), paths: [a, b], rider, peak }; };
const h = (id: string, hp: number, name: string, base: Mods, up: Mods, rider: Rider) => { GROWTH[id] = { hp, trait: T(name, base), up: T(name, up), rider }; };

// ===== 赤ノ国 =====
g('enjou', 4, '覇王の初太刀', { firstAttack: 5 }, { firstAttack: 10 }, T('剣気解放', { startKenki: 3 }), T('陣頭指揮', { startEnergy: 1 }), kenki(8), T('天下の剣', { comboEnergy: 1 }));
g('akane', 4, '舞い薙刀', { combo3Block: 3 }, { combo3Block: 5 }, T('紅葉の足運び', { combo3Draw: 1 }), T('返す刃', { riposteTurn: 3 }), guard(10), T('百花繚乱', { combo3Strike: 8 }));
g('gondou', 6, '大盾', { selfBlock: 4 }, { selfBlock: 8 }, T('盾の教え', { turnBlock: 2 }), T('受けて立つ', { selfTaunt: 1, selfThorns: 5 }), st('riposte', 'allies', 10), T('不動明王', { keepBlockPct: 50 }));
g('benimaru', 4, '田の恵み', { winHealPct: 5 }, { winHealPct: 10 }, T('踏ん張り', { thirdBlock: 10 }), T('分捕り飯', { killHeal: 4 }), heal(6), T('五穀豊穣', { turnHeal: 3 }));
g('tsubame', 3, '抜刀の冴え', { critGauge: 1 }, { critGauge: 2 }, T('無念無想', { kenkiTurn: 1 }), T('居合腰', { firstAttack: 9 }), kenki(6), T('秘剣開眼', { combo3Strike: 6, critGauge: 2 }));
g('hiiragi', 3, '剣の目利き', { firstDraw: 1 }, { firstDraw: 2 }, T('剣理の書', { kenkiTurn: 1 }), T('間合いの教え', { shuffleBlock: 6 }), kenki(4), T('免許皆伝', { swordBonus: 2 }));
g('rasetsu', 5, '血の昂り', { desperate: 3 }, { desperate: 5 }, T('血を啜る', { attackHeal: 1 }), T('狂い咲き', { kenkiHurt: 1 }), st('power', 'self', 3), T('修羅', { woundedMight: 3 }));
// ===== 青ノ国 =====
g('kaidou', 4, '霧隠れ', { selfEvade: 1 }, { selfEvade: 1, startBlock: 5 }, T('逆巻く波', { techStrike: 10 }), T('幻の陣', { openerWeak: 1 }), st('weak', 'all', 2), T('蒼龍', { turnEcho: 1 }));
g('shizuku', 3, '癒しの手', { mendTurn: 3 }, { mendTurn: 5 }, T('清めの水', { winHealPct: 8 }), T('水鏡', { startEvade: 1 }), { type: 'cleanse' }, T('慈雨', { healBonus: 3 }));
g('isogai', 6, '荒武者の血', { selfHeal: 2 }, { selfHeal: 4 }, T('大網', { trapBonus: 5 }), T('荒波越え', { turnHeal: 2 }), st('trap', 'all', 16), T('大鯨', { maxHpPct: 15 }));
g('shigure', 3, '影走り', { selfEvade: 1 }, { selfEvade: 1, evadeStrike: 6 }, T('影縫いの糸', { openerWeak: 1 }), T('忍び足', { firstDraw: 1 }), stars(3), T('残影', { selfEvade3: 1, evadeDraw: 1 }));
g('aomine_h', 5, '城代の備え', { turnBlock: 1 }, { turnBlock: 2 }, T('雪隠れ', { selfEvade3: 1 }), T('白嶺の檄', { openingWeak: 1 }), guard(12), T('難攻不落', { keepBlockPct: 50 }));
g('minamo', 3, '狙い澄まし', { critGauge: 1 }, { critGauge: 2 }, T('早矢', { zeroBonus: 2 }), T('毒矢', { attackPoison: 1 }), st('vuln', 'all', 2), T('扇の的', { startFocus: 1, critGauge: 1 }));
g('suishaya', 3, '倹約', { winGold: 60 }, { winGold: 120 }, T('算盤勘定', { tenthEnergy: 1 }), T('値切り', { techCost: 20 }), { type: 'draw', value: 2 }, T('大商い', { turnDraw: 1 }));
// ===== 黄ノ国 =====
g('kinjou', 4, '黄金の霊気', { manaRegen: 6 }, { manaRegen: 12 }, T('獅子の牙', { manaStrike: 2 }), T('獅子の鬣', { manaBlock: 1 }), { type: 'summon', kind: 'random', value: 2 }, T('百獣の王', { fullManaBonus: 3, techBonus: 6 }));
g('kohaku', 3, '式の使い手', { startShiki: 1 }, { startShiki: 1, shikiBonus: 1 }, T('式寄せ', { summonBlock: 3 }), T('陰の理', { magicBonus: 2 }), { type: 'summon', kind: 'random', value: 2 }, T('十二天将', { turnShiki: 1 }));
g('raizan', 6, '荒行', { techBonus: 6 }, { techBonus: 12 }, T('雷鼓', { techBlock: 8 }), T('怒りの鉄槌', { techEnergy: 1 }), cheaper(30), T('金剛杵', { techStrike: 16 }));
g('tsubaki', 3, '呪いの調合', { doomBonus: 2 }, { doomBonus: 4 }, T('呪いの花弁', { turnDoom: 3 }), T('蝕み', { illBonus: 2 }), st('bleed', 'all', 6), T('呪華絢爛', { doomSpread: 15, openingDoom: 6 }));
g('kogane_t', 4, '先駆け', { startEnergy: 1 }, { startEnergy: 1, firstAttack: 5 }, T('蹴散らし', { openerVuln: 1 }), T('雷を纏う', { techStrike: 12 }), { type: 'energy', value: 2 }, T('天下の騎将', { killEnergy: 1, killMana: 20 }));
g('inaho_m', 4, '里の備え', { blockBonus: 1 }, { blockBonus: 1, turnHeal: 1 }, T('実りの秋', { winHealPct: 8 }), T('案山子の式', { startShiki: 1, summonBlock: 2 }), st('regen', 'allies', 3), T('黄金の稲穂', { blockBonus: 2 }));
g('gojuu_e', 4, '護摩の火', { exhaustBlock: 2 }, { exhaustBlock: 3 }, T('経の功徳', { exhaustMana: 10 }), T('五色の結界', { manaBlock: 1 }), st('regen', 'allies', 3), T('五重の塔', { exhaustDraw: 1 }));
// ===== 黒ノ国 =====
g('tenzen', 4, '砲術の要', { startAmmo: 1 }, { startAmmo: 2 }, T('三段の極意', { volley: 7 }), T('天元の守り', { startBlock: 9 }), { type: 'load', value: 3 }, T('天下の筒音', { barrage: 6 }));
g('hibiki', 3, '火薬の申し子', { splashBonus: 3 }, { splashBonus: 6 }, T('連べ撃ち', { shotStrike: 2 }), T('焙烙仕込み', { killAmmo: 2 }), st('vuln', 'all', 2), T('百発百中', { critGauge: 2 }));
g('izayoi', 3, '息を殺す', { startFocus: 1 }, { startFocus: 1, critGauge: 1 }, T('急所を知る', { vulnBonus: 4 }), T('闇に潜む', { selfEvade: 1 }), st('vuln', 'one', 3), T('一射絶命', { firstAttack: 14 }));
g('goroza', 6, '大筒の備え', { startCannon: 8 }, { startCannon: 14 }, T('火蓋の号令', { cannonBonus: 5 }), T('据え物の守り', { bigBlock: 4 }), { type: 'fire', value: 1 }, T('百門の轟き', { barrage: 6 }));
g('chizuru', 3, '目分量', { powderTurn: 2 }, { powderTurn: 3 }, T('湿らぬ火薬', { startAmmo: 2 }), T('煙幕', { openingWeak: 1 }), st('weak', 'all', 2), T('神火の調合', { powderTurn: 4 }));
g('ishido', 4, '普請の手際', { turnBlock: 1 }, { turnBlock: 2 }, T('土塁', { thirdBlock: 12 }), T('弾除け', { loadBlock: 2 }), guard(10), T('難攻不落の砲台', { keepBlockPct: 40, barrage: 3 }));
g('suzume', 3, '早合づくり', { startAmmo: 1 }, { startAmmo: 3 }, T('手を止めない', { loadTurn: 1 }), T('最後の一発', { emptyLoad: 2 }), { type: 'draw', value: 2 }, T('千の弾', { volley: 9 }));
g('danzou', 5, '組頭の目', { killAmmo: 1 }, { killAmmo: 2 }, T('釣瓶の下知', { volley: 6 }), T('分捕り上手', { winGold: 120 }), { type: 'load', value: 3 }, T('歴戦の組', { gunBonus: 2 }));
g('r_tetsu', 4, '大筒の心得', { bigBonus: 2 }, { bigBonus: 5 }, T('弾鋳り', { startAmmo: 2 }), T('具足師', { startBlock: 8 }), st('vuln', 'one', 3), T('国崩しの匠', { bigCheap: 1 }));
// ===== 各国の名将 =====
// --- 赤ノ国 ---
g('m_homura', 4, '燃え立つ初太刀', { firstAttack: 4 }, { firstAttack: 8 }, T('火の粉', { kenkiTurn: 1 }), T('燃え移り', { combo3Strike: 6 }), st('bleed', 'all', 4), T('大火', { might: 3 }));
g('m_suzaku', 3, '舞い納め', { combo3Block: 2 }, { combo3Block: 4 }, T('三の舞', { combo3Draw: 1 }), T('袖の構え', { thirdBlock: 10 }), { type: 'draw', value: 1 }, T('朱雀天翔', { attackBlock: 2 }));
g('m_hibashiri', 3, '早駆け', { firstDraw: 1 }, { firstDraw: 1, firstAttack: 4 }, T('先陣', { startEnergy: 1 }), T('息継ぎ', { emptyDraw: 1 }), { type: 'energy', value: 1 }, T('神速', { tenthEnergy: 2 }));
g('m_okon', 4, '勝ち酒', { killHeal: 3 }, { killHeal: 6 }, T('生き血', { attackHeal: 1 }), T('手数の槍', { zeroBonus: 2 }), heal(10, 'self'), T('鬼灯の灯', { killEnergy: 1, might: 1 }));
g('m_sekishuu', 3, '切り返し', { riposteTurn: 2 }, { riposteTurn: 4 }, T('後の先', { riposteDraw: 1 }), T('見切りの間', { startEvade: 1 }), st('riposte', 'self', 12), T('無刀の境地', { riposteKeep: 1 }));
g('m_gurenbou', 5, '焼けた肌', { selfThorns: 3 }, { selfThorns: 6 }, T('血の護摩', { bloodStrike: 4 }), T('火傷の功', { turnHeal: 2 }), cheaper(20), T('紅蓮の業', { woundedMight: 4 }));
g('m_tachibana', 4, '鯉口', { startKenki: 2 }, { startKenki: 4 }, T('気の鎧', { kenkiGuard: 2 }), T('抜き打ち', { firstAttack: 8 }), kenki(4), T('剣気充満', { kenkiTurn: 2 }));
g('m_yagura', 6, '分厚い胴', { selfBlock: 5 }, { selfBlock: 9 }, T('二の門', { thirdBlock: 12 }), T('鉄張り', { armor: 1 }), st('taunt', 'self', 1), T('落ちぬ門', { keepBlockPct: 40, turnBlock: 2 }));
g('m_kagari', 3, '焼け跡', { openingBleed: 2 }, { openingBleed: 5 }, T('古傷を開く', { bleedBonus: 2 }), T('鋸刃', { attackBleed: 1 }), st('vuln', 'all', 1), T('消えぬ熾火', { bleedKeep: 1, openingBleed: 4 }));
g('m_musashino', 4, '我流', { critGauge: 1 }, { critGauge: 1, might: 1 }, T('三連の型', { combo3Strike: 7 }), T('脇差の冴え', { zeroBonus: 3 }), st('focus', 'self', 1), T('荒野の果て', { comboEnergy: 1, critGauge: 1 }));
// --- 青ノ国 ---
g('m_ryuusui', 4, '受け流し', { evadeStrike: 4 }, { evadeStrike: 8 }, T('流れの先', { evadeDraw: 1 }), T('水鏡の盾', { turnBlock: 2 }), st('evade', 'self', 1), T('明鏡止水', { turnEvade: 1 }));
g('m_isaribi', 4, '仕掛け網', { trapBonus: 2 }, { trapBonus: 5 }, T('夜ごとの網', { turnTrap: 3 }), T('まどわしの灯', { openingWeak: 1 }), { type: 'draw', value: 1 }, T('尽きぬ網', { trapKeep: 40 }));
g('m_shirasagi', 3, '羽休め', { turnHeal: 1 }, { turnHeal: 3 }, T('重ね袖', { blockBonus: 1 }), T('薄氷の足', { startEvade: 1 }), heal(6), T('白鷺の守り', { skillBlock: 2 }));
g('m_unabara', 6, '海の男', { selfHeal: 2 }, { selfHeal: 5 }, T('大銛', { bigBonus: 4 }), T('荒海育ち', { maxHpPct: 8 }), heal(16, 'self'), T('鯨の背', { bigBonus: 5, bigBlock: 4 }));
g('m_kirishima', 3, '暗器の扱い', { ninjaBonus: 1 }, { ninjaBonus: 2 }, T('塗り刃', { attackPoison: 1 }), T('霧隠れの術', { selfEvade: 1 }), st('evade', 'self', 1), T('千の刃', { zeroBonus: 3 }));
g('m_kurage', 3, '毒の触れ', { openingPoison: 2 }, { openingPoison: 4 }, T('濃い毒', { poisonBonus: 2 }), T('漂う毒', { turnPoison: 2 }), st('weak', 'all', 1), T('抜けぬ棘', { poisonKeep: 1 }));
g('m_fukami', 3, '往診', { winHealPct: 4 }, { winHealPct: 8 }, T('よく効く薬', { healBonus: 2 }), T('手当て', { mendTurn: 4 }), st('regen', 'allies', 3), T('起死の一服', { secondWind: 1, healBonus: 2 }));
g('m_namikiri', 4, '隠し手裏剣', { startStar: 1 }, { startStar: 2 }, T('舟端の投げ手', { turnStar: 1 }), T('捨て身の櫂', { discardStrike: 3 }), stars(2), T('波を切る', { turnDraw: 1, startStar: 1 }));
g('m_tsurara', 3, '氷の狙い', { vulnBonus: 2 }, { vulnBonus: 4 }, T('霜柱', { openingVuln: 1 }), T('静かな呼吸', { critGauge: 1 }), st('vuln', 'all', 1), T('極寒の弦', { openingWeak: 1, vulnBonus: 3 }));
g('m_utsuho', 4, '庭の罠', { turnTrap: 2 }, { turnTrap: 4 }, T('深い穴', { trapBonus: 4 }), T('からくり塀', { cardBlock: 1 }), guard(10), T('終わらぬ罠', { trapKeep: 50, trapBonus: 2 }));
// --- 黄ノ国 ---
g('m_narukami', 4, '帯びた雷', { techStrike: 5 }, { techStrike: 10 }, T('遠雷', { techEnergy: 1 }), T('雷雲', { manaRegen: 8 }), cheaper(20), T('鳴神', { techBonus: 14 }));
g('m_tsukuyo', 3, '月の満ち欠け', { manaRegen: 4 }, { manaRegen: 8 }, T('静かな術', { skillMana: 3 }), T('術の余韻', { techDraw: 1 }), { type: 'energy', value: 1 }, T('満月', { turnDraw: 1, manaRegen: 6 }));
g('m_hotaru', 3, '小さな灯', { shikiBonus: 1 }, { shikiBonus: 2 }, T('灯の囲い', { summonBlock: 3 }), T('先触れの灯', { startShiki: 1 }), { type: 'summon', kind: 'random', value: 1 }, T('蛍合戦', { shikiSlots: 1, shikiBonus: 1 }));
g('m_donkai', 5, '焚き上げ', { exhaustBlock: 1 }, { exhaustBlock: 3 }, T('火の礫', { exhaustStrike: 4 }), T('厄を背負う', { junkBlock: 4 }), { type: 'cleanse' }, T('千日満願', { exhaustMana: 8, exhaustBlock: 2 }));
g('m_kinugasa', 3, '呪いの糸', { turnDoom: 2 }, { turnDoom: 4 }, T('強い縒り', { doomBonus: 3 }), T('口封じ', { openingSeal: 1 }), st('weak', 'one', 2), T('絡む因果', { doomSpread: 20 }));
g('m_shishio', 5, '馬上の一撃', { firstAttack: 5 }, { firstAttack: 9 }, T('駆け出し', { startEnergy: 1 }), T('討って霊気', { killMana: 15 }), st('vuln', 'one', 2), T('獅子奮迅', { openingPower: 2, killEnergy: 1 }));
g('m_byakue', 3, '清めの塩', { startBlock: 3 }, { startBlock: 7 }, T('湯殿', { winHealPct: 8 }), T('祟り返し', { illBonus: 2 }), { type: 'cleanse' }, T('斎の庭', { turnHeal: 3, startBlock: 5 }));
g('m_koyomi', 3, '日取り', { techCost: 8 }, { techCost: 15 }, T('守りの日', { techBlock: 7 }), T('暦を繰る', { shuffleEnergy: 1 }), { type: 'energy', value: 1 }, T('天赦日', { turnEcho: 1, techCost: 5 }));
g('m_magatama', 3, '寄り来る魂', { startShiki: 1 }, { startShiki: 1, summonBlock: 2 }, T('祟る声', { turnDoom: 2 }), T('魂の力', { shikiBonus: 1 }), guard(8), T('八十の魂', { turnShiki: 1, summonBlock: 1 }));
g('m_inazuma', 6, '厚い胸板', { selfArmor: 1 }, { selfArmor: 3 }, T('四股', { techStrike: 9 }), T('ちゃんこ', { maxHpPct: 8 }), st('stun', 'one', 1), T('横綱相撲', { armor: 2, techEnergy: 1 }));
// --- 黒ノ国 ---
g('m_sumibi', 4, '飛び火', { splashBonus: 2 }, { splashBonus: 5 }, T('斉射の型', { volley: 5 }), T('薬込め', { powderTurn: 2 }), { type: 'load', value: 2 }, T('一粒万火', { gunSplash: 1 }));
g('m_tsutsumori', 6, '据え付け', { cannonBonus: 2 }, { cannonBonus: 5 }, T('朝の一発', { startCannon: 10 }), T('重い腰', { bigBlock: 3 }), { type: 'fire', value: 1 }, T('番人の砲列', { barrage: 4, cannonBonus: 3 }));
g('m_karasuba', 3, '烏の勘', { critGauge: 1 }, { critGauge: 1, vulnBonus: 2 }, T('止まり木', { startFocus: 1 }), T('印を付ける', { openerVuln: 1 }), { type: 'crit', value: 3 }, T('射抜く黒羽', { gunThrough: 1 }));
g('m_haiai', 3, '目つぶし', { openerWeak: 1 }, { openerWeak: 1, startBlock: 4 }, T('灰の薬', { powderTurn: 2 }), T('煙に消える', { startEvade: 1 }), guard(8), T('大煙幕', { openingWeak: 1, powderTurn: 3 }));
g('m_hayami', 4, '出会い頭', { firstAttack: 3 }, { firstAttack: 7 }, T('倒して込める', { killAmmo: 1 }), T('一番駆け', { startEnergy: 1 }), { type: 'draw', value: 1 }, T('駆け撃ち', { shotStrike: 3 }));
g('m_teppeki', 6, '楯の陰で込める', { loadBlock: 1 }, { loadBlock: 3 }, T('重ね楯', { armor: 1 }), T('棘の楯', { thorns: 2 }), st('taunt', 'self', 1), T('鉄の壁', { turnBlock: 3, armor: 1 }));
g('m_otowa', 3, '音を追う', { shotStrike: 1 }, { shotStrike: 3 }, T('息づかい', { critGauge: 1 }), T('気配を消す', { selfEvade3: 1 }), { type: 'crit', value: 2 }, T('心の音', { critGauge: 1, shotStrike: 2 }));
g('m_nawate', 3, '腰の弾帯', { ammoMax: 1 }, { ammoMax: 3 }, T('手早い込め', { loadTurn: 1 }), T('空撃ちの備え', { emptyLoad: 2 }), { type: 'energy', value: 1 }, T('火縄の輪', { volley: 7, ammoMax: 1 }));
g('m_namari', 5, '太い腕', { bigBonus: 2 }, { bigBonus: 4 }, T('分捕り酒', { killHeal: 5 }), T('腰だめ', { bigBlock: 4 }), st('weak', 'all', 1), T('百斤の弾', { bigCheap: 1, bigBonus: 2 }));
g('m_yoizuki', 3, '物見', { firstDraw: 1 }, { firstDraw: 2 }, T('隙を知らせる', { openingVuln: 1 }), T('拾い物', { winGold: 100 }), { type: 'load', value: 2 }, T('宵の千里眼', { turnDraw: 1, vulnBonus: 2 }));
// ===== 無 =====
g('munechika', 4, '天元の型', { critGauge: 1 }, { critGauge: 2 }, T('桜吹雪', { combo3Strike: 6 }), T('桜の守り', { combo3Block: 4 }), st('power', 'self', 3), T('天元の一手', { turnEcho: 1 }));
g('kurogane_d', 5, '鉄の身', { selfArmor: 2 }, { selfArmor: 4 }, T('黒鉄の刃', { might: 1 }), T('黒鉄の盾', { armor: 1 }), { type: 'strip', target: 'one' }, T('独眼竜', { might: 2, armor: 1 }));
g('yubana', 3, '湯治', { winHealPct: 6 }, { winHealPct: 10 }, T('長湯', { turnHeal: 2 }), T('姉御の啖呵', { openerWeak: 1 }), { type: 'cleanse' }, T('起死回生の湯', { secondWind: 1 }));
g('takimaru', 6, '龍の鱗', { selfThorns: 3 }, { selfThorns: 6 }, T('滝の息', { techStrike: 10 }), T('龍気', { techBonus: 10 }), st('vuln', 'all', 2), T('昇り龍', { techEnergy: 1, techBonus: 8 }));
g('tengu', 4, '天狗の睨み', { openerVuln: 1 }, { openerVuln: 1, openerWeak: 1 }, T('風に乗る', { selfEvade3: 1 }), T('羽団扇', { techDraw: 2 }), cheaper(30), T('天狗礫', { illBonus: 3 }));
g('shuten', 6, '鬼の胃袋', { killHeal: 4 }, { killHeal: 8 }, T('酒宴の勢い', { startEnergy: 1 }), T('鬼の腕力', { bigBonus: 5 }), heal(24, 'self'), T('百鬼の頭領', { might: 2, attackHeal: 1 }));
g('kuzunoha', 3, '化かし', { openingSeal: 1 }, { openingSeal: 2 }, T('狐の嫁入り', { startEvade: 1 }), T('狐火の尾', { manaStrike: 2 }), st('weak', 'all', 2), T('九尾', { skillCheap: 1 }));
g('kodama', 6, '木漏れ日', { turnHeal: 1 }, { turnHeal: 2 }, T('深い根', { keepBlockPct: 25 }), T('森の怒り', { thorns: 3 }), guard(10), T('千年の大樹', { turnBlock: 4 }));
g('mukuro_o', 4, '冥い気配', { openingDoom: 5 }, { openingDoom: 10 }, T('道連れ', { doomSpread: 10 }), T('亡者の執念', { secondWind: 1 }), st('weak', 'one', 3), T('冥府の王', { turnDoom: 5 }));
g('sunagami', 6, '砂の身', { selfArmor: 2 }, { selfArmor: 4 }, T('流砂', { openerWeak: 1 }), T('砂壁', { thirdBlock: 10 }), st('trap', 'all', 12), T('砂漠の主', { turnBlock: 4 }));
g('sabaku', 4, '場数', { expPct: 10 }, { expPct: 25 }, T('二刀の冴え', { zeroBonus: 2 }), T('戦場の勘', { firstDraw: 1 }), st('vuln', 'one', 3), T('百戦錬磨', { combo3Draw: 1, might: 1 }));
g('tsuji', 3, '辻斬り', { openingBleed: 3 }, { openingBleed: 6 }, T('血の匂い', { bleedBonus: 2 }), T('居合の構え', { firstAttack: 9 }), st('focus', 'self', 1), T('修羅の剣', { bleedKeep: 1 }));
g('nagi', 4, '灯火', { firstDraw: 1 }, { firstDraw: 2 }, T('銛の名手', { vulnBonus: 3 }), T('凪の海', { startBlock: 7 }), st('trap', 'one', 24), T('夜明けの灯', { turnDraw: 1 }));
g('ishikura_g', 6, '石積み', { turnBlock: 1 }, { turnBlock: 2 }, T('大岩', { bigBonus: 4 }), T('石垣', { startBlock: 8 }), st('weak', 'all', 2), T('千人石', { bigBlock: 5 }));
g('kawataro', 4, '水の知恵', { techBlock: 4 }, { techBlock: 8 }, T('相撲好き', { techBonus: 10 }), T('河童の妙薬', { mendTurn: 3 }), st('vuln', 'one', 2), T('湖の主', { killMana: 30, killEnergy: 1 }));
g('okitsu', 3, '祝詞', { healBonus: 1 }, { healBonus: 2 }, T('海鳴り', { techBlock: 8 }), T('潮の恵み', { mendTurn: 3 }), st('regen', 'allies', 3), T('海神', { turnBlock: 4 }));
g('rikka', 3, '雪の肌', { openingWeak: 1 }, { openingWeak: 2 }, T('氷柱', { illBonus: 2 }), T('雪化粧', { startBlock: 7 }), st('vuln', 'all', 2), T('白い闇', { openerWeak: 1, armor: 2 }));
g('raiga', 4, '稲光', { zeroBonus: 1 }, { zeroBonus: 3 }, T('放電', { techStrike: 10 }), T('雷足', { startEnergy: 1 }), cheaper(25), T('雷獣', { comboEnergy: 1 }));
g('kogetsu', 3, '水月', { skillBlock: 1 }, { skillBlock: 1, startBlock: 5 }, T('月の舟', { techDraw: 2 }), T('さざ波', { shuffleBlock: 8 }), guard(12), T('湖心の月', { skillCheap: 1 }));
g('iwakura', 7, '岩の身', { selfBlock: 5 }, { selfBlock: 9 }, T('守人', { selfTaunt: 1, selfArmor: 2 }), T('遺跡の力', { techBlock: 8 }), guard(12), T('磐石', { armor: 2 }));
g('okimaru', 4, '水底の毒', { openingPoison: 2 }, { openingPoison: 4 }, T('引きずる手', { poisonSpread: 1 }), T('濡れ衣', { openerWeak: 1 }), st('weak', 'all', 2), T('船幽霊の群れ', { turnPoison: 2 }));
// ===== 流浪の武将 =====
g('r_musou', 4, '無心', { startFocus: 1 }, { startFocus: 1, firstDraw: 1 }, T('一刀', { bigBonus: 5 }), T('見切り', { riposteTurn: 3 }), cheaper(30), T('無想の境地', { critGauge: 3 }));
g('r_ayame', 3, '御庭番の目', { openingVuln: 1 }, { openingVuln: 2 }, T('影の護り', { startEvade: 1 }), T('口封じ', { openingSeal: 1 }), st('trap', 'one', 24), T('影の差配', { emptyDraw: 2 }));
g('r_daikoku', 3, '商い', { winGold: 100 }, { winGold: 180 }, T('人を育てる', { expPct: 25 }), T('大盤振る舞い', { startEnergy: 1 }), { type: 'gold', value: 120 }, T('豪商の采配', { shuffleEnergy: 1 }));
g('r_hanzou', 3, '忍具', { startStar: 1 }, { startStar: 2 }, T('影の刃', { zeroBonus: 2 }), T('煙に巻く', { discardBlock: 2 }), st('evade', 'self', 2), T('忍びの頭領', { turnStar: 1 }));
g('r_biwa', 3, '琵琶の音', { doomBonus: 2 }, { doomBonus: 4 }, T('無常の響き', { doomSpread: 12 }), T('鎮魂', { mendTurn: 3 }), st('seal', 'all', 2), T('耳なしの調べ', { turnDoom: 6 }));
// ===== 募兵で雇える人々 =====
h('ashigaru', 3, '槍衾の備え', { startBlock: 1 }, { startBlock: 3 }, guard(12, 'self'));
h('nobushi', 3, '荒くれ', { desperate: 1 }, { desperate: 2 }, st('bleed', 'one', 6));
h('c_chounin', 2, '顔が広い', { winGold: 20 }, { winGold: 40 }, st('weak', 'one', 2));
h('c_nouhei', 3, '百姓の足腰', { selfHeal: 1 }, { selfHeal: 2 }, heal(5));
h('c_miko', 2, '祈り', { mendTurn: 1 }, { mendTurn: 2 }, heal(5));
h('c_kusuri', 2, '薬箱', { winHealPct: 3 }, { winHealPct: 5 }, { type: 'cleanse' });
h('c_ryoushi', 2, '獣の急所', { vulnBonus: 1 }, { vulnBonus: 2 }, st('vuln', 'one', 2));
h('c_genin', 2, '忍び稽古', { startStar: 1 }, { startStar: 1, discardBlock: 1 }, st('evade', 'self', 2));
h('c_rounin', 3, '捨て鉢', { woundedMight: 1 }, { woundedMight: 2 }, st('power', 'self', 2));
h('c_yamabushi', 3, '行者の足', { techBlock: 2 }, { techBlock: 4 }, st('regen', 'allies', 2));
h('c_souhei', 4, '荒法師', { selfThorns: 2 }, { selfThorns: 4 }, guard(16, 'self'));
h('c_jizamurai', 3, '土地勘', { thirdBlock: 3 }, { thirdBlock: 6 }, guard(6));
h('c_aka', 3, '赤備え', { firstAttack: 3 }, { firstAttack: 5 }, kenki(4));
h('c_monjin', 3, '素振り', { startKenki: 1 }, { startKenki: 2 }, { type: 'draw', value: 2 });
h('c_onnamusha', 3, '薙刀組', { riposteTurn: 1 }, { riposteTurn: 2 }, guard(6));
h('c_ao', 3, '水際の守り', { selfBlock: 2 }, { selfBlock: 4 }, guard(12, 'self'));
h('c_suigun', 3, '仕掛け網', { openerWeak: 1 }, { openerWeak: 1, startBlock: 3 }, st('weak', 'all', 2));
h('c_ki', 3, '加護', { startBlock: 2 }, { startBlock: 5 }, st('power', 'self', 2));
h('c_deshi', 2, '式の手習い', { summonBlock: 1 }, { summonBlock: 2 }, { type: 'mana', value: 20 });
h('c_kitoushi', 2, '火の番', { exhaustBlock: 1 }, { exhaustBlock: 2 }, st('regen', 'allies', 2));
h('c_teppou', 2, '火縄の扱い', { firstAttack: 2 }, { firstAttack: 4 }, st('vuln', 'one', 2));
h('c_kuro', 3, '鉄の規律', { startBlock: 2 }, { startBlock: 4 }, guard(12, 'self'));
h('c_oozutsu', 3, '砲の手入れ', { cannonBonus: 2 }, { cannonBonus: 4 }, { type: 'load', value: 2 });
h('c_kiba', 3, '馬上の勢い', { firstAttack: 3 }, { firstAttack: 6 }, { type: 'energy', value: 2 });
h('c_ashigarudai', 4, '陣を固める', { thirdBlock: 4 }, { thirdBlock: 7 }, st('power', 'allies', 2));
h('c_samuraidai', 3, '采配', { openingPower: 1 }, { openingPower: 1, startBlock: 4 }, guard(10));
h('c_kaji', 3, '研ぎ', { bigBonus: 1 }, { bigBonus: 2 }, st('vuln', 'all', 2));
h('c_uranai', 2, '死相見', { openingDoom: 2 }, { openingDoom: 4 }, st('doom', 'one', 12));
h('c_hikyaku', 2, '早耳', { shuffleBlock: 3 }, { shuffleBlock: 5 }, { type: 'energy', value: 2 });
h('c_rikishi', 4, 'どっしり', { selfArmor: 1 }, { selfArmor: 3 }, guard(10));
h('c_biwa', 2, '語り', { techDraw: 1 }, { techDraw: 1, techBlock: 3 }, st('weak', 'all', 2));
h('c_karuwaza', 2, '身軽', { selfEvade: 1 }, { selfEvade: 1, evadeStrike: 4 }, stars(2));
h('c_shounin', 2, '目利き', { winGold: 30 }, { winGold: 60 }, { type: 'draw', value: 2 });
h('c_yumi', 2, '遠矢', { critGauge: 1 }, { critGauge: 1, firstAttack: 2 }, st('bleed', 'one', 6));
h('c_tabibito', 2, '健脚', { turnHeal: 1 }, { turnHeal: 1, startBlock: 2 }, { type: 'energy', value: 1 });
h('c_youjin', 3, '盾代わり', { selfBlock: 3 }, { selfBlock: 5 }, st('taunt', 'self', 1));
h('c_tosei', 2, '勝負勘', { firstAttack: 3 }, { firstAttack: 6 }, { type: 'draw', value: 2 });
h('c_sanzoku', 3, '略奪', { killHeal: 2 }, { killHeal: 3 }, st('bleed', 'all', 4));
h('c_burai', 3, '喧嘩慣れ', { desperate: 1 }, { desperate: 3 }, { type: 'draw', value: 2 });
h('c_youhei', 3, '戦慣れ', { bigBlock: 2 }, { bigBlock: 3 }, guard(10, 'self'));
h('c_musha', 3, '見切り', { selfEvade3: 1 }, { selfEvade3: 1, evadeStrike: 4 }, st('focus', 'self', 1));
h('c_annai', 2, '土地の目', { openerVuln: 1 }, { openerVuln: 1, startBlock: 2 }, st('vuln', 'one', 2));
h('c_gyofu', 3, '潮の勘', { trapBonus: 1 }, { trapBonus: 2 }, heal(5));
h('c_sendou', 2, '川の流れ', { techStrike: 3 }, { techStrike: 6 }, { type: 'next', what: 'draw', value: 2 });
h('c_funanori', 3, '波乗り', { startBlock: 2 }, { startBlock: 4 }, st('trap', 'all', 10));
h('c_sou', 2, '座禅', { mendTurn: 1 }, { mendTurn: 2 }, { type: 'cleanse' });
h('y_tanuki', 3, '腹鼓', { winGold: 20 }, { winGold: 40 }, st('weak', 'one', 3));
h('y_chouchin', 2, '灯り', { firstDraw: 1 }, { firstDraw: 1, openerWeak: 1 }, st('bleed', 'one', 6));
h('y_kooni', 4, '鬼の丈夫さ', { selfHeal: 1 }, { selfHeal: 3 }, st('vuln', 'one', 2));
h('y_kappa', 3, '河童の膏薬', { winHealPct: 3 }, { winHealPct: 6 }, st('regen', 'allies', 2));
h('y_tsukumo', 2, '長年の勘', { shuffleBlock: 2 }, { shuffleBlock: 4 }, guard(6));

// ---------- queries ----------
const rungs = (defId: string) => (GROWTH[defId]?.paths ? RUNGS.named : RUNGS.plain);
export const maxLevel = (defId: string): number => (GROWTH[defId]?.paths ? RUNGS.named.peak : RUNGS.plain.tech);
/** Whether a warrior has reached the fork but not taken a path yet. */
export const mustChoose = (w: { defId: string; level: number; path?: number }): boolean => !!GROWTH[w.defId]?.paths && w.level >= RUNGS.named.path && w.path === undefined;
/** The traits a warrior has at a level. */
export function traitsAt(defId: string, level: number, path?: number): Trait[] {
  const d = GROWTH[defId], r = rungs(defId);
  if (!d) return [];
  return [level >= r.up ? d.up : d.trait, ...(level >= r.path && d.paths && path !== undefined ? [d.paths[path]] : []), ...(level >= r.peak && d.peak ? [d.peak] : [])];
}
/** The technique as it is at a level: from the seventh on it does something more, or costs less. */
export function techniqueAt(defId: string, level: number): Technique {
  const t = WARRIORS[defId].technique, d = GROWTH[defId];
  if (!d || level < RUNGS.named.tech) return t;
  return 'mana' in d.rider ? { ...t, mana: t.mana - d.rider.mana } : { ...t, effects: [...t.effects, d.rider] };
}
export interface Rung { level: number; kind: 'trait' | 'up' | 'path' | 'tech' | 'peak'; traits: Trait[]; rider?: Rider }
/** The whole road ahead of a warrior, for the character screen. */
export function ladder(defId: string): Rung[] {
  const d = GROWTH[defId], r = rungs(defId);
  if (!d) return [];
  return [
    { level: 1, kind: 'trait', traits: [d.trait] }, { level: r.up, kind: 'up', traits: [d.up] },
    ...(d.paths ? [{ level: r.path, kind: 'path' as const, traits: d.paths }] : []),
    { level: r.tech, kind: 'tech', traits: [], rider: d.rider },
    ...(d.peak ? [{ level: r.peak, kind: 'peak' as const, traits: [d.peak] }] : []),
  ];
}
export const growthHp = (defId: string) => GROWTH[defId]?.hp ?? 2;
