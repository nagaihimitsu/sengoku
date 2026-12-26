import type { Effect, FoeDef, Move, StatusId } from '../engine/types';

/**
 * How enemies act. Each follows `pattern` (indices into `moves`), so a turn can be read and planned for, and may have a
 * trait that asks for a particular answer. All damage, block and healing is written as plain HP at level 1; damage and block then rise
 * a little with every level (config.ts), and the player always sees the resulting number.
 * Named warriors also use their unique technique every third turn. All numbers are PROVISIONAL.
 */
type D = Extract<Effect, { type: 'damage' }>;
const hit = (value: number, o: Partial<D> = {}): Effect => ({ type: 'damage', target: 'one', value, ...o });
const sweep = (value: number, o: Partial<D> = {}): Effect => ({ type: 'damage', target: 'all', value, ...o });
const st = (status: StatusId, target: 'one' | 'all' | 'self' | 'allies', value: number): Effect => ({ type: 'status', status, target, value });
const guard = (value: number, target: 'self' | 'allies' = 'self'): Effect => ({ type: 'block', target, value });
const heal = (value: number, target: 'self' | 'allies' = 'allies'): Effect => ({ type: 'heal', target, value });
const grow = (value: number, target: 'self' | 'allies' = 'self'): Effect => ({ type: 'grow', target, value });
const litter = (id: string, value: number): Effect => ({ type: 'litter', id, value });
const atk = (name: string, ...effects: Effect[]): Move => ({ name, icon: 'attack', effects });
const hunt = (name: string, ...effects: Effect[]): Move => ({ name, icon: 'attack', effects, hunt: true });
const def = (name: string, ...effects: Effect[]): Move => ({ name, icon: 'guard', effects });
const buff = (name: string, ...effects: Effect[]): Move => ({ name, icon: 'buff', effects, special: true });
const hex = (name: string, ...effects: Effect[]): Move => ({ name, icon: 'debuff', effects, special: true });
const big = (m: Move): Move => ({ ...m, special: true });
const foe = (tip: string, moves: Move[], pattern: number[], passive?: FoeDef['passive']): FoeDef => ({ tip, moves, pattern, passive, own: true });

