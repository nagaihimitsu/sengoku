/**
 * Do the choices matter? Whole campaigns, played by the bot in different ways: `npx vite-node tests/choices.ts [row ...]`, N=campaigns per nation (12), F=one nation only.
 * A win rate alone says little: a system is worth having when a player who ignores it does worse. Every row but the first is a campaign
 * played without something, or with another plan. SET tries other numbers: SET='FORTS.seat[0] = 20; P.deathChance = 0'. Chunks run side by side, one process per core.
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus, tmpdir } from 'node:os';
import { join } from 'node:path';
import * as campaignData from '../src/data/campaign';
import { PROVISIONAL } from '../src/data/config';
import { MAJORS } from '../src/data/factions';
import { TERRITORIES } from '../src/data/territories';
import * as G from '../src/engine/strategy';
import type { MajorId } from '../src/engine/types';
import { botGame, type BotWays, type Pastime } from './bot';

const { stageAt } = campaignData;
// Other numbers can be tried without touching a file: SET='FORTS.seat[0] = 20; P.deathChance = 0'
if (process.env.SET) new Function('P', 'C', `with (C) { ${process.env.SET} }`)(PROVISIONAL, campaignData);

const ALL: Pastime[] = ['cards', 'shop', 'stories', 'recruits', 'admins', 'items', 'dungeon'];
const ROWS: Record<string, BotWays> = {
  base: {}, admins: { without: ['admins'] }, recruits: { without: ['recruits'] }, stories: { without: ['stories'] }, dungeon: { without: ['dungeon'] }, cards: { without: ['cards'] }, shop: { without: ['shop'] },
  yield: { without: ['yield'] }, bare: { without: ALL }, anycard: { anyCard: true }, wide: { landsFirst: 20 }, rush: { supports: 0 }, siege: { supports: 2.5 }, rice: { without: ['rice'] }, stars: { without: ['stars'] },
};
interface Fight { down: number; turn: number; kind: string; place: string; won: boolean; lost: number; odds: number; rounds: number; cards: number }
export interface Run { f: MajorId; seed: number; end: string; turn: number; stage: number; first: number | null; bossTries: number; fights: Fight[]; unpaid: number; yields: number; revolts: number; calmed: number; rice: number; steps: number; stories: number; descents: number; lands: number; money: number; /** turn each ambition came true */ ambitions: Partial<Record<MajorId, number>>; stars: Array<[site: string, turn: number, out: number | null]>; /** stars that still burnt when the last battle came */ left: number | null; ranks: boolean[]; rests: number; finalLands: number | null; lords: number; levels: number[] }
export function campaign(f: MajorId, seed: number, ways: BotWays, most = 80): Run {
  const s = G.newGame(f, seed * 7919 + 1), fights: Fight[] = []; let left: number | null = null, finalLands: number | null = null, levels: number[] = []; const ambitions: Run['ambitions'] = {}; let first: number | null = null, unpaid = 0, turn = 0, calmed = 0, before: string[] = [];
  const st = botGame(s, most, (g) => {
    if (first === null && g.conqueredCapitals.length) first = g.turn;
    const now = G.restless(g); calmed += before.filter((t) => !g.unrest[t] && g.owner[t] === f).length; before = now;
    for (const x of MAJORS) if (g.ambitions[x]?.done && !(x in ambitions)) ambitions[x] = g.ambitions[x]!.done;
    if (g.finale && left === null) { left = G.burning(g).length; finalLands = G.territoriesOf(g, f).length; levels = G.roster(g, f).sort(G.byStrength).slice(0, 9).map((w) => w.level); }
    if (g.turn !== turn) { turn = g.turn; unpaid += Number(g.unpaid.length > 0); }
  }, { ...ways, fought: (g, b) => {
    const x = g.battle!, t = x.territory ? TERRITORIES[x.territory] : null, own = [...x.units, ...x.fallen].filter((u) => u.side === 'ally');
    const left = own.reduce((n, u) => n + (u.state === 'up' ? u.hp / u.maxHp : 0), 0) / own.length;
    fights.push({ down: b.down, turn: b.turn, kind: x.kind, won: x.phase === 'won', lost: +(b.hp - left).toFixed(3), odds: +b.odds.toFixed(2), rounds: x.turn, cards: b.cards, place: x.kind !== 'offense' || !t ? '' : t.capital && b.owner === t.owner ? 'seat' : t.kind !== 'circle' ? 'castle' : b.owner === 'neutral' ? 'wild' : 'land' });
  } });
  return { f, seed, end: s.phase, turn: s.turn, stage: stageAt(s.progress).id, first, bossTries: st.bossTries, fights, unpaid, yields: st.yields, revolts: s.revolts, calmed, rice: st.rice, steps: st.built, stories: st.visits, descents: st.descents, lands: G.territoriesOf(s, f).length, money: s.money, ambitions, stars: s.stars.map((x) => [x.site, x.turn, x.out ?? null]), left, ranks: fights.filter((x) => x.kind === 'boss').map((x) => x.won), rests: st.rests, finalLands, lords: st.lordWins, levels };
}
const share = (l: unknown[], of: unknown[]) => (of.length ? `${Math.round((100 * l.length) / of.length)}%` : '-'), median = (l: number[]) => (l.length ? [...l].sort((a, b) => a - b)[l.length >> 1] : NaN);
export function describe(name: string, runs: Run[]): string {
  const won = runs.filter((r) => r.end === 'victory'), fights = runs.flatMap((r) => r.fights), land = fights.filter((x) => x.kind === 'offense' && x.place !== 'seat'), seats = fights.filter((x) => x.place === 'seat'), def = fights.filter((x) => x.kind === 'defense'), boss = fights.filter((x) => x.kind === 'boss'), fell = runs.filter((r) => r.first !== null);
  const parts: Array<[string, string | number]> = [['win', share(won, runs)], ['turn', median(won.map((r) => r.turn))], ['fights', Math.round(fights.length / runs.length)], ['light', share(land.filter((x) => x.won && x.lost < 0.1), land)], ['land', share(land.filter((x) => x.won), land)], ['seat', share(seats.filter((x) => x.won), seats)], ['def', share(def.filter((x) => x.won), def)],
    ['first', median(fell.map((r) => r.first!))], ['lost after', share(fell.filter((r) => r.end !== 'victory'), fell)], ['stage3', share(won.filter((r) => r.stage >= 3), won)], ['stage4', share(won.filter((r) => r.stage >= 4), won)], ['steps', (runs.reduce((n, r) => n + r.steps, 0) / runs.length).toFixed(1)], ['labyrinth', share(runs.filter((r) => r.descents), runs)], ['yields', (runs.reduce((n, r) => n + r.yields, 0) / runs.length).toFixed(1)], ['unpaid', (runs.reduce((n, r) => n + r.unpaid, 0) / runs.length).toFixed(1)], ['boss at once', share(won.filter((r) => r.bossTries === 1), won)], ['money', Math.round(median(won.map((r) => r.money)))]];
  for (const [k, n] of [['revolts', 'revolts'], ['calmed', 'calmed'], ['rice', 'rice']] as const) parts.push([k, (runs.reduce((m, r) => m + r[n], 0) / runs.length).toFixed(1)]);
  parts.push(['seat by supports down', [0, 0.5, 1, 1.5, 2, 2.5, 3].map((d) => { const l = seats.filter((x) => x.down === d); return l.length ? `${d}:${share(l.filter((x) => x.won), l)}/${l.length}` : ''; }).filter(Boolean).join(' ')]);
  const came = runs.filter((r) => r.left !== null), at = (r: Run) => (r.ranks.length >= 3 ? r.ranks[2] : false), ripe = runs.flatMap((r) => Object.values(r.ambitions)), fell2 = runs.flatMap((r) => r.stars);
  parts.push(['last battle', `${share(came, runs)} reached, first try ${share(came.filter(at), came)}, won ${share(came.filter((r) => r.end === 'victory'), came)}, ranks ${[0, 1].map((i) => share(came.filter((r) => r.ranks[i]), came)).join('/')}, stars left ${(came.reduce((n, r) => n + r.left!, 0) / Math.max(1, came.length)).toFixed(1)}, rests ${(came.reduce((n, r) => n + r.rests, 0) / Math.max(1, came.length)).toFixed(1)}, lands ${median(came.map((r) => r.finalLands!))}, levels ${[0, 3, 6, 8].map((i) => median(came.map((r) => r.levels[i] ?? 0))).join(' ')}`]);
  parts.push(['ambitions', `${(ripe.length / runs.length).toFixed(2)} a campaign, median turn ${median(ripe)}, ${MAJORS.map((f) => `${f} ${runs.filter((r) => r.ambitions[f]).length}/${runs.filter((r) => r.f !== f).length}`).join(' ')}`], ['stars', `${(fell2.length / runs.length).toFixed(1)} fell, ${share(fell2.filter((x) => x[2]), fell2)} put out`]);
  void boss;
  return `${name.padEnd(9)} n${String(runs.length).padStart(3)}  ` + parts.map(([k, v]) => `${k} ${v}`).join('  ');
}

