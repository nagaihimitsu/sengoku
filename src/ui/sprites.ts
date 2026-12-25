import type { SpriteSpec, Terrain } from '../engine/types';

/**
 * All character art is drawn in code on a small pixel grid, then outlined, so a new warrior only needs a SpriteSpec.
 * Sprites face right; enemies are mirrored with CSS.
 */
const OUT = '#1c1830';
type Ctx = CanvasRenderingContext2D;
const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.length === 4 ? c[(i + 1) / 2] + c[(i + 1) / 2] : c.slice(i, i + 2), 16));
export function tone(c: string, k: number): string {
  const t = k > 0 ? 255 : 0;
  return `rgb(${hex(c).map((v) => Math.round(v + (t - v) * Math.abs(k))).join()})`;
}
class Pen {
  constructor(public c: Ctx) {}
  r(x: number, y: number, w: number, h: number, col: string) { this.c.fillStyle = col; this.c.fillRect(x, y, w, h); }
  /** Filled ellipse without anti-aliasing. */
  e(cx: number, cy: number, rx: number, ry: number, col: string) {
    this.c.fillStyle = col;
    for (let y = -Math.ceil(ry); y <= ry; y++) {
      const w = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry))) + 0.3);
      if (Math.abs(y) <= ry) this.c.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2 + 1, 1);
    }
  }
  l(x0: number, y0: number, x1: number, y1: number, col: string, w = 1) {
    this.c.fillStyle = col;
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) this.c.fillRect(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), w, w);
  }
  poly(pts: number[][], col: string) {
    this.c.fillStyle = col;
    const ys = pts.map((p) => p[1]);
    for (let y = Math.min(...ys); y <= Math.max(...ys); y++) {
      const xs: number[] = [];
      pts.forEach((p, i) => {
        const q = pts[(i + 1) % pts.length];
        if ((p[1] <= y && q[1] > y) || (q[1] <= y && p[1] > y)) xs.push(p[0] + ((y - p[1]) / (q[1] - p[1])) * (q[0] - p[0]));
      });
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) this.c.fillRect(Math.round(xs[i]), y, Math.max(1, Math.round(xs[i + 1]) - Math.round(xs[i])), 1);
    }
  }
}
function outline(c: Ctx, w: number, h: number) {
  const img = c.getImageData(0, 0, w, h);
  const a = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && img.data[(y * w + x) * 4 + 3] > 0;
  c.fillStyle = OUT;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!a(x, y) && (a(x - 1, y) || a(x + 1, y) || a(x, y - 1) || a(x, y + 1))) c.fillRect(x, y, 1, 1);
}

