import type { RelicDef } from '../engine/types';

/**
 * Relics (家宝) last for the whole campaign. `mods` use the same modifiers as leader skills and landmark bonuses and
 * apply to every battle of the player; `perks` act on the map and in the shop. All numbers are PROVISIONAL.
 * common / rare: sold by the merchant and found at some places. unique: only from the story of one place.
 */
const list: RelicDef[] = [
  { id: 'mamorifuda', name: '鉄の守り札', rarity: 'common', mods: { startBlock: 4 }, icon: 'charm', tint: '#7b8794' },
  { id: 'yakurou', name: '漆の薬籠', rarity: 'common', mods: { turnHeal: 2 }, icon: 'box', tint: '#4a9c5a' },
  { id: 'onigawara', name: '鬼瓦', rarity: 'common', mods: { thorns: 2 }, icon: 'mask', tint: '#7a7f94' },
  { id: 'shuzaya', name: '朱塗りの鞘', rarity: 'common', mods: { damagePct: 6 }, icon: 'sword', tint: '#d8433c' },
  { id: 'nanbandou', name: '南蛮胴', rarity: 'common', mods: { guardPct: 5 }, icon: 'armor', tint: '#8fa3b8' },
  { id: 'hyourou', name: '兵糧袋', rarity: 'common', mods: { maxHpPct: 8 }, icon: 'bag', tint: '#c89a5a' },
  { id: 'magatama', name: '翠の勾玉', rarity: 'common', mods: { techCostPct: 10 }, icon: 'jewel', tint: '#3aa87a' },
  { id: 'takanoha', name: '鷹の羽', rarity: 'common', mods: { crit: 6 }, icon: 'feather', tint: '#a8683a' },
  { id: 'soroban', name: '金の算盤', rarity: 'common', perks: { incomePct: 10 }, icon: 'box', tint: '#e2a820' },
  { id: 'warifu', name: '商人の割符', rarity: 'common', perks: { discountPct: 20 }, icon: 'charm', tint: '#b9713a' },
  { id: 'gunbai', name: '采配の軍配', rarity: 'rare', mods: { firstDraw: 1 }, icon: 'fan', tint: '#d8433c' },
  { id: 'meitou', name: '名刀・暁', rarity: 'rare', mods: { openingPower: 1 }, icon: 'sword', tint: '#f0a03a' },
  { id: 'reikyou', name: '霊鏡', rarity: 'rare', mods: { techPowerPct: 20 }, icon: 'mirror', tint: '#7c8ae0' },
  { id: 'chibata', name: '血染めの旗', rarity: 'rare', mods: { drainPct: 6 }, icon: 'banner', tint: '#a81c34' },
  { id: 'heihousho', name: '兵法の秘伝書', rarity: 'rare', perks: { extraChoice: 1 }, icon: 'scroll', tint: '#7c48b4' },
  { id: 'jindaiko', name: '陣太鼓', rarity: 'rare', mods: { expPct: 25 }, icon: 'drum', tint: '#d8433c' },
  { id: 'chaki', name: '青磁の茶器', rarity: 'rare', perks: { salaryPct: 15 }, icon: 'cup', tint: '#5ab8a8' },
  // --- one per place ---
  { id: 'youtou', name: '妖刀・緋鴉', rarity: 'unique', mods: { damagePct: 15, guardPct: -8 }, icon: 'sword', tint: '#7a1c50' },
  { id: 'gekirin', name: '龍の逆鱗', rarity: 'unique', mods: { openingVuln: 1 }, icon: 'scale', tint: '#3aa0a8' },
  { id: 'sara', name: '河童の皿', rarity: 'unique', mods: { turnBlock: 2 }, icon: 'cup', tint: '#4a9a5a' },
  { id: 'kanzashi', name: '雪女の簪', rarity: 'unique', mods: { openingWeak: 1 }, icon: 'feather', tint: '#8fc4ee' },
  { id: 'hishaku', name: '底なしの柄杓', rarity: 'unique', mods: { openingPoison: 3 }, icon: 'cup', tint: '#2a5a7a' },
  { id: 'bachi', name: '雷神の撥', rarity: 'unique', mods: { killMana: 20 }, icon: 'drum', tint: '#f4c83a' },
  { id: 'onihai', name: '鬼の大盃', rarity: 'unique', mods: { maxHpPct: 15, evasion: -4 }, icon: 'cup', tint: '#d0483a' },
  { id: 'kitsunemen', name: '白狐の面', rarity: 'unique', mods: { evasion: 7 }, icon: 'mask', tint: '#f4ece4' },
];
export const RELICS: Record<string, RelicDef> = Object.fromEntries(list.map((r) => [r.id, r]));
