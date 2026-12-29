import type { CardDef, Cond, Effect, ItemDef, ItemKind, LeaderMod, LeaderSkill, PassiveId, Per, RelicDef, RelicPerk, RelicRarity, School, SiteFx, StatusId, WarriorDef, FoeDef } from '../engine/types';
import type { Part } from '../engine/battle';
import { CARDS } from './cards';
import { PROVISIONAL as P } from './config';
import { ITEMS } from './items';
import { RELICS } from './relics';
import { SHIKI } from './shiki';
import { WARRIORS } from './warriors';

export const STATUS_INFO: Record<StatusId, { name: string; short: string; desc: string; good: boolean }> = {
  power: { name: '攻勢', short: '攻', desc: '振るう一撃のダメージが1.3倍になる。大将なら札にも効く。番ごとに1減る', good: true },
  focus: { name: '心眼', short: '心', desc: '次の一撃のダメージが2倍になる。大将なら札にも効く', good: true },
  evade: { name: '身かわし', short: '躱', desc: '次に受ける攻撃を、数の分だけ必ずかわす', good: true },
  taunt: { name: '挑発', short: '挑', desc: '1人を狙う攻撃を、すべて自分が引き受ける', good: true },
  regen: { name: '癒し', short: '癒', desc: '自分の番の始めに数だけHPが回復し、1減る', good: true },
  thorns: { name: '棘', short: '棘', desc: '攻撃してきた相手に、数だけダメージを返す', good: true },
  riposte: { name: '反撃', short: '返', desc: '次の自分の番まで、攻撃してきた相手に、数だけダメージを返す', good: true },
  mist: { name: '霞', short: '霞', desc: '次の自分の番まで、受ける一撃のダメージがすべて1になる', good: true },
  weak: { name: '弱体', short: '弱', desc: '振るう一撃のダメージが0.75倍になる。大将なら札にも効く。番ごとに1減る', good: false },
  vuln: { name: '破れ', short: '破', desc: '受ける一撃のダメージが1.4倍になる。番ごとに1減る', good: false },
  bleed: { name: '裂傷', short: '裂', desc: '攻撃を受けるたび、数だけ余分に傷つく。敵の番の終わりに半減する', good: false },
  poison: { name: '毒', short: '毒', desc: '自分の番の始めに数だけダメージを受け、1減る', good: false },
  doom: { name: '死相', short: '死', desc: '自分の番の始めに、数が残りHP以上なら倒れる', good: false },
  trap: { name: '罠', short: '罠', desc: '攻撃しようとした時に、数だけダメージを受けて消える', good: false },
  confuse: { name: '惑い', short: '惑', desc: '次の攻撃が、自分の仲間へ向く。仲間がいなければ自分を傷つける', good: false },
  seal: { name: '封印', short: '封', desc: '固有技や特別な行動ができず、並の攻撃になる', good: false },
  stun: { name: '気絶', short: '眠', desc: '次の番に行動できない', good: false },
};
/** What a trait is called in one enemy: a furnace and a line of guns both fire at everybody each round, but not under one name. */
export const traitName = (foe: Pick<FoeDef, 'calls'>, k: PassiveId) => foe.calls?.[k] ?? PASSIVE_TEXT[k].name;
export const PASSIVE_TEXT: Record<PassiveId, { name: string; text: (n: number) => string }> = {
  steal: { name: '盗み', text: (n) => `傷を負わせるたび金${n}を盗む。倒せば取り返せる` },
  explode: { name: '爆発', text: (n) => `倒れると爆ぜて、味方全員に${n}ダメージ（防壁で防げる）` },
  revive: { name: '蘇り', text: (n) => `一度だけ、HP${n}%で起き上がる` },
  shun: { name: '嘲り', text: (n) => `攻撃でない札を使われるたび、一撃のダメージ+${n}` },
  shell: { name: '堅殻', text: (n) => `毎合、防壁${n}を積む。防壁は消えない` },
  guardian: { name: '盾役', text: () => '立っている間、仲間が受けるダメージは半分' },
  avenge: { name: '弔い', text: (n) => `仲間が倒れるたび、一撃のダメージ+${n}` },
  ritual: { name: '高ぶり', text: (n) => `毎合、一撃のダメージ+${n}` },
  pack: { name: '群れ', text: (n) => `ほかの仲間1体につき、一撃のダメージ+${n}` },
  thorns: { name: '棘', text: (n) => `攻撃してきた相手に${n}ダメージ` },
  evade: { name: '身かわし', text: (n) => `最初の${n}回の攻撃を必ずかわす` },
  venom: { name: '毒牙', text: (n) => `傷を負わせるたび、毒${n}` },
  cutting: { name: '鎌刃', text: (n) => `傷を負わせるたび、裂傷${n}` },
  counter: { name: '返し太刀', text: (n) => `同じ番に攻撃札3枚を使われるたび、大将へ${n}ダメージで斬り返す` },
  cap: { name: '障壁', text: (n) => `一撃で受けるダメージは${n}まで` },
  tempo: { name: '見切り', text: (n) => `同じ番の${P.tempoFrom + 1}枚目の札から、使われるたび一撃のダメージ+${n}` },
  regrow: { name: '再生', text: (n) => `毎合、HP${n}を取り戻す` },
  resist: { name: '霊格', text: () => '毒、裂傷、死相は半分しか効かない' },
  manabite: { name: '霊喰い', text: (n) => `傷を負わせるたび、霊力${n}を奪う` },
  clock: { name: '刻限', text: (n) => `札を${n}枚使われるたび、その番を終わらせ、一撃のダメージ+${P.clockGrow}。番が変わっても数え続ける` },
  beat: { name: '威圧', text: (n) => `札を使われるたび、味方全員に${n}ダメージ（防壁で防げる）` },
  dish: { name: '皿の水', text: (n) => `水がある間、攻撃から受けるダメージは半分。誰にも攻撃せずに番を終えるか、${n}以上の一撃を当てると水がこぼれ、一度動けず、破れ2を負う。水は戻らない` },
  kindle: { name: '延焼', text: (n) => `倒れると、すぐ隣の敵に${n}ダメージ` },
  loner: { name: '独りを嫌う', text: () => '仲間がいなくなると、次の番に去る。去った敵の経験と金は得られない' },
  bones: { name: '骨の山', text: (n) => `倒れると骨の山になり、${P.bonesRest}合たつとHP${n}%で起き上がる。起きるたび、戻るHPは半分になる。全員が骨の山になれば勝ち。倒した時の恵みは一度だけ` },
  swell: { name: '雪玉', text: (n) => `合ごとに雪玉を大きくし、三合目に全員を押し潰す。気絶や封印で止まり、倒せば雪玉も崩れる。${n}%の確率で、雪玉が一気に最大になる` },
  web: { name: '糸巻き', text: (n) => `毎合、手札で一番重い札から${n}枚を糸で巻く。巻かれた札は、攻撃札を使うたび1枚ほどける` },
  veil: { name: '顔なし', text: () => '次の手が見えない。ただし、手の順はいつも同じ' },
  heads: { name: '八つ首', text: (n) => `首は${n}つ。HPが${n}分の1減るたびに一つ落ち、噛みつく回数も一回減る。落ちた首は戻らない` },
  grip: { name: '骨の手', text: (n) => `味方を${n}人まで握る。握られた者は固有技を使えず、握り潰しを受け続ける。気力${P.gripCost}で一人を振りほどける。身かわしで避けられる` },
  march: { name: '嫁入りの行列', text: (n) => `手を出さなければ、${n}合のあいだ誰も攻めてこない。1合過ぎるごとに尾が${P.marchTails}本増え、その分だけ狐火も増える。誰か一人でも傷つけるか、状態を与えれば、行列は破れて襲ってくる` },
  battery: { name: '砲列', text: (n) => `毎合の始めに、味方全員へ${n}の砲撃（防壁で防げる）` },
};
/** What sort of person a warrior is, told by how they are dressed and what they carry. */
export type PersonKind = 'samurai' | 'gunner' | 'ninja' | 'robe' | 'yokai';
export const PERSON_KIND: Record<PersonKind, string> = { samurai: '武者', gunner: '砲手', ninja: '忍び', robe: '術者', yokai: '妖' };
export const personKind = (d: WarriorDef): PersonKind => (d.sprite.weapon === 'gun' ? 'gunner' : d.sprite.body === 'samurai' || d.sprite.body === 'ninja' || d.sprite.body === 'robe' ? d.sprite.body : 'yokai');
export const SCHOOL: Record<School, string> = { sword: '剣術', ninja: '忍術', magic: '呪術', gun: '砲術', free: '無色', status: '状態札', curse: '呪い札' };
export const SCHOOL_NOTE: Record<School, string> = {
  sword: '赤ノ国の札。剣気をためて放つ、大将の血で力を買う、手数で刻む、反撃で返す、大技の一太刀に懸ける。',
  ninja: '青ノ国の札。毒で腐らせる、手裏剣を絶やさない、身をかわして討つ、罠にはめる、札を捨てて動く。',
  magic: '黄ノ国の札。式神を従える、死相を刻む、霊力を注ぐ、札を火にくべる、厄を招いて返す。',
  gun: '黒ノ国の札。弾を連ねて撃つ、火薬で一発を重くする、大筒を並べる、爆発で焼き払う、弾を抱えて守り抜く。',
  free: 'どの国でも使える札。旅商人の「無色」の棚、土地の逸話、初めて落とした城や名所で手に入る。',
  status: '戦の間だけ束に混ざる邪魔な札。敵が投げ込んでくる。戦が終われば消える。',
  curse: '戦が終わっても束に残る札。逸話の報いや、敵の呪いで増える。逸話か旅商人の引き取りで取り除ける。',
};
export const CARD_RARITY: Record<CardDef['rarity'], string> = { starter: '初期', common: '並', uncommon: '良', rare: '稀', legend: '極', curse: '呪い', status: '状態', token: '使い捨て' };
const WHO = { one: '敵1体', all: '敵全体', random: 'ランダムな敵', self: '自身', ally: '味方1人', allies: '味方全員', held: '握った者' };
const PER: Record<Per, string> = {
  hand: '手札の数', attacks: 'この番の攻撃札の数', block: '最も厚い防壁', missing: '大将の失ったHP', poison: '相手の毒', exhausted: '放棄した札の数', energy: '気力', mana: '霊力',
  kenki: '剣気', discarded: 'この番に捨てた札の数', cards: 'この番に使った札の数', shiki: '式神の数', junk: '状態札と呪い札の数', dice: '賽の目(1〜6)',
  ammo: '残りの弾の数', cannons: '据えた大筒の数', doom: '相手の死相', ills: '相手の悪い状態の種類', maxDoom: '最も深い死相', riposte: '最も高い反撃', evade: '味方の身かわしの合計',
};
const COND: Record<Cond, string> = {
  hurt: '大将のHPが半分以下なら', lowHand: 'ほかの手札が2枚以下なら', idle: '攻撃の構えでない敵には', evading: '味方に身かわしがあれば',
  halfHp: 'HPが半分以下の敵には', noAmmo: '弾が残っていなければ', guarded: '防壁のある敵には', wounded: '直前の敵の番に傷を負っていれば', spirit: '妖や天の者には',
};
const num = (n: number) => String(Math.round(n * 10) / 10);

