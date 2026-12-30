import { describe, expect, it } from 'vitest';
import { GROWTH, maxLevel } from '../src/data/growth';
import { CARDS, CURSES, FREE_POOL, isJunk, isX, POOL, poolOf, SCHOOL_OF, startingDeck } from '../src/data/cards';
import { MAJORS } from '../src/data/factions';
import { SHIKI } from '../src/data/shiki';
import { STYLES } from '../src/data/styles';
import { ENCOUNTER, ENCOUNTERS, RETINUE } from '../src/data/encounters';
import { foeOf, MOB_FOES, NAMED_FOES } from '../src/data/foes';
import { RELICS } from '../src/data/relics';
import { SITE_EVENTS } from '../src/data/sites';
import { TERRITORIES } from '../src/data/territories';
import { briefCard, cardTags, describeCard, describeEffect, describeEffects, describeLeader, describeRelic, PASSIVE_TEXT } from '../src/data/text';
import { BOSS_PARTY, FOLK_IDS, RECRUIT_IDS, WARRIORS } from '../src/data/warriors';
import { alive, choose, createBattle, effectsOf, endTurn, needsTarget, playCard, useTechnique } from '../src/engine/battle';
import { newGame, relicFits } from '../src/engine/strategy';
import type { SiteFx } from '../src/engine/types';
import { cardArtUrl } from '../src/ui/art';
import { capitalParams } from '../src/data/config';
import { botBattle } from './bot';
import { battle, bookOf, give } from './helpers';

const relics = Object.values(RELICS), within = (n: number, lo: number, hi: number) => { expect(n).toBeGreaterThanOrEqual(lo); expect(n).toBeLessThanOrEqual(hi); };
const distinct = (l: unknown[]) => expect(new Set(l.map((x) => JSON.stringify(x))).size).toBe(l.length);
const BROKEN = /undefined|NaN|効果なし|null/;

