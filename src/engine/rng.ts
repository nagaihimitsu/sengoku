/** Mulberry32 stored as one integer in the game state, so saves and tests are reproducible. */
export interface HasRng { rng: number }
export function rand(s: HasRng): number {
  s.rng = (s.rng + 0x6d2b79f5) | 0;
  let t = Math.imul(s.rng ^ (s.rng >>> 15), 1 | s.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const chance = (s: HasRng, p: number) => rand(s) < p;
export const pick = <T>(s: HasRng, a: readonly T[]): T => a[Math.floor(rand(s) * a.length)];
export function shuffle<T>(s: HasRng, a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand(s) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