/** Turns written numbers into the ones that hold right now, bonuses included. Left out, the text gives the plain values. */
export interface Real { dmg: (n: number) => number; st: (s: StatusId, n: number) => number; blk: (n: number) => number; heal: (n: number) => number }
export const PLAIN: Real = { dmg: (n) => n, st: (_, n) => n, blk: (n) => n, heal: (n) => n };
/** Text is generated from the data so a description can never disagree with the effect. `side` turns the wording around for enemies. */
export function describeEffect(e: Effect, real: Real = PLAIN, side: 'ally' | 'enemy' = 'ally', self = '自身'): string {
  const { dmg: scale, st, blk } = real;
  const who = (t: keyof typeof WHO) => (side === 'ally' ? (t === 'self' ? self : WHO[t]) : { one: '1人', all: '全員', random: '誰か1人', self: '自身', ally: '仲間1体', allies: '仲間全員', held: '握った者' }[t]);
  switch (e.type) {
    case 'damage': {
      const how = e.pierce ? '防壁を貫いて' : '', to = who(e.target);
      const spent = { energy: '気力をすべて使い、1につき', mana: '霊力をすべて使い、10につき', kenki: '剣気をすべて使い、1につき' }[e.per as string];
      let t = e.flurry === 'ammo' ? `弾1発につき1回、${to}に${scale(e.value)}ダメージ` : e.flurry ? `気力をすべて使い、1につき1回、${to}に${scale(e.value)}ダメージ`
        : spent ? `${spent}${to}に${num(e.value)}ダメージ`
        : e.per ? `${to}に${how}${side === 'enemy' && e.per === 'block' ? '自身の防壁' : PER[e.per]}${e.value === 1 ? 'と同じ' : `×${num(e.value)}`}ダメージ`
        : `${to}に${how}${e.flat ? e.value : scale(e.value)}ダメージ${e.each ? `を、${e.each === 'head' ? '首' : '尾'}の数だけ` : e.hits ? `を${e.hits}回` : ''}`;
      if (e.trip) t = `当たれば${to}の防壁をすべて散らし、${t}`;
      if (e.more) t += `。${PER[e.more].replace('の数', '')}1枚ごとに+1回`;
      if (e.splash) t += `。爆発で、ほかの敵にも${e.splash}ダメージ`;
      if (e.heft) t += `。火薬は${e.heft}倍に効く`;
      if (e.drain) t += `。与えた傷の${e.drain}%、${side === 'ally' ? self : '自身'}のHPを回復`;
      if (e.versus) t += `。${STATUS_INFO[e.versus].name}の相手には2倍`;
      if (e.first) t += '。攻撃札を使う前なら2倍';
      if (e.when) t += `。${COND[e.when]}2倍`;
      if (e.killEnergy) t += `。倒せば気力${e.killEnergy}を得る`;
      if (e.spare) t += '。倒しきらず、HP1を残す';
      return t;
    }
    case 'drawDamage': return `札を${e.draw}枚引き、敵1体に${scale(e.value)}ダメージ`;
    case 'block': return e.per === 'energy' ? `気力をすべて使い、1につき${who(e.target)}に防壁${e.value}` : e.per === 'mana' ? `霊力をすべて使い、10につき${who(e.target)}に防壁${e.value}`
      : `${who(e.target)}に${e.per ? `${PER[e.per]}${e.value === 1 ? '分' : `×${num(e.value)}`}の防壁` : `防壁${blk(e.value)}`}`;
    case 'heal': return `${who(e.target)}のHPを${real.heal(e.value)}回復`;
    case 'status': return `${who(e.target)}に${STATUS_INFO[e.status].name}${st(e.status, e.value)}${e.hits ? `を${e.hits}回` : ''}${e.stack ? `。すでに${STATUS_INFO[e.status].name}なら2倍` : ''}`;
    case 'draw': return e.upTo ? `手札が${e.value}枚になるまで札を引く` : `札を${e.value}枚引く`;
    case 'energy': return `気力${e.value}を得る`;
    case 'mana': return `霊力${e.value}を得る`;
    case 'junk': return '何も起きない';
    case 'stance': return MOD_TEXT[e.mod](e.value);
    case 'amplify': return `${who(e.target)}の${STATUS_INFO[e.status].name}を${e.times}倍にする`;
    case 'burst': return '敵全体の毒が、減らずにその場で効く';
    case 'spring': return '敵全体の罠を、その場で働かせる';
    case 'recall': return e.what === 'last' ? '捨札の一番上を手札に戻す' : '捨札にある、気力も霊力も要らない札をすべて手札に戻す';
    case 'cycle': return '手札をすべて捨て、同じ枚数を引く';
    case 'create': return `「${CARDS[e.id].name}」${e.value}枚を${e.to === 'draw' ? '山札に混ぜる' : e.to === 'discard' ? '捨札に混ぜる' : '手札に加える'}`;
    case 'fortify': return `${who(e.target)}の防壁を2倍にする`;
    case 'cleanse': return '味方全員の悪い状態をすべて消す';
    case 'strip': return `${who(e.target)}の防壁と良い状態を消す`;
    case 'transfer': return '味方全員の悪い状態を、すべて敵1体に移す';
    case 'load': return e.full ? '弾を持てるだけ込める' : `弾を${e.value}発込める`;
    case 'powder': return `火薬${e.value}を詰める`;
    case 'cannon': return `${e.turns > 1 ? `${e.turns}番後` : '次の番'}の始めに、敵全体へ${e.value}ダメージの大筒を据える`;
    case 'fire': return `据えた大筒を${e.value > 1 ? 'すべて' : '1門'}、今すぐ放つ${e.boost ? `。ダメージ+${e.boost}` : ''}`;
    case 'call': return `倒れた仲間の代わりに「${WARRIORS[e.id].name}」を${e.value}体呼ぶ`;
    case 'scorch': return `山札の上から${e.value}枚を、この戦の間使えなくする`;
    case 'tax': return `次の番に引く札のうち${e.value}枚の気力+1`;
    case 'kenki': return `剣気${e.value}を得る`;
    case 'kenkiDouble': return '剣気を2倍にする';
    case 'echo': return `次に使う${{ any: '札', attack: '攻撃札', skill: '攻撃でない札' }[e.what]}${e.value > 1 ? `${e.value}枚が、それぞれ` : 'が、'}2回働く`;
    case 'toss': return e.what === 'all' ? `手札をすべて捨て、同じ数の「${CARDS[e.turnInto!].name}」を得る` : `手札を${e.what === 'random' ? 'でたらめに' : ''}${e.value}枚捨てる`;
    case 'burn': return e.what === 'all' || e.what === 'junk' ? `手札${e.what === 'junk' ? 'の状態札と呪い札' : ''}をすべて放棄し、1枚につきランダムな敵に${e.sting}ダメージ` : `手札を${e.what === 'random' ? 'でたらめに' : ''}${e.value}枚放棄する`;
    case 'fetch': return e.top ? `山札の上${e.top}枚を見て、${e.value}枚を手札に加える${e.free ? '。この番は気力0で使える' : ''}` : e.from === 'draw' ? `山札から${e.attack ? '攻撃札' : '札'}を${e.value}枚選び、手札に加える${e.free ? '。この番は気力0で使える' : ''}` : `${e.from === 'discard' ? '捨札' : '放棄した札'}から${e.value}枚選び、手札に戻す${e.free ? '。この番は気力0で使える' : ''}`;
    case 'discover': return `${e.pool === 'own' ? '自国' : '他国'}の${e.only === 'attack' ? '攻撃札' : e.only === 'rare' ? '稀な札' : '札'}3枚から1枚選ぶ。この番は気力0で使える`;
    case 'gamble': return `札を${e.value}枚引く。引いた札は、この番だけ気力0で使える`;
    case 'copy': return `「鏡写し」以外の手札を1枚選び、写しを${e.value}枚作る`;
    case 'scry': return `山札の上${e.value}枚を見て、好きなだけ捨てる`;
    case 'summon': return e.kind === 'every' ? '火・水・風・闇の式をすべて呼ぶ' : e.kind === 'random' ? `式神をでたらめに${e.value}体呼ぶ` : `${SHIKI[e.kind].name}を${e.value > 1 ? `${e.value}体` : ''}呼ぶ`;
    case 'release': return e.value > 1 ? '式神をすべて解き放つ' : '最も古い式神を解き放つ';
    case 'next': return e.what === 'energy' ? `次の番の気力${sg(e.value)}` : e.what === 'draw' ? `次の番に引く札${sg(e.value)}枚` : e.what === 'mana' ? `次の番の霊力${sg(e.value)}` : `次の番の始めに、味方全員に防壁${e.value}`;
    case 'saveEnergy': return '残りの気力を、すべて次の番へ回す';
    case 'execute': return `残りHPが${e.value}以下なら討ち取る`;
    case 'gouge': return `敵1体の残りHPを${e.value}%削る（最大${P.gougeMax}）`;
    case 'spread': return '敵1体の毒を、ほかの敵全体にも移す';
    case 'cheapen': return `この番、手札の${e.attack ? '攻撃札' : '札すべて'}の気力-${e.value}`;
    case 'reshuffle': return '捨札をすべて山札に戻す';
    case 'freeTech': return e.uses ? `次に使う固有技${e.uses}回分の霊力が0になる` : '次に使う固有技の霊力が0になる';
    case 'vigor': return `この戦の間、${who(e.target)}の最大HP+${e.value}。HPも${e.value}増える`;
    case 'wane': return `この戦の間、${who(e.target)}の一撃のダメージ-${e.value}`;
    case 'freeCards': return e.value > 1 ? `気力のかかる札を、次の${e.value}枚まで気力0で使える` : '気力のかかる次の札を、気力0で使える';
    case 'hone': return `手札のダメージか防壁の札を1枚選び、この戦の間+${e.value}`;
    case 'awaken': return '手札を1枚選び、この戦の間、気力0で使えるようにする';
    case 'crit': return e.value >= P.critFull ? '会心の気を満たす。次の攻撃札のダメージが2倍になる' : `会心の気を${e.value}ためる`;
    case 'recapture': return 'この番の捕縛を、もう一度試せる';
    case 'swapLeader': return '味方1人を新しい大将にする';
    case 'gold': return `金${e.value}を得る`;
    case 'loseHp': return e.per ? `${PER[e.per]}だけ大将のHPが減る` : `${e.target === 'leader' ? '大将' : '味方全員'}のHPが${e.value}減る`;
    case 'loseEnergy': return `気力を${e.value}失う`;
    case 'litter': return `捨札に「${CARDS[e.id].name}」を${e.value}枚混ぜる`;
    case 'afflict': return '戦の後も残る呪い札を1枚、束に混ぜる（戦ごとに一度）';
    case 'drainMana': return `霊力を${e.value}奪う`;
    case 'chill': return `次の番の気力-${e.value}`;
    case 'snare': return `次の番に引く札-${e.value}枚`;
    case 'grow': return `${who(e.target)}の一撃のダメージ+${e.value}`;
    case 'swell': return '雪玉が一回り大きくなる';
    case 'grasp': return '空いた手で、味方を一人ずつ握る。握られた者は固有技を使えない';
    case 'web': return `次の番、手札をもう${e.value}枚、糸で巻く`;
    case 'flee': return '戦場から去る。去った敵の経験と金は得られない';
    case 'salve': return `この合に一撃で受けた傷の${e.value}%を、${side === 'ally' ? '味方全員' : 'こちらの全員'}が取り戻す`;
  }
}
export const describeEffects = (es: Effect[], real?: Real, side?: 'ally' | 'enemy') => es.map((e) => describeEffect(e, real, side)).join('。') || '—';