describe('amount and variety of content', () => {
  it('meets the targets of the design', () => {
    for (const f of MAJORS) within(relics.filter((r) => r.rarity !== 'depth' && relicFits(newGame(f, 1), r)).length, 60, 82); within(SITE_EVENTS.length, 30, 50); for (const f of MAJORS) within(RECRUIT_IDS.filter((id) => !WARRIORS[id].home || WARRIORS[id].home === f).length, 20, 40); within(ENCOUNTERS.length, 40, 70);
    expect(Object.values(WARRIORS).filter((w) => !w.mob && !w.recruit && w.capturable).length).toBeGreaterThanOrEqual(15);
  });
  it('has no two cards, relics or encounters that are the same thing under another name', () => {
    distinct(POOL.map((c) => c.name)); distinct(relics.map((r) => r.name)); distinct(ENCOUNTERS.map((e) => e.name));
    distinct(POOL.map(({ id, name, art, rarity, school, ...rule }) => rule)); distinct(relics.map((r) => [r.mods, r.perks])); distinct(ENCOUNTERS.map((e) => [...e.foes].sort()));
  });
  it('gives each nation its own book of 75 to 80 cards, starting cards included, and 30 to 40 colourless ones to all', () => {
    for (const f of MAJORS) {
      const book = bookOf(f), start = new Set(startingDeck(f));
      within(book.length, 75, 80); within(FREE_POOL.length, 30, 40);
      expect(book.every((c) => c.school === SCHOOL_OF[f])).toBe(true);
      expect(book.filter((c) => c.rarity === 'starter').map((c) => c.id).sort()).toEqual([...start].sort());
      for (const [rarity, n] of [['common', 20], ['uncommon', 28], ['rare', 16]] as const) expect(book.filter((c) => c.rarity === rarity).length, `${f} ${rarity}`).toBeGreaterThanOrEqual(n);
    }
    expect(new Set(MAJORS.map((f) => SCHOOL_OF[f])).size).toBe(4);
    expect(FREE_POOL.every((c) => c.rarity === 'uncommon' || c.rarity === 'rare')).toBe(true);
  });
  it('lets a deck go round without mana: outside yellow, which wins mana back, no piece of a circle costs any', () => {
    // A cost in energy can be brought down to nothing, a cost in mana cannot: one such card in the circle and it stands still.
    const engine = new Set(['draw', 'create', 'energy', 'fetch', 'recall', 'cycle', 'toss', 'cheapen', 'freeCards', 'awaken']), grows = new Set(['attacks', 'cards', 'discarded', 'hand']), circling = ['shura', 'ranjin', 'tobiha', 'migaru', 'renpatsu'];
    const again = Object.values(CARDS).filter((c) => c.mana > 0 && !c.once && c.school !== 'magic' && c.id !== 'drawattack'); expect(again.length).toBeGreaterThan(12);
    for (const c of again) for (const e of [c.effect, c.plus, c.onDiscard]) if (e) expect(engine.has(e.type) || ('per' in e && grows.has(e.per!)), c.name).toBe(false);
    for (const s of STYLES.filter((x) => circling.includes(x.id))) for (const id of [...s.key, ...s.support, ...s.payoff]) expect(!CARDS[id].mana || !!CARDS[id].once, `${s.name} ${CARDS[id].name}`).toBe(true);
    expect(STYLES.filter((x) => circling.includes(x.id)).length).toBe(circling.length);
    for (const f of MAJORS) { const pool = poolOf(SCHOOL_OF[f]); expect(pool.filter((c) => c.mana > 0).length / pool.length, f).toBeGreaterThan(0.12); } // and yet every nation has a use for it
  });
  it('starts every nation with 11 cards: 殴る ×5, 守る ×4 and two cards of its own', () => {
    for (const f of MAJORS) {
      const names = startingDeck(f).map((id) => CARDS[id].name);
      expect([names.length, names.filter((n) => n === '殴る').length, names.filter((n) => n === '守る').length]).toEqual([11, 5, 4]);
      const own = startingDeck(f).slice(9); expect(new Set(own).size).toBe(2);
      for (const g of MAJORS) if (g !== f) expect(startingDeck(g).some((id) => own.includes(id))).toBe(false);
    }
  });
  it('keeps states and curses apart from each other and from every pool', () => {
    const states = Object.values(CARDS).filter((c) => c.school === 'status');
    expect(states.length).toBeGreaterThanOrEqual(5); expect(CURSES.length).toBeGreaterThanOrEqual(5);
    expect(states.every((c) => c.rarity === 'status' && isJunk(c))).toBe(true); expect(CURSES.every((c) => c.rarity === 'curse' && isJunk(c))).toBe(true);
    expect(POOL.some(isJunk)).toBe(false);
  });
  it('keeps recruits ordinary: weaker than the average named warrior, yet each with a technique of their own', () => {
    const sum = (id: string) => WARRIORS[id].hp;
    const named = Object.values(WARRIORS).filter((w) => !w.mob && !w.recruit && !BOSS_PARTY.includes(w.id)).map((w) => sum(w.id)), avg = named.reduce((a, b) => a + b, 0) / named.length;
    for (const id of FOLK_IDS) expect([maxLevel(id), GROWTH[id].paths, GROWTH[id].peak], id).toEqual([7, undefined, undefined]);
    expect(RECRUIT_IDS.reduce((n, id) => n + sum(id), 0) / RECRUIT_IDS.length).toBeLessThan(avg);
    distinct(FOLK_IDS.map((id) => WARRIORS[id].technique.effects));
  });
});

