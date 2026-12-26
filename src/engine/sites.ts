import { CARDS } from '../data/cards';
import { PROVISIONAL as P } from '../data/config';
import { SITE_EVENTS, SITES } from '../data/sites';
import { TERRITORIES } from '../data/territories';
import { describeFx } from '../data/text';
import { WARRIORS } from '../data/warriors';
import { chance, pick, rand, shuffle } from './rng';
import {
  endPlayerTurn, enlist, fightAtSite, findable, gainCard, gainCurse, gainExp, gainItem, gainRelic, guardOf, log, maxHpOf, ownsKind, priceScale, randomItem, randomRelic, rollCards, roster,
} from './strategy';
import type { BattleEvent, GameState, SiteFx, SiteOption, SiteOutcome } from './types';

/**
 * Stories tied to one place. Flow: a stationed warrior signals (noticed) -> the player visits, which spends the turn
 * -> choices -> consequences one at a time -> the turn ends. The place is marked done the moment it is visited, so
 * neither reloading nor losing and retaking the land can start it again.
 */
export type SiteStatus = 'none' | 'done' | 'available' | 'dormant';
export function siteStatus(s: GameState, tid: string): SiteStatus {
  if (!SITES[tid]) return 'none';
  if (s.sites.done.includes(tid)) return 'done';
  return s.sites.noticed.includes(tid) && staffed(s, tid) ? 'available' : 'dormant';
}
const staffed = (s: GameState, tid: string) => s.owner[tid] === s.player && !!guardOf(s, tid);
export const availableSites = (s: GameState) => s.sites.noticed.filter((t) => siteStatus(s, t) === 'available');
/** Visiting is the turn's action, so it is an alternative to marching out. */
export const canVisit = (s: GameState, tid: string) => s.phase === 'player' && !s.attacked && siteStatus(s, tid) === 'available';

/** Start of a turn: stationed warriors may notice something about the place they hold. */
export function rollNotices(s: GameState) {
  for (const { site } of shuffle(s, SITE_EVENTS)) {
    if (availableSites(s).length >= P.noticeMax) return;
    if (siteStatus(s, site) !== 'dormant' || !staffed(s, site) || s.sites.noticed.includes(site)) continue;
    if (chance(s, P.noticeChance)) {
      s.sites.noticed.push(site);
      log(s, `${WARRIORS[guardOf(s, site)!.defId].name}が${TERRITORIES[site].name}で何かに気づいた`, s.player);
    }
  }
}

export const money = (s: GameState, n: number) => Math.round((n * priceScale(s)) / 10) * 10;
export const currentOptions = (s: GameState): SiteOption[] => SITES[s.event!.site].nodes[s.event!.node].options;
export const affordable = (s: GameState, o: SiteOption) => !o.cost || s.money >= money(s, o.cost);

export function visitSite(s: GameState, tid: string): boolean {
  if (!canVisit(s, tid)) return false;
  s.attacked = true;
  s.sites.done.push(tid);
  s.sites.noticed = s.sites.noticed.filter((t) => t !== tid);
  s.event = { site: tid, node: 'start', stage: 'choose', text: '', notes: [], todo: [], cards: [] };
  s.phase = 'event';
  log(s, `${TERRITORIES[tid].name}を訪れた「${SITES[tid].title}」`, s.player, true);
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
    if (x.t === 'pick' && !s.cardGained) { e.cards = rollCards(s, 'event', x.pool); e.stage = 'pick'; return; }
    e.todo.shift();
    apply(s, x);
  }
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
      else if (gainCard(s, x.id)) note(s, `札「${CARDS[x.id].name}」が加わった`);
      break;
    case 'relic': {
      const r = randomRelic(s, x.id);
      if (r) { gainRelic(s, r.id); note(s, `家宝「${r.name}」を得た`); } else { s.money += money(s, 1500); note(s, `金+${money(s, 1500).toLocaleString('ja-JP')}（家宝はもう残っていない）`); }
      break;
    }
    case 'item': { const d = randomItem(s, x.id); gainItem(s, d.id); note(s, `道具「${d.name}」を得た`); break; }
    case 'exp': {
      const g = guardOf(s, s.event!.site);
      for (const w of x.all ? roster(s, s.player) : g ? [g] : []) {
        const up = gainExp(w, x.n, s);
        if (up) note(s, `${WARRIORS[w.defId].name}がLv${w.level}になった`);
      }
      note(s, describeFx(x, (n) => n).text);
      break;
    }
    case 'heal': case 'hurt': {
      const g = guardOf(s, s.event!.site);
      for (const w of x.all ? roster(s, s.player) : g ? [g] : []) {
        const n = Math.round((maxHpOf(w) * x.pct) / 100);
        w.hp = x.t === 'heal' ? Math.min(maxHpOf(w), w.hp + n) : Math.max(1, w.hp - n); // a story never kills
      }
      note(s, describeFx(x, (n) => n).text, x.t === 'heal');
      break;
    }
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
  if (id && gainCard(s, id)) note(s, `札「${CARDS[id].name}」を得た`);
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
  if (s.phase !== 'event' || s.event!.stage !== 'party' || x?.t !== 'fight') return null;
  const level = P.siteFoeLevel + x.tier + Math.floor(s.progress / P.siteFoeLevelPer);
  return fightAtSite(s, s.event!.site, helperIds, x.foes.map((defId, i) => ({ warriorId: null, defId, level: level + (i ? 0 : 1) })));
}
/** Called when the result of the fight has been read. */
export function afterSiteFight(s: GameState, won: boolean): void {
  const e = s.event!, x = e.todo.shift();
  if (x?.t === 'fight') {
    e.text = won ? '切り抜けた。約束の品は、こちらのものだ。' : '退くしかなかった。命があっただけ、良しとしよう。';
    e.todo = won ? [...x.win] : [...x.lose];
  }
  s.phase = 'event';
  advance(s);
}
/** Leaves the place; the visit was this turn's action, so the rivals move next. */
export function leaveSite(s: GameState): boolean {
  if (s.phase !== 'event' || s.event?.stage !== 'end') return false;
  s.event = null;
  s.phase = 'player';
  return endPlayerTurn(s);
}
