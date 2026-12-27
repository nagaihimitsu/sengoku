import type { EncounterDef, Stage, Terrain } from '../engine/types';

/**
 * Groups that hold the open country and raid from it. The first of the three leads and is the one seen on the map.
 * The tier is the stage of the campaign (campaign.ts) at which a group is common: tier 1 holds the land at the start, tier 4 is the stuff of
 * legend. As the world moves on, a group gives way to one of the next tier; `grows` names its own elder form, and without one any
 * group that suits the ground may come.
 */
const en = (id: string, tier: Stage, name: string, foes: [string, string, string], terrain: Terrain[], tip: string, grows?: string): EncounterDef => ({ id, name, foes, tier, terrain, tip, ...(grows ? { grows } : {}) });
const LAND: Terrain[] = ['plain', 'forest', 'waste', 'castle'];
export const ENCOUNTERS: EncounterDef[] = [
  // Farmers who have risen: only where land taken from a rival nation was left to itself (engine/unrest.ts), so no ground of their own. They turn on whoever drove them to it.
  en('ikki1', 1, '一揆勢', ['nobushi', 'taikouchi', 'nusubito'], [], '太鼓が鳴るたびに勢いを増す。打ち手から黙らせよ。', 'ikki2'),
  en('ikki2', 2, '筵旗の一揆', ['tatemochi', 'taikouchi', 'houkahei'], [], '楯の陰で太鼓が鳴る。楯持ちから崩せ。', 'ikki3'),
  en('ikki3', 3, '国一揆', ['hitokiri', 'taikouchi', 'houkahei'], [], '腕の立つ浪人が加わった。火薬と太鼓、どちらを先に止めるか。', 'ikki4'),
  en('ikki4', 4, '惣国一揆', ['gedou', 'taikouchi', 'tatemochi'], [], '国中の恨みが集まった。長引くほど手がつけられない。'),
  // Those who came down with a star of ill omen (engine/stars.ts): no ground of their own either, for they come from above. The first star falls at the second stage.
  en('hoshi2', 2, '凶星の見張り', ['hoshimori', 'hoshikuzu', 'hoshikuzu'], [], '星屑は、瞬いた次の番に降り注ぐ。先に払え。', 'hoshi3'),
  en('hoshi3', 3, '天兵の先陣', ['tenpeichou', 'hoshimori', 'hoshiyomi'], [], '札を使うたびに全員が打たれる。札の数を絞れ。', 'hoshi4'),
  en('hoshi4', 4, '荒星の巣', ['araboshi', 'hoshimori', 'hoshiyomi'], [], '長引くほど重くなる。荒星だけを狙え。'),
  // --- tier 1 ---
  en('nobushi3', 1, '山野の野武士', ['nobushi', 'nobushi', 'ashigaru'], ['plain', 'forest', 'mountain', 'sea', 'waste'], '数で押してくる。一人ずつ減らせ。'),
  en('oihagi', 1, '追い剥ぎ', ['nusubito', 'nobushi', 'nusubito'], [...LAND, 'sea'], '逃げられる前に盗人を倒せ。'),
  en('ochimusha', 1, '落ち武者の砦', ['tatemochi', 'ashigaru', 'ashigaru'], [...LAND, 'mountain'], '楯持ちから崩せ。'),
  en('kooni3', 1, '小鬼の喧嘩', ['kooni', 'kooni', 'kooni'], ['mountain', 'cave', 'forest'], '一体倒すと残りが怒る。均等に削れ。', 'akaoni1'),
  en('onibi3', 1, '鬼火の群れ', ['onibi', 'onibi', 'onibi'], ['forest', 'cave', 'waste', 'mountain'], '倒すたびに爆ぜる。防壁を忘れるな。', 'tsurube1'),
  en('kappa3', 1, '河童の川遊び', ['kogappa', 'kogappa', 'kogitsune'], ['sea', 'plain'], '癒やし合う。一体に集中せよ。', 'oogappa1'),
  en('kitsune3', 1, '狐の化かし合い', ['kogitsune', 'kogitsune', 'karakasa'], ['forest', 'plain'], '軽い攻撃で身かわしを剥がせ。', 'youko1'),
  en('gaikotsu3', 1, '亡者の行軍', ['gaikotsu', 'gaikotsu', 'ashigaru'], ['waste', 'cave', 'forest'], '骸は一度起き上がる。', 'musha1'),
  en('amayo', 1, '雨の夜道', ['karakasa', 'onibi', 'kogitsune'], ['plain', 'forest', 'sea'], '唐傘の前では、攻撃の札を選べ。'),
  en('yukiwarashi', 1, '雪の童', ['yukinko', 'yukinko', 'kooni'], ['mountain'], '気力を奪われる。軽い札が頼り。'),
  en('yamainu1', 1, '山犬の群れ', ['yamainu', 'yamainu', 'yamainu'], [...LAND, 'mountain', 'cave'], '群れるほど強い。数を減らせ。', 'ookami1'),
  en('inoshishi1', 1, '畑荒らし', ['inoshishi', 'saru', 'saru'], ['plain', 'forest', 'mountain', 'castle'], '猪が地を掻いたら、次の番に備えよ。', 'kibajishi1'),
  // --- tier 2 ---
  en('youko1', 2, '妖狐の宴', ['youko', 'kogitsune', 'kogitsune'], ['forest', 'plain', 'castle'], '幻に惑わされる前に、妖狐を討て。', 'byakko1'),
  en('oogappa1', 2, '大河童の土俵', ['oogappa', 'kogappa', 'kogappa'], ['sea', 'plain'], '霊力を抜かれる前に使い切れ。', 'kurogappa1'),
  en('akaoni1', 2, '赤鬼の一党', ['akaoni', 'kooni', 'kooni'], ['mountain', 'cave', 'forest'], '金棒を担いだら、全員に防壁を。', 'gokusotsu1'),
  en('ookami1', 2, '狼の狩り場', ['ookami', 'yamainu', 'yamainu'], [...LAND, 'mountain', 'cave'], '吠える前に、先頭の狼を落とせ。', 'senbiki1'),
  en('kibajishi1', 2, '牙猪と大熊', ['higuma', 'kibajishi', 'saru'], ['forest', 'mountain', 'plain'], '重い一撃が交互に来る。', 'onikuma1'),
  en('musha1', 2, '骸武者の陣', ['musha_g', 'gaikotsu', 'gaikotsu'], ['waste', 'cave', 'castle', 'forest'], '構えた番に斬りかかるな。', 'gaishou1'),
  en('karasu1', 2, '烏天狗の修験道', ['karasu', 'karasu', 'kamaitachi'], ['mountain', 'forest'], 'つむじ風で引く札が減る。', 'daitengu1'),
  en('tsurube1', 2, '釣瓶火の杉並木', ['tsurube', 'onibi', 'tsurube'], ['forest', 'cave', 'waste', 'mountain'], '続けて爆ぜる。防壁を厚く。', 'honoo'),
  en('teppoutai', 2, '野伏せりの頭目', ['tatemochi', 'nobushi', 'nukenin'], [...LAND, 'mountain', 'sea'], '楯の後ろの抜け忍が、弱った者を狙う。', 'seiei'),
  en('taiko', 2, '陣太鼓の寄せ手', ['taikouchi', 'nobushi', 'nobushi'], [...LAND, 'mountain', 'sea'], '太鼓を止めろ。'),
  en('kayaku', 2, '夜盗の一味', ['nusubito', 'nukenin', 'nusubito'], [...LAND, 'cave', 'sea'], '盗人は五合目に逃げる。その前に倒せ。'),
  en('nukenin2', 2, '抜け忍衆', ['nukenin', 'nusubito', 'nukenin'], ['forest', 'plain', 'mountain', 'sea'], '弱った者が狙われる。'),
  en('gehou', 2, '外法の祠', ['onmyoji', 'onibi', 'gaikotsu'], ['cave', 'forest', 'waste'], '術者を封じよ。'),
  en('kaze', 2, '風の三兄弟', ['kamaitachi', 'kamaitachi', 'kamaitachi'], ['mountain', 'plain', 'waste'], '浅い傷を重ねさせるな。'),
  en('hitokui', 2, '山の人喰い', ['yamauba', 'kogitsune', 'kooni'], ['mountain', 'forest'], '最も弱った者を守れ。'),
  en('kumonosu', 2, '蜘蛛の巣', ['tsuchigumo', 'onibi', 'tsuchigumo'], ['cave', 'forest'], '毒と糸。長居は無用。'),
  en('nurikabe1', 2, '行き止まり', ['nurikabe', 'onibi', 'kogitsune'], ['plain', 'forest', 'cave', 'sea'], '防壁を貫く札が効く。'),
  en('hinokuruma', 2, '火の車', ['wanyudo', 'onibi', 'onibi'], ['plain', 'waste', 'cave'], '輪入道は合を追うごとに強くなる。'),
  en('numanushi', 2, '沖の黒い影', ['umibouzu', 'kogappa', 'kogappa'], ['sea'], '泥が札の山を濁らせる。'),
  en('hihi1', 2, '狒々の縄張り', ['hihi', 'kooni', 'kooni'], ['mountain', 'forest'], '振り上げた腕を見逃すな。'),
  en('yomi', 2, '黄泉の使い', ['shinigami', 'gaikotsu', 'gaikotsu'], ['waste', 'cave', 'forest'], '死相が残りHPに届くと即座に倒れる。'),
  en('mukade1', 2, '百足退治', ['oomukade', 'gaikotsu', 'kooni'], ['cave', 'waste', 'mountain'], '毒が回る前に決めよ。'),
  // --- tier 3 ---
  en('byakko1', 3, '白狐の社', ['byakko', 'youko', 'youko'], ['forest', 'plain', 'castle'], '札の値が上がる。軽い札を残しておけ。', 'tenko1'),
  en('kurogappa1', 3, '黒河童の沼', ['kurogappa', 'oogappa', 'kurogappa'], ['sea', 'plain'], '傷を負うたび霊力を奪われる。', 'jigoku1'),
  en('gokusotsu1', 3, '地獄の番人', ['gokusotsu', 'akaoni', 'akaoni'], ['mountain', 'cave', 'forest', 'waste'], '破れを受けた番に、業火が来る。', 'ootake1'),
  en('senbiki1', 3, '千疋狼', ['senbiki', 'ookami', 'ookami'], [...LAND, 'mountain', 'cave'], '群れの頭を討てば、勢いは止まる。', 'makami1'),
  en('onikuma1', 3, '鬼熊の山', ['onikuma', 'kibajishi', 'onikuma'], ['forest', 'mountain', 'plain'], '傷が塞がる前に、一頭ずつ仕留めよ。', 'makami1'),
  en('mizuchi1', 3, '蛟の川', ['mizuchi', 'umibouzu', 'kurogappa'], ['sea'], '毒と泥で長引く。清めの塩が頼り。', 'orochi1'),
  en('gaishou1', 3, '亡者の軍勢', ['gaishou', 'musha_g', 'gaikotsu'], ['waste', 'cave', 'castle', 'forest'], '骸将がいる限り、骸は戻ってくる。', 'gasha1'),
  en('hitokiri1', 3, '人斬りの夜', ['hitokiri', 'nukenin', 'hitokiri'], [...LAND, 'mountain', 'sea'], '攻撃札は二枚で止めよ。', 'gedou1'),
  en('seiei', 3, '主なき精鋭', ['taikouchi', 'hitokiri', 'tatemochi'], [...LAND, 'mountain', 'sea'], '誰から倒すかで、すべてが決まる。', 'gedou1'),
  en('yamiuchi', 3, '闇討ち', ['nukenin', 'onmyoji', 'nukenin'], [...LAND, 'mountain', 'sea'], '霊力があるうちに術者を討て。'),
  en('fuchi', 3, '牛鬼の淵', ['ushioni', 'umibouzu', 'kogappa'], ['sea'], '角には大技、波には防壁。'),
  en('kumooni', 3, '蜘蛛と牛鬼', ['ushioni', 'tsuchigumo', 'tsuchigumo'], ['cave', 'forest'], '毒と棘の両方に備えよ。'),
  en('mayoi', 3, '迷いの道', ['noppera', 'shinigami', 'karakasa'], ['forest', 'plain', 'waste'], '霊力を奪われる前に使え。'),
  en('kemono', 3, '獣の宴', ['hihi', 'yamauba', 'hihi'], ['mountain', 'forest', 'plain'], '二つの大振りが交互に来る。'),
  en('honoo', 3, '炎の行列', ['wanyudo', 'onmyoji', 'wanyudo'], ['waste', 'plain', 'cave'], '短期決戦のみ。'),
  en('hakamori', 3, '砂の墓守', ['nurikabe', 'shinigami', 'gaikotsu'], ['waste', 'cave'], '壁の裏の死神を狙え。'),
  en('mukade2', 3, '百足の巣', ['oomukade', 'tsuchigumo', 'oomukade'], ['cave', 'waste', 'mountain'], '清めの塩があれば怖くない。'),
  en('yukiyama', 3, '雪の山路', ['yukinko', 'hihi', 'yukinko'], ['mountain'], '凍えた番に大振りが重なる。', 'ootake1'),
  // --- tier 4: legends ---
  en('tenko1', 4, '天狐の行列', ['tenko', 'byakko', 'byakko'], ['forest', 'plain', 'castle'], '天狐は二つの姿を持つ。大技を一つ残しておけ。'),
  en('jigoku1', 4, '血の池の主', ['jigokugappa', 'kurogappa', 'kurogappa'], ['sea', 'plain', 'cave'], '防壁を切らすと、霊力まで空になる。'),
  en('ootake1', 4, '大嶽丸', ['ootake', 'gokusotsu', 'gokusotsu'], ['mountain', 'cave', 'waste', 'castle'], '鬼神の姿になったら、手数で攻めよ。'),
  en('makami1', 4, '真神の森', ['makami', 'senbiki', 'senbiki'], ['forest', 'mountain', 'plain', 'waste'], '弱った者を庇いながら、群れを崩せ。'),
  en('gasha1', 4, 'がしゃどくろ', ['gasha', 'gaishou', 'musha_g'], ['waste', 'cave', 'castle'], '骸は何度でも集まる。大骸だけを狙え。'),
  en('orochi1', 4, '八岐ノ大蛇', ['orochi', 'mizuchi', 'mizuchi'], ['sea', 'cave'], '毒が回る前に、鱗を貫け。'),
  en('daitengu1', 4, '鞍馬の天狗衆', ['daitengu', 'karasu', 'karasu'], ['mountain', 'forest'], '一番に使う札は五枚まで。'),
  en('kasha1', 4, '火車の葬列', ['kasha', 'wanyudo', 'shinigami'], ['waste', 'plain', 'cave'], '死相と炎。短く終わらせよ。'),
  en('jorou1', 4, '女郎蜘蛛の館', ['jorou', 'ushioni', 'tsuchigumo'], ['cave', 'forest', 'castle'], '糸の札は手札に残る。早めに使え。'),
  en('gedou1', 4, '外道丸', ['gedou', 'hitokiri', 'hitokiri'], ['plain', 'forest', 'mountain', 'sea', 'waste', 'castle', 'cave'], '斬り返しに備え、重い一枚で仕留めよ。'),
];
export const ENCOUNTER: Record<string, EncounterDef> = Object.fromEntries(ENCOUNTERS.map((x) => [x.id, x]));