function weapon(p: Pen, s: SpriteSpec) {
  const steel = '#dfe6f2', wood = '#7a4f30';
  switch (s.weapon) {
    case 'katana': p.l(37, 34, 45, 14, steel, 2); p.l(38, 34, 46, 14, '#fff'); p.r(35, 33, 5, 2, '#e8c050'); p.l(35, 35, 33, 39, OUT, 2); break;
    case 'dual': p.l(37, 34, 46, 22, steel, 2); p.r(35, 33, 4, 2, '#e8c050'); p.l(12, 35, 3, 25, steel, 2); p.r(11, 34, 4, 2, '#e8c050'); break;
    case 'spear': p.l(31, 45, 42, 9, wood, 2); p.poly([[41, 10], [44, 1], [46, 10]], steel); p.r(41, 10, 4, 2, '#d83a3a'); break;
    case 'naginata': p.l(31, 45, 41, 14, wood, 2); p.poly([[40, 14], [42, 2], [47, 5], [44, 14]], steel); p.r(40, 13, 4, 2, '#e8c050'); break;
    case 'bow': p.l(38, 14, 43, 20, wood, 2); p.l(43, 20, 43, 34, wood, 2); p.l(43, 34, 38, 41, wood, 2); p.l(38, 15, 38, 41, '#f4f4f4'); p.l(30, 28, 45, 28, '#c8b080'); p.r(45, 27, 2, 3, steel); break;
    case 'fan': p.poly([[35, 33], [36, 20], [42, 19], [47, 24], [46, 30]], tone(s.sub, 0.1)); p.l(36, 33, 41, 21, '#c83a3a'); p.l(36, 33, 45, 26, '#c83a3a'); break;
    case 'staff': p.l(39, 45, 39, 12, wood, 2); p.e(40, 10, 4, 4, '#e8c050'); p.e(40, 10, 1, 1, s.main); break;
    case 'gun': p.l(27, 35, 46, 27, '#4a4a5a', 2); p.l(26, 36, 32, 34, wood, 3); p.r(45, 26, 2, 2, '#ffb040'); break;
    case 'club': p.l(36, 37, 43, 16, '#5a4a48', 4); p.l(38, 36, 45, 17, '#7c6a64'); for (const [x, y] of [[41, 18], [44, 22], [40, 25], [43, 29]]) p.r(x, y, 1, 1, '#f0e8d0'); break;
  }
}
function face(p: Pen, s: SpriteSpec, y = 0) {
  const skin = s.skin ?? '#f4c79c';
  p.e(25, 18 + y, 9, 8, skin);
  p.e(23, 21 + y, 7, 5, tone(skin, -0.08));
  p.e(26, 18 + y, 8, 7, skin);
  p.r(25, 18 + y, 2, 4, OUT); p.r(31, 18 + y, 2, 4, OUT);
  p.r(25, 18 + y, 1, 1, '#fff'); p.r(31, 18 + y, 1, 1, '#fff');
  p.r(24, 16 + y, 4, 1, s.hair ? tone(s.hair, -0.3) : OUT); p.r(30, 16 + y, 4, 1, s.hair ? tone(s.hair, -0.3) : OUT);
  p.r(28, 23 + y, 3, 1, '#a04a40');
  if (s.beard) { const h = s.hair ?? '#4a3a34'; p.r(24, 23 + y, 9, 1, h); p.r(26, 24 + y, 6, 2, h); p.r(28, 26 + y, 3, 1, h); p.r(28, 23 + y, 3, 1, '#a04a40'); }
  if (s.eyepatch) { p.l(18, 14 + y, 34, 20 + y, OUT); p.r(30, 17 + y, 4, 4, OUT); }
}
function headgear(p: Pen, s: SpriteSpec) {
  const { main, sub } = s, hair = s.hair ?? '#2a2630', hl = tone(hair, 0.22), gold = '#f2c84a';
  const kabuto = () => {
    p.e(25, 12, 11, 7, main); p.e(23, 10, 7, 4, tone(main, 0.22));
    p.r(14, 13, 22, 3, tone(main, -0.25)); p.poly([[13, 15], [18, 15], [16, 25], [10, 25]], tone(main, -0.1));
    p.r(11, 19, 6, 1, sub); p.r(10, 22, 6, 1, sub); p.r(17, 15, 19, 1, gold);
  };
  switch (s.head) {
    case 'crescent': kabuto(); p.l(20, 9, 16, 1, gold, 2); p.l(31, 9, 36, 1, gold, 2); p.l(20, 9, 31, 9, gold, 2); p.e(26, 10, 2, 2, '#fff2b0'); break;
    case 'horns': kabuto(); p.poly([[17, 11], [10, 2], [14, 1], [21, 9]], sub); p.poly([[31, 9], [38, 1], [41, 3], [35, 12]], sub); p.e(26, 10, 2, 2, gold); break;
    case 'antlers': kabuto(); for (const [a, b] of [[17, -1], [33, 1]]) { p.l(a, 9, a + b * 6, 0, sub, 2); p.l(a + b * 3, 5, a + b * 8, 5, sub, 2); } p.e(26, 10, 2, 2, gold); break;
    case 'sun': kabuto(); p.e(26, 5, 5, 5, gold); p.e(26, 5, 3, 3, '#fff2b0'); break;
    case 'plain': kabuto(); break;
    case 'jingasa': p.poly([[8, 15], [25, 4], [28, 4], [42, 15]], main); p.poly([[14, 12], [25, 4], [27, 4], [22, 12]], tone(main, 0.25)); p.r(8, 14, 34, 2, tone(main, -0.3)); p.e(27, 10, 2, 2, sub); break;
    case 'straw': p.poly([[6, 16], [24, 3], [28, 3], [44, 16]], '#dcb868'); p.poly([[12, 13], [24, 3], [26, 3], [21, 13]], '#f2d890'); p.r(6, 15, 38, 2, '#a88040'); p.r(13, 12, 24, 1, main); break;
    case 'topknot': p.e(24, 13, 10, 6, hair); p.r(14, 13, 4, 10, hair); p.e(23, 11, 6, 2, hl); p.r(19, 3, 6, 5, hair); p.r(20, 7, 4, 2, sub); break;
    case 'pony': p.e(24, 12, 11, 7, hair); p.poly([[14, 10], [6, 8], [3, 16], [5, 29], [9, 24], [11, 16]], hair); p.r(12, 9, 3, 4, sub); p.r(14, 13, 4, 8, hair); p.e(23, 9, 6, 2, hl); p.poly([[28, 11], [36, 12], [35, 18]], hair); break;
    case 'long': p.e(24, 12, 11, 7, hair); p.r(12, 12, 6, 24, hair); p.r(11, 16, 3, 18, tone(hair, -0.2)); p.e(23, 9, 6, 2, hl); p.poly([[27, 11], [36, 12], [36, 19], [33, 15]], hair); p.r(15, 10, 3, 3, sub); break;
    case 'cowl': p.e(24, 12, 11, 8, '#f2f0ea'); p.r(13, 12, 6, 15, '#f2f0ea'); p.r(13, 16, 3, 11, '#cfcad0'); p.r(18, 14, 18, 1, '#cfcad0'); break;
    case 'hood': p.e(24, 13, 11, 8, main); p.r(14, 14, 5, 11, main); p.r(17, 22, 18, 5, main); p.r(19, 14, 17, 2, sub); p.poly([[14, 13], [5, 10], [6, 16], [13, 17]], sub); break;
    case 'spike': p.e(24, 12, 11, 6, hair); for (const [x, y] of [[13, 4], [19, 1], [26, 1], [33, 4]]) p.poly([[x, y], [x + 5, 12], [x - 3, 13]], hair); p.r(13, 12, 4, 10, hair); p.e(24, 10, 5, 2, hl); p.r(17, 14, 19, 2, sub); break;
  }
}
function humanoid(p: Pen, s: SpriteSpec) {
  const { main, sub } = s, dark = tone(main, -0.3), light = tone(main, 0.25), skin = s.skin ?? '#f4c79c';
  if (s.body === 'robe') {
    p.poly([[17, 26], [33, 26], [38, 46], [11, 46]], main);
    p.poly([[17, 26], [22, 26], [18, 46], [11, 46]], dark); p.poly([[29, 27], [33, 27], [37, 45], [31, 45]], light);
    p.l(22, 26, 27, 33, sub, 2); p.l(31, 26, 26, 33, sub, 2); p.r(17, 34, 18, 3, sub); p.r(17, 36, 18, 1, tone(sub, -0.25));
    p.r(17, 46, 6, 1, OUT); p.r(28, 46, 6, 1, OUT);
    p.poly([[14, 27], [19, 27], [15, 39], [9, 37]], dark); p.e(12, 38, 2, 2, skin);
    p.poly([[31, 27], [36, 27], [40, 35], [34, 38]], main); p.e(37, 36, 2, 2, skin);
  } else {
    const ninja = s.body === 'ninja';
    p.r(17, 38, 6, 8, ninja ? dark : tone(sub, -0.35)); p.r(28, 38, 6, 8, ninja ? dark : tone(sub, -0.2));
    p.r(16, 44, 8, 3, '#3a2e34'); p.r(28, 44, 8, 3, '#3a2e34');
    if (!ninja) { p.poly([[15, 34], [36, 34], [38, 41], [13, 41]], main); for (const x of [18, 25, 32]) p.r(x, 35, 1, 6, dark); p.r(14, 39, 24, 1, sub); }
    p.r(16, 26, 19, 11, main); p.r(16, 26, 4, 11, dark); p.r(29, 27, 5, 9, light);
    if (ninja) { p.l(20, 26, 29, 35, sub, 2); p.r(16, 35, 19, 2, sub); p.poly([[14, 25], [6, 30], [4, 37], [13, 30]], sub); }
    else { p.r(20, 28, 13, 1, sub); p.r(20, 31, 13, 1, sub); p.r(16, 34, 19, 2, sub); }
    p.r(11, 27, 5, 8, ninja ? dark : tone(sub, -0.1)); p.r(35, 27, 4, 7, ninja ? main : sub);
    if (!ninja) { p.r(9, 26, 8, 7, main); p.r(9, 28, 8, 1, sub); p.r(9, 31, 8, 1, sub); p.r(33, 26, 8, 6, main); p.r(33, 28, 8, 1, sub); }
    p.e(13, 36, 2, 2, skin); p.e(37, 35, 2, 2, skin);
  }
  face(p, s); headgear(p, s);
}
function monster(p: Pen, s: SpriteSpec) {
  const { main, sub } = s, d = tone(main, -0.3), l = tone(main, 0.28), eye = '#fff4a0';
  switch (s.body) {
    case 'oni':
      p.r(15, 38, 8, 8, d); p.r(27, 38, 8, 8, main); p.r(13, 45, 11, 2, d); p.r(27, 45, 11, 2, d);
      p.e(25, 31, 13, 9, main); p.e(28, 30, 8, 6, l); p.r(13, 36, 25, 5, sub); for (const x of [15, 21, 27, 33]) p.r(x, 37, 2, 3, OUT);
      p.e(10, 31, 4, 7, d); p.e(39, 31, 4, 6, main); p.e(25, 16, 11, 9, main); p.e(28, 15, 7, 6, l);
      p.poly([[15, 9], [14, 0], [20, 7]], '#f8ecc8'); p.poly([[29, 7], [35, 0], [35, 9]], '#f8ecc8');
      p.e(24, 7, 7, 3, OUT); p.r(22, 14, 4, 3, eye); p.r(30, 14, 4, 3, eye); p.r(24, 14, 2, 3, OUT); p.r(32, 14, 2, 3, OUT); p.r(21, 12, 5, 2, OUT); p.r(30, 12, 5, 2, OUT);
      p.r(22, 20, 13, 3, '#6a1420'); p.r(23, 18, 2, 4, '#fff'); p.r(32, 18, 2, 4, '#fff'); break;
    case 'kappa':
      p.e(15, 31, 8, 11, '#7a5a30'); p.e(14, 30, 5, 7, '#9a7a40'); p.r(18, 40, 5, 6, d); p.r(28, 40, 5, 6, main); p.r(16, 45, 9, 2, sub); p.r(27, 45, 9, 2, sub);
      p.e(25, 32, 9, 10, main); p.e(28, 33, 6, 8, '#e8e0a0'); p.e(37, 33, 3, 4, main); p.e(25, 16, 11, 9, main); p.e(27, 15, 7, 6, l);
      for (const x of [13, 18, 24, 30, 35]) p.poly([[x - 2, 8], [x + 3, 8], [x, 15]], '#2a3a30'); p.e(25, 7, 9, 3, '#eef6ff'); p.e(25, 6, 6, 1, '#8fd0f0');
      p.e(24, 16, 2, 2, '#fff'); p.e(32, 16, 2, 2, '#fff'); p.r(24, 15, 2, 3, OUT); p.r(32, 15, 2, 3, OUT); p.poly([[25, 20], [36, 19], [38, 23], [27, 25]], sub); break;
    case 'fox':
      for (const [x, y, x2, y2] of [[14, 36, 3, 28], [14, 34, 5, 17], [16, 32, 12, 9]]) { p.l(x, y, x2, y2, tone(main, -0.1), 6); p.e(x2 + 2, y2 + 1, 4, 4, sub); }
      p.r(17, 38, 4, 9, d); p.r(31, 38, 4, 9, main); p.r(26, 39, 4, 8, d); p.e(25, 34, 11, 8, main); p.e(29, 36, 7, 5, '#fff');
      p.poly([[20, 14], [20, 1], [28, 9]], main); p.poly([[31, 9], [38, 1], [38, 14]], main); p.poly([[22, 11], [22, 5], [26, 10]], sub); p.poly([[33, 10], [36, 5], [36, 12]], sub);
      p.e(29, 17, 10, 8, main); p.poly([[30, 17], [45, 21], [32, 25]], main); p.r(43, 20, 3, 2, OUT); p.l(25, 16, 29, 18, sub, 2); p.l(34, 18, 37, 16, sub, 2); p.r(27, 17, 2, 1, OUT); p.r(35, 17, 2, 1, OUT); p.r(19, 26, 14, 2, sub); p.e(27, 28, 2, 2, '#f2c84a'); break;
    case 'skeleton':
      for (const x of [19, 30]) { p.r(x, 38, 3, 8, sub); p.r(x - 1, 45, 6, 2, sub); }
      p.poly([[14, 26], [36, 26], [40, 43], [30, 38], [24, 44], [18, 38], [9, 44]], main); p.poly([[14, 26], [19, 26], [16, 38], [9, 44]], d);
      p.r(20, 27, 13, 11, OUT); for (const y of [28, 31, 34]) p.r(21, y, 11, 2, sub); p.r(25, 27, 3, 11, sub); p.l(12, 28, 10, 37, sub, 3); p.l(36, 28, 38, 35, sub, 3);
      p.e(25, 17, 10, 8, sub); p.r(20, 23, 13, 4, sub); p.r(22, 16, 5, 5, OUT); p.r(30, 16, 5, 5, OUT); p.r(24, 18, 2, 2, '#ff5040'); p.r(32, 18, 2, 2, '#ff5040'); for (const x of [22, 25, 28, 31]) p.r(x, 24, 1, 3, OUT);
      headgear(p, { ...s, sub: '#b09060' }); break;
    case 'tengu':
      p.poly([[17, 27], [2, 13], [1, 25], [4, 24], [4, 33], [8, 30], [10, 38], [18, 34]], '#2c2838'); p.l(4, 18, 16, 30, '#565070'); humanoid(p, { ...s, body: 'robe', head: 'topknot' });
      p.r(32, 19, 12, 3, s.skin!); p.r(32, 19, 12, 1, tone(s.skin!, 0.25)); p.r(24, 15, 5, 2, '#f4f4f4'); p.r(30, 15, 5, 2, '#f4f4f4'); p.poly([[24, 24], [33, 24], [29, 33]], '#f4f4f4'); break;
    case 'flame':
      p.poly([[24, 2], [30, 12], [35, 9], [38, 24], [37, 36], [30, 44], [19, 44], [11, 36], [10, 24], [14, 14], [18, 18]], main);
      p.poly([[24, 13], [29, 21], [33, 20], [34, 33], [28, 41], [20, 41], [14, 33], [16, 23], [20, 25]], tone(main, 0.45)); p.poly([[24, 23], [30, 32], [27, 39], [21, 39], [18, 32]], sub);
      p.r(20, 29, 3, 5, OUT); p.r(27, 29, 3, 5, OUT); p.r(22, 36, 6, 2, OUT); break;
    case 'golem':
      p.r(13, 38, 9, 9, d); p.r(28, 38, 9, 9, main); p.poly([[11, 20], [38, 20], [41, 38], [9, 38]], main); p.poly([[11, 20], [17, 20], [15, 38], [9, 38]], d); p.r(30, 22, 6, 7, l);
      p.r(3, 22, 8, 17, d); p.r(38, 22, 8, 16, main); p.r(39, 23, 4, 5, l); p.poly([[14, 6], [35, 6], [38, 20], [12, 20]], main); p.r(27, 7, 7, 4, l);
      p.r(18, 12, 6, 4, OUT); p.r(28, 12, 6, 4, OUT); p.r(20, 13, 3, 2, sub); p.r(30, 13, 3, 2, sub); p.r(21, 28, 9, 3, sub); p.r(24, 25, 3, 9, sub);
      p.e(16, 5, 5, 3, '#6a9a3a'); p.e(32, 5, 6, 3, '#7ab04a'); p.r(6, 21, 5, 2, '#6a9a3a'); break;
    case 'dragon':
      p.e(22, 40, 17, 6, d); p.e(24, 38, 15, 5, main); p.l(12, 36, 19, 22, d, 9); p.l(14, 35, 21, 20, main, 8); p.l(20, 36, 26, 23, sub, 4); p.l(6, 40, 2, 30, main, 4); p.poly([[2, 32], [0, 24], [7, 28]], sub);
      p.e(27, 15, 9, 7, main); p.poly([[29, 11], [44, 15], [44, 21], [30, 22]], main); p.r(31, 20, 13, 2, sub); p.r(41, 15, 2, 1, OUT); p.l(22, 9, 12, 2, '#f2d88a', 2); p.l(27, 8, 20, 0, '#f2d88a', 2);
      p.r(29, 12, 4, 4, eye); p.r(31, 12, 2, 4, OUT); p.l(42, 18, 47, 26, '#f2d88a'); for (const [x, y] of [[13, 16], [10, 23], [7, 30]]) p.poly([[x, y], [x + 7, y + 3], [x + 4, y + 8]], sub); break;
  }
}
/** Final boss, drawn on a 96 px grid. */
function tenma(p: Pen, s: SpriteSpec) {
  const { main, sub } = s, gold = '#f6cf52', d = '#b8a8d8', robe = '#3a2466';
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; p.l(48 + Math.cos(a) * 27, 30 + Math.sin(a) * 27, 48 + Math.cos(a) * (i % 2 ? 33 : 38), 30 + Math.sin(a) * (i % 2 ? 33 : 29), gold, 2); }
  p.e(48, 30, 27, 27, gold); p.e(48, 30, 24, 24, '#6a2a9a'); p.e(48, 30, 20, 20, '#4a1a78');
  for (const k of [-1, 1]) {
    const m = (x: number) => 48 + k * x;
    p.poly([[m(8), 40], [m(26), 22], [m(46), 16], [m(41), 28], [m(47), 32], [m(39), 40], [m(43), 47], [m(32), 52], [m(33), 60], [m(10), 56]], main);
    p.poly([[m(8), 44], [m(26), 30], [m(40), 24], [m(33), 38], [m(36), 44], [m(26), 50], [m(10), 54]], d);
    p.l(m(14), 46, m(34), 66, main, 5); p.l(m(34), 66, m(40), 58, main, 4); p.e(m(41), 55, 5, 5, sub); p.e(m(41), 54, 2, 2, '#ffd8ff');
  }
  p.poly([[34, 42], [62, 42], [70, 84], [60, 80], [54, 92], [48, 84], [42, 92], [36, 80], [26, 84]], robe); p.poly([[52, 42], [62, 42], [70, 84], [60, 80]], '#54368c');
  p.poly([[40, 42], [56, 42], [52, 70], [48, 78], [44, 70]], sub); p.r(36, 56, 25, 4, gold); p.e(48, 58, 4, 4, '#ff5a7a'); p.l(38, 42, 48, 52, gold, 2); p.l(58, 42, 49, 52, gold, 2);
  p.e(48, 30, 12, 12, main); p.e(51, 29, 8, 9, '#fff'); p.r(41, 29, 5, 2, '#d02060'); p.r(51, 29, 5, 2, '#d02060'); p.e(48, 23, 2, 2, '#ff4070'); p.r(45, 37, 7, 2, '#5a1040');
  p.poly([[35, 24], [36, 8], [42, 16], [48, 3], [54, 16], [60, 8], [61, 24], [48, 19]], gold); p.e(48, 12, 2, 2, sub); p.r(34, 26, 4, 16, OUT); p.r(59, 26, 4, 16, OUT);
}

