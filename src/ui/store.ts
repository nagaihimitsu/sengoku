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
/** The recruiting page lies over whatever else is open, so it can be reached from every screen. */
export const recruiting = { open: false };
export function showRecruit(open: boolean) { recruiting.open = open; redraw(); }
const listeners = new Set<() => void>();

export function useGame(): GameState | null {
  const [, set] = useState(0);
  useEffect(() => { const f = () => set((n) => n + 1); listeners.add(f); return () => { listeners.delete(f); }; }, []);
  return store.game;
}
/** Call after any change to the game state: redraws the UI and autosaves. */
export function commit() { if (store.game) save('auto'); redraw(); }
export function save(slot: Slot): boolean {
  try { localStorage.setItem(key(slot), serialize(store.game!)); return true; } catch { return false; }
}
export function peek(slot: Slot): GameState | null {
  try { const t = localStorage.getItem(key(slot)); return t ? deserialize(t) : null; } catch { return null; }
}
export function load(slot: Slot): boolean {
  const g = peek(slot);
  if (!g) return false;
  adopt(g);
  return true;
}
/** Goes on with a campaign that was brought in from outside; it takes the place of the running one. */
export function adopt(g: GameState) { store.game = g; store.opening = []; commit(); }
export function start(f: MajorId) { beginGuide(!!peek('auto') || !!peek('manual')); store.game = newGame(f, Math.floor(Math.random() * 2 ** 31)); commit(); }
/** Asks the map to bring a place into view and open it. Nobody listens while the map is not on the screen. */
export const LOOK = 'sengoku:look';
export const lookAt = (t: string) => dispatchEvent(new CustomEvent(LOOK, { detail: t }));
export function toTitle() { store.game = null; recruiting.open = false; redraw(); }
/** Stores the opening events of a battle so the battle screen can animate them. */
export function beginBattle(ev: BattleEvent[] | null): boolean { if (!ev) return false; store.opening = ev; commit(); return true; }