/** Who stands beside a named warrior of no nation. */
export const RETINUE: Record<string, [string, string]> = {
  munechika: ['tatemochi', 'hitokiri'], kurogane_d: ['tatemochi', 'taikouchi'], yubana: ['kogitsune', 'nobushi'], takimaru: ['kogappa', 'kogappa'],
  tengu: ['kamaitachi', 'karakasa'], shuten: ['kooni', 'kooni'], kuzunoha: ['kogitsune', 'kogitsune'], kodama: ['onibi', 'tsuchigumo'], mukuro_o: ['gaikotsu', 'shinigami'],
  sunagami: ['nurikabe', 'gaikotsu'], sabaku: ['nobushi', 'nusubito'], tsuji: ['nukenin', 'nobushi'], nagi: ['kogappa', 'nobushi'], ishikura_g: ['tatemochi', 'inoshishi'],
  kawataro: ['kogappa', 'kogappa'], okitsu: ['umibouzu', 'kogappa'], rikka: ['yukinko', 'yukinko'], raiga: ['kamaitachi', 'onibi'], kogetsu: ['noppera', 'kogitsune'],
  iwakura: ['kooni', 'onmyoji'], okimaru: ['umibouzu', 'gaikotsu'], r_musou: ['nobushi', 'nobushi'], r_ayame: ['nukenin', 'nukenin'], r_daikoku: ['tatemochi', 'nusubito'],
  r_hanzou: ['nukenin', 'nusubito'], r_biwa: ['shinigami', 'noppera'], r_tetsu: ['nobushi', 'ashigaru'], danzou: ['nobushi', 'tatemochi'],
};
