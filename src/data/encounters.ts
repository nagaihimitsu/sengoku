import type { EncounterDef, Party, Stage, Terrain } from '../engine/types';
import { LOCALS } from './homes';

/**
 * Groups that can turn up on any ground that suits them: where land that had an owner has fallen empty. The open country itself has people of its own, place
 * by place (homes.ts). The first of the three leads and is the one seen on the map.
 * The tier is the stage of the campaign (campaign.ts) at which a group is common: tier 1 holds the land at the start, tier 4 is the stuff of
 * legend. As the world moves on, a group gives way to one of the next tier; `grows` names its own elder form, and without one any
 * group that suits the ground may come.
 */
const en = (id: string, tier: Stage, name: string, foes: Party, terrain: Terrain[], tip: string, grows?: string): EncounterDef => ({ id, name, foes, tier, terrain, tip, ...(grows ? { grows } : {}) });
const LAND: Terrain[] = ['plain', 'forest', 'waste', 'castle'];
export const ENCOUNTERS: EncounterDef[] = [
  // Those who came down with a star of ill omen (engine/stars.ts): no ground of their own either, for they come from above. The first star falls at the second stage.
  en('hoshi2', 2, '凶星の見張り', ['hoshimori', 'hoshikuzu', 'hoshikuzu'], [], '星屑は、瞬いた次の番に降り注ぐ。先に払え。', 'hoshi3'),
  en('hoshi3', 3, '天兵の先陣', ['tenpeichou', 'hoshimori', 'hoshiyomi'], [], '札を使うたびに全員が打たれる。札の数を絞れ。', 'hoshi4'),
  en('hoshi4', 4, '荒星の巣', ['araboshi', 'hoshimori', 'hoshiyomi'], [], '長引くほど重くなる。荒星だけを狙え。'),
  // --- tier 1 ---
  en('nobushi3', 1, '山野の野武士', ['nobushi', 'nobushi', 'ashigaru'], ['plain', 'forest', 'mountain', 'sea', 'waste'], '数で押してくる。一人ずつ減らせ。'),
  en('oihagi', 1, '追い剥ぎ', ['nusubito', 'nobushi', 'nusubito'], [...LAND, 'sea'], '逃げられる前に盗人を倒せ。'),
  en('ochimusha', 1, '落ち武者の砦', ['tatemochi', 'ashigaru', 'ashigaru'], [...LAND, 'mountain'], '楯持ちから崩せ。'),
  en('kooni3', 1, '小鬼の喧嘩', ['kooni', 'kooni'], ['mountain', 'cave', 'forest'], '硬くて重い。一体ずつ全力で当たれ。', 'akaoni1'),
  en('onibi3', 1, '鬼火の群れ', ['onibi', 'onibi', 'onibi'], ['forest', 'cave', 'waste', 'mountain'], '隣へ燃え移る。みな弱らせてから、真ん中を消せ。', 'tsurube1'),
  en('kappa3', 1, '河童の川遊び', ['kogappa', 'kogappa', 'kogappa'], ['sea', 'plain'], '皿の水が傷を半分にする。攻めずに番を終えれば、礼を返して水をこぼす。', 'oogappa1'),
  en('kitsune3', 1, '狐の化かし合い', ['kogitsune', 'kogitsune', 'karakasa'], ['forest', 'plain'], '軽い攻撃で身かわしを剥がせ。', 'youko1'),
  en('gaikotsu3', 1, '亡者の行軍', ['gaikotsu', 'gaikotsu', 'gaikotsu'], ['waste', 'cave', 'forest'], '倒しても、二合たつと起き上がる。そろえて弱らせ、続けて倒せ。', 'musha1'),
  en('amayo', 1, '雨の夜道', ['karakasa', 'onibi', 'kogitsune'], ['plain', 'forest', 'sea'], '唐傘の前では、攻撃の札を選べ。'),
  en('yukiwarashi', 1, '雪の童', ['yukinko', 'yamainu', 'yamainu'], ['mountain', 'forest', 'plain'], '三合目に雪玉が来る。犬に構わず、押す子を先に止めよ。'),
  en('yamainu1', 1, '山犬の群れ', ['yamainu', 'yamainu', 'yamainu'], [...LAND, 'mountain', 'cave'], '群れるほど強い。数を減らせ。', 'ookami1'),
  en('inoshishi1', 1, '畑荒らし', ['inoshishi', 'saru', 'saru'], ['plain', 'forest', 'mountain', 'castle'], '猪が地を掻いたら、次の番に備えよ。', 'kibajishi1'),
  en('kaze', 1, '風の三兄弟', ['kama_ten', 'kamaitachi', 'kama_yaku'], ['mountain', 'plain', 'waste'], '一匹目が転ばせ、二匹目が斬り、三匹目は薬を塗ってくれる。誰から倒す。', 'karasu1'),
  en('nurikabe1', 1, '行き止まり', ['nurikabe', 'onibi', 'kogitsune'], ['plain', 'forest', 'cave', 'sea'], '壁が仲間の傷を半分にする。防壁を貫くか、剥がせ。'),
  // --- tier 2 ---
  en('youko1', 2, '妖狐の宴', ['youko', 'kogitsune', 'kogitsune'], ['forest', 'plain', 'castle'], '幻に惑わされる前に、妖狐を討て。', 'byakko1'),
  en('oogappa1', 2, '大河童の土俵', ['oogappa', 'kogappa', 'kogappa'], ['sea', 'plain'], '霊力を抜かれる前に使い切れ。', 'kurogappa1'),
  en('akaoni1', 2, '赤鬼の一党', ['akaoni', 'kooni'], ['mountain', 'cave', 'forest'], '金棒を担いだら、全員に防壁を。', 'gokusotsu1'),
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
  en('hitokui', 2, '山の人喰い', ['yamauba', 'kogitsune', 'kooni'], ['mountain', 'forest'], '最も弱った者を守れ。'),
  en('kumonosu', 2, '蜘蛛の巣', ['tsuchigumo', 'onibi', 'tsuchigumo'], ['cave', 'forest', 'mountain'], '重い札から糸に巻かれる。軽い攻撃札で切れ。'),
  en('soba', 2, '夜鳴き蕎麦', ['noppera', 'noppera'], ['plain', 'castle', 'forest', 'waste'], '次の手は見えない。だが、手の順はいつも同じ。', 'mayoi'),
  en('hinokuruma', 2, '火の車', ['wanyudo', 'onibi', 'onibi'], ['plain', 'waste', 'cave'], '輪入道は合を追うごとに強くなる。'),
  en('numanushi', 2, '沖の黒い影', ['umibouzu', 'kogappa', 'kogappa'], ['sea'], '泥が札の山を濁らせる。'),
  en('hihi1', 2, '狒々の縄張り', ['hihi', 'kooni'], ['mountain', 'forest'], '振り上げた腕を見逃すな。'),
  en('yomi', 2, '黄泉の使い', ['shinigami', 'gaikotsu', 'gaikotsu'], ['waste', 'cave', 'forest'], '死相が残りHPに届くと即座に倒れる。'),
  en('mukade1', 2, '百足退治', ['oomukade', 'gaikotsu', 'kooni'], ['cave', 'waste', 'mountain'], '毒が回る前に決めよ。'),
  // --- tier 3 ---
  en('byakko1', 3, '白狐の社', ['byakko', 'youko', 'youko'], ['forest', 'plain', 'castle'], '札の値が上がる。軽い札を残しておけ。', 'tenko1'),
  en('kurogappa1', 3, '黒河童の沼', ['kurogappa', 'oogappa', 'kurogappa'], ['sea', 'plain'], '傷を負うたび霊力を奪われる。', 'jigoku1'),
  en('gokusotsu1', 3, '地獄の番人', ['gokusotsu', 'akaoni'], ['mountain', 'cave', 'forest', 'waste'], '破れを受けた番に、業火が来る。', 'ootake1'),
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
  en('yukiyama', 3, '雪の山路', ['yukinko', 'hihi', 'higuma'], ['mountain'], '大振りをしのぎながら、三合目までに雪玉を止めよ。', 'ootake1'),
  // --- tier 4: legends ---
  en('tenko1', 4, '天狐の行列', ['tenko', 'byakko', 'byakko'], ['forest', 'plain', 'castle'], '手を出さなければ、行列は二合のあいだ通り過ぎる。その間に備えるか、尾が増える前に破るか。'),
  en('jigoku1', 4, '血の池の主', ['jigokugappa', 'kurogappa', 'kurogappa'], ['sea', 'plain', 'cave'], '防壁を切らすと、霊力まで空になる。'),
  en('ootake1', 4, '大嶽丸', ['ootake', 'gokusotsu'], ['mountain', 'cave', 'waste', 'castle'], '鬼神の姿になったら、手数で攻めよ。'),
  en('makami1', 4, '真神の森', ['makami', 'senbiki', 'senbiki'], ['forest', 'mountain', 'plain', 'waste'], '弱った者を庇いながら、群れを崩せ。'),
  en('gasha1', 4, 'がしゃどくろ', ['gasha', 'gaishou', 'musha_g'], ['waste', 'cave', 'castle'], '両の手が味方を握る。気力を残し、誰から助けるかを決めよ。'),
  en('orochi1', 4, '八岐ノ大蛇', ['orochi', 'mizuchi', 'mizuchi'], ['sea', 'cave'], '首が減れば噛みつきも減る。守るより、大蛇を攻めよ。'),
  en('daitengu1', 4, '鞍馬の天狗衆', ['daitengu', 'karasu', 'karasu'], ['mountain', 'forest'], '一番に使う札は五枚まで。'),
  en('kasha1', 4, '火車の葬列', ['kasha', 'wanyudo', 'shinigami'], ['waste', 'plain', 'cave'], '死相と炎。短く終わらせよ。'),
  en('jorou1', 4, '女郎蜘蛛の館', ['jorou', 'ushioni', 'tsuchigumo'], ['cave', 'forest', 'castle'], '糸の札は手札に残る。早めに使え。'),
  en('gedou1', 4, '外道丸', ['gedou', 'hitokiri', 'hitokiri'], ['plain', 'forest', 'mountain', 'sea', 'waste', 'castle', 'cave'], '斬り返しに備え、重い一枚で仕留めよ。'),
];
/** Every group there is, those of the single places included. */
export const ENCOUNTER: Record<string, EncounterDef> = Object.fromEntries([...ENCOUNTERS, ...LOCALS].map((x) => [x.id, x]));

