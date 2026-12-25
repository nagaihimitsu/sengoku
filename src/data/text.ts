import type { CardDef, Cond, Effect, LeaderSkill, PassiveId, Per, RelicDef, RelicPerk, RelicRarity, School, SiteFx, StatusId } from '../engine/types';
import { CARDS } from './cards';
import { PROVISIONAL as P } from './config';
import { RELICS } from './relics';
import { SHIKI } from './shiki';
import { WARRIORS } from './warriors';

export const STATUS_INFO: Record<StatusId, { name: string; short: string; desc: string; good: boolean }> = {
  power: { name: '攻勢', short: '攻', desc: '与えるダメージが30%増える。番ごとに1減る', good: true },
  focus: { name: '心眼', short: '心', desc: '次に当てる一撃のダメージが2倍になる', good: true },
  evade: { name: '身かわし', short: '躱', desc: '次に受ける攻撃を、数の分だけ必ずかわす', good: true },
  taunt: { name: '挑発', short: '挑', desc: '1人を狙う攻撃を、すべて自分が引き受ける', good: true },
  regen: { name: '癒し', short: '癒', desc: '自分の番の始めに数だけHPが回復し、1減る', good: true },
  thorns: { name: '棘', short: '棘', desc: '攻撃してきた相手に、数だけダメージを返す', good: true },
  riposte: { name: '反撃', short: '返', desc: '次の自分の番まで、攻撃してきた相手に、数だけダメージを返す', good: true },
  mist: { name: '霞', short: '霞', desc: '次の自分の番まで、受ける一撃のダメージがすべて1になる', good: true },
  weak: { name: '弱体', short: '弱', desc: '与えるダメージが25%減る。番ごとに1減る', good: false },
  vuln: { name: '破れ', short: '破', desc: '受けるダメージが40%増える。番ごとに1減る', good: false },
  bleed: { name: '裂傷', short: '裂', desc: '攻撃を受けるたび、数だけ余分に傷つく。敵の番の終わりに半減する', good: false },
  poison: { name: '毒', short: '毒', desc: '自分の番の始めに数だけダメージを受け、1減る', good: false },
  doom: { name: '死相', short: '死', desc: '自分の番の始めに、数が残りHP以上なら倒れる', good: false },
  trap: { name: '罠', short: '罠', desc: '攻撃しようとした時に、数だけダメージを受けて消える', good: false },
  confuse: { name: '惑い', short: '惑', desc: '次の攻撃が、自分の仲間へ向く。仲間がいなければ自分を傷つける', good: false },
  seal: { name: '封印', short: '封', desc: '固有技や特別な行動ができず、並の攻撃になる', good: false },
  stun: { name: '気絶', short: '眠', desc: '次の番に行動できない', good: false },
};
export const PASSIVE_TEXT: Record<PassiveId, { name: string; text: (n: number) => string }> = {
  steal: { name: '盗み', text: (n) => `傷を負わせるたび金${n}を盗む。倒せば取り返せる` },
  explode: { name: '爆発', text: (n) => `倒れると、味方全員に${n}ダメージ` },
  revive: { name: '蘇り', text: (n) => `一度だけ、HP${n}%で起き上がる` },
  shun: { name: '嘲り', text: (n) => `攻撃でない札を使われるたび、攻撃+${n}%` },
  shell: { name: '堅殻', text: (n) => `毎合、防壁${n}を積む。防壁は消えない` },
  guardian: { name: '盾役', text: () => '立っている間、仲間が受けるダメージは半分' },
  avenge: { name: '弔い', text: (n) => `仲間が倒れるたび、攻撃+${n}%` },
  ritual: { name: '高ぶり', text: (n) => `毎合、攻撃+${n}%` },
  pack: { name: '群れ', text: (n) => `ほかの仲間1体につき、攻撃+${n}%` },
  thorns: { name: '棘', text: (n) => `攻撃してきた相手に${n}ダメージ` },
  evade: { name: '身かわし', text: (n) => `最初の${n}回の攻撃を必ずかわす` },
  venom: { name: '毒牙', text: (n) => `傷を負わせるたび、毒${n}` },
  cutting: { name: '鎌刃', text: (n) => `傷を負わせるたび、裂傷${n}` },
};
export const SCHOOL: Record<School, string> = { sword: '剣術', ninja: '忍術', magic: '呪術', free: '無色', status: '状態札', curse: '呪い札' };
export const SCHOOL_NOTE: Record<School, string> = {
  sword: '赤ノ国の札。剣気をためて一撃を重くする、連撃、裂傷、反撃、捨て身、大技。',
  ninja: '青ノ国の札。毒、手裏剣、身かわし、罠と惑わし、札を捨てて得る力、分身。',
  magic: '黄ノ国の札。式神、死相、霊力を力に変える術、放棄、厄を力に変える術。',
  free: 'どの国でも使える札。旅商人の「無色」の棚、土地の逸話、初めて落とした城や名所で手に入る。',
  status: '戦の間だけ束に混ざる邪魔な札。敵が投げ込んでくる。戦が終われば消える。',
  curse: '戦が終わっても束に残る札。逸話の報いや、敵の呪いで増える。逸話か旅商人の引き取りで取り除ける。',
};
export const CARD_RARITY: Record<CardDef['rarity'], string> = { starter: '初期', common: '並', uncommon: '良', rare: '稀', curse: '呪い', status: '状態', token: '使い捨て' };
const WHO = { one: '敵1体', all: '敵全体', random: 'ランダムな敵', self: '自身', ally: '味方1人', allies: '味方全員' };
const PER: Record<Per, string> = {
  hand: '手札の数', attacks: 'この番の攻撃札の数', block: '最も厚い防壁', missing: '大将の失ったHP', poison: '相手の毒', exhausted: '放棄した札の数', energy: '気力', mana: '霊力',
  kenki: '剣気', discarded: 'この番に捨てた札の数', cards: 'この番に使った札の数', shiki: '式神の数', junk: '状態札と呪い札の数', dice: '賽の目(1〜6)',
  doom: '相手の死相', ills: '相手の悪い状態の種類', maxDoom: '最も深い死相',
};
const COND: Record<Cond, string> = {
  hurt: '大将のHPが半分以下なら', lowHand: 'ほかの手札が2枚以下なら', idle: '攻撃の構えでない敵には', evading: '味方に身かわしがあれば', fullMana: '霊力が満ちていれば',
  halfHp: 'HPが半分以下の敵には', wounded: '直前の敵の番に傷を負っていれば',
};
const num = (n: number) => String(Math.round(n * 10) / 10);