const MOBS: Record<string, FoeDef> = {
  // --- people ---
  ashigaru: foe('仲間が多いほど強い。数を減らせ。', [atk('槍突き', hit(14)), def('槍衾', guard(10))], [0, 0, 1], { pack: 1 }),
  nobushi: foe('仲間と吠え、次の一撃に備える。気勢を上げた番に叩け。', [atk('荒くれ斬り', hit(17)), buff('気勢', grow(4), guard(6))], [0, 1, 0], { pack: 1 }),
  nusubito: foe('斬られるたびに金を盗まれる。逃げられる前に倒せば取り返せる。', [atk('懐を探る', hit(9)), def('身をひそめる', guard(12)), hex('とんずら', { type: 'flee' })], [0, 0, 1, 0, 2], { steal: 80 }),
  houkahei: foe('倒れると火薬が爆ぜる。防壁を張ってから仕留めよ。', [atk('焙烙投げ', sweep(9)), buff('火薬を詰める', grow(4))], [0, 1, 0], { explode: 9 }),
  onmyoji: foe('捨札に火の粉を混ぜ、霊力を吸う。長引かせるな。', [hex('火の粉の呪', litter('t_hinoko', 2)), hex('霊力喰らい', { type: 'drainMana', value: 30 }), atk('式を放つ', hit(14))], [0, 2, 1, 2]),
  nukenin: foe('最も弱った者を狙う。身かわしは、軽い一撃で剥がせ。', [hunt('影打ち', hit(17)), def('霧に隠れる', st('evade', 'self', 1), guard(5)), atk('毒手裏剣', hit(8), st('poison', 'one', 3))], [0, 2, 1], { evade: 1 }),
  tatemochi: foe('この者が立つ限り、仲間の傷は半分になる。先に倒せ。', [def('楯を並べる', guard(9, 'allies')), atk('楯で押す', hit(8))], [0, 1], { guardian: 1 }),
  taikouchi: foe('太鼓の音で、敵は合を追うごとに強くなる。封じるか、真っ先に討て。', [buff('打ち鳴らす', grow(3, 'allies')), atk('撥で殴る', hit(7))], [0, 0, 1]),
  teppoushu: foe('一度おきに、防壁を貫く弾を撃つ。弾込めの間に倒すか、身をかわせ。', [def('弾込め', guard(4)), big(atk('狙い撃ち', hit(29, { pierce: true })))], [0, 1]),
  // --- small spirits ---
  onibi: foe('倒れると燃え上がる。まとめて倒すと火傷も増える。', [atk('燐火', hit(13)), hex('火の粉', litter('t_hinoko', 1))], [0, 1, 0], { explode: 7 }),
  kooni: foe('仲間が倒れると怒り狂う。一気に片づけるか、まとめて弱らせよ。', [atk('棍棒', hit(15)), atk('ぶん回し', sweep(9))], [0, 1], { avenge: 5 }),
  kogappa: foe('皿の水で仲間を癒やす。狙いを一体に絞れ。', [atk('相撲の突き', hit(14)), buff('皿の水', heal(9)), atk('水かけ', hit(8), st('weak', 'one', 2))], [0, 1, 2]),
  kogitsune: foe('化かして手札を減らす。一撃目はかわされる。', [atk('狐火', hit(9, { hits: 2 })), hex('化かす', { type: 'snare', value: 1 }, st('vuln', 'one', 2))], [0, 1, 0], { evade: 1 }),
  gaikotsu: foe('一度倒しても起き上がる。大技の無駄打ちに注意。', [atk('錆び刀', hit(19)), atk('骨の腕', hit(11), st('weak', 'one', 1))], [0, 1], { revive: 35 }),
  yukinko: foe('捨札に「虚脱」を混ぜる。引いた番は気力が減る。', [hex('こごえる息', litter('t_kyodatsu', 1)), atk('雪つぶて', hit(5, { hits: 2 }))], [0, 1, 1]),
  // --- greater spirits ---
  karakasa: foe('攻撃でない札を使うたび、面白がって強くなる。', [atk('跳ね回る', hit(14)), hex('長い舌', st('weak', 'all', 1))], [0, 0, 1], { shun: 1 }),
  noppera: foe('顔を見た者は霊力を失い、捨札に「目眩」が混ざる。', [hex('顔を見せる', { type: 'drainMana', value: 30 }, litter('t_memai', 2)), atk('冷たい手', hit(15))], [0, 1, 1]),
  kamaitachi: foe('浅い傷を重ね、捨札に「手傷」を混ぜる。同じ者が斬られ続けると危ない。', [atk('三つの風', hit(5, { hits: 3 }), litter('t_kizu', 1)), def('風に乗る', st('evade', 'self', 1))], [0, 0, 1], { cutting: 2, evade: 1 }),
  yamauba: foe('弱った者から喰い、自分の傷を癒やす。弱った者に防壁を。', [hunt('人喰い', hit(21, { drain: 60 })), buff('包丁を研ぐ', st('power', 'self', 2))], [1, 0, 0]),
  tsuchigumo: foe('牙に毒、糸は手札をふさぐ。早めに倒すこと。', [hex('糸を吐く', litter('t_ito', 1), { type: 'snare', value: 1 }), atk('毒牙', hit(12))], [0, 1, 1], { venom: 3 }),
  nurikabe: foe('毎合、防壁を積み、その厚さで押し潰す。防壁を剥がすか、貫け。', [def('立ちはだかる', guard(8)), atk('のしかかり', hit(0.8, { per: 'block' }))], [0, 0, 1], { shell: 7 }),
  wanyudo: foe('走るほど勢いを増す。長引けば手がつけられない。', [atk('火の轍', sweep(7)), atk('轢き潰し', hit(15))], [1, 0], { ritual: 2 }),
  umibouzu: foe('大波で全員を呑み、泥を捨札に流し込む。', [atk('大波', sweep(9)), hex('引きずり込む', { type: 'chill', value: 1 }, litter('t_doro', 2)), def('潮に沈む', guard(14))], [0, 1, 2]),
  hihi: foe('腕を振り上げた次の番に、二倍の一撃が来る。気絶、弱体、身かわしで外せ。', [buff('腕を振り上げる', st('focus', 'self', 1)), atk('叩き潰す', hit(22))], [0, 1]),
  ushioni: foe('触れた者を傷つける角。手数の多い技は跳ね返る。', [atk('突き上げ', hit(23)), hex('毒の息', st('poison', 'all', 3))], [0, 1, 0], { thorns: 4 }),
  oomukade: foe('硬い殻と毒の牙。毒は、早い決着か清めの塩で防げ。', [atk('絡みつく', hit(9, { hits: 2 })), def('とぐろを巻く', guard(18))], [0, 0, 1], { venom: 2 }),
  shinigami: foe('死相を刻む。長引けば、戦の後まで残る呪い札を束に紛れ込ませる。', [hex('死相を刻む', st('doom', 'one', 14)), hunt('魂刈り', hit(15)), hex('七日の呪い', { type: 'afflict' })], [0, 1, 0, 1, 2]),
  // --- beasts and grown spirits: the higher forms know other tricks, not only harder blows ---
  yamainu: foe('仲間がいるほど強気になる。まず数を減らせ。', [hunt('喉笛を狙う', hit(12)), buff('低く唸る', st('power', 'self', 1), guard(4))], [0, 0, 1], { pack: 2 }),
  inoshishi: foe('地を掻いた次の番に突っ込んでくる。防壁はその番に積め。', [def('前足で地を掻く', guard(8)), atk('猪突', hit(24))], [0, 1]),
  saru: foe('石を投げ、からかって札を乱す。', [atk('引っ掻く', hit(6, { hits: 2 })), hex('からかう', litter('t_memai', 1), st('vuln', 'one', 1))], [0, 1, 0]),
  youko: foe('幻で手札を減らし、三つの狐火を重ねる。身かわしは軽い札で剥がせ。', [atk('三つ狐火', hit(7, { hits: 3 })), hex('幻惑', { type: 'snare', value: 1 }, st('weak', 'all', 1)), hunt('喉を裂く', hit(20))], [0, 1, 2], { evade: 1 }),
  oogappa: foe('霊力を抜き取り、皿の水で癒える。癒える前に削りきれ。', [atk('張り手', hit(20)), hex('尻子玉を抜く', { type: 'drainMana', value: 25 }, st('weak', 'one', 2)), buff('皿の水', heal(11))], [0, 1, 0, 2]),
  akaoni: foe('金棒を担いだ次の番、全員に倍の一撃が来る。', [buff('金棒を担ぐ', st('focus', 'self', 1)), atk('金棒の大振り', sweep(13))], [0, 1], { avenge: 6 }),
  ookami: foe('遠吠えで群れごと強くなり、傷口を裂く。吠える前に数を減らせ。', [hunt('裂く', hit(8, { hits: 2 }), st('bleed', 'one', 3)), buff('遠吠え', grow(3, 'allies'))], [0, 0, 1], { pack: 2 }),
  kibajishi: foe('厚い防壁の後に、最も重い突進が来る。', [def('身構え', guard(14)), atk('岩砕き', hit(31)), atk('牙で薙ぐ', sweep(10))], [0, 1, 2]),
  higuma: foe('立ち上がった次の番、二度の爪が倍になる。気絶か身かわしで外せ。', [def('立ち上がる', guard(12), st('focus', 'self', 1)), atk('両の爪', hit(14, { hits: 2 })), atk('ひと薙ぎ', sweep(11))], [2, 0, 1]),
  karasu: foe('つむじ風で札を散らし、羽の刃で守りを破る。', [atk('錫杖', hit(17)), hex('つむじ風', { type: 'snare', value: 1 }, st('vuln', 'all', 1)), atk('羽の刃', sweep(9))], [1, 0, 2], { evade: 1 }),
  musha_g: foe('一度は起き上がり、構えの間は斬り返す。構えた番は手を止めよ。', [atk('太刀筋', hit(21)), def('骨の構え', guard(8), st('riposte', 'self', 6)), atk('二の太刀', hit(11, { hits: 2 }))], [0, 1, 2], { revive: 40 }),
  tsurube: foe('倒れると大きく爆ぜる。防壁を張ってから落とせ。', [hex('火の粉を散らす', litter('t_hinoko', 2)), atk('落ちる炎', hit(19))], [1, 0], { explode: 14 }),
  byakko: foe('札の値を釣り上げ、固有技を封じ、日ごとに力を増す。早く決めよ。', [hex('白い幻', { type: 'tax', value: 2 }, { type: 'snare', value: 1 }), atk('狐火連ね', hit(7, { hits: 4 })), hex('神隠し', st('seal', 'one', 2)), buff('霊気を纏う', grow(3), guard(10))], [0, 1, 2, 3], { evade: 2 }),
  kurogappa: foe('傷を負うたび霊力を喰われる。防壁で触れさせるな。', [atk('黒い張り手', hit(25)), hex('淵へ引く', { type: 'chill', value: 1 }, litter('t_doro', 1)), buff('黒水の皿', heal(13), st('thorns', 'self', 3))], [0, 1, 0, 2], { manabite: 10 }),
  gokusotsu: foe('罪状を読み上げてから焼きに来る。合を追うごとに重くなる。', [hex('罪状を読む', st('vuln', 'all', 2)), atk('刺股', hit(22), st('bleed', 'one', 4)), atk('業火', sweep(13), litter('t_hinoko', 1))], [0, 2, 1], { ritual: 2 }),
  senbiki: foe('群れの分だけ強く、遠吠えで仲間まで身をかわす。先に頭を討て。', [hunt('喉笛', hit(9, { hits: 3 })), buff('統べる遠吠え', grow(4, 'allies'), st('evade', 'allies', 1))], [0, 1, 0], { pack: 3 }),
  onikuma: foe('傷がひとりでに塞がる。小出しにせず、一気に削れ。', [def('巨体を起こす', guard(14), st('focus', 'self', 1)), atk('大岩投げ', hit(26)), atk('地響き', sweep(12), { type: 'chill', value: 1 })], [2, 0, 1], { regrow: 8 }),
  mizuchi: foe('牙に毒、霧に惑い。次の番の札が重くなる。', [atk('水の鞭', sweep(12)), hex('霧を吐く', st('weak', 'all', 2), { type: 'tax', value: 1 }), atk('締め上げ', hit(12, { hits: 2 })), def('鱗を立てる', guard(12), st('thorns', 'self', 4))], [0, 1, 2, 3], { venom: 2 }),
  gaishou: foe('倒した骸を呼び戻す。大将から討て。', [buff('亡者を呼ぶ', { type: 'call', id: 'gaikotsu', value: 1 }, guard(8, 'allies')), atk('冥い太刀', hit(24, { drain: 40 })), hex('怨嗟', st('doom', 'all', 7))], [1, 0, 2], { avenge: 5 }),
  hitokiri: foe('攻撃札を3枚重ねると斬り返してくる。二枚で止めるか、重い一枚で仕留めよ。', [atk('抜き打ち', hit(25)), atk('二連', hit(13, { hits: 2 })), def('鞘に収める', guard(8), st('focus', 'self', 1))], [1, 2, 0], { counter: 10 }),
  tenko: { ...foe('毒も死相も半分しか効かない。半ばまで傷つけると九つの尾を開く。', [atk('天狐火', sweep(8, { hits: 2 })), hex('千里の幻', { type: 'tax', value: 3 }, litter('t_memai', 2)), hunt('月蝕', hit(32)), buff('尾を広げる', grow(4), guard(12, 'allies'))], [1, 0, 2, 3], { evade: 2, resist: 1 }),
    phases: [{ at: 50, stage: 4, name: '九尾開眼', tip: '九つの尾が開いた。札を多く使うほど見切られる。', enter: [st('evade', 'self', 3), heal(20, 'self')], moves: [atk('九つ狐火', { type: 'damage', target: 'random', value: 7, hits: 9 }), hex('天照らす幻', st('seal', 'all', 1), { type: 'snare', value: 2 })], pattern: [0, 1], passive: { tempo: 2 } }] },
  jigokugappa: foe('傷は霊力ごと奪われ、血の池で癒える。封印と防壁が鍵になる。', [atk('地獄相撲', hit(33)), hex('血の池', { type: 'chill', value: 1 }, st('poison', 'all', 4)), atk('煮え水', sweep(13), st('vuln', 'all', 1)), buff('煮えたぎる皿', heal(16), grow(3))], [1, 0, 2, 3], { manabite: 15, regrow: 6 }),
  ootake: { ...foe('雷雲を呼び、山札を焼く。半ばまで傷つけると鬼神の姿を現す。', [atk('三明の剣', hit(12, { hits: 3 })), hex('雷雲', { type: 'scorch', value: 3 }, st('vuln', 'all', 2)), atk('氷の剣雨', sweep(15)), def('鬼神の構え', guard(20), st('focus', 'self', 1))], [1, 2, 3, 0], { ritual: 2 }),
    phases: [{ at: 45, stage: 4, name: '鬼神顕現', tip: '一撃の傷が抑えられる。手数で押し切れ。', enter: [guard(25, 'self'), grow(4)], moves: [atk('天を裂く', sweep(20)), atk('鬼神の三剣', hit(14, { hits: 3 }))], pattern: [0, 1], passive: { cap: 25 } }] },
  makami: foe('弱った者を必ず狙い、吠えて群れを癒やす。', [hunt('神の顎', hit(33, { drain: 30 })), buff('神威の遠吠え', grow(4, 'allies'), heal(9)), atk('疾駆', hit(11, { hits: 3 }))], [1, 0, 2], { evade: 1, resist: 1, pack: 2 }),
  gasha: foe('倒れた骸を次々に起こす。起き上がりに備え、大技を残せ。', [atk('握り潰し', hit(36)), buff('骸を集める', { type: 'call', id: 'gaikotsu', value: 2 }, guard(12, 'allies')), atk('骨の雨', sweep(14))], [2, 1, 0], { revive: 25 }),
  orochi: foe('八つの首が別々に襲う。鱗の防壁は積もり続ける。', [atk('八つの首', { type: 'damage', target: 'random', value: 7, hits: 8 }), hex('毒の霧', st('poison', 'all', 5), { type: 'tax', value: 1 }), atk('丸呑み', hit(31, { drain: 50 })), def('とぐろ', guard(20))], [1, 0, 3, 2], { shell: 5 }),
  daitengu: foe('6枚目の札から見切られ、強くなる。少ない札で決めよ。', [atk('神通・鎌風', sweep(8, { hits: 2 })), hex('天狗隠し', { type: 'snare', value: 2 }, { type: 'scorch', value: 2 }), hunt('天狗礫', hit(14, { hits: 2 })), def('羽団扇', guard(13, 'allies'), st('evade', 'self', 1))], [0, 1, 2, 3], { tempo: 2, evade: 1 }),
  kasha: foe('走るほど熱くなり、倒れても大きく爆ぜる。', [atk('業火の轍', sweep(12), litter('t_hinoko', 2)), atk('亡骸さらい', hit(27)), hex('死出の誘い', st('doom', 'all', 10))], [0, 1, 2], { ritual: 3, explode: 18 }),
  jorou: foe('糸で手札をふさぎ、子蜘蛛を放つ。', [hex('糸の舞', litter('t_ito', 2), { type: 'snare', value: 1 }), atk('毒針', hit(10, { hits: 3 })), hex('蠱惑', st('weak', 'all', 2), st('seal', 'one', 2)), buff('子蜘蛛を放つ', { type: 'call', id: 'tsuchigumo', value: 1 }, guard(12))], [0, 1, 2, 3], { venom: 3 }),
  gedou: foe('攻撃札を重ねると斬り返し、仲間が倒れると狂う。戦の後まで残る呪いも撒く。', [atk('外道三連', hit(12, { hits: 3 })), hex('嘲笑', { type: 'afflict' }, st('vuln', 'all', 2)), atk('首狩り', hit(35)), def('血に酔う', st('power', 'self', 2), guard(12))], [0, 1, 2, 3], { counter: 12, avenge: 6 }),
  // --- the four nations' soldiers: recruits first, then specialists, elites, and those of legend ---
  c_monjin: foe('若い門人。素振りの後は少し重くなる。', [atk('打ち込み', hit(15)), buff('素振り', grow(2))], [0, 1, 0]),
  c_aka: foe('手堅い赤ノ国の武士。', [atk('赤備えの突き', hit(18)), def('構え', guard(8))], [0, 0, 1]),
  c_genin: foe('一度だけ身をかわす若い忍び。', [atk('手裏剣', hit(6, { hits: 2 })), def('身を隠す', guard(8))], [0, 0, 1], { evade: 1 }),
  c_ao: foe('仲間を守る青ノ国の武士。', [def('水際の守り', guard(6, 'allies')), atk('槍の一突き', hit(15))], [1, 0, 1]),
  c_deshi: foe('覚えたての呪いを使う。', [atk('式打ち', hit(12)), hex('手習いの呪', st('weak', 'one', 1))], [0, 1, 0]),
  c_ki: foe('加護で傷を癒やす黄ノ国の武士。', [atk('金の一振り', hit(16)), buff('加護', heal(5))], [0, 0, 1]),
  c_teppou: foe('弾を込め、次の番に防壁を貫いて撃つ。', [def('弾込め', guard(4)), big(atk('狙い撃ち', hit(21, { pierce: true })))], [0, 1]),
  c_kuro: foe('竹束で仲間を守る黒ノ国の武士。', [atk('銃床打ち', hit(15)), def('竹束', guard(7, 'allies'))], [0, 1, 0]),
  aka_batto: foe('柄に手をかけた次の番、倍の一太刀が来る。', [def('柄に手をかける', guard(7), st('focus', 'self', 1)), atk('抜刀', hit(18))], [0, 1]),
  aka_yari: foe('鬨の声で隊列ごと強くなる。', [atk('突撃', hit(13, { hits: 2 })), buff('鬨の声', grow(3, 'allies'))], [1, 0, 0], { pack: 1 }),
  aka_kengou: foe('攻撃札を3枚重ねると斬り返す達人。', [atk('袈裟斬り', hit(24)), atk('返す刀', hit(12, { hits: 2 })), def('正眼', guard(11), st('riposte', 'self', 5))], [0, 2, 1], { counter: 8 }),
  aka_hatamoto: foe('この者が立つ限り、仲間の傷は半分になる。', [def('主君の盾', guard(11, 'allies')), atk('大薙刀', sweep(12)), buff('檄', st('power', 'allies', 1))], [1, 0, 2], { guardian: 1 }),
  aka_kensei: foe('防壁を貫く太刀と、鋭い斬り返し。', [atk('無明剣', hit(30, { pierce: true })), atk('乱れ桜', sweep(8, { hits: 2 })), buff('無念無想', st('focus', 'self', 1), guard(12))], [1, 2, 0], { counter: 10, evade: 1 }),
  ao_chuunin: foe('毒と目くらまし。弱った者から狙う。', [hunt('毒苦無', hit(8, { hits: 2 }), st('poison', 'one', 3)), hex('目くらまし', litter('t_memai', 1), st('weak', 'one', 2)), def('霧隠れ', st('evade', 'self', 1), guard(6))], [0, 1, 2], { evade: 1 }),
  ao_wana: foe('撒き菱で全員を裂き、引く札を減らす。', [hex('撒き菱', st('bleed', 'all', 4)), hex('吊り罠', { type: 'snare', value: 1 }, st('vuln', 'one', 2)), atk('鎖鎌', hit(17))], [0, 2, 1]),
  ao_jounin: foe('札を盗み見て、次の番の札を重くする。', [atk('影手裏剣', hit(6, { hits: 4 })), hex('札を盗み見る', { type: 'tax', value: 2 }, st('evade', 'self', 1)), hunt('首筋', hit(26))], [1, 0, 2], { evade: 1, cutting: 2 }),
  ao_genjutsu: foe('手札を減らし、固有技を封じる。封印で黙らせよ。', [hex('幻の森', { type: 'snare', value: 1 }, litter('t_memai', 2)), hex('影縛り', st('seal', 'one', 2), st('weak', 'all', 1)), atk('幻刃', hit(20))], [0, 2, 1], { evade: 1 }),
  ao_kage: foe('6枚目の札から見切られる。闇は山札まで奪う。', [atk('影の連撃', hit(8, { hits: 4 })), hex('闇を張る', { type: 'tax', value: 2 }, { type: 'scorch', value: 2 }), hunt('暗殺', hit(33))], [0, 1, 2], { evade: 2, tempo: 1 }),
  kagebunshin: foe('本物を隠すための影。一度は攻撃をかわす。', [atk('影の刃', hit(10)), hex('惑わす', litter('t_memai', 1))], [0, 1, 0], { evade: 1 }),
  ki_jufu: foe('死相を積み、霊力を抜く。', [hex('呪符を貼る', st('doom', 'one', 10)), atk('霊撃', hit(17)), hex('霊力封じ', { type: 'drainMana', value: 25 })], [0, 1, 2, 1]),
  ki_souhei: foe('結界と読経で仲間を支える。先に倒せ。', [def('結界', guard(9, 'allies')), atk('金剛杵', hit(18)), buff('読経', heal(8))], [0, 1, 2]),
  ki_onmyou: foe('障壁に守られ、倒れた仲間の代わりに式神を呼ぶ。', [buff('式を打つ', { type: 'call', id: 'shikigami', value: 1 }, guard(8, 'allies')), atk('五行の礫', hit(8, { hits: 3 })), hex('星の巡り', { type: 'tax', value: 1 }, { type: 'drainMana', value: 20 })], [1, 0, 2], { cap: 24 }),
  ki_juso: foe('七日の呪いは戦の後まで残る。真っ先に討て。', [hex('百の呪詛', st('doom', 'all', 7)), atk('怨みの手', hit(19), st('weak', 'one', 2)), hex('七日の呪い', { type: 'afflict' })], [0, 1, 0, 2], { manabite: 10 }),
  ki_shinshou: foe('神域の障壁が、一撃の傷を抑える。手数で崩せ。', [atk('神槍', hit(30)), def('神域', guard(14, 'allies')), atk('天罰', sweep(12), { type: 'drainMana', value: 20 })], [1, 0, 2], { cap: 26, resist: 1 }),
  shikigami: foe('紙の兵。放っておくと仲間を癒やす。', [atk('式の爪', hit(12)), buff('霊気を送る', heal(6))], [0, 1]),
  kuro_tetsu: foe('鉄の壁が積もり、仲間の傷を半分にする。貫くか、剥がせ。', [def('鉄の壁', guard(8, 'allies')), atk('鉄棒', hit(20))], [0, 1], { shell: 6, guardian: 1 }),
  kuro_oozutsu: foe('砲を据え、火薬を詰め、三合目に全員を撃つ。撃たせる前に崩せ。', [def('砲を据える', guard(10)), buff('火薬を詰める', grow(4), guard(5)), big(atk('大筒', sweep(21)))], [0, 1, 2]),
  kuro_jinrai: foe('立っているだけで毎合撃ってくる。', [atk('早合連射', hit(8, { hits: 3, pierce: true })), def('弾込め', guard(12), grow(2)), big(atk('一斉射', sweep(17)))], [0, 1, 2], { battery: 5 }),
  houshu: foe('弾を込めては撃つ。倒れると火薬が爆ぜる。', [atk('砲撃', sweep(8)), def('弾込め', guard(6))], [0, 1], { explode: 7 }),
  // --- the lords in their own castles: every one fights another way, and learns more as the campaign goes on ---
  enjou: { ...foe('同じ番に攻撃札を3枚使うたびに斬り返す。手数よりも、一撃の重さで攻めよ。', [atk('覇王の太刀', hit(22)), def('正眼の構え', guard(10), st('riposte', 'self', 6)), atk('紅蓮の薙ぎ', sweep(11)), big(atk('紅蓮一閃', hit(31)))], [0, 1, 2, 3], { counter: 6 }), phases: [
    { at: 75, stage: 2, name: '二刀・烈火', tip: '二刀に持ち替えた。気炎を上げるたびに重くなる。', enter: [st('focus', 'self', 1)], moves: [atk('烈火連斬', hit(9, { hits: 3 })), buff('気炎', grow(3), guard(8)), atk('十文字', sweep(7, { hits: 2 }))], pattern: [0, 1, 2], passive: { counter: 8 } },
    { at: 50, stage: 3, name: '修羅の構え', tip: '斬り返しがさらに鋭くなり、傷を与えて癒える。防壁で触れさせるな。', enter: [grow(3), st('riposte', 'self', 10)], moves: [atk('修羅斬り', hit(28, { drain: 40 })), hex('殺気', st('vuln', 'all', 2), { type: 'tax', value: 1 }), atk('秘剣・返し燕', hit(12, { hits: 3 }))], pattern: [1, 0, 2], passive: { counter: 12 } },
    { at: 25, stage: 4, name: '奥義・天下一刀', tip: '天を指した次の番、防壁を貫く倍の一太刀が来る。身かわし、気絶、弱体で外せ。', enter: [guard(30, 'self')], moves: [buff('天を指す', st('focus', 'self', 1), guard(12)), big(atk('天下一刀', hit(30, { pierce: true }))), atk('残光', sweep(15))], pattern: [0, 1, 2], passive: { ritual: 2 } }] },
  kaidou: { ...foe('霧に紛れて身をかわし、手札を乱す。軽い札で身かわしを剥がせ。', [hunt('蒼龍牙', hit(20)), hex('霧を呼ぶ', st('evade', 'self', 1), litter('t_memai', 1)), atk('手裏剣の雨', hit(5, { hits: 4 })), hex('足止め', { type: 'snare', value: 1 }, st('weak', 'all', 1))], [0, 1, 2, 3], { evade: 1 }), phases: [
    { at: 75, stage: 2, name: '影分身の術', tip: '倒した者の場所に影分身が立つ。影よりも本体を狙え。', enter: [{ type: 'call', id: 'kagebunshin', value: 2 }, st('evade', 'self', 2)], moves: [atk('分身連撃', hit(7, { hits: 4 })), hex('影分身', { type: 'call', id: 'kagebunshin', value: 2 }, guard(8, 'allies')), hunt('死角', hit(25))], pattern: [0, 2, 1] },
    { at: 50, stage: 3, name: '無明の霧', tip: '次の番の札が重くなり、6枚目の札から見切られる。札を絞って戦え。', enter: [st('evade', 'self', 2), litter('t_memai', 3)], moves: [hex('無明', { type: 'tax', value: 3 }, { type: 'snare', value: 1 }), atk('毒龍', hit(19), st('poison', 'all', 4)), hunt('影縫い', hit(22), st('seal', 'one', 2))], pattern: [0, 1, 2], passive: { tempo: 1 } },
    { at: 25, stage: 4, name: '蒼龍・終の影', tip: '山札を奪い、影と共に襲う。長引かせるな。', enter: [{ type: 'call', id: 'kagebunshin', value: 2 }, st('evade', 'allies', 1)], moves: [atk('終の影', { type: 'damage', target: 'random', value: 7, hits: 7 }), hex('札隠し', { type: 'scorch', value: 4 }, { type: 'tax', value: 2 }), hunt('絶影', hit(34))], pattern: [0, 1, 2], passive: { cutting: 3 } }] },
  kinjou: { ...foe('結界を張り、死相を刻む。死相が残りHPに届く前に決めよ。', [def('黄金の結界', guard(11, 'allies')), atk('金獅子咆哮', sweep(12)), hex('呪言', st('doom', 'one', 14), st('weak', 'all', 1)), atk('雷槌', hit(26))], [0, 1, 2, 3]), phases: [
    { at: 75, stage: 2, name: '式神の陣', tip: '倒した者の場所に式神が立つ。障壁が一撃の傷を抑える。手数で崩せ。', enter: [{ type: 'call', id: 'shikigami', value: 2 }, guard(10, 'allies')], moves: [atk('五行の礫', { type: 'damage', target: 'random', value: 9, hits: 5 }), buff('式を打つ', { type: 'call', id: 'shikigami', value: 2 }, heal(7), grow(2)), hex('霊脈封じ', { type: 'drainMana', value: 40 }, st('doom', 'all', 9))], pattern: [0, 2, 1], passive: { cap: 30 } },
    { at: 50, stage: 3, name: '呪詛開帳', tip: '戦の後まで残る呪いが束に入った。傷を負うたびに霊力も奪われる。', enter: [{ type: 'afflict' }, st('doom', 'all', 8)], moves: [atk('呪炎', sweep(13), litter('t_hinoko', 2)), hex('百の呪詛', st('doom', 'all', 9)), hex('祟りを招く', litter('t_tatari', 2), st('vuln', 'all', 1))], pattern: [0, 1, 2], passive: { manabite: 12 } },
    { at: 25, stage: 4, name: '金色の神域', tip: '障壁が最も厚くなった。小さな傷を重ねて押し切れ。', enter: [guard(24, 'self'), st('thorns', 'self', 4)], moves: [atk('神罰', sweep(19)), def('神域', guard(15, 'allies'), heal(12)), hex('天地封じ', st('seal', 'all', 1), { type: 'drainMana', value: 50 })], pattern: [0, 1, 2], passive: { cap: 22 } }] },
  tenzen: { ...foe('毎合、砲列が全員を撃つ。火薬を詰めた後の弾は、防壁を貫く。', [def('弾込め', guard(10)), atk('釣瓶撃ち', hit(8, { hits: 3 })), buff('火薬を詰める', grow(3), guard(6)), big(atk('狙い撃ち', hit(27, { pierce: true })))], [0, 1, 2, 3], { battery: 3 }), phases: [
    { at: 75, stage: 2, name: '三段の備え', tip: '倒した者の場所に砲手が付く。砲手は倒れると爆ぜる。', enter: [{ type: 'call', id: 'houshu', value: 2 }, guard(10, 'allies')], moves: [big(atk('一斉射', sweep(7, { hits: 2 }))), def('楯列', guard(11, 'allies')), buff('砲手を補う', { type: 'call', id: 'houshu', value: 2 }, grow(2))], pattern: [0, 1, 2], passive: { battery: 5 } },
    { at: 50, stage: 3, name: '大筒・国崩し', tip: '大筒を据えた次の番、全員に倍の砲撃が来る。鉄の防壁は積もり続ける。', enter: [guard(18, 'self')], moves: [buff('大筒を据える', st('focus', 'self', 1), guard(10)), big(atk('国崩し', sweep(15))), atk('焙烙投げ', hit(19), litter('t_hinoko', 2))], pattern: [0, 1, 2], passive: { battery: 6, shell: 6 } },
    { at: 25, stage: 4, name: '天元・全砲門', tip: 'すべての砲門が開いた。硝煙で札が重くなる前に決めよ。', enter: [{ type: 'call', id: 'houshu', value: 2 }, grow(3)], moves: [big(atk('全砲門', sweep(7, { hits: 3 }))), hex('硝煙', st('weak', 'all', 2), { type: 'tax', value: 1 }), big(atk('徹甲弾', hit(34, { pierce: true })))], pattern: [0, 1, 2], passive: { battery: 8 } }] },
  // --- the last battle ---
  tenma: { tip: '合を追うごとに力を増す。月影の兵がいる間は傷が半減する。', moves: [atk('神威', sweep(14)), hunt('裁きの光', hit(29)), hex('天の声', { type: 'drainMana', value: 30 }, litter('t_hinoko', 2))], pattern: [2, 1, 0], passive: { ritual: 1 } },
  tenhei_y: { tip: '仲間が倒れると激昂する。', moves: [atk('陽光の槍', hit(19)), buff('日輪の舞', st('power', 'allies', 2))], pattern: [0, 1, 0], passive: { avenge: 7 } },
  tenhei_i: { tip: 'この者が立つ限り、仲間の傷は半分になる。', moves: [def('月の帳', guard(12, 'allies')), atk('月光刃', hit(12), st('weak', 'one', 2))], pattern: [0, 1], passive: { guardian: 1 } },
};