describe('every card', () => {
  it.each(Object.values(CARDS).map((c) => [`${c.name} (${c.id})`, c] as const))('%s has a picture, a clear text and does something', (_, c) => {
    expect(cardArtUrl(c)).toContain('svg'); // throws where there is no picture
    const text = describeCard(c);
    expect(text).not.toMatch(BROKEN); expect(text.length).toBeLessThan(52);
    if (c.blood) { expect(text).toContain(`大将のHPが${c.blood}減る`); expect(briefCard(c)[1]).toContain(`HP-${c.blood}`); } // what it costs its user is never left to a small tag
    briefCard(c).forEach((t) => expect(t).not.toMatch(BROKEN)); expect(briefCard(c)[0]).not.toBe('');
    cardTags(c).forEach(([, why]) => expect(why).not.toMatch(BROKEN));
    const { b, r } = battle();
    give(b, c.id, 'naguru_red', 'mamoru_red', 'inazuma', 't_doro'); b.energy = 6; b.units[0].status.riposte = 1; b.ammo = 3; b.powder = 0; b.cannons = [{ value: 10, turns: 1 }]; b.mana = Math.max(60, c.mana); b.kenki = 3; b.shiki = ['fire']; b.purse = b.gold = 0; b.purse = 5000;
    b.discard = [{ uid: 1, id: 'inazuma' }, { uid: 2, id: 't_shuriken' }]; b.exhausted = [{ uid: 3, id: 'reifu' }]; b.count.attacks = b.count.discarded = b.count.turnCards = 2; b.captureUsed = true;
    for (const u of b.units) { u.hp = Math.round(u.maxHp * 0.45); u.block = 5; u.status.poison = 2; u.status.vuln = 1; u.status.doom = 3; u.status.trap = 2; u.status.bleed = 2; }
    if (c.unplayable) { // clutter: only its harm counts
      expect(playCard(b, 900, null, r)).toBeNull();
      expect(endTurn(b, r)).not.toBeNull(); return;
    }
    const before = JSON.stringify(b), had = { energy: b.energy, mana: b.mana }, need = needsTarget(effectsOf(c));
    const ev = playCard(b, 900, need === 'enemy' ? 4 : need === 'ally' ? 1 : null, r);
    expect(ev).not.toBeNull();
    while (b.choice) expect(choose(b, b.choice.uids.slice(0, Math.max(1, b.choice.min)), r)).not.toBeNull();
    expect(b.hand.some((x) => x.uid === 900)).toBe(false);
    if (b.phase === 'player' && !['cycle', 'refill'].includes(c.effect.type) && c.id !== 'rinne') expect([...(c.once ? b.exhausted : b.discard), ...b.draw].some((x) => x.uid === 900)).toBe(c.rarity !== 'token');
    if (!effectsOf(c).some((e) => ['energy', 'mana', 'loseEnergy'].includes(e.type)) && !isX(c)) { expect(b.energy).toBeLessThanOrEqual(had.energy); expect(b.mana).toBe(had.mana - c.mana); }
    const { hand: _h, discard: _d, exhausted: _x, energy: _e, ...rest } = b, old = JSON.parse(before);
    const same = Object.entries(rest).every(([k, v]) => k === 'count' || k === 'playing' || JSON.stringify(v) === JSON.stringify(old[k]));
    // Something besides the card itself has changed: the field, a pile, a purse, a stance or the next turn.
    if (!isJunk(c)) expect(!same || b.hand.length !== 4 || b.exhausted.length > (c.once ? 2 : 1) || b.discard.length > (c.once ? 2 : 3) || b.hand.some((h) => h.cost !== undefined || h.price !== undefined)).toBe(true);
    if (c.effect.type === 'stance') expect(Object.keys(b.stances)).toEqual([c.effect, c.plus].flatMap((e) => (e?.type === 'stance' ? [e.mod] : [])));
  });
  it('is never out of reach: every regular card can be won, bought or found by its nation', () => {
    for (const f of MAJORS) expect(poolOf(SCHOOL_OF[f]).length + 4, f).toBe(bookOf(f).length);
    expect(POOL.length).toBe(FREE_POOL.length + MAJORS.reduce((n, f) => n + poolOf(SCHOOL_OF[f]).length, 0));
  });
  it('familiars have a name, a colour and a clear text', () => { for (const k of Object.values(SHIKI)) { expect(k.text(3, 9)).not.toMatch(BROKEN); expect(k.name + k.short + k.tint).not.toMatch(BROKEN); } });
});

describe('every relic', () => {
  it('is described, and drawbacks belong to the treasures', () => {
    for (const x of relics) expect(describeRelic(x), x.name).not.toMatch(BROKEN);
    const bad = ['startWound']; // negative numbers or cards in the way
    const harmful = (x: typeof relics[0]) => Object.entries({ ...x.mods, ...x.perks }).some(([k, n]) => n! < 0 || bad.includes(k));
    expect(relics.filter((x) => x.rarity === 'treasure').every(harmful)).toBe(true);
    expect(relics.filter((x) => ['common', 'uncommon', 'shop'].includes(x.rarity)).some(harmful)).toBe(false);
  });
  it('can be obtained: unique ones from exactly one story', () => {
    const flat = (l: SiteFx[]): SiteFx[] => l.flatMap((x) => (x.t === 'fight' ? [x, ...flat(x.win), ...flat(x.lose)] : [x]));
    const given = SITE_EVENTS.map((e) => new Set(flat(Object.values(e.nodes).flatMap((n) => n.options.flatMap((o) => o.outcomes.flatMap((q) => q.fx)))).flatMap((x) => (x.t === 'relic' ? [x.id] : []))));
    for (const x of relics.filter((y) => y.rarity === 'unique')) expect(given.filter((g) => g.has(x.id)).length, x.name).toBe(1);
  });
  it.each(relics.map((x) => [x.name, x] as const))('%s works through a whole battle', (_, x) => {
    const u = (defId: string) => ({ warriorId: null, defId, level: 3 }), rng = { rng: 11 };
    const { battle: b } = createBattle({ kind: 'offense', attacker: 'blue', defender: 'neutral', territory: null, terrain: 'plain', deck: [...startingDeck('red'), 'hidaru', 'tanegashima', 'shikomibari', 'juso', 'kirisaki', 'kabutowari', 'renzan'], params: capitalParams(),
      allies: ['kaidou', 'isogai', 'shizuku'].map(u), enemies: ENCOUNTER.kooni3.foes.map(u), land: { ally: { ...x.mods }, enemy: {} } }, rng);
    botBattle(b, rng);
    expect(['won', 'lost']).toContain(b.phase);
    for (const v of b.units) expect(Number.isFinite(v.hp) && v.hp >= 0 && v.hp <= v.maxHp).toBe(true);
  });
});

