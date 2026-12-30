import type { EncounterDef, Party, Stage, Terrain } from '../engine/types';

/**
 * Who lives where. Every place of the open country that belongs to nobody, is no landmark and has no famous warrior of its own keeps its own
 * people: for each stage of the campaign some groups that are easy, some that are usual and some that are hard. One of them is drawn when a
 * campaign begins (engine/ai.ts, wildBand) and stays until it grows with the world, is beaten, or is driven out; so a place is not the same
 * in every campaign, and yet always itself. How hard it is stays for the whole campaign: a hard group is followed by a hard one of the next stage.
 * Therefore a difficulty that ever has three foes needs a group of three at every later stage as well, so that nobody is lost in growing up.
 *
 * To add a group, write a line `b(name, foes, tip)` into the list of the place, the stage and the difficulty where it belongs. The first foe leads and
 * is seen on the map. The name is also what saved games remember, so it has to be unique, and must not change without a step in save.ts.
 * A name alone stands for one of the groups that roam a whole stretch of country (ROAMERS). Tests: tests/regions.test.ts.
 */
interface Draft { name: string; foes: string; tip: string }
const b = (name: string, foes: string, tip: string): Draft => ({ name, foes, tip });
type Lot = Array<Draft | string>;
type Homes = Record<Stage, [easy: Lot, usual: Lot, hard: Lot]>;

/** Groups of the later stages who are at home in a whole stretch of country, not in one place. */
const ROAMERS: Record<string, [Terrain, Partial<Record<Stage, Draft[]>>]> = {
  // 北嶺の雪山
  kita: ['mountain', {
    2: [
      b('雪崩の前触れ', 'yukinko saru ookami', '猿が騒ぎ、狼が吠えた。上で誰かが雪玉を押している。'),
      b('北嶺の狒々親分', 'hihi saru saru', '猿どもが投げ、親分が振り上げる。腕が上がったら備えよ。'),
    ],
    3: [
      b('吹雪の狩り', 'ookami yukinko ookami', '狼が足を止め、雪玉が転がる。童を先に止めよ。'),
      b('穴持たずの熊', 'onikuma yamainu yamainu', '冬眠し損ねた古熊に、おこぼれ狙いの犬が続く。'),
      b('白魔の宴', 'hihi yukinko higuma', '大振りが二つと、雪玉が一つ。止める順を決めておけ。'),
    ],
    4: [
      b('北嶺を越える群れ', 'senbiki senbiki ookami', '千疋の遠吠えが峰から峰へ渡る。頭から討て。'),
      b('閉ざされた冬', 'onikuma yukinko hihi', '山に春が来ない。雪玉と古熊の、どちらを先に止める。'),
      b('雪を踏む真神', 'makami yamainu yamainu', '白い息の主が、若い犬を従えて歩く。弱った者を庇え。'),
      b('雪雲の天狗', 'daitengu saru saru', '猿を小姓に使う大天狗。使う札の数を絞れ。'),
      b('雪鬼神', 'ootake yukinko saru', '鬼神の足元で、童が無邪気に玉を転がす。'),
    ],
  }],
  // 中の山並み
  yama: ['mountain', {
    2: [
      b('天狗の使い走り', 'karasu saru karasu', '猿が石を投げ、烏が札をさらう。'),
      b('縄張りのけもの道', 'higuma inoshishi inoshishi', '猪が駆け抜けたあとに、熊が立ち上がる。'),
    ],
    3: [
      b('山の主争い', 'onikuma kibajishi saru', '熊と猪の争いに、猿が囃しを入れる。'),
      b('峰渡りの群れ', 'senbiki ookami yamainu', '数を減らすほど吠え声が細くなる。'),
      b('山人の酒宴', 'hihi yamauba hihi', '大振りが交互に来る。酔った婆がいちばん危ない。'),
    ],
    4: [
      b('山伏の総登り', 'daitengu karasu karasu', '大天狗が札を数えている。六枚目を見せるな。'),
      b('山犬神の使者', 'makami ookami ookami', '弱った者へ、三つの牙がそろって向く。'),
      b('二頭の古熊', 'onikuma onikuma saru', '傷がふさがる前に、一頭ずつ仕留めよ。'),
      b('天狗と狒々の賭け', 'hihi daitengu onikuma', '山の賭けの景品は、通りかかった人間だ。'),
      b('山鳴りの正体', 'ootake akaoni kooni', '地震ではない。鬼神が鬼を連れて歩いている。'),
    ],
  }],
  // 東の岩穴
  hora: ['cave', {
    2: [
      b('洞の奥の巣', 'tsuchigumo onibi gaikotsu', '糸の先で火が揺れ、骨が積もっている。'),
      b('鬼の子分ども', 'akaoni kooni', '鬼ヶ窟へ上がる前の、下働きの二人。'),
    ],
    3: [
      b('角と糸', 'ushioni tsuchigumo tsuchigumo', '糸を切る手数が、角の棘に返ってくる。'),
      b('地獄の下请け', 'gokusotsu akaoni', '洞の底は地獄に通じている。重い一撃に備えよ。'),
      b('岩の下の毒', 'oomukade tsuchigumo gaikotsu', '毒が回る前に、糸を切って奥へ。'),
    ],
    4: [
      b('鬼の総大将', 'ootake gokusotsu kooni', '洞の鬼が残らず頭を下げた。担いだ番を見逃すな。'),
      b('洞の機織り', 'jorou tsuchigumo tsuchigumo', '糸は手札に残る。早めに使い切れ。'),
      b('初陣の小鬼', 'ootake kooni kooni', '鬼神が若い者に手本を見せるという。'),
      b('地獄の迎え', 'kasha gokusotsu', '火の車を牽くのは獄卒だ。長引かせるな。'),
      b('岩室の大骸', 'gasha musha_g gaikotsu', '倒れた骨が、大きな手に拾われていく。'),
    ],
  }],
  // 社と杉の森
  mori: ['forest', {
    2: [
      b('森の化け比べ', 'youko karakasa kogitsune', '狐と傘の化け比べ。軽い札で正体を剥がせ。'),
      b('木の上の火', 'tsurube onibi tsurube', '続けて爆ぜる。真ん中を落とす前に防壁を。'),
    ],
    3: [
      b('社を渡る白狐', 'byakko youko kogitsune', '札の値が上がる。軽い札を残しておけ。'),
      b('杉の間の罠', 'tsuchigumo ushioni', '糸で縛られ、角で突かれる。'),
      b('帰れぬ小道', 'noppera shinigami karakasa', '霊力を奪われ、名を書かれる。早く抜けよ。'),
    ],
    4: [
      b('天狐の嫁入り', 'tenko byakko kogitsune', '狐の行列が森を通る。手を出さねば過ぎるが、尾は増えていく。'),
      b('女郎蜘蛛の機屋', 'jorou tsuchigumo ushioni', '森の奥で、とんからりと機の音がする。'),
      b('尾を習う子ら', 'tenko kogitsune kogitsune', '子狐に狩りを教える天狐。教材はこちらだ。'),
      b('森の大口', 'makami senbiki', '森が静まりかえる。弱った者を中へ入れて守れ。'),
      b('狐と天狗の盟約', 'daitengu youko karasu', '使う札は五枚まで。幻に数を狂わされるな。'),
    ],
  }],
  // 湖と葦の水辺
  mizu: ['sea', {
    2: [
      b('水神の祭り', 'oogappa kogappa karakasa', '祭りの酒に酔った大河童。癒える前に削りきれ。'),
      b('泥の大波', 'umibouzu kogappa', '泥が捨札に流れ込む。長引かせるな。'),
    ],
    3: [
      b('黒河童の一家', 'kurogappa kogappa kogappa', '子は礼を知るが、父は霊力を喰う。先に水をこぼさせよ。'),
      b('霧の夜釣り', 'mizuchi d_kurage d_kurage', '針にかかったのは毒の牙だった。札が重くなる。'),
      b('水に映る城', 'd_shin kogappa oogappa', '幻が手札を奪う。殻の防壁は、貫くか剥がせ。'),
    ],
    4: [
      b('血の淵の主', 'jigokugappa oogappa kurogappa', '傷は霊力ごと奪われる。封印と防壁が鍵になる。'),
      b('八つの波', 'orochi kogappa kogappa', '八つの首が水面を割る。落とした首は、もう噛まない。'),
      b('河童三代', 'jigokugappa kurogappa kogappa', '孫は礼を返すが、祖父は返さない。'),
      b('沈んだ社の主', 'orochi d_suishi d_suishi', '具足の亡者が大蛇を祀っている。首から落とせ。'),
      b('水辺の外道', 'gedou umibouzu nukenin', '大波のあとに太刀が来る。攻撃の札を重ねるな。'),
    ],
  }],
  // 外海の浜
  umi: ['sea', {
    2: [
      b('沖の大入道', 'umibouzu d_funayurei d_kurage', '大波のあとに柄杓が伸びる。長引かせるな。'),
      b('赤潮', 'd_same d_kurage', '血の匂いと毒の海。弱った者を庇え。'),
    ],
    3: [
      b('荒磯の三役', 'mizuchi d_kani d_kani', '甲羅に触れるな。重い一撃で割れ。'),
      b('蜃気楼の漁場', 'd_shin d_same d_suishi', '幻に見とれた者から喰われる。'),
      b('尾びれと大波', 'd_isonade umibouzu', '身かわしを剥がしてから、大技を。'),
    ],
    4: [
      b('時化の大蛇', 'orochi d_same umibouzu', '鮫の牙と八つの首。先に減らすのはどちらだ。'),
      b('龍神の先触れ', 'orochi d_isonade', '波に紛れる尾を剥がし、首を一つずつ落とせ。'),
      b('赤い海', 'jigokugappa umibouzu d_suishi', '傷も霊力も海に溶ける。封印を惜しむな。'),
      b('外道の抜け荷', 'gedou d_nukeni d_nukeni', '斬り返す頭と、縄を投げる二人。'),
      b('沈み宮の使い', 'orochi d_suishi d_kurage', '具足とくらげが、大蛇の露払いをする。'),
    ],
  }],
  // 里と田畑
  sato: ['plain', {
    2: [
      b('山を下りた大猪', 'kibajishi saru saru', '分厚い毛皮が畑を割る。次の番の突進に備えよ。'),
      b('夜祭りの帰り', 'youko kogitsune yamainu', '提灯の列は狐火だった。幻に札を奪われるな。'),
    ],
    3: [
      b('人里の熊', 'onikuma ookami', '里に下りた古熊を、狼が追ってきた。'),
      b('里を囲む遠吠え', 'senbiki yamainu yamainu', '犬まで群れに加わった。頭を討て。'),
      b('豊穣の白狐', 'byakko kogitsune yamainu', '供え物を断った里に、日ごとの祟り。'),
    ],
    4: [
      b('御犬様', 'makami ookami yamainu', '里の守り神が怒っている。弱った者を庇え。'),
      b('九尾の夜祭り', 'tenko youko byakko', '里じゅうの灯が、尾の先で揺れている。'),
      b('火の車の大路', 'kasha wanyudo onibi', '祭りの山車が燃えて走る。長引かせるな。'),
      b('里の外道', 'gedou nukenin nukenin', '斬り返す頭目と、闇に散る二人。'),
      b('鬼の年貢', 'ootake akaoni kooni', '里の米俵を担いで、鬼が三人山へ帰る。'),
    ],
  }],
  // 街道と町と寺
  michi: ['plain', {
    2: [
      b('朧の牛車', 'wanyudo onibi onibi', '火を散らして走る車。勢いがつく前に止めよ。'),
      b('街道の一味', 'nukenin nusubito ashigaru', '弱った者から狙われる。逃げ足の速い者を先に。'),
    ],
    3: [
      b('闇の口入れ屋', 'hitokiri nukenin nusubito', '人の命に値をつける店。斬り返しに注意。'),
      b('夜更けの行列', 'shinigami noppera onmyoji', '先を譲れ。追い越した者の名が書かれる。'),
      b('街道の火責め', 'gokusotsu wanyudo', '罪状を読む者と、火の車。どちらも長引けば重い。'),
    ],
    4: [
      b('迎え火の車', 'kasha shinigami wanyudo', '死相と炎。短く終わらせよ。'),
      b('街道の外道', 'gedou hitokiri nukenin', '二人とも斬り返す。重い一枚で決めよ。'),
      b('化け物大路', 'tenko noppera youko', '行き交う者が一人残らず化けていた。'),
      b('百鬼夜行の殿', 'ootake wanyudo akaoni', '行列の最後を、鬼神が歩いている。'),
      b('夜の大店', 'jorou noppera tsuchigumo', '奥座敷の女将は、糸を引いて客を待つ。'),
    ],
  }],
  // 砂と荒れ野
  are: ['waste', {
    2: [
      b('枯れ井戸の火', 'tsurube d_yomiga d_yomiga', '井戸から火が落ちてくる、上へ向かって。'),
      b('砂の下の足音', 'oomukade d_hakate', '足を掴まれ、毒が回る。清めの塩を。'),
    ],
    3: [
      b('荒れ野の毒牛', 'ushioni oomukade d_hakate', '棘と毒。触れる回数を減らせ。'),
      b('荒野の対陣', 'gaishou musha_g', 'どちらも一度では倒れない。将から討て。'),
      b('屍を追う狼', 'senbiki shinigami ookami', '死相の出た者の後を、群れがついてくる。'),
    ],
    4: [
      b('荒野の大将', 'gasha gaishou gaikotsu', '骸を起こす者が二人。大きな手には気力を残せ。'),
      b('野火', 'kasha tsurube tsurube', '燃え広がる前に。爆ぜる火は防壁で受けよ。'),
      b('亡者を率いる外道', 'gedou musha_g musha_g', '倒しても起きる二人と、斬り返す一人。'),
      b('鬼の荒行', 'ootake gokusotsu kooni', '荒れ野は鬼の稽古場だった。'),
      b('大骸と帳面', 'gasha shinigami d_kanoke', '倒れた者の名から、骨に変わっていく。'),
    ],
  }],
};

