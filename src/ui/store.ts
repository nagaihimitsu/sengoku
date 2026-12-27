import { useEffect, useState } from 'preact/hooks';
import { deserialize, newGame, serialize } from '../engine/strategy';
import type { BattleEvent, GameState, MajorId } from '../engine/types';
import { beginGuide } from './guide-state';

type Slot = 'auto' | 'manual';
const key = (s: Slot) => `sengoku.save.${s}`;
export const store = { game: null as GameState | null, opening: [] as BattleEvent[] };
/** Something just gained, shown for a moment on its way to the deck, the treasury or the roster. See gained.tsx. */
export interface Gain { key: number; kind: 'card' | 'relic' | 'item' | 'warrior'; id: string }
export const gains = { list: [] as Gain[], next: 1 };
export function gained(kind: Gain['kind'], id: string) { gains.list = [...gains.list, { key: gains.next++, kind, id }]; redraw(); }
export function forget(key: number) { gains.list = gains.list.filter((x) => x.key !== key); redraw(); }
const redraw = () => listeners.forEach((f) => f());
/** The recruiting page lies over whatever else is open, so it can be reached from every screen but a battle. */
export const recruiting = { open: false };
export function showRecruit(open: boolean) { recruiting.open = open; redraw(); }
const listeners = new Set<() => void>();

export function useGame(): GameState | null {
  const [, set] = useState(0);
  useEffect(() => { const f = () => set((n) => n + 1); listeners.add(f); return () => { listeners.delete(f); }; }, []);
  return store.game;
}
/** failing: the last autosave did not get through. told: the player knows; they are told once, not after every step. elsewhere: another window has gone on. */
export const keeping = { failing: false, told: false, elsewhere: false };
/** Call after any change to the game state: redraws the UI and autosaves. */
export function commit() { if (store.game) { const kept = save('auto'); if (!keeping.elsewhere) keeping.failing = !kept; } redraw(); }
export function heard() { keeping.told = true; redraw(); }
export function save(slot: Slot): boolean {
  if (behind()) return false;
  if (slot === 'manual') putAside(slot);
  try { const t = serialize(store.game!); localStorage.setItem(key(slot), t); if (slot === 'auto') mine = t; return true; } catch { return false; }
}
/**
 * The running campaign as this window last wrote or read it. When something else stands in its place, another window of the same browser has
 * gone on with it; this one is behind, and from then on it writes nothing until it has read the campaign again.
 */
let mine: string | null = null;
const standing = () => { try { return localStorage.getItem(key('auto')); } catch { return null; } };
function behind(): boolean {
  if (store.game && !keeping.elsewhere) { const t = standing(); keeping.elsewhere = t !== null && t !== mine; }
  return keeping.elsewhere;
}
const look = () => { if (behind()) redraw(); };
addEventListener('storage', () => { behind(); redraw(); }); addEventListener('pageshow', look); document.addEventListener('visibilitychange', look);
/** This window takes the running campaign over, whoever wrote it last. */
function take() { putAside('auto'); mine = standing(); keeping.elsewhere = false; }
export function peek(slot: Slot): GameState | null {
  try { const t = localStorage.getItem(key(slot)); return t ? deserialize(t) : null; } catch { return null; }
}
/** Whether this campaign, as it stands, is also what 「記録する」 last wrote down: then nothing is lost when another takes its place. */
export function written(g: GameState): boolean { try { return localStorage.getItem(key('manual')) === serialize(g); } catch { return false; } }
/** A save that is there but cannot be read, such as one of a newer version. It is put aside under a name of its own before anything is written over it. */
const LOST = 'sengoku.save.unread';
const unread = (slot: Slot): string | null => { try { const t = localStorage.getItem(key(slot)); return t && !deserialize(t) ? t : null; } catch { return null; } };
export const unreadable = (): boolean => !!(unread('auto') ?? unread('manual'));
export function lost(): string | null { try { return unread('auto') ?? unread('manual') ?? localStorage.getItem(LOST); } catch { return null; } }
function putAside(slot: Slot) { // moved, not copied: there may be no room for it twice
  const t = unread(slot);
  if (t) try { localStorage.removeItem(key(slot)); localStorage.setItem(LOST, t); } catch { /* storage unavailable: nothing will be written over it either */ }
}
export function load(slot: Slot): boolean {
  const g = peek(slot);
  if (!g) return false;
  adopt(g);
  return true;
}
/** Goes on with a campaign that was brought in from outside; it takes the place of the running one. */
export function adopt(g: GameState) { take(); store.game = g; store.opening = []; commit(); }
export function start(f: MajorId) { beginGuide(!!peek('auto') || !!peek('manual')); take(); store.game = newGame(f, Math.floor(Math.random() * 2 ** 31)); commit(); }
/** Asks the map to bring a place into view and open it. Nobody listens while the map is not on the screen. */
export const LOOK = 'sengoku:look';
export const lookAt = (t: string) => dispatchEvent(new CustomEvent(LOOK, { detail: t }));
export function toTitle() { store.game = null; recruiting.open = false; keeping.elsewhere = false; redraw(); }
/** Stores the opening events of a battle so the battle screen can animate them. */
export function beginBattle(ev: BattleEvent[] | null): boolean { if (!ev) return false; store.opening = ev; commit(); return true; }
