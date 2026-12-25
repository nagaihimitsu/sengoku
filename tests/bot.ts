import { CARDS } from '../src/data/cards';
import { WARRIORS } from '../src/data/warriors';
import { alive, attackPreview, attemptCapture, canCapture, canPlay, canUseTechnique, endTurn, playCard, useTechnique } from '../src/engine/battle';
import * as G from '../src/engine/strategy';
import { TERRITORIES } from '../src/data/territories';
import { FACTIONS, MAJORS } from '../src/data/factions';
import type { BattleState, GameState } from '../src/engine/types';
import type { HasRng } from '../src/engine/rng';

/** Road steps from every space to the nearest rival capital still standing. */
function distances(s: GameState): Record<string, number> {
  const q = MAJORS.filter((f) => f !== s.player && s.owner[FACTIONS[f].capital!] !== s.player).map((f) => FACTIONS[f].capital!);
  const d: Record<string, number> = Object.fromEntries(q.map((t) => [t, 0]));
  for (const u of q) for (const v of TERRITORIES[u].adjacent) if (!(v in d)) { d[v] = d[u] + 1; q.push(v); }
  return d;
}

/** Simple greedy player: used to exercise the whole game and to sanity-check balance. */
export function botBattle(b: BattleState, rng: HasRng, limit = 60): void {
  while (b.phase === 'player' && b.turn < limit) {
    for (let guard = 0; guard < 60 && b.phase === 'player'; guard++) {
      const foes = alive(b, 'enemy').sort((x, y) => x.hp - y.hp);
      const cap = foes.find((u) => canCapture(b, u));
      if (cap) { attemptCapture(b, cap.index, rng); continue; }
      const threatened = new Map<number, number>();
      for (const f of foes) if (f.intent?.type === 'attack') threatened.set(f.intent.target!, (threatened.get(f.intent.target!) ?? 0) + attackPreview(b, f));
      const danger = alive(b, 'ally').map((u) => ({ u, d: (threatened.get(u.index) ?? 0) - u.block })).sort((x, y) => y.d - x.d)[0];
      const tech = alive(b, 'ally').find((u) => canUseTechnique(b, u) && WARRIORS[u.defId].technique.effects[0].type === 'damage')
        ?? alive(b, 'ally').find((u) => canUseTechnique(b, u));
      if (tech && useTechnique(b, tech.index, foes[0].index, rng)) continue;
      const play = b.hand.filter((c) => canPlay(b, CARDS[c.id]));
      if (!play.length) break;
      const score = (id: string) => {
        const e = CARDS[id].effect;
        if (e.type === 'draw' || e.type === 'energy') return 50;
        if (e.type === 'block') return danger.d > 5 ? 30 : 2;
        if (e.type === 'damage' || e.type === 'drawDamage') return 20 + e.value * (e.type === 'damage' ? e.hits ?? 1 : 1) * ('target' in e && e.target === 'all' ? foes.length : 1) / Math.max(1, CARDS[id].energy);
        return 10;
      };
      play.sort((x, y) => score(y.id) - score(x.id));
      const e = CARDS[play[0].id].effect;
      const target = 'target' in e && e.target === 'ally' ? danger.u.index : foes[0].index;
      if (!playCard(b, play[0].uid, target, rng)) break;
    }
    endTurn(b, rng);
  }
  if (b.phase === 'player') b.phase = 'lost';
}

export function botGame(s: GameState, maxTurns: number, check: (s: GameState) => void = () => {}) {
  const stats = { battles: 0, wins: 0, turns: 0, bossTries: 0, battleTurns: 0, defenses: 0, defWins: 0 };
  const strong = (a: { defId: string; level: number }, b: typeof a) => G.unitPower({ warriorId: null, ...b }) - G.unitPower({ warriorId: null, ...a });
  for (let i = 0; i < 5000 && s.turn <= maxTurns && s.phase !== 'gameover' && s.phase !== 'victory'; i++) {
    if (s.phase === 'player') {
      const cap = G.territoriesOf(s, s.player).filter((t) => !G.guardOf(s, t) && TERRITORIES[t].adjacent.some((a) => s.owner[a] !== s.player));
      const far = distances(s);
      const target = G.targetsOf(s, s.player)
        .map((t) => ({ t, p: G.guardOf(s, t) ? G.winChance(G.reserves(s, s.player).sort(strong).slice(0, 3).map((w) => ({ warriorId: w.id, defId: w.defId, level: w.level })), G.defenseParty(s, t)) + (TERRITORIES[t].capital ? 0.25 : 0) : 1 }))
        .filter((x) => x.p > 0.3)
        .sort((x, y) => y.p - far[y.t] * 0.25 - (x.p - far[x.t] * 0.25))[0]; // march on the nearest rival capital
      if (!s.attacked && target && target.p > 0.3) {
        const party = G.reserves(s, s.player).sort(strong).slice(0, 3).map((w) => w.id);
        if (!G.startAttack(s, target.t, party)) throw new Error('attack refused');
      } else {
        cap.sort((a, b) => Number(TERRITORIES[b].capital) - Number(TERRITORIES[a].capital));
        for (const t of cap) { const free = G.reserves(s, s.player).sort(strong); if (free.length > 3 || (TERRITORIES[t].capital && free.length)) G.assign(s, free[free.length - 1].id, t); }
        G.endPlayerTurn(s);
      }
    } else if (s.phase === 'ai') G.stepAi(s);
    else if (s.phase === 'defenseSelect') {
      const g = G.guardOf(s, s.pending!.territory)!;
      G.startDefense(s, G.roster(s, s.player).filter((w) => w.id !== g.id).sort(strong).slice(0, 2).map((w) => w.id));
    } else if (s.phase === 'bossSelect') { stats.bossTries++; if (stats.bossTries > 30) break; G.startBoss(s, G.roster(s, s.player).sort(strong).slice(0, 3).map((w) => w.id)); }
    else if (s.phase === 'battle') {
      const kind = s.battle!.kind;
      botBattle(s.battle!, s);
      stats.battles++; stats.battleTurns += s.battle!.turn; if (s.battle!.phase === 'won') stats.wins++;
      if (kind === 'defense') { stats.defenses++; if (s.battle!.phase === 'won') stats.defWins++; }
      G.finishBattle(s);
    } else if (s.phase === 'result') G.closeResult(s, s.result!.cards[0] ?? null);
    else if (s.phase === 'event') { const c = s.event!.cards[0] ?? null; if (!G.resolveEvent(s, 0, c)) G.resolveEvent(s, 1, null); }
    check(s);
  }
  stats.turns = s.turn;
  return stats;
}
