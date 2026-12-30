import { ARRIVALS, MUSTER, stageAt } from '../data/campaign';
import { CARDS, poolOf, SCHOOL_OF } from '../data/cards';
import { CONFIRMED, expToNext, PROVISIONAL as P } from '../data/config';
import { maxLevel, traitsAt } from '../data/growth';
import { ENCOUNTER, ENCOUNTERS } from '../data/encounters';
import { foeOf } from '../data/foes';
import { FACTIONS, MAJORS } from '../data/factions';
import { RANKS } from '../data/finale';
import { TERRITORIES, TERRITORY_IDS } from '../data/territories';
import { ROSTER_IDS, WARRIORS } from '../data/warriors';
import { arrive, drill, edgeOf, foundGarrisons, rivals, spawn, stageOf, tidyRaiders, wildBand } from './ai';
import { freshArts, maxHpAt, sumMods, upgradeBattle } from './battle';
import { freshDungeons } from './dungeon';
import { freshFinale } from './finale';
import { flaw } from './integrity';
import { modernMods, oldMaxHp } from './legacy';
import { pick } from './rng';
import { adminBlock, adminsOf, escortsOf, freshExtras, guardOf, isNamed, landBonus, log, maxActions, maxHpOf, place, playerMods, roster, taken, territoriesOf, usable } from './strategy';
import type { BattleState, GameState, HandCard, WarriorState } from './types';

/**
 * What each version of a save brought. Saves from version 3 on are upgraded step by step in `deserialize`; tests/old-saves.json holds a real
 * one of each. Whoever raises the number adds a line here, a step there, and a save of the version before to the tests.
 *  4  relics, stories, the travelling merchant
 *  5  lasting wounds
 *  6  encounters, spoils, richer battles
 *  7  a card pool for each nation
 *  8  abilities instead of attack and defence
 *  9  posts of a sortie, the black nation, stages of the campaign
 * 10  consumable items
 * 11  several actions a turn, territories built up, labyrinths
 * 12  defence and administration apart
 * 13  one administrator a place, thirty warriors, people who were let go
 * 14  administrators develop their place
 * 15  cards redrawn around styles
 * 16  the fire of 護摩
 * 17  a shorter campaign, unpaid warriors
 * 18  supports of the lords, restless land (gone again since 20)
 * 19  ambitions (gone again since 20), stars of ill omen, a last battle of nine
 * 20  the scroll: what happened to whom; unifying the realm before the last battle
 * 21  unused cards made way for heavier ones
 * 22  those beside a guard are people of their own, parties of one to three, rivals that rest and take generals into service
 * 23  tougher ogres, three weasels with a part each
 * 24  bones, snow children and the faceless have other HP
 * 25  a snow child and its ball are one, and come with companions
 * 26  鎌鼬 is one creature again, and others of its place stand where its brothers were
 * 27  鬼火 has the HP it had before its fire jumped
 */
export const SAVE_VERSION = 27;

