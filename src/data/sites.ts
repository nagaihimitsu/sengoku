import type { SiteEventDef, SiteFx } from '../engine/types';

/**
 * One-off stories tied to castles, landmarks and other storied spaces. Each happens once per campaign, costs the
 * player's turn, and is told by a warrior stationed there. The hint under every choice is generated from its outcomes.
 * Gold amounts are for the opening of a campaign and grow with it (see priceScale). All numbers are PROVISIONAL.
 *
 * To add one: append an entry whose `site` is a territory id. An outcome may add at most one card, and a battle
 * already offers a card, so its `win` must not add another (checked by a test).
 */
const gold = (n: number): SiteFx => ({ t: 'gold', n });
const pick = (pool: 'any' | 'rare' | 'free'): SiteFx => ({ t: 'pick', pool });
const curse: SiteFx = { t: 'gain', id: 'curse' }; // any of them, except those that can never be shaken off
const remove: SiteFx = { t: 'remove' };
const swap = (pool: 'any' | 'rare'): SiteFx => ({ t: 'swap', pool });
const relic = (id: string): SiteFx => ({ t: 'relic', id }); // a relic id, 'common' or 'rare'
const item = (id: string): SiteFx => ({ t: 'item', id }); // an item id, a rarity or 'any'
const exp = (n: number, all = false): SiteFx => ({ t: 'exp', n, all });
const omen = (name: string, battles: number, mods: Extract<SiteFx, { t: 'omen' }>['mods']): SiteFx => ({ t: 'omen', name, battles, mods });
const heal = (pct: number, all = true): SiteFx => ({ t: 'heal', pct, all });
const hurt = (pct: number, all = false): SiteFx => ({ t: 'hurt', pct, all });
const join = (id: string): SiteFx => ({ t: 'join', id }); // an ordinary person, never a named warrior
const gain = (id: string): SiteFx => ({ t: 'gain', id });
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
      { label: '賽を割って中を改める', outcomes: [{ text: '鉛の詰まった賽が割れ、用心棒たちが刀を抜いた！', fx: [fight(['nusubito', 'tatemochi', 'nobushi'], 1, [gold(1800)], [gold(-800)])] }] },
    ] } } },
  { site: 'hinomiya', title: '消えぬ炉の火', who: 'gondou', nodes: { start: {
    text: '緋ノ宮の鍛冶場に、三代のあいだ一度も消えたことのない炉がある。\n老鍛冶が言う。\n「この火は何でも打ち直す。ただし、火は必ず代わりを欲しがる」',
    options: [
      { label: '札を炉で打ち直す', cost: 600, outcomes: [{ text: '炎の中で、札は見違える姿に変わった。', fx: [swap('rare')] }] },
      { label: '札を薪としてくべる', outcomes: [{ text: '炉は満足げに唸り、火の粉が鎧に宿った。', fx: [remove, omen('炉の加護', 2, { might: 2 })] }] },
      { label: '妖刀を打たせる', outcomes: [{ text: '打ち上がった刃は、握る者の血まで欲しがっているようだ。', fx: [relic('youtou')] }] },
    ] } } },
  { site: 'tengen', title: '天下人の茶会', who: 'munechika', nodes: { start: {
    text: '天元城の奥に、一畳半の茶室が残されていた。\n炉には火が入り、湯が鳴っている。待っていたのは、顔を隠した茶人がひとり。\n「天下を望む方の、器を拝見いたしたく」',
    options: [
      { label: '黄金を積み、名物を譲り受ける', cost: 1600, outcomes: [{ text: '茶人は深く頭を下げ、桐の箱を差し出した。', fx: [relic('rare')] }] },
      { label: '差し出された茶を飲み干す', outcomes: [
        { weight: 60, text: '苦みの底に、天下の広さが見えた。', fx: [exp(110, true)] },
        { weight: 40, text: '指先がしびれる。茶人の姿は、もうどこにもない。', fx: [omen('毒の茶', 2, { maxHpPct: -18 })] }] },
      { label: '茶人の頭巾を斬り払う', outcomes: [{ text: '頭巾の下は、滅びた国の刺客だった！', fx: [fight(['nukenin', 'onmyoji', 'nukenin'], 3, [gold(1800), relic('common')])] }] },
    ] } } },
  { site: 'kurogane', title: '落盤の坑道', who: 'kurogane_d', nodes: { start: {
    text: '黒鉄山の坑道が崩れた。岩の向こうから、壁を叩く音がする。\nだがすぐ脇の割れ目には、見たこともない太い鉱脈がのぞいていた。\n掘れるのは、どちらか一方だけだ。',
    options: [
      { label: '総出で坑夫を助ける', outcomes: [{ text: '全員が生きて戻った。頭領は、代々の守り札を差し出した。兵はみな疲れ果てている。', fx: [relic('mamorifuda'), omen('疲労', 2, { might: -1 })] }] },
      { label: '鉱脈を掘る', outcomes: [{ text: '山のような鉄が採れた。壁を叩く音は、夜半に止んだ。', fx: [gold(2200), curse] }] },
      { label: '坑道ごと封じ、弔いに札を納める', cost: 300, outcomes: [{ text: '山は静かになった。胸のつかえも、少しだけ軽くなった。余った発破がひとつ、手元に残った。', fx: [remove, item('sakuretsudan')] }] },
    ] } } },
  { site: 'shiomi', title: '河童の相撲', who: 'kawataro', nodes: { start: {
    text: '汐見城の堀で、河童たちが相撲を取っている。\n「人の大将よ、一番どうだ。勝てば宝、負ければ尻子玉だ」\n頭の皿の水が、たぷんと揺れた。',
    options: [
      { label: '正面から組み合う', outcomes: [
        { weight: 60, text: '見事な上手投げ！ 河童たちは手を打って喜んだ。', fx: [gold(900), exp(120)] },
        { weight: 40, text: '堀の底まで投げ飛ばされ、財布も流された。', fx: [gold(-700)] }] },
      { label: '胡瓜を山と積む', cost: 500, outcomes: [{ text: '「話のわかる大将だ」河童は秘伝の札を並べた。', fx: [pick('free')] }] },
      { label: 'お辞儀をして皿の水をこぼさせる', outcomes: [{ text: '動けぬ河童から皿を取り上げた。その夜から、水音が耳を離れない。', fx: [relic('sara'), omen('水の祟り', 3, { armor: -2 })] }] },
    ] } } },
  { site: 'soukai', title: '難破船の客', who: 'okitsu', nodes: { start: {
    text: '嵐の翌朝、蒼海城の浜に南蛮船が打ち上げられた。\n積荷は半ば無事。そして船底には、震える水夫たちが隠れていた。\n「助ケテ、クダサイ。荷ハ、国ヘノ薬」',
    options: [
      { label: '船を直し、国へ帰す', cost: 700, outcomes: [{ text: '水夫たちは異国の兵法を教え、何度も手を振って去った。', fx: [pick('free'), heal(20)] }] },
      { label: '薬だけ残し、珍品を買い取る', cost: 1000, outcomes: [{ text: '互いに損のない取引だった。', fx: [relic('common')] }] },
      { label: '積荷をすべて押さえる', outcomes: [{ text: '蔵は潤った。水夫たちの目を、忘れられそうにない。', fx: [gold(2400), curse] }] },
    ] } } },
  { site: 'mukuro', title: '亡者の軍議', who: 'mukuro_o', nodes: { start: {
    text: '骸城の大広間で、亡者たちが地図を囲んでいる。\n百年前に終わった戦の、終わらない軍議だ。\n上座の骸骨が、空いた席を骨の指で示した。',
    options: [
      { label: '席に着き、策を聞く', outcomes: [{ text: '失われた兵法は本物だった。立ち上がると、影がひとつ増えていた。', fx: [relic('rare'), curse] }] },
      { label: '僧を呼び、残らず弔う', cost: 800, outcomes: [{ text: '亡者は一人ずつ頭を下げ、灰になった。持ち札の迷いも、共に消えた。', fx: [remove, remove] }] },
      { label: '「戦はもう終わった」と斬り込む', outcomes: [{ text: '広間の亡者が、いっせいに立ち上がった！', fx: [fight(['gaikotsu', 'shinigami', 'gaikotsu'], 3, [gold(1500), exp(80, true)])] }] },
    ] } } },
  { site: 'taki', title: '逆巻く滝の祠', who: 'takimaru', nodes: { start: {
    text: '龍ヶ滝の裏に、水に削られた小さな祠がある。\n奥で青いものが光った。だが滝壺の底からも、何かがこちらを見上げている。',
    options: [
      { label: '滝に打たれ、己を削ぎ落とす', outcomes: [{ text: '身を切る水が、余計なものを押し流した。体の芯まで冷えた。', fx: [remove, omen('滝の冷え', 1, { might: -2 })] }] },
      { label: '祠の青い光に手を伸ばす', outcomes: [
        { weight: 50, text: '指先に、熱い鱗が一枚触れた。', fx: [relic('gekirin')] },
        { weight: 50, text: '滝壺が割れ、眷属たちが躍り出た！', fx: [fight(['umibouzu', 'kogappa', 'kogappa'], 2, [relic('gekirin')])] }] },
      { label: '霊水を汲んで里に配る', outcomes: [{ text: '里の者は喜び、礼の銭を置いていった。霊水も、ひと瓢だけ手元に残した。', fx: [gold(700), item('inochinomizu')] }] },
    ] } } },
  { site: 'koto', title: '水鏡の問い', who: 'kogetsu', nodes: { start: {
    text: '湖心ノ塔の最上階に、水を張った大鏡がある。\n映った自分が、先に口を開いた。\n「選ばなかった道を、見せてやろうか」',
    options: [
      { label: '二つの道を選び直す', outcomes: [{ text: '目を開けると、手の中の札が変わっていた。初めからそうだった気もする。', fx: [swap('any'), swap('any')] }] },
      { label: '水面に腕を差し入れる', outcomes: [{ text: '鏡の中の自分から、札を奪い取った。水面の顔が、恨めしげに歪む。', fx: [pick('rare'), omen('鏡の恨み', 3, { armor: -1 })] }] },
      { label: '「この道でよい」と答える', outcomes: [{ text: '鏡は満足げに凪いだ。迷いのない心は、兵にも伝わる。', fx: [exp(70, true)] }] },
    ] } } },
  { site: 'iseki', title: '三つの石扉', who: 'iwakura', nodes: { start: {
    text: '遺跡の最奥に、三つの石扉が並ぶ。\n刻まれているのは、牙と、稲穂と、目。\n低い声が響いた。「開く扉は、ひとつ」',
    options: [
      { label: '牙の扉', outcomes: [{ text: '闇の中で、石の兵が目を覚ました！', fx: [fight(['nurikabe', 'gaikotsu', 'nurikabe'], 3, [relic('rare')])] }] },
      { label: '稲穂の扉', outcomes: [{ text: '乾いた穀倉の底に、古い金の粒が光っていた。', fx: [gold(1300)] }] },
      { label: '目の扉', outcomes: [
        { weight: 40, text: '壁の文字が、ひとりでに頭へ流れ込んだ。', fx: [pick('rare')] },
        { weight: 35, text: '目は、ひとつの札を見つめ続けた。やがて札は消えた。', fx: [remove] },
        { weight: 25, text: '目は、閉じなかった。今も、背中を見ている。', fx: [curse] }] },
    ] } } },
  { site: 'todai', title: '嵐の夜の灯', who: 'nagi', nodes: { start: {
    text: '嵐の夜、沖に船影が揺れている。旗印はない。\n灯台の油は、残りわずか。\n守り手が問う。「灯しますか。消しますか。それとも……違う場所に灯しますか」',
    options: [
      { label: '油を買い足し、朝まで灯す', cost: 500, outcomes: [{ text: '船は無事に入り江へ着いた。船乗りたちは海神の祝詞を唱えてくれた。', fx: [omen('海神の加護', 4, { armor: 2, startBlock: 4 })] }] },
      { label: '灯を消す', outcomes: [{ text: '朝の浜には、積荷だけが流れ着いた。', fx: [gold(2000), curse] }] },
      { label: '岩場に偽の灯をともす', outcomes: [{ text: 'おびき寄せたのは、海賊の船だった。望むところだ！', fx: [fight(['tatemochi', 'nobushi', 'nusubito'], 2, [gold(1600)], [gold(-600)])] }] },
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
      { label: '山を下りる', outcomes: [{ text: '振り返らずに歩いた。雪の下で、傷に効く薬草を見つけた。', fx: [heal(20), item('kizugusuri')] }] },
    ] } } },
  { site: 'rai', title: '雷に裂かれた神木', who: 'raiga', nodes: { start: {
    text: '雷岳の頂で、神木が真っ二つに裂けていた。裂け目はまだ青白く光っている。\n空がもう一度、低く唸った。次は近い。',
    options: [
      { label: '雷の残る芯を掘り出す', outcomes: [
        { weight: 55, text: '芯木は、雷神の撥の形をしていた。', fx: [relic('bachi')] },
        { weight: 45, text: '閃光。気づけば麓まで転がり落ちていた。', fx: [omen('しびれ', 3, { might: -1 })] }] },
      { label: '木の下で次の雷を待つ', outcomes: [{ text: '雷は札に落ちた。焦げた紙面に、新しい文字が浮かぶ。', fx: [swap('rare'), omen('耳鳴り', 1, { firstDraw: -2 })] }] },
      { label: '倒木を材木として売る', outcomes: [{ text: '「雷除けになる」と、飛ぶように売れた。残った芯は、一本の矢に削らせた。', fx: [gold(800), item('hamaya')] }] },
    ] } } },
  { site: 'yu', title: '湯けむりの密談', who: 'yubana', nodes: { start: {
    text: '湯煙ノ里の露天風呂。湯気の向こうで、他国の者らしき二人が声をひそめている。\n湯守が目配せをした。「お湯加減は、いかがなさいます？」',
    options: [
      { label: '何も聞かず、ゆっくり浸かる', outcomes: [{ text: '戦の垢がきれいに落ちた。兵の顔つきも明るい。', fx: [omen('湯上がり', 3, { maxHpPct: 12, turnHeal: 1 })] }] },
      { label: '湯守に握らせ、話を聞き出す', cost: 500, outcomes: [{ text: '敵の陣立てから、新たな手を思いついた。', fx: [pick('free')] }] },
      { label: '湯に踏み込み、捕らえる', outcomes: [{ text: '二人は湯の中から刀を抜いた。仲間まで潜んでいる！', fx: [fight(['nukenin', 'nobushi', 'nukenin'], 1, [gold(1000), exp(80)])] }] },
    ] } } },
  { site: 'iwaya', title: '鬼の酒盛り', who: 'shuten', nodes: { start: {
    text: '鬼ヶ窟の奥から、地鳴りのような笑い声。\n宝の山に腰かけた大鬼が、馬ほどの盃を掲げた。\n「飲め。俺より先に寝たら、有り金は置いていけ」',
    options: [
      { label: '飲み比べを受ける', outcomes: [
        { weight: 50, text: '大鬼がいびきをかき始めた。盃は、勝者のものだ。', fx: [relic('onihai')] },
        { weight: 50, text: '目が覚めると、身ぐるみ剥がされていた。', fx: [gold(-1000), exp(60)] }] },
      { label: '良い酒を樽で差し入れる', cost: 700, outcomes: [{ text: '「気に入った！」鬼は喧嘩の奥義を身振りで教え、飲み残しの樽まで担がせてくれた。', fx: [pick('free'), exp(60), item('sakadaru')] }] },
      { label: '酔ったところを襲い、宝を奪う', outcomes: [{ text: '「酒の席で刀を抜くか！」鬼たちが目を吊り上げた！', fx: [fight(['kooni', 'hihi', 'kooni'], 3, [gold(3000)], [gold(-600)])] }] },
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
      { label: '王の副葬品を持ち出す', outcomes: [{ text: '宝は手に入れた。棺の蓋が、いつのまにか開いている。', fx: [relic('rare'), omen('王の怒り', 4, { armor: -1, maxHpPct: -8 })] }] },
      { label: '倒れた埴輪を並べ直す', outcomes: [{ text: '列は整い、砂嵐がやんだ。懐の札が一枚、土に還っていた。', fx: [remove, exp(60)] }] },
      { label: 'こちらを向く埴輪に斬りかかる', outcomes: [{ text: '列すべてが、いっせいに向きを変えた！', fx: [fight(['nurikabe', 'gaikotsu', 'gaikotsu'], 2, [relic('common')])] }] },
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
          { weight: 30, text: '床が抜けた。尻もちの下で、天狗の笑い声がした。', fx: [omen('打ち身', 2, { might: -1 })] }] },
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
  // ===== spaces along the roads =====
  { site: 'n29', title: '橋姫の嫉妬', who: 'c_miko', nodes: { start: {
    text: '朱塗りの橋の真ん中に、長い髪の女が立っている。\n「ほかの橋を褒めた方は、通しませぬ」\n川面に映る女の顔だけが、笑っていない。',
    options: [
      { label: '「この橋こそ天下一」と褒める', outcomes: [
        { weight: 65, text: '女は頬を染め、欄干の擬宝珠をひとつ外してくれた。', fx: [relic('common')] },
        { weight: 35, text: '「……昨日の方も、そう言いました」女の目が吊り上がった。', fx: [hurt(35), curse] }] },
      { label: '持ち札を一枚、川へ流す', outcomes: [{ text: '「それほど大切なものを」女は道を空け、旅の無事を祈った。', fx: [remove, heal(15)] }] },
      { label: '橋を渡らず、川に入る', outcomes: [{ text: '流れは思ったより速い。だが川底で、古い銭箱を踏んだ。', fx: [gold(1100), hurt(25, true)] }] },
    ] } } },
  { site: 'n30', title: '鳥居の数', who: 'kogitsune', nodes: { start: {
    text: 'くぐるたびに、鳥居がひとつ増えている。\n振り返ると、来た道はもうない。前にも後ろにも、同じ朱色が続くばかり。',
    options: [
      { label: '数えながら進む', outcomes: [{ text: '百八つ目で、朝の森に出た。手の中に、数えた覚えのない札がある。', fx: [pick('free')] }] },
      { label: '鳥居を外れ、藪を抜ける', outcomes: [
        { weight: 50, text: '藪の奥に、供え物の山が隠されていた。', fx: [gold(1400)] },
        { weight: 50, text: '藪の奥に、供え物を待つものたちがいた。', fx: [fight(['karakasa', 'kogitsune', 'kogitsune'], 1, [gold(1400)])] }] },
      { label: '座り込み、狐に道を尋ねる', cost: 400, outcomes: [{ text: '油揚げの代金だけで、狐は二つも道を教えてくれた。', fx: [swap('any'), exp(60)] }] },
    ] } } },
  { site: 'n42', title: '夜だけ回る水車', who: 'suishaya', nodes: { start: {
    text: '川は涸れているのに、夜になると水車が回る。\n石臼は米ではなく、紙を挽いていた。落ちてくる粉が、かすかに光る。',
    options: [
      { label: '札を臼にかける', outcomes: [{ text: '粉は風に舞い、別の札の形に固まった。', fx: [swap('any'), swap('any')] }] },
      { label: '光る粉を売る', outcomes: [{ text: '「妙薬」として飛ぶように売れた。飲んだ者がどうなったかは、聞いていない。売れ残りは、目潰しにはなりそうだ。', fx: [gold(1600), item('metsubushi'), curse] }] },
      { label: '歯車を止め、中を調べる', outcomes: [{ text: '挟まっていたのは、手のひらほどの古い賽だった。指を少し痛めた。', fx: [relic('sugoroku'), hurt(20)] }] },
    ] } } },
  { site: 'n40', title: '一本足の案山子', who: 'inaho_m', nodes: { start: {
    text: '千枚田の案山子が、昨日より屋敷に近い。\n村人は言う。「刈り入れまで倒しちゃなんねえ。あれは、よそから来るものを見張ってる」',
    options: [
      { label: '新しい蓑を着せてやる', cost: 700, outcomes: [{ text: '翌朝、案山子は消えていた。小さな写し身だけが、枕元に立っている。', fx: [relic('kakashi')] }] },
      { label: '村の刈り入れを手伝う', outcomes: [{ text: '日暮れまで鎌を振るった。握り飯がうまい。残りは腰に下げて帰った。', fx: [heal(30), gold(500), item('koshibyoro')] }] },
      { label: '案山子の見張る先へ踏み込む', outcomes: [{ text: '稲の向こうから、案山子が恐れていたものが這い出してきた！', fx: [fight(['oomukade', 'kooni', 'kooni'], 2, [gold(1700), exp(60, true)])] }] },
    ] } } },
  { site: 'n39', title: '鞠の音', who: 'kohaku', nodes: { start: {
    text: '誰も住まぬ古屋敷で、鞠をつく音がする。\n奥の間の暗がりに、おかっぱ頭の子どもがひとり。\n「あそぼ。負けたほうが、ここに残るの」',
    options: [
      { label: '日が暮れるまで遊ぶ', outcomes: [
        { weight: 60, text: '「たのしかった」子どもは鞠を手渡し、障子の向こうへ溶けた。', fx: [relic('mari')] },
        { weight: 40, text: '気づけば三日たっていた。体が、ひどく重い。', fx: [hurt(30, true), exp(90)] }] },
      { label: '屋敷を直し、菓子を供える', cost: 900, outcomes: [{ text: '「じゃあ、これあげる」畳の下から、立派な箱が出てきた。', fx: [relic('uncommon')] }] },
      { label: '家財だけ運び出す', outcomes: [{ text: '最後の荷を積んだとき、鞠の音が、荷車の中から聞こえた。', fx: [gold(2000), curse] }] },
    ] } } },
  { site: 'n54', title: '名もなき骨', who: 'gaikotsu', nodes: { start: {
    text: '骨ヶ原に雨が降ると、土の中から声がする。\n「名を……名を呼んでくれ……」\n錆びた鎧の胸に、読めない文字が刻まれている。',
    options: [
      { label: 'ひとりずつ墓を建てる', cost: 800, outcomes: [{ text: '最後の墓に手を合わせると、若い兵の影がひとつ、列に加わった。', fx: [remove, join('ashigaru')] }] },
      { label: '出まかせの名で呼ぶ', outcomes: [
        { weight: 45, text: '「……そうだ、それがおれの名だ」骨は安らいで崩れ、刀だけが残った。', fx: [pick('rare')] },
        { weight: 55, text: '「違う」「違う」「違う」骨が、いっせいに起き上がる！', fx: [fight(['gaikotsu', 'gaikotsu', 'shinigami'], 2, [relic('common')])] }] },
      { label: '鎧を拾って鋳つぶす', outcomes: [{ text: '鉄は鉄だ。夜ごと、胸の上に誰かが座る。', fx: [gold(1300), omen('骨の重み', 3, { maxHpPct: -10 })] }] },
    ] } } },
  { site: 'n35', title: '紅葉狩りの宴', who: 'akane', nodes: { start: {
    text: '紅葉の下で、美しい女たちが酒宴を開いている。\n「どうぞ、一献」\n盃に映った女の額に、角があった。',
    options: [
      { label: '知らぬふりで酒を受ける', outcomes: [{ text: '甘い酒だった。傷は癒え、頭には靄がかかったまま。', fx: [heal(60), omen('紅葉の酔い', 2, { might: -1 })] }] },
      { label: '舞をひとさし、所望する', cost: 500, outcomes: [{ text: '人の世のものとは思えぬ足さばき。目に焼きつけた。', fx: [pick('rare')] }] },
      { label: '盃を投げ捨て、刀を抜く', outcomes: [{ text: '女たちの顔が、めりめりと裂けていく！', fx: [fight(['yamauba', 'kooni', 'kamaitachi'], 3, [relic('uncommon')], [hurt(15, true)])] }] },
    ] } } },
  { site: 'n0', title: '峠の茶屋', who: 'yamauba', nodes: { start: {
    text: '吹雪の峠に、灯りのついた茶屋が一軒。\n老婆が鍋をかき回している。\n「泊まっておいき。……ところで、あんたら、何人だね」',
    options: [
      { label: '鍋をごちそうになる', outcomes: [
        { weight: 60, text: 'ただの猪鍋だった。疑ったことを、少し恥じた。', fx: [heal(50)] },
        { weight: 40, text: '夜中、包丁を研ぐ音で目が覚めた。', fx: [fight(['yamauba', 'yukinko', 'yukinko'], 2, [gold(1500), heal(20)])] }] },
      { label: '薪を割り、代わりに話を聞く', outcomes: [{ text: '老婆は若いころ、名のある剣客だったという。', fx: [exp(140)] }] },
      { label: '金を払って、朝まで見張りを立てる', cost: 600, outcomes: [{ text: '何も起こらなかった。土産に、精のつく弁当を持たされた。', fx: [gain('jintou'), heal(20), item('koshibyoro')] }] },
    ] } } },
  { site: 'n14', title: '浜の人魚', who: 'c_ryoushi', nodes: { start: {
    text: '引き潮の浜に、人魚が打ち上げられていた。\n漁師たちが遠巻きに囲んでいる。\n「肉を食えば八百年生きるそうだ」「馬鹿、祟られるぞ」',
    options: [
      { label: '海へ帰す', outcomes: [{ text: '人魚は一度だけ振り返り、鱗を一枚、波に乗せて寄こした。漁師たちには恨まれた。', fx: [relic('uroko'), gold(-500)] }] },
      { label: '涙だけ、瓶にもらう', outcomes: [{ text: '涙は霊薬になった。だが、歌が耳から離れない。', fx: [heal(40), pick('any'), omen('人魚の歌', 2, { startEnergy: -1 })] }] },
      { label: '見世物小屋に売る', outcomes: [{ text: '大金になった。その夜から、海が赤い。', fx: [gold(3200), gain('nanadai'), hurt(20)] }] },
    ] } } },
  { site: 'n13', title: '虫送りの夜', who: 'tsubaki', nodes: { start: {
    text: '菜の花畑を、松明の列が進む。田を食う虫を、村の外へ送る祭りだ。\n列の先頭には、毒虫を詰めた大きな壺。\n「村境まで、誰か担いでくれねえか」',
    options: [
      { label: '壺を担ぐ', outcomes: [
        { weight: 60, text: '無事に村境へ。壺は、担いだ者のものになった。', fx: [relic('dokutsubo')] },
        { weight: 40, text: '蓋がずれた。腕から肩まで、真っ赤に腫れ上がった。', fx: [hurt(40), gold(600)] }] },
      { label: '虫を矢に塗って分ける', outcomes: [{ text: '村の狩人が、獣を狩る知恵を手ほどきし、毒の小瓶をひとつ分けてくれた。', fx: [pick('free'), item('dokuyaku')] }] },
      { label: '松明を寄進する', cost: 400, outcomes: [{ text: '火の列は夜明けまで続き、迷いまで焼いていった。', fx: [remove] }] },
    ] } } },
  { site: 'n45', title: '流し雛', who: 'benimaru', nodes: { start: {
    text: '川上から、紙の雛が流れてくる。一枚、二枚、数えきれない。\nどれも胸に、誰かの災いが書かれている。\n一枚だけ、こちらの名が書かれていた。',
    options: [
      { label: '自分の雛を拾い上げる', outcomes: [{ text: '濡れた文字を読んだ。まだ起きていない戦の、負け方だった。', fx: [pick('rare'), hurt(30)] }] },
      { label: '自分も雛を流す', outcomes: [{ text: '札を一枚折って流した。体が、ふっと軽くなる。', fx: [remove, omen('厄落とし', 3, { startEvade: 1 })] }] },
      { label: 'すべて堰き止め、供養する', cost: 700, outcomes: [{ text: '川上の村々から礼が届いた。災いの重さだけ、袋は重かった。', fx: [relic('common'), exp(50, true)] }] },
    ] } } },
  { site: 'n44', title: '三ツ辻の占い', who: 'c_uranai', nodes: { start: {
    text: '三つの道が交わる辻に、占い師が筵を敷いている。\n「勝ち負けは占いませぬ。何を失うかを、選んでいただくだけ」',
    options: [
      { label: '血を失う道', outcomes: [{ text: '「では、よき武具を」占い師は、筵の下から包みを出した。', fx: [hurt(35, true), relic('uncommon')] }] },
      { label: '金を失う道', cost: 1500, outcomes: [{ text: '「では、よき友を」辻の向こうから、大柄な男が歩いてきた。', fx: [join('c_souhei'), pick('any')] }] },
      { label: '迷いを失う道', outcomes: [{ text: '「では、何も差し上げませぬ」それが、いちばん高くついたのかもしれない。', fx: [remove, remove, omen('空虚', 3, { might: -1, firstDraw: -1 })] }] },
    ] } } },
  { site: 'na', title: '沈んだ鐘', who: 'gojuu_e', nodes: { start: {
    text: '寺のない里に、夕暮れになると鐘が鳴る。\n音は、沼の底から響いてくる。\n村人は言う。「あれが百八つ鳴り終わると、誰かが死ぬ」',
    options: [
      { label: '潜って鐘を引き上げる', outcomes: [
        { weight: 55, text: '鐘は、泥の中で静かに待っていた。', fx: [relic('tomuraigane'), hurt(20)] },
        { weight: 45, text: '鐘のそばで、鳴らしていた者と目が合った。', fx: [fight(['shinigami', 'umibouzu', 'gaikotsu'], 3, [relic('tomuraigane')])] }] },
      { label: '百八つ、最後まで聞く', outcomes: [{ text: '死んだのは、古い自分だった。', fx: [swap('rare'), hurt(25)] }] },
      { label: '沼を埋める', cost: 800, outcomes: [{ text: '音はやんだ。沼は、よい田になった。', fx: [exp(80, true)] }] },
    ] } } },
  { site: 'n26', title: '殺生石', who: 'kuzunoha', nodes: { start: {
    text: '紫の石のまわりだけ、草一本生えていない。\n鳥が一羽、石の上を横切ろうとして、音もなく落ちた。\n石の奥から、女の声。「……割って、くださりませ」',
    options: [
      { label: '石を割る', outcomes: [
        { weight: 50, text: '九つの尾が空へ昇った。礼のように、怪しい光が札に宿る。', fx: [pick('rare')] },
        { weight: 50, text: '毒の煙が噴き出した！ 中から出てきたのは、女ではなかった。', fx: [fight(['ushioni', 'onibi', 'onibi'], 3, [relic('rare')], [hurt(20, true)])] }] },
      { label: '欠片だけ持ち帰る', outcomes: [{ text: '毒はよく効く。持ち主にも。', fx: [relic('nioibukuro'), hurt(35)] }] },
      { label: 'しめ縄を張り直す', cost: 500, outcomes: [{ text: '声はやんだ。縄の端を切り、守りとして持ち帰った。', fx: [relic('shimenawa')] }] },
    ] } } },
  { site: 'n10', title: '山門の問答', who: 'r_biwa', nodes: { start: {
    text: '山門に、座ったまま動かぬ老僧がいる。\n「両の手を打てば音がする。では、片手の音は」\n答えを待つあいだに、日が傾いていく。',
    options: [
      { label: '黙って老僧の頬を打つ', outcomes: [
        { weight: 50, text: '「見事」老僧は呵々と笑い、懐から数珠を取り出した。', fx: [relic('juzu'), exp(80)] },
        { weight: 50, text: '「未熟」老僧の掌が、音より速く飛んできた。', fx: [hurt(40), exp(120)] }] },
      { label: '夜どおし坐禅を組む', outcomes: [{ text: '答えは出なかった。だが、いらぬ問いがひとつ消えた。', fx: [remove, heal(20)] }] },
      { label: '寺に寄進し、札を授かる', cost: 900, outcomes: [{ text: '「金で買える悟りもある」老僧は片目をつぶった。', fx: [pick('rare')] }] },
    ] } } },
  { site: 'n22', title: '天狗の隠れ蓑', who: 'tengu', nodes: { start: {
    text: '木の上で、小天狗が竹筒を覗いて騒いでいる。\n「見える、見えるぞ。海も都も丸見えじゃ」\n傍らの枝には、羽織るだけで姿が消えるという蓑。',
    options: [
      { label: '「その竹筒と蓑を替えてくれ」とだます', outcomes: [
        { weight: 50, text: '「ただの竹ではないか！」気づいた頃には、こちらは山の下だ。', fx: [relic('kagemusha')] },
        { weight: 50, text: '「……それは、わしらの手口じゃ」突風が一行を谷へ吹き飛ばした。', fx: [hurt(25, true)] }] },
      { label: '蓑の作り方を習う', cost: 600, outcomes: [{ text: '蓑は編めなかったが、身代わりの立て方は覚えた。', fx: [gain('kagemusha')] }] },
      { label: '腕比べを申し込む', outcomes: [{ text: '「面白い。負けて泣くなよ」風が、刃に変わった！', fx: [fight(['kamaitachi', 'karakasa', 'kamaitachi'], 2, [exp(120, true), gold(800)])] }] },
    ] } } },
  { site: 'n7', title: '丑三つの釘', who: 'c_kaji', nodes: { start: {
    text: '杉木立の奥から、こーん、こーんと釘を打つ音。\n白装束の影が、藁人形を幹に打ちつけている。\n人形の胸には、隣国の大名の名。影が、ゆっくり振り向いた。',
    options: [
      { label: '見なかったことにする', outcomes: [{ text: '翌朝、枕元に藁人形が置かれていた。口止めの品らしい。', fx: [relic('waraningyou'), omen('見られている', 2, { armor: -1 })] }] },
      { label: '呪いの作法を教わる', outcomes: [{ text: '影は頷き、恨みの晴らし方を三つ、耳打ちした。', fx: [pick('rare'), hurt(25)] }] },
      { label: '釘を抜き、影を諭す', outcomes: [
        { weight: 60, text: '影は泣き崩れた。涙が乾くころ、ただの若い鍛冶屋に戻っていた。', fx: [join('c_kaji')] },
        { weight: 40, text: '「邪魔をするな！」呪いは、いちばん近くの者へ向いた。', fx: [curse, exp(80)] }] },
    ] } } },
  { site: 'n36', title: '泣き地蔵', who: 'c_miko', nodes: { start: {
    text: '稲荷の下の道端で、首のない地蔵が泣いている。\n涙の跡をたどると、藪の中に首が転がっていた。\n誰かが、わざと落としたのだ。',
    options: [
      { label: '首を戻し、前掛けを縫う', cost: 600, outcomes: [{ text: '地蔵は泣きやんだ。古い前掛けは、持っていけということらしい。', fx: [relic('maekake')] }] },
      { label: '首を落とした者を待ち伏せる', outcomes: [{ text: '夜更けに現れたのは、賽銭泥棒の一味だった！', fx: [fight(['nusubito', 'nukenin', 'nusubito'], 2, [gold(1900), item('any')], [gold(-600)])] }] },
      { label: '賽銭だけ拾って立ち去る', outcomes: [{ text: '泣き声が、ずっとついてくる。', fx: [gold(1000), omen('泣き声', 3, { armor: -1 })] }] },
    ] } } },
  { site: 'n12', title: '鳴る琵琶', who: 'c_biwa', nodes: { start: {
    text: '松風の辻の古道具屋で、弦の切れた琵琶が勝手に鳴る。\n主人は青い顔で言う。\n「百年使われた道具は、魂を持つんでさ。……もらってくれませんか」',
    options: [
      { label: '弦を張り替え、弾いてやる', cost: 800, outcomes: [{ text: '琵琶は嬉しそうに鳴った。もう、勝手には鳴らない。', fx: [relic('biwagami')] }] },
      { label: '古い札と取り替える', outcomes: [{ text: '道具屋の奥で、百年前の札が目を覚ました。', fx: [swap('rare')] }] },
      { label: '寺へ持ち込み、焼いてもらう', outcomes: [{ text: '炎の中で、琵琶は最後まで恋の歌を弾いていた。', fx: [gold(900), curse] }] },
    ] } } },
  { site: 'n38', title: '渡し守の代金', who: 'okimaru', nodes: { start: {
    text: '霧の舟寄せに、顔の見えない渡し守がいる。\n「渡し賃は、銭ではいただきません。思い出を、ひとつ」\n対岸には、死んだはずの者たちが手を振っている。',
    options: [
      { label: '思い出を渡し、舟に乗る', outcomes: [{ text: '何を忘れたのかは、もう分からない。代わりに、向こう岸の兵法を持ち帰った。', fx: [remove, pick('rare')] }] },
      { label: '六文だけ置いて引き返す', cost: 300, outcomes: [{ text: '「賢い方だ」舟は、霧の中へ帰っていった。連れの傷が、いくらか癒えている。', fx: [heal(35)] }] },
      { label: '渡し守の笠を取る', outcomes: [
        { weight: 40, text: '笠の下は、自分の顔だった。渡し守は礼を言って消えた。', fx: [relic('rare'), hurt(45)] },
        { weight: 60, text: '笠の下には、何もなかった。', fx: [fight(['noppera', 'shinigami', 'noppera'], 3, [relic('uncommon')])] }] },
    ] } } },
];
export const SITES: Record<string, SiteEventDef> = Object.fromEntries(SITE_EVENTS.map((e) => [e.site, e]));
