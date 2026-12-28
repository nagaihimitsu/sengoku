import type { Annal, BattleResult, BattleState, Deed, GameState } from './types';
import { isNamed } from './strategy';

/**
 * What will be told of a campaign once it is over (ui/screens/scroll.tsx). The chronicle keeps only the last lines (P.maxLog); this keeps every
 * event worth a picture, and what each of the player's people has done.
 */
type Told<T> = T extends Annal ? Omit<T, 'turn'> : never;
export function note(s: GameState, a: Told<Annal>): void { s.annals.push({ turn: s.turn, ...a } as Annal); }

const FRESH: Deed = { wins: 0, felled: 0, govern: 0 };
export const credit = (s: GameState, defId: string, k: keyof Deed, n = 1) => { (s.deeds[defId] ??= { ...FRESH })[k] += n; };
/** One number to compare soldiers and administrators by. */
export const merit = (d: Deed) => d.wins * 3 + d.felled * 2 + d.govern;
/** Those who did most for the nation, whether they are still alive or not. */
export const heroes = (s: GameState, n = 3) => Object.entries(s.deeds).sort((a, b) => merit(b[1]) - merit(a[1])).slice(0, n).map(([id, d]) => ({ id, ...d }));

/** A battle of the player is over: who did what in it, and what it will be remembered for. */
export function recordBattle(s: GameState, b: BattleState, res: BattleResult): void {
  const all = [...b.units, ...b.fallen], us = all.filter((u) => u.side === 'ally' && u.warriorId), them = all.filter((u) => u.side === 'enemy'), lead = them.find((u) => u.leader) ?? them[0];
  for (const u of us) {
    if (res.won) credit(s, u.defId, 'wins');
    const n = them.filter((x) => (x.state === 'down' || x.state === 'captured') && !x.fled && x.end?.by === u.index).length;
    if (n) credit(s, u.defId, 'felled', n);
    if (res.dead.includes(u.warriorId!)) note(s, { k: 'fell', who: u.defId, at: res.territory, by: u.end?.whose, deep: b.kind === 'dungeon' || undefined });
    if (res.lostCaptured.includes(u.warriorId!) && isNamed(u.defId)) note(s, { k: 'lost', who: u.defId, at: res.territory });
  }
  for (const id of res.captured) if (s.warriors[id] && isNamed(s.warriors[id].defId)) note(s, { k: 'join', who: s.warriors[id].defId, at: res.territory });
  const seat = res.capitalBonus ? s.annals.filter((a) => a.k === 'seat' && a.turn === s.turn).at(-1) : undefined;
  if (seat?.k === 'seat') { seat.by = us.map((u) => u.defId); seat.lord = lead.defId; seat.end = lead.end; }
  if (b.kind === 'boss') note(s, { k: 'rank', n: s.finale!.at, won: res.won, by: us.map((u) => u.defId), end: res.won ? lead.end : undefined });
}