export const serialize = (s: GameState) => JSON.stringify(s);
/** A battle in progress goes on under the new rules, with everyone's HP, cards and statuses as they were. */
function reviseBattle(s: GameState, b: BattleState) {
  b.crit = 0;
  b.stances = modernMods(b.stances as Record<string, number>);
  b.land = { ally: playerMods(s), enemy: b.attacker === s.player || b.kind === 'boss' ? landBonus(s, b.defender === s.player ? 'heaven' : b.defender) : landBonus(s, b.attacker) };
  Object.assign(b.count, { skills: 0, bigs: 0 });
  for (const u of b.units) {
    for (const k of ['atk', 'def', 'luck']) delete (u as unknown as Record<string, unknown>)[k];
    u.level = Math.min(u.side === 'ally' ? maxLevel(u.defId) : Infinity, u.level);
    u.grow = Math.round(u.grow / 6);
    u.mods = u.side === 'ally' ? sumMods(traitsAt(u.defId, u.level).map((t) => t.mods)) : {};
  }
}
/** Cards and relics that moved to the black nation, and what the others have instead. */
const NOW_FREE: Record<string, string> = { houroku: 'kagyuu', teppou: 'touseki', kunikuzushi: 'hajoutsui', tamabukuro: 'shokoku', hinawa: 'sakigake' };
/** A campaign from before the fourth nation: it raises its banner in the great castle if nobody has taken it; otherwise its people wander, and the castle counts as taken. */
function foundBlack(s: GameState) {
  const f = 'black', seat = FACTIONS[f].capital!, over = s.phase === 'bossSelect' || s.phase === 'victory' || s.battle?.kind === 'boss' || (s.result?.kind === 'boss');
  Object.assign(s, { progress: 0, stageSeen: 1, idle: {}, sieges: 0, respite: 0, settled: null });
  const land = TERRITORY_IDS.filter((t) => s.owner[t] !== 'neutral').length;
  s.progress = Math.min(P.oldSaveProgress, s.turn - 1 + Math.max(0, Math.floor((land - 15) / 4))); s.stageSeen = stageAt(s.progress).id; // no old campaign wakes up among legends
  const stands = !over && s.owner[seat] === 'neutral';
  for (const id of ROSTER_IDS) {
    const d = WARRIORS[id], w = s.warriors[id];
    if (w && !(d.faction === f && w.faction !== s.player && w.status !== 'dead')) continue;
    const own = d.faction === s.player, joins = own || (d.faction === f ? stands : !s.eliminated.includes(d.faction));
    if (w) { w.homeFaction = d.faction; if (s.battle?.units.some((u) => u.warriorId === id) || s.pending?.party.includes(id)) continue; }
    s.warriors[id] = { ...(w ?? { id, defId: id, level: d.startLevel, exp: 0, hp: maxHpAt(id, d.startLevel) }), homeFaction: d.faction, faction: joins ? d.faction : 'neutral', status: !joins ? 'ronin' : d.faction === f ? 'away' : 'alive', territory: null, role: 'defense' };
  }
  if (stands) {
    for (const t of TERRITORY_IDS) if (TERRITORIES[t].owner === f && s.owner[t] === 'neutral' && s.battle?.territory !== t && s.event?.site !== t) {
      const g = guardOf(s, t);
      if (g) { g.territory = null; if (isNamed(g.defId)) g.status = 'ronin'; }
      s.owner[t] = f;
    }
    arrive(s, f, Infinity);
    for (const w of roster(s, f)) { w.level = Math.min(maxLevel(w.defId), Math.max(1, w.level + edgeOf(s, f).level)); w.hp = maxHpOf(w); }
    s.warriors[ARRIVALS[f][0]].territory = seat;
    for (const t of territoriesOf(s, f)) if (!guardOf(s, t)) spawn(s, pick(s, MUSTER[f][stageOf(s).id].soldiers), f).territory = t;
    log(s, `${FACTIONS[f].name}が${TERRITORIES[seat].name}に旗を揚げた`, f, true);
  } else {
    if (!s.eliminated.includes(f)) s.eliminated.push(f);
    if ((over || s.owner[seat] === s.player) && !s.conqueredCapitals.includes(seat)) s.conqueredCapitals.push(seat);
  }
  tidyRaiders(s);
  const now = (id: string) => NOW_FREE[id] ?? id, card = (c: HandCard) => { c.id = now(c.id); };
  s.deck = s.deck.map(now); s.relics = s.relics.map(now);
  if (s.shop) for (const i of [...s.shop.cards, ...s.shop.free, ...s.shop.relics]) i.id = now(i.id);
  if (s.event) s.event.cards = s.event.cards.map(now);
  if (s.result) Object.assign(s.result, { cards: s.result.cards.map(now), relics: s.result.relics.map(now) });
  if (s.battle) { s.battle = { ...freshArts(), ...s.battle }; for (const p of [s.battle.draw, s.battle.hand, s.battle.discard, s.battle.exhausted]) p.forEach(card); for (const u of s.battle.units) u.status = { ...u.status }; }
}
/** Cards that left the game when each nation's pool was redrawn around its styles (data/styles.ts), and what took their place. */
export const HEIRS: Record<string, string> = {
  bukiotoshi: 'ikkatsu', nadegiri: 'rengeki', tsujikaze: 'kijinran', daijoudan: 'kabutowari', kamaekuzushi: 'kabutowari', shukyuu: 'saedachi', kaishaku: 'kenbu',
  kimachi: 'karuwaza', fuiuchi: 'yamiuchi', senpuku: 'zanei', ninken: 'kasumigiri', futokoro: 'kirigakure', saiki: 'kisaku', suiton: 'karakuri',
  hoshiura: 'maen', yobimodoshi: 'ooharae', tamagurai: 'reiki', kimon: 'yakuyoke',
  buntori: 'tsurube', joumon: 'yoroikudaki', tanebi: 'danyakuko',
  shinsui: 'kekkai', amagoi: 'meisou', kamioroshi: 'meisou', mangan: 'reidan',
};
/** Cards that left in version 21, and what took their place. */
export const HEIRS_21: Record<string, string> = {
  kiai: 'togi', chidome: 'chisui', yoroidoshi: 'kabutowari', senaka: 'seigan', koubou: 'rengeki', shingan: 'nitou', gyakujou: 'iji', samidare: 'ranbu',
  fukiya: 'shikomibari', kuchifuji: 'kagenui', suki: 'ranpa', kyuusho: 'happou', kakushiba: 'sutekunai', kyuushomikiri: 'anki', dokushu: 'dokuya', densen: 'ekibyou',
  misogi: 'reifu', nenbutsu: 'kekkai', zashiki: 'shakyou', katashiro: 'kuyou', kotodama: 'kanashibari', ushimitsu: 'hitodama', ryouiki: 'honryuu', ryumyaku: 'meisou', tatarigami: 'noroi',
  daijiri: 'yamagatana', tamagome: 'monomi', chirashi: 'hourokuhiya', nukidama: 'shikin', hayagomegamae: 'hikae', yonabe: 'issaisouten', houroku: 'hidaru', houretsu: 'issei',
  kachidoki: 'kenshou', suketachi: 'taryuu', taishou: 'kagemusha', sae: 'kyuuhou', kuujou: 'kyuuhou',
};
/** The same for relics: 髑髏の金盃 did what 苦痛の印 does, only with curses. */
const RELIC_HEIRS: Record<string, string> = { dokurohai: 'kutsuu' };
/** Replaces cards wherever a campaign keeps them. Reads saves of every version, so most places may be missing. */
function recast(s: GameState, heirs: Record<string, string>) {
  const now = (id: string) => heirs[id] ?? id, each = (l?: Array<{ id: string }>) => { for (const x of l ?? []) x.id = now(x.id); };
  s.deck = s.deck.map(now);
  each(s.shop?.cards); each(s.shop?.free); each(s.dungeon?.haul?.filter((x) => x.kind === 'card'));
  const relic = (id: string) => RELIC_HEIRS[id] ?? id;
  if (s.relics) s.relics = s.relics.map(relic);
  if (s.result?.relics) s.result.relics = s.result.relics.map(relic);
  const chests = Object.values(s.dungeons ?? {}).map((d) => (d.open?.kind === 'chest' ? d.open.loot : null));
  for (const x of [s.event, s.result, s.dungeon?.spoils, ...chests]) if (x?.cards) x.cards = [...new Set(x.cards.map(now))]; // two that left may share an heir
  const b = s.battle;
  if (b) { for (const p of [b.draw, b.hand, b.discard, b.exhausted, b.choice?.offer]) each(p); if (b.playing?.used) each([b.playing.used]); delete (b.land?.ally as Record<string, number> | undefined)?.startCurse; } // what 髑髏の金盃 did has happened already
}
/** The two beside a guard used to be made up for every battle. Now they are people: every garrison gets its own, and those who are fighting right now are the ones standing there. */
function giveEscorts(s: GameState) {
  foundGarrisons(s);
  const p = s.pending, b = s.battle, camp = p?.attacker === 'neutral' ? s.warriors[p.party[0]]?.territory : null;
  if (p && camp) p.party.push(...escortsOf(s, camp).map((w) => w.id));
  const there = b?.kind === 'offense' ? b.territory : b?.kind === 'defense' ? camp : null, two = there ? escortsOf(s, there) : [];
  for (const u of b ? [...b.fallen, ...b.units] : []) {
    const i = u.side === 'enemy' && !u.warriorId ? two.findIndex((w) => w.defId === u.defId) : -1;
    if (i >= 0) u.warriorId = two.splice(i, 1)[0].id;
  }
}
export function deserialize(text: string): GameState | null {
  try {
    const s = JSON.parse(text) as GameState;
    if (s.version < 16) recast(s, HEIRS);
    if (s.version < 21) recast(s, s.version < 9 ? { ...HEIRS_21, houroku: 'kagyuu' } : HEIRS_21); // before version 9 焙烙玉 was colourless and stays so
    if (s.version < 12) for (const w of Object.values(s.warriors)) w.role = 'defense'; // whoever held a place so far was its guard
    if ((s.version as number) === 3) { // same map and warriors; only the newer systems are missing
      Object.assign(s, freshExtras(), { version: 4, event: null, phase: s.phase === 'event' ? 'player' : s.phase });
      if (s.result) s.result.fought = true;
    }
    if ((s.version as number) === 4) {
      for (const w of Object.values(s.warriors)) w.hp = oldMaxHp(w.defId, WARRIORS[w.defId].hp, w.level);
      s.version = 5;
    }
    if ((s.version as number) === 5) {
      s.looted = TERRITORY_IDS.filter((t) => TERRITORIES[t].kind !== 'circle' && s.owner[t] === s.player);
      for (const w of Object.values(s.warriors)) if (w.faction === 'neutral' && WARRIORS[w.defId].mob) { const e = ENCOUNTERS.find((x) => x.foes[0] === w.defId); if (e) w.band = e.id; }
      if (s.result) Object.assign(s.result, { relics: [], gold: 0 });
      s.version = 6;
    }
    if ((s.version as number) === 6) { // the schools were redrawn: every card of another nation becomes one of the player's own
      const own = SCHOOL_OF[s.player], pool = poolOf(own).filter((c) => c.rarity !== 'rare');
      const now = (id: string) => {
        if (id === 'naguru') return `naguru_${s.player}`;
        if (id === 'mamoru' || id === 'jingamae') return `mamoru_${s.player}`;
        const c = CARDS[id];
        if (c && [own, 'free', 'curse', 'status'].includes(c.school)) return id;
        return id === 't_shuriken' ? id : pool[[...id].reduce((n, x) => (n * 31 + x.charCodeAt(0)) % 9973, 7) % pool.length].id;
      };
      s.deck = s.deck.map(now);
      if (s.shop) { s.shop.free = []; for (const i of s.shop.cards) i.id = now(i.id); }
      if (s.event) s.event.cards = s.event.cards.map(now);
      if (s.result) Object.assign(s.result, { cards: s.result.cards.map(now), curses: [] });
      if (s.battle) {
        for (const p of [s.battle.draw, s.battle.hand, s.battle.discard, s.battle.exhausted ?? []]) for (const c of p) c.id = now(c.id);
        upgradeBattle(s.battle, own, s.money);
      }
      s.version = 7;
    }
    if ((s.version as number) === 7) { // attack and defence are gone: wounds keep their share, levels their place on the new road
      s.promotions = [];
      for (const w of Object.values(s.warriors)) {
        const share = w.hp / oldMaxHp(w.defId, WARRIORS[w.defId].hp, w.level);
        if (!WARRIORS[w.defId].mob || WARRIORS[w.defId].recruit) w.level = Math.min(maxLevel(w.defId), w.level);
        if (w.level >= maxLevel(w.defId) || w.exp >= expToNext(w.level)) w.exp = 0;
        w.hp = Math.min(maxHpOf(w), Math.max(1, Math.round(maxHpOf(w) * share)));
      }
      s.omens = s.omens.map((o) => ({ ...o, mods: modernMods(o.mods as Record<string, number>) }));
      for (const x of s.event?.todo ?? []) if (x.t === 'omen') x.mods = modernMods(x.mods as Record<string, number>);
      for (const e of s.result?.exp ?? []) e.catchUp = 0;
      if (s.battle) reviseBattle(s, s.battle);
      s.version = 8;
    }
    if ((s.version as number) === 8) {
      foundBlack(s);
      s.version = 9;
    }
    if ((s.version as number) === 9) { // consumable items
      Object.assign(s, { items: [...P.startItems], itemLuck: P.itemChance });
      if (s.shop) s.shop.items = [];
      if (s.result) s.result.items = [];
      if (s.battle) s.battle = { ...freshArts(), ...s.battle, items: [...s.items] };
      s.version = 10;
    }
    if ((s.version as number) === 10) { // several actions a turn, territories that can be built up, labyrinths
      const old = s as unknown as { attacked?: boolean };
      Object.assign(s, { actions: maxActions(s) - (old.attacked ? 1 : 0), built: {}, dungeons: freshDungeons(), dungeon: null });
      delete old.attacked;
      s.version = 11;
    }
    if ((s.version as number) === 11) { // only the undeployed march out by now; those who had left a post for a sortie keep it
      const old = s as unknown as { posts?: Record<string, string> };
      for (const [id, post] of Object.entries(old.posts ?? {})) { const w = s.warriors[id]; if (w && usable(w) && w.faction === s.player && s.owner[post] === s.player && !guardOf(s, post)) w.territory = post; }
      delete old.posts;
      if (s.result) s.result.admins = [];
      s.version = 12;
    }
    if ((s.version as number) === 12) { // one administrator a place: the ablest stays, the others are free again. Who is over the thirtieth place is for the player to say (mustPart)
      s.exiles = {};
      if (s.result) s.result.hands = [];
      for (const t of TERRITORY_IDS) for (const w of adminsOf(s, t).sort((a, b) => adminBlock(b) - adminBlock(a)).slice(CONFIRMED.adminSeats)) {
        place(s, w, null);
        log(s, `内政は1つの地に1人となり、${WARRIORS[w.defId].name}は${TERRITORIES[t].name}から待機に戻った`, s.player, true);
      }
      s.version = 13;
    }
    if ((s.version as number) === 13) { // development goes by itself; what had been built stays
      s.works = {};
      s.version = 14;
    }
    if ((s.version as number) === 14 || (s.version as number) === 15) s.version = 16; // cards and relics were taken care of at the start
    if ((s.version as number) === 16) { // a step of development takes half as long, there are no debts any more
      s.unpaid = [];
      s.money = Math.max(0, s.money);
      for (const [t, n] of Object.entries(s.works)) if (n > 1) s.works[t] = Math.floor(n / 2); else delete s.works[t];
      s.version = 17;
    }
    if ((s.version as number) === 17) { // land that was taken before stays at peace; each nation is as large as it has been so far as anybody remembers
      delete (s as unknown as { governance?: unknown }).governance;
      s.version = 18;
    }
    if ((s.version as number) === 18) { // the stars that would have fallen so far do not fall any more. Whoever stood before the lord of the heavens already has the first two battles behind them only if the fight had begun
      Object.assign(s, { stars: [], news: [], finale: null });
      const fought = s.battle?.kind === 'boss' ? s.battle.units.filter((u) => u.side === 'ally' && u.warriorId).map((u) => u.warriorId!) : s.result?.kind === 'boss' ? s.result.exp.map((x) => x.warriorId) : null;
      if (fought || s.phase === 'bossSelect') s.finale = { ...freshFinale(), ...(fought ? { teams: [[], [], fought], at: 2, beaten: [true, true], tries: 1 } : {}) };
      if (s.battle?.kind === 'boss') for (const u of s.battle.units) if (u.defId === RANKS[2].foes[0]) u.forms = 0;
      s.version = 19;
    }
    if ((s.version as number) === 19) { // nobody has kept track of people so far; the order in which the seats fell is all that is known
      Object.assign(s, { born: s.rng, uniting: false, deeds: {}, annals: taken(s).sort((a, b) => s.conqueredCapitals.indexOf(FACTIONS[a].capital!) - s.conqueredCapitals.indexOf(FACTIONS[b].capital!)).map((f) => ({ turn: 0, k: 'seat', of: f, at: FACTIONS[f].capital! })) });
      // Supports, ambitions and restless land have come and gone; people who had risen are a group like any other now.
      for (const k of ['unrest', 'revolts', 'peak', 'rice', 'ambitions']) delete (s as unknown as Record<string, unknown>)[k];
      s.news = s.news.filter((x) => x.kind === 'star');
      for (const w of Object.values(s.warriors)) if (w.band?.startsWith('ikki')) { const b = w.territory && !s.battle ? wildBand(s, w.territory) : ENCOUNTER.nobushi3; Object.assign(w, { band: b.id, defId: b.foes[0] }); w.hp = maxHpOf(w); if (!w.territory) delete s.warriors[w.id]; }
      for (const f of rivals(s)) drill(s, f);
      s.version = 20;
    }
    if ((s.version as number) === 20) s.version = 21; // cards were taken care of at the start
    if ((s.version as number) === 21) {
      s.rested = {};
      delete (s as unknown as Record<string, unknown>).cardGained;
      if (s.result) delete (s.result as unknown as Record<string, unknown>).cardBlocked;
      for (const [t, n] of Object.entries(s.works)) s.works[t] = Math.min(n, Math.max(1, (P.buildTurns[s.built[t] ?? 0] ?? 1) - 1)); // a step takes less time: what is due comes next turn
      giveEscorts(s);
      s.version = 22;
    }
    if ((s.version as number) === 22) { // whoever is in a battle right now ends it as they began it
      const grown: Record<string, number> = { kooni: 18, akaoni: 20, gokusotsu: 23 }, busy = new Set(s.battle?.units.map((u) => u.warriorId)), trio = ['kama_ten', 'kamaitachi', 'kama_yaku'];
      const winds: Record<string, number> = {};
      for (const w of Object.values(s.warriors)) {
        if (busy.has(w.id)) continue;
        if (grown[w.defId]) w.hp = Math.min(maxHpOf(w), w.hp + grown[w.defId]); // wounds stay what they were
        if (w.band === 'kaze' && w.defId === 'kamaitachi') w.defId = trio[Math.min(2, (winds[w.territory ?? ''] = (winds[w.territory ?? ''] ?? -1) + 1))];
      }
      s.version = 23;
    }
    if ((s.version as number) === 23) {
      const by: Record<string, number> = { gaikotsu: -4, yukinko: -2, noppera: 14 }, busy = new Set(s.battle?.units.map((u) => u.warriorId));
      for (const w of Object.values(s.warriors)) if (by[w.defId]) w.hp = Math.max(1, Math.min(maxHpOf(w), w.hp + (busy.has(w.id) ? 0 : by[w.defId]))); // wounds stay what they were
      s.version = 24;
    }
    if ((s.version as number) === 24) { // the ball is nobody of its own any more: another takes its place, as wounded as it was. One child is left in every group.
      const seen = new Set<string>(), other = (w: WarriorState) => (w.band === 'yukiyama' ? 'higuma' : 'yamainu'), was: Record<string, number> = { yukinko: 32, yukidama: 60 };
      for (const w of Object.values(s.warriors)) {
        if (!was[w.defId]) continue;
        const share = Math.min(1, w.hp / (was[w.defId] + P.foeHpPerLevel * (w.level - 1))), first = w.defId === 'yukinko' && !seen.has(w.territory ?? w.id);
        if (first) seen.add(w.territory ?? w.id); else w.defId = other(w);
        w.hp = Math.min(maxHpOf(w), Math.max(1, Math.round(maxHpOf(w) * share)));
      }
      let child = false;
      for (const u of s.battle?.units ?? []) {
        if (u.defId !== 'yukinko' && u.defId !== 'yukidama') continue;
        const own = u.warriorId ? s.warriors[u.warriorId]?.defId : undefined; u.defId = own ?? (u.defId === 'yukinko' && !child ? 'yukinko' : 'yamainu'); child ||= u.defId === 'yukinko';
        u.name = WARRIORS[u.defId].name; u.step = 0; if (u.intent?.type === 'move') u.intent.move = foeOf(u.defId).pattern[0];
      }
      Object.assign(s, JSON.parse(JSON.stringify(s).replaceAll('"yukidama"', '"yukinko"'))); // where somebody only remembers it
      s.version = 25;
    }
    if ((s.version as number) === 25) { // the two brothers of 鎌鼬 have left: whoever belongs to their group today takes their place, as wounded as they were
      const gone = ['kama_ten', 'kama_yaku'], named: Record<string, string> = { 吹き下ろしの三兄弟: '吹き下ろしの刃', 風紋の三兄弟: '風紋の主' }, all = Object.values(s.warriors);
      for (const w of all) if (w.band && named[w.band]) w.band = named[w.band];
      for (const w of all) {
        if (!gone.includes(w.defId)) continue;
        const free = [...(ENCOUNTER[w.band ?? '']?.foes ?? ['kamaitachi', 'karakasa', 'kogitsune'])], share = Math.min(1, w.hp / maxHpAt('kamaitachi', w.level)); // all three were equally tough
        for (const x of all) if (x !== w && w.territory && x.territory === w.territory && free.includes(x.defId)) free.splice(free.indexOf(x.defId), 1);
        w.defId = free.pop() ?? 'kamaitachi';
        w.hp = Math.min(maxHpOf(w), Math.max(1, Math.round(maxHpOf(w) * share)));
      }
      for (const u of s.battle ? [...s.battle.units, ...s.battle.fallen] : []) {
        if (!gone.includes(u.defId)) continue;
        u.defId = (u.warriorId && s.warriors[u.warriorId]?.defId) || 'karakasa';
        u.name = WARRIORS[u.defId].name; u.step = 0; if (u.intent) u.intent = { type: 'move', move: foeOf(u.defId).pattern[0], target: u.intent.target ?? 0 };
      }
      Object.assign(s, JSON.parse(gone.reduce((text, id) => text.replaceAll(`"${id}"`, '"kamaitachi"'), JSON.stringify(s)))); // where somebody only remembers them
      s.version = 26;
    }
    if ((s.version as number) === 26) { // wounds stay what they were; whoever is in a battle right now ends it as they began it
      const busy = new Set(s.battle?.units.map((u) => u.warriorId));
      for (const w of Object.values(s.warriors)) if (w.defId === 'onibi') w.hp = Math.max(1, Math.min(maxHpOf(w), w.hp - (busy.has(w.id) ? 0 : 8)));
      s.version = SAVE_VERSION;
    }
    if (s.version !== SAVE_VERSION || !MAJORS.includes(s.player)) return null;
    if (s.pending) { // the oldest saves: some who were on the march have no place in the world of today
      s.pending.party = s.pending.party.filter((id) => s.warriors[id]);
      if (!s.pending.party.length && s.phase === 'defenseSelect') { s.pending = null; s.phase = 'ai'; } // nobody is left to attack, and the turn goes on
    }
    const wrong = flaw(s); // it refers to content which no longer exists, or its scene is missing
    if (wrong) console.warn(`A save was refused: ${wrong}`);
    return wrong ? null : s;
  } catch (e) { console.warn('A save was refused:', e); return null; }
}
