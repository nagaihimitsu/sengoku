import { scrolls } from './scrolls';

/**
 * Whether somebody is being led through the first turns, and what they have already been told. Kept apart from the saves: it belongs to the
 * player, not to a campaign. People who have never played are led without asking; whoever has a save or a scroll is not, unless they wish.
 */
const KEY = 'sengoku.guide';
export const GUIDED_TURNS = 3;
interface GuideState { on: boolean; seen: string[] }
let known = false;
const read = (): GuideState => {
  try { const x = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (x && Array.isArray(x.seen)) { known = true; return { on: !!x.on, seen: x.seen }; } } catch { /* start afresh */ }
  return { on: false, seen: [] };
};
export const guide = read();
function keep() { known = true; try { localStorage.setItem(KEY, JSON.stringify(guide)); } catch { /* storage unavailable: it lasts as long as the page */ } }
export function setGuide(on: boolean) { guide.on = on; guide.seen = []; keep(); }
export function told(id: string) { if (!guide.seen.includes(id)) { guide.seen.push(id); keep(); } }
/** A new campaign begins. `played`: there was already a save on this device. */
export function beginGuide(played: boolean) { if (known ? guide.on : !played && !scrolls().length) setGuide(true); }
