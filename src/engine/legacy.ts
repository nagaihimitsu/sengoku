import type { LeaderMod, Mods } from './types';

/** What saves from before version 8 need: warriors then had attack and defence, grew differently and could reach any level. */
const TWO = 'enjou hibiki benimaru hiiragi rasetsu shizuku shigure suishaya kohaku tsubaki inaho_m kurogane_d yubana tengu kuzunoha mukuro_o tsuji okitsu rikka raiga kogetsu r_musou r_ayame r_daikoku r_hanzou r_tetsu onibi kogitsune gaikotsu c_chounin c_miko c_kusuri c_teppou c_genin c_rounin c_aka c_monjin c_deshi c_kitoushi c_kiba c_uranai c_hikyaku c_biwa c_karuwaza'.split(' ');
const FIVE = 'isogai raizan takimaru shuten ishikura_g nobushi kooni c_nouhei c_souhei c_suigun c_ashigarudai c_kaji c_rikishi'.split(' ');
export const oldMaxHp = (defId: string, base: number, level: number) => base + (TWO.includes(defId) ? 2 : FIVE.includes(defId) ? 5 : 3) * (level - 1);
/** Percentages became flat amounts; chances to dodge or hit critically became something the player can count on. */
const NOW: Record<string, [LeaderMod, number]> = {
  damagePct: ['might', 0.1], guardPct: ['armor', 0.15], desperatePct: ['desperate', 0.11], techPowerPct: ['techBonus', 0.14], techCostPct: ['techCost', 0.5], blockPct: ['blockBonus', 0.08], bigCostPct: ['bigBonus', 0.26],
  vulnPct: ['vulnBonus', 0.16], firstAttackPct: ['firstAttack', 0.12], fullManaPct: ['fullManaBonus', 0.13], swordPct: ['swordBonus', 0.1], ninjaPct: ['ninjaBonus', 0.08], magicPct: ['magicBonus', 0.12], freePct: ['freeBonus', 0.13],
  leaderDamagePct: ['leaderTechBonus', 0.2], crit: ['critGauge', 0.17], evasion: ['startEvade', 0.13], drainPct: ['attackHeal', 0.08],
};
export function modernMods(m: Record<string, number>): Mods {
  const out: Mods = {};
  for (const [k, v] of Object.entries(m)) {
    const [key, per] = NOW[k] ?? [k as LeaderMod, 1], n = NOW[k] ? Math.sign(v) * Math.max(1, Math.round(Math.abs(v) * per)) : v;
    if (key !== 'startEvade' || n > 0) out[key] = (out[key] ?? 0) + n;
  }
  return out;
}
