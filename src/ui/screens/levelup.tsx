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
const forking = (g: GameState, m: Milestone) => m.rungs.some((r) => r.kind === 'path') && mustChoose(g.warriors[m.warriorId]);
/**
 * What is to be shown next of the rises that brought an ability: everybody together, but whoever has come to a fork on their own. Rises that
 * only gave HP were already shown with the result and are passed over.
 */
export function nextRises(g: GameState): Milestone[] | null {
  if (g.phase === 'battle' || g.phase === 'result' || g.phase === 'event') return null;
  const all: Milestone[] = [];
  for (const p of g.promotions) {
    const w = g.warriors[p.warriorId];
    if (!w || !G.usable(w) || w.faction !== g.player) continue;
    const rungs = ladder(w.defId).filter((r) => r.level > p.from && r.level <= p.to);
    if (rungs.length) all.push({ ...p, rungs });
  }
  const plain = all.filter((m) => !forking(g, m));
  return plain.length ? plain : all.length ? [all[0]] : null;
}
/** These have been shown. Once nothing is left to show, the rises that were passed over go as well. */
function seen(g: GameState, ms: Milestone[]) {
  g.promotions = g.promotions.filter((p) => !ms.some((m) => m.warriorId === p.warriorId && m.to === p.to));
  if (!nextRises(g)) g.promotions = [];
  commit();
}
const rungIcon = (r: Rung) => (r.kind === 'peak' ? 'crown' : r.kind === 'path' ? 'path' : r.kind === 'tech' ? 'art' : 'up');
const gains = (g: GameState, m: Milestone, r: Rung) => { const w = g.warriors[m.warriorId]; return r.kind === 'path' ? [r.traits[w.path ?? 0]] : r.traits; };
/** Several people who have risen in one battle, on one page. */
export function Rises({ g, ms }: { g: GameState; ms: Milestone[] }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { sfx('level'); box.current?.focus({ preventScroll: true }); }, []);
  return (
    <div class="rising" role="dialog" aria-modal="true" aria-label={`${ms.length}人が昇格した`} tabIndex={-1} ref={box} style={{ '--c': FACTIONS[g.player].color, '--d': FACTIONS[g.player].dark }}>
      <div class="rays" aria-hidden="true" />
      <div class="risen many">
        <span class="stamp" aria-hidden="true">昇格</span>
        <div class="risers">{ms.map((m, i) => { const w = g.warriors[m.warriorId], hp = G.maxHpOf(w); return (
          <section key={m.warriorId + m.to} class="riser" style={{ '--i': i }}>
            <Sprite id={w.defId} size={84} />
            <div><h2>{WARRIORS[w.defId].name}</h2><p class="gain">Lv{m.from} <i aria-hidden="true" /> <b>Lv{m.to}</b><span><Icon n="heart" />最大HP <b>{hp}</b></span></p></div>
            {m.rungs.map((r) => <p key={r.level} class={`brought ${r.kind}`}><em><Icon n={rungIcon(r)} />{STEP[r.kind]}</em>{r.kind === 'tech' ? riderText(w.defId, r) : gains(g, m, r).map((t) => <span key={t.name}><b>{t.name}</b>{describeLeader(t)}</span>)}</p>)}
          </section>); })}</div>
        <Btn kind="primary" onClick={() => seen(g, ms)}>進む</Btn>
      </div>
    </div>
  );
}
/** A warrior reaches a new stage: who, the new level, what it brought, and what comes next. */
export function LevelUp({ g, m }: { g: GameState; m: Milestone }) {
  const w = g.warriors[m.warriorId], d = WARRIORS[w.defId], box = useRef<HTMLDivElement>(null);
  const next = ladder(w.defId).find((r) => r.level > w.level), fork = forking(g, m), hp = G.maxHpOf(w);
  useEffect(() => { sfx('level'); box.current?.focus({ preventScroll: true }); }, []);
  const done = () => seen(g, [m]);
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
          <section key={r.level} class={`unlock ${r.kind}`}><h3><Icon n={rungIcon(r)} />{STEP[r.kind]}</h3>
            {r.kind === 'tech' ? <p>{riderText(w.defId, r)}</p> : r.kind === 'path' ? (fork ? <Fork w={w} onDone={done} /> : <p><b>{r.traits[w.path ?? 0].name}</b>{describeLeader(r.traits[w.path ?? 0])}</p>) : r.traits.map((t) => <p key={t.name}><b>{t.name}</b>{describeLeader(t)}</p>)}</section>
        ))}
        {next && <p class="next">次はLv{next.level}で「{STEP[next.kind]}」</p>}
        <Btn kind={fork ? '' : 'primary'} onClick={done}>{fork ? 'あとで選ぶ' : '進む'}</Btn>
      </div>
    </div>
  );
}
