import type { SiteEventDef, SiteFx } from '../engine/types';

/**
 * One-off stories tied to castles, landmarks and the five-story pagoda. Each happens once per campaign, costs the
 * player's turn, and is told by a warrior stationed there. The hint under every choice is generated from its outcomes.
 * Gold amounts are for the opening of a campaign and grow with it (see priceScale). All numbers are PROVISIONAL.
 *
 * To add one: append an entry whose `site` is a territory id. An outcome may add at most one card, and a battle
 * already offers a card, so its `win` must not add another (checked by a test).
 */
const gold = (n: number): SiteFx => ({ t: 'gold', n });
const pick = (pool: 'any' | 'rare'): SiteFx => ({ t: 'pick', pool });
const curse: SiteFx = { t: 'gain', id: 'onnen' };
const remove: SiteFx = { t: 'remove' };
const swap = (pool: 'any' | 'rare'): SiteFx => ({ t: 'swap', pool });
const relic = (id: string): SiteFx => ({ t: 'relic', id }); // a relic id, 'common' or 'rare'
const exp = (n: number, all = false): SiteFx => ({ t: 'exp', n, all });
const omen = (name: string, battles: number, mods: Extract<SiteFx, { t: 'omen' }>['mods']): SiteFx => ({ t: 'omen', name, battles, mods });
const fight = (foes: [string, string, string], tier: number, win: SiteFx[], lose: SiteFx[] = []): SiteFx => ({ t: 'fight', foes, tier, win, lose });

