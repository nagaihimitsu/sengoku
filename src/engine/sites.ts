import { CARDS } from '../data/cards';
import { PROVISIONAL as P } from '../data/config';
import { ITEMS } from '../data/items';
import { TALES } from '../data/dungeons';
import { SITE_EVENTS, SITES } from '../data/sites';
import { TERRITORIES } from '../data/territories';
import { describeFx } from '../data/text';
import { WARRIORS } from '../data/warriors';
import { afterTale, doorOpen, findCard, openDoor, partyOf } from './dungeon';
import { chance, pick, rand, shuffle } from './rng';
import {
  canAct, enlist, fightAtSite, findable, gainCard, gainCurse, gainExp, gainItem, gainRelic, log, maxHpOf, ownsKind, priceScale, randomItem, randomRelic, rollCards, roster, adminsOf, tellerOf,
} from './strategy';
import type { BattleEvent, GameState, SiteFx, SiteOption, SiteOutcome, SiteVisit, TaleDef, WarriorState } from './types';

/**
 * Stories tied to one place. Flow: an administrator of the place signals (noticed) -> the player visits, which costs an action
 * -> choices -> consequences one at a time -> back to the map. The place is marked done the moment it is visited, so
 * neither reloading nor losing and retaking the land can start it again. Four castles have a second story, which opens
 * the way into their labyrinth (dungeon.ts); from then on the place stays 'open' until its hoard has been taken. What
 * happens to a party down there is told here as well.
 */
export type SiteStatus = 'none' | 'done' | 'available' | 'dormant' | 'open';
export function siteStatus(s: GameState, tid: string): SiteStatus {
  if (!SITES[tid]) return 'none';
  if (!s.sites.done.includes(tid)) return s.sites.noticed.includes(tid) && staffed(s, tid) ? 'available' : doorOpen(s, tid) ? 'open' : 'dormant'; // a star may have broken open the way down before anybody told a story
  const d = s.dungeons[tid];
  return !d || d.rewarded ? 'done' : d.found ? 'open' : d.noticed && staffed(s, tid) ? 'available' : 'done';
}
/** The story being told: one of a labyrinth, or the first of the place. */
export const taleOf = (e: SiteVisit): TaleDef => (e.tale ? TALES[e.tale] : SITES[e.site]);
/** Told among the three who are below ground, not at the place above. */
const below = (s: GameState) => !!s.dungeon;
/** Only those who govern a place find out about it; its defenders and the undeployed do not. */
const staffed = (s: GameState, tid: string) => s.owner[tid] === s.player && adminsOf(s, tid).length > 0;
export const availableSites = (s: GameState) => SITE_EVENTS.map((x) => x.site).filter((t) => siteStatus(s, t) === 'available');
/** A visit costs one action, like marching out. */
export const canVisit = (s: GameState, tid: string) => canAct(s) && siteStatus(s, tid) === 'available';

/** Start of a turn: administrators may notice something about the place they govern. */
export function rollNotices(s: GameState) {
  for (const { site } of shuffle(s, SITE_EVENTS)) {
    if (availableSites(s).length >= P.noticeMax) return;
    if (siteStatus(s, site) !== 'dormant' || !staffed(s, site) || s.sites.noticed.includes(site)) continue;
    if (chance(s, P.noticeChance)) {
      s.sites.noticed.push(site);
      log(s, `${WARRIORS[adminsOf(s, site)[0].defId].name}が${TERRITORIES[site].name}で何かに気づいた`, s.player);
    }
  }
}

export const money = (s: GameState, n: number) => Math.round((n * priceScale(s)) / 10) * 10;
export const currentOptions = (s: GameState): SiteOption[] => taleOf(s.event!).nodes[s.event!.node].options;
export const affordable = (s: GameState, o: SiteOption) => (!o.cost || s.money >= money(s, o.cost)) && (o.needs !== 'item' || s.items.length > 0);

