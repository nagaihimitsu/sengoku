import { PROVISIONAL as P } from '../data/config';
import { DUNGEONS } from '../data/dungeons';
import { stepsFrom, TERRITORIES, TERRITORY_IDS } from '../data/territories';
import { note } from './annals';
import { scatter, spawnBand } from './ai';
import { openDoor } from './dungeon';
import { pick } from './rng';
import { guardOf, log, stageOf, territoriesOf } from './strategy';
import type { GameState, Star } from './types';

/**
 * Whenever the campaign enters a new stage, a star of ill omen falls on a castle or a landmark. Whoever lived there is gone, and soldiers of
 * the heavens hold the place, which belongs to nobody. They stay where they are and no nation dares to touch them: only the player can put
 * the star out, by taking the place. Every star still burning when the last battle comes gives the lord of the heavens another form
 * (engine/finale.ts). Where it falls on a castle with a labyrinth, it breaks open the way down for whoever takes the castle.
 */
export const starAt = (s: GameState, tid: string): Star | null => s.stars.find((x) => x.site === tid && !x.out) ?? null;
export const burning = (s: GameState): Star[] => s.stars.filter((x) => !x.out);
/** Where the next star may fall: never on a seat, never on the player's land, and not far from it. The first looks for a castle whose labyrinth nobody has found. */
function landing(s: GameState): string | null {
  const free = TERRITORY_IDS.filter((t) => TERRITORIES[t].kind !== 'circle' && !TERRITORIES[t].capital && s.owner[t] !== s.player && !starAt(s, t)), closed = free.filter((t) => DUNGEONS[t] && !s.dungeons[t].found);
  const far = stepsFrom(territoriesOf(s, s.player)), list = (s.stars.length || !closed.length ? free : closed).sort((a, b) => far[a] - far[b]);
  return list.length ? pick(s, list.slice(0, s.stars.length ? P.starSpread : P.starSpread - 1)) : null;
}
export function fallStar(s: GameState): string | null {
  const t = landing(s), g = t && guardOf(s, t);
  if (!t) return null;
  s.owner[t] = 'neutral';
  for (const w of Object.values(s.warriors)) if (w !== g && w.territory === t) w.territory = null;
  if (g) { if (g.faction === 'neutral') scatter(s, g, t); else g.territory = null; }
  spawnBand(s, `hoshi${stageOf(s).id}`, t);
  s.stars.push({ site: t, turn: s.turn });
  s.news.push({ kind: 'star', of: t });
  note(s, { k: 'star', at: t });
  log(s, `凶星が${TERRITORIES[t].name}に落ち、天兵が居座った`, 'neutral', true);
  return t;
}
/** Whether a labyrinth lies below a place that nobody has found yet. A star would break it open. */
export const dungeonSealed = (s: GameState, tid: string) => !!DUNGEONS[tid] && !s.dungeons[tid].found;
/** The player has taken the place where a star fell. */
export function putOut(s: GameState, tid: string): boolean {
  const x = starAt(s, tid);
  if (!x) return false;
  x.out = s.turn;
  note(s, { k: 'out', at: tid });
  log(s, `${TERRITORIES[tid].name}の天兵を討ち、凶星を消した`, s.player, true);
  if (dungeonSealed(s, tid)) openDoor(s, tid);
  return true;
}
