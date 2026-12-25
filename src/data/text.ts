import type { CardDef, Effect, LeaderSkill, PassiveId, Per, RelicDef, RelicPerk, RelicRarity, School, SiteFx, StatusId } from '../engine/types';
import { CARDS } from './cards';
import { RELICS } from './relics';
import { WARRIORS } from './warriors';

export const STATUS_INFO: Record<StatusId, { name: string; short: string; desc: string; good: boolean }> = {
  power: { name: '攻勢', short: '攻', desc: '与えるダメージが30%増える。番ごとに1減る', good: true },
  focus: { name: '心眼', short: '心', desc: '次に当てる一撃のダメージが2倍になる', good: true },
  evade: { name: '身かわし', short: '躱', desc: '次に受ける攻撃を、数の分だけ必ずかわす', good: true },
  taunt: { name: '挑発', short: '挑', desc: '1人を狙う攻撃を、すべて自分が引き受ける', good: true },
  regen: { name: '癒し', short: '癒', desc: '自分の番の始めに数だけHPが回復し、1減る', good: true },
  thorns: { name: '棘', short: '棘', desc: '攻撃してきた相手に、数だけダメージを返す', good: true },
  weak: { name: '弱体', short: '弱', desc: '与えるダメージが25%減る。番ごとに1減る', good: false },
  vuln: { name: '破れ', short: '破', desc: '受けるダメージが40%増える。番ごとに1減る', good: false },
  bleed: { name: '裂傷', short: '裂', desc: '攻撃を受けるたび、数だけ余分に傷つく。敵の番の終わりに半減する', good: false },
  poison: { name: '毒', short: '毒', desc: '自分の番の始めに数だけダメージを受け、1減る', good: false },
  doom: { name: '死相', short: '死', desc: '自分の番の始めに、数が残りHP以上なら倒れる', good: false },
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
export const SCHOOL: Record<School, string> = { sword: '剣術', ninja: '忍術', magic: '呪術', war: '合戦', tactics: '軍略', none: '厄' };
export const CARD_RARITY: Record<CardDef['rarity'], string> = { starter: '初期', common: '並', uncommon: '良', rare: '稀', curse: '呪い', token: '使い捨て' };
const WHO = { one: '敵1体', all: '敵全体', random: 'ランダムな敵', self: '自身', ally: '味方1人', allies: '味方全員' };
const PER: Record<Per, string> = {
  hand: '手札の数', attacks: 'この番の攻撃札の数', block: '最も厚い防壁', missing: '大将の失ったHP', poison: '相手の毒', exhausted: '放棄した札の数', energy: '気力', mana: '霊力',
};
const num = (n: number) => String(Math.round(n * 10) / 10);

/** Text is generated from the data so a description can never disagree with the effect. `side` turns the wording around for enemies. */
export function describeEffect(e: Effect, scale: (n: number) => number = (n) => n, side: 'ally' | 'enemy' = 'ally'): string {
  const who = (t: keyof typeof WHO) => (side === 'ally' ? WHO[t] : { one: '1人', all: '全員', random: '誰か1人', self: '自身', ally: '仲間1体', allies: '仲間全員' }[t]);
  switch (e.type) {
    case 'damage': {
      const how = e.pierce ? '防壁と防御を無視して' : '';
      let t = e.per === 'energy' ? `気力をすべて使い、1につき${who(e.target)}に${num(e.value)}ダメージ` : e.per === 'mana' ? `霊力をすべて使い、10につき${who(e.target)}に${num(e.value)}ダメージ`
        : e.per ? `${who(e.target)}に${how}${side === 'enemy' && e.per === 'block' ? '自身の防壁' : PER[e.per]}${e.value === 1 ? 'と同じ' : `×${num(e.value)}`}ダメージ`
        : `${who(e.target)}に${how}${scale(e.value)}ダメージ${e.hits ? `を${e.hits}回` : ''}`;
      if (e.drain) t += `。与えた${e.drain}%を回復`;
      if (e.versus) t += `。${STATUS_INFO[e.versus].name}の相手には2倍`;
      if (e.first) t += '。攻撃札を使う前なら2倍';
      if (e.killEnergy) t += `。倒せば気力${e.killEnergy}を得る`;
      return t;
    }
    case 'drawDamage': return `札を${e.draw}枚引き、敵1体に${scale(e.value)}ダメージ`;
    case 'block': return e.per === 'energy' ? `気力をすべて使い、1につき${who(e.target)}に防壁${e.value}` : `${who(e.target)}に防壁${e.value}${e.per ? `×${PER[e.per]}` : ''}`;
    case 'heal': return `${who(e.target)}のHPを${e.value}回復`;
    case 'status': return `${who(e.target)}に${STATUS_INFO[e.status].name}${e.value}`;
    case 'draw': return `札を${e.value}枚引く`;
    case 'energy': return `気力を${e.value}得る`;
    case 'curse': return `番の終わりに手札にあれば全員に${e.value}ダメージ`;
    case 'mana': return `霊力を${e.value}得る`;
    case 'junk': return '何も起きず手札をふさぐ';
    case 'stance': return MOD_TEXT[e.mod](e.value);
    case 'amplify': return `${who(e.target)}の${STATUS_INFO[e.status].name}を${e.times}倍にする`;
    case 'burst': return '敵全体の毒が、減らずにその場で効く';
    case 'recall': return e.what === 'last' ? '捨札の一番上を手札に戻す' : '捨札の気力0の札を、すべて手札に戻す';
    case 'cycle': return '手札をすべて捨て、同じ枚数を引く';
    case 'create': return `「${CARDS[e.id].name}」${e.value}枚を手札に加える`;
    case 'fortify': return `${who(e.target)}の防壁を2倍にする`;
    case 'cleanse': return '味方全員の悪い状態をすべて消す';
    case 'strip': return `${who(e.target)}の防壁と良い状態を消す`;
    case 'litter': return `捨札に「${CARDS[e.id].name}」を${e.value}枚混ぜる`;
    case 'drainMana': return `霊力を${e.value}奪う`;
    case 'chill': return `次の番の気力-${e.value}`;
    case 'snare': return `次の番に引く札-${e.value}枚`;
    case 'grow': return `${who(e.target)}の攻撃+${e.value}%`;
    case 'flee': return '盗んだ金を持って逃げる';
  }
}
export const describeEffects = (es: Effect[], scale?: (n: number) => number) => es.map((e) => describeEffect(e, scale)).join('。') || '—';
/** The special words on a card, shown as tags with their meaning. */
export const cardTags = (c: CardDef): Array<[string, string]> => [
  ...(c.effect.type === 'stance' ? [['構え', '使うと、この戦の間ずっと続く。札は戦が終わるまで戻らない'] as [string, string]] : []),
  ...(c.blood ? [[`HP${c.blood}`, `使うと、大将のHPが${c.blood}減る`] as [string, string]] : []),
  ...(c.first ? [['初手', '開戦時、必ず手札にある'] as [string, string]] : []),
  ...(c.keep ? [['保持', '番を終えても手札に残る'] as [string, string]] : []),
  ...(c.rarity === 'token' ? [['消滅', '使うと消える。放棄には数えない'] as [string, string]] : []),
  ...(c.once && c.effect.type !== 'stance' ? [['放棄', '使うと、この戦の間は山札に戻らない'] as [string, string]] : []),
];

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
  warPct: (n) => `合戦の札の威力${sg(n)}%`,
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
const POOL = { any: '', rare: '稀な' };
/** What a consequence means, in words. `money` turns a listed gold amount into the current one. */
export function describeFx(x: SiteFx, money: (n: number) => number): { text: string; good: boolean } {
  switch (x.t) {
    case 'gold': return { text: `金${x.n < 0 ? '-' : '+'}${money(Math.abs(x.n)).toLocaleString('ja-JP')}`, good: x.n > 0 };
    case 'pick': return { text: `${POOL[x.pool]}札を3枚から1枚得る`, good: true };
    case 'gain': return { text: `札「${CARDS[x.id].name}」が加わる`, good: CARDS[x.id].rarity !== 'curse' };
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