type Scale = (n: number) => number;
type StatusScale = (s: StatusId, n: number) => number;
/** Text is generated from the data so a description can never disagree with the effect. `side` turns the wording around for enemies. */
export function describeEffect(e: Effect, scale: Scale = (n) => n, side: 'ally' | 'enemy' = 'ally', st: StatusScale = (_, n) => n): string {
  const who = (t: keyof typeof WHO) => (side === 'ally' ? WHO[t] : { one: '1人', all: '全員', random: '誰か1人', self: '自身', ally: '仲間1体', allies: '仲間全員' }[t]);
  switch (e.type) {
    case 'damage': {
      const how = e.pierce ? '防壁と防御を無視して' : '', to = who(e.target);
      const spent = { energy: '気力をすべて使い、1につき', mana: '霊力をすべて使い、10につき', kenki: '剣気をすべて使い、1につき' }[e.per as string];
      let t = e.flurry ? `気力をすべて使い、1につき1回、${to}に${scale(e.value)}ダメージ`
        : spent ? `${spent}${to}に${num(e.value)}ダメージ`
        : e.per ? `${to}に${how}${side === 'enemy' && e.per === 'block' ? '自身の防壁' : PER[e.per]}${e.value === 1 ? 'と同じ' : `×${num(e.value)}`}ダメージ`
        : `${to}に${how}${scale(e.value)}ダメージ${e.hits ? `を${e.hits}回` : ''}`;
      if (e.more) t += `。${PER[e.more].replace('の数', '')}1枚ごとに+1回`;
      if (e.drain) t += `。与えた${e.drain}%を回復`;
      if (e.versus) t += `。${STATUS_INFO[e.versus].name}の相手には2倍`;
      if (e.first) t += '。攻撃札を使う前なら2倍';
      if (e.when) t += `。${COND[e.when]}2倍`;
      if (e.killEnergy) t += `。倒せば気力${e.killEnergy}を得る`;
      if (e.spare) t += '。倒しきらず、HP1を残す';
      return t;
    }
    case 'drawDamage': return `札を${e.draw}枚引き、敵1体に${scale(e.value)}ダメージ`;
    case 'block': return e.per === 'energy' ? `気力をすべて使い、1につき${who(e.target)}に防壁${e.value}` : e.per === 'mana' ? `霊力をすべて使い、10につき${who(e.target)}に防壁${e.value}`
      : `${who(e.target)}に${e.per ? `${PER[e.per]}${e.value === 1 ? '分' : `×${num(e.value)}`}の防壁` : `防壁${e.value}`}`;
    case 'heal': return `${who(e.target)}のHPを${e.value}回復`;
    case 'status': return `${who(e.target)}に${STATUS_INFO[e.status].name}${st(e.status, e.value)}${e.hits ? `を${e.hits}回` : ''}${e.stack ? `。すでに${STATUS_INFO[e.status].name}なら2倍` : ''}`;
    case 'draw': return e.upTo ? `手札が${e.value}枚になるまで札を引く` : `札を${e.value}枚引く`;
    case 'energy': return `気力${e.value}を得る`;
    case 'mana': return `霊力${e.value}を得る`;
    case 'junk': return '何も起きない';
    case 'stance': return MOD_TEXT[e.mod](e.value);
    case 'amplify': return `${who(e.target)}の${STATUS_INFO[e.status].name}を${e.times}倍にする`;
    case 'burst': return '敵全体の毒が、減らずにその場で効く';
    case 'recall': return e.what === 'last' ? '捨札の一番上を手札に戻す' : '捨札の気力0の札を、すべて手札に戻す';
    case 'cycle': return '手札をすべて捨て、同じ枚数を引く';
    case 'create': return `「${CARDS[e.id].name}」${e.value}枚を${e.to === 'draw' ? '山札に混ぜる' : e.to === 'discard' ? '捨札に混ぜる' : '手札に加える'}`;
    case 'fortify': return `${who(e.target)}の防壁を2倍にする`;
    case 'cleanse': return '味方全員の悪い状態をすべて消す';
    case 'strip': return `${who(e.target)}の防壁と良い状態を消す`;
    case 'transfer': return '味方全員の悪い状態を、すべて敵1体に移す';
    case 'kenki': return `剣気${e.value}を得る`;
    case 'kenkiDouble': return '剣気を2倍にする';
    case 'echo': return `次に使う${{ any: '札', attack: '攻撃札', skill: '攻撃でない札' }[e.what]}が、2回働く`;
    case 'toss': return e.what === 'all' ? `手札をすべて捨て、同じ数の「${CARDS[e.turnInto!].name}」を得る` : `手札を${e.what === 'random' ? 'でたらめに' : ''}${e.value}枚捨てる`;
    case 'burn': return e.what === 'all' ? `手札をすべて放棄し、1枚につきランダムな敵に${scale(e.sting!)}ダメージ` : `手札を${e.what === 'random' ? 'でたらめに' : ''}${e.value}枚放棄する`;
    case 'fetch': return e.from === 'draw' ? `山札から${e.attack ? '攻撃札' : '札'}を${e.value}枚選び、手札に加える` : `${e.from === 'discard' ? '捨札' : '放棄した札'}から${e.value}枚選び、手札に戻す${e.free ? '。この番は気力0で使える' : ''}`;
    case 'discover': return `${e.pool === 'own' ? '自国' : '他国'}の札3枚から1枚選ぶ。この番は気力0で使える`;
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
    case 'freeTech': return '次に使う固有技の霊力が0になる';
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
    case 'grow': return `${who(e.target)}の攻撃+${e.value}%`;
    case 'flee': return '盗んだ金を持って逃げる';
  }
}
export const describeEffects = (es: Effect[], scale?: Scale, st?: StatusScale) => es.map((e) => describeEffect(e, scale, 'ally', st)).join('。') || '—';

