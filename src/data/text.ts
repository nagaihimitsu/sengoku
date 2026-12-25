import type { Effect, LeaderSkill, StatusId } from '../engine/types';

export const STATUS_INFO: Record<StatusId, { name: string; short: string; desc: string; good: boolean }> = {
  power: { name: '攻勢', short: '攻', desc: '与えるダメージが30%増える', good: true },
  weak: { name: '弱体', short: '弱', desc: '与えるダメージが25%減る', good: false },
  vuln: { name: '破れ', short: '破', desc: '受けるダメージが40%増える', good: false },
  poison: { name: '毒', short: '毒', desc: '自分の番に毒の数だけダメージを受け、毒が1減る', good: false },
  stun: { name: '気絶', short: '眠', desc: '次の番に行動できない', good: false },
};
const WHO = { one: '敵1体', all: '敵全体', random: 'ランダムな敵', self: '自身', ally: '味方1人', allies: '味方全員' };

/** Text is generated from the data so a description can never disagree with the effect. */
export function describeEffect(e: Effect, scale: (n: number) => number = (n) => n): string {
  switch (e.type) {
    case 'damage': {
      const n = `${scale(e.value)}ダメージ`;
      const hits = e.hits ? `を${e.hits}回` : '';
      return `${WHO[e.target]}に${e.pierce ? '防壁と防御を無視して' : ''}${n}${hits}${e.drain ? `。与えた${e.drain}%を回復` : ''}`;
    }
    case 'drawDamage': return `札を${e.draw}枚引き、敵1体に${scale(e.value)}ダメージ`;
    case 'block': return `${WHO[e.target]}に防壁${e.value}`;
    case 'heal': return `${WHO[e.target]}のHPを${e.value}回復`;
    case 'status': return `${WHO[e.target]}に${STATUS_INFO[e.status].name}${e.value}`;
    case 'draw': return `札を${e.value}枚引く`;
    case 'energy': return `気力を${e.value}得る`;
    case 'mana': return `霊力を${e.value}得る`;
  }
}
export const describeEffects = (es: Effect[], scale?: (n: number) => number) => es.map((e) => describeEffect(e, scale)).join('。');

const MOD_TEXT: Record<keyof LeaderSkill['mods'] & string, (n: number) => string> = {
  damagePct: (n) => `味方全員の与ダメージ+${n}%`,
  guardPct: (n) => `味方全員の被ダメージ-${n}%`,
  maxHpPct: (n) => `味方全員の最大HP+${n}%`,
  evasion: (n) => `味方全員の回避率+${n}%`,
  crit: (n) => `味方全員の会心率+${n}%`,
  startBlock: (n) => `開戦時、味方全員に防壁${n}`,
  turnBlock: (n) => `毎ターン、味方全員に防壁${n}`,
  turnHeal: (n) => `毎ターン、味方全員のHPを${n}回復`,
  firstDraw: (n) => `開戦時、札を追加で${n}枚引く`,
  techCostPct: (n) => `固有技の霊力消費-${n}%`,
  techPowerPct: (n) => `固有技の威力+${n}%`,
  killMana: (n) => `敵を倒すたび霊力${n}を得る`,
  thorns: (n) => `攻撃を受けると相手に${n}ダメージ`,
  drainPct: (n) => `攻撃で与えたダメージの${n}%を回復`,
  expPct: (n) => `獲得経験値+${n}%`,
  blockPct: (n) => `得られる防壁+${n}%`,
  desperatePct: (n) => `大将のHPが半分以下の時、与ダメージ+${n}%`,
  openingPower: (n) => `開戦時、味方全員に攻勢${n}`,
  openingWeak: (n) => `開戦時、敵全員に弱体${n}`,
  openingVuln: (n) => `開戦時、敵全員に破れ${n}`,
  openingPoison: (n) => `開戦時、敵全員に毒${n}`,
  keepBlockPct: (n) => `ターン開始時に防壁の${n}%が残る`,
  leaderDamagePct: (n) => `大将自身の固有技の威力+${n}%`,
};
export function describeLeader(s: Pick<LeaderSkill, 'mods'>): string {
  const t = Object.entries(s.mods).map(([k, v]) => MOD_TEXT[k as keyof typeof MOD_TEXT](v as number));
  return t.length ? t.join('。') : '効果なし';
}
