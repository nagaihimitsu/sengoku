import type { CardDef, RelicDef, SpriteSpec, Terrain } from '../engine/types';
import { e, f, GOLD, INK, l, o, p, STEEL, tone, WOOD } from './draw';
import { chestArt, deepMonster, HALLS, hallDecor, stairsArt, type Hall } from './deep-art';
import { PICTURES } from './pictures';
import './pictures-heavy';

/**
 * Character, scene and card art as SVG, built from data: a new warrior only needs a SpriteSpec.
 * Figures live in a 200 x 220 box and face right; enemies are mirrored with CSS.
 */
function weapon(s: SpriteSpec): string {
  switch (s.weapon) {
    case 'katana': return o('M152 152 Q176 108 180 50', STEEL, 6) + l('M155 148 Q178 106 181 54', '#fff', 2) + p('M140 146L164 156L161 163L137 153Z', GOLD, 3) + o('M147 158L139 178', '#4a3550', 5);
    case 'dual': return o('M152 152 Q178 122 186 74', STEEL, 6) + p('M142 146L164 157L161 164L139 153Z', GOLD, 3) + o('M48 152 Q22 122 14 74', STEEL, 6) + p('M58 146L36 157L39 164L61 153Z', GOLD, 3);
    case 'spear': return o('M136 206L172 44', WOOD, 5) + p('M164 46L178 6L183 50L173 56Z', STEEL, 3.5) + p('M163 52L182 56L178 72Q170 76 161 68Z', '#d8433c', 3);
    case 'naginata': return o('M136 206L168 62', WOOD, 5) + p('M161 62Q160 30 184 6Q192 36 177 64Z', STEEL, 3.5) + l('M168 56Q168 34 182 16', '#fff', 2) + p('M158 60L180 64L178 71L156 67Z', GOLD, 3);
    case 'bow': return o('M148 46Q196 92 184 122Q196 160 152 206', WOOD, 6) + l('M150 48L150 204', '#fff', 2) + o('M110 128L186 124', '#d9c08a', 2) + p('M184 117L200 123L185 131Z', STEEL, 3);
    case 'fan': return p('M146 156L118 104Q150 72 190 98L152 158Z', tone(s.sub, 0.35)) + l('M148 154L130 100M149 154L150 88M150 154L172 90', tone(s.sub, -0.35), 2.5) + e(152, 112, 11, 11, '#d8433c', 0);
    case 'staff': return o('M156 206L156 58', WOOD, 5) + e(156, 44, 17, 17, 'none', 11) + `<circle cx="156" cy="44" r="17" fill="none" stroke="${GOLD}" stroke-width="5"/>` + e(156, 44, 6, 6, s.main, 2.5) + e(139, 58, 4, 5, GOLD, 2.5) + e(173, 58, 4, 5, GOLD, 2.5);
    case 'gun': return o('M104 164L190 110', '#59586a', 7) + o('M98 170L132 148', WOOD, 11) + p('M126 140L134 128L142 136Z', GOLD, 3);
    case 'club': return p('M142 166L158 64Q176 46 190 70L160 170Z', '#5d5260') + [[166, 78], [178, 84], [162, 98], [172, 106], [159, 118], [167, 128]].map(([x, y]) => e(x, y, 3.2, 3.2, '#e9e2cf', 0)).join('');
    default: return '';
  }
}
function face(s: SpriteSpec): string {
  const skin = s.skin ?? '#fbd9b8', hair = s.hair ?? '#3a3042', soft = s.head === 'long' || s.head === 'pony';
  const eye = (x: number) => e(x, 88, 6, soft ? 9 : 7.5, INK, 0) + e(x, 91, 4, soft ? 5 : 3.6, tone(s.main, 0.15), 0) + e(x + 2, 84.5, 2.3, 2.6, '#fff', 0);
  if (s.faceless) return p('M58 74Q56 116 84 124Q104 130 122 123Q146 114 143 74Q140 40 100 40Q60 40 58 74Z', skin) + f('M58 78Q58 114 84 123Q96 127 104 126Q72 114 68 74Z', tone(skin, -0.2), 0.35) + l('M88 86Q94 90 100 86M112 86Q118 90 124 86', tone(skin, -0.25), 2.5, 0.6);
  return p('M58 74Q56 116 84 124Q104 130 122 123Q146 114 143 74Q140 40 100 40Q60 40 58 74Z', skin) + f('M58 78Q58 114 84 123Q96 127 104 126Q72 114 68 74Z', tone(skin, -0.2), 0.35)
    + e(80, 102, 8, 4.5, '#f08a78', 0).replace('stroke="none"', 'stroke="none" opacity=".45"') + e(131, 102, 7, 4.5, '#f08a78', 0).replace('stroke="none"', 'stroke="none" opacity=".45"')
    + eye(90) + (s.eyepatch ? p('M112 78Q124 74 136 79Q136 97 124 98Q112 96 112 78Z', INK, 0) + l('M112 80L60 64M136 80L143 70', INK, 3) : eye(124))
    + (soft ? l('M80 74Q89 69 98 74M116 74Q125 69 133 74', hair, 3) : l('M78 72L99 77M116 77L136 71', hair, 5))
    + (soft ? l('M103 108Q108 112 113 108', '#a8444a', 3) : l('M101 108L115 108', '#8a3a3c', 3))
    + (s.beard ? f('M84 104Q96 98 108 103Q120 98 131 104Q130 124 107 134Q86 124 84 104Z', hair) + l('M100 111L116 111', '#c8645c', 3) : '');
}
const hairBack = (s: SpriteSpec) => {
  const h = tone(s.hair ?? '#3a3042', -0.12);
  if (s.head === 'long') return p('M54 68Q36 120 46 176Q66 188 82 172L120 172Q140 188 154 174Q162 118 146 68Z', h);
  if (s.head === 'pony') return p('M66 48Q18 30 14 88Q12 126 34 154Q32 122 46 104Q58 88 70 76Z', h);
  return '';
};
function headgear(s: SpriteSpec): string {
  const { main, sub } = s, h = s.hair ?? '#3a3042', hl = tone(h, 0.25);
  const bangs = (d: string) => p(d, h) + l('M72 52Q86 40 106 40', hl, 5, 0.8);
  const kabuto = (crest: string) => p('M56 72L30 112Q42 124 62 118L68 82Z', main) + p('M144 72L170 112Q158 124 138 118L132 82Z', main)
    + l('M44 92L64 98M37 104L62 109M156 92L136 98M163 104L138 109', sub, 4) + crest
    + p('M53 74Q54 22 100 22Q146 22 147 74Q100 54 53 74Z', main) + f('M62 62Q66 32 98 28Q80 40 78 60Z', tone(main, 0.35), 0.8) + l('M100 24L100 58M80 29Q74 44 74 62M120 29Q126 44 126 62', tone(main, -0.35), 3)
    + p('M46 80Q100 50 154 80L149 90Q100 66 51 90Z', tone(main, -0.3)) + l('M58 78Q100 57 142 78', GOLD, 3.5);
  const stud = e(100, 52, 9, 9, GOLD, 3);
  switch (s.head) {
    case 'crescent': return kabuto('') + p('M100 54Q50 46 44 0Q66 34 100 35Q134 34 156 0Q150 46 100 54Z', GOLD) + stud;
    case 'horns': return kabuto(p('M62 44Q26 40 22 0Q42 20 76 24Z', sub) + p('M138 44Q174 40 178 0Q158 20 124 24Z', sub)) + stud;
    case 'antlers': return kabuto(o('M72 34Q48 26 42 -2M54 18Q38 18 28 8M128 34Q152 26 158 -2M146 18Q162 18 172 8', sub, 6)) + stud;
    case 'sun': return kabuto(e(100, 22, 24, 24, GOLD)) + e(100, 24, 15, 15, '#fff0b0', 0) + stud;
    case 'plain': return kabuto('') + stud;
    case 'jingasa': return p('M26 78Q60 60 100 14Q140 60 174 78Q100 96 26 78Z', main) + f('M44 74Q76 56 96 24Q86 56 84 82Q60 82 44 74Z', tone(main, 0.35), 0.7) + e(104, 58, 9, 9, sub, 3);
    case 'straw': return p('M20 80Q56 58 100 10Q144 58 180 80Q100 100 20 80Z', '#e3c07a') + l('M40 80Q80 54 100 14M74 87Q92 54 100 14M126 87Q108 54 100 14M160 80Q120 54 100 14', '#b48c48', 2.5) + l('M56 64Q100 78 144 64', main, 7);
    case 'topknot': return p('M84 32Q82 6 104 8Q122 12 114 34Z', h) + p('M86 28L114 28L113 37L87 37Z', sub, 3) + bangs('M54 84Q48 32 100 32Q152 32 146 84Q142 62 128 56Q100 66 74 56Q58 64 54 84Z');
    case 'pony': return p('M56 48L70 38L78 56L62 66Z', sub, 3.5) + bangs('M54 88Q46 30 102 30Q154 32 147 88Q142 68 132 60Q120 72 108 56Q92 76 72 62Q60 70 54 88Z');
    case 'long': return bangs('M52 104Q42 30 100 30Q158 30 148 104Q142 76 134 62Q118 72 104 54Q92 74 70 64Q60 80 52 104Z') + p('M136 44L152 34L156 54L144 58Z', sub, 3) + e(145, 47, 4, 4, GOLD, 0);
    case 'cowl': return p('M40 132Q38 24 100 24Q162 24 160 132Q146 138 142 126Q152 58 100 54Q48 58 60 126Q54 138 40 132Z', '#fbf9f4') + l('M52 116Q46 50 88 36', '#d8d4e0', 5) + l('M62 66Q100 46 138 66', sub, 5);
    case 'hood': return p('M50 82Q48 26 100 26Q152 26 150 82Q100 62 50 82Z', main) + p('M56 100Q100 114 145 100Q146 124 122 130Q102 136 80 130Q58 122 56 100Z', main) + p('M52 70Q100 50 149 70L148 82Q100 62 53 82Z', sub, 3) + p('M54 72Q30 66 14 84Q32 82 40 94Q46 80 56 82Z', sub, 3.5);
    case 'spike': return bangs('M52 88L36 66L54 60L40 32L68 40L70 10L94 30L112 4L122 32L150 18L144 46L168 52L148 66Q152 78 147 88Q140 66 126 62Q100 72 76 62Q60 70 52 88Z') + l('M56 72Q100 54 145 72', sub, 7);
    default: return '';
  }
}
function humanoid(s: SpriteSpec): string {
  const { main, sub } = s, dk = tone(main, -0.28), lt = tone(main, 0.25), skin = s.skin ?? '#fbd9b8';
  const hand = (x: number, y: number) => e(x, y, 8.5, 8.5, skin, 3.5);
  let body: string;
  if (s.body === 'robe') {
    body = e(82, 206, 13, 7, INK, 0) + e(118, 206, 13, 7, INK, 0)
      + p('M72 118Q100 108 128 118L148 202Q100 214 52 202Z', main) + f('M72 118L86 116L78 206Q62 206 52 202Z', dk, 0.6) + f('M122 118L128 118L148 202L132 206Z', lt, 0.6)
      + l('M78 116L104 150M124 116L98 150', sub, 8) + p('M66 150Q100 160 135 150L138 168Q100 178 62 168Z', sub, 3.5) + l('M104 172L112 204', dk, 3)
      + p('M72 120Q40 130 30 168Q42 184 60 174L78 140Z', main) + l('M32 166Q42 180 58 172', sub, 5) + p('M128 120Q152 128 164 156Q154 176 138 168L122 142Z', main) + l('M162 156Q154 172 140 166', sub, 5) + hand(46, 172);
  } else if (s.body === 'ninja') {
    body = p('M76 158L70 204L94 204L100 170L108 204L132 204L124 158Z', dk) + p('M70 196L95 196L95 208L66 208ZM107 196L131 196L136 208L107 208Z', INK, 0)
      + p('M72 118Q100 110 128 118L128 164Q100 174 72 164Z', main) + f('M72 118L88 115L84 168L72 164Z', dk, 0.7) + l('M80 116L126 156', sub, 9) + p('M70 152Q100 162 130 152L130 164Q100 174 70 164Z', sub, 3.5)
      + p('M76 116Q52 124 46 160L62 164L82 138Z', dk) + p('M124 116Q146 126 156 152L142 162L120 140Z', main) + l('M48 148L66 154M140 154L153 144', sub, 4) + hand(53, 166)
      + p('M72 114Q100 128 130 114L134 126Q100 140 66 126Z', sub, 3.5);
  } else {
    body = p('M78 172L74 206L96 206L98 174ZM102 174L106 206L128 206L122 172Z', tone(sub, -0.35)) + f('M72 198L98 198L98 210L68 210ZM104 198L129 198L134 210L104 210Z', INK)
      + p('M64 152L52 188L74 194L84 158ZM136 152L148 188L126 194L116 158Z', dk) + p('M84 156L76 196L100 200L124 196L116 156Z', main) + l('M60 172L77 177M56 183L74 187M140 172L123 177M144 183L126 187M80 176L120 176M78 188L122 188', sub, 4)
      + p('M70 116Q100 106 130 116L132 156Q100 168 68 156Z', main) + f('M70 116L84 113L82 160L68 156Z', dk, 0.7) + f('M116 113L130 116L132 156L122 159Z', lt, 0.5) + l('M71 130Q100 140 129 130M70 142Q100 152 130 142', sub, 4)
      + p('M66 150Q100 162 134 150L135 160Q100 172 65 160Z', sub, 3.5) + o('M62 136L50 160', tone(sub, -0.2), 12) + o('M138 136L148 152', tone(sub, -0.2), 12) + hand(48, 166)
      + p('M72 112Q46 112 38 146Q52 156 70 148Z', main) + p('M128 112Q154 112 162 144Q148 156 130 148Z', main) + l('M45 128L70 133M40 140L69 144M155 128L130 133M160 140L131 144', sub, 4);
  }
  return hairBack(s) + body + weapon(s) + (s.weapon && s.weapon !== 'none' ? hand(150, 154) : hand(154, 158)) + face(s) + headgear(s);
}
const yokaiEye = (x: number, y: number, c = '#ffe45c') => e(x, y, 10, 8, c, 3) + e(x + 2, y, 3.5, 6, INK, 0);
/** The dish on a kappa's head: that it is full, and later that it is not, has to be seen from across the field. */
const dish = (d: SpriteSpec['dish']) => d === 'dry' ? e(103, 36, 38, 12, '#cbbf9c') + e(103, 35, 28, 7, '#8d7f5c', 0) + l('M92 30L99 36L94 41M112 30L108 37', INK, 2.5)
  : d === 'full' ? e(103, 34, 45, 14, '#f4fbff') + p('M60 31Q103 6 146 31Q144 44 103 45Q62 44 60 31Z', '#3aa7ea', 3.5) + f('M72 29Q98 14 124 21Q98 23 82 34Z', '#d8f4ff', 0.95) + p('M58 44Q66 56 58 61Q49 56 58 44ZM150 42Q158 55 150 60Q141 55 150 42Z', '#7fd3ff', 2.5)
    : e(103, 36, 38, 12, '#f4fbff') + e(103, 35, 27, 7, '#7cc8f0', 0);