/** Who stands beside a named warrior of no nation. */
export const RETINUE: Record<string, string[]> = {
  munechika: ['tatemochi', 'hitokiri'], kurogane_d: ['tatemochi', 'taikouchi'], yubana: ['kogitsune', 'nobushi'], takimaru: ['kogappa', 'kogappa'],
  tengu: ['kamaitachi', 'karakasa'], shuten: ['kooni'], kuzunoha: ['kogitsune', 'kogitsune'], kodama: ['onibi', 'tsuchigumo'], mukuro_o: ['gaikotsu', 'shinigami'],
  sunagami: ['gaikotsu', 'gaikotsu'], sabaku: ['nobushi', 'nusubito'], tsuji: ['nukenin', 'nobushi'], nagi: ['kogappa', 'nobushi'], ishikura_g: ['tatemochi', 'inoshishi'],
  kawataro: ['kogappa', 'kogappa'], okitsu: ['umibouzu', 'kogappa'], rikka: ['yukinko', 'yamainu'], raiga: ['kamaitachi', 'onibi'], kogetsu: ['noppera', 'kogitsune'],
  iwakura: ['kooni', 'onmyoji'], okimaru: ['umibouzu', 'gaikotsu'], r_musou: ['nobushi', 'nobushi'], r_ayame: ['nukenin', 'nukenin'], r_daikoku: ['tatemochi', 'nusubito'],
  r_hanzou: ['nukenin', 'nusubito'], r_biwa: ['shinigami', 'noppera'], r_tetsu: ['nobushi', 'ashigaru'], danzou: ['nobushi', 'tatemochi'],
};
