/** One drawing for each consumable item, on a 100 × 100 field. Relics sit on squares; items are round medallions, so the two are never mistaken for one another. */
import { ITEM_KIND } from '../data/text';
import type { ItemDef, ItemKind } from '../engine/types';
import { e, f, GOLD, INK, l, o, p, STEEL, tone, WOOD } from './draw';

const RED = '#d8433c', PAPER = '#fff6dc', ROPE = '#d8b070', LEAF = '#5a8a3a';
const flame = (x: number, y: number, k: number) => `<g transform="translate(${x} ${y}) scale(${k})">${p('M0 -26Q16 -10 12 6Q8 18 0 18Q-10 18 -12 6Q-13 -4 -5 -10Q-4 -2 0 -4Q4 -14 0 -26Z', '#ff8a3c', 3)}${f('M0 -4Q8 4 5 11Q0 16 -5 11Q-7 4 0 -4Z', '#ffe27a')}</g>`;
const spark = (x: number, y: number, r: number, c = GOLD) => p(Array.from({ length: 16 }, (_, i) => { const a = i * Math.PI / 8, q = i % 2 ? r * 0.5 : r; return `${i ? 'L' : 'M'}${(x + q * Math.cos(a)).toFixed(1)} ${(y + q * Math.sin(a)).toFixed(1)}`; }).join('') + 'Z', c, 3);
const at = (x: number, y: number, r: number, k: number, body: string) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${k})">${body}</g>`;
/** A round shell with its fuse; `mark` is painted on it. */
const bomb = (c: string, mark = '', lit = true) => l('M58 30Q62 16 76 16', ROPE, 5) + e(46, 58, 32, 32, c) + f('M24 50Q28 34 42 32Q30 42 30 58Z', '#fff', 0.4) + p('M44 24H62V34H44Z', tone(c, -0.3), 3.5) + mark + (lit ? spark(80, 16, 13) : '');
const cloud = (c: string, x: number, y: number, k: number) => at(x, y, 0, k, p('M-24 12Q-36 8 -30 -4Q-28 -16 -14 -12Q-6 -26 8 -18Q22 -22 24 -8Q36 -4 28 8Q22 16 10 12Q0 20 -8 13Q-16 18 -24 12Z', c, 3.5));
const petal = (x: number, y: number, r: number) => at(x, y, r, 1, p('M0 0Q10 -8 20 0Q10 8 0 0Z', LEAF, 3));
/** A slip of paper written over. */
const slip = (c: string, mark: string, r = 0) => at(50, 50, r, 1, p('M-20 -40H20V40H-20Z', PAPER) + p('M-20 -40H20V-28H-20Z', c, 3) + mark);
const book = (c: string, mark: string) => p('M22 16H72L80 24V88H30L22 80Z', tone(c, -0.35)) + p('M30 80H80V88H30L22 80Z', PAPER, 3) + p('M22 14H72V80H22Z', c) + l('M30 14V80', tone(c, 0.5), 2.5) + l('M24 24H30M24 38H30M24 54H30M24 68H30', PAPER, 3) + mark;
const label = (body: string) => p('M40 22H62V62H40Z', PAPER, 3) + body;
const roll = (c: string, mark: string) => p('M20 30H80V72H20Z', PAPER) + p('M12 24H26V78H12ZM74 24H88V78H74Z', c) + l('M19 18V24M19 78V84M81 18V24M81 78V84', WOOD, 6) + mark;
const gourd = (c: string) => p('M50 26Q68 26 64 44Q84 52 80 74Q74 92 50 92Q26 92 20 74Q16 52 36 44Q32 26 50 26Z', c) + f('M32 58Q26 70 34 82Q24 76 24 68Q26 60 32 58Z', '#fff', 0.55);
const shiki = (x: number, y: number, k: number, r = 0, c = '#fffdf4') => at(x, y, r, k, p('M0 -30Q9 -30 9 -20Q9 -14 5 -12L26 -10V2L10 2L14 30H4L0 14L-4 30H-14L-10 2L-26 2V-10L-5 -12Q-9 -14 -9 -20Q-9 -30 0 -30Z', c, 3) + l('M-3 -21H-2M3 -21H4', INK, 3));
const star = (x: number, y: number, k: number, r = 0) => at(x, y, r, k, p('M0 -30L7 -8L30 0L7 8L0 30L-8 8L-30 0L-7 -8Z', STEEL, 4) + e(0, 0, 5, 5, INK, 0));
const thorn = (x: number, y: number, k: number) => at(x, y, 0, k, p('M0 -28L7 -2L26 18L2 10L-24 18L-7 -2Z', '#8a94a8', 4) + l('M0 -20V4', '#fff', 2.5, 0.7));
const smoke = (c: string) => l('M38 34Q28 24 38 14Q46 6 40 -2', c, 5, 0.85) + l('M58 34Q68 24 58 14Q52 6 60 -2', c, 5, 0.85);