export function visitSite(s: GameState, tid: string): boolean {
  if (!canVisit(s, tid)) return false;
  s.actions--;
  const second = s.sites.done.includes(tid);
  if (!second) s.sites.done.push(tid);
  s.sites.noticed = s.sites.noticed.filter((t) => t !== tid);
  s.event = { site: tid, ...(second ? { tale: `${tid}.door` } : {}), node: 'start', stage: 'choose', text: '', notes: [], todo: [], cards: [] };
  s.phase = 'event';
  log(s, `${TERRITORIES[tid].name}を訪れた「${taleOf(s.event).title}」`, s.player, true);
  return true;
}
export function chooseOption(s: GameState, index: number): boolean {
  const e = s.event;
  if (s.phase !== 'event' || e?.stage !== 'choose') return false;
  const o = currentOptions(s)[index];
  if (!o || !affordable(s, o)) return false;
  if (o.cost) spend(s, money(s, o.cost));
  const out = roll(s, o.outcomes);
  if (out.goto) { e.node = out.goto; return true; }
  e.text = out.text;
  e.todo = [...out.fx];
  advance(s);
  return true;
}
function roll(s: GameState, outs: SiteOutcome[]): SiteOutcome {
  let r = rand(s) * outs.reduce((n, o) => n + (o.weight ?? 1), 0);
  return outs.find((o) => (r -= o.weight ?? 1) < 0) ?? outs[outs.length - 1];
}
const spend = (s: GameState, n: number) => { s.money -= n; s.event!.notes.push({ text: `金-${n.toLocaleString('ja-JP')}`, good: false }); };
const note = (s: GameState, text: string, good = true) => s.event!.notes.push({ text, good });

/** Applies consequences until one needs the player, or none are left. */
function advance(s: GameState): void {
  const e = s.event!;
  for (;;) {
    const x = e.todo[0];
    if (!x) { e.stage = 'end'; return; }
    if (x.t === 'fight') { e.stage = 'party'; return; }
    if ((x.t === 'remove' || x.t === 'swap') && removable(s)) { e.stage = x.t; return; }
    if (x.t === 'offer' && s.items.length) { e.stage = 'offer'; return; }
    if (x.t === 'pick' && (below(s) || !s.cardGained)) { e.cards = rollCards(s, 'event', x.pool); e.stage = 'pick'; return; }
    e.todo.shift();
    apply(s, x);
  }
}
/** Whom a consequence touches: the administrator who tells it or everybody, and in a labyrinth whoever walks ahead, anyone, or all three. */
function touched(s: GameState, x: { all: boolean; any?: boolean }): WarriorState[] {
  if (below(s)) { const p = partyOf(s); return x.all ? p : x.any && p.length ? [pick(s, p)] : p.slice(0, 1); }
  const g = tellerOf(s, s.event!.site);
  return x.all ? roster(s, s.player) : g ? [g] : [];
}
export const removable = (s: GameState) => s.deck.length > P.minDeck && s.deck.some((id) => !CARDS[id].bound);
function apply(s: GameState, x: SiteFx): void {
  switch (x.t) {
    case 'gold': {
      const n = money(s, Math.abs(x.n));
      const got = x.n > 0 ? n : -Math.min(n, Math.max(0, s.money)); // a story never puts the treasury into debt
      s.money += got;
      note(s, got ? `金${got > 0 ? '+' : '-'}${Math.abs(got).toLocaleString('ja-JP')}` : '失う金もなかった', got > 0);
      break;
    }
    case 'gain':
      if (x.id === 'curse' || CARDS[x.id].school === 'curse') note(s, `呪い札「${CARDS[gainCurse(s, x.id === 'curse' ? undefined : x.id)].name}」が加わった`, false);
      else if (below(s)) { findCard(s, x.id); note(s, `札「${CARDS[x.id].name}」が加わった`); }
      else if (gainCard(s, x.id)) note(s, `札「${CARDS[x.id].name}」が加わった`);
      break;
    case 'relic': {
      const r = randomRelic(s, x.id);
      if (r) { gainRelic(s, r.id); note(s, `家宝「${r.name}」を得た`); } else { s.money += money(s, 1500); note(s, `金+${money(s, 1500).toLocaleString('ja-JP')}（家宝はもう残っていない）`); }
      break;
    }
    case 'item': { const d = randomItem(s, x.id); gainItem(s, d.id); note(s, `道具「${d.name}」を得た`); break; }
    case 'exp': {
      for (const w of touched(s, x)) {
        const up = gainExp(w, x.n, s);
        if (up) note(s, `${WARRIORS[w.defId].name}がLv${w.level}になった`);
      }
      note(s, describeFx(x, (n) => n, below(s)).text);
      break;
    }
    case 'heal': case 'hurt': {
      const who = touched(s, x);
      for (const w of who) {
        const n = Math.round((maxHpOf(w) * x.pct) / 100);
        w.hp = x.t === 'heal' ? Math.min(maxHpOf(w), w.hp + n) : Math.max(1, w.hp - n); // a story never kills
      }
      note(s, below(s) && !x.all && who[0] ? `${WARRIORS[who[0].defId].name}のHPが${x.pct}%${x.t === 'heal' ? '回復' : '減った'}` : describeFx(x, (n) => n, below(s)).text, x.t === 'heal');
      break;
    }
    case 'lose': {
      const gone = shuffle(s, s.items.map((_, i) => i)).slice(0, x.n).sort((a, b) => b - a).map((i) => s.items.splice(i, 1)[0]);
      note(s, gone.length ? `道具「${gone.map((id) => ITEMS[id].name).join('」「')}」を失った` : '失う道具もなかった', !gone.length);
      break;
    }
    case 'dungeon': openDoor(s, s.event!.site); note(s, describeFx(x, (n) => n).text); break;
    case 'offer': note(s, '差し出す道具がなかった', false); break;
    case 'join':
      if (ownsKind(s, x.id)) { s.money += money(s, 800); note(s, `${WARRIORS[x.id].name}はすでにいる。代わりに金+${money(s, 800).toLocaleString('ja-JP')}`); } else { enlist(s, x.id); note(s, describeFx(x, (n) => n).text); }
      break;
    case 'omen':
      s.omens.push({ name: x.name, battles: x.battles, mods: x.mods });
      { const d = describeFx(x, (n) => n); note(s, d.text, d.good); }
      break;
    case 'pick': note(s, 'このターンはすでに札を得ている', false); break;
    case 'remove': case 'swap': note(s, '札が少なすぎて、何も起きなかった', false); break;
    case 'fight': break;
  }
}
/** Stage 'pick': take one of the offered cards, or null to leave them. */
export function pickSiteCard(s: GameState, id: string | null): boolean {
  const e = s.event;
  if (e?.stage !== 'pick' || (id && !e.cards.includes(id))) return false;
  if (id && below(s)) { findCard(s, id); note(s, `札「${CARDS[id].name}」を得た`); }
  else if (id && gainCard(s, id)) note(s, `札「${CARDS[id].name}」を得た`);
  return step(s);
}
/** Stage 'offer': index into the items. */
export function giveUpItem(s: GameState, index: number): boolean {
  if (s.event?.stage !== 'offer' || !s.items[index]) return false;
  note(s, `道具「${ITEMS[s.items.splice(index, 1)[0]].name}」を差し出した`, false);
  return step(s);
}
/** Stages 'remove' and 'swap': index into the deck. */
export function giveUpCard(s: GameState, index: number): boolean {
  const e = s.event;
  if (!e || (e.stage !== 'remove' && e.stage !== 'swap') || !s.deck[index] || CARDS[s.deck[index]].bound) return false;
  const x = e.todo[0], [old] = s.deck.splice(index, 1);
  if (x.t === 'swap') {
    // A colourless card turns into another colourless one, everything else into one of the nation's own.
    const pool = findable(s, CARDS[old].school === 'free' ? 'free' : 'any').filter((c) => c.id !== old && (x.pool !== 'rare' || c.rarity === 'rare'));
    const now = pick(s, pool);
    s.deck.push(now.id); // an exchange, so it does not count as this turn's new card
    note(s, `「${CARDS[old].name}」が「${now.name}」に変わった`);
  } else note(s, `「${CARDS[old].name}」を手放した`);
  return step(s);
}
function step(s: GameState): true { s.event!.cards = []; s.event!.todo.shift(); advance(s); return true; }