/** The whole text of a card. `bonus` is what this copy has gained during the battle. */
export function describeCard(c: CardDef, scale: Scale = (n) => n, st: StatusScale = (_, n) => n, bonus = 0): string {
  const e = bonus && 'value' in c.effect ? { ...c.effect, value: c.effect.value + bonus } as Effect : c.effect;
  const out: string[] = [];
  if (c.unplayable) out.push('使えない');
  else {
    const main = describeEffect(e, scale, 'ally', st);
    // A rider on the same target reads as one sentence: 敵1体に6ダメージと毒4
    const same = c.plus && ['damage', 'block', 'status'].includes(e.type) && c.plus.type === 'status' && 'target' in e && c.plus.target === e.target && !main.includes('。') ? describeEffect(c.plus, scale, 'ally', st) : null;
    if (same?.startsWith(`${WHO[(e as { target: keyof typeof WHO }).target]}に`)) out.push(`${main}と${same.slice(same.indexOf('に') + 1)}`);
    else { out.push(main); if (c.plus) out.push(describeEffect(c.plus, scale, 'ally', st)); }
  }
  const say = (x: Effect) => describeEffect(x, scale, 'ally', st);
  if (c.grow) out.push(`使うたび、この戦の間+${c.grow}`);
  if (c.keepGrow) out.push(`手札に残すたび+${c.keepGrow}`);
  if (c.cheaper) out.push(`${PER[c.cheaper].replace('の数', '')}1枚ごとに気力-1`);
  if (c.onKill) out.push(c.onKill === 'back' ? '倒せば手札に戻る' : `倒せば${say(c.onKill)}`);
  if (c.onDiscard) out.push(`捨てられると、${say(c.onDiscard)}`);
  if (c.onDraw) out.push(`引くと、${say(c.onDraw)}`);
  if (c.onEnd) out.push(`番の終わりに手札にあれば、${say(c.onEnd)}`);
  if (c.limit) out.push(`手札にある間、1つの番に使える札は${c.limit}枚まで`);
  if (c.toll) out.push(`手札にある間、札を使うたび大将のHPが${c.toll}減る`);
  if (c.tithe) out.push(`束にある限り、戦のたびに金${c.tithe}を失う`);
  if (c.bound) out.push('束から取り除けない');
  return out.join('。');
}
/** What a card does in a few letters, for the small cards of a hand on a phone: the main effect, then the rest. */
export function briefCard(c: CardDef, scale: Scale = (n) => n, st: StatusScale = (_, n) => n, bonus = 0): [string, string] {
  const one = (e: Effect): string => {
    const all = 'target' in e && (e.target === 'all' || e.target === 'allies') ? '全' : '';
    const per = 'per' in e && e.per ? { energy: '×気力', mana: '×霊力', kenki: '×剣気', dice: '×賽' }[e.per as string] ?? '〜' : '';
    switch (e.type) {
      case 'damage': return per === '〜' ? `${all}攻〜` : `${all}${scale(e.value + bonus)}${per}${e.flurry ? '×気力' : e.hits ? `×${e.hits}${e.more ? '〜' : ''}` : ''}`;
      case 'drawDamage': return `${scale(e.value)}+引${e.draw}`;
      case 'block': return per ? `${all}防〜` : `${all}防${e.value + bonus}`;
      case 'heal': return `${all}癒${e.value}`;
      case 'status': return `${all}${STATUS_INFO[e.status].name}${st(e.status, e.value + bonus)}${e.hits ? `×${e.hits}` : ''}`;
      case 'draw': return e.upTo ? '引く' : `引${e.value}`;
      case 'energy': return `気力+${e.value}`;
      case 'mana': return `霊力+${e.value}`;
      case 'kenki': return `剣気${e.value}`;
      case 'kenkiDouble': return '剣気×2';
      case 'create': return `${CARDS[e.id].name}${e.value}`;
      case 'stance': return '構え';
      case 'echo': return '次が2回';
      case 'toss': return e.what === 'all' ? '全部捨てる' : `捨${e.value}`;
      case 'burn': return e.what === 'all' ? '全部放棄' : `放棄${e.value}`;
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
      case 'recapture': return '再捕縛';
      case 'swapLeader': return '大将交代';
      case 'gold': return `金+${e.value}`;
      case 'amplify': return `${all}${STATUS_INFO[e.status].name}×${e.times}`;
      case 'burst': return '毒が効く';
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
  ['剣気', '攻撃札の一撃ごとに、ダメージが数だけ増える。すべて使う札で使うまで、戦の間ずっと残る'],
  ['式神', `番の終わりに自ら働く。従えられるのは${P.shikiSlots}体まで。あふれると、最も古い者が解き放たれる`],
  ...Object.values(SHIKI).map((k): [string, string] => [k.name, k.text(k.turn, k.release)]),
  ['解き放つ', '式神を帰し、その場で一度だけ強く働かせる'],
  ['捨てる', '札の効果で手札を捨札に送ること。番の終わりに捨札になる札は数えない'],
  ['放棄', 'この戦の間は山札に戻らない'],
  ['大将のHP', '大将が倒れている間は、代わりの味方が払う'],
  ['状態札', '敵が投げ込む邪魔な札。戦が終われば消える'],
  ['呪い札', '戦が終わっても束に残る邪魔な札'],
];
/** Everything on these cards that may need explaining. */
export function termsOf(cards: CardDef[]): Array<[string, string]> {
  const out = new Map<string, string>();
  for (const c of cards) {
    for (const [t, why] of cardTags(c)) out.set(/^[H金]/.test(t) ? t.replace(/\d+/, '（数字）') : t, /^[H金]/.test(t) ? why.replace(/\d+/, '数字の分だけ') : why);
    const text = describeCard(c);
    for (const k of Object.keys(STATUS_INFO) as StatusId[]) if (text.includes(STATUS_INFO[k].name)) out.set(STATUS_INFO[k].name, STATUS_INFO[k].desc);
    for (const [t, why] of WORDS) if (t !== '防壁' && t !== '大将のHP' && !out.has(t) && text.includes(t)) out.set(t, why);
  }
  return [...out];
}

const sg = (n: number) => (n < 0 ? `-${-n}` : `+${n}`);
export const MOD_TEXT: Record<keyof LeaderSkill['mods'] & string, (n: number) => string> = {
  damagePct: (n) => `味方全員の与ダメージ${sg(n)}%`,
  guardPct: (n) => `味方全員の被ダメージ${sg(-n)}%`,
  maxHpPct: (n) => `味方全員の最大HP${sg(n)}%`,
  evasion: (n) => `味方全員の回避率${sg(n)}%`,
  crit: (n) => `味方全員の会心率${sg(n)}%`,
  startBlock: (n) => `開戦時、味方全員に防壁${n}`,
  turnBlock: (n) => `毎ターン、味方全員に防壁${n}`,
  turnHeal: (n) => `毎ターン、味方全員のHPを${n}回復`,
  firstDraw: (n) => `開戦時、札を追加で${n}枚引く`,
  techCostPct: (n) => `固有技の霊力消費${sg(-n)}%`,
  techPowerPct: (n) => `固有技の威力${sg(n)}%`,
  killMana: (n) => `敵を倒すたび霊力${n}を得る`,
  thorns: (n) => `攻撃を受けると相手に${n}ダメージ`,
  drainPct: (n) => `攻撃で与えたダメージの${n}%を回復`,
  expPct: (n) => `獲得経験値${sg(n)}%`,
  blockPct: (n) => `得られる防壁${sg(n)}%`,
  desperatePct: (n) => `大将のHPが半分以下の時、与ダメージ${sg(n)}%`,
  openingPower: (n) => `開戦時、味方全員に攻勢${n}`,
  openingWeak: (n) => `開戦時、敵全員に弱体${n}`,
  openingVuln: (n) => `開戦時、敵全員に破れ${n}`,
  openingPoison: (n) => `開戦時、敵全員に毒${n}`,
  keepBlockPct: (n) => `ターン開始時に防壁の${n}%が残る`,
  leaderDamagePct: (n) => `大将自身の固有技の威力${sg(n)}%`,
  swordPct: (n) => `剣術の札の威力${sg(n)}%`,
  ninjaPct: (n) => `忍術の札の威力${sg(n)}%`,
  magicPct: (n) => `呪術の札の威力と死相${sg(n)}%`,
  freePct: (n) => `無色の札の威力${sg(n)}%`,
  attackBlock: (n) => `攻撃札を使うたび、味方全員に防壁${n}`,
  comboEnergy: (n) => `同じ番に攻撃札3枚ごとに、気力${n}を得る`,
  kenkiTurn: (n) => `毎ターン、剣気${n}を得る`,
  kenkiHurt: (n) => `味方がHPを失うたび、剣気${n}を得る`,
  startKenki: (n) => `開戦時、剣気${n}を得る`,
  riposteTurn: (n) => `毎ターン、味方全員に反撃${n}`,
  bloodEnergy: (n) => `大将のHPを払う札を使うたび、気力${n}を得る`,
  attackPoison: (n) => `攻撃札が当たるたび、相手に毒${n}`,
  trapBonus: (n) => `仕掛ける罠${sg(n)}`,
  vulnPct: (n) => `破れの敵が受けるダメージが、さらに${n}%増える`,
  discardStrike: (n) => `札を捨てるたび、ランダムな敵に${n}ダメージ`,
  discardBlock: (n) => `札を捨てるたび、味方全員に防壁${n}`,
  evadeStrike: (n) => `味方が攻撃をかわすたび、相手に${n}ダメージ`,
  cardBlock: (n) => `札を使うたび、味方全員に防壁${n}`,
  cardPoison: (n) => `札を使うたび、ランダムな敵に毒${n}`,
  turnStar: (n) => `毎ターン、「手裏剣」${n}枚を得る`,
  turnEcho: (n) => `毎ターン、最初に使う${n > 1 ? `${n}枚の` : ''}札が2回働く`,
  poisonSpread: () => '毒の敵が倒れると、その毒が残りの敵全体に移る',
  shikiBonus: (n) => `式神の力${sg(n)}`,
  shikiSlots: (n) => `従えられる式神${sg(n)}体`,
  startShiki: (n) => `開戦時、式神をでたらめに${n}体呼ぶ`,
  turnShiki: (n) => `毎ターン、式神をでたらめに${n}体呼ぶ`,
  manaBlock: (n) => `霊力10を使うたび、味方全員に防壁${n}`,
  exhaustDraw: (n) => `札を放棄するたび、札を${n}枚引く`,
  junkStrike: (n) => `状態札か呪い札を引くたび、敵全体に${n}ダメージ`,
  techStrike: (n) => `固有技を使うたび、敵全体に${n}ダメージ`,
  doomSpread: (n) => `敵が死相で倒れるたび、残りの敵全体に死相${n}`,
  zeroBonus: (n) => `気力0の攻撃札のダメージ${sg(n)}`,
  bigCostPct: (n) => `気力2以上の攻撃札の威力${sg(n)}%`,
  firstAttackPct: (n) => `戦で最初に使う攻撃札の威力${sg(n)}%`,
  fullManaPct: (n) => `霊力が満ちている間、与ダメージ${sg(n)}%`,
  poisonBonus: (n) => `与える毒${sg(n)}`,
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
  techDraw: (n) => `番ごとに最初の固有技で、札を${n}枚引く`,
  techEnergy: (n) => `番ごとに最初の固有技で、気力${n}を得る`,
  killEnergy: (n) => `敵を倒すたび、気力${n}を得る`,
  killDraw: (n) => `敵を倒すたび、札を${n}枚引く`,
  killHeal: (n) => `敵を倒すたび、味方全員のHPを${n}回復`,
  startEnergy: (n) => `最初の番の気力${sg(n)}`,
  startEvade: (n) => `開戦時、味方全員に身かわし${n}`,
  thirdBlock: (n) => `3合目の始めに、味方全員に防壁${n}`,
  turnEnergy: (n) => `毎ターンの気力${sg(n)}`,
  turnDraw: (n) => `毎ターン引く札${sg(n)}枚`,
  manaRegen: (n) => `毎ターンの霊力の回復${sg(n)}`,
  turnPoison: (n) => `毎ターン、敵全体に毒${n}`,
  turnDoom: (n) => `毎ターン、敵全体に死相${n}`,
  keepHand: () => '番を終えても手札を捨てない',
  openingBleed: (n) => `開戦時、敵全員に裂傷${n}`,
  openingDoom: (n) => `開戦時、敵全員に死相${n}`,
  openingSeal: (n) => `開戦時、敵全員に封印${n}`,
  secondWind: (n) => `戦ごとに${n}回、倒れる味方がHP1で踏みとどまる`,
  startCurse: (n) => `開戦時、山札に「怨念」が${n}枚混ざる`,
  winHealPct: (n) => `戦に勝つと、出陣した味方のHPが${n}%回復`,
};
export function describeLeader(s: Pick<LeaderSkill, 'mods'>): string {
  const t = Object.entries(s.mods).map(([k, v]) => MOD_TEXT[k as keyof typeof MOD_TEXT](v as number));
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
};
export function describeRelic(r: RelicDef): string {
  return [...(r.mods ? [describeLeader({ mods: r.mods })] : []), ...Object.entries(r.perks ?? {}).map(([k, v]) => PERK_TEXT[k as RelicPerk](v as number))].join('。');
}
export const RELIC_RARITY: Record<RelicRarity, string> = { common: '並', uncommon: '良', rare: '稀', shop: '商人の品', treasure: '天下の宝', unique: '秘宝' };
const POOL = { any: '', rare: '稀な', free: '無色の' };
/** What a consequence means, in words. `money` turns a listed gold amount into the current one. */
export function describeFx(x: SiteFx, money: (n: number) => number): { text: string; good: boolean } {
  switch (x.t) {
    case 'gold': return { text: `金${x.n < 0 ? '-' : '+'}${money(Math.abs(x.n)).toLocaleString('ja-JP')}`, good: x.n > 0 };
    case 'pick': return { text: `${POOL[x.pool]}札を3枚から1枚得る`, good: true };
    case 'gain': return x.id === 'curse' ? { text: '呪い札が1枚加わる', good: false } : { text: `${CARDS[x.id].school === 'curse' ? '呪い札' : '札'}「${CARDS[x.id].name}」が加わる`, good: CARDS[x.id].school !== 'curse' };
    case 'remove': return { text: '札を1枚取り除く', good: true };
    case 'swap': return { text: `札1枚を${POOL[x.pool]}別の札に変える`, good: true };
    case 'relic': return { text: RELICS[x.id] ? `家宝「${RELICS[x.id].name}」（${describeRelic(RELICS[x.id])}）` : `${x.id === 'rare' ? '稀な' : x.id === 'uncommon' ? '良い' : ''}家宝を1つ得る`, good: true };
    case 'exp': return { text: `${x.all ? '武将全員' : '守将'}に経験${x.n}`, good: true };
    case 'heal': return { text: `${x.all ? '武将全員' : '守将'}のHPが${x.pct}%回復`, good: true };
    case 'hurt': return { text: `${x.all ? '武将全員' : '守将'}のHPが${x.pct}%減る`, good: false };
    case 'join': return { text: `${WARRIORS[x.id].name}が仲間に加わる`, good: true };
    case 'omen': return { text: `次の${x.battles}戦「${x.name}」：${describeLeader({ mods: x.mods })}`, good: Object.values(x.mods).every((n) => n! > 0) };
    case 'fight': return { text: `戦い。勝てば${x.win.map((w) => describeFx(w, money).text).join('、')}${x.lose.length ? `。負ければ${x.lose.map((w) => describeFx(w, money).text).join('、')}` : ''}`, good: false };
  }
}
