import { useEffect, useState } from 'preact/hooks';
import { passOver, stepAi, type AiReport } from '../engine/ai';
import { deserialize, newGame, serialize } from '../engine/strategy';
import type { BattleEvent, GameState, MajorId } from '../engine/types';
import { beginGuide } from './guide-state';

/** auto: after every step. manual: when the player says so. turn: the running campaign as its present turn began, in case the autosave cannot be read. */
type Slot = 'auto' | 'manual' | 'turn';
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
export function commit() { if (store.game) { steady = serialize(store.game); const kept = save('auto', steady); if (!keeping.elsewhere) keeping.failing = !kept; if (kept) markTurn(steady); } redraw(); }
export function heard() { keeping.told = true; redraw(); }
export function save(slot: 'auto' | 'manual', t = serialize(store.game!)): boolean {
  if (behind() || (slot === 'auto' ? barred : !putAside(slot))) return false;
  const put = () => { try { localStorage.setItem(key(slot), t); return true; } catch { return false; } };
  if (!put() && !(dropTurn() && put())) return false;
  if (slot === 'auto') mine = t;
  return true;
}
/** Which turn of which campaign the spare copy belongs to. */
let marked = '';
const turnOf = (g: Pick<GameState, 'born' | 'turn'>) => `${g.born}:${g.turn}`;
function markTurn(t: string) {
  const g = store.game!; if (g.phase !== 'player' || marked === turnOf(g)) return;
  try { localStorage.setItem(key('turn'), t); marked = turnOf(g); } catch { /* the autosave got through, and that is what counts */ }
}
/** Room is made for the saves themselves first. True if there was something to drop. */
function dropTurn(): boolean {
  try { const had = localStorage.getItem(key('turn')) !== null; localStorage.removeItem(key('turn')); return had; } catch { return false; }
}
/** The campaign as the last step left it, whether or not the browser would keep it. */
let steady = '';
/** halted: a step broke off half-way and was taken back; the player has not been told yet. */
export const trouble = { halted: false };
/** Takes back whatever has been begun and not finished, so that nothing half-done is ever saved. False if there was nothing. */
function takeBack(): boolean {
  if (!store.game || serialize(store.game) === steady) return false;
  store.game = JSON.parse(steady); store.opening = []; return true;
}
export function goOn() { trouble.halted = false; redraw(); }
const halt = () => { if (takeBack()) { trouble.halted = true; redraw(); } }; // the browser itself reports the fault in its console
addEventListener('error', halt); addEventListener('unhandledrejection', halt);
/** The move of a rival. One that breaks off is taken back and left out: nobody could do anything else about it, and the campaign has to go on. */
export function rivalMoves(): AiReport | null {
  try { return stepAi(store.game!); } catch (e) { console.error(e); takeBack(); trouble.halted = !passOver(store.game!); return null; }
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
/** This window takes the running campaign over, whoever wrote it last. `mark`: the spare copy is of the campaign that begins now, and of this turn; otherwise it goes. */
function take(mark = '') { barred = !putAside('auto'); mine = standing(); keeping.elsewhere = false; if (!(marked = mark)) dropTurn(); }
export function peek(slot: Slot): GameState | null {
  try { const t = localStorage.getItem(key(slot)); return t ? deserialize(t) : null; } catch { return null; }
}
/** Whether this campaign, as it stands, is also what 「記録する」 last wrote down: then nothing is lost when another takes its place. */
export function written(g: GameState): boolean { try { return localStorage.getItem(key('manual')) === serialize(g); } catch { return false; } }
/** A save that is there but cannot be read, such as one of a newer version. Before anything is written over it, it is put aside: each in a place of its own, for good. */
const LOST = 'sengoku.save.unread', aside = (n: number) => (n ? `${LOST}.${n + 1}` : LOST);
const unread = (slot: Slot): string | null => { try { const t = localStorage.getItem(key(slot)); return t && !deserialize(t) ? t : null; } catch { return null; } };
export const unreadable = (): boolean => !!(unread('auto') ?? unread('manual'));
/** All of them, those still in their place first. */
export function lost(): string[] {
  const out = [unread('auto'), unread('manual')];
  try { for (let n = 0, t; (t = localStorage.getItem(aside(n))) !== null; n++) out.push(t); } catch { /* storage unavailable */ }
  return [...new Set(out.filter((t) => t !== null))];
}
/** An autosave that cannot be read is still in its place and could not be moved: nothing may be written there. */
let barred = false;
/** Moved, not copied: there may be no room for it twice. False if it is still where it was. */
function putAside(slot: Slot): boolean {
  const t = unread(slot); if (!t) return true;
  try {
    let n = 0; while (localStorage.getItem(aside(n)) !== null) n++;
    localStorage.removeItem(key(slot));
    try { localStorage.setItem(aside(n), t); return true; } catch { localStorage.setItem(key(slot), t); }
  } catch { /* storage unavailable */ }
  return false;
}
/** What there is to go on with: the running campaign or, if that cannot be read, the beginning of its last turn (`early`). */
export function running(): { g: GameState; early: boolean } | null {
  const g = peek('auto'), spare = !g && unread('auto') ? peek('turn') : null;
  return g ? { g, early: false } : spare && { g: spare, early: true };
}
export function load(slot: 'auto' | 'manual'): boolean {
  const g = slot === 'auto' ? running()?.g : peek(slot), spare = slot === 'auto' ? peek('turn') : null;
  if (!g) return false;
  adopt(g, spare?.born === g.born ? turnOf(spare) : '');
  return true;
}
/** Goes on with a campaign that was written down or brought in from outside; it takes the place of the running one. */
export function adopt(g: GameState, mark?: string) { take(mark); store.game = g; store.opening = []; commit(); }
export function start(f: MajorId) { beginGuide(!!running() || !!peek('manual')); take(); store.game = newGame(f, Math.floor(Math.random() * 2 ** 31)); commit(); }
/** Asks the map to bring a place into view and open it. Nobody listens while the map is not on the screen. */
export const LOOK = 'sengoku:look';
export const lookAt = (t: string) => dispatchEvent(new CustomEvent(LOOK, { detail: t }));
export function toTitle() { store.game = null; recruiting.open = false; keeping.elsewhere = trouble.halted = false; redraw(); }
/** Stores the opening events of a battle so the battle screen can animate them. */
export function beginBattle(ev: BattleEvent[] | null): boolean { if (!ev) return false; store.opening = ev; commit(); return true; }