const ART: Record<string, () => string> = {
  // healing and strength
  kizugusuri: () => p('M16 50Q50 40 84 50L78 82Q50 92 22 82Z', '#2f6a5a') + e(50, 48, 34, 13, '#f0ead0') + e(50, 48, 26, 8, '#bfe0a0', 2.5) + petal(46, 32, -40) + petal(52, 32, -120) + p('M40 60H60V82H40Z', PAPER, 3) + l('M50 78V66M50 72Q43 72 43 66M50 70Q57 70 57 64', LEAF, 3.5),
  koshibyoro: () => at(32, 62, -14, 0.8, p('M0 -34Q12 -32 30 18Q32 28 20 28H-20Q-32 28 -30 18Q-12 -32 0 -34Z', '#fffdf4') + p('M-13 8H13V28H-13Z', '#2f4a3a', 3)) + at(66, 60, 10, 0.9, p('M0 -34Q12 -32 30 18Q32 28 20 28H-20Q-32 28 -30 18Q-12 -32 0 -34Z', '#fffdf4') + p('M-13 8H13V28H-13Z', '#2f4a3a', 3)) + p('M10 82Q50 72 90 82L82 94Q50 88 18 94Z', LEAF),
  jinchuyaku: () => p('M20 40H80V88H20Z', '#8a3a2a') + p('M14 28H86V44H14Z', '#b8543c') + l('M50 44V88M20 62H80', GOLD, 3) + e(35, 75, 3.5, 3.5, GOLD, 2) + e(65, 75, 3.5, 3.5, GOLD, 2) + e(35, 54, 3.5, 3.5, GOLD, 2) + e(65, 54, 3.5, 3.5, GOLD, 2) + l('M30 28Q50 4 70 28', RED, 6) + petal(42, 20, -60) + petal(56, 20, -110),
  inochinomizu: () => gourd('#e8a63c') + l('M37 44Q50 50 63 44', RED, 7) + p('M44 14H56V28H44Z', WOOD, 3.5) + p('M50 54Q64 70 58 80Q50 88 42 80Q36 70 50 54Z', '#4ab4e8', 3) + l('M46 72Q46 78 50 80', '#fff', 3),
  hiyaku: () => p('M40 12H60V34L80 74Q82 90 66 90H34Q18 90 20 74L40 34Z', '#e8f4ff') + f('M31 56H69L77 74Q78 87 66 87H34Q22 87 23 74Z', '#8a3ad0') + p('M37 8H63V18H37Z', RED, 3.5) + e(42, 72, 5, 5, '#e0b0ff', 0) + e(56, 64, 3.5, 3.5, '#e0b0ff', 0) + e(60, 78, 4, 4, '#e0b0ff', 0) + l('M46 22V36L34 60', '#fff', 4, 0.8),
  chizake: () => p('M10 42H90Q86 78 58 80L62 92H38L42 80Q14 78 10 42Z', '#a81c34') + e(50, 42, 40, 13, '#e8746a') + e(50, 44, 31, 8, '#7a0c1c', 0) + l('M20 56Q26 68 38 72', '#fff', 4, 0.5) + p('M50 4Q62 18 57 26Q50 33 43 26Q38 18 50 4Z', '#c8283c', 3),
  // fire and poison
  hiya: () => o('M18 88L66 36', WOOD, 5) + p('M8 82L22 70L32 80L20 94ZM16 94L6 96L8 86Z', RED, 3) + p('M60 30L74 44L68 50L54 36Z', ROPE, 3) + p('M66 40L90 10L62 34Z', STEEL, 3) + flame(74, 30, 1.25),
  kayakudama: () => bomb('#3f4a68', e(46, 60, 15, 15, RED, 3) + l('M46 50V58Q44 66 38 69M46 58Q48 66 54 69M39 55L41 61M53 54L51 60', PAPER, 3.5)),
  sakuretsudan: () => spark(50, 54, 48, '#ffe27a') + spark(50, 54, 36, RED) + e(50, 56, 21, 21, '#34364e') + l('M38 44L48 56L42 68M62 42L54 56L62 70', '#ff6a2c', 3.5) + f('M36 50Q40 40 48 38Q42 46 41 54Z', '#fff', 0.5),
  dokuyaku: () => p('M38 16H62V32Q82 40 82 64Q80 90 50 90Q20 90 18 64Q18 40 38 32Z', '#4a3a6a') + p('M36 10H64V22H36Z', WOOD, 3.5) + p('M50 42Q66 42 66 56Q66 64 60 66V74H40V66Q34 64 34 56Q34 42 50 42Z', '#d8f0a0', 3) + e(43, 57, 4.5, 4.5, INK, 0) + e(57, 57, 4.5, 4.5, INK, 0) + l('M47 69V73M53 69V73', INK, 2.5) + l('M26 60Q27 48 36 42', '#fff', 4, 0.45),
  jokayaku: () => p('M22 34Q50 24 78 34V84Q50 96 22 84Z', '#7a4a2c') + e(50, 34, 28, 10, '#c89a5a') + e(50, 34, 20, 6, '#2c2c3c', 2) + l('M22 48Q50 58 78 48M22 72Q50 82 78 72', '#3a3a4a', 5) + p('M50 50L62 62L50 74L38 62Z', RED, 3) + spark(74, 18, 12),
  okizutsu: () => at(50, 46, -24, 1, p('M-34 -15H24Q32 -15 32 0Q32 15 24 15H-34Q-44 8 -44 0Q-44 -8 -34 -15Z', '#5a6078') + p('M22 -18H34V18H22Z', '#8a92aa', 3.5) + l('M-20 -15V15M2 -15V15', '#8a92aa', 4) + l('M-30 -8H18', '#fff', 3, 0.4)) + p('M14 92L30 60H64L82 92H68L58 76H38L28 92Z', WOOD) + spark(18, 48, 10, '#ff9a3c'),
  // tools of the ninja
  enmakudama: () => cloud('#c8ccdc', 34, 74, 1.1) + cloud('#e4e6f0', 72, 66, 1) + cloud('#f4f5fa', 50, 86, 0.9) + e(54, 34, 23, 23, '#4a4a66') + f('M38 28Q42 16 52 14Q44 22 44 34Z', '#fff', 0.45) + l('M54 11Q60 0 72 6', ROPE, 5) + l('M36 36H72', '#8a8ab0', 4),
  metsubushi: () => at(34, 64, -28, 1, p('M-20 -8Q-26 24 0 28Q26 24 20 -8Z', '#c8a878') + p('M-20 -8L-14 -20H14L20 -8Z', '#e8d0a8') + l('M-19 -8H19', RED, 5)) + [[56, 42, 4], [66, 34, 5], [62, 52, 3.5], [76, 44, 4.5], [78, 26, 5.5], [70, 18, 3.5], [88, 34, 4], [88, 52, 3], [58, 24, 3]].map(([x, y, r]) => e(x, y, r, r, x % 4 ? '#f0c04a' : '#e87a4a', 2)).join(''),
  makibishi: () => p('M18 54Q50 44 82 54L74 90Q50 96 26 90Z', '#5a4a7a') + l('M20 56Q50 66 80 56', ROPE, 5) + thorn(32, 34, 0.85) + thorn(66, 30, 0.95) + thorn(50, 50, 0.8),
  maruta: () => at(50, 54, -18, 1, p('M-36 -22H28V22H-36Z', '#a06a3c') + l('M-28 -10H12M-20 2H18M-30 12H6', '#6e4424', 3.5) + e(28, 0, 12, 22, '#e8c890') + e(28, 0, 6.5, 12, '#c89a5a', 2.5) + e(28, 0, 2, 4, '#6e4424', 0) + p('M-24 -22Q-26 -36 -12 -38Q-14 -28 -10 -22Z', LEAF, 3.5)) + cloud('#e4e6f0', 24, 84, 0.65) + cloud('#f4f5fa', 78, 80, 0.55),
  hayanawa: () => e(50, 56, 34, 29, 'none', 17) + `<ellipse cx="50" cy="56" rx="34" ry="29" fill="none" stroke="${ROPE}" stroke-width="10"/>` + Array.from({ length: 16 }, (_, i) => { const a = i * Math.PI / 8; return l(`M${50 + 30 * Math.cos(a)} ${56 + 25 * Math.sin(a)}L${50 + 38 * Math.cos(a + 0.12)} ${56 + 33 * Math.sin(a + 0.12)}`, '#8a6030', 2.5); }).join('') + o('M50 27Q46 14 62 10', ROPE, 6) + o('M62 10Q82 6 82 20Q82 32 70 28', STEEL, 5),
  shurikenbukuro: () => p('M20 52Q14 88 50 92Q86 88 80 52Z', '#3a4a7a') + p('M16 44Q50 34 84 44L80 58Q50 66 20 58Z', '#5a6fa8') + star(34, 30, 0.72, 10) + star(66, 28, 0.78, 32) + star(50, 72, 0.5, 0),
  dokuendama: () => cloud('#a8d860', 30, 70, 1) + cloud('#8ac048', 74, 74, 1.05) + cloud('#c8ec88', 50, 88, 0.8) + e(52, 38, 25, 25, '#4a3a6a') + p('M52 24Q62 24 62 34Q62 39 58 41V47H46V41Q42 39 42 34Q42 24 52 24Z', '#d8f0a0', 2.5) + e(48, 34, 3, 3, INK, 0) + e(56, 34, 3, 3, INK, 0) + l('M56 13Q62 2 74 8', ROPE, 5),
  madowashi: () => smoke('#e88ac0') + l('M48 30Q36 18 50 8Q60 0 50 -6', '#c85aa0', 5, 0.8) + p('M22 46Q50 36 78 46L70 78Q50 86 30 78Z', '#7a3a7a') + e(50, 46, 28, 9, '#d8a0c8') + e(50, 46, 19, 5, '#4a1c4a', 2) + p('M30 78L24 92H36L40 80ZM70 78L76 92H64L60 80Z', GOLD, 3.5) + l('M34 60Q42 52 50 60Q58 68 66 60', '#ffd0ec', 4),
  // charms
  fujifuda: () => slip('#2a4a8a', l('M-12 -18H12M0 -18V14M-12 -4H12', INK, 5) + l('M-14 26Q0 34 14 26', RED, 5)) + o('M16 34L84 68', '#8a94a8', 6) + o('M84 34L16 68', '#8a94a8', 6) + p('M38 40H62V64H38Z', GOLD) + e(50, 49, 4.5, 4.5, INK, 0) + l('M50 50V58', INK, 4),
  hamaya: () => o('M50 92V24', '#fffdf4', 5) + p('M50 4L62 24L50 34L38 24Z', GOLD) + p('M50 66L68 58V84L50 94ZM50 66L32 58V84L50 94Z', '#fffdf4', 3.5) + l('M56 70L64 66M56 78L64 74M44 70L36 66M44 78L36 74', RED, 3.5) + p('M50 40L66 36L60 44L68 48L50 50Z', RED, 3) + e(38, 50, 7, 7, GOLD, 3) + l('M50 42Q42 42 39 46', RED, 3.5),
  taimafuda: () => slip(RED, l('M-12 -20H12M-10 -8L10 -8M0 -20V6M-13 8L-4 0M13 8L4 0', RED, 4.5) + p('M0 14L12 26L0 38L-12 26Z', GOLD, 2.5), -8) + spark(82, 26, 13, '#fff0a0') + spark(18, 72, 10, '#fff0a0'),
  naenojufu: () => slip('#6a3a8a', l('M-10 -18Q10 -20 8 -8Q6 2 -8 4Q-14 16 4 18Q14 18 12 30', '#6a3a8a', 5), 10) + p('M18 44Q30 44 30 58H38L24 80L10 58H18Z', '#8a5ab8') + p('M78 34Q90 34 90 48H98L84 70L70 48H78Z', '#8a5ab8'),
  tenyu: () => p('M22 28H60L66 36V88H16V36Z', '#4a8ad8') + l('M41 28V10', RED, 5) + p('M26 46H56V76H26Z', PAPER, 3) + l('M41 50V72M32 56H50M34 65H48', '#2a5aa0', 4) + at(68, 46, 14, 0.7, p('M-19 -22H19L25 -14V38H-25V-14Z', '#f0c04a') + p('M-14 -4H14V26H-14Z', PAPER, 3) + l('M0 0V22M-8 6H8M-7 15H7', '#8a5a18', 4)),
  shikifuda: () => shiki(34, 52, 1.05, -10) + shiki(68, 50, 1.05, 10, '#ffe9a8') + spark(50, 86, 9) + e(16, 20, 4, 4, '#8fc4ee', 0) + e(84, 16, 5, 5, '#8fc4ee', 0),
  kurorosoku: () => p('M38 38H62V82H38Z', '#3a3048') + p('M38 38H62V50Q58 60 54 50Q50 44 46 54Q42 62 38 50Z', '#5a4a70', 3) + l('M50 38V30', INK, 4) + `<g transform="translate(50 18) scale(1.05)">${p('M0 -20Q14 -6 10 6Q6 14 0 14Q-8 14 -10 6Q-11 -4 -4 -8Q-3 -2 0 -4Q3 -10 0 -20Z', '#8a5ae0', 3)}${f('M0 -3Q6 3 4 8Q0 12 -4 8Q-6 3 0 -3Z', '#e0c8ff')}</g>` + p('M24 82H76L70 94H30Z', GOLD),
  katashiro: () => shiki(30, 50, 0.95, -22, '#d8d2c0') + shiki(70, 50, 0.95, 22, '#d8d2c0') + shiki(50, 50, 1.12) + l('M26 62Q50 72 74 62', RED, 6) + flame(76, 82, 0.7),
  // things of war
  aizunotaiko: () => l('M16 90L30 70M84 90L70 70', WOOD, 8) + e(50, 48, 38, 38, '#b8322c') + e(50, 48, 28, 28, PAPER) + at(50, 48, 0, 1, [0, 120, 240].map((r) => at(0, 0, r, 1, f('M0 0Q-14 -4 -10 -16Q-2 -22 6 -16Q0 -10 0 0Z', INK))).join('')) + Array.from({ length: 10 }, (_, i) => e(50 + 33 * Math.cos(i * 0.628), 48 + 33 * Math.sin(i * 0.628), 2.6, 2.6, GOLD, 0)).join('') + o('M68 32L90 8', ROPE, 5) + e(67, 34, 6, 6, '#fff', 3),
  gunbai: () => o('M50 56V94', '#a8241c', 7) + p('M50 66Q40 58 24 62Q10 56 20 40Q10 24 26 16Q42 14 50 6Q58 14 74 16Q90 24 80 40Q90 56 76 62Q60 58 50 66Z', '#26263a') + l('M50 10V62', GOLD, 4) + e(34, 38, 9, 9, GOLD, 2.5) + p('M66 28Q58 38 66 48Q78 44 76 34Q72 28 66 28Z', '#e8eef6', 2.5) + l('M44 92Q40 98 34 96', RED, 5),
  sakadaru: () => p('M20 28Q50 20 80 28V84Q50 94 20 84Z', '#e8d0a0') + e(50, 28, 30, 9, '#c89a5a') + l('M20 40Q50 49 80 40M20 74Q50 84 80 74', ROPE, 7) + l('M34 34V82M66 34V82', '#c8a878', 2) + p('M34 46H66V70H34Z', '#fffdf4', 3) + l('M42 51V66M50 50V66M58 51V66M39 58H61', RED, 4) + e(50, 27, 13, 4, '#fff', 2),
  gunki: () => o('M28 6V94', WOOD, 6) + o('M24 12H80', WOOD, 5) + p('M32 14H78V80Q66 74 56 82Q44 88 32 80Z', '#3a5aa8') + e(55, 40, 14, 14, PAPER, 3) + l('M55 30V50M46 40H64', '#3a5aa8', 5) + l('M36 62H74M36 70H74', PAPER, 3.5) + e(28, 8, 5, 5, GOLD, 3),
  hachimaki: () => p('M10 40Q50 24 90 40L88 60Q50 46 12 60Z', '#fffdf4') + e(50, 43, 11, 11, RED, 0) + l('M20 48L36 44M64 44L80 48', RED, 3) + o('M86 50Q92 66 82 76M84 52Q80 72 68 82', '#fffdf4', 6) + flame(28, 84, 0.75) + flame(48, 80, 0.95),
  horagai: () => p('M14 62Q8 34 34 22Q66 10 84 32Q96 52 80 70Q66 84 44 78L22 84Q16 74 14 62Z', '#f0dcc0') + p('M40 72Q58 44 86 44Q92 58 78 72Q62 84 40 72Z', '#e88a70') + l('M30 28Q28 46 40 66M46 20Q42 36 56 50M62 18Q58 28 72 42', '#b88a60', 3.5) + p('M4 60L18 50L24 66L10 74Z', GOLD, 3.5) + l('M34 80Q30 92 42 94M42 80Q44 90 52 90', RED, 5),
  tamabako: () => p('M14 44L70 36L88 46V80L32 92L14 80Z', '#6a4a30') + p('M14 44L70 36L88 46L32 56Z', '#3a2a1c') + l('M32 56V92', INK, 3) + [[30, 44], [42, 41], [54, 40], [66, 40], [38, 49], [50, 47], [62, 46], [74, 45]].map(([x, y]) => e(x, y - 4, 7, 7, '#8a94a8', 3) + e(x - 2, y - 6, 2, 2, '#fff', 0)).join('') + p('M46 62L74 57V74L46 80Z', RED, 3) + l('M53 71L67 68', PAPER, 4),
  // books and letters
  toranomaki: () => roll('#e8902c', p('M50 36Q64 36 66 48Q64 64 50 66Q36 64 34 48Q36 36 50 36Z', '#f8b84a', 3) + p('M36 42L34 32L44 37ZM64 42L66 32L56 37Z', '#f8b84a', 3) + l('M42 48H45M55 48H58', INK, 4) + l('M50 38V43M44 39L45 42M56 39L55 42M36 54L42 55M64 54L58 55', INK, 2.5) + p('M46 54H54L50 58Z', RED, 2)),
  kensaku: () => p('M14 26L64 12L88 74L38 90Z', PAPER) + l('M30 34L62 25M34 44L66 35M38 54L58 48', '#6a5a80', 4) + o('M56 88L86 40', WOOD, 5) + p('M86 42L94 22L78 34Z', INK, 3) + e(48, 72, 7, 7, RED, 3),
  denrei: () => p('M12 34H78V78H12Z', PAPER) + p('M12 34L45 60L78 34Z', '#f0dcb0') + e(45, 58, 8, 8, RED, 3) + p('M58 40Q56 16 86 8Q92 30 74 40Q66 46 60 44Z', '#fffdf4') + l('M58 46Q70 28 80 16', '#8a94a8', 3) + l('M4 48H12M0 60H10M4 70H12', GOLD, 4),
  kachu: () => p('M24 24L74 16L82 66L32 74Z', PAPER) + l('M36 34L66 29M38 44L68 39M40 54L60 51', '#6a5a80', 3.5) + f('M32 74L82 66L80 56Q70 62 66 54Q56 66 50 58Q42 68 30 62Z', '#4a2a1c', 0.9) + flame(34, 74, 1.1) + flame(54, 70, 1.4) + flame(74, 68, 1.05),
  furuimakimono: () => at(50, 50, -30, 1, p('M-38 -14H38V14H-38Z', '#c8a878') + p('M-44 -18H-34V18H-44ZM34 -18H44V18H34Z', '#6a4a30') + l('M0 -14V14', '#4a7a5a', 9) + l('M0 -14V14', '#8ac0a0', 3) + l('M-28 -6L-14 -2M16 4L28 0', '#8a6a40', 3)) + l('M52 60Q66 72 60 86', '#4a7a5a', 5) + spark(20, 24, 8) + spark(82, 80, 7),
  missho: () => at(50, 50, 0, 1, p('M-10 -38L10 -38L16 38H-16Z', '#fffdf4')) + p('M30 40L70 34L74 54L34 60Z', '#26263a') + l('M40 47L64 43M42 54L58 51', '#d8d2e8', 3) + e(50, 78, 6, 6, RED, 3) + star(80, 22, 0.5, 20) + l('M46 22H54M47 29H53', '#6a5a80', 3),
  togiabura: () => p('M12 66L70 50L90 60L32 80Z', '#8a94a8') + p('M12 66L32 80V92L12 78Z', '#5a6478') + p('M32 80L90 60V72L32 92Z', '#707a90') + o('M24 62L80 18', STEEL, 7) + l('M30 56L78 19', '#fff', 2.5) + p('M50 26Q62 42 56 50Q50 56 44 50Q38 42 50 26Z', '#f0c04a', 3),
  kakuseinoko: () => smoke('#fff0a0') + l('M48 32Q42 20 50 8', '#ffd86a', 6) + spark(50, 6, 10, '#fff6c8') + p('M20 48Q50 38 80 48L72 80Q50 88 28 80Z', '#d8a020') + e(50, 48, 30, 9, '#ffe9a8') + e(50, 48, 20, 5, '#6a4a10', 2) + p('M28 80L20 94H34L40 82ZM72 80L80 94H66L60 82Z', '#a87818', 3.5) + p('M50 56L56 66L68 66L58 73L62 82L50 76L38 82L42 73L32 66L44 66Z', '#fff6c8', 2.5),
  kyushohiden: () => book('#a8241c', label(e(51, 42, 8, 8, RED, 3) + e(51, 42, 2.5, 2.5, INK, 0) + l('M51 28V33M51 51V56', INK, 3)) + o('M56 74L84 52', STEEL, 4)),
  bugeisho: () => book('#3a4a7a', at(51, 46, 45, 0.62, o('M0 28V-34', STEEL, 6) + l('M-12 22H12', GOLD, 7) + o('M0 26V44', RED, 6)) + at(51, 46, -45, 0.62, o('M0 28V-34', STEEL, 6) + l('M-12 22H12', GOLD, 7) + o('M0 26V44', RED, 6))),
  komonjo: () => p('M18 20Q30 14 42 20L82 16L80 80Q66 86 56 80L20 86L24 66L16 54L22 40Z', '#e0c48a') + l('M34 34H68M34 44H70M34 54H62M34 64H66', '#7a5a30', 4) + p('M54 60H74V80H54Z', RED, 3) + l('M59 66H69M64 66V75M59 75H69', PAPER, 3) + spark(82, 20, 11, '#fff0a0'),
  torai: () => book('#2f7a5a', label(l('M44 30H58M46 38L56 38M51 30V52M45 52Q51 58 57 52', '#2f7a5a', 3.5))) + p('M58 66L94 70L88 88H64Z', WOOD, 3.5) + p('M76 40V68H60Q62 48 76 40Z', '#fffdf4', 3),
  // energy and mana
  shukigan: () => p('M26 40Q50 30 74 40L80 84Q50 96 20 84Z', '#f0ead8') + p('M34 24H66V42Q50 48 34 42Z', RED) + e(50, 66, 15, 15, '#ff8a3c') + f('M42 62Q44 54 52 53Q46 60 46 66Z', '#fff', 0.7) + e(16, 28, 8, 8, '#ff8a3c', 3) + e(84, 24, 9, 9, '#ff8a3c', 3) + e(80, 50, 6, 6, '#ff8a3c', 3),
  reiseki: () => p('M50 4L70 36L62 86H38L30 36Z', '#5ac8f0') + f('M50 8L46 38L42 84H39L32 37Z', '#c8f4ff', 0.9) + l('M30 36H70M50 4V36M50 36L54 86', '#2a7ab0', 2.5) + p('M24 48L34 62L32 88H16L12 64Z', '#3aa0d8') + p('M78 44L90 62L84 88H68L66 62Z', '#3aa0d8') + l('M22 56L20 82M78 54L76 82', '#c8f4ff', 3),
  kishomon: () => p('M22 10H78V90H22Z', PAPER) + l('M66 22V66M56 22V58M46 22V62', '#4a3a5a', 4) + e(36, 62, 11, 13, '#c81c2c', 0) + l('M32 54Q40 58 39 70M36 52Q46 60 43 72', '#ff8a80', 1.8, 0.8) + p('M30 78Q36 86 33 90Q30 93 27 90Q24 86 30 78Z', '#c81c2c', 2) + l('M28 20L38 30M38 20L28 30', '#c81c2c', 4),
};
/** What a drawing stands on: the colour tells the kind. */
const GROUND: Record<ItemKind, [string, string]> = { mend: ['#eafbe6', '#6cb87a'], fire: ['#ffeedd', '#e0703c'], ninja: ['#eceaf8', '#6a68a4'], charm: ['#fdeefc', '#b070c0'], war: ['#fff0dc', '#c89040'], book: ['#f4f0e4', '#9a8a6a'], spirit: ['#e4f6ff', '#4a9cd0'] };
export const hasArt = (id: string) => id in ART;
const cache = new Map<string, string>();
export function itemArtUrl(x: ItemDef): string {
  let u = cache.get(x.id);
  if (!u) {
    const [a, b] = GROUND[x.kind];
    u = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><title>${ITEM_KIND[x.kind]}</title><defs><radialGradient id="b" cx=".42" cy=".34" r=".72"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient></defs><circle cx="60" cy="60" r="57" fill="url(#b)"/><g transform="translate(16 15) scale(.88)" stroke-linejoin="round" stroke-linecap="round">${ART[x.id]()}</g></svg>`)}`;
    cache.set(x.id, u);
  }
  return u;
}