describe('every enemy and encounter', () => {
  it('has readable moves that follow a valid pattern, and advice', () => {
    for (const id of [...MOB_FOES, ...NAMED_FOES]) {
      const f = foeOf(id);
      expect(WARRIORS[id], id).toBeTruthy(); expect(f.tip.length, id).toBeGreaterThan(5); expect(f.moves.length, id).toBeGreaterThanOrEqual(id === 'kooni' ? 1 : 2); // an ogre has its club, and that is all there is to it
      expect(f.pattern.every((i) => f.moves[i]), id).toBe(true); expect(new Set(f.pattern).size, `${id} uses every move`).toBe(f.moves.length);
      for (const m of f.moves) { expect(m.name).not.toBe(''); m.effects.forEach((e) => expect(describeEffect(e, undefined, 'enemy')).not.toMatch(BROKEN)); }
      for (const [k, n] of Object.entries(f.passive ?? {})) expect(PASSIVE_TEXT[k as keyof typeof PASSIVE_TEXT].text(n!)).not.toMatch(BROKEN);
    }
    distinct(MOB_FOES.map((id) => foeOf(id).moves));
  });
  it('gives every named warrior outside the nations a retinue, and every kind of land its encounters', () => {
    for (const [id, two] of Object.entries(RETINUE)) [id, ...two].forEach((x) => expect(WARRIORS[x], x).toBeTruthy());
    const lands = new Set(Object.values(TERRITORIES).map((t) => t.terrain));
    for (const l of lands) for (const tier of [1, 2, 3, 4]) expect(ENCOUNTERS.filter((e) => e.tier === tier && e.terrain.includes(l)).length, `${l} ${tier}`).toBeGreaterThan(0);
    for (const e of ENCOUNTERS) { e.foes.forEach((x) => expect(MOB_FOES).toContain(x)); expect(e.tip.length).toBeGreaterThan(5); }
  });
  it.each([...ENCOUNTERS.map((e) => [e.name, e.foes] as const), ...Object.entries(RETINUE).map(([k, two]) => [WARRIORS[k].name, [k, ...two]] as const)])('%s can be fought to an end', (_, foes) => {
    const u = (defId: string, level: number) => ({ warriorId: null, defId, level });
    for (let seed = 1; seed <= 3; seed++) {
      const { battle: b } = createBattle({ kind: 'offense', attacker: 'blue', defender: 'neutral', territory: null, terrain: 'plain', deck: [...startingDeck('red'), 'renzan', 'shingari', 'hidaru', 'reifu'], params: capitalParams(["red"]), allies: ['kaidou', 'isogai', 'shizuku'].map((d) => u(d, 6)), enemies: foes.map((d) => u(d, 4)) }, { rng: seed });
      botBattle(b, { rng: seed });
      expect(['won', 'lost']).toContain(b.phase); expect(b.turn).toBeLessThan(60);
    }
  });
});

describe('every warrior', () => {
  it('has a described and working technique and leader skill', () => {
    for (const w of Object.values(WARRIORS)) {
      expect(describeEffects(w.technique.effects), w.id).not.toMatch(BROKEN);
      expect(describeLeader(w.leaderSkill), w.id).not.toMatch(/undefined|NaN/);
      if (w.mob) continue;
      const { b, r } = battle({ allies: [w.id, 'isogai', 'shizuku'].map((defId) => ({ warriorId: null, defId, level: 1 })) });
      b.units.forEach((u) => { u.hp = Math.ceil(u.maxHp / 2); });
      const need = needsTarget(w.technique.effects), left = b.mana;
      expect(useTechnique(b, 0, need === 'enemy' ? 4 : need === 'ally' ? 1 : null, r), w.id).not.toBeNull();
      if (w.technique.mana) expect(b.mana, w.id).toBeLessThan(left); // only the heavenly host acts for free
      expect(alive(b, 'ally').length).toBe(3);
    }
  });
});
