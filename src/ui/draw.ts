/** Drawing primitives shared by figures, card pictures and relics: outlined SVG shapes written as path data. */
export const INK = '#2a2338';
export const rgb = (c: string) => { const h = c.length === 4 ? [...c.slice(1)].map((x) => x + x).join('') : c.slice(1); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
export function tone(c: string, k: number): string {
  const t = k > 0 ? 255 : 20;
  return `#${rgb(c).map((v) => Math.round(v + (t - v) * Math.abs(k)).toString(16).padStart(2, '0')).join('')}`;
}
export const p = (d: string, fill: string, w = 4) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${w}"/>`;
export const f = (d: string, fill: string, o = 1) => `<path d="${d}" fill="${fill}" opacity="${o}" stroke="none"/>`;
export const l = (d: string, c: string, w: number, o = 1) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" opacity="${o}"/>`;
export const o = (d: string, c: string, w: number) => l(d, INK, w + 7) + l(d, c, w); // outlined stroke
export const e = (x: number, y: number, rx: number, ry: number, fill: string, w = 4) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"${w ? ` stroke="${INK}" stroke-width="${w}"` : ' stroke="none"'}/>`;
export const GOLD = '#f0c04a', STEEL = '#e8eef6', WOOD = '#8a5a38';
