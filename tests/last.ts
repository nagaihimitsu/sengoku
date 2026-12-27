/**
 * The last battle by itself. GATHER=1 plays campaigns of nation F up to it and keeps where they stood; without it those are fought to the end,
 * with other numbers through SET (P config, R ranks, F foeOf, W warriors) and so many burning stars through STARS:
 * `GATHER=1 F=red FILES=red.json npx vite-node tests/last.ts`, then `FILES=red.json,blue.json STARS=2 npx vite-node tests/last.ts`.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { PROVISIONAL as P } from '../src/data/config';
import { RANKS } from '../src/data/finale';
import { foeOf } from '../src/data/foes';
import { WARRIORS } from '../src/data/warriors';
import * as G from '../src/engine/strategy';
import type { MajorId } from '../src/engine/types';
import { botGame } from './bot';
if (process.env.SET) new Function('P', 'R', 'F', 'W', process.env.SET)(P, RANKS, foeOf, WARRIORS);
const files = process.env.FILES!.split(',');
if (process.env.GATHER) {
  const out: string[] = [];
  for (let k = 0; k < Number(process.env.N ?? 10); k++) {
    try { botGame(G.newGame(process.env.F as MajorId, 9000 + k * 77), 40, (g) => { if (g.phase === 'bossSelect') { out.push(G.serialize(g)); throw 'there'; } }, { supports: 1.5 }); } catch (e) { if (e !== 'there') throw e; }
  }
  writeFileSync(files[0], JSON.stringify(out)); console.log(files[0], out.length);
} else {
  const states = files.flatMap((f) => JSON.parse(readFileSync(f, 'utf8')) as string[]), stars = process.env.STARS, all: Array<{ won: boolean; ranks: Array<{ at: number; won: boolean; turns: number; hp: number; tried: number }>; tries: number; rests: number; gone: number }> = [];
  for (const [i, raw] of states.entries()) {
    const s = G.deserialize(raw)!, ranks: (typeof all)[number]['ranks'] = [];
    s.rng = (s.rng + (i + 1) * 7919 + Number(process.env.K ?? 0) * 104729) | 0;
    if (stars) s.stars = ['koto', 'taki', 'rai'].slice(0, Number(stars)).map((site) => ({ site, turn: 1 }));
    const st = botGame(s, s.turn + 30, () => {}, { supports: 1.5, fought: (g) => { const b = g.battle!, us = b.units.filter((u) => u.side === 'ally'); ranks.push({ at: g.finale!.at, won: b.phase === 'won', turns: b.turn, hp: us.reduce((n, u) => n + (u.state === 'up' ? u.hp / u.maxHp : 0), 0) / us.length, tried: g.finale!.tries }); } });
    all.push({ won: s.phase === 'victory', ranks, tries: st.bossTries, rests: st.rests, gone: s.finale?.swallowed.length ?? 0 });
  }
  const pct = (l: unknown[], of: unknown[]) => (of.length ? `${Math.round((100 * l.length) / of.length)}%` : '-'), avg = (l: number[]) => (l.reduce((a, b) => a + b, 0) / Math.max(1, l.length)).toFixed(1);
  const first = all.filter((r) => r.ranks.some((x) => x.tried === 1 && x.at === 2 && x.won));
  console.log(`n ${all.length}  first try ${pct(first, all)}  won ${pct(all.filter((r) => r.won), all)}  tries ${avg(all.map((r) => r.tries))}  rests ${avg(all.map((r) => r.rests))}  swallowed ${avg(all.map((r) => r.gone))}  ` + [0, 1, 2].map((i) => { const l = all.flatMap((r) => r.ranks.filter((x) => x.at === i && x.tried === 1)); return `rank ${i + 1}: ${pct(l.filter((x) => x.won), l)} turns ${avg(l.map((x) => x.turns))} hp ${avg(l.filter((x) => x.won).map((x) => 100 * x.hp))}`; }).join('  '));
}