function monster(s: SpriteSpec): string {
  const { main, sub } = s, dk = tone(main, -0.28), lt = tone(main, 0.3);
  switch (s.body) {
    case 'oni': return p('M70 162L62 204L94 206L100 180L108 206L140 204L130 162Z', main) + p('M58 122Q100 100 144 122L142 176Q100 190 58 176Z', main) + f('M78 124Q104 114 126 126L124 156Q100 164 80 156Z', lt, 0.5)
      + p('M54 160Q100 176 146 160L150 188Q138 180 128 192Q116 182 104 194Q92 182 80 192Q68 180 50 188Z', sub) + l('M72 170L76 182M98 174L98 186M126 170L122 182', INK, 6)
      + o('M58 132Q34 144 40 168', main, 20) + o('M142 132Q162 138 156 156', main, 20) + weapon(s) + e(152, 158, 12, 11, main) + e(40, 172, 12, 11, main)
      + p('M58 52L46 6L82 34ZM142 52L154 6L118 34Z', '#fbf0d0') + p('M50 78Q46 32 100 32Q154 32 150 78Q150 122 100 124Q50 122 50 78Z', main) + f('M62 60Q70 40 98 40Q76 50 74 74Z', lt, 0.6)
      + p('M58 52Q60 22 100 24Q140 22 142 52Q126 42 116 54Q100 42 84 54Q72 42 58 52Z', tone(sub, -0.55)) + yokaiEye(84, 78) + yokaiEye(120, 78) + l('M68 62L94 71M138 62L111 71', INK, 7)
      + p('M74 100Q100 92 128 100Q124 116 101 117Q78 116 74 100Z', '#6a1c28', 3.5) + f('M80 101L87 88L93 100ZM109 100L115 88L122 101Z', '#fff');
    case 'kappa': return e(76, 154, 42, 48, '#8a6a3c') + l('M50 134Q66 150 50 172M70 112Q82 150 66 196', '#6a4e28', 4) + p('M80 180L70 206L100 206L102 184ZM112 184L114 206L142 206L130 180Z', main) + e(108, 156, 32, 36, main) + e(114, 160, 21, 27, '#f3eab4', 3)
      + o('M84 142Q62 152 60 170', main, 12) + weapon({ ...s, weapon: 'staff' }) + o('M132 140Q150 142 154 152', main, 12) + p('M52 78Q50 38 102 38Q154 38 152 78Q152 118 104 120Q54 118 52 78Z', main) + f('M64 62Q76 46 98 46Q78 56 74 78Z', lt, 0.7)
      + p('M50 58L60 34L70 58L84 36L96 60L110 36L124 58L138 34L154 58Q104 74 50 58Z', '#33453a') + dish(s.dish) + (s.dish === 'dry' ? l('M77 74L93 82L77 90M137 74L121 82L137 90', INK, 5) : e(86, 80, 11, 13, '#fff', 3) + e(126, 80, 11, 13, '#fff', 3) + e(89, 82, 5, 7, INK, 0) + e(129, 82, 5, 7, INK, 0))
      + p('M88 98Q108 88 132 98Q128 112 109 113Q92 112 88 98Z', sub, 3.5) + l('M92 101Q109 106 128 101', INK, 2.5);
    case 'fox': return (s.tails ? Array.from({ length: s.tails }, (_, i) => [-78 + (i * 128) / (s.tails! - 1), 14 - (i * 14) / (s.tails! - 1), 1.02 + 0.16 * Math.sin((i * Math.PI) / (s.tails! - 1))]) : [[-62, 12, 0.92], [-34, 4, 1.02], [-6, 0, 1.05]]).map(([a, x, k]) => `<g transform="rotate(${a} 74 168) translate(${74 + x} 168) scale(${k})">${p('M0 0Q-34 -50 -14 -98Q6 -124 16 -92Q34 -46 0 0Z', main)}${p('M-19 -76Q-12 -116 4 -112Q18 -104 21 -74Q10 -86 2 -74Q-8 -86 -19 -76Z', sub, 3)}</g>`).join('')
      + p('M72 164Q70 204 78 206L94 206L98 184L112 184L118 206L136 206Q146 176 132 146Q104 120 78 144Z', main) + p('M96 138Q120 132 128 150Q126 178 112 182Q96 176 96 138Z', '#fff', 0) + p('M60 66L56 8L98 42ZM146 62L156 8L114 40Z', main) + f('M68 50L66 24L86 42ZM140 48L147 24L126 42Z', sub)
      + p('M56 78Q56 40 104 38Q150 40 152 74Q170 94 180 98Q168 114 134 118Q104 128 78 116Q56 104 56 78Z', main) + e(178, 99, 6, 5, INK, 0) + l('M82 80Q94 74 104 84M126 82Q138 72 146 80', INK, 5) + l('M76 72L92 66M148 70L136 64', sub, 6) + l('M148 108Q158 110 166 106', INK, 3) + f('M64 98Q78 96 88 102L66 106ZM100 52L106 44L112 52L106 66Z', sub)
      + p('M78 126Q104 142 130 126L132 136Q104 152 76 136Z', '#d8433c', 3) + e(105, 146, 9, 9, GOLD, 3) + ['26 70', '176 46', '186 146'].map((q) => `<g transform="translate(${q})">${p('M0 -22Q14 -6 10 8Q0 18 -10 8Q-14 -4 0 -22Z', '#6cc8ff', 3)}${f('M0 -8Q6 2 0 10Q-6 4 0 -8Z', '#e8f8ff')}</g>`).join('');
    case 'skeleton': return p('M60 118Q28 160 34 206L54 190L68 208L84 190L100 208L118 190L134 208L148 190L168 206Q172 156 140 118Z', main) + f('M60 118Q28 160 34 206L54 190L66 206Q60 150 78 118Z', dk, 0.7)
      + p('M76 116Q100 108 126 116L124 172Q100 182 78 172Z', '#1f1a2c', 3) + l('M100 116L100 176', sub, 7) + l('M80 128Q100 138 122 128M80 142Q100 152 122 142M82 157Q100 166 120 157', sub, 6) + o('M66 132L48 164', sub, 7) + o('M136 132L150 152', sub, 7) + weapon(s) + e(150, 154, 9, 9, sub, 3.5) + e(47, 168, 9, 9, sub, 3.5)
      + p('M58 76Q56 40 100 40Q146 40 144 76Q142 100 128 104L126 122L78 122L76 104Q60 100 58 76Z', sub) + e(86, 84, 13, 14, INK, 0) + e(122, 84, 13, 14, INK, 0) + e(87, 86, 5, 5, '#ff5a48', 0) + e(123, 86, 5, 5, '#ff5a48', 0) + f('M100 98L105 90L110 98Z', INK) + l('M88 108L88 121M98 108L98 121M108 108L108 121M118 108L118 121', INK, 3) + headgear({ ...s, sub: '#c9a86a' });
    case 'tengu': { const wing = p('M80 128Q36 92 6 32Q0 70 16 92Q2 96 8 116Q22 120 28 130Q18 142 28 152Q56 160 84 152Z', '#3a3450') + l('M78 134Q40 108 18 68M76 142Q48 128 26 108', '#6c6488', 4);
      return wing + `<g transform="translate(200 0) scale(-1 1)">${wing}</g>` + humanoid({ ...s, body: 'robe', head: 'topknot', hair: '#f0eef2' }) + p('M106 92Q142 84 174 96Q176 106 166 106Q136 108 108 106Z', s.skin!) + f('M112 95Q142 89 166 97Q142 94 112 99Z', '#fff', 0.4) + p('M88 112Q106 104 126 112Q124 142 106 156Q90 140 88 112Z', '#f4f2f4', 3); }
    case 'flame': return p('M100 6Q132 46 126 66Q146 56 144 38Q178 88 166 138Q154 200 100 202Q46 200 34 138Q28 100 58 62Q60 82 74 84Q70 40 100 6Z', main) + f('M102 56Q134 96 146 126Q148 184 100 190Q54 184 56 130Q60 108 72 98Q80 110 88 104Q88 76 102 56Z', tone(main, 0.45)) + f('M102 104Q126 128 126 154Q120 184 100 184Q80 182 76 154Q80 128 102 104Z', sub)
      + e(86, 142, 8, 12, INK, 0) + e(118, 142, 8, 12, INK, 0) + e(88, 138, 3, 4, '#fff', 0) + e(120, 138, 3, 4, '#fff', 0) + p('M94 162Q102 158 111 162Q110 172 102 172Q95 172 94 162Z', '#5a2a5a', 0);
    case 'golem': return p('M62 164L54 206L94 206L98 174ZM106 174L110 206L150 206L140 164Z', dk) + p('M44 104Q100 84 158 104L152 172Q100 188 52 172Z', main) + f('M44 104Q64 96 80 96L74 178L52 172Z', dk, 0.6) + p('M46 104Q10 110 16 156Q18 182 40 180Q56 172 50 142Z', main) + p('M156 104Q190 110 186 154Q184 180 162 178Q146 170 152 142Z', main) + f('M166 112Q180 122 178 146Q170 130 158 124Z', lt, 0.6)
      + p('M60 90Q56 26 102 26Q148 26 144 90Q102 108 60 90Z', main) + f('M72 60Q76 36 100 34Q84 46 82 72Z', lt, 0.6) + p('M72 62Q88 54 98 64Q96 80 84 80Q72 78 72 62ZM108 64Q120 54 134 62Q134 78 122 80Q110 80 108 64Z', INK, 0) + e(86, 69, 6, 6, sub, 0) + e(121, 69, 6, 6, sub, 0) + e(102, 138, 19, 19, dk, 3.5) + l('M102 126L102 150M90 138L114 138M94 130L110 146M110 130L94 146', sub, 4)
      + f('M62 44Q78 16 104 20Q132 14 144 40Q128 34 120 46Q104 30 92 44Q76 34 62 44Z', '#7db24a') + l('M104 22Q100 4 112 -2', '#6a4a2a', 5) + e(119, 2, 11, 7, '#8fcc58', 3) + f('M22 116Q36 100 50 108Q42 118 22 116Z', '#7db24a') + l('M136 116L128 130L138 142M66 150L76 160', dk, 4);
    case 'dragon': return p('M22 196Q-2 150 30 138Q56 134 58 156Q46 150 42 164Q50 182 92 176Q128 170 116 138Q104 112 76 100Q64 60 104 50L140 104Q166 134 156 172Q140 210 84 208Q44 210 22 196Z', main) + l('M94 104Q134 128 132 164Q124 192 78 192', sub, 13) + l('M100 116L118 108M116 132L134 124M126 152L145 150M118 172L136 180M98 184L108 200', tone(sub, -0.25), 3)
      + p('M78 94L52 88L66 76L44 62L70 58L62 34L88 46Z', sub) + o('M94 42Q74 22 78 2M112 38Q104 18 118 0M84 22L70 16', '#f0d890', 6) + p('M74 74Q78 34 118 36Q136 38 146 54Q176 56 186 72Q186 90 160 94Q134 104 106 104Q78 100 74 74Z', main) + f('M88 60Q100 44 122 46Q104 54 100 72Z', lt, 0.6) + l('M130 92Q156 92 182 80', INK, 3.5) + f('M142 91L147 101L152 89ZM164 86L169 95L173 83Z', '#fff') + e(176, 66, 3, 2.5, INK, 0)
      + yokaiEye(124, 64) + l('M112 50L136 56', INK, 5) + l('M170 78Q196 92 188 124M154 92Q164 116 152 132', '#f0d890', 4) + e(38, 146, 13, 13, '#8fe8ff', 3.5) + e(34, 142, 4, 4, '#fff', 0);
    case 'spider': { const legs = [[-70, 30], [-84, 62], [-78, 96], [-56, 120]].map(([x, y], i) => o(`M100 128Q${100 + x * 0.7} ${70 + i * 18} ${100 + x} ${86 + y}`, dk, 9)).join('');
      const horn = s.head === 'horns' ? p('M62 74Q30 58 34 18Q52 44 82 52ZM138 74Q170 58 166 18Q148 44 118 52Z', sub) : '';
      return e(74, 118, 56, 48, dk) + l('M40 100Q74 78 108 100M34 122Q74 104 114 122M42 144Q74 130 106 144', sub, 7) + legs + `<g transform="translate(200 0) scale(-1 1)">${legs}</g>` + horn + e(108, 108, 46, 42, main) + f('M74 92Q84 72 108 70Q88 82 84 104Z', lt, 0.6)
        + e(88, 98, 10, 11, '#ffe45c', 3) + e(124, 98, 10, 11, '#ffe45c', 3) + e(90, 100, 4, 6, INK, 0) + e(126, 100, 4, 6, INK, 0) + e(74, 84, 5, 5, '#ff6a5a', 2.5) + e(106, 80, 5, 5, '#ff6a5a', 2.5) + e(138, 84, 5, 5, '#ff6a5a', 2.5)
        + p('M84 122Q106 114 132 122Q128 140 108 141Q88 140 84 122Z', '#5a1826', 3.5) + f('M90 121L97 138L103 121ZM114 121L120 138L127 121Z', '#fff'); }
    case 'snowball': return e(100, 196, 84, 13, tone(sub, -0.1), 0).replace('stroke="none"', 'stroke="none" opacity=".45"') + e(100, 112, 90, 90, main, 5) + f('M16 128Q26 196 100 200Q172 198 186 128Q166 172 104 176Q44 176 16 128Z', sub, 0.55)
      + l('M44 66Q70 34 112 36M34 92Q38 82 42 76', '#fff', 9) + l('M60 118Q84 104 108 114M118 78Q138 72 152 86M74 152Q100 160 126 148M140 124Q152 122 160 130', sub, 5) + o('M146 58L176 30M164 42L180 44M164 42L160 24', '#6a4a34', 6) + p('M58 92L70 84L78 94L66 102ZM112 132L126 128L130 140L116 144Z', '#8a9ab0', 3)
      + e(24, 190, 13, 11, main, 4) + e(178, 192, 10, 8, main, 4) + e(6, 200, 6, 5, main, 3);
    case 'bones': return e(100, 200, 82, 10, INK, 0).replace('stroke="none"', 'stroke="none" opacity=".3"') + o('M28 190L118 156M170 188L74 160M52 198L150 192M92 150L132 194', sub, 13) + [[28, 190], [118, 156], [170, 188], [74, 160], [52, 198], [150, 192]].map(([x, y]) => e(x - 4, y - 4, 7, 7, sub, 3) + e(x + 4, y + 4, 7, 7, sub, 3)).join('')
      + p('M62 150Q56 104 100 102Q146 104 140 150Q138 164 124 164L122 176L82 176L80 164Q64 164 62 150Z', sub) + e(84, 140, 11, 13, INK, 0) + e(119, 140, 11, 13, INK, 0) + e(86, 141, 3.5, 4, main, 0) + e(117, 141, 3.5, 4, main, 0) + p('M101 150L95 160L107 160Z', INK, 0) + l('M92 166V176M102 166V176M112 166V176', INK, 3)
      + p('M34 118Q58 86 102 84Q132 86 158 104L150 114Q96 98 42 128Z', main) + o('M160 200L186 128', STEEL, 6);
    case 'wall': return p('M30 206L36 34Q100 14 164 34L170 206Z', main) + f('M36 34Q60 26 78 23L70 206H30Z', dk, 0.45) + l('M36 72H164M34 116H167M32 160H168M72 28V72M124 25V72M54 72V116M100 72V116M146 72V116M74 116V160M126 116V160M52 160V204M102 160V204M148 160V204', tone(main, -0.18), 3)
      + p('M58 76Q76 66 92 80Q88 98 72 97Q58 94 58 76ZM112 80Q128 66 146 76Q146 94 132 97Q116 98 112 80Z', '#fff', 3.5) + e(80, 85, 6, 8, INK, 0) + e(124, 85, 6, 8, INK, 0) + l('M54 66L92 72M150 66L112 72', sub, 7) + p('M72 124Q102 114 134 124Q130 146 102 148Q76 146 72 124Z', sub, 3.5) + f('M80 123h12v11h-12ZM98 121h12v12h-12ZM115 122h12v11h-12Z', '#f4ecd8') + p('M34 130Q4 134 8 164Q22 176 38 160ZM166 130Q196 134 192 164Q178 176 162 160Z', main);
    case 'umbrella': return o('M100 120L100 196', WOOD, 9) + p('M84 196L74 208L122 208L112 196Z', WOOD) + p('M80 206H120V213H80Z', '#3a2a2a', 2) + p('M100 4Q136 46 166 132Q134 120 100 128Q66 120 34 132Q64 46 100 4Z', main) + l('M100 6L68 122M100 6L132 122M100 6L100 126', dk, 3) + f('M100 8Q70 50 46 122L62 120Q78 56 100 8Z', lt, 0.5) + l('M52 90Q100 76 148 90', sub, 6)
      + e(104, 72, 22, 20, '#fff') + e(110, 73, 9, 11, INK, 0) + e(113, 69, 3, 3.5, '#fff', 0) + p('M72 104Q104 96 136 104Q130 118 104 119Q78 118 72 104Z', '#5a1826', 3.5) + p('M100 112Q124 112 128 134Q130 164 116 168Q104 164 106 140Z', '#f06a7a', 3.5) + l('M114 120Q120 136 116 156', '#b8304a', 3) + o('M44 124Q24 140 22 160M156 124Q176 138 182 156', '#e8c8a0', 6);
    case 'wheel': { const fire = [[30, 66, 1], [62, 30, 1.15], [104, 16, 1.25], [148, 34, 1.15], [178, 74, 1], [22, 120, 0.9]].map(([x, y, k]) => `<g transform="translate(${x} ${y}) scale(${k})">${p('M0 -34Q24 -8 18 14Q0 32 -18 14Q-22 -6 0 -34Z', main, 3.5)}${f('M0 -12Q10 4 0 18Q-10 6 0 -12Z', sub)}</g>`).join('');
      return fire + e(100, 128, 80, 80, WOOD) + `<circle cx="100" cy="128" r="62" fill="#5a3422" stroke="${INK}" stroke-width="4"/>` + Array.from({ length: 8 }, (_, i) => `<path d="M100 128L${100 + 64 * Math.cos(i * 0.785 + 0.39)} ${128 + 64 * Math.sin(i * 0.785 + 0.39)}" stroke="#a8743c" stroke-width="9"/>`).join('')
        + e(104, 128, 42, 42, '#e0a078') + yokaiEye(90, 118, '#fff') + yokaiEye(122, 118, '#fff') + l('M76 102L100 112M136 102L113 112', INK, 7) + p('M82 140Q104 130 130 140Q126 158 106 159Q86 158 82 140Z', '#5a1826', 3.5) + f('M90 139L96 150L102 138ZM112 138L118 150L124 139Z', '#fff') + p('M94 124Q106 120 116 126Q114 136 104 136Q94 134 94 124Z', '#c87a50', 2.5); }
    case 'wave': return p('M24 206Q20 60 100 20Q180 60 176 206Z', main) + f('M36 200Q34 84 96 30Q64 90 70 200Z', lt, 0.45) + e(82, 92, 15, 18, '#fff', 3.5) + e(124, 92, 15, 18, '#fff', 3.5) + e(86, 95, 7, 10, '#c83a3a', 0) + e(128, 95, 7, 10, '#c83a3a', 0) + p('M78 130Q104 120 132 130Q126 146 104 147Q84 146 78 130Z', '#0f1e30', 3)
      + p('M-4 210Q0 168 26 172Q18 150 44 148Q70 150 62 176Q84 160 104 176Q124 156 146 174Q138 148 164 150Q188 154 178 174Q202 172 206 210Z', sub) + l('M12 190Q28 180 40 194M60 192Q78 178 96 194M122 192Q140 180 158 194', '#fff', 5, 0.8) + o('M40 130Q14 124 10 100', main, 14) + o('M162 130Q188 122 190 98', main, 14);
    case 'centipede': { const pts = [[36, 178], [66, 192], [100, 190], [126, 172], [132, 142], [112, 118], [84, 104]];
      return pts.map(([x, y], i) => l(`M${x} ${y}L${x + (i < 4 ? -8 : 34)} ${y + (i < 4 ? 22 : 6)}M${x} ${y}L${x + (i < 4 ? 8 : -34)} ${y + (i < 4 ? -30 : -4)}`, INK, 9) + l(`M${x} ${y}L${x + (i < 4 ? -8 : 34)} ${y + (i < 4 ? 22 : 6)}M${x} ${y}L${x + (i < 4 ? 8 : -34)} ${y + (i < 4 ? -30 : -4)}`, sub, 4)).join('') + pts.map(([x, y]) => e(x, y, 24, 20, main) + l(`M${x - 12} ${y - 8}Q${x} ${y - 14} ${x + 12} ${y - 8}`, lt, 4)).join('')
        + l('M84 44Q60 8 30 14M128 42Q148 4 178 12', INK, 8) + l('M84 44Q60 8 30 14M128 42Q148 4 178 12', sub, 4) + p('M60 74Q58 36 106 34Q152 36 152 76Q148 108 106 110Q64 108 60 74Z', main) + f('M72 62Q80 44 104 44Q86 54 84 76Z', lt, 0.6) + yokaiEye(90, 72) + yokaiEye(126, 72) + p('M76 98Q58 116 72 134Q80 120 92 108ZM136 98Q156 116 142 134Q132 120 122 108Z', sub, 3.5); }
    case 'beast': return beast(s, dk, lt);
    case 'lantern': return l('M100 -4V14', WOOD, 6) + p('M66 14H134V28H66ZM66 184H134V198H66Z', '#3a2a2a') + p('M64 28Q100 18 136 28Q172 62 172 106Q172 152 136 184Q100 194 64 184Q28 152 28 106Q28 62 64 28Z', main) + f('M64 28Q100 18 136 28Q172 62 172 106Q172 152 136 184Q160 146 158 106Q156 60 122 25Z', dk, 0.45) + f('M44 78Q52 46 78 38Q58 70 56 116Q46 100 44 78Z', sub, 0.75) + l('M46 54Q100 40 154 54M32 82Q100 66 168 82M29 134Q100 154 171 134M46 162Q100 178 154 162', tone(main, -0.25), 3)
      + e(78, 88, 15, 16, '#fff', 3.5) + e(126, 88, 15, 16, '#fff', 3.5) + e(83, 91, 6, 8, INK, 0) + e(131, 91, 6, 8, INK, 0) + p('M50 122Q100 108 154 122Q150 146 102 148Q56 146 50 122Z', '#5a1826', 3.5) + p('M88 134Q122 126 136 140Q152 178 132 204Q112 204 106 176Q102 152 88 134Z', '#f06a7a', 3.5) + l('M118 146Q128 168 126 188', '#b8304a', 3);
    case 'serpent': {
      const head = (x: number, y: number, k: number, a: number, big = false) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})">${(big ? o('M-22 -26Q-40 -48 -30 -70M8 -30Q4 -54 22 -68', '#f0d890', 6) : '') + p('M-44 0Q-44 -34 -4 -36Q24 -36 34 -20Q58 -16 66 0Q62 18 34 20Q8 34 -16 28Q-44 24 -44 0Z', main) + f('M-30 -10Q-22 -28 0 -28Q-18 -18 -20 4Z', lt, 0.6) + p('M4 14Q34 16 62 4Q58 20 34 22Q16 30 0 26Z', sub, 3) + f('M28 13L33 25L39 11ZM48 9L52 19L57 6Z', '#fff') + e(58, -3, 3, 2.5, INK, 0) + yokaiEye(8, -10) + l('M-6 -24L20 -17', INK, 5) + l('M64 6Q80 8 84 0M76 6Q84 12 86 18', '#ff5a6a', 3)}</g>`;
      const neck = (d: string, w: number) => l(d, INK, w + 8) + l(d, main, w) + l(d, sub, w * 0.34, 0.9) + `<path d="${d}" fill="none" stroke="${dk}" stroke-width="${w * 0.36}" stroke-dasharray="3 11" opacity=".8"/>`;
      if ((s.tails ?? 1) > 1) { // the great serpent: eight necks out of one coil
        const necks = [[20, 78], [44, 42], [82, 22], [128, 24], [164, 50]];
        return necks.map(([x, y]) => neck(`M100 190Q${(x + 100) / 2 - 10} 120 ${x} ${y + 12}`, 17)).join('') + necks.map(([x, y], i) => (i < 2 ? `<g transform="translate(${x} ${y}) scale(-1 1) translate(${-x} ${-y})">${head(x, y, 0.56, 0)}</g>` : head(x, y, 0.56, 0))).join('')
          + neck('M52 196Q60 128 22 126', 20) + `<g transform="translate(22 122) scale(-1 1) translate(-22 -122)">${head(22, 122, 0.62, 6)}</g>` + neck('M148 196Q150 136 168 122', 20) + head(166, 112, 0.62, 4) + neck('M100 200Q74 128 104 96', 30) + head(108, 86, 0.95, 0, true) + p('M10 208Q12 176 56 182Q100 166 144 182Q190 176 192 208Z', main) + l('M34 198Q100 180 168 198', sub, 8);
      }
      return neck('M178 196Q196 176 170 168Q120 158 60 176', 22) + neck('M40 196Q110 214 160 194', 34) + neck('M40 192Q8 160 60 146Q132 134 122 106Q112 86 84 82', 32) + p('M38 98L22 84L46 84L40 64L62 72Z', sub, 3) + head(96, 78, 1.02, 0, true); }
    default: return deepMonster(s);
  }
}
/** Four-legged and climbing creatures: wolf, boar, bear, ape and tanuki. */
function beast(s: SpriteSpec, dk: string, lt: string): string {
  const { main, sub } = s, claws = (x: number, y: number) => l(`M${x - 8} ${y}l-2 9M${x} ${y + 2}l0 9M${x + 8} ${y}l2 9`, '#fff6e4', 4), brow = (d: string) => l(d, INK, 7);
  switch (s.kin) {
    // the brothers on the wind: a long body in a whirl, and in the paws what each of them is there for: a stick to trip with, two sickles, a jar of salve
    case 'weasel': { const gust = (d: string, w: number) => l(d, '#e8fbff', w, 0.85), blade = (x: number, y: number, a: number) => `<g transform="translate(${x} ${y}) rotate(${a})">${o('M0 14V-26', WOOD, 6)}${p('M-4 -28Q34 -46 56 -14Q28 -28 -2 -16Z', '#dfe8f2', 3.5)}</g>`;
      const held = s.weapon === 'club' ? o('M128 176L186 196', WOOD, 10) + o('M120 142Q136 156 134 176', main, 13) + o('M78 146Q100 164 118 172', main, 13)
        : s.weapon === 'dual' ? blade(154, 118, 14) + blade(40, 122, -66) + o('M126 138Q146 136 152 124', main, 13) + o('M76 140Q56 138 46 128', main, 13)
          : p('M112 148Q106 184 130 186H152Q176 184 170 148Z', '#b8643a', 4) + p('M108 138H174V152H108Z', '#f4e4c0', 3.5) + l('M130 162V178M122 170H138', '#fff', 5) + o('M82 142Q96 160 112 160', main, 13);
      return gust('M10 196Q60 214 120 204Q182 194 190 172M22 178Q70 194 96 192M4 60Q26 44 50 52M168 34Q190 40 196 60', 6) + p('M74 180Q30 196 14 160Q2 118 34 92Q26 128 44 146Q62 160 88 156Z', main) + p('M34 92Q12 104 12 134Q24 128 32 116Z', sub, 3)
        + p('M70 126Q58 174 78 200Q100 210 124 200Q142 172 130 126Z', main) + p('M84 132Q78 172 92 194Q104 200 114 192Q124 166 118 132Z', sub, 0) + e(82, 202, 15, 8, main) + e(120, 202, 15, 8, main)
        + e(62, 44, 15, 15, main) + e(134, 40, 15, 15, main) + e(62, 45, 7, 7, sub, 0) + e(134, 41, 7, 7, sub, 0) + p('M48 82Q46 36 98 34Q142 34 150 70Q170 82 178 94Q168 112 134 116Q104 126 76 116Q50 106 48 82Z', main) + f('M60 68Q68 46 96 44Q78 54 74 78Z', lt, 0.6) + p('M96 98Q124 82 176 93Q168 111 134 115Q110 118 96 98Z', sub, 0)
        + e(177, 92, 6, 5, INK, 0) + e(92, 78, 8, 10, INK, 0) + e(136, 74, 7, 9, INK, 0) + e(95, 74, 2.8, 3.2, '#fff', 0) + e(138, 70, 2.8, 3.2, '#fff', 0) + l('M78 62L98 64M146 58L130 61', INK, 5) + l('M146 104Q156 106 166 101', INK, 3) + f('M150 104L154 113L158 103Z', '#fff') + held; }
    case 'tanuki': return p('M58 176Q6 178 6 132Q10 104 36 112Q62 122 74 156Z', main) + l('M12 118Q26 128 22 146M28 110Q46 126 42 160', sub, 9) + p('M70 180L64 206L94 206L98 188ZM106 188L110 206L140 206L134 180Z', sub) + p('M58 180Q48 116 102 110Q156 116 146 180Q102 208 58 180Z', main) + e(103, 164, 32, 30, '#f3e6c8', 3) + o('M66 134Q44 146 48 164', sub, 13) + o('M138 134Q160 132 164 112', sub, 13) + p('M156 104Q150 82 166 66Q188 78 184 100Q174 114 156 104Z', '#7db24a', 3.5) + l('M160 106L174 78', '#4a7a2a', 3)
      + e(60, 40, 14, 14, main) + e(144, 40, 14, 14, main) + e(60, 41, 6, 6, sub, 0) + e(144, 41, 6, 6, sub, 0) + p('M46 80Q46 32 102 32Q158 32 158 80Q156 120 102 122Q48 120 46 80Z', main) + f('M58 66Q68 42 96 42Q74 52 72 80Z', lt, 0.6) + p('M58 78Q74 62 92 74Q96 92 78 98Q58 98 58 78ZM112 74Q130 62 146 78Q146 98 126 98Q108 92 112 74Z', sub, 0) + e(79, 82, 7, 9, '#fff', 0) + e(125, 82, 7, 9, '#fff', 0) + e(81, 83, 4, 6, INK, 0) + e(127, 83, 4, 6, INK, 0) + p('M84 100Q102 88 122 100Q118 116 102 117Q86 116 84 100Z', '#f3e6c8', 3) + e(102, 96, 7, 5, INK, 0) + l('M94 107Q102 113 110 107', INK, 3) + p('M92 34Q84 8 106 -2Q124 12 114 34Z', '#8fcc58', 3.5) + l('M103 32L106 8', '#4a7a2a', 3);
    case 'boar': return p('M18 150L-2 132L20 126L8 100L34 104L32 76L58 90L66 60L84 84L104 62L108 90Z', dk) + p('M20 190Q4 116 66 98Q142 88 160 142L166 206L138 206L130 182L72 184L68 206L38 206L34 190Z', main) + f('M20 190Q4 116 66 98Q36 126 42 190Z', dk, 0.7) + p('M36 196H70V208H36ZM136 196H168V208H136Z', INK, 0) + o('M22 150Q2 158 8 172', main, 6)
      + p('M84 66L74 36L104 52ZM140 54L160 28L164 64Z', main) + p('M70 98Q70 50 120 50Q168 52 172 96Q172 138 122 142Q72 138 70 98Z', main) + f('M82 84Q90 60 118 60Q98 72 94 98Z', lt, 0.6) + p('M112 104Q114 88 146 88Q178 90 178 108Q176 130 146 130Q114 128 112 104Z', sub, 3.5) + e(140, 106, 5, 8, INK, 0) + e(160, 106, 5, 8, INK, 0)
      + p('M116 130Q98 116 98 88Q116 100 128 122ZM174 128Q190 112 186 86Q172 98 162 120Z', '#fff8e4', 3.5) + yokaiEye(104, 80) + yokaiEye(144, 76) + brow('M90 64L116 74M160 60L134 70');
    case 'bear': return p('M60 176L52 206L96 206L98 184ZM104 184L108 206L152 206L142 176Z', dk) + p('M46 190Q34 112 100 104Q168 112 154 190Q100 208 46 190Z', main) + f('M46 190Q34 112 84 105Q58 130 66 196Z', dk, 0.6) + p('M66 128Q100 162 136 128Q134 152 101 158Q70 152 66 128Z', sub, 3.5)
      + o('M54 130Q18 122 18 84', main, 26) + o('M146 130Q184 136 186 160', main, 26) + e(18, 78, 18, 17, main) + e(186, 164, 18, 17, main) + claws(18, 62).replace(/l-2 9/, 'l-3 -9').replace(/l0 9/, 'l0 -10').replace(/l2 9/, 'l3 -9') + claws(186, 176)
      + e(58, 36, 17, 17, main) + e(142, 36, 17, 17, main) + e(58, 38, 8, 8, sub, 0) + e(142, 38, 8, 8, sub, 0) + p('M46 74Q46 26 100 26Q154 26 154 74Q154 118 100 120Q46 118 46 74Z', main) + f('M58 62Q66 36 96 36Q74 48 72 76Z', lt, 0.6) + p('M78 94Q80 76 108 76Q136 78 136 96Q134 116 108 117Q80 114 78 94Z', sub, 3.5) + p('M96 80Q108 74 120 80Q118 91 108 92Q98 91 96 80Z', INK, 0) + p('M90 100Q108 94 126 100Q122 114 108 114Q94 113 90 100Z', '#6a1c28', 3) + f('M94 100L99 109L103 99ZM113 99L118 109L122 100Z', '#fff') + yokaiEye(84, 66) + yokaiEye(126, 66) + brow('M70 50L96 60M142 50L116 60');
    case 'ape': return o('M46 178Q14 176 16 146Q22 130 36 136', main, 9) + p('M64 170L54 206L92 206L98 184ZM102 184L108 206L146 206L136 170Z', dk) + p('M56 182Q48 116 100 110Q152 116 144 182Q100 198 56 182Z', main) + p('M78 134Q100 122 124 134L122 176Q100 184 80 176Z', sub, 3) + o('M60 128Q28 140 32 184', main, 20) + o('M140 128Q170 116 172 82', main, 20) + e(32, 190, 12, 11, sub) + e(174, 74, 13, 12, sub) + p('M160 66Q160 44 182 46Q200 52 194 70Q184 80 168 76Z', '#9a94a4') + l('M170 56L184 62', '#c8c4d0', 4)
      + e(46, 76, 13, 16, sub) + e(154, 76, 13, 16, sub) + p('M50 78Q46 24 100 22Q154 24 150 78Q148 120 100 122Q52 120 50 78Z', main) + f('M60 62Q68 36 96 32Q74 48 72 76Z', lt, 0.6) + p('M62 78Q58 52 82 52Q96 54 100 62Q104 54 120 52Q142 52 138 78Q138 114 100 116Q62 114 62 78Z', sub, 3.5) + yokaiEye(82, 76, '#fff') + yokaiEye(118, 76, '#fff') + brow('M70 62L94 68M132 62L107 68') + f('M95 88h4v5h-4ZM103 88h4v5h-4Z', INK) + p('M78 98Q100 92 124 98Q120 112 101 112Q82 111 78 98Z', '#6a1c28', 3) + f('M84 97L88 106L93 97ZM109 97L113 106L118 97Z', '#fff');
    default: return p('M58 170Q8 158 10 88Q30 104 42 100Q70 122 78 156Z', main) + p('M12 92Q10 118 26 138Q28 118 42 102Q28 104 12 92Z', sub, 3) + p('M50 206Q44 146 92 130Q142 126 146 166L150 206L124 206L118 182L98 184L92 206Z', main) + f('M50 206Q44 146 92 130Q66 158 72 206Z', dk, 0.6) + claws(70, 200) + claws(138, 200)
      + p('M50 60L46 4L92 36ZM126 34L148 2L154 58Z', main) + f('M58 46L56 22L78 40ZM136 38L145 18L148 48Z', dk) + p('M44 92L28 90L42 76L28 62L48 60Q58 30 102 30Q146 32 152 66Q180 78 188 92Q186 110 160 114Q148 122 132 122L126 140L110 126L94 142L84 122L62 132L62 114L40 114Z', main) + f('M60 72Q70 42 100 40Q80 54 78 84Z', lt, 0.6)
      + p('M106 100Q138 80 187 90Q184 108 160 112Q132 124 108 118Z', sub, 3) + p('M122 108Q150 108 178 98Q172 112 156 112Q136 120 122 108Z', '#6a1c28', 2.5) + f('M130 107L134 117L139 106ZM160 103L164 112L169 100Z', '#fff') + e(184, 88, 8, 6, INK, 0) + yokaiEye(92, 78) + yokaiEye(132, 74) + brow('M76 62L104 72M148 58L122 66');
  }
}
/** What sets the later forms of a creature apart at a glance: a glow of spirit fire behind it, and for the legends a golden halo. */
function omen(s: SpriteSpec): string {
  const wisp = (x: number, y: number, k: number, a: number) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})">${f('M0 -30Q20 -10 14 10Q0 26 -14 10Q-20 -8 0 -30Z', s.aura!, 0.85)}${f('M0 -10Q8 2 0 12Q-8 4 0 -10Z', '#fff', 0.75)}</g>`;
  const halo = s.crown ? `<g fill="none" stroke="${GOLD}"><circle cx="100" cy="76" r="80" stroke-width="7"/><circle cx="100" cy="76" r="68" stroke-width="2" stroke-dasharray="4 8"/></g>` + Array.from({ length: 12 }, (_, i) => `<path d="M-6 -84L0 -100L6 -84Z" transform="translate(100 76) rotate(${i * 30})" fill="${GOLD}" stroke="${INK}" stroke-width="2"/>`).join('') : '';
  return f('M100 -6Q196 6 204 110Q200 204 100 210Q0 204 -4 110Q4 6 100 -6Z', s.aura!, 0.22) + halo + wisp(6, 34, 0.9, -18) + wisp(194, 30, 0.8, 16) + wisp(-2, 118, 0.7, -8) + wisp(200, 132, 0.75, 10);
}
function tenma(s: SpriteSpec): string {
  const { main, sub } = s, robe = '#40286e';
  const rays = Array.from({ length: 20 }, (_, i) => `<path d="M-5 -78L0 ${i % 2 ? -98 : -88}L5 -78Z" transform="translate(100 78) rotate(${i * 18})" fill="${GOLD}" stroke="${INK}" stroke-width="2"/>`).join('');
  const wing = p('M86 112Q40 84 -34 14Q-40 50 -22 68Q-46 72 -34 100Q-18 108 -12 112Q-26 122 -10 138Q10 146 24 142Q22 158 42 160Q70 158 88 144Z', main, 3.5) + l('M82 120Q34 92 -20 40M80 128Q34 112 -20 88M82 136Q44 130 4 126', '#c4b2e4', 4);
  const arm = o('M80 124Q40 142 22 116', robe, 13) + e(20, 108, 8, 8, '#fff', 3) + e(18, 88, 13, 13, sub, 3) + e(14, 83, 4, 4, '#fff', 0);
  const mirror = (g: string) => g + `<g transform="translate(200 0) scale(-1 1)">${g}</g>`;
  return mirror(wing) + rays + `<circle cx="100" cy="78" r="70" fill="#5a2a94" opacity=".55" stroke="${GOLD}" stroke-width="7"/><circle cx="100" cy="78" r="58" fill="none" stroke="#e6a8ff" stroke-width="2" stroke-dasharray="3 9"/>`
    + p('M62 64Q42 130 54 186L146 186Q158 130 138 64Z', '#2c2048', 3) + p('M74 118Q100 108 126 118L156 206Q140 198 130 214Q116 202 100 218Q84 202 70 214Q60 198 44 206Z', robe) + f('M112 116L126 118L156 206Q140 198 130 214Z', '#6a48a8', 0.7) + p('M86 116L114 116L110 176L100 194L90 176Z', sub, 3.5) + l('M76 118L100 146L124 118', GOLD, 7) + e(100, 152, 9, 9, '#ff5a86', 3) + mirror(arm)
    + p('M66 82Q64 46 100 44Q136 46 134 82Q132 116 100 122Q68 116 66 82Z', '#fffafc', 3.5) + l('M76 86Q85 80 92 88M108 88Q115 80 124 86', '#b01858', 5) + p('M100 60Q108 68 100 78Q92 68 100 60Z', '#ff3a78', 2) + l('M92 106Q100 110 108 106', '#b01858', 4) + l('M78 96L78 108M122 96L122 108', sub, 4)
    + p('M62 62L54 18L78 38L88 4L100 30L112 4L122 38L146 18L138 62Q100 40 62 62Z', GOLD, 3.5) + e(100, 42, 7, 7, sub, 3) + e(76, 48, 4, 4, '#6fe0ff', 2) + e(124, 48, 4, 4, '#6fe0ff', 2);
}
const cache = new Map<string, string>();
const uri = (key: string, make: () => string) => { let u = cache.get(key); if (!u) cache.set(key, (u = `data:image/svg+xml,${encodeURIComponent(make())}`)); return u; };
export const isBig = (s: SpriteSpec) => s.body === 'tenma';
/** Ogres stand a head taller than people. */
export const isTall = (s: SpriteSpec) => s.body === 'oni';
export const figureUrl = (id: string, s: SpriteSpec) => uri(id, () => {
  const art = s.body === 'tenma' ? tenma(s) : (s.aura ? omen(s) : '') + (['samurai', 'robe', 'ninja'].includes(s.body) ? humanoid(s) : monster(s));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${isBig(s) ? '-48 -22 296 244' : '-6 -10 212 224'}" width="424" height="448"><g stroke-linejoin="round" stroke-linecap="round">${art}</g></svg>`;
});

