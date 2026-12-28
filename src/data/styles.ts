import type { CardDef, MajorId } from '../engine/types';
import { CARDS } from './cards';

/**
 * Styles (流派): the ways a nation's cards add up to a deck. Every regular card of a nation belongs to at least one, and every style has
 * what it takes to win by itself: several ways to set its mechanic going, something that grows during a long fight, a way to stay
 * alive meanwhile and a finish. tests/styles.test.ts holds the pool to that. The reasoning behind each is in docs/STYLES.md.
 *
 *   key      what the deck is built around: see one of these early and the style is open
 *   support  sets the mechanic going, keeps cards and energy coming, keeps the party alive
 *   payoff   turns what has been gathered into victory
 *   free     colourless cards that serve it as well
 */
export interface StyleDef {
  id: string; nation: MajorId; name: string; /** two characters for the foot of a card */ short: string;
  /** What it lives on, how a fight goes, how it beats a lord, and what stops it: read by the player. */
  core: string; flow: string; win: string; weak: string;
  key: string[]; support: string[]; payoff: string[]; free: string[];
}
const of = (nation: MajorId) => (id: string, name: string, short: string, core: string, flow: string, win: string, weak: string, key: string, support: string, payoff: string, free: string): StyleDef =>
  ({ id, nation, name, short, core, flow, win, weak, key: key.split(' '), support: support.split(' '), payoff: payoff.split(' '), free: free.split(' ') });
const red = of('red'), blue = of('blue'), yellow = of('yellow'), black = of('black');

