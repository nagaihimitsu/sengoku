import { PROVISIONAL } from '../src/data/config';
import { newGame } from '../src/engine/strategy';
import { botGame } from './bot';
const P = PROVISIONAL as { enemyHpMultiplier: number; recoveryPct: number };
if (process.env.FOE_HP) P.enemyHpMultiplier = Number(process.env.FOE_HP);
if (process.env.RECOVERY) P.recoveryPct = Number(process.env.RECOVERY);
for (const f of ['red', 'blue', 'yellow'] as const) {
  const r = Array.from({ length: Number(process.env.N ?? 40) }, (_, i) => { const s = newGame(f, i * 7919 + 1); const st = botGame(s, 80); return { ...st, phase: s.phase, money: s.money, deck: s.deck.length, relics: s.relics.length, n: Object.values(s.warriors).filter((w) => w.faction === f && w.status !== 'dead').length }; });
  const avg = (k: 'turns' | 'battles' | 'wins' | 'money' | 'deck' | 'n' | 'bossTries' | 'battleTurns' | 'defenses' | 'defWins' | 'shops' | 'spent' | 'visits' | 'siteFights' | 'recruits' | 'wages' | 'relics') => (r.reduce((n, x) => n + x[k], 0) / r.length).toFixed(1);
  console.log(f, 'victory', r.filter((x) => x.phase === 'victory').length, 'over', r.filter((x) => x.phase === 'gameover').length, 'other', r.filter((x) => !['victory', 'gameover'].includes(x.phase)).map((x) => x.phase).join(),
    'turns', avg('turns'), 'battles', avg('battles'), 'wins', avg('wins'), 'def', avg('defWins') + '/' + avg('defenses'), 'btlTurns', avg('battleTurns'), 'money', avg('money'), 'deck', avg('deck'), 'roster', avg('n'), 'bossTries', avg('bossTries'), 'shops', avg('shops'), 'spent', avg('spent'), 'visits', avg('visits'), 'siteFights', avg('siteFights'), 'relics', avg('relics'), 'recruits', avg('recruits'), 'wages', avg('wages'));
}