/** What a party finds in a labyrinth, drawn in the same box as the figures it stands beside. */
const prop = (art: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 -10 212 224" width="424" height="448"><g stroke-linejoin="round" stroke-linecap="round">${art}</g></svg>`;
export const chestUrl = (s: SpriteSpec, open: boolean) => uri(`chest:${s.main}${open}`, () => prop(chestArt(s.main, s.sub, open)));
export const stairsUrl = (tint: string) => uri(`stairs:${tint}`, () => prop(stairsArt(tint)));

// ---------- battle scenes ----------
const SCENES: Record<Terrain, { sky: [string, string]; far: string; mid: string; near: string; ground: [string, string]; glow: string }> = {
  plain: { sky: ['#4f9fe0', '#dff2fb'], far: '#9dbfdd', mid: '#7fb884', near: '#4f9a5c', ground: ['#a5cf74', '#6fa24c'], glow: '#fff7d8' },
  castle: { sky: ['#e2785a', '#fde3b0'], far: '#d49a94', mid: '#a8707e', near: '#7c5068', ground: ['#dcbf92', '#b08c62'], glow: '#fff1c4' },
  forest: { sky: ['#3f8f9c', '#d4eedc'], far: '#7db3a4', mid: '#3f8469', near: '#215a48', ground: ['#83ae62', '#4a7c40'], glow: '#f4ffd4' },
  mountain: { sky: ['#5c86cc', '#e8f0fa'], far: '#a3b4d6', mid: '#7488b4', near: '#5a7468', ground: ['#adc094', '#7a946a'], glow: '#ffffff' },
  cave: { sky: ['#17122a', '#4b3c70'], far: '#3a2e5a', mid: '#2c2248', near: '#1e1736', ground: ['#75648c', '#443658'], glow: '#b48cff' },
  waste: { sky: ['#a8607c', '#fbd8a4'], far: '#cd9a90', mid: '#a87870', near: '#86605c', ground: ['#e6c78e', '#ba965e'], glow: '#fff0c0' },
  sea: { sky: ['#3490ea', '#d8f3ff'], far: '#7ab8ea', mid: '#3f8edb', near: '#2a72c0', ground: ['#f3e5b4', '#d2b67a'], glow: '#ffffff' },
  heaven: { sky: ['#1d1048', '#d67cc8'], far: '#a868cc', mid: '#e2a4dc', near: '#f8d4ee', ground: ['#fff6fd', '#dcbfe8'], glow: '#ffe9a0' },
  ...HALLS,
};
export const sceneUrl = (t: Terrain) => uri(`scene:${t}`, () => {
  const c = SCENES[t], G = 500, hall = t in HALLS;
  let seed = 11 + t.length * 97;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const ridge = (base: number, amp: number, step: number, sharp: boolean) => {
    let d = `M-60 ${G + 40}L-60 ${base}`;
    for (let x = -60; x < 1660; x += step) { const h = base - amp * (0.35 + r() * 0.65); d += sharp ? `L${x + step / 2} ${h}L${x + step} ${base - amp * 0.15 * r()}` : `Q${x + step / 2} ${h} ${x + step} ${base}`; }
    return `${d}L1660 ${G + 40}Z`;
  };
  const cloud = (x: number, y: number, k: number, op: number) => `<g transform="translate(${x} ${y}) scale(${k})" fill="#fff" opacity="${op}"><path d="M-120 20Q-130 -10 -90 -12Q-80 -50 -34 -40Q0 -72 40 -40Q84 -48 92 -10Q130 -8 122 20Z"/></g>`;
  const sharp = ['mountain', 'cave', 'waste', 'castle'].includes(t);
  const keep = t !== 'castle' ? '' : `<g transform="translate(800 0)"><path d="M-190 510L-150 390L150 390L190 510Z" fill="#8f7480"/>${[[352, 130], [280, 98], [216, 66]].map(([y, w]) => `<path d="M${-w} ${y}h${w * 2}v44h${-w * 2}Z" fill="#fbeedd"/><path d="M${-w - 34} ${y + 6}Q${-w} ${y - 4} ${-w + 22} ${y - 34}L${w - 22} ${y - 34}Q${w} ${y - 4} ${w + 34} ${y + 6}Z" fill="#59405a"/>${Array.from({ length: Math.floor(w / 18) }, (_, i) => `<rect x="${-w + 18 + i * 36}" y="${y + 14}" width="12" height="18" fill="#59405a"/>`).join('')}`).join('')}</g>`;
  const trees = t === 'forest' || t === 'plain' ? Array.from({ length: t === 'forest' ? 34 : 16 }, (_, i) => { const x = i * (t === 'forest' ? 50 : 106) + r() * 30, h = (t === 'forest' ? 120 : 60) + r() * 50; return `<path d="M${x} ${G - h}Q${x + 44} ${G - h * 0.45} ${x + 34} ${G + 6}L${x - 34} ${G + 6}Q${x - 44} ${G - h * 0.45} ${x} ${G - h}Z" fill="${i % 2 ? c.near : tone(c.near, 0.12)}"/>`; }).join('') : '';
  const waves = t === 'sea' ? Array.from({ length: 34 }, () => { const x = r() * 1600, y = 400 + r() * 96; return `<path d="M${x} ${y}q14 -5 28 0t28 0" stroke="#fff" stroke-width="3" fill="none" opacity=".5"/>`; }).join('') : '';
  const stars = t === 'heaven' || t === 'cave' ? Array.from({ length: 70 }, () => `<circle cx="${r() * 1600}" cy="${r() * 330}" r="${1 + r() * 2.4}" fill="${c.glow}" opacity="${0.3 + r() * 0.6}"/>`).join('') : '';
  const tufts = t === 'heaven' ? Array.from({ length: 12 }, (_, i) => cloud(i * 150, 520 + r() * 40, 0.9, 0.75)).join('') : Array.from({ length: 80 }, () => { const y = G + 20 + r() * 380, k = 0.6 + (y - G) / 260, x = r() * 1600; return `<path d="M${x} ${y}q${6 * k} ${-16 * k} ${10 * k} 0q${7 * k} ${-12 * k} ${12 * k} 0Z" fill="${r() > 0.5 ? c.near : tone(c.ground[1], -0.15)}" opacity=".28"/>`; }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${c.sky[0]}"/><stop offset="1" stop-color="${c.sky[1]}"/></linearGradient><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${c.ground[0]}"/><stop offset="1" stop-color="${c.ground[1]}"/></linearGradient><radialGradient id="q"><stop stop-color="${c.glow}"/><stop offset=".3" stop-color="${c.glow}" stop-opacity=".55"/><stop offset="1" stop-color="${c.glow}" stop-opacity="0"/></radialGradient></defs>
<path d="M0 0h1600v520H0Z" fill="url(#s)"/><circle cx="1010" cy="190" r="${t === 'heaven' ? 300 : 210}" fill="url(#q)"/>${stars}${t === 'cave' ? `<path d="M0 0${Array.from({ length: 22 }, (_, i) => `L${i * 76 + 38} ${70 + r() * 170}L${i * 76 + 76} ${20 + r() * 20}`).join('')}L1660 0Z" fill="${c.near}"/>` : hall ? '' : cloud(260, 150, 1.1, 0.75) + cloud(760, 90, 0.7, 0.55) + cloud(1330, 210, 1, 0.7)}
<path d="${ridge(470, sharp ? 270 : 170, 250, sharp)}" fill="${c.far}"/><path d="${ridge(500, sharp ? 150 : 100, 190, sharp)}" fill="${c.mid}"/>${keep}${trees}${waves}${hall ? hallDecor(t as Hall, r) : ''}<path d="M0 ${G}Q420 ${G - 18} 800 ${G}T1600 ${G}V900H0Z" fill="url(#g)"/><path d="M0 ${G}Q420 ${G - 18} 800 ${G}T1600 ${G}v26Q1200 ${G + 48} 800 ${G + 28}T0 ${G + 28}Z" fill="#fff" opacity=".16"/>${tufts}</svg>`;
});

// ---------- card art ----------
/** Backdrop per school, so a hand can be read at a glance. */
const SCHOOL_BG: Record<CardDef['school'], [string, string]> = { sword: ['#ffd8ae', '#d8433c'], ninja: ['#d4ecff', '#2f5cae'], magic: ['#fff4c8', '#c08416'], gun: ['#e6d9c4', '#3c4252'], free: ['#ffffff', '#8a94a8'], status: ['#a8a0a0', '#4a4248'], curse: ['#8a6a9a', '#2c1c3c'] };
export function cardArtUrl(c: CardDef): string {
  return uri(`card:${c.id}`, () => {
    const [a, b] = SCHOOL_BG[c.school];
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice"><defs><radialGradient id="b"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient></defs><path d="M0 0h160v100H0Z" fill="url(#b)"/>${Array.from({ length: 12 }, (_, i) => `<path d="M80 50L${80 + 140 * Math.cos(i * 0.5236)} ${50 + 140 * Math.sin(i * 0.5236)}L${80 + 140 * Math.cos(i * 0.5236 + 0.2)} ${50 + 140 * Math.sin(i * 0.5236 + 0.2)}Z" fill="#fff" opacity=".13"/>`).join('')}<g stroke-linejoin="round" stroke-linecap="round">${PICTURES[c.art]()}</g></svg>`;
  });
}

// ---------- relics and the merchant ----------
export const MERCHANT: SpriteSpec = { body: 'robe', main: '#3f7a5a', sub: '#f0c04a', head: 'straw', hair: '#6a5a4a', weapon: 'staff', beard: true };
export function relicArtUrl(r: RelicDef): string {
  return uri(`relic:${r.id}`, () => {
    const c = r.tint, dk = tone(c, -0.35), lt = tone(c, 0.45);
    const shapes: Record<RelicDef['icon'], () => string> = {
      charm: () => l('M50 8V24', '#d8433c', 5) + p('M32 24H68L74 34V88H26V34Z', c) + p('M38 42H62V76H38Z', '#fff6dc', 3) + l('M50 48V70M44 54H56M44 62H56', dk, 3.5),
      box: () => p('M20 34H80V82H20Z', c) + p('M16 24H84V40H16Z', lt) + l('M50 40V82', dk, 3) + e(50, 54, 7, 7, GOLD, 3) + l('M28 40V82M72 40V82', dk, 2, 0.5),
      mask: () => p('M22 34L16 10L38 24Q50 20 62 24L84 10L78 34Q84 78 50 92Q16 78 22 34Z', c) + p('M30 46Q38 40 45 50Q38 55 30 46ZM70 46Q62 40 55 50Q62 55 70 46Z', INK, 0) + p('M36 68Q50 62 64 68Q58 80 50 80Q42 80 36 68Z', '#d8433c', 3) + l('M28 38L42 42M72 38L58 42', dk, 4),
      sword: () => o('M30 74Q62 50 82 12', STEEL, 7) + l('M34 70Q64 47 81 18', '#fff', 2) + p('M20 62L40 82L34 87L15 68Z', GOLD, 3) + o('M24 78L12 90', c, 8),
      armor: () => p('M26 16L42 20Q50 28 58 20L74 16L84 36L74 44V84Q50 94 26 84V44L16 36Z', c) + f('M26 44V84Q36 89 44 90V28L30 20Z', lt, 0.5) + l('M50 26V88M28 56Q50 64 72 56M28 70Q50 78 72 70', dk, 3),
      bag: () => p('M36 30Q8 52 16 78Q50 96 84 78Q92 52 64 30Z', c) + p('M34 30L28 12Q50 22 72 12L66 30Z', lt) + l('M32 31H68', '#d8433c', 6) + f('M28 56Q26 70 34 78Q26 74 24 66Z', '#fff', 0.5),
      jewel: () => p('M54 12Q88 16 86 50Q82 86 40 90Q24 88 26 78Q54 74 50 54Q22 56 20 34Q24 10 54 12Z', c) + e(46, 34, 8, 8, INK, 0) + l('M66 22Q78 32 76 50', '#fff', 5, 0.7),
      feather: () => p('M18 90Q16 40 78 8Q92 44 60 66Q44 78 26 80Z', c) + f('M30 76Q30 44 74 16Q58 40 40 72Z', lt, 0.7) + l('M12 94Q36 60 70 22', '#fff6dc', 4) + l('M46 72L52 54M58 62L64 42', dk, 3),
      fan: () => o('M50 62V94', WOOD, 7) + p('M50 66Q16 74 14 46Q10 16 50 10Q90 16 86 46Q84 74 50 66Z', c) + e(50, 38, 15, 15, GOLD, 3) + l('M24 40Q26 24 40 18', lt, 4),
      mirror: () => p('M40 74L36 92H64L60 74Z', WOOD) + e(50, 44, 35, 35, GOLD) + e(50, 44, 25, 25, c, 3) + l('M36 46Q38 32 52 28', '#fff', 5, 0.8) + l('M56 60L66 48', '#fff', 3, 0.6),
      banner: () => o('M24 8V94', WOOD, 5) + p('M26 14H82L72 36L82 58H26Z', c) + e(48, 36, 11, 11, '#fff', 0) + l('M60 58Q58 72 62 80M42 58Q44 68 40 74', c, 5),
      scroll: () => p('M24 22H74V78H24Z', '#fff6dc') + p('M18 14H80V28H18ZM18 72H80V86H18Z', c) + l('M34 38H64M34 48H64M34 58H54', dk, 3.5) + l('M50 28V72', '#d8433c', 0),
      drum: () => p('M18 32V68Q50 92 82 68V32Z', c) + e(50, 32, 32, 14, '#fff6dc') + l('M22 48V66M36 54V76M50 56V79M64 54V76M78 48V66', GOLD, 4) + o('M62 24L88 6', WOOD, 5),
      cup: () => p('M12 36H88Q86 74 60 78L64 88H36L40 78Q14 74 12 36Z', c) + e(50, 36, 38, 11, lt) + e(50, 38, 28, 6, '#dff4ff', 0) + l('M24 52Q28 64 38 69', '#fff', 5, 0.55),
      scale: () => p('M50 8Q88 26 84 58Q78 86 50 94Q22 86 16 58Q12 26 50 8Z', c) + f('M50 18Q28 30 26 56Q30 74 44 82Q34 50 50 18Z', lt, 0.8) + l('M50 26V84M66 34Q72 56 62 78', dk, 3),
      bell: () => l('M50 6V20', '#d8433c', 6) + p('M50 14Q74 16 76 48L84 74H16L24 48Q26 16 50 14Z', c) + f('M34 26Q28 40 27 70H38Q36 40 44 22Z', lt, 0.7) + l('M22 60H78', dk, 4) + e(50, 82, 8, 8, GOLD, 3),
      lantern: () => l('M34 14Q50 0 66 14', WOOD, 4) + p('M28 24Q50 14 72 24L78 50L72 80Q50 88 28 80L22 50Z', c) + e(50, 52, 15, 21, '#fff6c8', 0) + p('M50 34Q62 48 56 60Q50 68 44 60Q38 50 50 34Z', '#ff8a3c', 2.5) + p('M30 16H70V26H30ZM30 78H70V88H30Z', dk),
      coin: () => e(50, 50, 38, 38, GOLD) + e(50, 50, 28, 28, c, 3) + l('M36 38H64M50 38V66M38 52H62M34 66H66', '#fff6dc', 5),
      statue: () => p('M24 80H76V92H24Z', dk) + p('M30 80Q26 50 50 46Q74 50 70 80Z', c) + e(50, 32, 18, 19, lt) + l('M41 32Q44 35 47 32M53 32Q56 35 59 32M46 41Q50 44 54 41', INK, 3) + p('M36 52Q50 60 64 52L62 68Q50 74 38 68Z', '#d8433c', 3),
      gourd: () => p('M50 28Q68 28 64 46Q84 54 80 74Q74 92 50 92Q26 92 20 74Q16 54 36 46Q32 28 50 28Z', c) + f('M32 58Q26 70 34 82Q24 76 24 68Q26 60 32 58Z', '#fff', 0.6) + l('M37 46Q50 52 63 46', '#d8433c', 6) + o('M50 28Q48 16 58 8', '#5a8a3a', 4),
      beads: () => Array.from({ length: 14 }, (_, i) => e(50 + 33 * Math.cos(i * 0.449), 44 + 31 * Math.sin(i * 0.449), 7.5, 7.5, i % 7 ? c : GOLD, 3)).join('') + l('M50 78V84', '#d8433c', 4) + p('M44 82H56L60 97H40Z', '#d8433c', 3),
      dice: () => p('M16 34L48 20L64 46L32 62Z', '#fffdf4') + p('M16 34L32 62V88L16 60Z', '#d8d2c0') + p('M32 62L64 46V72L32 88Z', '#f0ead8') + e(40, 41, 6, 4.5, '#d8433c', 0) + e(43, 72, 3, 3.5, INK, 0) + e(54, 62, 3, 3.5, INK, 0) + p('M62 60L84 54L92 74L70 82Z', '#fffdf4') + e(72, 66, 2.8, 2.8, INK, 0) + e(82, 70, 2.8, 2.8, INK, 0),
      comb: () => p('M12 52Q14 18 50 16Q86 18 88 52Z', c) + Array.from({ length: 9 }, (_, i) => p(`M${15 + i * 8} 52h5v${28 - Math.abs(i - 4)}h-5Z`, c, 2.5)).join('') + e(50, 35, 9, 9, '#fff', 2.5) + e(50, 35, 3, 3, GOLD, 0) + l('M26 40Q32 30 36 28M74 40Q68 30 64 28', '#fff', 3, 0.7),
      helmet: () => p('M10 66L22 44L30 72L18 84ZM90 66L78 44L70 72L82 84Z', dk) + p('M20 62Q18 26 50 24Q82 26 80 62Q50 48 20 62Z', c) + p('M14 66Q50 46 86 66L82 76Q50 60 18 76Z', dk) + p('M50 40Q22 36 14 6Q34 24 50 24Q66 24 86 6Q78 36 50 40Z', GOLD, 3.5) + e(50, 38, 6, 6, '#d8433c', 3),
      wheel: () => e(50, 50, 39, 39, c) + e(50, 50, 27, 27, lt, 3.5) + Array.from({ length: 6 }, (_, i) => l(`M50 50L${50 + 28 * Math.cos(i * 1.047)} ${50 + 28 * Math.sin(i * 1.047)}`, dk, 6)).join('') + e(50, 50, 9, 9, GOLD, 3.5),
      arrow: () => o('M20 82L70 30', WOOD, 5) + p('M62 20L90 8L80 38Z', c) + p('M10 78L24 64L34 74L22 90ZM18 90L8 92L10 80Z', '#d8433c', 3) + l('M68 26L82 14', '#fff', 3, 0.7),
      stone: () => p('M12 72L22 40L46 22L74 28L90 58L78 82L34 88Z', c) + f('M26 44L46 28L52 48L30 66Z', lt, 0.8) + l('M46 24L54 50L32 84M54 50L88 58', dk, 3) + p('M72 12L78 22L90 20L82 30L86 40L74 34L64 38L68 28L60 20L70 21Z', GOLD, 2.5),
      branch: () => o('M20 90Q44 66 50 44Q54 26 72 10M50 46Q66 44 84 50M42 64Q28 58 14 60M60 26Q50 20 42 10', c, 9) + l('M26 80Q44 64 50 46', lt, 3, 0.7) + [[74, 12, '#ff8aa8'], [86, 50, '#ff8aa8'], [14, 60, '#8ac85a'], [42, 11, '#8ac85a']].map(([x, y, t]) => p(`M${x} ${+y - 10}Q${+x + 10} ${y} ${x} ${+y + 10}Q${+x - 10} ${y} ${x} ${+y - 10}Z`, String(t), 2.5)).join('') + e(66, 30, 3.5, 3.5, '#fff6c8', 0) + e(30, 44, 3, 3, '#fff6c8', 0),
      brand: () => e(50, 50, 39, 39, dk) + e(50, 50, 30, 30, c, 3) + l('M36 28Q30 50 38 74M50 24Q44 50 52 78M64 28Q60 50 66 72', '#2a0a14', 7) + l('M37 30Q32 50 39 71M51 27Q46 50 53 75M65 31Q61 50 66 69', '#ffb0a0', 2.5) + p('M50 82Q58 92 50 98Q42 92 50 82Z', '#e02c44', 2.5),
      flute: () => o('M14 82L84 18', c, 14) + l('M20 74L80 19', lt, 3, 0.8) + [[36, 62], [48, 51], [60, 40], [70, 31]].map(([x, y]) => e(x, y, 3.5, 3.5, INK, 0)).join('') + l('M22 66L32 78M74 18L84 30', GOLD, 5) + l('M20 82Q14 92 22 96', '#d8433c', 4),
    };
    const bg = { uncommon: ['#e4f4ff', '#6fb0de'], shop: ['#e8fbe4', '#7cc08a'], treasure: ['#ffe4dc', '#e0604a'], common: ['#f4f6fb', '#c6cede'], rare: ['#fff6d4', '#eabf4e'], unique: ['#f8e4ff', '#b684dc'], depth: ['#4a4470', '#14101f'] }[r.rarity];
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><radialGradient id="b"><stop stop-color="${bg[0]}"/><stop offset="1" stop-color="${bg[1]}"/></radialGradient></defs><rect x="3" y="3" width="114" height="114" rx="26" fill="url(#b)" stroke="${INK}" stroke-width="4"/><g transform="translate(14 12) scale(.92)" stroke-linejoin="round" stroke-linecap="round">${shapes[r.icon]()}</g></svg>`;
  });
}
