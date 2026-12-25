import type { Effect, RelicDef, SpriteSpec, Terrain } from '../engine/types';

/**
 * Character, scene and card art as SVG, built from data: a new warrior only needs a SpriteSpec.
 * Figures live in a 200 x 220 box and face right; enemies are mirrored with CSS.
 */
const INK = '#2a2338';
const rgb = (c: string) => { const h = c.length === 4 ? [...c.slice(1)].map((x) => x + x).join('') : c.slice(1); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
export function tone(c: string, k: number): string {
  const t = k > 0 ? 255 : 20;
  return `#${rgb(c).map((v) => Math.round(v + (t - v) * Math.abs(k)).toString(16).padStart(2, '0')).join('')}`;
}
const p = (d: string, fill: string, w = 4) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${w}"/>`;
const f = (d: string, fill: string, o = 1) => `<path d="${d}" fill="${fill}" opacity="${o}" stroke="none"/>`;
const l = (d: string, c: string, w: number, o = 1) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" opacity="${o}"/>`;
const o = (d: string, c: string, w: number) => l(d, INK, w + 7) + l(d, c, w); // outlined stroke
const e = (x: number, y: number, rx: number, ry: number, fill: string, w = 4) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"${w ? ` stroke="${INK}" stroke-width="${w}"` : ' stroke="none"'}/>`;
const GOLD = '#f0c04a', STEEL = '#e8eef6', WOOD = '#8a5a38';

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
      + p('M50 58L60 34L70 58L84 36L96 60L110 36L124 58L138 34L154 58Q104 74 50 58Z', '#33453a') + e(103, 36, 38, 12, '#f4fbff') + e(103, 35, 27, 7, '#7cc8f0', 0) + e(86, 80, 11, 13, '#fff', 3) + e(126, 80, 11, 13, '#fff', 3) + e(89, 82, 5, 7, INK, 0) + e(129, 82, 5, 7, INK, 0)
      + p('M88 98Q108 88 132 98Q128 112 109 113Q92 112 88 98Z', sub, 3.5) + l('M92 101Q109 106 128 101', INK, 2.5);
    case 'fox': return [[-62, 12, 0.92], [-34, 4, 1.02], [-6, 0, 1.05]].map(([a, x, k]) => `<g transform="rotate(${a} 74 168) translate(${74 + x} 168) scale(${k})">${p('M0 0Q-34 -50 -14 -98Q6 -124 16 -92Q34 -46 0 0Z', main)}${p('M-19 -76Q-12 -116 4 -112Q18 -104 21 -74Q10 -86 2 -74Q-8 -86 -19 -76Z', sub, 3)}</g>`).join('')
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
    default: return '';
  }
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
export const figureUrl = (id: string, s: SpriteSpec) => uri(id, () => {
  const art = s.body === 'tenma' ? tenma(s) : ['samurai', 'robe', 'ninja'].includes(s.body) ? humanoid(s) : monster(s);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${isBig(s) ? '-48 -22 296 244' : '-6 -10 212 224'}" width="424" height="448"><g stroke-linejoin="round" stroke-linecap="round">${art}</g></svg>`;
});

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
};
export const sceneUrl = (t: Terrain) => uri(`scene:${t}`, () => {
  const c = SCENES[t], G = 500;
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
<path d="M0 0h1600v520H0Z" fill="url(#s)"/><circle cx="1010" cy="190" r="${t === 'heaven' ? 300 : 210}" fill="url(#q)"/>${stars}${t === 'cave' ? `<path d="M0 0${Array.from({ length: 22 }, (_, i) => `L${i * 76 + 38} ${70 + r() * 170}L${i * 76 + 76} ${20 + r() * 20}`).join('')}L1660 0Z" fill="${c.near}"/>` : cloud(260, 150, 1.1, 0.75) + cloud(760, 90, 0.7, 0.55) + cloud(1330, 210, 1, 0.7)}
<path d="${ridge(470, sharp ? 270 : 170, 250, sharp)}" fill="${c.far}"/><path d="${ridge(500, sharp ? 150 : 100, 190, sharp)}" fill="${c.mid}"/>${keep}${trees}${waves}<path d="M0 ${G}Q420 ${G - 18} 800 ${G}T1600 ${G}V900H0Z" fill="url(#g)"/><path d="M0 ${G}Q420 ${G - 18} 800 ${G}T1600 ${G}v26Q1200 ${G + 48} 800 ${G + 28}T0 ${G + 28}Z" fill="#fff" opacity=".16"/>${tufts}</svg>`;
});

// ---------- card art ----------
export function cardArtUrl(id: string, x: Effect): string {
  return uri(`card:${id}`, () => {
    const type = x.type === 'damage' || x.type === 'drawDamage' ? 'atk' : x.type === 'block' ? 'def' : x.type === 'status' ? 'art' : 'aid';
    if (x.type === 'curse') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice"><rect width="160" height="100" fill="#2c1c3c"/><circle cx="80" cy="50" r="46" fill="#5a2a6a"/><g stroke-linejoin="round">${p('M80 8Q118 22 112 58Q110 92 96 84Q88 76 80 88Q72 76 64 84Q50 92 48 58Q42 22 80 8Z', '#d8c8ea', 3.5)}${e(66, 48, 8, 11, '#2c1c3c', 0)}${e(94, 48, 8, 11, '#2c1c3c', 0)}${e(80, 68, 6, 8, '#2c1c3c', 0)}</g></svg>`;
    const [a, b] = { atk: ['#ffcf9e', '#d8433c'], def: ['#c8ecff', '#2f74c8'], aid: ['#e4f7c0', '#4a9c5a'], art: ['#f0d0ff', '#7c48b4'] }[type];
    const slash = (r: number, w = 1) => `<path d="M-70 0Q0 ${-26 * w} 74 -4Q0 ${2 * w} -70 0Z" transform="translate(80 50) rotate(${r})" fill="#fff" stroke="#7a1c28" stroke-width="2.5"/>`;
    const scroll = p('M40 28h80v46h-80Z', '#fff6dc', 3) + p('M32 22h12v58h-12ZM116 22h12v58h-12Z', '#b9713a', 3) + l('M54 40h50M54 51h50M54 62h32', '#a08a68', 3);
    const flame = (cx: number, c: string) => `<g transform="translate(${cx} 54)">${p('M0 -36Q26 -8 20 14Q0 36 -20 14Q-24 -6 0 -36Z', c, 3)}${f('M0 -10Q12 6 0 22Q-12 8 0 -10Z', '#fff', 0.85)}</g>`;
    let g: string;
    if (x.type === 'damage') {
      const n = x.hits ?? 1;
      g = id === 'ryouiki' ? e(80, 50, 38, 38, '#3a1c5c', 3) + l('M80 12L80 88M42 50L118 50M53 23L107 77M107 23L53 77', '#e8a8ff', 3) + slash(-35, 1.5) : id === 'hiya' ? flame(46, '#ff8a3c') + flame(82, '#ff6a3c') + flame(118, '#ff8a3c')
        : id === 'teppou' ? [28, 50, 72].map((y) => o(`M24 ${y}L108 ${y}`, '#5a5a6c', 6) + p(`M112 ${y - 9}L140 ${y}L112 ${y + 9}L119 ${y}Z`, '#ffd24a', 2)).join('') : id === 'naguru' ? e(80, 50, 42, 34, '#fff3c0', 0) + p('M50 36Q52 26 62 28Q66 20 75 25Q82 18 90 25Q98 21 104 29Q116 32 112 50Q112 72 92 76L64 76Q48 70 50 36Z', '#fbd9b8', 3.5) + l('M64 30L66 48M77 27L78 48M91 27L91 48', INK, 3) + l('M24 30L38 38M20 54L36 54M136 30L122 38M140 54L124 54', '#fff', 5)
        : x.target === 'all' ? slash(0, 2) + slash(12, 1.2) : n > 1 ? Array.from({ length: Math.min(n, 5) }, (_, i) => slash(-60 + i * (120 / Math.min(n - 1, 4)))).join('') : x.pierce ? o('M22 78L112 30', WOOD, 5) + p('M106 24L144 14L116 42Z', STEEL, 3) : slash(-38, x.value > 20 ? 2.2 : 1.3) + (x.drain ? p('M112 58Q128 78 112 88Q96 78 112 58Z', '#d8203c', 3) : '');
    } else if (x.type === 'drawDamage') g = `<g transform="translate(-26 0) rotate(-9 80 50)">${scroll}</g>` + slash(-42, 1.4);
    else if (x.type === 'block') { const sh = (cx: number, k: number) => `<g transform="translate(${cx} 50) scale(${k})">${p('M-30 -34Q0 -46 30 -34L28 8Q18 34 0 42Q-18 34 -28 8Z', '#4a8ee0', 3.5)}${f('M-22 -28Q-10 -34 0 -35L0 32Q-14 26 -21 6Z', '#fff', 0.35)}${e(0, -2, 10, 10, GOLD, 3)}</g>`; g = x.target === 'allies' ? sh(42, 0.75) + sh(118, 0.75) + sh(80, 1) : sh(80, 1.08); }
    else if (x.type === 'heal') g = l('M80 86Q80 56 80 40', '#3a7a3c', 6) + p('M80 54Q44 56 38 24Q74 20 80 54Z', '#7ed060', 3) + p('M80 46Q114 48 122 14Q86 12 80 46Z', '#98e070', 3) + p('M80 74Q108 76 116 54Q88 50 80 74Z', '#7ed060', 3);
    else if (x.type === 'draw') g = id === 'hayauma' ? p('M44 82Q46 48 70 40L74 18L88 32Q116 36 128 62Q120 74 106 64Q100 62 94 66Q90 74 96 84Z', '#b87848', 3.5) + p('M74 18Q52 30 48 66Q40 40 74 18Z', '#4a3028', 2.5) + e(98, 46, 3.5, 4, INK, 0) : scroll;
    else if (x.type === 'energy') g = flame(80, '#ff7a3c'); else if (x.type === 'mana') g = e(80, 50, 32, 32, '#58c4f4', 3.5) + e(69, 38, 9, 7, '#fff', 0) + l('M34 50Q80 84 126 50', '#fff', 3, 0.7);
    else { const c = { power: '#ff8a3c', weak: '#8a7ac0', vuln: '#e85a7a', poison: '#7cc04a', stun: '#5a4a9a' }[x.type === 'status' ? x.status : 'power']; const k = x.type === 'status' ? x.status : '';
      g = k === 'poison' ? p('M80 10Q110 50 104 68Q80 98 56 68Q50 50 80 10Z', c, 3.5) + e(71, 58, 6, 6, '#fff', 0) + e(89, 58, 6, 6, '#fff', 0) + l('M70 74L90 74', '#fff', 4) : k === 'stun' ? e(80, 50, 36, 36, c, 3.5) + e(94, 42, 30, 30, '#d8c4f4', 0) + e(46, 24, 4, 4, '#fff', 0) : k === 'power' ? p('M34 40L92 24L92 76L34 60Z', c, 3.5) + p('M92 18L104 18L104 82L92 82Z', '#ffe0a0', 3) + l('M116 34L134 24M118 50L140 50M116 66L134 76', '#fff', 5)
        : k === 'vuln' ? p('M50 16Q80 4 110 16L108 54Q98 80 80 88Q62 80 52 54Z', '#c8ccd8', 3.5) + p('M86 10L70 42L90 48L74 86L100 40L80 34L98 13Z', c, 2.5) : e(80, 50, 40, 32, '#fff', 3) + e(80, 50, 18, 20, c, 3) + e(80, 50, 7, 12, INK, 0); }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice"><defs><radialGradient id="b"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient></defs><path d="M0 0h160v100H0Z" fill="url(#b)"/>${Array.from({ length: 12 }, (_, i) => `<path d="M80 50L${80 + 140 * Math.cos(i * 0.5236)} ${50 + 140 * Math.sin(i * 0.5236)}L${80 + 140 * Math.cos(i * 0.5236 + 0.2)} ${50 + 140 * Math.sin(i * 0.5236 + 0.2)}Z" fill="#fff" opacity=".13"/>`).join('')}<g stroke-linejoin="round" stroke-linecap="round">${g}</g></svg>`;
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
    };
    const bg = { common: ['#f4f6fb', '#c6cede'], rare: ['#fff6d4', '#eabf4e'], unique: ['#f8e4ff', '#b684dc'] }[r.rarity];
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><radialGradient id="b"><stop stop-color="${bg[0]}"/><stop offset="1" stop-color="${bg[1]}"/></radialGradient></defs><rect x="3" y="3" width="114" height="114" rx="26" fill="url(#b)" stroke="${INK}" stroke-width="4"/><g transform="translate(14 12) scale(.92)" stroke-linejoin="round" stroke-linecap="round">${shapes[r.icon]()}</g></svg>`;
  });
}