/** The whole text of a card. `bonus` is what this copy has gained during the battle. */
export function describeCard(c: CardDef, real: Real = PLAIN, bonus = 0): string {
  const e = bonus && 'value' in c.effect ? { ...c.effect, value: c.effect.value + bonus } as Effect : c.effect;
  const out: string[] = [];
  if (c.unplayable) out.push('使えない');
  else {
    const main = describeEffect(e, real, 'ally', '大将');
    // A rider on the same target reads as one sentence: 敵1体に6ダメージと毒4
    const same = c.plus && ['damage', 'block', 'status'].includes(e.type) && c.plus.type === 'status' && 'target' in e && c.plus.target === e.target && !main.includes('。') ? describeEffect(c.plus, real, 'ally', '大将') : null;
    if (same?.startsWith(`${WHO[(e as { target: keyof typeof WHO }).target]}に`)) out.push(`${main}と${same.slice(same.indexOf('に') + 1)}`);
    else { // of a stance that also does something at once, that comes first: said last it reads as if it came back every round. Not where the stance makes the room the rider fills
      const rider = c.plus ? [describeEffect(c.plus, real, 'ally', '大将')] : [];
      out.push(...(e.type === 'stance' && c.plus && !['stance', 'status'].includes(c.plus.type) && !['ammoMax', 'shikiSlots'].includes(e.mod) ? [...rider, main] : [main, ...rider]));
    }
  }
  if (c.ammo) out.unshift(c.ammo === 'all' ? '残りの弾をすべて撃つ' : `弾${c.ammo}発を使う`);
  const say = (x: Effect) => describeEffect(x, real, 'ally', '大将');
  if (c.grow) out.push(`使うたび、この戦の間+${c.grow}`);
  if (c.keepGrow) out.push(`手札に残すたび+${c.keepGrow}`);
  if (c.cheaper) out.push(`${PER[c.cheaper].replace('の数', '')}1枚ごとに気力-1`);
  if (c.onKill) out.push(c.onKill === 'back' ? '倒せば手札に戻る' : `倒せば${say(c.onKill)}`);
  if (c.onDiscard) out.push(`捨てられると、${say(c.onDiscard)}`);
  if (c.onBurn) out.push(`放棄されると、${say(c.onBurn)}`);
  if (c.onDraw) out.push(`引くと、${say(c.onDraw)}`);
  if (c.onEnd) out.push(`番の終わりに手札にあれば、${say(c.onEnd)}`);
  if (c.limit) out.push(`手札にある間、1つの番に使える札は${c.limit}枚まで`);
  if (c.toll) out.push(`手札にある間、札を使うたび大将のHPが${c.toll}減る`);
  if (c.tithe) out.push(`束にある限り、戦のたびに金${c.tithe}を失う`);
  if (c.bound) out.push('束から取り除けない');
  return out.join('。');
}
/** What a card does in a few letters, for the small cards of a hand on a phone: the main effect, then the rest. */
export function briefCard(c: CardDef, real: Real = PLAIN, bonus = 0): [string, string] {
  const { dmg: scale, st, blk } = real;
  const one = (e: Effect): string => {
    const all = 'target' in e && (e.target === 'all' || e.target === 'allies') ? '全' : '';
    const per = 'per' in e && e.per ? { energy: '×気力', mana: '×霊力', kenki: '×剣気', dice: '×賽' }[e.per as string] ?? '〜' : '';
    switch (e.type) {
      case 'damage': return per === '〜' ? `${all}攻〜` : `${all}${scale(e.value + bonus)}${per}${e.flurry === 'ammo' ? '×弾' : e.flurry ? '×気力' : e.hits ? `×${e.hits}${e.more ? '〜' : ''}` : ''}`;
      case 'drawDamage': return `${scale(e.value)}+引${e.draw}`;
      case 'block': return per ? `${all}防〜` : `${all}防${blk(e.value + bonus)}`;
      case 'heal': return `${all}癒${real.heal(e.value)}`;
      case 'status': return `${all}${STATUS_INFO[e.status].name}${st(e.status, e.value + bonus)}${e.hits ? `×${e.hits}` : ''}`;
      case 'draw': return e.upTo ? '引く' : `引${e.value}`;
      case 'energy': return `気力+${e.value}`;
      case 'mana': return `霊力+${e.value}`;
      case 'load': return e.full ? '全弾装填' : `弾+${e.value}`;
      case 'powder': return `火薬${e.value}`;
      case 'cannon': return `大筒${e.value}${e.turns > 1 ? '(2番後)' : ''}`;
      case 'fire': return '大筒を放つ';
      case 'kenki': return `剣気${e.value}`;
      case 'kenkiDouble': return '剣気×2';
      case 'create': return `${CARDS[e.id].name}${e.value}`;
      case 'stance': return '構え';
      case 'echo': return e.value > 1 ? `次の${e.value}枚が2回` : '次が2回';
      case 'toss': return e.what === 'all' ? '全部捨てる' : `捨${e.value}`;
      case 'burn': return e.what === 'junk' ? '厄を放棄' : e.what === 'all' ? '全部放棄' : `放棄${e.value}`;
      case 'fetch': return '札を選ぶ';
      case 'discover': return '1枚選ぶ';
      case 'gamble': return `引${e.value}`;
      case 'transfer': return '移す';
      case 'copy': return `写し${e.value}`;
      case 'scry': return `山札${e.value}枚`;
      case 'summon': return e.kind === 'every' ? '式神4体' : e.kind === 'random' ? `式神${e.value}` : `${SHIKI[e.kind].name}${e.value > 1 ? e.value : ''}`;
      case 'release': return e.value > 1 ? '全て解放' : '式を解放';
      case 'next': return `次番${{ energy: '気力', draw: '引', block: '防', mana: '霊' }[e.what]}${e.value > 0 ? '+' : ''}${e.value}`;
      case 'saveEnergy': return '気力を次へ';
      case 'execute': return `${e.value}以下討取`;
      case 'gouge': return `HP-${e.value}%`;
      case 'spread': return '毒を移す';
      case 'cheapen': return `気力-${e.value}`;
      case 'reshuffle': return '山に戻す';
      case 'freeTech': return '固有技霊0';
      case 'freeCards': return '次が気力0';
      case 'awaken': return '1枚気力0';
      case 'wane': return `一撃-${e.value}`;
      case 'recapture': return '再捕縛';
      case 'swapLeader': return '大将交代';
      case 'gold': return `金+${e.value}`;
      case 'amplify': return `${all}${STATUS_INFO[e.status].name}×${e.times}`;
      case 'burst': return '毒が効く';
      case 'spring': return '罠が働く';
      case 'recall': return '手札に戻す';
      case 'cycle': return '引き直し';
      case 'fortify': return '防壁×2';
      case 'cleanse': return '清める';
      case 'strip': return `${all}剥がす`;
      default: return '';
    }
  };
  if (c.unplayable) return ['使えない', ''];
  return [one(c.effect) || '—', c.plus ? one(c.plus) : ''];
}
/** The special words on a card, shown as tags with their meaning. */
export const cardTags = (c: CardDef): Array<[string, string]> => [
  ...(c.effect.type === 'stance' ? [['構え', '使うと、この戦の間ずっと続く。札は戦が終わるまで戻らない'] as [string, string]] : []),
  ...(c.ammo ? [[c.ammo === 'all' ? '全弾' : `弾${c.ammo}`, c.ammo === 'all' ? '残りの弾をすべて使う。1発もなければ使えない' : `使うと、弾を${c.ammo}発使う。足りなければ使えない`] as [string, string]] : []),
  ...(c.blood ? [[`HP${c.blood}`, `使うと、大将のHPが${c.blood}減る`] as [string, string]] : []),
  ...(c.gold ? [[`金${c.gold}`, `使うと、金${c.gold}を払う。敵国の本拠を落とすほど高くなる`] as [string, string]] : []),
  ...(c.first ? [['初手', '開戦時、必ず手札にある'] as [string, string]] : []),
  ...(c.keep ? [['保持', '番を終えても手札に残る'] as [string, string]] : []),
  ...(c.fleeting ? [['儚い', '番の終わりに手札にあれば、放棄される'] as [string, string]] : []),
  ...(c.rarity === 'token' ? [['消滅', '使うと消える。放棄には数えない'] as [string, string]] : []),
  ...(c.once && c.effect.type !== 'stance' ? [['放棄', '使うと、この戦の間は山札に戻らない'] as [string, string]] : []),
];
/** Words of the game that are neither statuses nor tags. */
export const WORDS: Array<[string, string]> = [
  ['防壁', '数だけダメージを防ぐ。次の自分の番の始めに消える'],
  ['一撃', '攻撃の1回分。「を3回」と書かれた札は一撃が3回で、上乗せも3回分つく'],
  ['剣気', '攻撃札の一撃のダメージが数だけ増える。すべて使う札で使うまで、戦の間ずっと残る'],
  ['弾', `弾を使う札に要る。黒ノ国は${P.startAmmo}発で戦を始め、番ごとに${P.ammoPerTurn}発ずつ込める。持てるのは${P.ammoMax}発まで`],
  ['火薬', '次に弾を使って攻撃する札の、一撃のダメージが数だけ増える。撃つと使い切る'],
  ['大筒', `据えておくと、決まった番の始めに自ら火を噴く。敵全体を撃ち、かわせないが、防壁で防げる。${P.cannonSlots}門まで据えられ、あふれると最も古い大筒が放たれる`],
  ['爆発', '狙った敵のほかの敵にも及ぶ。かわせないが、防壁で防げる'],
  ['会心', '会心をためる力（構えや特性、大将技、家宝）があると、攻撃札を使うたびにたまる。10たまると、次の攻撃札のダメージが2倍になる'],
  ['式神', `番の終わりに自ら働く。従えられるのは${P.shikiSlots}体まで。あふれると、最も古い者が解き放たれる`],
  ...Object.values(SHIKI).map((k): [string, string] => [k.name, k.text(k.turn, k.release)]),
  ['解き放つ', '式神を帰し、その場で一度だけ強く働かせる'],
  ['捨てる', '札の効果で手札を捨札に送ること。番の終わりに捨札になる札は数えない'],
  ['放棄', 'この戦の間は山札に戻らない'],
  ['道具', '札とは別に持ち歩き、自分の番のいつでも使える。気力も霊力も要らず、札を使った数にも入らない。使うとなくなる。道具のダメージは書かれた数のままで、かわされることもないが、防壁には防がれる'],
  ['大将のHP', '大将が倒れている間は、代わりの味方が払う'],
  ['状態札', '敵が投げ込む邪魔な札。戦が終われば消える'],
  ['呪い札', '戦が終わっても束に残る邪魔な札'],
];
/** Everything on these cards that may need explaining. */
export function termsOf(cards: CardDef[]): Array<[string, string]> {
  const out = new Map<string, string>();
  for (const c of cards) {
    for (const [t, why] of cardTags(c)) out.set(/^[H金弾]/.test(t) ? t.replace(/\d+/, '（数字）') : t, /^[H金弾]/.test(t) ? why.replace(/\d+/, '数字の分だけ') : why);
    const text = describeCard(c);
    for (const k of Object.keys(STATUS_INFO) as StatusId[]) if (text.includes(STATUS_INFO[k].name)) out.set(STATUS_INFO[k].name, STATUS_INFO[k].desc);
    for (const [t, why] of WORDS) if (t !== '防壁' && t !== '大将のHP' && !out.has(t) && text.includes(t)) out.set(t, why);
  }
  return [...out];
}

