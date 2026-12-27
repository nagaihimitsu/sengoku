import { useEffect } from 'preact/hooks';
import { FACTIONS } from '../../data/factions';
import { growthHp, ladder, type Rung } from '../../data/growth';
import { describeLeader } from '../../data/text';
import { WARRIORS } from '../../data/warriors';
import * as G from '../../engine/strategy';
import type { GameState } from '../../engine/types';
import { Btn, Count, Icon, useHeld } from '../kit';
import { sfx } from '../sfx';
import { commit } from '../store';
import { Fork, riderText, Sprite, STEP } from '../warriors';

const done = (g: GameState, ms: G.Rise[]) => { G.doneRises(g, ms); commit(); };
const rungIcon = (r: Rung) => (r.kind === 'peak' ? 'crown' : r.kind === 'path' ? 'path' : r.kind === 'tech' ? 'art' : 'up');
const gains = (g: GameState, m: G.Rise, r: Rung) => { const w = g.warriors[m.warriorId]; return r.kind === 'path' ? [r.traits[w.path ?? 0]] : r.traits; };
/** Several people who have risen in one battle, on one page. */
export function Rises({ g, ms }: { g: GameState; ms: G.Rise[] }) {
  const box = useHeld();
  useEffect(() => sfx('level'), []);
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
        <Btn kind="primary" onClick={() => done(g, ms)}>進む</Btn>
      </div>
    </div>
  );
}
/** A warrior reaches a new stage: who, the new level, what it brought, and what comes next. */
export function LevelUp({ g, m }: { g: GameState; m: G.Rise }) {
  const w = g.warriors[m.warriorId], d = WARRIORS[w.defId], box = useHeld();
  const next = ladder(w.defId).find((r) => r.level > w.level), fork = G.atFork(g, m), hp = G.maxHpOf(w);
  useEffect(() => sfx('level'), []);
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
            {r.kind === 'tech' ? <p>{riderText(w.defId, r)}</p> : r.kind === 'path' ? (fork ? <Fork w={w} onDone={() => done(g, [m])} /> : <p><b>{r.traits[w.path ?? 0].name}</b>{describeLeader(r.traits[w.path ?? 0])}</p>) : r.traits.map((t) => <p key={t.name}><b>{t.name}</b>{describeLeader(t)}</p>)}</section>
        ))}
        {next && <p class="next">次はLv{next.level}で「{STEP[next.kind]}」</p>}
        <Btn kind={fork ? '' : 'primary'} onClick={() => done(g, [m])}>{fork ? 'あとで選ぶ' : '進む'}</Btn>
      </div>
    </div>
  );
}