/** Stage 'party': the stationed warrior leads, two others help, as in any defence. */
export function startSiteFight(s: GameState, helperIds: string[]): BattleEvent[] | null {
  const x = s.event?.todo[0];
  if (s.phase !== 'event' || s.event!.stage !== 'party' || x?.t !== 'fight' || below(s)) return null;
  const level = P.siteFoeLevel + x.tier + Math.floor(s.progress / P.siteFoeLevelPer);
  return fightAtSite(s, s.event!.site, helperIds, x.foes.map((defId, i) => ({ warriorId: null, defId, level: level + (i ? 0 : 1) })));
}
/** Called when the result of the fight has been read. */
export function afterSiteFight(s: GameState, won: boolean): void {
  const e = s.event!, x = e.todo.shift();
  if (x?.t === 'fight') {
    e.text = won ? (below(s) ? '静けさが戻った。まだ、先へ進める。' : '切り抜けた。約束の品は、こちらのものだ。') : below(s) ? '気がつくと、仲間に担がれて地上へ向かっていた。' : '退くしかなかった。命があっただけ、良しとしよう。';
    e.todo = won ? [...x.win] : [...x.lose];
  }
  if (s.dungeon) { const d = s.dungeons[s.dungeon.site]; if (won) d.wins++; else { d.falls++; s.dungeon.beaten = true; } }
  s.phase = 'event';
  advance(s);
}
/** Leaves the place, or walks on in the labyrinth. The rest of the turn is still the player's. */
export function leaveSite(s: GameState): boolean {
  if (s.phase !== 'event' || s.event?.stage !== 'end') return false;
  s.event = null;
  if (s.dungeon) afterTale(s); else s.phase = 'player';
  return true;
}
