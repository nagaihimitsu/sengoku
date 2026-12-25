import { useEffect, useState } from 'preact/hooks';
import { deserialize, newGame, serialize } from '../engine/strategy';
import type { BattleEvent, GameState, MajorId } from '../engine/types';

type Slot = 'auto' | 'manual';
const key = (s: Slot) => `sengoku.save.${s}`;
export const store = { game: null as GameState | null, opening: [] as BattleEvent[] };
/** The recruiting page lies over whatever else is open, so it can be reached from every screen. */
export const recruiting = { open: false };
export function showRecruit(open: boolean) { recruiting.open = open; listeners.forEach((f) => f()); }
const listeners = new Set<() => void>();

export function useGame(): GameState | null {
  const [, set] = useState(0);
  useEffect(() => { const f = () => set((n) => n + 1); listeners.add(f); return () => { listeners.delete(f); }; }, []);
  return store.game;
}
/** Call after any change to the game state: redraws the UI and autosaves. */
export function commit() { if (store.game) save('auto'); listeners.forEach((f) => f()); }
export function save(slot: Slot): boolean {
  try { localStorage.setItem(key(slot), serialize(store.game!)); return true; } catch { return false; }
}
export function peek(slot: Slot): GameState | null {
  try { const t = localStorage.getItem(key(slot)); return t ? deserialize(t) : null; } catch { return null; }
}
export function load(slot: Slot): boolean {
  const g = peek(slot);
  if (!g) return false;
  store.game = g; store.opening = []; commit();
  return true;
}
export function start(f: MajorId) { store.game = newGame(f, Math.floor(Math.random() * 2 ** 31)); commit(); }
export function toTitle() { store.game = null; recruiting.open = false; listeners.forEach((f) => f()); }
/** Stores the opening events of a battle so the battle screen can animate them. */
export function beginBattle(ev: BattleEvent[] | null): boolean { if (!ev) return false; store.opening = ev; commit(); return true; }