const sg = (n: number) => (n < 0 ? `-${-n}` : `+${n}`);
export const MOD_TEXT: Record<keyof LeaderSkill['mods'] & string, (n: number) => string> = {
  might: (n) => `攻撃札と固有技の一撃のダメージ${sg(n)}`,
  armor: (n) => `味方全員が受ける一撃のダメージ${sg(-n)}`,
  desperate: (n) => `大将のHPが半分以下の間、一撃のダメージ${sg(n)}`,
  techBonus: (n) => `固有技の一撃のダメージ${sg(n)}`,
  leaderTechBonus: (n) => `大将自身の固有技の一撃のダメージ${sg(n)}`,
  maxHpPct: (n) => `味方全員の最大HP${sg(n)}%`,
  startBlock: (n) => `開戦時、味方全員に防壁${n}`,
  turnBlock: (n) => `合ごとに、味方全員に防壁${n}`,
  turnHeal: (n) => `合ごとに、味方全員のHPを${n}回復`,
  blockBonus: (n) => `札と固有技で得る防壁${sg(n)}`,
  firstDraw: (n) => (n < 0 ? `最初の番に引く札${sg(n)}枚` : `最初の番に札を追加で${n}枚引く`),
  techCost: (n) => `固有技の霊力${sg(-n)}`,
  killMana: (n) => `敵を倒すたび霊力${n}を得る`,
  thorns: (n) => `攻撃を受けると相手に${n}ダメージ`,
  expPct: (n) => `獲得経験値${sg(n)}%`,
  openingPower: (n) => `開戦時、味方全員に攻勢${n}`,
  startPoison: (n) => `開戦時、味方全員が毒${n}を受ける`,
  startWeak: (n) => `開戦時、味方全員が弱体${n}を受ける`,
  startVuln: (n) => `開戦時、味方全員が破れ${n}を受ける`,
  startBleed: (n) => `開戦時、味方全員が裂傷${n}を受ける`,
  openingWeak: (n) => `開戦時、敵全員に弱体${n}`,
  openingVuln: (n) => `開戦時、敵全員に破れ${n}`,
  openingPoison: (n) => `開戦時、敵全員に毒${n}`,
  swordBonus: (n) => `剣術の札の一撃のダメージ${sg(n)}`,
  ninjaBonus: (n) => `忍術の札の一撃のダメージ${sg(n)}`,
  magicBonus: (n) => `呪術の札の一撃のダメージと死相${sg(n)}`,
  gunBonus: (n) => `砲術の札の一撃のダメージ${sg(n)}`,
  freeBonus: (n) => `無色の札の一撃のダメージ${sg(n)}`,
  bigBonus: (n) => `気力2以上の札の一撃のダメージ${sg(n)}`,
  firstAttack: (n) => `戦で最初に使う攻撃札の一撃のダメージ${sg(n)}`,
  fullManaBonus: (n) => `霊力が満ちている間、攻撃札の一撃のダメージ${sg(n)}`,
  illBonus: (n) => `悪い状態の敵に当てる一撃のダメージ${sg(n)}`,
  vulnBonus: (n) => `破れの敵に当てる一撃のダメージ${sg(n)}`,
  woundedMight: (n) => `HPが半分以下の味方1人につき、一撃のダメージ${sg(n)}`,
  critGauge: (n) => `攻撃札を使うたび、会心の気が${Math.min(n, P.critFull / 2)}たまる`,
  healBonus: (n) => `味方のHPが回復するたび、さらに${n}回復`,
  attackHeal: (n) => `攻撃札を使うたび、最も傷ついた味方のHPを${n}回復`,
  openerWeak: (n) => `合ごとに、最初の攻撃札を使うと、HPの最も多い敵に弱体${n}`,
  openerVuln: (n) => `合ごとに、最初の攻撃札を使うと、HPの最も多い敵に破れ${n}`,
  exhaustMana: (n) => `札を放棄するたび、霊力${n}を得る`,
  startStar: (n) => `開戦時、「手裏剣」${n}枚を得る`,
  startFocus: (n) => `開戦時、大将に心眼${n}`,
  mendTurn: (n) => `合ごとに、最も傷ついた味方のHPを${n}回復`,
  evadeDraw: (n) => `味方が攻撃をかわすたび、次の番に引く札${sg(n)}枚`,
  skillBlock: (n) => `攻撃でない札を使うたび、味方全員に防壁${n}`,
  skillMana: (n) => `攻撃でない札を使うたび、霊力${n}を得る`,
  skillCheap: (n) => `合ごとに、最初に使う攻撃でない札の気力${sg(-n)}`,
  bigCheap: (n) => `合ごとに、最初に使う気力2以上の札の気力${sg(-n)}`,
  bigBlock: (n) => `気力2以上の札を使うたび、味方全員に防壁${n}`,
  poisonKeep: () => '敵の毒が、番が過ぎても減らない',
  bleedKeep: () => '敵の裂傷が、番が過ぎても減らない',
  summonBlock: (n) => `式神を呼ぶたび、味方全員に防壁${n}`,
  manaStrike: (n) => `霊力5を使うたび、ランダムな敵に${n}ダメージ`,
  winGold: (n) => `戦に勝つたび、金${n}を得る`,
  selfBlock: (n) => `合ごとに、自身に防壁${n}`,
  selfArmor: (n) => `自身が受ける一撃のダメージ${sg(-n)}`,
  selfHeal: (n) => `合ごとに、自身のHPを${n}回復`,
  selfThorns: (n) => `自身が攻撃を受けると、相手に${n}ダメージ`,
  selfTaunt: (n) => `開戦時、自身に挑発${n}`,
  selfEvade: (n) => `開戦時、自身に身かわし${n}`,
  selfEvade3: (n) => `3合ごとに、自身に身かわし${n}`,
  keepBlockPct: (n) => (n >= 100 ? '防壁が、番が過ぎても消えない' : `合の始めに、防壁の${n}%が残る`),
  attackBlock: (n) => `攻撃札を使うたび、味方全員に防壁${n}`,
  comboEnergy: (n) => `同じ番に攻撃札3枚ごとに、気力${n}を得る`,
  kenkiTurn: (n) => `合ごとに、剣気${n}を得る`,
  kenkiHurt: (n) => `味方がHPを失うたび、剣気${n}を得る`,
  startKenki: (n) => `開戦時、剣気${n}を得る`,
  riposteTurn: (n) => `合ごとに、味方全員に反撃${n}`,
  bloodEnergy: (n) => `大将のHPを払う札を使うたび、気力${n}を得る`,
  attackPoison: (n) => `攻撃札が当たるたび、相手に毒${n}`,
  trapBonus: (n) => `仕掛ける罠${sg(n)}`,
  discardStrike: (n) => `札を捨てるたび、ランダムな敵に${n}ダメージ`,
  discardBlock: (n) => `札を捨てるたび、味方全員に防壁${n}`,
  evadeStrike: (n) => `味方が攻撃をかわすたび、相手に${n}ダメージ`,
  cardBlock: (n) => `札を使うたび、味方全員に防壁${n}`,
  cardPoison: (n) => `札を使うたび、ランダムな敵に毒${n}`,
  turnStar: (n) => `合ごとに、「手裏剣」${n}枚を得る`,
  turnEcho: (n) => `合ごとに、最初に使う${n > 1 ? `${n}枚の` : ''}札が2回働く`,
  poisonSpread: () => '毒の敵が倒れると、その毒が残りの敵全体に移る',
  shikiBonus: (n) => `式神の力${sg(n)}`,
  shikiSlots: (n) => `従えられる式神${sg(n)}体`,
  startShiki: (n) => `開戦時、式神をでたらめに${n}体呼ぶ`,
  turnShiki: (n) => `合ごとに、式神をでたらめに${n}体呼ぶ`,
  manaBlock: (n) => `霊力5を使うたび、味方全員に防壁${n}`,
  exhaustDraw: (n) => `札を放棄するたび、札を${n}枚引く`,
  junkStrike: (n) => `状態札か呪い札を引くたび、敵全体に${n}ダメージ`,
  techStrike: (n) => `固有技を使うたび、敵全体に${n}ダメージ`,
  doomSpread: (n) => `敵が死相で倒れるたび、残りの敵全体に死相${n}`,
  zeroBonus: (n) => `気力0の攻撃札の一撃のダメージ${sg(n)}`,
  poisonBonus: (n) => `札・固有技・道具で与える毒${sg(n)}`,
  bleedBonus: (n) => `与える裂傷${sg(n)}`,
  doomBonus: (n) => `与える死相${sg(n)}`,
  attackBleed: (n) => `攻撃札が当たるたび、相手に裂傷${n}`,
  combo3Block: (n) => `同じ番に攻撃札3枚ごとに、味方全員に防壁${n}`,
  combo3Strike: (n) => `同じ番に攻撃札3枚ごとに、敵全体に${n}ダメージ`,
  combo3Draw: (n) => `同じ番に攻撃札3枚ごとに、札を${n}枚引く`,
  tenthEnergy: (n) => `札を10枚使うごとに、気力${n}を得る（番ごとに一度）`,
  noAttackEnergy: (n) => `攻撃札を使わずに番を終えると、次の番の気力${sg(n)}`,
  emptyDraw: (n) => `番ごとに一度、手札がなくなると札を${n}枚引く`,
  shuffleBlock: (n) => `番ごとに一度、山札を切り直すと味方全員に防壁${n}`,
  shuffleEnergy: (n) => `番ごとに一度、山札を切り直すと気力${n}を得る`,
  exhaustBlock: (n) => `札を放棄するたび、味方全員に防壁${n}`,
  exhaustStrike: (n) => `札を放棄するたび、敵全体に${n}ダメージ`,
  techBlock: (n) => `固有技を使うたび、味方全員に防壁${n}`,
  techDraw: (n) => `固有技を使うたび、札を${n}枚引く`,
  techEnergy: (n) => `固有技を使うたび、気力${n}を得る`,
  killEnergy: (n) => `敵を倒すたび、気力${n}を得る`,
  killDraw: (n) => `敵を倒すたび、札を${n}枚引く`,
  killHeal: (n) => `敵を倒すたび、味方全員のHPを${n}回復`,
  startEnergy: (n) => `最初の番の気力${sg(n)}`,
  startEvade: (n) => `開戦時、味方全員に身かわし${n}`,
  thirdBlock: (n) => `3合目の始めに、味方全員に防壁${n}`,
  turnEnergy: (n) => `合ごとの気力${sg(n)}`,
  turnDraw: (n) => `合ごとに引く札${sg(n)}枚`,
  manaRegen: (n) => `合ごとの霊力の回復${sg(n)}`,
  turnPoison: (n) => `合ごとに、敵全体に毒${n}`,
  turnDoom: (n) => `合ごとに、敵全体に死相${n}`,
  keepHand: () => '番を終えても手札が残る（邪魔な札は除く）',
  openingBleed: (n) => `開戦時、敵全員に裂傷${n}`,
  openingDoom: (n) => `開戦時、敵全員に死相${n}`,
  openingSeal: (n) => `開戦時、敵全員に封印${n}`,
  startAmmo: (n) => `開戦時、弾を${n}発込める`,
  ammoMax: (n) => `持てる弾${sg(n)}発`,
  loadTurn: (n) => `合ごとに、弾を${n}発込める`,
  loadBlock: (n) => `弾を込めるたび、味方全員に防壁${n}`,
  emptyLoad: (n) => `番ごとに一度、弾を撃ち尽くすと弾を${n}発込める`,
  shotStrike: (n) => `弾を1発使うたび、ランダムな敵に${n}ダメージ`,
  volley: (n) => `弾を3発使うごとに、敵全体に${n}ダメージ`,
  cannonBonus: (n) => `据えた大筒のダメージ${sg(n)}`,
  splashBonus: (n) => `札の爆発のダメージ${sg(n)}`,
  powderTurn: (n) => `合ごとに、火薬${n}を詰める`,
  gunThrough: () => '弾で倒した一撃の余りが、最もHPの多い敵に当たる',
  gunPierce: () => '弾を使う札が、防壁を貫く',
  startCannon: (n) => `開戦時、次の番に敵全体へ${n}ダメージを放つ大筒を据える`,
  killAmmo: (n) => `敵を倒すたび、弾を${n}発込める`,
  barrage: (n) => `合の始めに、敵全体へ${n}の砲撃`,
  secondWind: (n) => `戦ごとに${n}回、倒れる味方がHP1で踏みとどまる`,
  startWound: (n) => `開戦時、山札に「${CARDS.t_kizu.name}」が${n}枚混ざる`,
  winHealPct: (n) => `戦に勝つと、出陣した味方のHPが${n}%回復`,
  itemDraw: (n) => `道具を使うたび、札を${n}枚引く`,
  kenkiKeep: (n) => `剣気をすべて使っても、${n >= 100 ? 'そのまま' : `${n}%が`}残る`,
  kenkiGuard: (n) => `剣気を得るたび、味方全員に防壁${n}`,
  bloodStrike: (n) => `大将のHPを払う札を使うたび、敵全体に${n}ダメージ`,
  riposteDraw: (n) => `敵の一撃に反撃するたび、次の番に引く札${sg(n)}枚`,
  riposteKeep: () => '反撃が、番が過ぎても消えない',
  trapKeep: (n) => `罠が働いても、${n}%が残る`,
  turnTrap: (n) => `合ごとに、敵全体に罠${n}`,
  turnEvade: (n) => `合ごとに、大将に身かわし${n}`,
  junkBlock: (n) => `状態札か呪い札を引くたび、味方全員に防壁${n}`,
  junkFuel: (n) => `状態札と呪い札を気力0で使える。使うと放棄し、札を${n}枚引く`,
  turnJunk: (n) => `合ごとに、「${CARDS.t_tatari.name}」${n}枚が手札に加わる`,
  skillBurn: () => '「守」と「策」の札は気力0になり、使うと放棄される',
  exhaustCard: (n) => `札を放棄するたび、自国の札をでたらめに${n}枚得る`,
  gunSplash: (n) => `弾を使って1体を撃つと、爆発でほかの敵にも${n}ダメージ`,
};
/** Names for the parts of a sum; see `blow` in the engine. */
export const PART_NAME: Record<Part['key'] & string, string> = {
  might: '一撃の強化', armor: '相手の守り', desperate: '窮地の力', techBonus: '固有技の強化', leaderTechBonus: '大将の固有技', swordBonus: '剣術の強化', ninjaBonus: '忍術の強化', magicBonus: '呪術の強化', gunBonus: '砲術の強化', powder: '火薬', cap: '障壁', freeBonus: '無色の強化',
  zeroBonus: '気力0の札', bigBonus: '気力2以上の札', firstAttack: '戦の初太刀', fullManaBonus: '満ちた霊力', illBonus: '弱った相手', vulnBonus: '破れを突く', woundedMight: '手負いの意地', kenki: '剣気',
  fury: '長引いた戦', grow: '高ぶり', pack: '群れの力', power: '攻勢', weak: '弱体', focus: '心眼', crit: '会心', vuln: '破れ', guardian: '盾役', dish: '皿の水', level: 'レベル',
} as Record<Part['key'] & string, string>;
/** Lasting effects that enemies can use as well; all others act through cards and turns, which only the player has. */
const SHARED: LeaderMod[] = ['might', 'armor', 'desperate', 'techBonus', 'leaderTechBonus', 'maxHpPct', 'startBlock', 'turnBlock', 'turnHeal', 'keepBlockPct', 'thorns', 'startEvade', 'openingPower', 'openingWeak', 'openingVuln', 'openingPoison', 'openingBleed', 'openingDoom', 'openingSeal', 'techCost'];
export function describeLeader(s: Pick<LeaderSkill, 'mods'>, side: 'ally' | 'enemy' = 'ally'): string {
  const t = Object.entries(s.mods).filter(([k]) => side === 'ally' || SHARED.includes(k as LeaderMod)).map(([k, v]) => MOD_TEXT[k as keyof typeof MOD_TEXT](v as number));
  return t.length ? t.join('。') : '効果なし';
}