// ---------- named warriors: a fighting style, sometimes with a trait of their own ----------
const style = (tip: string, moves: Move[], pattern: number[]): FoeDef => ({ tip, moves, pattern });
const STYLES = {
  fierce: style('気を溜めては大振りを放つ。溜めた番の次に備えよ。', [atk('打ち込み', hit(23)), buff('気を溜める', st('focus', 'self', 1), guard(5)), atk('大振り', hit(25))], [0, 1, 2]),
  commander: style('味方を鼓舞しながら斬り込む。', [atk('斬り込み', hit(23)), buff('号令', st('power', 'allies', 2), guard(6)), atk('薙ぎ払い', sweep(11))], [0, 1, 2]),
  wall: style('味方を守り、押し返す。', [def('守りの陣', guard(6, 'allies')), atk('押し返し', hit(22)), def('不動', guard(12))], [0, 1, 2]),
  shooter: style('番えた矢弾は防壁を貫く。', [atk('速射', hit(9, { hits: 2 })), def('狙いを定める', guard(6), st('focus', 'self', 1)), big(atk('貫き', hit(18, { pierce: true })))], [0, 1, 2]),
  shadow: style('弱った者を狙い、身をかわす。', [hunt('影の刃', hit(20)), def('影に溶ける', st('evade', 'self', 1), guard(5)), atk('二段斬り', hit(11, { hits: 2 }))], [0, 1, 2]),
  poison: style('じわじわと毒で蝕む。', [atk('毒の刃', hit(14), st('poison', 'one', 3)), hex('毒の粉', st('poison', 'all', 2)), hunt('とどめ', hit(23))], [0, 1, 2]),
  sage: style('霊力と札を乱してくる。封印がよく効く。', [hex('霊力を散らす', { type: 'drainMana', value: 25 }, st('weak', 'all', 1)), atk('術の礫', hit(18)), hex('惑わし', { type: 'snare', value: 1 }, st('vuln', 'one', 2))], [1, 0, 1, 2]),
  healer: style('仲間を癒やす。先に倒すか、癒やす間もなく攻めよ。', [atk('打ち払い', hit(16)), buff('癒やしの祈り', heal(11)), def('守りの祈り', guard(7, 'allies'))], [0, 1, 0, 2]),
  gunner: style('弾を込め、火薬を足し、防壁ごと撃ち抜く。', [atk('二連撃ち', hit(11, { hits: 2 })), def('早込め', guard(8), grow(2)), big(atk('狙い撃ち', hit(25, { pierce: true })))], [1, 0, 2]),
  cannoneer: style('砲を据えた次の番、全員を撃つ。据えた番に崩せ。', [def('砲を据える', guard(12), st('focus', 'self', 1)), big(atk('大筒', sweep(12))), atk('焙烙投げ', hit(17), st('vuln', 'one', 1))], [2, 0, 1]),
  sorcerer: style('死相を刻み、霊力を抜き、結界で身を守る。', [hex('呪言', st('doom', 'one', 10), st('weak', 'one', 1)), atk('術の礫', hit(9, { hits: 2 })), def('結界', guard(7, 'allies'), { type: 'drainMana', value: 20 })], [1, 0, 2]),
  rush: style('最初の突撃が最も重い。', [atk('突撃', hit(32)), atk('槍先', hit(18), st('vuln', 'one', 2)), def('馬首を返す', guard(10))], [0, 1, 2]),
  beast: style('牙と爪で次々に食いつく。', [atk('食らいつき', hit(11, { hits: 2, drain: 30 })), buff('咆哮', grow(3), st('weak', 'all', 1)), atk('体当たり', hit(25))], [0, 1, 2]),
  frost: style('気力を凍らせ、動きを鈍らせる。', [hex('凍てつく息', { type: 'chill', value: 1 }, st('weak', 'one', 2)), atk('氷柱', hit(20)), atk('吹雪', sweep(11))], [0, 1, 2]),
  dead: style('死相を刻み、命を吸う。', [hex('死の宣告', st('doom', 'one', 14)), atk('冥い刃', hit(20, { drain: 40 })), atk('亡者の手', sweep(9), st('bleed', 'all', 2))], [1, 0, 2]),
} satisfies Record<string, FoeDef>;
type Trait = [style: keyof typeof STYLES, passive?: FoeDef['passive'], tip?: string];
const NAMED: Record<string, Trait> = {
  akane: ['commander'], gondou: ['wall', { guardian: 1 }, '権藤が立つ限り、仲間の傷は半分になる。'], tsubame: ['fierce', { evade: 1 }, '一度だけ身をかわす。'], benimaru: ['rush'], hiiragi: ['commander', { counter: 5 }, '攻撃札を3枚重ねると斬り返す。'], rasetsu: ['beast', { avenge: 7 }, '仲間が倒れるほど狂う。'],
  shizuku: ['healer'], isogai: ['fierce'], shigure: ['shadow', { evade: 1 }], aomine_h: ['wall'], minamo: ['shooter'], suishaya: ['sage'],
  kohaku: ['sage'], raizan: ['fierce', { manabite: 8 }, '雷に触れるたび霊力を失う。'], tsubaki: ['sorcerer', { cutting: 1 }], kogane_t: ['rush'], inaho_m: ['healer'], gojuu_e: ['wall', { cap: 30 }, '五重の障壁が一撃の傷を抑える。'],
  hibiki: ['gunner', { explode: 10 }, '倒れると背負った火薬が爆ぜる。'], izayoi: ['shooter', { evade: 1 }, '闇に紛れ、一度だけ身をかわす。'], goroza: ['cannoneer'], chizuru: ['gunner', { ritual: 1 }, '調合が進むほど弾が重くなる。'],
  ishido: ['wall', { shell: 4 }, '砦の防壁が毎合積まれる。'], suzume: ['gunner'], danzou: ['commander', { battery: 3 }, '鉄砲組が毎合全員を撃つ。'],
  munechika: ['commander', { evade: 1 }, '一度だけ、必ず身をかわす。'], kurogane_d: ['fierce', { shell: 4 }, '毎合、鉄の防壁を積む。'], yubana: ['healer'], takimaru: ['beast'], tengu: ['sage', { evade: 1 }],
  shuten: ['beast', { ritual: 2 }, '酔うほどに強くなる。長引かせるな。'], kuzunoha: ['sage', { evade: 2 }, '二度まで化けて身をかわす。軽い攻撃で剥がせ。'], kodama: ['healer', { shell: 4 }, '樹皮の防壁が毎合厚くなる。'],
  mukuro_o: ['dead', { revive: 30 }, '一度倒しても起き上がる。'], sunagami: ['wall', { shell: 3 }, '砂の殻が毎合厚くなる。'], sabaku: ['shadow', { pack: 2 }, '仲間が多いほど強い。'], tsuji: ['shadow', { cutting: 2 }, '斬られるたび裂傷が残る。'],
  nagi: ['shooter'], ishikura_g: ['wall', { shell: 3 }, '石垣のような防壁が毎合積まれる。'], kawataro: ['sage'], okitsu: ['healer'], rikka: ['frost'], raiga: ['beast', { evade: 1 }],
  kogetsu: ['healer', { guardian: 1 }, '湖月が立つ限り、仲間の傷は半分になる。'], iwakura: ['wall', { shell: 3 }, '石の殻が毎合厚くなる。貫くか、剥がすこと。'], okimaru: ['dead', { venom: 1 }],
  r_musou: ['fierce', { avenge: 4 }], r_ayame: ['shadow', { evade: 1 }], r_daikoku: ['commander', { steal: 100 }, '斬られるたびに金を取られる。倒せば戻る。'],
  r_hanzou: ['shadow', { evade: 2 }, '二度まで必ず身をかわす。'], r_biwa: ['dead'], r_tetsu: ['cannoneer', { thorns: 3 }, '触れた者を傷つける具足。'],
};
/** Ordinary people of the player's kind, should they ever stand on the other side. */
const PLAIN: FoeDef = style('手堅く攻め、時に守る。', [atk('斬りつけ', hit(17)), def('守り', guard(12))], [0, 0, 1]);

const cache = new Map<string, FoeDef>();
export function foeOf(defId: string): FoeDef {
  let f = MOBS[defId] ?? cache.get(defId);
  if (!f) {
    const n = NAMED[defId];
    f = n ? { ...STYLES[n[0]], passive: n[1], tip: [n[2], STYLES[n[0]].tip].filter(Boolean).join('') } : PLAIN;
    cache.set(defId, f);
  }
  return f;
}
/** The same enemy in one of its later forms: other moves, other habits. */
const forms = new Map<string, FoeDef>();
export function foeIn(defId: string, phase: number): FoeDef {
  const f = foeOf(defId), p = phase ? f.phases?.[phase - 1] : undefined;
  if (!p) return f;
  const key = `${defId}/${phase}`;
  if (!forms.has(key)) forms.set(key, { ...f, tip: p.tip, moves: p.moves, pattern: p.pattern, passive: { ...foeIn(defId, phase - 1).passive, ...p.passive } });
  return forms.get(key)!;
}
export const NAMED_FOES = Object.keys(NAMED), MOB_FOES = Object.keys(MOBS);