const cache = new Map<string, string>();
export const spriteSize = (s: SpriteSpec) => (s.body === 'tenma' ? 96 : 48);
export function spriteUrl(id: string, s: SpriteSpec): string {
  const hit = cache.get(id);
  if (hit) return hit;
  const n = spriteSize(s), c = document.createElement('canvas');
  c.width = c.height = n;
  const x = c.getContext('2d', { willReadFrequently: true })!, p = new Pen(x);
  if (s.body === 'tenma') tenma(p, s);
  else { if (['samurai', 'robe', 'ninja'].includes(s.body)) humanoid(p, s); else monster(p, s); if (s.weapon) weapon(p, s); }
  outline(x, n, n);
  const url = c.toDataURL();
  cache.set(id, url);
  return url;
}

// ---------- battle backgrounds ----------
const SCENES: Record<Terrain, { sky: string[]; far: string; mid: string; ground: string; blade: string }> = {
  plain: { sky: ['#5aa8f0', '#8cc8f8', '#c4e6fc'], far: '#7a9ccc', mid: '#5a9a4a', ground: '#a4cc58', blade: '#7aae40' },
  castle: { sky: ['#e07a4a', '#f0a860', '#fbd890'], far: '#a87088', mid: '#7a5a70', ground: '#c8a878', blade: '#a88858' },
  forest: { sky: ['#4a90a8', '#78b8b0', '#b0dcc0'], far: '#3a7a70', mid: '#235a48', ground: '#6a9a48', blade: '#4a7a38' },
  mountain: { sky: ['#6a88c8', '#98b4e0', '#d4e2f4'], far: '#7484ac', mid: '#54648c', ground: '#9cb084', blade: '#7a9068' },
  cave: { sky: ['#1e1a30', '#2c2444', '#3c3058'], far: '#2a2440', mid: '#4a3c60', ground: '#6a5a74', blade: '#52445e' },
  waste: { sky: ['#8a5a7a', '#c88a78', '#ecc08c'], far: '#9a7080', mid: '#7a5a60', ground: '#dcb87c', blade: '#bc965c' },
  sea: { sky: ['#4a9cf0', '#80c4fa', '#c8ecff'], far: '#3478d8', mid: '#2864c0', ground: '#ecd89c', blade: '#ccb478' },
  heaven: { sky: ['#1a1040', '#48207a', '#a04ab0'], far: '#d88ad0', mid: '#f4c8e8', ground: '#fdeef8', blade: '#e4c4ec' },
};
export function sceneUrl(t: Terrain): string {
  const key = `scene:${t}`, hit = cache.get(key);
  if (hit) return hit;
  const W = 360, H = 200, G = 112, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d')!, p = new Pen(x), k = SCENES[t];
  let seed = 7 + t.length * 31;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  k.sky.forEach((col, i) => p.r(0, i * 38, W, H, col));
  for (let y = 0; y < 2; y++) for (let i = 0; i < W; i += 4) p.r(i + (y % 2) * 2, 36 + y * 38, 2, 2, k.sky[y + 1]);
  const cloud = (cx: number, cy: number, col: string) => { p.e(cx, cy, 18, 5, col); p.e(cx - 8, cy - 4, 8, 5, col); p.e(cx + 6, cy - 5, 9, 6, col); };
  if (t === 'heaven' || t === 'cave') { for (let i = 0; i < 60; i++) p.r(rnd() * W, rnd() * 90, 1 + (i % 7 === 0 ? 1 : 0), 1, t === 'cave' ? '#6a5a8a' : '#fff'); }
  else for (const [cx, cy] of [[50, 24], [180, 16], [300, 34]]) cloud(cx, cy, tone('#ffffff', 0));
  if (t === 'heaven') { for (const [a, b] of [[180, 26], [180, 20]]) p.e(a, 40, b, b, b === 26 ? '#f8d060' : '#fff4c8'); for (let i = 0; i < 9; i++) cloud(i * 46, 100 + (i % 3) * 6, k.far); for (let i = 0; i < 9; i++) cloud(i * 44 + 20, 112 + (i % 2) * 5, k.mid); }
  else if (t === 'cave') { for (let i = 0; i < 26; i++) { const w = 10 + rnd() * 16, a = i * 14; p.poly([[a, 0], [a + w, 0], [a + w / 2, 14 + rnd() * 44]], k.mid); } for (let i = 0; i < 20; i++) { const a = i * 19; p.poly([[a, G + 4], [a + 10, G - 12 - rnd() * 26], [a + 24, G + 4]], k.far); } }
  else {
    if (t === 'sea') { p.r(0, 78, W, 40, k.far); for (let i = 0; i < 60; i++) p.r(rnd() * W, 80 + rnd() * 34, 8, 1, '#a8dcff'); p.poly([[250, 82], [290, 82], [282, 90], [258, 90]], '#7a4f30'); p.poly([[268, 58], [284, 78], [268, 78]], '#f8f4e8'); p.r(266, 56, 2, 26, '#5a3a24'); }
    else for (let i = 0; i < 9; i++) { const a = i * 48 - 30, h = 34 + rnd() * 34; p.poly([[a, G], [a + 40, G - h], [a + 84, G]], k.far); if (t === 'mountain') p.poly([[a + 28, G - h * 0.7], [a + 40, G - h], [a + 53, G - h * 0.7], [a + 44, G - h * 0.62], [a + 36, G - h * 0.72]], '#f4f8ff'); }
    if (t === 'castle') { // keep silhouette
      const roof = (cx: number, y: number, w: number) => { p.poly([[cx - w - 8, y + 8], [cx - w + 4, y], [cx + w - 4, y], [cx + w + 8, y + 8]], '#4a3448'); };
      for (const cx of [180]) { p.poly([[cx - 58, G], [cx - 46, 86], [cx + 46, 86], [cx + 58, G]], '#8a7a88'); [[76, 36], [58, 26], [42, 17]].forEach(([y, w]) => { p.r(cx - w, y, w * 2, 12, '#f0e2cc'); for (let i = -w + 5; i < w - 4; i += 9) p.r(cx + i, y + 4, 4, 4, '#4a3448'); roof(cx, y - 7, w); }); }
      for (const a of [20, 70, 290, 335]) { p.r(a, 66, 2, 48, '#5a3a34'); p.r(a + 2, 68, 9, 26, '#c8323a'); p.e(a + 6, 78, 2, 2, '#fbe6b0'); }
    } else if (t === 'forest' || t === 'plain' || t === 'mountain') for (let i = 0; i < 30; i++) { const a = i * 13, h = (t === 'forest' ? 34 : 14) + rnd() * 16; p.e(a, G - h / 2, 9, h / 2 + 3, k.mid); p.e(a - 2, G - h * 0.7, 5, h / 4, tone(k.mid, 0.15)); }
    else if (t === 'waste') for (let i = 0; i < 12; i++) { const a = i * 32 + rnd() * 10; p.poly([[a, G], [a + 6, G - 8 - rnd() * 14], [a + 14, G - 6], [a + 20, G]], k.mid); }
  }
  p.r(0, G, W, H - G, k.ground);
  for (let i = 0; i < W; i += 3) p.r(i, G, 2, 1 + Math.floor(rnd() * 3), tone(k.blade, -0.1));
  for (let i = 0; i < 260; i++) { const y = G + 5 + rnd() * (H - G - 6), sz = 1 + ((y - G) / 30) | 0; p.r(rnd() * W, y, 3 + sz * 2, sz, i % 4 ? k.blade : tone(k.ground, 0.3)); }
  const url = c.toDataURL();
  cache.set(key, url);
  return url;
}
