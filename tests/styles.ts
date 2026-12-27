/**
 * How every style fares from the first days of a campaign to the last battle, with decks drafted at random (draft.ts):
 *   npx vite-node tests/styles.ts [style or nation ...]    N=battles per cell (every battle has a deck of its own)
 * Each cell: victories in percent / HP left in percent, and the length of the fights. The same three parties fight for every nation.
 * A lord has a second number, the victories within three attempts: the party comes back rested, the lord still has every wound.
 */
import { SCHOOL_OF } from '../src/data/cards';
import { ARRIVALS, EDGE, LEVEL_EVERY, LORDS, MUSTER, STAGES } from '../src/data/campaign';
import { capitalParams } from '../src/data/config';
import { ENCOUNTERS } from '../src/data/encounters';
import { MAJORS } from '../src/data/factions';
import { maxLevel } from '../src/data/growth';
import { STYLES, type StyleDef } from '../src/data/styles';
import { RANKS } from '../src/data/finale';
import { WARRIORS } from '../src/data/warriors';
import { createBattle, maxHpAt, type UnitSeed } from '../src/engine/battle';
import type { MajorId, Stage } from '../src/engine/types';
import { botBattle } from './bot';
import { assemble, draft, MIXED, type MixedDef } from './draft';

type Deck = StyleDef | MixedDef;

const seed = (defId: string, level: number): UnitSeed => ({ warriorId: null, defId, level });
const PARTIES = [['kaidou', 'isogai', 'shigure'], ['enjou', 'gondou', 'akane'], ['kinjou', 'raizan', 'kohaku']];
/** The first, second or third lord the player meets, unhurt, with bodyguards of that stage. */
export function court(lord: MajorId, nth: 1 | 2 | 3, stage: Stage): UnitSeed[] {
  const def = LORDS[nth - 1], edge = EDGE[lord], level = 1 + Math.floor((STAGES[stage - 1].from + (stage === 1 ? 4 : 5)) / LEVEL_EVERY) + (edge?.level ?? 0), boss = WARRIORS[ARRIVALS[lord][0]];
  return [{ ...seed(boss.id, Math.min(maxLevel(boss.id), def.level)), bulk: def.bulk * (edge?.bulk ?? 1), forms: def.forms }, ...MUSTER[lord][Math.min(4, def.guard + (edge?.guard ?? 0)) as Stage].guard.map((x) => seed(x, level))];
}
interface Cell { name: string; picks: number; removals: number; level: number; stage: Stage; capitals: number; boss?: boolean; whole?: boolean; foes: (i: number, s: Deck) => UnitSeed[] }
const wild = (tier: Stage, level: number) => { const l = ENCOUNTERS.filter((e) => e.tier === tier); return (i: number) => l[(i * 5) % l.length].foes.map((x) => seed(x, level)); };
const lords = (nth: 1 | 2 | 3, stage: Stage) => (i: number, s: Deck) => { const l = MAJORS.filter((f) => f !== s.nation); return court(l[Math.floor(i / 3) % 3], nth, stage); };
export const CELLS: Cell[] = [
  { name: '序盤', picks: 4, removals: 0, level: 2, stage: 1, capitals: 0, foes: wild(1, 2) },
  { name: '急襲', picks: 6, removals: 0, level: 3, stage: 1, capitals: 0, foes: lords(1, 1) },
  { name: '中盤', picks: 9, removals: 1, level: 5, stage: 2, capitals: 0, foes: wild(2, 5) },
  { name: '大名1', picks: 11, removals: 1, level: 5, stage: 2, capitals: 0, foes: lords(1, 2) },
  { name: '大名2', picks: 16, removals: 3, level: 8, stage: 3, capitals: 1, foes: lords(2, 3) },
  { name: '終盤', picks: 18, removals: 3, level: 9, stage: 4, capitals: 1, foes: wild(4, 10) },
  { name: '大名3', picks: 20, removals: 4, level: 9, stage: 4, capitals: 2, foes: lords(3, 4) },
  { name: '天下人', picks: 22, removals: 5, level: 10, stage: 4, capitals: 3, boss: true, foes: () => RANKS[2].foes.map((x) => seed(x, RANKS[2].level)) },
  { name: '完成', picks: 15, removals: 4, level: 9, stage: 4, capitals: 1, whole: true, foes: lords(3, 4) }, // the deck has come together
];
/** `win` counts the first attempt alone; `within` counts up to `tries` of them, against a lord who keeps the wounds of the one before. */
export function measure(s: Deck, c: Cell, n: number, from = 0, tries = 1) {
  let wins = 0, within = 0, hp = 0, turns = 0;
  for (let i = from; i < from + n; i++) {
    const rng = { rng: i * 7717 + 13 }, deck = (c.whole ? assemble : draft)(s, c.picks, c.removals, { rng: i * 104729 + 7 }), foes = c.foes(i, s);
    for (let k = 0; k < tries; k++) {
      const { battle: b } = createBattle({ kind: c.boss ? 'boss' : 'offense', attacker: s.nation, defender: c.boss ? 'heaven' : 'neutral', territory: null, terrain: 'plain', deck, school: SCHOOL_OF[s.nation], purse: 5000, params: capitalParams(MAJORS.filter((f) => f !== s.nation).slice(0, c.capitals)),
        allies: PARTIES[i % 3].map((d) => seed(d, c.level)), enemies: foes, stage: c.stage }, rng);
      const lord = b.units.find((u) => u.side === 'enemy')!;
      botBattle(b, rng, 60, undefined, undefined, true);
      const won = b.phase === 'won';
      if (!k) { wins += Number(won); turns += b.turn; hp += b.units.slice(0, 3).reduce((q, u) => q + (u.state === 'up' ? u.hp / u.maxHp : 0), 0) / 3; }
      if (won) { within++; break; }
      foes[0] = { ...foes[0], hp: Math.max(1, Math.round((maxHpAt(foes[0].defId, foes[0].level) * lord.hp) / lord.maxHp)) };
    }
  }
  return { win: (100 * wins) / n, within: (100 * within) / n, hp: (100 * hp) / n, turns: turns / n };
}
if (!process.env.VITEST) { // the tests only borrow the cells
  const who = process.argv.slice(2).filter((x) => !x.endsWith('.ts')), N = Number(process.env.N ?? 15), only = process.env.CELLS?.split(',').map(Number);
  for (const s of [...STYLES, ...MIXED].filter((x) => !who.length || who.includes(x.id) || who.includes(x.nation))) {
    const r = CELLS.filter((_, i) => !only || only.includes(i)).map((c) => ({ c, ...measure(s, c, N, 0, c.name.startsWith('大名') || c.whole ? 3 : 1) }));
    console.log(s.nation[0], s.short.padEnd(2, '　'), r.map((x) => `${x.c.name} ${String(Math.round(x.win)).padStart(3)}${x.c.name.startsWith('大名') || x.c.whole ? `(${Math.round(x.within)})` : ''}/${String(Math.round(x.hp)).padStart(2)} ${x.turns.toFixed(1)}`).join(' | '), ' avg hp', Math.round(r.reduce((n, x) => n + x.hp, 0) / r.length));
  }
}