const job = process.env.JOB;
if (job) { // one chunk
  const { row, f, from, n, out, most } = JSON.parse(job) as { row: string; f: MajorId; from: number; n: number; out: string; most: number };
  writeFileSync(out, JSON.stringify(Array.from({ length: n }, (_, k) => campaign(f, from + k, ROWS[row], most))));
} else {
  const args = process.argv.slice(2).filter((x) => !x.endsWith('choices.ts')), rows = args.length ? args : Object.keys(ROWS), N = Number(process.env.N ?? 12), size = 3, dir = process.env.DIR ?? mkdtempSync(join(tmpdir(), 'choices-'));
  const jobs = rows.flatMap((row) => MAJORS.filter((f) => !process.env.F || f === process.env.F).flatMap((f) => Array.from({ length: Math.ceil(N / size) }, (_, k) => ({ row, f, from: k * size, n: Math.min(size, N - k * size), out: join(dir, `${row}-${f}-${k}.json`), most: Number(process.env.MOST ?? 80) }))));
  const next = [...jobs], failed: string[] = [], done = new Map<string, number>(), all = (row: string) => jobs.filter((j) => j.row === row && !failed.includes(j.out)).flatMap((j) => JSON.parse(readFileSync(j.out, 'utf8')) as Run[]);
  const work = async (): Promise<void> => {
    for (let j = next.shift(); j; j = next.shift()) {
      const { row, out } = j;
      await new Promise<void>((ok) => spawn('npx', ['vite-node', 'tests/choices.ts'], { env: { ...process.env, JOB: JSON.stringify(j) }, stdio: ['ignore', 'ignore', 'inherit'] }).on('exit', (code) => { if (code) failed.push(out); ok(); }));
      done.set(row, (done.get(row) ?? 0) + 1);
      if (done.get(row) !== jobs.filter((x) => x.row === row).length) continue;
      const runs = all(row);
      for (const f of MAJORS) if (runs.some((r) => r.f === f)) console.log(describe(` ${f}`, runs.filter((r) => r.f === f)));
      console.log(describe(row, runs));
    }
  };
  await Promise.all(cpus().map(work));
  if (failed.length) console.log('failed', failed.join(' '));
}
