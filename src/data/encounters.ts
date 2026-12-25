import type { EncounterDef, Terrain } from '../engine/types';

/**
 * Groups that hold the open country and raid from it. The first of the three leads and is the one seen on the map.
 * tier 1 stands near the great castles, tier 3 far from them. Every space gets a group that suits its ground.
 */
const en = (id: string, tier: 1 | 2 | 3, name: string, foes: [string, string, string], terrain: Terrain[], tip: string): EncounterDef => ({ id, name, foes, tier, terrain, tip });
const LAND: Terrain[] = ['plain', 'forest', 'waste', 'castle'];
export const ENCOUNTERS: EncounterDef[] = [
  // --- tier 1 ---
  en('nobushi3', 1, '山野の野武士', ['nobushi', 'nobushi', 'ashigaru'], ['plain', 'forest', 'mountain', 'sea', 'waste'], '数で押してくる。一人ずつ減らせ。'),
  en('oihagi', 1, '追い剥ぎ', ['nusubito', 'nobushi', 'nusubito'], [...LAND, 'sea'], '逃げられる前に盗人を倒せ。'),
  en('ochimusha', 1, '落ち武者の砦', ['tatemochi', 'ashigaru', 'ashigaru'], [...LAND, 'mountain'], '楯持ちから崩せ。'),
  en('kooni3', 1, '小鬼の喧嘩', ['kooni', 'kooni', 'kooni'], ['mountain', 'cave', 'forest'], '一体倒すと残りが怒る。均等に削れ。'),
  en('onibi3', 1, '鬼火の群れ', ['onibi', 'onibi', 'onibi'], ['forest', 'cave', 'waste', 'mountain'], '倒すたびに爆ぜる。防壁を忘れるな。'),
  en('kappa3', 1, '河童の川遊び', ['kogappa', 'kogappa', 'kogitsune'], ['sea', 'plain'], '癒やし合う。一体に集中せよ。'),
  en('kitsune3', 1, '狐の化かし合い', ['kogitsune', 'kogitsune', 'karakasa'], ['forest', 'plain'], '軽い攻撃で身かわしを剥がせ。'),
  en('gaikotsu3', 1, '亡者の行軍', ['gaikotsu', 'gaikotsu', 'ashigaru'], ['waste', 'cave', 'forest'], '骸は一度起き上がる。'),
  en('amayo', 1, '雨の夜道', ['karakasa', 'onibi', 'kogitsune'], ['plain', 'forest', 'sea'], '唐傘の前では、攻撃の札を選べ。'),
  en('yukiwarashi', 1, '雪の童', ['yukinko', 'yukinko', 'kooni'], ['mountain'], '気力を奪われる。軽い札が頼り。'),
  // --- tier 2 ---
  en('teppoutai', 2, '野の鉄砲衆', ['teppoushu', 'tatemochi', 'teppoushu'], [...LAND, 'mountain', 'sea'], '二合目の弾は防壁を貫く。'),
  en('taiko', 2, '陣太鼓の寄せ手', ['taikouchi', 'nobushi', 'nobushi'], [...LAND, 'mountain', 'sea'], '太鼓を止めろ。'),
  en('kayaku', 2, '火薬盗人', ['houkahei', 'nusubito', 'houkahei'], [...LAND, 'cave', 'sea'], '爆発は全員を巻き込む。'),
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
  en('seiei', 3, '主なき精鋭', ['taikouchi', 'teppoushu', 'tatemochi'], [...LAND, 'mountain', 'sea'], '誰から倒すかで、すべてが決まる。'),
  en('yamiuchi', 3, '闇討ち', ['nukenin', 'onmyoji', 'nukenin'], [...LAND, 'mountain', 'sea'], '霊力があるうちに術者を討て。'),
  en('fuchi', 3, '牛鬼の淵', ['ushioni', 'umibouzu', 'kogappa'], ['sea'], '角には大技、波には防壁。'),
  en('kumooni', 3, '蜘蛛と牛鬼', ['ushioni', 'tsuchigumo', 'tsuchigumo'], ['cave', 'forest'], '毒と棘の両方に備えよ。'),
  en('mayoi', 3, '迷いの道', ['noppera', 'shinigami', 'karakasa'], ['forest', 'plain', 'waste'], '霊力を奪われる前に使え。'),
  en('kemono', 3, '獣の宴', ['hihi', 'yamauba', 'hihi'], ['mountain', 'forest', 'plain'], '二つの大振りが交互に来る。'),
  en('honoo', 3, '炎の行列', ['wanyudo', 'onmyoji', 'wanyudo'], ['waste', 'plain', 'cave'], '短期決戦のみ。'),
  en('hakamori', 3, '砂の墓守', ['nurikabe', 'shinigami', 'gaikotsu'], ['waste', 'cave'], '壁の裏の死神を狙え。'),
  en('mukade2', 3, '百足の巣', ['oomukade', 'tsuchigumo', 'oomukade'], ['cave', 'waste', 'mountain'], '清めの塩があれば怖くない。'),
  en('yukiyama', 3, '雪の山路', ['yukinko', 'hihi', 'yukinko'], ['mountain'], '凍えた番に大振りが重なる。'),
];
export const ENCOUNTER: Record<string, EncounterDef> = Object.fromEntries(ENCOUNTERS.map((x) => [x.id, x]));

/** Who stands beside a named warrior of no nation. */
export const RETINUE: Record<string, [string, string]> = {
  munechika: ['tatemochi', 'teppoushu'], kurogane_d: ['tatemochi', 'taikouchi'], yubana: ['kogitsune', 'nobushi'], takimaru: ['kogappa', 'kogappa'],
  tengu: ['kamaitachi', 'karakasa'], shuten: ['kooni', 'kooni'], kuzunoha: ['kogitsune', 'kogitsune'], kodama: ['onibi', 'tsuchigumo'], mukuro_o: ['gaikotsu', 'shinigami'],
  sunagami: ['nurikabe', 'gaikotsu'], sabaku: ['nobushi', 'nusubito'], tsuji: ['nukenin', 'nobushi'], nagi: ['kogappa', 'nobushi'], ishikura_g: ['tatemochi', 'houkahei'],
  kawataro: ['kogappa', 'kogappa'], okitsu: ['umibouzu', 'kogappa'], rikka: ['yukinko', 'yukinko'], raiga: ['kamaitachi', 'onibi'], kogetsu: ['noppera', 'kogitsune'],
  iwakura: ['nurikabe', 'onmyoji'], okimaru: ['umibouzu', 'gaikotsu'], r_musou: ['nobushi', 'nobushi'], r_ayame: ['nukenin', 'nukenin'], r_daikoku: ['tatemochi', 'nusubito'],
  r_hanzou: ['nukenin', 'houkahei'], r_biwa: ['shinigami', 'noppera'], r_tetsu: ['teppoushu', 'ashigaru'],
};
