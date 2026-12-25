import { useEffect, useRef } from 'preact/hooks';
import { FACTIONS } from '../../data/factions';
import { growthHp, ladder, mustChoose, type Rung } from '../../data/growth';
import { describeLeader } from '../../data/text';
import { WARRIORS } from '../../data/warriors';
import * as G from '../../engine/strategy';
import type { GameState } from '../../engine/types';
import { Btn, Count, Icon } from '../kit';
import { sfx } from '../sfx';
import { commit } from '../store';
import { Fork, riderText, Sprite, STEP } from '../warriors';

export interface Milestone { warriorId: string; from: number; to: number; rungs: Rung[] }
/** The next rise that brought an ability. Rises that only gave HP were already shown with the result and are passed over. */
export function nextMilestone(g: GameState): Milestone | null {
  if (g.phase === 'battle' || g.phase === 'result' || g.phase === 'event') return null;
  for (const p of g.promotions) {
    const w = g.warriors[p.warriorId];
    if (!w || !G.usable(w) || w.faction !== g.player) continue;
    const rungs = ladder(w.defId).filter((r) => r.level > p.from && r.level <= p.to);
    if (rungs.length) return { ...p, rungs };
  }
  return null;
}
/** A warrior reaches a new stage: who, the new level, what it brought, and what comes next. */
export function LevelUp({ g, m }: { g: GameState; m: Milestone }) {
  const w = g.warriors[m.warriorId], d = WARRIORS[w.defId], box = useRef<HTMLDivElement>(null);
  const next = ladder(w.defId).find((r) => r.level > w.level), fork = mustChoose(w), hp = G.maxHpOf(w);
  useEffect(() => { sfx('level'); box.current?.focus({ preventScroll: true }); }, []);
  const done = () => { // everything before this one has been shown elsewhere
    g.promotions = g.promotions.slice(g.promotions.findIndex((p) => p.warriorId === m.warriorId && p.to === m.to) + 1); commit();
  };
  return (
    <div class="rising" role="dialog" aria-modal="true" aria-label={`${d.name}がLv${m.to}になった`} tabIndex={-1} ref={box} style={{ '--c': FACTIONS[w.faction].color, '--d': FACTIONS[w.faction].dark }}>
      <div class="rays" aria-hidden="true" />
      <div class="risen">
        <span class="stamp" aria-hidden="true">昇格</span>
        <Sprite id={w.defId} size={190} />
        <h2>{d.name}</h2>
        <p class="climb"><small>Lv</small><s>{m.from}</s><i aria-hidden="true" /><b>{m.to}</b></p>
        <p class="gain"><Icon n="heart" />最大HP {hp - growthHp(w.defId) * (m.to - m.from)} <i aria-hidden="true" /> <b><Count n={hp} /></b></p>
        {m.rungs.map((r) => (
          <section key={r.level} class={`unlock ${r.kind}`}><h3><Icon n={r.kind === 'peak' ? 'crown' : r.kind === 'path' ? 'path' : r.kind === 'tech' ? 'art' : 'up'} />{STEP[r.kind]}</h3>
            {r.kind === 'tech' ? <p>{riderText(w.defId, r)}</p> : r.kind === 'path' ? (fork ? <Fork w={w} onDone={done} /> : <p><b>{r.traits[w.path ?? 0].name}</b>{describeLeader(r.traits[w.path ?? 0])}</p>) : r.traits.map((t) => <p key={t.name}><b>{t.name}</b>{describeLeader(t)}</p>)}</section>
        ))}
        {next && <p class="next">次はLv{next.level}で「{STEP[next.kind]}」</p>}
        <Btn kind={fork ? '' : 'primary'} onClick={done}>{fork ? 'あとで選ぶ' : '進む'}</Btn>
      </div>
    </div>
  );
}