const PERK_TEXT: Record<RelicPerk, (n: number) => string> = {
  incomePct: (n) => `領地の収入${sg(n)}%`,
  salaryPct: (n) => `武将の俸禄${sg(-n)}%`,
  discountPct: (n) => `旅商人の値段-${n}%`,
  extraChoice: (n) => `戦の褒美で選べる札${sg(n)}枚`,
  restPct: (n) => `武将のHPの自然回復${sg(n)}%`,
  winGold: (n) => `戦に勝つたび金${n}を得る`,
  recruitPct: (n) => `募兵の費用-${n}%`,
  deathPct: (n) => (n >= 100 ? '倒れた武将が討死しなくなる' : `倒れた武将が討死する確率-${n}%`),
  removalFlat: () => '札の引き取り料が上がらなくなる',
  itemSlots: (n) => `持ち歩ける道具${sg(n)}つ`,
};
export function describeRelic(r: RelicDef): string {
  return [...(r.mods ? [describeLeader({ mods: r.mods })] : []), ...Object.entries(r.perks ?? {}).map(([k, v]) => PERK_TEXT[k as RelicPerk](v as number))].join('。');
}
export const RELIC_RARITY: Record<RelicRarity, string> = { common: '並', uncommon: '良', rare: '稀', shop: '商人の品', treasure: '天下の宝', unique: '秘宝', depth: '迷宮の宝' };
/** Consumable items: what kind of thing they are, how rare, and what they do. Built from the effects like the text of a card. */
export const ITEM_KIND: Record<ItemKind, string> = { mend: '薬', fire: '火器', ninja: '忍具', charm: '護符', war: '軍具', book: '書物', spirit: '霊薬' };
export function describeItem(x: ItemDef, real: Real = PLAIN): string {
  const out: string[] = [];
  let last = '';
  for (const e of x.effects) {
    const t = describeEffect(e, real, 'ally', '大将'), who = 'target' in e && ['damage', 'block', 'heal', 'status'].includes(e.type) ? `${WHO[e.target as keyof typeof WHO]}に` : '';
    // Two effects on the same target read as one sentence: 敵1体に14ダメージと裂傷6
    if (who && who === last && t.startsWith(who) && !out[out.length - 1].includes('。')) out[out.length - 1] += `と${t.slice(who.length)}`; else out.push(t);
    last = t.startsWith(who) ? who : '';
  }
  return out.join('。');
}
/** The words in an item's text that may need explaining. */
export function itemTerms(x: ItemDef): Array<[string, string]> {
  const text = describeItem(x), out: Array<[string, string]> = [];
  for (const k of Object.keys(STATUS_INFO) as StatusId[]) if (text.includes(STATUS_INFO[k].name)) out.push([STATUS_INFO[k].name, STATUS_INFO[k].desc]);
  for (const e of x.effects) if (e.type === 'create') out.push([CARDS[e.id].name, describeCard(CARDS[e.id])]);
  for (const [t, why] of WORDS) if (!['防壁', '大将のHP', '一撃'].includes(t) && !out.some(([k]) => k === t) && text.includes(t)) out.push([t, why]);
  return out;
}
const POOL = { any: '', rare: '稀な', free: '無色の' };
/** What a consequence means, in words. `money` turns a listed gold amount into the current one. */
/** `party`: told in a labyrinth, where `all` means those three and everything else whoever walks ahead. */
export function describeFx(x: SiteFx, money: (n: number) => number, party = false): { text: string; good: boolean } {
  const all = party ? '一行' : '武将全員', one = party ? '先頭の者' : '内政の者';
  switch (x.t) {
    case 'gold': return { text: `金${x.n < 0 ? '-' : '+'}${money(Math.abs(x.n)).toLocaleString('ja-JP')}`, good: x.n > 0 };
    case 'pick': return { text: `${POOL[x.pool]}札を3枚から1枚得る`, good: true };
    case 'gain': return x.id === 'curse' ? { text: '呪い札が1枚加わる', good: false } : { text: `${CARDS[x.id].school === 'curse' ? '呪い札' : '札'}「${CARDS[x.id].name}」が加わる`, good: CARDS[x.id].school !== 'curse' };
    case 'remove': return { text: '札を1枚取り除く', good: true };
    case 'swap': return { text: `札1枚を${POOL[x.pool]}別の札に変える`, good: true };
    case 'relic': return { text: RELICS[x.id] ? `家宝「${RELICS[x.id].name}」（${describeRelic(RELICS[x.id])}）` : `${x.id === 'rare' ? '稀な' : x.id === 'uncommon' ? '良い' : ''}家宝を1つ得る`, good: true };
    case 'item': return { text: ITEMS[x.id] ? `道具「${ITEMS[x.id].name}」（${describeItem(ITEMS[x.id])}）` : `${x.id === 'rare' ? '稀な' : x.id === 'uncommon' ? '良い' : ''}道具を1つ得る`, good: true };
    case 'exp': return { text: `${x.all ? all : one}に経験${x.n}`, good: true };
    case 'heal': return { text: `${x.all ? all : one}のHPが${x.pct}%回復`, good: true };
    case 'hurt': return { text: `${x.all ? all : one}のHPが${x.pct}%減る`, good: false };
    case 'offer': return { text: '道具を1つ差し出す', good: false };
    case 'lose': return { text: `道具を${x.n}つ失う`, good: false };
    case 'dungeon': return { text: '地下への道が開く', good: true };
    case 'join': return { text: `${WARRIORS[x.id].name}が仲間に加わる`, good: true };
    case 'omen': return { text: `次の${x.battles}戦「${x.name}」：${describeLeader({ mods: x.mods })}`, good: Object.values(x.mods).every((n) => n! > 0) };
    case 'fight': return { text: `戦い。勝てば${x.win.map((w) => describeFx(w, money).text).join('、')}${x.lose.length ? `。負ければ${x.lose.map((w) => describeFx(w, money).text).join('、')}` : ''}`, good: false };
  }
}

/** What a card is for, shown on its face by a symbol and a character. */
export type CardKind = 'attack' | 'guard' | 'art' | 'stance' | 'junk';
export const KIND: Record<CardKind, { char: string; name: string }> = { attack: { char: '攻', name: '攻撃' }, guard: { char: '守', name: '防御' }, art: { char: '策', name: '策' }, stance: { char: '構', name: '構え' }, junk: { char: '厄', name: '厄介' } };
export function cardKind(c: CardDef): CardKind {
  if (c.school === 'status' || c.school === 'curse') return 'junk';
  if (c.effect.type === 'stance') return 'stance';
  if (c.effect.type === 'damage' || c.effect.type === 'drawDamage') return 'attack'; // the same rule as isAttack in the engine
  return [c.effect, c.plus].some((e) => e?.type === 'block') ? 'guard' : 'art';
}
