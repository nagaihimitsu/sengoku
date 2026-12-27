/** How fast the rival lords get what they are after, while the bot plays: `npx vite-node tests/ambit.ts`. */
import { MAJORS } from '../src/data/factions';
import { AMBITIONS } from '../src/data/ambitions';
import { PROVISIONAL as P } from '../src/data/config';
import * as G from '../src/engine/strategy';
import { botGame } from './bot';
if (process.env.SET) new Function('P', 'A', process.env.SET)(P, AMBITIONS);
const N = Number(process.env.N ?? 4), out: Record<string, number[][]> = {}, done: Record<string, number[]> = {}, ran: Record<string, number> = {}, lands: Record<string, number[][]> = {};
const mine = process.env.F ? [process.env.F as 'red'] : MAJORS;
for (const me of mine) for (let k = 0; k < N; k++) {
  const s = G.newGame(me, k * 131 + 7); let turn = 0;
  botGame(s, 24, (g) => { if (g.turn === turn) return; turn = g.turn; for (const f of MAJORS) { const a = G.ambitionOf(g, f); if (a) { (out[f] ??= [])[turn] ??= []; out[f][turn].push(a.have / a.want); (lands[f] ??= [])[turn] ??= []; lands[f][turn].push(G.territoriesOf(g, f).length); } } }, { supports: 1.5 });
  for (const f of MAJORS) if (f !== me) { ran[f] = (ran[f] ?? 0) + 1; if (s.ambitions[f]?.done) (done[f] ??= []).push(s.ambitions[f]!.done!); }
}
const avg = (l?: number[]) => (l?.length ? (l.reduce((a, b) => a + b, 0) / l.length).toFixed(2) : '-');
for (const f of MAJORS) if (out[f]) console.log(f, 'share', [3, 5, 7, 9, 11, 13, 15, 17, 20].map((t) => `${t}:${avg(out[f][t])}`).join(' '), 'lands', [5, 9, 13, 17].map((t) => `${t}:${avg(lands[f][t])}`).join(' '), 'done', `${done[f]?.length ?? 0}/${ran[f]}`, (done[f] ?? []).sort((a, b) => a - b).join(' '));
