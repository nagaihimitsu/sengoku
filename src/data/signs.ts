import { foeOf, styleOf } from './foes';

/**
 * What the party sees when a battle begins: one line about the look of the enemy that lets its nature be guessed. It never states the rule;
 * that stands in the tip and in the traits (foes.ts).
 */
const MOBS: Record<string, string> = {
  // people
  ashigaru: '槍衾が、足並みを揃えて迫る', nobushi: '荒くれどもが、互いに吠え合っている', nusubito: '目が、こちらの財布ばかり追っている', houkahei: '腰の火薬袋から、縄が燻っている', onmyoji: '懐から、火の気のある札がのぞく',
  nukenin: '傷ついた者を、暗い目が追っている', tatemochi: '大盾の陰に、仲間が身を寄せている', taikouchi: '太鼓の音が、だんだん速くなる', teppoushu: '火縄の匂い。筒先がこちらを向いた', hitokiri: '柄に手を添え、こちらの手数を数えている',
  // spirits and beasts
  onibi: '隣り合う火が、ちろちろと繋がっている', kooni: '人より一回り大きい。棍棒が地を擦る', kogappa: '皿の水が、なみなみと満ちている', kogitsune: '尻尾の影が、一つ多い', gaikotsu: '骨が、足並みを揃えて坂を上ってくる', yukinko: '子どもが、小さな雪玉を転がしている',
  karakasa: '一つ目が、面白いものを待っている', noppera: '背を向けた人が、しくしく泣いている', kama_ten: '三つのつむじ風が、順に並んだ', kamaitachi: '足元を、鋭い風が抜けていく', kama_yaku: '風の中に、薬の匂いがする', yamauba: '研ぎたての包丁。目は、弱った者を見ている',
  tsuchigumo: '手元の札に、もう糸が絡んでいる', nurikabe: '道が、壁でふさがっている。後ろで何かが笑う', wanyudo: '車輪が、少しずつ速く回りだす', umibouzu: '黒い波が、音もなく盛り上がる', hihi: '長い腕が、ゆっくりと振り上がる', ushioni: '触れれば切れる角が、ずらりと並ぶ',
  oomukade: '硬い殻の下で、毒の牙が鳴る', shinigami: '誰かの名を、静かに書いている', yamainu: '群れの目が、藪の中で光る', inoshishi: '前足が、地を掻いている', saru: '石を手に、けたけたと笑っている', youko: '三つの狐火が、輪を描いている',
  oogappa: '皿の水を舐め、にたりと笑う', akaoni: '金棒が、肩の高さへ持ち上がる', ookami: '遠吠えに、遠吠えが応えた', kibajishi: '牙が、土をえぐって沈む', higuma: '巨体が、二本の足で立ち上がる', karasu: '羽音が渦を巻き、札があおられる',
  musha_g: '斬られた跡のまま、構えを崩さない', tsurube: '頭の上で、火がみしりと揺れた', byakko: '白い毛並みが、見るたびに近い', kurogappa: '黒い水が、足首に絡みつく', gokusotsu: '読み上げられる罪状が、もう長い', senbiki: '千の足音が、ひとつに揃う',
  onikuma: '古い傷が、見る間に塞がっていく', mizuchi: '霧の奥で、鱗が鳴る', gaishou: '骸たちが、将の声を待っている', jigokugappa: '血の色の水が、皿で煮えている', ootake: '見上げるほどの鬼神が、笑っている', tenko: '提灯の列が、こちらを見もせずに通っていく', makami: '傷の匂いに、白い鼻先が向く', gasha: '地面だと思ったものが、骨の手のひらだった',
  orochi: '八つの首が、別々の方を見ている', daitengu: '羽団扇が、こちらの手数を数えている', kasha: '火の車が、熱を上げていく', jorou: '白い指から、糸が垂れている', gedou: '血の匂いに酔った目が、笑っている',
  // creatures of the deep who also come up to the light
  d_tesso: '鉄の歯が、何かをかじっている', d_nureonna: '濡れた髪の下で、舌が二つに割れた', d_amefuri: '傘をかぶった子の周りだけ、雨だ', d_yomiga: '翅の粉が、灯の中を舞っている',
  d_onryo: '誰かが、こちらの名を呼んだ', d_raiju: '毛の先で、青い火花が弾ける', d_hakate: '土の中から、指が覗いている', d_dokurotou: '髑髏の塔が、かたかたと笑う',
  d_funayurei: '濡れた手が、柄杓を差し出した', d_suishi: '具足の隙間から、水が滴っている', d_kurage: '触手の先に、毒の雫が光る', d_same: '血の匂いを、嗅ぎ分けている',
  d_shin: '貝の口から、楼閣が立ちのぼる', d_ningyo: '歌声が、手足を重くする', d_kani: '甲羅の顔が、こちらを睨んだ', d_isonade: '波の下で、長い尾が揺れた',
  d_nukeni: '縄の輪が、くるくると回っている', d_kanoke: '背中の棺が、内側から叩かれた', d_junsou: '土の兵が、主の前に並んだ', d_karakuri: 'ばねを巻く音が、きりきりと鳴る', d_daisha: '荷台の火薬が、ごとりと揺れた',
  // the stars of ill omen
  hoshikuzu: '砕けた星が、また瞬きはじめる', hoshimori: '星の天蓋が、頭上に開く', hoshiyomi: '星を読む声に、札が重くなる', tenpeichou: '動くたび、天の目がこちらを射る', araboshi: '落ちた星が、まだ熱を増している',
};
/** Soldiers and lords of the nations. */
const NATIONS: Record<string, string> = {
  c_monjin: '素振りの音が、そろっている', c_aka: '赤備えが、静かに間を詰める', c_genin: '若い忍びの姿が、ふと揺らいだ', c_ao: '青い具足が、仲間の前に出る', c_deshi: '覚えたての呪が、たどたどしく響く', c_ki: '祈りの声が、傷をふさいでいく', c_teppou: '早合を噛み切る音がした', c_kuro: '竹束が、すき間なく並ぶ',
  aka_batto: '柄に、手がかかっている', aka_yari: '鬨の声が、だんだん高くなる', aka_kengou: '静かな目が、こちらの太刀を数える', aka_hatamoto: '旗の下に、守りの輪ができている', aka_kensei: '構えに、すきがない', ao_chuunin: '刃が、濡れたように光る', ao_wana: '足元に、何かが撒かれている', ao_jounin: 'こちらの手札を、読まれている気がする',
  ao_genjutsu: '景色が、二重に見える', ao_kage: '影が、本人より先に動いた', ki_jufu: '札に、こちらの名が書いてある', ki_souhei: '読経が、結界を編んでいく', ki_onmyou: '紙の人形が、懐で起き上がる', ki_juso: '藁の人形に、釘が六本', ki_shinshou: '見えない壁に、風が当たって鳴る', shikigami: '紙の兵が、音もなく立つ',
  kuro_tetsu: '鉄の壁が、一枚ずつ重なっていく', kuro_oozutsu: '大筒が、ゆっくりとこちらを向く', kuro_jinrai: '絶え間ない筒音が、耳を打つ', houshu: '火薬樽を背に、弾を込めている',
};
/** The named, by the way they fight. */
const WAYS: Record<NonNullable<ReturnType<typeof styleOf>>, string> = {
  fierce: '大きく息を吸い、得物を握り直した', commander: '声ひとつで、隊が整った', wall: '一歩も引かぬ構えだ', shooter: '矢弾の先が、ぴたりと止まる', shadow: '目を離すと、姿を見失いそうだ', poison: '刃に、嫌な色がついている', sage: '辺りの霊力が、ざわめいている', healer: '柔らかな光が、傷をふさいでいく',
  gunner: '火縄に、もう火がついている', cannoneer: '砲座が、地に据えられていく', sorcerer: '低い呪が、足元から這い上がる', rush: '馬首が、まっすぐこちらへ向いた', beast: '牙の間から、荒い息がもれる', frost: '吐く息が、白くなった', dead: '背すじを、冷たいものが撫でた',
};
/** What the first look at an enemy above ground shows. In the labyrinths nobody asks: the way there has told enough. */
export function signOf(defId: string): string | null {
  const way = styleOf(defId);
  return MOBS[defId] ?? NATIONS[defId] ?? (way && !foeOf(defId).phases ? WAYS[way] : null);
}
