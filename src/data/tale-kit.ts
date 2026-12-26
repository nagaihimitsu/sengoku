import type { SiteFx, SiteOption, SiteOutcome, TaleDef } from '../engine/types';

/** Building blocks for stories: the ones above ground (sites.ts) and those told in the labyrinths (dungeons/). */
export const gold = (n: number): SiteFx => ({ t: 'gold', n });
export const pick = (pool: 'any' | 'rare' | 'free'): SiteFx => ({ t: 'pick', pool });
export const curse: SiteFx = { t: 'gain', id: 'curse' }; // any of them, except those that can never be shaken off
export const remove: SiteFx = { t: 'remove' };
export const swap = (pool: 'any' | 'rare'): SiteFx => ({ t: 'swap', pool });
export const relic = (id: string): SiteFx => ({ t: 'relic', id }); // a relic id, 'common' or 'rare'
export const item = (id: string): SiteFx => ({ t: 'item', id }); // an item id, a rarity or 'any'
export const exp = (n: number, all = false): SiteFx => ({ t: 'exp', n, all });
export const omen = (name: string, battles: number, mods: Extract<SiteFx, { t: 'omen' }>['mods']): SiteFx => ({ t: 'omen', name, battles, mods });
export const heal = (pct: number, all = true): SiteFx => ({ t: 'heal', pct, all });
export const hurt = (pct: number, all = false): SiteFx => ({ t: 'hurt', pct, all });
export const join = (id: string): SiteFx => ({ t: 'join', id }); // an ordinary person, never a named warrior
export const gain = (id: string): SiteFx => ({ t: 'gain', id });
export const fight = (foes: [string, string, string], tier: number, win: SiteFx[], lose: SiteFx[] = []): SiteFx => ({ t: 'fight', foes, tier, win, lose });
// --- below ground: hurt(n) strikes whoever walks ahead, hurt(n, true) all three, struck(n) any one of them ---
export const struck = (pct: number): SiteFx => ({ t: 'hurt', pct, all: false, any: true });
export const offer: SiteFx = { t: 'offer' }; // needs an option with `needs: 'item'`
export const lose = (n = 1): SiteFx => ({ t: 'lose', n });
export const wayDown: SiteFx = { t: 'dungeon' };

type Node = TaleDef['nodes'][string];
/** One ending. The weight is relative to the other endings of the same choice. */
export const end = (weight: number, text: string, ...fx: SiteFx[]): SiteOutcome => ({ weight, text, fx });
export const on = (goto: string, weight = 1): SiteOutcome => ({ weight, text: '', fx: [], goto });
/** `hint` is all the player is told before choosing. */
export const opt = (label: string, hint: string, ...outcomes: SiteOutcome[]): SiteOption => ({ label, hint, outcomes });
export const paid = (cost: number, o: SiteOption): SiteOption => ({ ...o, cost });
export const with1 = (o: SiteOption): SiteOption => ({ ...o, needs: 'item' });
export const node = (text: string, ...options: SiteOption[]): Node => ({ text, options });
export const tale = (title: string, who: string, start: Node, more: Record<string, Node> = {}): TaleDef => ({ title, who, nodes: { start, ...more } });