export const SITE_EVENTS: SiteEventDef[] = [
  { site: 'aomine', title: '氷室の古い扉', who: 'rikka', nodes: { start: {
    text: '雪解け水が、蒼嶺城の地下に眠る氷室の扉を押し上げた。\n先々代が封じたと伝わる扉だ。隙間から、冷気と、かすかな囁きが漏れてくる。',
    options: [
      { label: '封を解く', outcomes: [
        { weight: 60, text: '氷の奥で、先祖の具足がまばゆく光っていた。', fx: [relic('common')] },
        { weight: 40, text: '囁きは笑い声に変わり、胸の奥へ滑り込んだ。', fx: [curse] }] },
      { label: '氷を切り出して売る', outcomes: [{ text: '夏の氷は米より高い。扉は二度と開かぬよう、土に埋めた。', fx: [gold(900)] }] },
      { label: '先祖に札を供える', outcomes: [{ text: '札は白く凍りつき、音もなく砕けた。', fx: [remove] }] },
    ] } } },
  { site: 'kinrei', title: '黄金の賭場', who: 'r_daikoku', nodes: { start: {
    text: '金嶺城の蔵の裏で、夜ごと賭場が開かれている。\n胴元は主と見るや、にやりと賽を差し出した。\n「お殿様なら、桁の違う勝負をなさいましょうな」',
    options: [
      { label: '手堅く張る', cost: 800, outcomes: [
        { weight: 55, text: '丁！ 山と積まれた銭が、こちらへ崩れてきた。', fx: [gold(2000)] },
        { weight: 45, text: '半。銭は音もなく消えた。', fx: [] }] },
      { label: '家宝を賭けて大勝負', cost: 1800, outcomes: [
        { weight: 50, text: '胴元の顔から血の気が引いた。約束の品は、確かに受け取った。', fx: [relic('rare')] },
        { weight: 50, text: '賽の目は、最後まで胴元の味方だった。', fx: [exp(60)] }] },
      { label: '賽を割って中を改める', outcomes: [{ text: '鉛の詰まった賽が割れ、用心棒たちが刀を抜いた！', fx: [fight(['nobushi', 'nobushi', 'kooni'], 1, [gold(1800)], [gold(-800)])] }] },
    ] } } },
  { site: 'hinomiya', title: '消えぬ炉の火', who: 'gondou', nodes: { start: {
    text: '緋ノ宮の鍛冶場に、三代のあいだ一度も消えたことのない炉がある。\n老鍛冶が言う。\n「この火は何でも打ち直す。ただし、火は必ず代わりを欲しがる」',
    options: [
      { label: '札を炉で打ち直す', cost: 600, outcomes: [{ text: '炎の中で、札は見違える姿に変わった。', fx: [swap('rare')] }] },
      { label: '札を薪としてくべる', outcomes: [{ text: '炉は満足げに唸り、火の粉が鎧に宿った。', fx: [remove, omen('炉の加護', 2, { damagePct: 12 })] }] },
      { label: '妖刀を打たせる', outcomes: [{ text: '打ち上がった刃は、握る者の血まで欲しがっているようだ。', fx: [relic('youtou')] }] },
    ] } } },
  { site: 'tengen', title: '天下人の茶会', who: 'munechika', nodes: { start: {
    text: '天元城の奥に、一畳半の茶室が残されていた。\n炉には火が入り、湯が鳴っている。待っていたのは、顔を隠した茶人がひとり。\n「天下を望む方の、器を拝見いたしたく」',
    options: [
      { label: '黄金を積み、名物を譲り受ける', cost: 1600, outcomes: [{ text: '茶人は深く頭を下げ、桐の箱を差し出した。', fx: [relic('rare')] }] },
      { label: '差し出された茶を飲み干す', outcomes: [
        { weight: 60, text: '苦みの底に、天下の広さが見えた。', fx: [exp(110, true)] },
        { weight: 40, text: '指先がしびれる。茶人の姿は、もうどこにもない。', fx: [omen('毒の茶', 2, { maxHpPct: -18 })] }] },
      { label: '茶人の頭巾を斬り払う', outcomes: [{ text: '頭巾の下は、滅びた国の刺客だった！', fx: [fight(['nobushi', 'gaikotsu', 'gaikotsu'], 3, [gold(1800), relic('common')])] }] },
    ] } } },
  { site: 'kurogane', title: '落盤の坑道', who: 'kurogane_d', nodes: { start: {
    text: '黒鉄山の坑道が崩れた。岩の向こうから、壁を叩く音がする。\nだがすぐ脇の割れ目には、見たこともない太い鉱脈がのぞいていた。\n掘れるのは、どちらか一方だけだ。',
    options: [
      { label: '総出で坑夫を助ける', outcomes: [{ text: '全員が生きて戻った。頭領は、代々の守り札を差し出した。兵はみな疲れ果てている。', fx: [relic('mamorifuda'), omen('疲労', 2, { damagePct: -12 })] }] },
      { label: '鉱脈を掘る', outcomes: [{ text: '山のような鉄が採れた。壁を叩く音は、夜半に止んだ。', fx: [gold(2200), curse] }] },
      { label: '坑道ごと封じ、弔いに札を納める', cost: 300, outcomes: [{ text: '山は静かになった。胸のつかえも、少しだけ軽くなった。', fx: [remove] }] },
    ] } } },
  { site: 'shiomi', title: '河童の相撲', who: 'kawataro', nodes: { start: {
    text: '汐見城の堀で、河童たちが相撲を取っている。\n「人の大将よ、一番どうだ。勝てば宝、負ければ尻子玉だ」\n頭の皿の水が、たぷんと揺れた。',
    options: [
      { label: '正面から組み合う', outcomes: [
        { weight: 60, text: '見事な上手投げ！ 河童たちは手を打って喜んだ。', fx: [gold(900), exp(120)] },
        { weight: 40, text: '堀の底まで投げ飛ばされ、財布も流された。', fx: [gold(-700)] }] },
      { label: '胡瓜を山と積む', cost: 500, outcomes: [{ text: '「話のわかる大将だ」河童は秘伝の札を並べた。', fx: [pick('any')] }] },
      { label: 'お辞儀をして皿の水をこぼさせる', outcomes: [{ text: '動けぬ河童から皿を取り上げた。その夜から、水音が耳を離れない。', fx: [relic('sara'), omen('水の祟り', 3, { guardPct: -12 })] }] },
    ] } } },
  { site: 'soukai', title: '難破船の客', who: 'okitsu', nodes: { start: {
    text: '嵐の翌朝、蒼海城の浜に南蛮船が打ち上げられた。\n積荷は半ば無事。そして船底には、震える水夫たちが隠れていた。\n「助ケテ、クダサイ。荷ハ、国ヘノ薬」',
    options: [
      { label: '船を直し、国へ帰す', cost: 700, outcomes: [{ text: '水夫たちは異国の兵法を教え、何度も手を振って去った。', fx: [pick('rare')] }] },
      { label: '薬だけ残し、珍品を買い取る', cost: 1000, outcomes: [{ text: '互いに損のない取引だった。', fx: [relic('common')] }] },
      { label: '積荷をすべて押さえる', outcomes: [{ text: '蔵は潤った。水夫たちの目を、忘れられそうにない。', fx: [gold(2400), curse] }] },
    ] } } },
  { site: 'mukuro', title: '亡者の軍議', who: 'mukuro_o', nodes: { start: {
    text: '骸城の大広間で、亡者たちが地図を囲んでいる。\n百年前に終わった戦の、終わらない軍議だ。\n上座の骸骨が、空いた席を骨の指で示した。',
    options: [
      { label: '席に着き、策を聞く', outcomes: [{ text: '失われた兵法は本物だった。立ち上がると、影がひとつ増えていた。', fx: [relic('rare'), curse] }] },
      { label: '僧を呼び、残らず弔う', cost: 800, outcomes: [{ text: '亡者は一人ずつ頭を下げ、灰になった。持ち札の迷いも、共に消えた。', fx: [remove, remove] }] },
      { label: '「戦はもう終わった」と斬り込む', outcomes: [{ text: '広間の亡者が、いっせいに立ち上がった！', fx: [fight(['gaikotsu', 'gaikotsu', 'gaikotsu'], 3, [gold(1500), exp(80, true)])] }] },
    ] } } },
  { site: 'taki', title: '逆巻く滝の祠', who: 'takimaru', nodes: { start: {
    text: '龍ヶ滝の裏に、水に削られた小さな祠がある。\n奥で青いものが光った。だが滝壺の底からも、何かがこちらを見上げている。',
    options: [
      { label: '滝に打たれ、己を削ぎ落とす', outcomes: [{ text: '身を切る水が、余計なものを押し流した。体の芯まで冷えた。', fx: [remove, omen('滝の冷え', 1, { damagePct: -15 })] }] },
      { label: '祠の青い光に手を伸ばす', outcomes: [
        { weight: 50, text: '指先に、熱い鱗が一枚触れた。', fx: [relic('gekirin')] },
        { weight: 50, text: '滝壺が割れ、眷属たちが躍り出た！', fx: [fight(['kogappa', 'kogappa', 'onibi'], 2, [relic('gekirin')])] }] },
      { label: '霊水を汲んで里に配る', outcomes: [{ text: '里の者は喜び、礼の銭を置いていった。', fx: [gold(700)] }] },
    ] } } },
  { site: 'koto', title: '水鏡の問い', who: 'kogetsu', nodes: { start: {
    text: '湖心ノ塔の最上階に、水を張った大鏡がある。\n映った自分が、先に口を開いた。\n「選ばなかった道を、見せてやろうか」',
    options: [
      { label: '二つの道を選び直す', outcomes: [{ text: '目を開けると、手の中の札が変わっていた。初めからそうだった気もする。', fx: [swap('any'), swap('any')] }] },
      { label: '水面に腕を差し入れる', outcomes: [{ text: '鏡の中の自分から、札を奪い取った。水面の顔が、恨めしげに歪む。', fx: [pick('rare'), omen('鏡の恨み', 3, { guardPct: -10 })] }] },
      { label: '「この道でよい」と答える', outcomes: [{ text: '鏡は満足げに凪いだ。迷いのない心は、兵にも伝わる。', fx: [exp(70, true)] }] },
    ] } } },
  { site: 'iseki', title: '三つの石扉', who: 'iwakura', nodes: { start: {
    text: '遺跡の最奥に、三つの石扉が並ぶ。\n刻まれているのは、牙と、稲穂と、目。\n低い声が響いた。「開く扉は、ひとつ」',
    options: [
      { label: '牙の扉', outcomes: [{ text: '闇の中で、石の兵が目を覚ました！', fx: [fight(['kooni', 'gaikotsu', 'kooni'], 3, [relic('rare')])] }] },
      { label: '稲穂の扉', outcomes: [{ text: '乾いた穀倉の底に、古い金の粒が光っていた。', fx: [gold(1300)] }] },
      { label: '目の扉', outcomes: [
        { weight: 40, text: '壁の文字が、ひとりでに頭へ流れ込んだ。', fx: [pick('rare')] },
        { weight: 35, text: '目は、ひとつの札を見つめ続けた。やがて札は消えた。', fx: [remove] },
        { weight: 25, text: '目は、閉じなかった。今も、背中を見ている。', fx: [curse] }] },
    ] } } },
  { site: 'todai', title: '嵐の夜の灯', who: 'nagi', nodes: { start: {
    text: '嵐の夜、沖に船影が揺れている。旗印はない。\n灯台の油は、残りわずか。\n守り手が問う。「灯しますか。消しますか。それとも……違う場所に灯しますか」',
    options: [
      { label: '油を買い足し、朝まで灯す', cost: 500, outcomes: [{ text: '船は無事に入り江へ着いた。船乗りたちは海神の祝詞を唱えてくれた。', fx: [omen('海神の加護', 4, { guardPct: 12, startBlock: 4 })] }] },
      { label: '灯を消す', outcomes: [{ text: '朝の浜には、積荷だけが流れ着いた。', fx: [gold(2000), curse] }] },
      { label: '岩場に偽の灯をともす', outcomes: [{ text: 'おびき寄せたのは、海賊の船だった。望むところだ！', fx: [fight(['nobushi', 'nobushi', 'nobushi'], 2, [gold(1600)], [gold(-600)])] }] },
    ] } } },
  { site: 'shima', title: '柄杓をくれ', who: 'okimaru', nodes: { start: {
    text: '離れ島の社へ渡る舟を、濡れた手がいくつも掴んだ。\n「柄杓をくれ……柄杓をくれ……」\n渡せば水を汲み入れられ、舟は沈む。',
    options: [
      { label: '底を抜いた柄杓を渡す', outcomes: [
        { weight: 65, text: '亡霊は汲めぬ水を汲み続け、夜明けに柄杓を残して消えた。', fx: [relic('hishaku')] },
        { weight: 35, text: '「……騙したな」舟は傾き、荷が海へ消えた。', fx: [gold(-900)] }] },
      { label: '舟を止め、一晩供養する', outcomes: [{ text: '札を一枚、海へ流した。手は、静かに舟を押してくれた。', fx: [remove, exp(80)] }] },
      { label: '賽銭箱を抱えて逃げる', outcomes: [{ text: '銭は重い。背に負うたものは、もっと重い。', fx: [gold(1800), omen('海の祟り', 3, { maxHpPct: -12 })] }] },
    ] } } },
  { site: 'yuki', title: '雪女の約束', who: 'rikka', nodes: { start: {
    text: '吹雪の白嶺山。凍えた兵の枕元に、白い女が立っていた。\n「今宵のこと、誰にも話さぬと誓えますか」\n吐く息が、睫毛に凍りつく。',
    options: [
      { label: '誓う', outcomes: [{ text: '女は簪を一本抜き、兵の胸に置いた。冷たさは、しばらく抜けなかった。', fx: [relic('kanzashi'), omen('凍え', 2, { maxHpPct: -12 })] }] },
      { label: '火のそばへ招く', outcomes: [
        { weight: 55, text: '女は驚き、それから笑った。朝、雪の上に札が残っていた。', fx: [pick('rare')] },
        { weight: 45, text: '女は溶けて消えた。悲鳴だけが、耳に残った。', fx: [curse] }] },
      { label: '山を下りる', outcomes: [{ text: '振り返らずに歩いた。雪の下で、薬草を見つけた。', fx: [{ t: 'gain', id: 'yakusou' }] }] },
    ] } } },
  { site: 'rai', title: '雷に裂かれた神木', who: 'raiga', nodes: { start: {
    text: '雷岳の頂で、神木が真っ二つに裂けていた。裂け目はまだ青白く光っている。\n空がもう一度、低く唸った。次は近い。',
    options: [
      { label: '雷の残る芯を掘り出す', outcomes: [
        { weight: 55, text: '芯木は、雷神の撥の形をしていた。', fx: [relic('bachi')] },
        { weight: 45, text: '閃光。気づけば麓まで転がり落ちていた。', fx: [omen('しびれ', 3, { damagePct: -12 })] }] },
      { label: '木の下で次の雷を待つ', outcomes: [{ text: '雷は札に落ちた。焦げた紙面に、新しい文字が浮かぶ。', fx: [swap('rare'), omen('耳鳴り', 1, { evasion: -8 })] }] },
      { label: '倒木を材木として売る', outcomes: [{ text: '「雷除けになる」と、飛ぶように売れた。', fx: [gold(800)] }] },
    ] } } },
  { site: 'yu', title: '湯けむりの密談', who: 'yubana', nodes: { start: {
    text: '湯煙ノ里の露天風呂。湯気の向こうで、他国の者らしき二人が声をひそめている。\n湯守が目配せをした。「お湯加減は、いかがなさいます？」',
    options: [
      { label: '何も聞かず、ゆっくり浸かる', outcomes: [{ text: '戦の垢がきれいに落ちた。兵の顔つきも明るい。', fx: [omen('湯上がり', 3, { maxHpPct: 12, turnHeal: 1 })] }] },
      { label: '湯守に握らせ、話を聞き出す', cost: 500, outcomes: [{ text: '敵の陣立てから、新たな手を思いついた。', fx: [pick('any')] }] },
      { label: '湯に踏み込み、捕らえる', outcomes: [{ text: '二人は湯の中から刀を抜いた。仲間まで潜んでいる！', fx: [fight(['nobushi', 'kogitsune', 'nobushi'], 1, [gold(1000), exp(80)])] }] },
    ] } } },
  { site: 'iwaya', title: '鬼の酒盛り', who: 'shuten', nodes: { start: {
    text: '鬼ヶ窟の奥から、地鳴りのような笑い声。\n宝の山に腰かけた大鬼が、馬ほどの盃を掲げた。\n「飲め。俺より先に寝たら、有り金は置いていけ」',
    options: [
      { label: '飲み比べを受ける', outcomes: [
        { weight: 50, text: '大鬼がいびきをかき始めた。盃は、勝者のものだ。', fx: [relic('onihai')] },
        { weight: 50, text: '目が覚めると、身ぐるみ剥がされていた。', fx: [gold(-1000), exp(60)] }] },
      { label: '良い酒を樽で差し入れる', cost: 700, outcomes: [{ text: '「気に入った！」鬼は喧嘩の奥義を身振りで教えてくれた。', fx: [pick('rare')] }] },
      { label: '酔ったところを襲い、宝を奪う', outcomes: [{ text: '「酒の席で刀を抜くか！」鬼たちが目を吊り上げた！', fx: [fight(['kooni', 'kooni', 'kooni'], 4, [gold(3000)], [gold(-600)])] }] },
    ] } } },
  { site: 'inari', title: '狐の嫁入り', who: 'kuzunoha', nodes: { start: {
    text: '晴れた空から雨が降る。稲荷大社の参道を、提灯の列が進んでいく。\n見てはならぬ、狐の嫁入りだ。\n列の先頭がぴたりと止まり、こちらを向いた。',
    options: [
      { label: '祝儀を包む', cost: 1000, outcomes: [{ text: '花嫁は面を外し、「次の旅のお守りに」と手渡した。', fx: [relic('kitsunemen')] }] },
      { label: '引き出物の小判を受け取る', outcomes: [
        { weight: 50, text: '朝になっても、小判は小判のままだった。', fx: [gold(2200)] },
        { weight: 50, text: '朝になると、木の葉の山。その下で、何かが笑っている。', fx: [curse] }] },
      { label: '目を閉じ、列が過ぎるのを待つ', outcomes: [{ text: '目を開けると、札が一枚、別の札に化けていた。', fx: [swap('any')] }] },
    ] } } },
  { site: 'kofun', title: '黄泉の入口', who: 'sunagami', nodes: { start: {
    text: '砂嵐が、古墳の石室をむき出しにした。\n王の棺の周りには、埴輪の兵が整然と並んでいる。\nそのうち一体だけが、こちらを向いていた。',
    options: [
      { label: '王の副葬品を持ち出す', outcomes: [{ text: '宝は手に入れた。棺の蓋が、いつのまにか開いている。', fx: [relic('rare'), omen('王の怒り', 4, { guardPct: -12, maxHpPct: -8 })] }] },
      { label: '倒れた埴輪を並べ直す', outcomes: [{ text: '列は整い、砂嵐がやんだ。懐の札が一枚、土に還っていた。', fx: [remove, exp(60)] }] },
      { label: 'こちらを向く埴輪に斬りかかる', outcomes: [{ text: '列すべてが、いっせいに向きを変えた！', fx: [fight(['gaikotsu', 'kooni', 'gaikotsu'], 2, [relic('common')])] }] },
    ] } } },
  { site: 'n11', title: '五重塔の試し', who: 'tengu', nodes: {
    start: {
      text: '誰も住まぬ五重塔に、夜だけ灯がともる。\n「上れば上るほど、欲しいものに近づく。落ちれば、それまで」\n梁の上から、天狗の声が降ってきた。',
      options: [
        { label: '二層へ上る', outcomes: [{ text: '', fx: [], goto: 'second' }] },
        { label: '塔に札を納めて引き返す', outcomes: [{ text: '「欲のない奴だ」声は、どこか寂しげだった。', fx: [remove] }] },
      ] },
    second: {
      text: '二層。床板がきしみ、足もとに古い銭がこぼれている。\nこれを拾って帰ることもできる。上の階からは、風の音。',
      options: [
        { label: '銭を拾って引き返す', outcomes: [{ text: '袖いっぱいの古銭は、なかなかの値になった。', fx: [gold(1000)] }] },
        { label: '四層へ上る', outcomes: [
          { weight: 70, text: '', fx: [], goto: 'fourth' },
          { weight: 30, text: '床が抜けた。尻もちの下で、天狗の笑い声がした。', fx: [omen('打ち身', 2, { damagePct: -10 })] }] },
      ] },
    fourth: {
      text: '四層。見事な武具が一つ、壁に掛けられている。\n最上層への梯子は、朽ちかけている。\n「さあ、どうする」',
      options: [
        { label: '武具を取って引き返す', outcomes: [{ text: '「賢いのか、臆病なのか」声は遠ざかった。', fx: [relic('common')] }] },
        { label: '最上層へ上る', outcomes: [
          { weight: 55, text: '東の空が白む。天狗は黙って宝を置き、夜明けへ飛び去った。', fx: [relic('rare'), exp(80)] },
          { weight: 45, text: '梯子が折れ、五層分の闇を落ちた。', fx: [gold(-500), omen('深手', 3, { maxHpPct: -15 })] }] },
      ] },
  } },
];
export const SITES: Record<string, SiteEventDef> = Object.fromEntries(SITE_EVENTS.map((e) => [e.site, e]));