export const STYLES: StyleDef[] = [
  // ----- 剣術
  red('kiha', '気刃流', '気刃', '剣気をため、ためた剣気をまとめて放つ',
    '剣気をためる札で一撃を重くしつつ、手数の多い札で上乗せを何度も乗せる。危ない番は「気の鎧」と「正眼の構え」でしのぐ。',
    '「明鏡止水」で剣気を倍にし、「気刃」「気刃嵐」で一気に放つ。「二刀流」なら二度。「納刀」があれば半分が残り、すぐ次を狙える。',
    '立ち上がりが遅い。放った直後は一撃が軽くなる。',
    'togi kijin', 'nukiuchi tachikaze seigan nagiharai renzan nidan fumikomi zatsunen emono kiyoroi chikatana chishio kenki meikyou noutou kaigan sayanouchi l_shura', 'kijinran nitou keishou kimen chishigure l_gorin', 'hyoutan ishin taryuu'),
  red('shura', '修羅道', '修羅', '大将のHPを払って、力と札と気力を買う',
    '血を払うたびに「血潮」が剣気を、「修羅の道」が気力を返す。傷が深いほど「意地」の守りが厚くなる。「命の灯」で全員を守り、「血吸いの刃」と「気の鎧」で踏みとどまる。',
    '血を払う札を重ねて「血の滾り」で敵全体を焼き、たまった剣気は「気刃」へ、失ったHPは「背水の一刀」と「死中の活」へ変える。',
    '傷は戦の後も残る。毒や死相、全体攻撃に押し切られやすい。',
    'chishio sutemi', 'moroha ketsuro chigiri chikatana chikemuri iji chisui kiyoroi shura inochi l_shura l_chizakura', 'chitagiri haisui shichuu kijin kijinran chishigure', 'shingari kagemusha jintou injiuchi'),
  red('ranjin', '乱刃', '乱刃', '1つの番に攻撃札を重ね、増える裂傷に刃を通す',
    '気力0の突きと「早業」で攻撃札を並べる。3枚ごとに防壁、札、気力が返り、当てるたびに裂傷が深くなる。',
    '「返り血」で刻み、「癒えぬ傷」で塞がせない。「乱れ突き」「燕返し」「畳みかけ」が番の終わりをさらう。',
    '返し太刀や見切りを持つ相手、一撃を防ぐ厚い防壁。',
    'renzan kirisaki rengeki', 'inazuma katate nidan fumikomi tsubazeri keppuu kizuhiraki hayawaza renkan kaerichi musou ienukizu kaigan yoroinosuki l_chizakura', 'eguri tsubame tatamikake ranbu setsugekka l_gorin', 'kagyuu hyoujou toki injiuchi'),
  red('gonosen', '後の先', '返し', '敵に打たせ、反撃で返す',
    '「一喝」「仁王立ち」で攻撃を引き受け、反撃と防壁を重ねて待つ。「見切りの呼吸」があれば、反撃するたびに次の番の札が増える。敵が動かない番は「後の先」が、反撃の高さをそのまま敵全体への刃に変える。',
    '「返しの極意」で反撃を倍にし、「不動心」で消えない反撃を積み上げる。敵は斬りかかるたびに深手を負う。',
    '攻撃してこない相手、毒や死相。決着まで長くかかる。',
    'kaeshidou bushidou', 'ukenagashi seigan maai ashibarai ikkatsu suigetsu mikirikokyuu niou iji seichuu enjin', 'gonosen kaeshigokui fudoushin', 'sakamogi ishigaki roujou tatezuki shingari'),
  red('ittou', '一刀必殺', '一刀', '力をため、重い一太刀に懸ける',
    '「間合い」で次の番の気力をため、「静中の動」で大技を手札に残す。「大業物」で大技を重くし、「残心」がその隙を防壁で埋める。「初太刀」は大技を軽くする。',
    '「開眼」と「二刀流」を重ね、「奥義・剣舞」や育てた「冴え太刀」を大将へ打ち込む。一度の番で決着がつく。',
    '数の多い敵。身かわしや障壁に大技を外される。',
    'kabutowari oowaza', 'nukiuchi maai mineuchi emono zatsunen niou zanshin hatsudachi kaigan seichuu sayanouchi yoroinosuki', 'iai ichii saedachi nitou kenbu keishou kimen l_ichinotachi', 'gunshin hyoutan hajoutsui touseki myoushu l_shintetsu'),
  // ----- 忍術
  blue('doku', '毒殺', '毒殺', '毒を重ね、倍にして効かせる',
    '毒を塗り重ね、煙と弱体で時を稼ぐ。防壁も硬さも毒の前では役に立たない。',
    '「蠱毒」で毒を倍にし、「毒爆ぜ」でその場で効かせる。「影分身」で倍がさらに倍。倒れた敵の毒は「疫病」で残りへ移る。「鳥兜」があれば、小さな毒も大きく育つ。',
    '霊格を持つ者には半分しか効かない。急に大勢が攻めてくる序盤。',
    'dokuya kodoku', 'dokukunai kemuri dokudama shikomibari dokunuri oogama bunshin fukibari ekibyou dokugiri dokuen momochi kagami torikabuto machibuse', 'mushibami katon dokubaze hashigure l_yamata', 'hisaku toki senken ichimi ifuu'),
  blue('tobiha', '飛刃', '飛刃', '気力0の手裏剣を絶やさず投げる',
    '「手裏剣の束」「手妻」で手数を作り、札を使うたびに「くノ一の舞」が守り、「百地の秘伝」が毒を回す。破れを突けばさらに重い。',
    '「暗器仕込み」で1枚ずつを重くし、「矢継ぎ早」で気力をつなぎ、「影戻し」で投げ直す。最後は使った枚数だけ重くなる「飛刃乱舞」。',
    '見切りを持つ相手。硬い防壁や棘。',
    'shuriken anki', 'shinobiashi migawari shikomibari idaten tezuma ranpa dokunuri minokonashi hyourougan kunoichi mujin momochi tajuu yatsugibaya shinshutsu denkou shouzoku l_senbon', 'happou hijin kagemodoshi senbon hashigure l_kagemai', 'hyoujou kyuuhou fuurin injiuchi'),
  blue('kasumi', '霞渡り', '霞', '身をかわし、かわすほど鋭くなる',
    '身かわしを重ねて攻撃を空振りさせる。「陽動」で狙いを集めれば、無駄なくかわせる。かわすたびに札と傷が返る。',
    '「見切り」で空振りした敵を斬り、ためた身かわしの分だけ「残影」が重くなる。とどめは「暗殺」。',
    '手数の多い敵にはすぐ剥がされる。爆発、毒、死相はかわせない。',
    'kawarimi mikiri', 'migawari youdou idaten kasumigiri utsusemi_g kasumi oborozuki kirigakure tajuu mizugumo l_oboro', 'yamiuchi zanei ansatsu', 'waboku tatezuki ishin'),
  blue('wana', '罠師', '罠', '仕掛けて待ち、敵の攻撃を敵に返す',
    '罠を重ねて敵の番を待つ。封印された敵は並の攻撃しかできず、自分から罠を踏む。惑いは敵同士を討たせる。',
    '「仕掛け直し」で罠を倍にし、「起爆」で好きな時に働かせる。「二重の罠」があれば半分が残り、何度でも爆ぜる。',
    '攻めてこない敵には遅い。1体に絞った火力が出しにくい。',
    'makibishi otoshiana wanashi', 'shinobigaeshi kagenui kemuri genjutsu karakuri enton nijuu machibuse', 'kusarigama shikakenaoshi kibaku yamiyo', 'sakamogi baishuu waboku ichimi'),
  blue('migaru', '身軽', '身軽', '札を捨てるほど、手が増え、刃が飛ぶ',
    '「軽業」「早変わり」で札を回し、捨てられて働く札を捨てる。「奇策」を捨てれば気力が、「隠れ蓑」を捨てれば札が返る。「受け身」があれば、捨てることがそのまま守りになる。',
    '「流れ矢」を重ね、「千本投げ」や「軍議」で手札をまとめて捨てる。「捨て鉢」と「影法師」が捨てた数だけ働く。',
    '捨てる札と捨てられる札がそろうまで力が出ない。',
    'karuwaza nagareya', 'nagesute hayagawari kakuremino enton kisaku ukemi hayamimi kagemodoshi shinshutsu denkou', 'sutebachi kageboushi senbon sutekunai', 'gungi kyuuhou kuruma'),
  // ----- 呪術
  yellow('shikigami', '式神使い', '式神', '式神を並べ、番の終わりごとに働かせる',
    '火と闇で攻め、水で守り、風で霊力をまかなう。席があふれると古い式が解き放たれ、大きく働く。',
    '「陰陽の気」で式の力を上げ、「十二神将」で席を増やす。「式神総攻め」と「式神返し」で並んだ数をぶつける。',
    '並ぶまで時がかかる。式はランダムな敵を狙い、的を絞れない。',
    'mizushiki yamishiki onmyou', 'hishiki kazeshiki shouki shourai mizukagami juunishin taizan kyuubi yamabiko gohou misogimizu kujiin l_shikigami_ou', 'yobimizu shikigaeshi shikizeme', 'ishin senken ifuu'),
  yellow('shisou', '死相見', '死相', '死相を刻み、残りHPに届いた者から倒す',
    '死相を重ねながら、攻撃で残りHPを削る。両側から近づければ、早く届く。「魂鎮め」が死相をそのまま防壁に変え、「金縛り」が大技を封じて時を稼ぐ。',
    '「深まる呪い」で死相を倍にし続ければ、どれほど大きな相手も次の番に倒れる。「呪い返し」と「呪殺」で残りも片付く。',
    '霊格を持つ者には半分しか効かない。倒れるのは敵の番の始めなので、もう一度は攻撃を受ける。',
    'juso noroikugi', 'tamashibari ofuda hitodama kanashibari ushi fukamaru mizukagami yomeiri hyakki sasayaki tamashizume shakyou masayume kotodamashi yamabiko', 'yowarime noroi jusatsu l_yomotsu', 'gekokujou hisaku ifuu l_meifu'),
  yellow('reiryoku', '霊力注ぎ', '霊力', '霊力を満たし、大きな術に注ぎ込む',
    '「瞑想」「写経」で霊力を満たし、術と固有技に使う。使った霊力は「護符壁」で防壁に、「霊気の迸り」で傷になる。',
    '「言霊」で軽い術を重くし、溜まった霊力は「龍脈の奔流」で敵全体へ、「霊脈解放」で一人へ放つ。「時止め」と「神隠し」で大将の大技を止める。「巫女の舞」は固有技のたびに敵を打つ。',
    '霊力を奪う敵。満ちるまでの間は手が弱い。',
    'meisou reidan', 'tamashibari reifu kuyou shakyou gofuuheki reiheki masayume kamigakari reiki tokidome kamikakushi kotodamashi yamabiko kujiin l_amaterasu', 'kitsunebi miko reimyaku honryuu l_kaibyaku', 'ishin drawattack'),
  yellow('goma', '護摩', '護摩', '札を火にくべ、くべるたびに力を得る',
    '「厄神の加護」や「業火の契り」で招いた「祟り」は、そのまま薪になる。「厄払い」「供養」「煩悩焚き」でくべるたび、「護摩行」が防壁を、「成仏」が札を返す。「護摩木」「送り火」「身代わり人形」は、くべられてこそ働く。',
    'くべた数だけ重くなる「百物語」が、大将を一話で討つ。「火宅」を敷けば使う札がすべて薪になり、「火生三昧」と「護摩焚き」が残りを焼き尽くす。',
    '薪とくべる札の両方がそろうまで、手札に祟りが詰まる。封じられる前に火を起こせるか。',
    'yakubarai kago goma hyaku', 'kinju gomagi hitogata kuyou bonnou reifu kekkai akuryou joubutsu gouka kataku hangon rinne magatsu mandoue koujin', 'okuribi hiwatari ooharae kashou gomadaki', 'kiyome jintou hyoutan'),
  yellow('yakugami', '厄神', '厄神', '厄を招いて力を借り、厄で返す',
    '「禁呪」「魔縁」「厄神の加護」は強い代わりに「祟り」を招く。引いた厄は「疫病神」が傷に、「厄除けの注連縄」が防壁に変える。',
    '招いた厄の数だけ「厄返し」が敵全体を打つ。手札にたまった厄は「大祓」や「禍津の契り」で燃やす。敵が投げ込む札も力になる。',
    '返す札が来ないうちは手札が詰まり、HPも削られる。',
    'kinju yakugaeshi', 'kago yakubarai kuyou maen akuryou yakuyoke gouka magatsu goma joubutsu kashou kotodamashi mandoue koujin', 'yakujin ooharae', 'kiyome gungi senken'),
  // ----- 砲術
  black('renpatsu', '釣瓶撃ち', '釣瓶', '弾を次々に撃ち、撃つほど激しくなる',
    '「早合」「物見櫓」で弾を切らさず、1枚で何発も撃つ。「控えの銃」は撃ち尽くした時に込め直し、「竹束の陣」は込めるたびに身を守る。',
    '「跳弾」と「三段の構え」が弾の数だけ追い打ちをかけ、「撃ち尽くし」「百雷」がすべての弾を吐き出す。',
    '弾が切れた番は何もできない。一発ごとの傷を抑える障壁や棘。',
    'nirenju sandangamae', 'tanegashima hayagou yamagatana monomi tameshi tamahiroi hikiuchi hiden hikae danyakuko issaisouten furuzutsu gourei sazama taketabajin kurumauchi mochidate uchinaoshi l_mugen l_hyappatsu', 'sandan tandutsu tsurube choudan souja hayauchi uchitsukushi teppou hyakurai ninotama', 'hyoutan toki kuruma'),
  black('sogeki', '一発必中', '狙撃', '火薬を詰め、一発を極限まで重くする',
    '火薬は撃つまで消えない。土塁の陰で詰めながら、狙う相手と撃つ時を選ぶ。',
    '詰めた火薬を「抱え大筒」が3倍、「千貫筒」が4倍に効かせ、「落城の一撃」が傷ついた大将を仕留める。「徹甲弾」があれば、小物を倒した余りまで大将に届く。',
    '身かわしと障壁には大玉を無駄にされる。数の多い敵には手が回りにくい。',
    'kayakudutsu chougou', 'tanegashima hayagou monomi dorui yoroikudaki tameshi hikiuchi tekkou bugyou gouten tsukaikomi fusehinawa mochidate uchinaoshi l_hyappatsu', 'shikin kakaezutsu sogeki senri senganzutsu rakujou kunikuzushi sakemeuchi ninotama l_ryuugan', 'toki hyoutan drawattack'),
  black('ozutsu', '大筒組', '大筒', '大筒を据え、次の番から火を噴かせる',
    '今の番に据え、次の番の始めに敵全体を撃つ。弾は要らない。「砲台」「土塁」で待つ間を守り、「物見櫓」で次に据える筒を探す。',
    '「砲術指南」で一門ずつを重くし、並べた大筒を「一斉砲撃」で一度に放つ。「据え付け大筒」は毎合ひとりでに撃つ。',
    '撃つのは一番遅れる。守りを固める敵には防がれる。',
    'kizutsu oodutsu shinan', 'taketaba houdai kyuuhou_g dorui shouen monomi babousaku mochidate', 'tenka tenkahou issei suetsuke sokushahou l_ikazuchi', 'shingari ishin ichimi'),
  black('houroku', '焙烙火攻め', '焙烙', '爆発で、まとめて焼き払う',
    '1体を撃てば、爆発がほかの敵も焼く。「火樽」「鎧砕き」で破れを広げてから撃つ。破れが重くするのは撃った一撃で、爆発には乗らない。',
    '「爆ぜ玉の工夫」で爆発を重くし、「焙烙仕込み」ですべての銃を爆ぜさせる。何発も撃つ札なら、一発ごとに爆ぜる。残った大将には、破れを倍で焼く「火龍の咆哮」。',
    '敵が1体になると爆発が生きない。',
    'hourokuhiya hazeru', 'taketaba nagehouroku yoroikudaki shouen hikiuchi hayagou tamahiroi tameshi hidaru hourokujikomi nokihouroku', 'ishibiya kunikuzushi kayakuko karyuu sakemeuchi uchitsukushi hayauchi nirenju', 'souzure kagyuu'),
  black('roujou', '籠城', '籠城', '弾を撃たずに抱え、抱えた分だけ強くなる',
    '弾を込めるたびに「竹束の陣」が全員を守る。満ちた弾は「弾箱の陰」で防壁に、「睨み筒」で撃たずに傷になる。',
    '「弾薬庫」で持てる弾を増やし、「筒先の壁」で敵全体を押し返す。決め時には「百雷」で抱えた弾をすべて放つ。',
    '弾を使う札とは相性が悪い。決着まで長くかかる。',
    'sazama niramizutsu taketabajin', 'taketaba fusehinawa tatenarabi tamahiroi monomi yamagatana danyakuko issaisouten banzen gourei furaku babousaku', 'tamabako tsutsusaki uchitsukushi hyakurai sakayose', 'ishigaki roujou tatezuki'),
];
export const stylesOf = (nation: MajorId) => STYLES.filter((s) => s.nation === nation);
/** Every card a style is made of, colourless ones left out. */
export const cardsOf = (s: StyleDef): string[] => [...s.key, ...s.support, ...s.payoff];
const HOME = new Map<string, StyleDef[]>();
for (const s of STYLES) for (const id of cardsOf(s)) HOME.set(id, [...(HOME.get(id) ?? []), s]);
/** The styles a card serves, those it matters most to first. */
export const stylesFor = (c: Pick<CardDef, 'id'>): StyleDef[] => [...(HOME.get(c.id) ?? [])].sort((a, b) => weight(b, c.id) - weight(a, c.id));
const weight = (s: StyleDef, id: string) => (s.key.includes(id) ? 2 : s.payoff.includes(id) ? 1 : 0);
/** What a deck leans to: how many of its cards serve each style, the strongest first. Colourless cards and the nation's first cards do not count. */
export function leanings(deck: string[], nation: MajorId): Array<{ style: StyleDef; n: number }> {
  const own = deck.filter((id) => CARDS[id].rarity !== 'starter');
  return stylesOf(nation).map((style) => { const all = new Set(cardsOf(style)); return { style, n: own.filter((id) => all.has(id)).length }; }).filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
}
