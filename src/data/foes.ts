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
  rush: style('最初の突撃が最も重い。', [atk('突撃', hit(32)), atk('槍先', hit(18), st('vuln', 'one', 2)), def('馬首を返す', guard(10))], [0, 1, 2]),
  beast: style('牙と爪で次々に食いつく。', [atk('食らいつき', hit(11, { hits: 2, drain: 30 })), buff('咆哮', grow(3), st('weak', 'all', 1)), atk('体当たり', hit(25))], [0, 1, 2]),
  frost: style('気力を凍らせ、動きを鈍らせる。', [hex('凍てつく息', { type: 'chill', value: 1 }, st('weak', 'one', 2)), atk('氷柱', hit(20)), atk('吹雪', sweep(11))], [0, 1, 2]),
  dead: style('死相を刻み、命を吸う。', [hex('死の宣告', st('doom', 'one', 14)), atk('冥い刃', hit(20, { drain: 40 })), atk('亡者の手', sweep(9), st('bleed', 'all', 2))], [1, 0, 2]),
} satisfies Record<string, FoeDef>;
type Trait = [style: keyof typeof STYLES, passive?: FoeDef['passive'], tip?: string];
const NAMED: Record<string, Trait> = {
  enjou: ['fierce'], akane: ['commander'], gondou: ['wall', { guardian: 1 }, '権藤が立つ限り、仲間の傷は半分になる。'], hibiki: ['shooter'], benimaru: ['rush'], hiiragi: ['sage'], rasetsu: ['beast', { avenge: 7 }, '仲間が倒れるほど狂う。'],
  kaidou: ['commander'], shizuku: ['healer'], isogai: ['fierce'], shigure: ['shadow', { evade: 1 }], aomine_h: ['wall'], minamo: ['shooter'], suishaya: ['sage'],
  kinjou: ['commander'], kohaku: ['sage'], raizan: ['fierce'], tsubaki: ['poison', { venom: 1 }], kogane_t: ['rush'], inaho_m: ['healer'], gojuu_e: ['wall'],
  munechika: ['commander', { evade: 1 }, '一度だけ、必ず身をかわす。'], kurogane_d: ['fierce', { shell: 4 }, '毎合、鉄の防壁を積む。'], yubana: ['healer'], takimaru: ['beast'], tengu: ['sage', { evade: 1 }],
  shuten: ['beast', { ritual: 2 }, '酔うほどに強くなる。長引かせるな。'], kuzunoha: ['sage', { evade: 2 }, '二度まで化けて身をかわす。軽い攻撃で剥がせ。'], kodama: ['healer', { shell: 4 }, '樹皮の防壁が毎合厚くなる。'],
  mukuro_o: ['dead', { revive: 30 }, '一度倒しても起き上がる。'], sunagami: ['wall', { shell: 3 }, '砂の殻が毎合厚くなる。'], sabaku: ['shadow', { pack: 2 }, '仲間が多いほど強い。'], tsuji: ['shadow', { cutting: 2 }, '斬られるたび裂傷が残る。'],
  nagi: ['shooter'], ishikura_g: ['wall', { shell: 3 }, '石垣のような防壁が毎合積まれる。'], kawataro: ['sage'], okitsu: ['healer'], rikka: ['frost'], raiga: ['beast', { evade: 1 }],
  kogetsu: ['healer', { guardian: 1 }, '湖月が立つ限り、仲間の傷は半分になる。'], iwakura: ['wall', { shell: 3 }, '石の殻が毎合厚くなる。貫くか、剥がすこと。'], okimaru: ['dead', { venom: 1 }],
  r_musou: ['fierce', { avenge: 4 }], r_ayame: ['shadow', { evade: 1 }], r_daikoku: ['commander', { steal: 100 }, '斬られるたびに金を取られる。倒せば戻る。'],
  r_hanzou: ['shadow', { evade: 2 }, '二度まで必ず身をかわす。'], r_biwa: ['dead'], r_tetsu: ['rush', { thorns: 3 }, '触れた者を傷つける具足。'],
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
export const NAMED_FOES = Object.keys(NAMED), MOB_FOES = Object.keys(MOBS);
