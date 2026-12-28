import { CONFIRMED, PROVISIONAL as P } from '../data/config';
import { FACTIONS } from '../data/factions';
import { RANKS } from '../data/finale';
import { stepsFrom, TERRITORIES, TERRITORY_IDS } from '../data/territories';
import { note } from './annals';
import { createBattle, maxHpAt } from './battle';
import { burning } from './stars';
import { arts, byStrength, finalReady, hpShare, log, mustPart, params, playerLost, playerMods, roster, seedsOf, startNextTurn, territoriesOf } from './strategy';
import type { BattleEvent, Finale, GameState, MajorId } from './types';

/**
 * The last battle. When the last rival has fallen the lord of the heavens is due, and the player says when: at once, or once the rest of the
 * country is united as well, which nothing forces and nothing hurries. When the lord comes, nobody in the country can be spared: three battles
 * in a row, three warriors in each, nobody twice. Whoever wins one of the first two on the other side joins the third and stands in the second
 * line there. A battle that is won stays won. When the third is lost, or the player waits a turn for wounds to heal, the dark comes over the
 * land and swallows more of it every time, from the borders inwards; when it reaches the seat of the nation everything is over.
 */
export const freshFinale = (): Finale => ({ teams: null, at: 0, beaten: [false, false], joined: [], tries: 0, nights: 0, swallowed: [] });
/** The last rival has fallen, and the lord of the heavens has not been called yet. */
export const mayCall = (s: GameState) => !s.finale && finalReady(s) && (s.phase === 'bossSelect' || s.phase === 'player') && !mustPart(s);
/** The player goes on uniting the country first: the map as usual, with only the independent groups left. */
export function uniteFirst(s: GameState): boolean {
  if (s.phase !== 'bossSelect' || !mayCall(s)) return false;
  s.uniting = true; s.phase = 'player';
  log(s, '天魔に挑む前に、残る地を平らげることにした', s.player);
  return true;
}
/** Every single place belongs to the player. */
export const united = (s: GameState) => TERRITORY_IDS.every((t) => s.owner[t] === s.player);
/** The lord of the heavens comes down. There is no way back to the map from here. */
export function openFinale(s: GameState) {
  s.phase = 'bossSelect';
  if (s.finale) return;
  s.finale = freshFinale(); s.unpaid = []; s.news = [];
  log(s, '天が裂け、天魔アマツカミが降りてきた', undefined, true);
}
/** Those of the nation who are a match for the heavens: grown, and not badly hurt. */
export const heavenFit = (s: GameState) => roster(s, s.player).filter((w) => w.level >= P.finaleLevel && hpShare(w) >= P.finaleHp);
/** The battles that still have to be fought. */
export const openRanks = (s: GameState): number[] => [0, 1, 2].filter((i) => i === 2 || !s.finale?.beaten[i]);
/** A proposal: the best three against the lord of the heavens, the others shared out evenly, and somebody in every battle if there are enough people. */
export function suggestTeams(s: GameState): [string[], string[], string[]] {
  const out: [string[], string[], string[]] = [[], [], []], open = openRanks(s).filter((i) => i < 2), l = roster(s, s.player).sort((a, b) => Number(hpShare(a) < P.deepWound) - Number(hpShare(b) < P.deepWound) || byStrength(a, b)).map((w) => w.id);
  out[2] = l.splice(0, Math.max(1, Math.min(CONFIRMED.partySize, l.length - open.length)));
  for (let i = 0; open.length && l.length && i < CONFIRMED.partySize * open.length; i++) { const round = Math.floor(i / open.length), k = i % open.length; out[open[round % 2 ? open.length - 1 - k : k]].push(l.shift()!); }
  return out;
}
/** Everybody is given a battle, one to three in each. Only a nation with fewer people than battles may leave one to the enemy. */
export function beginFinale(s: GameState, teams: string[][]): boolean {
  const f = s.finale, open = openRanks(s), ids = teams.flat(), here = new Set(roster(s, s.player).map((w) => w.id));
  if (s.phase !== 'bossSelect' || !f || f.teams || teams.length !== 3 || new Set(ids).size !== ids.length || ids.some((id) => !here.has(id)) || teams.some((t, i) => t.length > CONFIRMED.partySize || (t.length > 0 && !open.includes(i)))) return false;
  if (!teams[2].length || (here.size >= open.length && open.some((i) => !teams[i].length))) return false;
  f.teams = [[...teams[0]], [...teams[1]], [...teams[2]]]; f.at = open[0] as Finale['at']; f.tries++;
  return true;
}
/** How many forms the lord of the heavens can take: one, and another for every star that still burns. */
export const heavenForms = (s: GameState) => 1 + burning(s).length;
/** Every one of them also makes for more HP. */
export const heavenBulk = (s: GameState) => 1 + P.starBulk * burning(s).length;
/** Decks that empty themselves in a few rounds have the hardest time of three long battles: everybody in them is a little weaker or tougher by the nation of the player. */
const against = (s: GameState) => P.finaleAgainst[s.player as MajorId] ?? 1;
export function fightFinale(s: GameState): BattleEvent[] | null {
  const f = s.finale;
  if (s.phase !== 'bossSelect' || !f?.teams) return null;
  const rank = RANKS[f.at], last = f.at === 2, pool = roster(s, s.player), team = f.teams[f.at].map((id) => pool.find((w) => w.id === id)).filter((w) => !!w);
  if (!team.length) { settleFinale(s, false, Math.round(maxHpAt(rank.foes[0], rank.level) * against(s))); return []; } // nobody stands in the way
  const { battle, events } = createBattle({
    kind: 'boss', attacker: 'heaven', defender: s.player, territory: null, terrain: 'heaven', deck: s.deck, params: params(s), land: { ally: playerMods(s), enemy: {} }, ...arts(s), stage: 4,
    allies: seedsOf(team), enemies: rank.foes.map((defId, i) => ({ warriorId: null, defId, level: rank.level, bulk: against(s) * (last && !i ? heavenBulk(s) : 1), ...(last && !i ? { forms: heavenForms(s) } : {}) })),
    ...(last && f.joined.length ? { reserve: f.joined.map((x) => ({ ...x, level: RANKS.find((r) => r.foes[0] === x.defId)!.level })) } : {}),
  }, s);
  s.battle = battle;
  s.phase = 'battle';
  return events;
}
/** One of the three is over. `left`: the HP the general on the other side came out with. */
export function settleFinale(s: GameState, won: boolean, left: number) {
  const f = s.finale!, rank = RANKS[f.at];
  if (f.at === 2) {
    if (won) { s.phase = 'victory'; log(s, '天魔アマツカミを討ち、天下に朝が来た', s.player, true); return; }
    f.teams = null; f.joined = []; f.at = 0;
    nightfall(s);
    return;
  }
  log(s, won ? `${rank.name}を破った` : `${rank.name}に敗れた。将は三の陣へ加わる`, s.player, true);
  if (won) f.beaten[f.at] = true; else f.joined.push({ defId: rank.foes[0], hp: Math.max(1, left) });
  f.at = openRanks(s).find((i) => i > f.at) as Finale['at'];
  s.phase = 'bossSelect';
}
// ---------- the dark ----------
/** How many places it takes the next time. */
export const nextNight = (s: GameState) => P.darkFirst * P.darkGrowth ** (s.finale?.nights ?? 0);
/** Those it takes next: the farthest from the seat of the nation first, the seat itself last. */
export function doomed(s: GameState): string[] {
  const seat = FACTIONS[s.player].capital!, far = stepsFrom([seat]);
  return territoriesOf(s, s.player).sort((a, b) => far[b] - far[a] || a.localeCompare(b)).slice(0, nextNight(s));
}
/** A turn passes: wounds heal, and the dark comes closer. */
export function nightfall(s: GameState) {
  const f = s.finale!, gone = doomed(s);
  f.nights++;
  note(s, { k: 'dark', places: gone });
  for (const t of gone) {
    s.owner[t] = 'neutral'; f.swallowed.push(t); delete s.works[t];
    for (const w of Object.values(s.warriors)) if (w.territory === t) w.territory = null;
  }
  if (gone.length) log(s, `天の闇が${gone.slice(0, 3).map((t) => TERRITORIES[t].name).join('、')}${gone.length > 3 ? `など${gone.length}か所` : ''}を呑んだ`, undefined, true);
  if (playerLost(s)) { s.phase = 'gameover'; return; }
  startNextTurn(s);
  s.phase = 'bossSelect';
}
/** Only before the first of the three: once it has begun there is no rest. */
export function restBeforeFinale(s: GameState): boolean {
  if (s.phase !== 'bossSelect' || !s.finale || s.finale.teams) return false;
  nightfall(s);
  return true;
}