/** Each place with what it is like, the ground it is, and its people: `[easy, usual, hard]` for every stage. */
const PLACES: Record<string, { land: Terrain; homes: Homes }> = {
  // 雪見峠: 峠の茶屋が一軒。雪に降り込められた旅人を、猿と犬と山姥が待っている。
  n0: { land: 'mountain', homes: {
    1: [
      [b('茶屋の団子泥棒', 'saru saru', '団子をくわえた猿が二匹。からかわれても手を止めるな。'), b('犬猿の仲', 'yamainu saru', '睨み合っていた二匹が、そろってこちらを向いた。')],
      [b('雪遊びの仲間', 'yukinko yamainu saru', '童が転がし、犬と猿がはしゃぐ。玉が育つ前に止めよ。'), b('峠の追い剥ぎ', 'nusubito nobushi nusubito', '雪で足の鈍った旅人だけを狙う三人組。')],
      [b('茶屋の用心棒', 'kooni kooni', '茶代を踏み倒すと、奥から大きいのが二人出てくる。'), b('雪合戦', 'yukinko kooni saru', '小鬼も猿も本気で投げてくる。童の玉がいちばん危ない。')],
    ],
    2: [
      ['北嶺の狒々親分', b('蜂蜜の貯え', 'higuma saru saru', '熊の蔵を荒らした猿が、こちらのせいにした。')],
      [b('凍えた娘', 'noppera yukinko kogitsune', '助けた娘が振り向く。顔はなく、後ろで玉が転がる。'), '雪崩の前触れ'],
      [b('山姥の茶屋', 'yamauba kogitsune kogitsune', '愛想のよい婆と、二人の孫娘。湯呑みから獣の匂いがする。'), b('峠越えの狼', 'ookami yamainu yukinko', '群れに追われて逃げた先で、雪玉が待っている。')],
    ],
    3: [
      [b('人喰い茶屋の主', 'yamauba hihi saru', '婆が捌き、狒々が運ぶ。弱った者から皿に載る。'), b('目覚めた峠主', 'onikuma yukinko saru', '雪玉が熊の穴に当たった。怒りはこちらへ向いた。')],
      ['白魔の宴', '穴持たずの熊'],
      ['吹雪の狩り', b('雪見の千疋', 'senbiki ookami ookami', '月夜の峠を、白い背がどこまでも続く。')],
    ],
    4: [
      ['雪鬼神', '雪雲の天狗'],
      ['閉ざされた冬', '雪を踏む真神'],
      ['北嶺を越える群れ', b('峠の三吠え', 'makami senbiki yukinko', '真神と千疋が吠え、雪が動く。最後の茶屋に灯はない。')],
    ],
  } },
  // 城裏: 蒼嶺城の裏手。白嶺山から吹き下ろす風と、城の残飯を漁る獣の道。
  n3: { land: 'mountain', homes: {
    1: [
      [b('蔵破りの鼠', 'd_tesso d_tesso', '城の米蔵から這い出た鉄の歯が、荷を狙う。'), b('城の捨て犬', 'yamainu yamainu', '飼い主の去った犬が二匹、裏門を離れない。')],
      [b('吹き下ろしの刃', 'kamaitachi saru yamainu', '城の裏へ吹き下ろす風に、刃が混じる。鼬から止めよ。'), b('裏山の雪玉', 'yukinko yamainu yamainu', '石垣の上から玉が覗く。犬は時間を稼いでいる。')],
      [b('裏門破り', 'nobushi houkahei ashigaru', '城の火薬をくすねた雑兵。倒す前に防壁を張れ。'), b('石垣登り', 'kooni saru saru', '猿が道を見つけ、小鬼が石をはがす。')],
    ],
    2: [
      ['北嶺の狒々親分', '雪崩の前触れ'],
      [b('氷室荒らし', 'akaoni yukinko saru', '赤鬼が氷を割り、童が丸めて転がす。玉から止めよ。'), b('白嶺の風使い', 'karasu karasu kamaitachi', 'つむじ風で札が散る。軽い札で身かわしを剥がせ。')],
      [b('残飯の縄張り', 'ookami ookami saru', '城が捨てる肉をめぐる争いに、踏み込んでしまった。'), b('忍び返しの下', 'nukenin nukenin d_tesso', '裏門の鍵を売り歩く抜け忍と、手なずけた鼠。')],
    ],
    3: [
      ['白魔の宴', '穴持たずの熊'],
      ['吹雪の狩り', b('城抜けの刺客', 'hitokiri nukenin karasu', '主を斬って裏門を出た男に、山の天狗が手を貸す。')],
      [b('石垣崩し', 'onikuma karasu yukinko', '熊が掘り、童が落とす。城より先に人が潰れる。'), b('裏山の遠吠え', 'senbiki yamainu yamainu', '城の犬まで山へ帰り、群れの声に応えている。')],
    ],
    4: [
      ['雪鬼神', '雪雲の天狗'],
      [b('氷の羽団扇', 'daitengu karasu yukinko', '一扇ぎで雪が起きる。札は少なく、童は早く。'), '閉ざされた冬'],
      ['雪を踏む真神', '北嶺を越える群れ'],
    ],
  } },
  // 山門: 黒鉄山城へ続く寺の門。石段の下に、山法師くずれと門前の妖が集まる。
  n10: { land: 'mountain', homes: {
    1: [
      [b('閉ざされた門', 'nurikabe onibi', '門のはずの場所に壁がある。後ろで火が笑う。'), b('門前の夜回り', 'karakasa onibi', '破れ傘と火の玉が、寺男のいない門を照らす。')],
      [b('山法師くずれ', 'nobushi nobushi nusubito', '賽銭で酒を買う男たち。袖に賽銭箱の札が見える。'), b('石段の風', 'kamaitachi karakasa saru', '三百段を、風と傘が駆け下りる。猿は上で笑っている。')],
      [b('仁王の留守番', 'kooni kooni', '仁王像が一休みしている間、小鬼が代わりに立つ。'), b('門固め', 'tatemochi ashigaru houkahei', '楯で塞ぎ、火薬を抱えて待つ雑兵。')],
    ],
    2: [
      [b('破戒僧の経', 'onmyoji onibi karakasa', '経ではなく呪が聞こえる。火の粉が札に混ざる。'), b('問答無用', 'karasu karasu karakasa', '答えに詰まると、烏天狗が錫杖で打ってくる。')],
      ['天狗の使い走り', '縄張りのけもの道'],
      [b('本物の仁王', 'akaoni kooni', '阿と吽が揃って降りてきた。片方はまだ小さい。'), b('山城の落ち武者', 'musha_g gaikotsu gaikotsu', '黒鉄の城を守って死んだ者が、門まで降りてきた。')],
    ],
    3: [
      [b('門に憑く白狐', 'byakko karakasa kogitsune', '札の値が上がる。寺の宝が狐に化けていた。'), b('門前の辻斬り僧', 'hitokiri onmyoji tatemochi', '楯の後ろで印を結び、数珠の先に刃を隠す。')],
      [b('地獄門', 'gokusotsu onibi', '門の向こうが赤い。罪状を読み上げる声がする。'), '山人の酒宴'],
      ['山の主争い', '峰渡りの群れ'],
    ],
    4: [
      ['山伏の総登り', b('大天狗の説法', 'daitengu karasu onmyoji', '長い説法の間、札は五枚まで。聞き流して斬れ。')],
      ['二頭の古熊', '山鳴りの正体'],
      ['山犬神の使者', '天狗と狒々の賭け'],
    ],
  } },
  // 滝見: 龍ヶ滝の水音が響く岩場。水に寄る獣と、滝壺から這い上がるもの。
  n15: { land: 'mountain', homes: {
    1: [
      [b('滝の水かけ', 'kogappa saru', '子河童と猿の水遊び。攻めずにいれば、河童は礼を返す。'), b('水飲み場', 'inoshishi saru', '水を飲みに来た猪を、猿がけしかけた。')],
      [b('滝壺の相撲', 'kogappa kogappa', '二匹の河童が取組の最中。礼をすれば水がこぼれる。'), b('滝裏の隠れ家', 'nobushi nobushi ashigaru', '水の幕の裏に、焚き火と三つの影。')],
      [b('しぶき雨', 'd_amefuri kogappa karakasa', '滝のしぶきが雨になる。札が重くなる前に小僧を帰せ。'), b('滝打ちの行', 'kooni kogappa', '小鬼が滝に打たれて硬くなっている。')],
    ],
    2: [
      [b('岩に髪を洗う女', 'd_nureonna kogappa kogappa', '振り向いた女の、腰から下が見えない。河童は知っている。'), b('滝壺の主', 'oogappa kogappa kogappa', '皿の水が尽きない滝の下。癒える前に削れ。')],
      [b('鮭を待つ熊', 'higuma kogappa saru', '立ち上がったら、次は倍の爪が来る。'), b('滝見の酒盛り', 'karasu hihi saru', '天狗の酌で狒々が踊る。踊りの腕が降ってくる。')],
      ['天狗の使い走り', '縄張りのけもの道'],
    ],
    3: [
      [b('黒い滝壺', 'kurogappa oogappa kogappa', '触れるほど霊力を吸われる。水が墨のようだ。'), b('昇り損ねた蛟', 'mizuchi kogappa kogappa', '龍になれず、滝の下で霧を吐く。札が重くなる。')],
      ['山人の酒宴', '山の主争い'],
      ['峰渡りの群れ', b('鮭の来ない秋', 'onikuma higuma saru', '腹を空かせた熊が二頭、滝見の岩を離れない。')],
    ],
    4: [
      ['山伏の総登り', b('滝を呑む大蛇', 'orochi mizuchi', '滝が八筋に割れた。どの筋にも首がある。')],
      ['二頭の古熊', '山鳴りの正体'],
      ['山犬神の使者', '天狗と狒々の賭け'],
    ],
  } },
  // 東尾根: 杉も尽きた痩せ尾根。狼の通り道で、鬼の棲む洞へと続く。
  n21: { land: 'mountain', homes: {
    1: [
      [b('尾根の見張り', 'saru yamainu', '猿が高みから知らせ、犬が駆けてくる。'), b('突き落とし', 'inoshishi inoshishi', '片側は谷。地を掻いた次の番に備えよ。')],
      [b('猿回しの盗人', 'nusubito saru saru', '猿に財布を抜かせ、自分は笛を吹く。'), b('尾根筋の群れ', 'yamainu yamainu yamainu', '細い道を塞ぐ三匹。一匹減らせば弱気になる。')],
      [b('小鬼の犬飼い', 'kooni yamainu', '骨で手なずけた犬を、小鬼がけしかける。'), b('痩せ尾根の風', 'kamaitachi kamaitachi yamainu', '裂けた傷に犬が寄ってくる。')],
    ],
    2: [
      [b('尾根を割る牙', 'kibajishi inoshishi', '厚い防壁のあとに、いちばん重い突進が来る。'), b('鬼の猟犬', 'akaoni yamainu', '金棒を担いだ番の、次が本番だ。')],
      ['天狗の使い走り', '縄張りのけもの道'],
      [b('送り狼', 'ookami yamainu yamainu', '転べば喰われる。前を行く狼を先に。'), b('山抜けの道', 'nukenin yamainu nukenin', '追っ手を撒く忍びが、犬に礼の肉を投げる。')],
    ],
    3: [
      [b('尾根の関守', 'gokusotsu kooni', '地獄の役人が、生者の通行手形を求めている。'), '山人の酒宴'],
      [b('狼と暮らす剣客', 'hitokiri ookami ookami', '三枚重ねれば斬り返す。狼の数から減らせ。'), '山の主争い'],
      ['峰渡りの群れ', b('東尾根の千疋', 'senbiki ookami ookami', '尾根そのものが動いて見える。')],
    ],
    4: [
      ['山伏の総登り', '二頭の古熊'],
      ['山鳴りの正体', '山犬神の使者'],
      [b('真神の道', 'makami senbiki ookami', 'この尾根は神の通り道だった。退く道はない。'), '天狗と狒々の賭け'],
    ],
  } },
  // 紫石: 殺生石の毒が漂う洞。九尾の欠片を慕う狐と、毒に強い虫が棲む。
  n26: { land: 'cave', homes: {
    1: [
      [b('石を守る子狐', 'kogitsune kogitsune', '欠片をくわえて離さない二匹。一撃目はかわされる。'), b('紫の煙', 'd_yomiga kogitsune', '蛾が死相を刻む。残りHPに届く前に落とせ。')],
      [b('石をかじる鼠', 'd_tesso d_tesso kogitsune', '殺生石の粉を浴びた歯が、山札を削る。'), b('毒見役の小鬼', 'd_yomiga d_yomiga kooni', '毒に強い小鬼が、蛾を追い立ててくる。')],
      [b('紫の狐火', 'onibi kogitsune onibi', '狐を真ん中に、火が二つ。火は消えぎわに爆ぜる。'), b('石に触れた者', 'gaikotsu gaikotsu gaikotsu', '毒に倒れた旅人が、骨だけで立ち上がる。')],
    ],
    2: [
      [b('紫の巣', 'tsuchigumo d_yomiga d_yomiga', '糸と鱗粉。軽い攻撃札で糸を切りながら蛾を落とせ。'), b('石の番人', 'shinigami gaikotsu d_yomiga', '触れた者の名を書き足していく。蛾を先に落とせ。')],
      [b('石の下の百足', 'oomukade kogitsune', '毒を餌に太った百足。清めの塩が効く。'), '洞の奥の巣'],
      ['鬼の子分ども', b('九尾の遺児', 'youko kogitsune kogitsune', '母の石に花を供える三匹。近づく者は許さない。')],
    ],
    3: [
      [b('殺生石の声', 'd_onryo shinigami d_yomiga', '三合目に、戦のあとまで残る呪いを置いていく。'), '岩の下の毒'],
      [b('毒の溜まり', 'oomukade oomukade d_yomiga', '吸うだけで傷む洞の底。短く決めよ。'), '角と糸'],
      [b('石に集う尾', 'byakko youko kogitsune', '夜ごと尾の影が増える。札の値が上がる前に。'), '地獄の下请け'],
    ],
    4: [
      ['洞の機織り', '初陣の小鬼'],
      ['地獄の迎え', b('砕けた石の主', 'tenko youko youko', '石が割れ、九つの尾が立ち上がる。')],
      ['鬼の総大将', '岩室の大骸'],
    ],
  } },
  // 鬼ノ口: 鬼ヶ窟へ続く岩の口。鬼と、鬼に使われる者の出入りが絶えない。
  n28: { land: 'cave', homes: {
    1: [
      [b('鬼の酒運び', 'saru kooni', '酒を盗み飲みした猿が、小鬼の肩で暴れる。'), b('鬼に貢ぐ盗人', 'nusubito kooni', '盗んだ金はすべて酒代になる。こちらの分も。')],
      [b('口番の小鬼', 'kooni yamainu', '居眠りの番人と、よく吠える犬。'), b('食べ残し', 'gaikotsu kooni', '宴のあとの骨が立ち、給仕の小鬼が怒鳴る。')],
      [b('鬼の兄弟喧嘩', 'kooni kooni', '仲裁に入った者が、いちばん殴られる。'), b('篝火番', 'kooni onibi onibi', '小鬼を真ん中に、火が二つ。防壁を張ってから消せ。')],
    ],
    2: [
      [b('鬼の車宿', 'wanyudo onibi', '走るほど勢いを増す車が、岩の口から飛び出す。'), b('鬼の飯炊き', 'yamauba kooni', '弱った者から鍋に入れようとする婆。')],
      ['洞の奥の巣', '鬼の子分ども'],
      [b('赤鬼の散歩', 'akaoni yamainu yamainu', '鎖の先の犬より、鎖を持つ手が怖い。'), b('三つ角', 'kooni kooni kooni', '若い鬼が三人、力比べの相手を探している。')],
    ],
    3: [
      ['岩の下の毒', b('閻魔の台所', 'gokusotsu yamauba', '罪を読み上げ、煮るか焼くかを相談している。')],
      [b('鬼の牛', 'ushioni kooni', '角に触れると手を切る。重い一枚で仕留めよ。'), '角と糸'],
      ['地獄の下请け', b('口開けの宴', 'gokusotsu kooni kooni', '重い棍棒が三本。担いだ番を見逃すな。')],
    ],
    4: [
      ['洞の機織り', '初陣の小鬼'],
      ['地獄の迎え', '鬼の総大将'],
      ['岩室の大骸', b('鬼ノ口の大宴会', 'ootake yamauba gokusotsu', '招かれざる客は、皿の上に席がある。')],
    ],
  } },
  // 杉木立: 丑三つに釘を打つ音がする杉林。雷岳の稲光が、ときおり幹を白く照らす。
  n7: { land: 'forest', homes: {
    1: [
      [b('倒れた大杉', 'nurikabe onibi', '道を塞ぐ幹に、目が二つついている。'), b('杉の梢', 'saru saru yamainu', '木の実の次に、釘が降ってくる。')],
      [b('釘の跡の火', 'onibi onibi', '藁人形の胸で、青い火が二つ灯る。'), b('灯に寄る蛾', 'd_yomiga onibi d_yomiga', '火を真ん中に蛾が舞う。防壁を張ってから消せ。')],
      [b('雨宿りの杉', 'karakasa onibi karakasa', '杉の下の傘は、人を待って笑っている。'), b('丑三つの灯', 'onibi onibi onibi', '三つ並んで燃える。消すたびに爆ぜる。')],
    ],
    2: [
      [b('杉天狗', 'karasu saru saru', '杉を揺らし、札を散らす。'), b('釘を抜く者', 'shinigami onibi onmyoji', '打たれた名を、別の名に書き換えている。')],
      [b('呪い釘', 'onmyoji onibi onibi', '七日目の晩に来合わせた。見た者は帰さぬという。'), b('釣瓶落とし', 'tsurube onibi karakasa', '杉の上から火が落ちてくる。落とす前に防壁を。')],
      ['森の化け比べ', '木の上の火'],
    ],
    3: [
      [b('七日目の満願', 'd_onryo onmyoji tsuchigumo', '呪いが形になった。三合目より前に祓え。'), '帰れぬ小道'],
      [b('糸を張る杉', 'tsuchigumo tsurube tsuchigumo', '重い札が巻かれ、上から火が落ちる。'), '杉の間の罠'],
      [b('雷に裂かれた杉', 'd_raiju karasu karasu', '岳から下りた獣が、霊力を痺れさせる。'), '社を渡る白狐'],
    ],
    4: [
      ['女郎蜘蛛の機屋', b('燃える杉木立', 'kasha onmyoji tsurube', '呪いの火が森へ移った。防壁を厚く、短く。')],
      ['森の大口', '狐と天狗の盟約'],
      ['天狐の嫁入り', '尾を習う子ら'],
    ],
  } },
  // 木立: 鬼ノ口と古屋敷に挟まれた、昼でも暗い林。獣と骨が獲物を取り合う。
  n34: { land: 'forest', homes: {
    1: [
      [b('猪追い', 'inoshishi yamainu', '犬に追われた猪が、まっすぐこちらへ来る。'), b('罠にかかった子狐', 'kogitsune yamainu', '助けるか迷う間に、犬が来た。')],
      [b('根の下の手', 'd_hakate gaikotsu', '足首を掴まれ、札が土へ引かれる。'), b('化け稽古', 'karakasa kogitsune kogitsune', '見て驚いてやらないと、傘が怒る。')],
      [b('猪に乗りたい小鬼', 'kooni inoshishi', '振り落とされた小鬼の機嫌が悪い。'), b('骨をくわえた犬', 'gaikotsu yamainu yamainu', '骨のほうが起き上がり、犬と一緒に向かってくる。')],
    ],
    2: [
      [b('どんぐりの木', 'higuma inoshishi', '立ち上がった熊の、次の番が恐ろしい。'), b('木の実婆', 'yamauba saru saru', '猿に実を拾わせ、弱った者を袋へ入れる。')],
      [b('蜘蛛の子散らし', 'tsuchigumo tsuchigumo kogitsune', '糸に絡んだ子狐が、囮に使われている。'), b('林に眠る兵', 'musha_g d_hakate gaikotsu', '名のない塚を踏んだ。構えた武者には斬りかかるな。')],
      ['森の化け比べ', '木の上の火'],
    ],
    3: [
      ['帰れぬ小道', b('塚の主', 'gaishou gaikotsu gaikotsu', '骨を呼び戻す将から討て。')],
      ['杉の間の罠', b('林の荒くれ', 'onikuma kibajishi saru', '厚い毛皮と厚い防壁。長引けば傷がふさがる。')],
      [b('牛を牽く婆', 'ushioni yamauba', '角に触れると手を切る。婆は弱った者を見ている。'), '社を渡る白狐'],
    ],
    4: [
      ['女郎蜘蛛の機屋', '森の大口'],
      ['狐と天狗の盟約', '天狐の嫁入り'],
      ['尾を習う子ら', b('木立の王たち', 'makami onikuma ookami', '獣の王が三頭、同じ獲物を見つけた。')],
    ],
  } },
  // 鳥居前: 数えるたびに数の変わる鳥居。稲荷へ参る者を、狐と門前の者が試す。
  n30: { land: 'forest', homes: {
    1: [
      [b('鳥居の子狐', 'kogitsune kogitsune', 'くぐる前に一礼せよ。しなければ札を抜かれる。'), b('参道の忘れ傘', 'kogitsune karakasa', '雨の日に忘れられた傘が、狐の供をしている。')],
      [b('油揚げ泥棒', 'nusubito kogitsune', '供え物を盗んだ男と、それを追う狐。どちらも敵だ。'), b('数え違いの鳥居', 'nurikabe kogitsune', '一つ多いと思えば、壁だった。')],
      [b('千本目の鳥居', 'kogitsune kogitsune kogitsune', '三匹が代わる代わる化ける。軽い札で剥がせ。'), b('参道の提灯', 'kogitsune onibi kogitsune', '提灯だと思えば火だ。消えぎわに爆ぜる。')],
    ],
    2: [
      [b('参道の茶屋娘', 'youko karakasa', '娘の差す傘にも、目が一つある。身かわしを剥がせ。'), b('賽銭荒らし', 'nusubito nukenin nusubito', '逃げ足の速い三人。抜け忍が弱った者を狙う。')],
      [b('狐面の参拝者', 'noppera kogitsune karakasa', '面の下にも顔がない。手の順は変わらない。'), '森の化け比べ'],
      ['木の上の火', b('狐と烏の縄張り', 'karasu kogitsune kogitsune', '供え物の取り合いに巻き込まれた。')],
    ],
    3: [
      ['帰れぬ小道', b('赤い回廊', 'youko youko tsuchigumo', '鳥居の間に糸が張られている。')],
      ['杉の間の罠', b('使い姫の試し', 'byakko kogitsune kogitsune', '日ごとに力を増す。早く決めよ。')],
      [b('帰りの鳥居', 'byakko noppera youko', '数が合わない。後ろの参拝者に顔がない。'), '社を渡る白狐'],
    ],
    4: [
      ['女郎蜘蛛の機屋', '森の大口'],
      ['狐と天狗の盟約', '天狐の嫁入り'],
      ['尾を習う子ら', b('終わらぬ参道', 'tenko byakko noppera', 'くぐるほど尾の影が増えていく。')],
    ],
  } },
  // 稲荷下: 泣き地蔵の立つ坂。社に入れてもらえない小さなものが寄り集まる。
  n36: { land: 'forest', homes: {
    1: [
      [b('地蔵の涙雨', 'd_amefuri kogitsune', '小僧が泣けば地蔵も泣く。札が重くなる前に帰せ。'), b('供養の古傘', 'karakasa karakasa', '地蔵に掛けられた傘が、笠と間違われて怒る。')],
      [b('地蔵の足元', 'd_hakate kogitsune', '供え物に伸ばした手を、土の中から掴まれた。'), b('濡れ坂', 'd_amefuri karakasa kogitsune', '雨と傘と狐。攻撃の札を選んで進め。')],
      [b('消えない線香', 'onibi d_amefuri onibi', '雨でも消えぬ火が二つ。間で小僧が雨を呼ぶ。'), b('迎えを待つ骨', 'gaikotsu kogitsune gaikotsu', '地蔵に手を引かれ損ねた骨が、狐に化かされている。')],
    ],
    2: [
      [b('名のない子ら', 'shinigami d_amefuri d_hakate', '帳面に名がなく、行くところがない。'), b('地蔵堂の巣', 'tsuchigumo kogitsune tsuchigumo', '堂の中は糸だらけ。軽い札で切れ。')],
      [b('泣き声の主', 'd_onryo d_amefuri onibi', '泣いているのは地蔵ではない。三合目の前に。'), b('供え火', 'youko onibi onibi', '娘の周りで火が踊る。')],
      ['森の化け比べ', '木の上の火'],
    ],
    3: [
      ['帰れぬ小道', b('石積みの坂', 'd_dokurotou d_hakate d_onryo', '積んだ石は髑髏だった。塔から崩せ。')],
      [b('坂の下の三人連れ', 'shinigami youko noppera', '誰一人、足音がしない。'), '杉の間の罠'],
      [b('泣き狐', 'byakko d_onryo kogitsune', '子を亡くした白狐に、怨霊が寄り添う。'), '社を渡る白狐'],
    ],
    4: [
      ['女郎蜘蛛の機屋', b('地蔵の背負うもの', 'tenko shinigami kogitsune', '地蔵が目を開けると、九つの尾が見えた。')],
      ['森の大口', '狐と天狗の盟約'],
      ['天狐の嫁入り', '尾を習う子ら'],
    ],
  } },
  // 紅葉: 紅葉狩りの宴が続く谷。酔客と狐狸、そして鬼女の一党がまぎれこむ。
  n35: { land: 'forest', homes: {
    1: [
      [b('紅葉狩りの荒らし', 'saru saru kogitsune', '重箱をさらう猿と、酌をする狐。'), b('花見酒の取り立て', 'nusubito ashigaru', '酔ったふりの男が、財布を数えている。')],
      [b('散り紅葉', 'kamaitachi saru kogitsune', '葉と一緒に、刃が舞う。猿と狐はその陰から来る。'), b('鬼女の先触れ', 'kooni kogitsune', '小鬼が毛氈を敷き、狐が酒を注ぐ。')],
      [b('紅葉の幕の内', 'kogitsune karakasa kogitsune', '幕の向こうの笑い声は、三つとも人ではない。'), b('酔いどれ侍', 'nobushi ashigaru ashigaru', '数が揃っている間は強気だ。')],
    ],
    2: [
      [b('紅い猿', 'hihi saru saru', '紅葉より赤い顔が、腕を振り上げた。'), b('酌をする娘', 'youko kooni', '袖の中に札が消える。鬼の金棒に気をつけよ。')],
      [b('宴の女主人', 'yamauba kogitsune kooni', '面を外せば、裂けた口が笑う。'), b('宴の囃子方', 'taikouchi nobushi nukenin', '太鼓が鳴るほど、一撃が重くなる。')],
      ['森の化け比べ', '木の上の火'],
    ],
    3: [
      ['帰れぬ小道', b('紅い糸', 'tsuchigumo yamauba tsuchigumo', '葉の間の赤い糸は、紅で染めたものではない。')],
      [b('剣の舞', 'hitokiri taikouchi youko', '舞の拍子で斬り返す。攻撃札は二枚まで。'), '杉の間の罠'],
      [b('鬼女の本性', 'gokusotsu yamauba', '宴の客は、みな皿の上だった。'), '社を渡る白狐'],
    ],
    4: [
      [b('紅葉の御前', 'jorou yamauba tsuchigumo', '幕が上がると、八本の足が衣から伸びた。'), '女郎蜘蛛の機屋'],
      ['森の大口', '狐と天狗の盟約'],
      ['天狐の嫁入り', '尾を習う子ら'],
    ],
  } },
  // 湖北: 湖心ノ塔を望む北の岸。霧の朝、塔の影から河童と水鳥のような火が渡ってくる。
  n20: { land: 'sea', homes: {
    1: [
      [b('岸辺の相撲', 'kogappa kogappa', '取組を最後まで見届ければ、二匹とも礼をする。'), b('塔の影のくらげ', 'd_kurage kogappa', '毒の触手が仲間を癒やす。火より先に手を打て。')],
      [b('塔参りの追い剥ぎ', 'nobushi nusubito kogappa', '参拝の舟を狙う男に、河童が手を貸す。'), b('遣らずの雨', 'd_amefuri kogappa kogappa', '札が重くなる。小僧を帰せば、雨もやむ。')],
      [b('岸の遊び仲間', 'kogappa kogappa yamainu', '犬は礼を知らない。先に犬から。'), b('霧の渡り火', 'kogappa onibi onibi', '火に挟まれた河童。皿の水で火は消えない。')],
    ],
    2: [
      [b('水鏡の外法師', 'onmyoji kogappa kogappa', '塔の問いを盗もうとした男が、河童を縛っている。'), '泥の大波'],
      [b('雨宿りの女', 'd_nureonna karakasa karakasa', '傘を差しかけてはいけない。血を吸われる。'), b('塔守の大河童', 'oogappa d_kurage kogappa', '皿の水とくらげの癒やし。一気に削りきれ。')],
      [b('霧の中の客', 'noppera d_kurage d_kurage', '霧から出てきた者に顔がない。手の順を覚えよ。'), '水神の祭り'],
    ],
    3: [
      ['水に映る城', '黒河童の一家'],
      [b('蜃の宴', 'd_shin noppera d_nureonna', '見えているものは、どれも本物ではない。'), b('塔を巻く霧', 'mizuchi oogappa d_kurage', '札が重くなり、霊力が抜かれる。短く決めよ。')],
      [b('塔の沈み石', 'kurogappa d_suishi d_suishi', '傷がひとりでに塞がる。一人ずつ仕留めよ。'), '霧の夜釣り'],
    ],
    4: [
      ['水辺の外道', '河童三代'],
      ['血の淵の主', '八つの波'],
      [b('湖底の楼', 'jigokugappa d_shin kurogappa', '塔は二つあった。沈んでいるほうに主がいる。'), '沈んだ社の主'],
    ],
  } },
  // 湖東: 遺跡の石が水から覗く浅瀬。沈んだ者と、石に棲むものが眠る。
  n33: { land: 'sea', homes: {
    1: [
      [b('水底の手', 'd_hakate kogappa', '足首を掴まれ、札が一枚沈んでいく。'), b('沈み石の番人', 'nurikabe kogappa', '水の中に壁が立っている。貫くか、剥がせ。')],
      [b('流れ着いた骨', 'gaikotsu kogappa', '骨は二合で起き上がる。河童が水をかけている。'), b('石畳の下', 'd_hakate d_hakate gaikotsu', '遺跡の石の数だけ、手が伸びてくる。')],
      [b('遺跡荒らし', 'nusubito nusubito kogappa', '濡れた荷を担いだ二人。逃げられる前に。'), b('浅瀬の亡者', 'gaikotsu gaikotsu d_kurage', 'そろえて弱らせ、続けて倒せ。くらげの毒に注意。')],
    ],
    2: [
      ['泥の大波', b('扉になった河童', 'nurikabe oogappa', '壁の後ろで皿の水を汲んでいる。')],
      [b('水底の番兵', 'd_suishi kogappa kogappa', '水を吸った具足が塞がる。一人ずつ仕留めよ。'), b('石室の糸', 'tsuchigumo d_kurage d_kurage', '湿った糸は切れにくい。軽い攻撃札で切れ。')],
      [b('遺跡の武者', 'musha_g d_kurage', '構えの間は斬り返す。くらげから落とせ。'), '水神の祭り'],
    ],
    3: [
      ['水に映る城', '黒河童の一家'],
      [b('遺跡の守将', 'gaishou d_suishi gaikotsu', '骨を呼ぶ将から討て。'), b('石扉の幻', 'd_shin d_suishi d_suishi', '開いた扉は、貝の口だった。')],
      ['霧の夜釣り', b('沈んだ一軍', 'd_suishi d_suishi musha_g', '三人とも一度では沈まない。大技は後に取っておけ。')],
    ],
    4: [
      ['水辺の外道', '河童三代'],
      [b('湖の大骸', 'gasha d_suishi d_suishi', '水が引くと、浅瀬はすべて骨だった。'), '血の淵の主'],
      ['八つの波', '沈んだ社の主'],
    ],
  } },
  // 湖南: 湖が川に変わる葦の岸。漁師の網を破る河童と、三ツ辻から流れてくる無頼がいる。
  n41: { land: 'sea', homes: {
    1: [
      [b('網代の無頼', 'nobushi nobushi', '漁の上がりをはねる二人組。吠えた番に叩け。'), b('河童を飼う足軽', 'kogappa ashigaru', '河童は礼を返すが、足軽は返さない。')],
      [b('川止め', 'd_amefuri nobushi ashigaru', '雨で足止めの旅人を、男たちが囲む。'), b('川原の犬', 'yamainu yamainu kogappa', '魚の腸に集まる犬。数を減らせ。')],
      [b('簗番', 'tatemochi nobushi nusubito', '楯で川筋を塞ぐ。楯の者から崩せ。'), b('魚籠さらい', 'kogappa nusubito kogappa', '魚の次は財布が狙われる。')],
    ],
    2: [
      ['泥の大波', b('川漁の熊', 'higuma kogappa', '立ち上がった熊の、次の番を外せ。')],
      [b('川筋の親分', 'oogappa nobushi nobushi', '河童の親分に、人の子分。癒える前に削れ。'), b('川端の柳', 'd_nureonna nukenin', '女を助けに入ると、背中から刺される。')],
      ['水神の祭り', b('網を破るもの', 'd_isonade kogappa', '二度かわす。軽い札で剥がしてから大技を。')],
    ],
    3: [
      ['水に映る城', '黒河童の一家'],
      [b('簗にかかった具足', 'd_suishi kurogappa kogappa', '網の中で、まだ刀を握っている。'), b('用心棒の蛟', 'mizuchi nukenin kogappa', '毒と待ち伏せ。弱った者に防壁を。')],
      ['霧の夜釣り', b('川を売る男', 'kurogappa hitokiri nukenin', '霊力を喰う河童と、三枚で斬り返す男。')],
    ],
    4: [
      [b('川筋の大元締め', 'jigokugappa gedou', '斬り返しと血の池。封印を温存せよ。'), '水辺の外道'],
      ['河童三代', '血の淵の主'],
      ['八つの波', '沈んだ社の主'],
    ],
  } },
  // 葦原: 背丈より高い葦の原。汐見城の河太郎に追われた河童と、身を隠す者が潜む。
  n31: { land: 'sea', homes: {
    1: [
      [b('葦笛', 'kogappa karakasa', '笛を吹く河童に、傘が拍子を取る。攻撃の札で進め。'), b('化かされた河童', 'kogitsune kogappa', 'どちらが狐でどちらが河童か、当てずに斬れ。')],
      [b('葦灯り', 'kogappa d_yomiga', '灯に寄るのは黄泉の蛾だ。死相が積もる前に。'), b('鴨狙い', 'yamainu kogitsune yamainu', '鴨を追う獣が、こちらの足音に振り向いた。')],
      [b('葦の中の舟泥棒', 'nusubito ashigaru nusubito', '舟を返せと言うと、三人立ち上がった。'), b('葦の砦', 'nobushi houkahei nobushi', '火薬を抱えた男がいる。葦ごと燃える前に防壁を。')],
    ],
    2: [
      [b('葦間の母子', 'd_nureonna kogitsune', '子は狐、母は濡れた蛇。抱かれるな。'), '泥の大波'],
      [b('葦に張る巣', 'tsuchigumo kogappa tsuchigumo', '葦と糸の見分けがつかない。'), '水神の祭り'],
      [b('追われた大河童', 'oogappa nukenin', '城を追われた恨みを、忍びに買われている。'), b('葦隠れ', 'nukenin nukenin kogappa', '身を隠す忍びが二人。河童が抜け道を教えた。')],
    ],
    3: [
      ['水に映る城', '黒河童の一家'],
      [b('泥の牛', 'kurogappa ushioni', '触れると棘、傷つくと霊力を失う。'), b('葦原の化け霧', 'mizuchi byakko d_nureonna', '札の値が上がり、重くもなる。軽い札を残せ。')],
      ['霧の夜釣り', b('葦の葉の刺客', 'hitokiri nukenin nukenin', '葉ずれの音が三つ。弱った者を庇え。')],
    ],
    4: [
      ['水辺の外道', b('葦原の王', 'jigokugappa ushioni', '泥から角と皿が現れる。防壁なしでは触れるな。')],
      ['河童三代', '血の淵の主'],
      ['八つの波', '沈んだ社の主'],
    ],
  } },
  // 舟寄: 渡し舟の着く浜。渡し守に化けたものが、客の荷と命を量る。
  n38: { land: 'sea', homes: {
    1: [
      [b('柄杓の渡し守', 'd_funayurei kogappa', '霊力を汲み出される。先に沈めよ。'), b('抜け荷の夜', 'd_nukeni ashigaru', '縄で手札を縛られる。よろけたところに鉤が来る。')],
      [b('荷抜きの三人', 'd_nukeni d_nukeni nusubito', '縛られ、裂かれ、盗まれる。盗人から倒せ。'), b('舟待ちの客', 'kogappa kogappa karakasa', '傘と河童が、舟賃を相談している。')],
      [b('夜舟の灯', 'd_funayurei onibi onibi', '灯が二つ、舟が一つ。灯は消えぎわに爆ぜる。'), b('着かない岸', 'nurikabe kogappa kogappa', '岸だと思って漕げば壁だった。河童が笑う。')],
    ],
    2: [
      ['泥の大波', b('血の匂う荷', 'd_same d_nukeni d_nukeni', '弱った者へ食らいつく。防壁で守れ。')],
      [b('船幽霊の宴', 'd_funayurei d_funayurei umibouzu', '汲み出された霊力が、波になって返ってくる。'), b('舟を引く手', 'oogappa d_funayurei kogappa', '霊力を二人がかりで抜かれる。使える札から使え。')],
      ['水神の祭り', b('忍びの荷', 'nukenin d_nukeni d_nukeni', '荷の中身を見た者は、生きて岸に着かない。')],
    ],
    3: [
      [b('三途の渡し', 'kurogappa d_funayurei d_funayurei', '渡し賃は霊力で払う。防壁で触れさせるな。'), '水に映る城'],
      [b('舟上の刀', 'hitokiri d_nukeni d_nukeni', '逃げ場のない舟で、三枚重ねるな。'), '黒河童の一家'],
      [b('渡しの主', 'mizuchi d_funayurei umibouzu', '札が重くなり、霊力も減る。沈む前に決めよ。'), '霧の夜釣り'],
    ],
    4: [
      ['水辺の外道', '河童三代'],
      ['血の淵の主', b('大蛇の渡し', 'orochi d_funayurei d_funayurei', '舟板だと思えば鱗だった。')],
      ['八つの波', '沈んだ社の主'],
    ],
  } },
  // 狭瀬: 潮の速い狭い瀬戸。渦に呑まれた舟の者と、流れを待ち伏せる魚の化け物がいる。
  n23: { land: 'sea', homes: {
    1: [
      [b('渦の底の漕ぎ手', 'd_funayurei gaikotsu', '骨は起き上がる。柄杓は先に沈めよ。'), b('潮だまり', 'kogappa d_kurage', '毒の触手を避けて、河童の礼を待て。')],
      [b('潮待ちの賊', 'nusubito d_nukeni nusubito', '潮が変わるまでに、荷を抜いて逃げる気だ。'), b('瀬戸の相撲取り', 'd_kani kogappa', '甲羅は手を切る。手数より重さで。')],
      [b('流れくらげ', 'd_kurage d_kurage d_funayurei', '癒やし合う前に、一匹ずつ片づけよ。'), b('蟹の横道', 'd_kani d_kurage d_kani', '棘と毒。触れる回数を減らせ。')],
    ],
    2: [
      [b('瀬戸の人喰い', 'd_same kogappa', '弱った者に食らいつく。防壁を回せ。'), '沖の大入道'],
      ['赤潮', b('沈んだ水軍', 'd_suishi d_funayurei gaikotsu', '塞がる具足と、霊力を汲む柄杓。')],
      [b('渦の呼び声', 'umibouzu d_kurage d_kurage', '大波とくらげ。くらげを先に。'), b('渦を撫でる尾', 'd_isonade d_kurage', '軽い札で二度剥がしてから、大技を。')],
    ],
    3: [
      [b('渦巻く亡軍', 'd_suishi d_suishi d_funayurei', '一人ずつ、一気に仕留めよ。'), '蜃気楼の漁場'],
      [b('瀬戸の二つ牙', 'mizuchi d_same umibouzu', '毒の牙と、血を追う牙。'), '荒磯の三役'],
      ['尾びれと大波', b('群れ磯撫', 'd_isonade d_isonade d_same', '身かわしが四枚。軽い札を惜しむな。')],
    ],
    4: [
      ['外道の抜け荷', '赤い海'],
      ['沈み宮の使い', '時化の大蛇'],
      ['龍神の先触れ', b('瀬戸を塞ぐ蛇', 'orochi umibouzu d_isonade', '潮が止まった。大蛇が寝返りを打っている。')],
    ],
  } },
  // 細浜: 痩せた砂浜の漁村跡。拾い物で食う者と、夜に上がってくるものの取り合い。
  n27: { land: 'sea', homes: {
    1: [
      [b('浜拾い', 'nusubito yamainu', '犬に吠えさせ、自分は懐を探る。'), b('流木小屋の三人', 'nobushi nusubito ashigaru', '焚き火に当たれと言う。財布を押さえて座れ。')],
      [b('焙烙の荷', 'd_nukeni houkahei', '荷を斬れば爆ぜる。防壁を張ってから。'), b('蟹と野良犬', 'd_kani yamainu', '犬が蟹に鼻を挟まれている。先に犬を。')],
      [b('夜の浜遊び', 'kogappa kogappa d_kurage', '礼を待つ間に毒が回る。くらげから。'), b('浜の白壁', 'nurikabe d_kurage d_kurage', '満ち潮に押され、壁とくらげが寄せてくる。')],
    ],
    2: [
      ['沖の大入道', b('網にかかった女', 'd_ningyo d_kurage', '歌を聴くと、次の番の気力が減る。')],
      ['赤潮', b('浜で赤子を抱く女', 'd_nureonna d_kurage d_funayurei', '抱かせられたら、腕から離れない。')],
      [b('血の浜', 'd_same yamainu yamainu', '犬も鮫も、弱った者から目を離さない。'), b('浜の取引', 'd_nukeni nukenin d_nukeni', '見られた以上は、という顔が三つ。')],
    ],
    3: [
      [b('浜の用心棒', 'hitokiri d_nukeni d_nukeni', '縛られて焦るな。三枚目で斬られる。'), b('潮けむりの女', 'd_shin d_nureonna d_kurage', '幻の女が手札を奪い、本物が血を吸う。')],
      ['蜃気楼の漁場', b('磯女の簪', 'mizuchi d_nureonna d_kurage', '蛇が二匹とくらげが一つ。毒が回る前に決めよ。')],
      ['荒磯の三役', '尾びれと大波'],
    ],
    4: [
      ['外道の抜け荷', '赤い海'],
      [b('蛇の浜', 'orochi d_nureonna d_nureonna', '女たちが道を開けると、八つの首が上がってきた。'), '沈み宮の使い'],
      ['時化の大蛇', '龍神の先触れ'],
    ],
  } },
  // 東ノ果: 陸の尽きる東の岬。古屋敷から流れた骨と、海の彼方から寄せるものが出会う。
  ne: { land: 'sea', homes: {
    1: [
      [b('帰らぬ船', 'd_funayurei d_funayurei', '柄杓が二本。底のある柄杓なら舟が沈む。'), b('彼岸の灯', 'd_yomiga d_kurage d_yomiga', '死相と毒。海の向こうから漂ってくる。')],
      [b('岬の墓守', 'gaikotsu d_kani', '骨は二合で起き、蟹は手を切る。'), b('寄せる骨', 'gaikotsu d_funayurei gaikotsu', '潮が引くたび、骨がまた立つ。')],
      [b('果ての壁', 'nurikabe onibi onibi', 'この先に陸はない、と壁が言う。'), b('平家の供養火', 'd_kani d_kani onibi', '背中の顔が怒っている。火は消えぎわに爆ぜる。')],
    ],
    2: [
      ['沖の大入道', b('果ての歌', 'd_ningyo d_funayurei', '歌に酔うと、舟は沖へ向かう。')],
      ['赤潮', b('彼岸の迎え舟', 'shinigami d_funayurei gaikotsu', '名を呼ばれても、乗ってはならない。')],
      [b('岬の討ち死に', 'd_suishi gaikotsu gaikotsu', '倒れた順に、また起きてくる。'), b('海坊主の漁火', 'umibouzu onibi onibi', '漁火を頼りに来た者を、大波が呑む。')],
    ],
    3: [
      [b('常世の船団', 'gaishou d_funayurei gaikotsu', '船の大将から討て。'), b('流れ棺', 'd_suishi d_kanoke d_funayurei', '棺の中身も、一度だけ起き上がる。')],
      ['蜃気楼の漁場', b('楼と歌', 'd_shin d_ningyo d_same', '見えて聞こえるものを信じるな。鮫だけが本物だ。')],
      ['荒磯の三役', '尾びれと大波'],
    ],
    4: [
      ['外道の抜け荷', '赤い海'],
      [b('常世の門', 'orochi d_shin d_ningyo', '日の出の海が割れ、大蛇と楼が浮かび上がる。'), '沈み宮の使い'],
      ['時化の大蛇', '龍神の先触れ'],
    ],
  } },
  // 茜浜: 緋ノ宮に近い、夕焼けの美しい浜。白灯台へ渡る者を無頼と海の妖が狙う。
  n55: { land: 'sea', homes: {
    1: [
      [b('灯台破り', 'd_nukeni nobushi', '灯を消し、迷った船から荷を取る。'), b('茜の化かし', 'kogappa kogitsune', '夕焼けが二度沈んだら、狐のしわざだ。')],
      [b('夕凪の無頼', 'nobushi ashigaru nobushi', '夕日を背に三人。数を減らせば腰が引ける。'), b('浜の関所', 'tatemochi d_nukeni ashigaru', '誰の許しもない関所。楯の者から。')],
      [b('蟹売り', 'nusubito d_kani', '売り物の蟹に手を切られ、財布まで抜かれる。'), b('不知火', 'onibi kogappa onibi', '沖の火が浜まで来た。防壁を張ってから消せ。')],
    ],
    2: [
      ['沖の大入道', '赤潮'],
      [b('鮫狩りの男たち', 'd_same nobushi nobushi', '飼っているのか、飼われているのか。'), b('海月使い', 'onmyoji d_kurage d_kurage', '火の粉が札に混ざり、毒が回る。')],
      [b('落ちる夕日', 'tsurube d_kurage d_kurage', '夕日と見えた火が爆ぜる。防壁を張れ。'), b('茜の荒磯', 'd_isonade d_kani', 'かわす尾と、手を切る甲羅。')],
    ],
    3: [
      ['蜃気楼の漁場', b('浜の決闘', 'hitokiri d_same nukenin', '立会人は鮫だという。攻撃札は二枚まで。')],
      [b('燃える蜃気楼', 'wanyudo d_shin tsurube', '走るほど勢いを増す車が、幻の町を抜けてくる。'), b('逢魔が浜', 'mizuchi tsurube d_kurage', '毒と火。夕暮れが終わる前に決めよ。')],
      ['荒磯の三役', '尾びれと大波'],
    ],
    4: [
      ['外道の抜け荷', '赤い海'],
      [b('沈む日輪', 'kasha umibouzu wanyudo', '火の車が海を沸かす。防壁を厚く、短く。'), '沈み宮の使い'],
      ['時化の大蛇', '龍神の先触れ'],
    ],
  } },
  // 灯台前: 白灯台の光が回る岩礁。座礁した船の荷と乗り手が、今も波間にいる。
  n52: { land: 'sea', homes: {
    1: [
      [b('灯に寄るもの', 'd_kurage onibi', '光が回るたび、少しずつ近づいている。'), b('難破船漁り', 'nusubito nusubito d_nukeni', '流れ荷は拾った者のもの、という三人。')],
      [b('座礁船の水夫', 'gaikotsu gaikotsu', '骨になっても舵を離さない。続けて倒せ。'), b('灯の届かぬ舟', 'd_funayurei d_kurage d_funayurei', '柄杓で霊力を、触手で命を。')],
      [b('時化の前', 'd_amefuri karakasa d_kurage', '雨が札を重くする。海が荒れる前に。'), b('岩場の先客', 'd_kani nusubito', '蟹に挟まれた盗人が、八つ当たりしてくる。')],
    ],
    2: [
      ['沖の大入道', b('惑わせの歌', 'd_ningyo d_nukeni', '歌で船を寄せ、荷を抜く。喉を塞げ。')],
      ['赤潮', b('船荷の番人', 'd_same d_nukeni d_nukeni', '荷を狙う者を、鮫に食わせている。')],
      [b('沈船の守り', 'd_suishi d_kani d_funayurei', '塞がる具足と、棘のある甲羅。'), b('嵐の先駆け', 'd_raiju d_kurage', '動くたびに速くなる。痺れて霊力を失う。')],
    ],
    3: [
      [b('もう一つの灯台', 'd_shin d_funayurei d_funayurei', '灯が二つ見えたら、片方は貝の口だ。'), '蜃気楼の漁場'],
      ['荒磯の三役', b('嵐の夜', 'd_raiju mizuchi umibouzu', '稲妻と霧。早いほうから仕留めよ。')],
      ['尾びれと大波', b('岩礁の亡霊船', 'd_isonade d_suishi d_suishi', '尾が舵を折り、具足が乗り込んでくる。')],
    ],
    4: [
      ['外道の抜け荷', '赤い海'],
      [b('灯台を巻く嵐', 'orochi d_raiju', '稲光のたび、首の数が違って見える。'), '沈み宮の使い'],
      ['時化の大蛇', '龍神の先触れ'],
    ],
  } },
  // 若草: 春の草原。子を連れた獣が草を食み、旅の者が昼寝をする、狐と犬の野。
  n18: { land: 'plain', homes: {
    1: [
      [b('春の子狐', 'kogitsune kogitsune', '二匹で一人前の化け方。一撃目はかわされる。'), b('花畑の猪', 'inoshishi kogitsune', '子狐が背に乗っている。地を掻いたら備えよ。')],
      [b('狐と犬の追いかけっこ', 'kogitsune yamainu', '遊びの途中。どちらも本気で噛む。'), b('若草の野犬', 'yamainu yamainu yamainu', '腹を空かせた春の犬。まず一匹減らせ。')],
      [b('昼寝の足軽', 'ashigaru ashigaru kogitsune', '起こしたのは狐なのに、怒りはこちらへ。'), b('春一番', 'kamaitachi yamainu kogitsune', '突風に斬られ、犬に追われ、最後に化かされる。')],
    ],
    2: [
      [b('草原の追い込み', 'kibajishi ookami', '狼に追われた牙猪が、一直線に来る。'), '山を下りた大猪'],
      [b('狐を狙う狼', 'ookami kogitsune', '先に喰われるのは、弱った者だ。'), b('狐の子育て', 'youko kogitsune kogitsune', '母は三つの狐火を重ねる。身かわしを剥がせ。')],
      ['夜祭りの帰り', b('草むしろの賭場', 'nukenin nobushi nobushi', '負けの込んだ三人が、刀で払うと言う。')],
    ],
    3: [
      ['豊穣の白狐', '人里の熊'],
      [b('野に伏す剣客', 'hitokiri ookami ookami', '狼を友とする男。三枚重ねるな。'), b('若草の嫁入り', 'byakko youko kogitsune', '晴れているのに雨。行列を見た者は帰れない。')],
      [b('草の海の狩り', 'senbiki ookami yamainu', '草が三筋に割れて、近づいてくる。'), '里を囲む遠吠え'],
    ],
    4: [
      ['火の車の大路', b('春を呼ぶ九尾', 'tenko kogitsune yamainu', '草原の花がすべて狐火に変わった。')],
      ['里の外道', '御犬様'],
      ['鬼の年貢', '九尾の夜祭り'],
    ],
  } },
  // 稲架: 刈り終えた稲の架が並ぶ田。落ち穂を狙う小さな獣と、案じ顔の狐がいる。
  n17: { land: 'plain', homes: {
    1: [
      [b('落ち穂拾い', 'd_tesso kogitsune', '鉄の歯は、米の次に山札をかじる。'), b('稲架の隠れんぼ', 'saru kogitsune', '稲の陰から石が飛び、札が消える。')],
      [b('田を掘る猪', 'inoshishi yamainu', '犬がけしかけている。突進はその番に受けよ。'), b('稲を喰う群れ', 'd_tesso d_tesso d_tesso', '群れるほど強い。まとめて弱らせよ。')],
      [b('稲泥棒', 'nusubito ashigaru kogitsune', '盗んだ稲の下から、狐の尾が出ている。'), b('稲架の夜道', 'karakasa onibi kogitsune', '稲の向こうの灯は、家の灯ではない。')],
    ],
    2: [
      [b('虫送りの呪い師', 'onmyoji d_tesso d_tesso', '送るふりをして、鼠を呼んでいる。'), '山を下りた大猪'],
      [b('相撲の相手', 'akaoni inoshishi', '奉納相撲の相手が、本物の鬼だった。'), b('稲刈り婆', 'yamauba kogitsune d_tesso', '鎌を研ぐ音がする。弱った者を守れ。')],
      ['夜祭りの帰り', b('米蔵の嫁', 'youko d_tesso kogitsune', '嫁に来てから、米の減りが早い。')],
    ],
    3: [
      [b('蔵の守り神', 'byakko d_tesso youko', '札の値が上がり、山札が減っていく。'), '豊穣の白狐'],
      ['人里の熊', b('刈田の荒くれ', 'kibajishi kibajishi higuma', '重い突進が続けて来る。防壁を重ねよ。')],
      ['里を囲む遠吠え', b('狼と狐の年越し', 'senbiki kogitsune yamainu', '餌のない冬、組むはずのない二匹が組んだ。')],
    ],
    4: [
      [b('稲荷の怒り', 'tenko d_tesso d_tesso', '初穂を盗んだ者を、狐の王が探している。'), '火の車の大路'],
      ['里の外道', '御犬様'],
      ['鬼の年貢', '九尾の夜祭り'],
    ],
  } },
  // 千枚田: 山裾に重なる無数の棚田。田の数だけ月が映り、案山子が夜ごと場所を変える。
  n40: { land: 'plain', homes: {
    1: [
      [b('案山子の代わり', 'karakasa saru', '一本足で跳ねるのは、案山子ではなく傘だ。'), b('田の水番', 'd_amefuri kogappa', '河童が水を守り、小僧が雨を降らせる。礼を待て。')],
      [b('長雨の田', 'd_amefuri d_tesso d_tesso', '雨が札を重くし、鼠が苗をかじる。'), b('棚田荒らし', 'inoshishi saru saru', '猿が石を落とし、猪が畦を崩す。')],
      [b('畦の行き止まり', 'nurikabe karakasa', '昨日まで道だった。札を使うたび傘が喜ぶ。'), b('田毎の狐火', 'onibi onibi kogitsune', '月の数より火の数が多い。消すたびに爆ぜる。')],
    ],
    2: [
      [b('水争い', 'oogappa d_amefuri kogappa', '水を引かせぬ大河童。雨の小僧から帰せ。'), b('畦の大百足', 'oomukade d_amefuri', '雨に誘われて這い出た。毒消しを。')],
      ['山を下りた大猪', b('顔のない案山子', 'noppera karakasa saru', '振り向く順はいつも同じ。覚えて受けよ。')],
      ['夜祭りの帰り', b('田に落ちる月', 'tsurube onibi onibi', '落ちて爆ぜる月もある。防壁を先に。')],
    ],
    3: [
      [b('三人案山子', 'noppera noppera karakasa', '顔がなくても、手の順は変わらない。'), b('棚田の龍', 'mizuchi d_amefuri oogappa', '霧と雨。札は重くなる一方だ。早く決めよ。')],
      ['豊穣の白狐', b('代掻きの暴れ牛', 'kibajishi ushioni', '重い突進と、角の棘。重い一枚で応じよ。')],
      ['人里の熊', '里を囲む遠吠え'],
    ],
    4: [
      ['火の車の大路', '里の外道'],
      ['御犬様', '鬼の年貢'],
      ['九尾の夜祭り', b('千枚田の大蛇', 'orochi d_amefuri mizuchi', '田の一枚一枚が鱗だった。首を数えて攻めよ。')],
    ],
  } },
  // 水車: 夜だけ回る水車小屋。粉を挽く音に誘われて、水の者と町の者が寄ってくる。
  n42: { land: 'plain', homes: {
    1: [
      [b('粉袋の鼠', 'd_tesso kogappa', '粉まみれの鼠と、水を止める河童。'), b('粉屋の裏口', 'nusubito d_tesso', '盗人の袋に穴を開けたのは鼠だ。機嫌が悪い。')],
      [b('水路の手', 'kogappa d_hakate', '水車を回していたのは、土の中の手だった。'), b('水車番', 'kogappa kogitsune', '礼をする河童と、頭を下げない狐。')],
      [b('夜回る水車', 'onibi kogappa', '誰もいないのに回っている。火が一つ、皿が一つ。'), b('石臼の壁', 'nurikabe d_tesso d_tesso', '壁が挽き、鼠が運ぶ。壁を貫くか剥がせ。')],
    ],
    2: [
      [b('外れた水車', 'wanyudo kogappa', '火のついた車輪が追ってくる。早く止めよ。'), b('からくり水車', 'd_karakuri d_karakuri d_tesso', 'ばねを巻いた次の番、倍の一撃が来る。')],
      ['山を下りた大猪', b('人を挽く婆', 'yamauba d_tesso d_tesso', '臼に入れるのは麦ではない。弱った者を守れ。')],
      [b('暴れ荷車', 'd_daisha kogappa', '壊すと積荷が爆ぜる。防壁を張って止めよ。'), '夜祭りの帰り'],
    ],
    3: [
      [b('堰の主', 'kurogappa d_tesso oogappa', '霊力を喰われ、山札をかじられる。'), '豊穣の白狐'],
      [b('二つ車', 'wanyudo wanyudo tsurube', '走るほど勢いを増す。片方ずつ、一気に止めよ。'), b('粉挽きの祭り', 'd_daisha d_karakuri d_karakuri', '荷車とからくりが、勝手に踊り出した。')],
      ['人里の熊', '里を囲む遠吠え'],
    ],
    4: [
      [b('地獄の水車', 'kasha kogappa kogappa', '血を挽く車を、河童が回している。'), '火の車の大路'],
      ['里の外道', '御犬様'],
      ['鬼の年貢', '九尾の夜祭り'],
    ],
  } },
  // 稲穂: 緋ノ宮の米を支える田。実りを狙う無頼の一味と、風の獣が駆け抜ける。
  n58: { land: 'plain', homes: {
    1: [
      [b('刈り時の無頼', 'nobushi nusubito', '刈るのは稲だけではないらしい。財布を守れ。'), b('稲を渡る風', 'kamaitachi saru', '稲の波が割れたら、刃が来る。猿は落ち穂拾いのついで。')],
      [b('実りの分け前', 'saru kogitsune inoshishi', '三匹とも、取り分に納得していない。'), b('青田刈り', 'ashigaru nobushi ashigaru', '敵国の雑兵くずれ。数を頼みにする。')],
      [b('籾殻の火', 'houkahei nusubito', '火薬を抱えた男が逃げ回る。防壁を先に。'), b('穂を倒す風', 'kamaitachi inoshishi yamainu', '鼬が倒した穂の道を、猪が駆けてくる。')],
    ],
    2: [
      [b('一味の囃子', 'taikouchi nobushi nobushi', '太鼓を止めねば、一撃が重くなり続ける。'), b('年貢の道', 'nukenin nusubito', '米俵の列に、忍びが混じっていた。')],
      ['山を下りた大猪', b('野分の空', 'karasu kamaitachi', 'つむじ風が守りを破る。軽い札で落とせ。')],
      [b('米俵比べ', 'akaoni kooni', '俵を投げて遊んでいる。担いだ番に気をつけよ。'), '夜祭りの帰り'],
    ],
    3: [
      [b('用心棒の先生', 'hitokiri nobushi nobushi', '先生は三枚目を待っている。子分から減らせ。'), b('戦囃子の剣客', 'hitokiri taikouchi nukenin', '拍子に乗せられるな。攻撃は二枚で止めよ。')],
      [b('稲妻の羽', 'karasu karasu kamaitachi', '羽の刃が防壁を破る。身かわしを剥がせ。'), '豊穣の白狐'],
      ['人里の熊', '里を囲む遠吠え'],
    ],
    4: [
      [b('天狗の野分', 'daitengu kamaitachi karakasa', '一扇ぎで田が伏せ、傘が飛ぶ。使う札は五枚まで。'), '火の車の大路'],
      ['里の外道', '御犬様'],
      ['鬼の年貢', '九尾の夜祭り'],
    ],
  } },
  // 橋詰: 橋のたもとの宿場。湯治客と旅芸人に、橋の下の者たちが紛れ込む。
  n19: { land: 'plain', homes: {
    1: [
      [b('湯治客の財布', 'nusubito kogitsune', '娘に見とれる間に、懐が軽くなる。'), b('橋の下', 'kogappa karakasa', '上で傘が跳ね、下で皿の水が揺れる。')],
      [b('橋の代わり', 'nurikabe kogappa', '橋だと思って乗ったのは、壁の背中だった。'), b('宿の忘れ傘', 'karakasa karakasa kogitsune', '札を使うたび、二本そろって笑う。')],
      [b('橋番くずれ', 'nusubito nusubito ashigaru', '橋を渡るなら払え。渡らなくても払え。'), b('旅芸人の用心棒', 'nobushi ashigaru kogitsune', '芸をする狐と、木戸銭を取る男が二人。')],
    ],
    2: [
      [b('橋の下の胴元', 'oogappa nusubito nusubito', '負けた者は、霊力まで取られる。'), b('旅の一座', 'taikouchi nusubito karakasa', '太鼓が鳴るほど危ない。囃子方から黙らせよ。')],
      ['朧の牛車', b('屋台の蕎麦屋', 'noppera kogitsune kogitsune', '振り向いた顔に何もない。客も人ではない。')],
      [b('湯の町の間者', 'nukenin kogitsune', '忍びが化け狐を雇った。軽い札で剥がせ。'), '街道の一味'],
    ],
    3: [
      [b('橋銭の取り立て', 'kurogappa nusubito nusubito', '防壁がなければ、霊力も金も失う。'), '夜更けの行列'],
      [b('化け宿', 'youko noppera kogitsune', '部屋の数だけ化け物がいる。札を抜かれるな。'), b('橋の上の武芸者', 'hitokiri tatemochi nobushi', '楯を先に崩し、三枚目で止まれ。')],
      ['闇の口入れ屋', '街道の火責め'],
    ],
    4: [
      ['夜の大店', b('橋の主', 'gedou tatemochi nusubito', '千人斬りの橋。斬られた刀が欄干に並ぶ。')],
      ['迎え火の車', '街道の外道'],
      ['化け物大路', '百鬼夜行の殿'],
    ],
  } },
  // 城北: 天元城の北に広がる町外れ。黒鉄山城からこぼれた鉄砲と火薬が出回る。
  nb: { land: 'plain', homes: {
    1: [
      [b('蔵破り', 'nusubito houkahei', '火薬の横に、城の金箱も積んである。'), b('城下のあぶれ者', 'ashigaru ashigaru', '勤め先をなくした二人。片方を倒せば弱気になる。')],
      [b('横流しの火薬', 'houkahei ashigaru', '倒れると爆ぜる。防壁を張ってから仕留めよ。'), b('積みかけの石垣', 'nurikabe ashigaru ashigaru', '石垣が動いた。後ろに足軽がいる。')],
      [b('火薬蔵の鼠', 'd_tesso d_tesso houkahei', 'かじった樽から、黒い粉がこぼれている。'), b('普請場の争い', 'tatemochi houkahei nobushi', '楯の陰で火縄に火がついた。')],
    ],
    2: [
      [b('からくり師の蔵', 'd_karakuri d_tesso d_karakuri', 'ばねを巻く音がしたら、次の番は倍だ。'), b('流れの鉄砲打ち', 'teppoushu ashigaru ashigaru', '弾込めの間に倒せ。撃つ番は身をかわせ。')],
      ['朧の牛車', b('城を抜けた銃', 'teppoushu nukenin', '忍びが弱らせ、銃が防壁を貫く。')],
      [b('火薬荷車', 'd_daisha houkahei', '止めても爆ぜ、放っても轢かれる。防壁を。'), '街道の一味'],
    ],
    3: [
      ['夜更けの行列', b('からくり鉄砲', 'd_karakuri d_karakuri teppoushu', '巻いて、撃って、また巻く。隙は一合だけ。')],
      ['闇の口入れ屋', b('城北の筒組', 'teppoushu teppoushu tatemochi', '楯を崩さねば、弾は交互に飛んでくる。')],
      ['街道の火責め', b('火付けの頭', 'hitokiri houkahei houkahei', '三枚重ねるな。火薬は防壁で受けよ。')],
    ],
    4: [
      ['夜の大店', b('鉄火の外道', 'gedou teppoushu teppoushu', '斬り返しと弾。撃つ番の合間に詰めよ。')],
      ['迎え火の車', '街道の外道'],
      ['化け物大路', '百鬼夜行の殿'],
    ],
  } },
  // 三ツ辻: 東西の道が交わる辻。占い師の周りに、行き先を失った者と物の怪が立つ。
  n44: { land: 'plain', homes: {
    1: [
      [b('辻の客引き', 'karakasa kogitsune', 'どの道も近道だと言う。軽い札で正体を剥がせ。'), b('当たる占い', 'd_yomiga kogitsune', '死相が出ていると言われたら、まず蛾を落とせ。')],
      [b('辻の談合', 'nobushi nusubito ashigaru', '三人が三つの道を塞いで、相場を決めている。'), b('辻のにわか雨', 'd_amefuri karakasa karakasa', '傘を貸すと言うが、手を出してはいけない。')],
      [b('辻灯籠', 'onibi karakasa onibi', '灯籠が二つ増えている。傘は笑っている。'), b('四つ目の道', 'nurikabe kogitsune kogitsune', '昨日はなかった道の奥に、壁がある。')],
    ],
    2: [
      [b('辻の似顔絵師', 'noppera nusubito', '描かれた顔が、本人から消えている。'), b('辻に立つ者', 'shinigami karakasa onmyoji', '帳面をめくりながら、道を尋ねてくる。')],
      [b('辻占いの外法師', 'onmyoji karakasa kogitsune', '外れた卦を、呪いで当てにくる。'), '朧の牛車'],
      [b('首吊り松', 'tsurube karakasa karakasa', '松から火が落ちる。傘は下で待っている。'), '街道の一味'],
    ],
    3: [
      [b('凶の卦', 'shinigami onmyoji d_onryo', '呪いと死相。占いは当たりはじめている。'), '夜更けの行列'],
      [b('辻斬りの夜', 'hitokiri shinigami onmyoji', '三枚重ねれば斬られ、長引けば名を書かれる。'), b('辻の捨て名', 'd_onryo noppera shinigami', '名を捨てた者と、名を呼ぶ者。三合目の前に。')],
      ['闇の口入れ屋', '街道の火責め'],
    ],
    4: [
      ['夜の大店', b('魔の三ツ辻', 'tenko shinigami karakasa', 'どの道を選んでも、九つの尾の前に出る。')],
      ['迎え火の車', '街道の外道'],
      ['化け物大路', '百鬼夜行の殿'],
    ],
  } },
  // 鐘ノ音: 鐘の沈んだ古寺の町。日暮れの一打ちを待って、弔いを忘れられた者が出てくる。
  na: { land: 'plain', homes: {
    1: [
      [b('経をかじる鼠', 'd_tesso kogitsune', 'ありがたい文字から先に食べる。'), b('入相の鐘', 'gaikotsu onibi', '鐘が鳴り終わる前に、骨がまた立つ。')],
      [b('倒れた鐘楼', 'nurikabe gaikotsu', '壁を貫くか剥がせ。骨は続けて倒せ。'), b('鐘盗人', 'nobushi houkahei', '鋳潰して玉にする気だ。火薬に気をつけよ。')],
      [b('無縁仏の番', 'd_tesso d_tesso gaikotsu', '供え物を取り合う鼠を、骨が追い払っている。'), b('寺の納戸', 'karakasa onibi onibi', '百年使われた物には、足が生える。')],
    ],
    2: [
      [b('鐘供養の偽僧', 'onmyoji gaikotsu gaikotsu', '骨を起こしているのは、この男の経だ。'), b('名を呼ぶ鐘', 'd_onryo onibi gaikotsu', '鐘の音が、自分の名に聞こえる。早く祓え。')],
      ['朧の牛車', b('鐘を守る武者', 'musha_g karakasa', '一度は起き上がる。構えた番は手を止めよ。')],
      [b('鐘に巻きつく女', 'd_nureonna onibi tsurube', '恋に焼けた蛇の腕に、抱かれるな。'), '街道の一味'],
    ],
    3: [
      ['夜更けの行列', b('沈んだ鐘の底', 'd_onryo gaikotsu gaikotsu', '戦の後まで残る呪い。三合目に急げ。')],
      [b('弔いの列', 'd_kanoke shinigami gaikotsu', '棺の中身も起きる。大技は二度目に。'), b('道成寺の蛇', 'mizuchi onibi onibi', '毒と火。鐘に隠れても焼かれる。')],
      ['闇の口入れ屋', '街道の火責め'],
    ],
    4: [
      ['夜の大店', b('焼けた鐘', 'kasha d_onryo tsurube', '鐘の中で、まだ名を呼ぶ声がする。')],
      ['迎え火の車', '街道の外道'],
      ['化け物大路', '百鬼夜行の殿'],
    ],
  } },
  // 五重塔: 五重塔のそびえる門前町。塔の層ごとに、違うものが棲みついている。
  n11: { land: 'plain', homes: {
    1: [
      [b('塔の登り猿', 'saru karakasa', '相輪に登った猿が、傘を投げ落とす。'), b('二層目の住人', 'd_tesso saru d_tesso', 'かじる音と、跳ねる音。まとめて弱らせよ。')],
      [b('塔の一層目', 'd_tesso onibi', '経蔵の鼠と、油皿の火。'), b('塔番の僧兵', 'tatemochi ashigaru', '楯の者が立つ限り、傷は半分。')],
      [b('塔の常夜灯', 'd_yomiga onibi', '灯に蛾が寄る。火は消えぎわに爆ぜる。'), b('塔に籠もる者', 'tatemochi nobushi houkahei', '楯を崩せば火薬が見える。防壁を。')],
    ],
    2: [
      [b('塔の写経師', 'onmyoji d_tesso', '写しているのは経ではない。火の粉が混ざる。'), b('塔のからくり', 'd_karakuri d_tesso d_tesso', '飛騨の匠の番人形。巻いている間に壊せ。')],
      [b('塔の四層目', 'tsuchigumo d_yomiga tsuchigumo', '糸を切りながら、死相が積もる前に上がれ。'), b('塔の三層目', 'karasu karakasa', 'つむじ風が札を散らす。軽い札で剥がせ。')],
      ['朧の牛車', '街道の一味'],
    ],
    3: [
      ['夜更けの行列', b('塔の五層目', 'byakko karakasa karakasa', '札の値が上がり、札を使えば傘が笑う。')],
      ['闇の口入れ屋', '街道の火責め'],
      [b('塔に落ちた雷', 'd_raiju karasu karasu', '動くたびに速くなる獣。羽の刃は防壁を破る。'), b('塔を守る明王', 'gokusotsu tatemochi', '罪状が読まれる。楯から崩せ。')],
    ],
    4: [
      ['夜の大店', '迎え火の車'],
      [b('相輪の天狗', 'daitengu d_raiju karasu', '塔の先に大天狗。六枚目を見せるな。'), '街道の外道'],
      ['化け物大路', '百鬼夜行の殿'],
    ],
  } },
  // 古屋敷: 主の絶えた広い屋敷。鞠をつく音と、畳の下から伸びる手が客を迎える。
  n39: { land: 'waste', homes: {
    1: [
      [b('土間の忘れ物', 'karakasa d_tesso', '百年待った傘と、代替わりした鼠。'), b('開かずの間', 'nurikabe d_hakate', '襖の向こうは壁、壁の下は手。')],
      [b('床下の気配', 'd_hakate onibi', '畳の縁を踏むな。札が一枚、引きずり込まれる。'), b('留守居の骨', 'gaikotsu kogitsune', '骨は帳場に座り、狐が茶を運ぶ。')],
      [b('鞠の音', 'onibi d_hakate onibi', '鞠と見えたのは火だった。間から手が伸びる。'), b('奥座敷の宴', 'gaikotsu d_hakate gaikotsu', '骨の客が揃っている。続けて倒せ。')],
    ],
    2: [
      [b('名を呼ぶ座敷', 'd_onryo karakasa', '呼ばれても返事をするな。三合目の前に祓え。'), b('蜘蛛の間', 'tsuchigumo d_hakate tsuchigumo', '欄間から糸、畳から手。札を惜しまず使え。')],
      ['砂の下の足音', b('奥方', 'noppera d_hakate karakasa', '御簾を上げると、顔がなかった。手の順は変わらない。')],
      [b('屋敷の忠臣', 'musha_g d_tesso', '主はとうにいない。構えた番は手を止めよ。'), '枯れ井戸の火'],
    ],
    3: [
      [b('屋敷の一族', 'd_onryo noppera d_hakate', '一族が揃って、客を待っていた。'), b('出されぬ葬式', 'd_kanoke d_onryo shinigami', '棺の中身が、自分の名を呼んでいる。')],
      [b('蔵の中の牛', 'tsuchigumo ushioni', '蔵は糸で塞がれ、中で角が光っている。'), '荒れ野の毒牛'],
      ['荒野の対陣', '屍を追う狼'],
    ],
    4: [
      [b('屋敷の女主人', 'jorou d_hakate d_hakate', '糸は手札に残る。畳からも手が伸びる。'), '大骸と帳面'],
      ['亡者を率いる外道', '荒野の大将'],
      ['野火', '鬼の荒行'],
    ],
  } },
  // 枯野: 骸城の前に広がる枯れ草の原。戦に敗れた者が、死んでも帰り道を探している。
  n47: { land: 'waste', homes: {
    1: [
      [b('骨をねだる犬', 'yamainu gaikotsu', 'くわえた骨が起き上がる。犬から減らせ。'), b('帰り道の足軽', 'ashigaru ashigaru d_hakate', '足を止めれば、土に掴まれる。')],
      [b('骨集めの小鬼', 'kooni gaikotsu', '骨で棍棒を作っている。小鬼から当たれ。'), b('枯野の木枯らし', 'kamaitachi gaikotsu gaikotsu', '風が吹くたび、骨が鳴る。')],
      [b('退かぬ殿', 'tatemochi gaikotsu gaikotsu', '楯の者は、まだ生きているつもりでいる。'), b('枯野の敗兵', 'gaikotsu gaikotsu gaikotsu', '三つとも骨の山にすれば勝ち。')],
    ],
    2: [
      ['砂の下の足音', b('戦場の帳面', 'shinigami gaikotsu gaikotsu', '倒れた者の名を、一人ずつ読み上げている。')],
      [b('鳴り止まぬ陣太鼓', 'taikouchi gaikotsu gaikotsu', '太鼓の主を止めねば、骨まで重くなる。'), b('屍を漁る狼', 'ookami gaikotsu yamainu', '遠吠えのあとは、傷口を裂きに来る。')],
      ['枯れ井戸の火', b('敗軍の将兵', 'musha_g gaikotsu gaikotsu', '弱らせてからまとめて倒せ。武者は二度立つ。')],
    ],
    3: [
      [b('骸城の先手', 'gaishou gaikotsu gaikotsu', '骨を呼び戻す将から討て。'), b('首塚', 'd_dokurotou gaikotsu gaikotsu', '倒れた者の代わりを呼ぶ。塔から崩せ。')],
      ['荒れ野の毒牛', '荒野の対陣'],
      [b('終わらぬ合戦', 'musha_g musha_g shinigami', '起き上がりに備え、大技を残せ。'), '屍を追う狼'],
    ],
    4: [
      [b('枯野の大骸', 'gasha gaikotsu gaikotsu', '草の下はすべて骨だった。大骸の手を振りほどけ。'), '大骸と帳面'],
      ['亡者を率いる外道', '荒野の大将'],
      ['野火', '鬼の荒行'],
    ],
  } },
  // 骨ヶ原: 名もない骨が白く敷きつめた原。踏めば鳴り、鳴れば起きる。
  n54: { land: 'waste', homes: {
    1: [
      [b('骨の下の手', 'd_hakate gaikotsu', '掴まれた札は、土の中へ消える。'), b('弔いの蛾', 'gaikotsu d_yomiga', '死相を撒く蛾を、残りHPに届く前に落とせ。')],
      [b('白い野の手', 'd_hakate d_hakate d_yomiga', '花と見えたのは、開いた手だった。'), b('名もなき骨', 'gaikotsu gaikotsu', '二つとも骨の山にすれば、もう鳴らない。')],
      [b('骨塚の犬', 'yamainu yamainu gaikotsu', '骨の山を守る犬。骨より先に減らせ。'), b('燐火', 'gaikotsu onibi gaikotsu', '骨の間で火が揺れる。消えぎわに爆ぜる。')],
    ],
    2: [
      [b('積まれた髑髏', 'd_dokurotou d_hakate', '倒れた者の代わりを呼ぶ。塔から崩せ。'), '砂の下の足音'],
      [b('棺負いの行', 'd_kanoke gaikotsu gaikotsu', '棺の中身が一度だけ起き上がる。'), b('塚守の武者', 'musha_g d_yomiga', '一度は起きる。蛾を先に落とせ。')],
      [b('骨拾いの婆', 'yamauba gaikotsu d_yomiga', '拾った骨で、弱った者の代わりを作る。'), '枯れ井戸の火'],
    ],
    3: [
      [b('髑髏の陣', 'd_dokurotou gaishou gaikotsu', '代わりを呼ぶ者が二人。長引けば終わらない。'), b('墓穴の一族', 'd_junsou d_junsou d_kanoke', '倒すほど怒る。そろえて弱らせよ。')],
      ['荒れ野の毒牛', '荒野の対陣'],
      ['屍を追う狼', b('骨の市', 'd_kanoke d_dokurotou musha_g', '骨を売る者と、積む者。大技は二度目に。')],
    ],
    4: [
      ['大骸と帳面', '亡者を率いる外道'],
      [b('骨ヶ原の目覚め', 'gasha d_dokurotou gaikotsu', '原そのものが立ち上がった。塔を崩してから。'), '荒野の大将'],
      ['野火', '鬼の荒行'],
    ],
  } },
  // 砂境: 田の緑が尽き、砂が始まる境。隊商を狙う賊と、社を追われた狐が行き交う。
  n43: { land: 'waste', homes: {
    1: [
      [b('社を追われた狐', 'kogitsune d_yomiga', '蛾の鱗粉をかぶって、色が抜けている。'), b('隊商崩れ', 'nobushi nobushi ashigaru', '守る荷をなくした護衛が、今は荷を狙う。')],
      [b('砂に化ける狐', 'kogitsune gaikotsu', '骨を人に見せかけている。'), b('境の追い剥ぎ', 'nusubito yamainu nusubito', '犬に気を取られた隙に、財布が消える。')],
      [b('境の口利き', 'kooni nusubito', '通りたければ鬼に払え、と盗人が言う。'), b('砂つむじ', 'kamaitachi nusubito nusubito', '砂煙に斬られ、目を開けたら荷がない。')],
    ],
    2: [
      [b('古墳荒らしの末路', 'musha_g nusubito nusubito', '盗んだ刀が、持ち主ごとついてきた。'), '砂の下の足音'],
      [b('国境の番犬', 'ookami yamainu yamainu', 'どちらの国の犬でもない。吠える前に減らせ。'), b('砂上の楼閣', 'youko d_yomiga kogitsune', '幻の宿に泊まると、死相が積もる。')],
      ['枯れ井戸の火', b('砂抜けの道', 'nukenin nobushi nusubito', '水の代金に、命まで払わされる。')],
    ],
    3: [
      [b('砂境の首領', 'hitokiri nusubito nusubito', '金を取り戻すなら子分から。頭は三枚目を待つ。'), b('流浪の白狐', 'byakko shinigami kogitsune', '恨みを数えて日ごとに力を増す。早く決めよ。')],
      ['荒れ野の毒牛', b('盗まれた棺', 'd_kanoke nusubito nukenin', '盗人が担いだ棺の、中身が起きた。')],
      ['荒野の対陣', '屍を追う狼'],
    ],
    4: [
      [b('砂の狐王', 'tenko d_yomiga d_yomiga', '社を失った狐が、砂に都を築いていた。'), '大骸と帳面'],
      ['亡者を率いる外道', '荒野の大将'],
      ['野火', '鬼の荒行'],
    ],
  } },
  // 砂塚: 砂ノ古墳を囲む小さな塚の群れ。塚を守る兵と、砂に潜む虫が眠りを守る。
  n53: { land: 'waste', homes: {
    1: [
      [b('塚の両手', 'd_hakate d_hakate', '二本の手が、塚の前で札を求めてくる。'), b('塚の供花', 'd_hakate d_yomiga', '花の代わりに蛾が止まっている。')],
      [b('埋めた宝', 'nusubito d_hakate', '掘り当てたのは、宝を握ったままの手だった。'), b('塚守の兵', 'gaikotsu d_hakate', '骨を倒しても、砂の手が起こしにくる。')],
      [b('塚に座る鬼', 'kooni d_hakate', '椅子にちょうどいい塚だったらしい。'), b('塚の石蓋', 'nurikabe gaikotsu gaikotsu', '石蓋を貫くか、剥がすか。骨はそろえて倒せ。')],
    ],
    2: [
      [b('殉葬の塚', 'd_junsou d_hakate', '何度でも立つ兵。早く引き離せ。'), b('塚の虫', 'oomukade d_yomiga', '毒と死相。清めの塩か、早い決着を。')],
      [b('塚を暴く法師', 'onmyoji d_hakate gaikotsu', '捨札に火の粉。守りの手まで操っている。'), '砂の下の足音'],
      [b('主なき近衛', 'd_junsou gaikotsu gaikotsu', '仲間が倒れるほど怒る。そろえて弱らせよ。'), '枯れ井戸の火'],
    ],
    3: [
      [b('砂を泳ぐもの', 'oomukade oomukade d_hakate', '二匹の百足が、足音を追ってくる。'), b('王の副葬', 'd_junsou d_junsou gaishou', '将が呼び、兵が怒る。将から討て。')],
      ['荒れ野の毒牛', '荒野の対陣'],
      [b('塚の裁き', 'gokusotsu d_hakate d_hakate', '罪は墓荒らし。言い訳は聞かれない。'), '屍を追う狼'],
    ],
    4: [
      ['大骸と帳面', '亡者を率いる外道'],
      ['荒野の大将', b('王墓の大骸', 'gasha d_junsou d_junsou', '塚の主が、近衛を連れて起き上がる。')],
      ['野火', '鬼の荒行'],
    ],
  } },
  // 風紋: 風が一夜で道を消す砂丘。風の獣と、砂に憑かれた旅人だけが歩いている。
  n51: { land: 'waste', homes: {
    1: [
      [b('夜風の鱗粉', 'kamaitachi d_yomiga', '風に乗って死相が降る。蛾を先に。'), b('道に迷った二人', 'ashigaru gaikotsu', '片方は、もう長いこと迷っている。')],
      [b('砂の壁', 'nurikabe nusubito', '壁の陰で、盗人が荷を待つ。貫くか、剥がせ。'), b('風紋の主', 'kamaitachi nusubito yamainu', '風紋を踏んだ者から斬られる。盗人と犬は、その後を追う。')],
      [b('風が掘る骨', 'kamaitachi gaikotsu gaikotsu', '刃の風が砂を払うたび、骨が起き上がる。'), b('砂漠の灯', 'onibi d_yomiga onibi', '近づくと増える。消すたびに爆ぜる。')],
    ],
    2: [
      [b('砂走り', 'wanyudo d_yomiga', '車輪の跡だけが、風にも消えない。'), b('同じ顔の旅人', 'noppera gaikotsu', '骨になっても、顔はなくても歩いている。')],
      ['砂の下の足音', b('風下の百足', 'oomukade yamainu saru', '猿が逃げてくるほうから来る。毒に備えよ。')],
      [b('砂嵐', 'karasu kamaitachi kamaitachi', '札が散り、守りが破れる。軽い札で剥がせ。'), '枯れ井戸の火'],
    ],
    3: [
      [b('逃げ水', 'd_shin d_yomiga d_yomiga', '砂の海にも貝は棲む。殻を貫け。'), b('乾いた稲妻', 'd_raiju kamaitachi karasu', '雨のない雷。動くたびに速くなる。')],
      ['荒れ野の毒牛', '荒野の対陣'],
      [b('砂丘の葬列', 'wanyudo shinigami musha_g', '走るほど勢いを増し、長引けば名を書かれる。'), '屍を追う狼'],
    ],
    4: [
      [b('砂上の天狗', 'daitengu d_shin karasu', '山を捨てた天狗が、幻の峰に座っている。'), '大骸と帳面'],
      ['亡者を率いる外道', '荒野の大将'],
      ['野火', '鬼の荒行'],
    ],
  } },
};

const made: Record<string, EncounterDef> = {};
function make(d: Draft, tier: Stage, land: Terrain): EncounterDef {
  if (made[d.name]) throw new Error(`two groups are called ${d.name}`);
  return (made[d.name] = { id: d.name, name: d.name, foes: d.foes.split(' ') as unknown as Party, tier, terrain: [land], tip: d.tip });
}
for (const [land, by] of Object.values(ROAMERS)) for (const [t, l] of Object.entries(by)) for (const d of l) make(d, Number(t) as Stage, land);
/** The groups a place can harbour, by stage and difficulty: easy, usual, hard. Places that are not listed take whoever suits their ground (encounters.ts). */
export const HOMES: Record<string, Record<Stage, EncounterDef[][]>> = Object.fromEntries(Object.entries(PLACES).map(([id, p]) => [id,
  Object.fromEntries(Object.entries(p.homes).map(([t, lots]) => [t, lots.map((lot) => lot.map((x) => (typeof x === 'string' ? made[x] : make(x, Number(t) as Stage, p.land))))])) as Record<Stage, EncounterDef[][]>]));
export const LOCALS: EncounterDef[] = Object.values(made);
