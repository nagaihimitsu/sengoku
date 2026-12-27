import type { GameState } from '../engine/types';
import { rollUp, type Scroll } from './scroll-text';

/** The scrolls of finished campaigns, kept on this device beside the saves. The oldest makes room for the twenty-first. */
const KEY = 'sengoku.scrolls', MOST = 20;
export function scrolls(): Scroll[] {
  try { const l = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(l) ? l.filter((x) => x?.id && x.player && Array.isArray(x.annals) && Array.isArray(x.heroes)) : []; } catch { return []; }
}
/** Called whenever the end of a campaign is shown: the same end is kept once. */
export function keepScroll(g: GameState): Scroll {
  const l = scrolls(), now = rollUp(g, Date.now()), had = l.find((x) => x.id === now.id);
  if (had) return had;
  try { localStorage.setItem(KEY, JSON.stringify([now, ...l].slice(0, MOST))); } catch { /* storage unavailable: it can still be read now */ }
  return now;
}
