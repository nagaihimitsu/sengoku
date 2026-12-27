import { PROVISIONAL as P } from '../data/config';
import { FACTIONS } from '../data/factions';
import { TERRITORIES } from '../data/territories';
import { WARRIORS } from '../data/warriors';
import * as G from '../engine/strategy';
import type { GameState, MajorId } from '../engine/types';
import type { IconName } from './icons';
import { Btn, fmt, Icon, Modal } from './kit';
import { Gauge } from './acts';

/** The three supports of a lord, and land that is not at peace: what the player has to see before and after the fall of a capital. */

export interface Prop { key: G.Support; name: string; icon: IconName; /** 0 standing, 1 fallen, between: half */ down: number; state: string; how: string; then: string }
export function propsOf(g: GameState, f: MajorId): Prop[] {
  const x = G.supportsOf(g, f), seat = TERRITORIES[FACTIONS[f].capital!].name, name = FACTIONS[f].name;
  return [
    { key: 'outer', name: '外郭', icon: 'castle', down: Number(x.outer.down), state: `${x.outer.held}/${x.outer.of}`, how: `${seat}に隣り合う${x.outer.of}か所を、すべて自国の地にする`, then: '本拠の守りの備えが消える' },
    { key: 'wings', name: '両翼', icon: 'warriors', down: x.wings.down / 2, state: `${x.wings.down}/2`, how: `${name}の名将を捕らえて仲間にする。1人で片方、2人で両方`, then: x.wings.down === 1 ? '大名の脇を固める将が、もう1人足軽に替わる' : '大名の脇を固める将が、1人ずつ足軽に替わる' },
    { key: 'rice', name: '兵糧', icon: 'rice', down: Number(x.rice.down), state: x.rice.bought ? '買占' : `${x.rice.land}→${x.rice.limit}`, how: `${name}の領地（今は${x.rice.land}か所）を、最盛期の半分の${x.rice.limit}か所まで減らす。または旅商人から米を買い占める`, then: '大名の構えが一つ減り、傷がターンごとに全快しなくなる' },
  ];
}
const look = (n: number) => (n >= 1 ? 'down' : n ? 'half' : '');
/** All three at a glance: a struck-out sign has fallen. */
export function Props({ g, f }: { g: GameState; f: MajorId }) {
  return <span class="props">{propsOf(g, f).map((p) => <span key={p.key} class={look(p.down)}><Icon n={p.icon} /><b>{p.name}</b><i>{p.down >= 1 ? '崩れた' : p.state}</i></span>)}</span>;
}
export const propsLabel = (g: GameState, f: MajorId) => `大名の支え：${propsOf(g, f).map((p) => `${p.name}${p.down >= 1 ? 'は崩れた' : p.down ? 'は半ば崩れた' : 'は残っている'}`).join('、')}`;
/** What is left in the way of the player, before a march and after one that failed. */
export function PropsLeft({ g, f, lost }: { g: GameState; f: MajorId; lost?: boolean }) {
  const left = propsOf(g, f).filter((p) => p.down < 1), n = 3 - G.supportsDown(G.supportsOf(g, f));
  return (
    <div class="propsleft"><Props g={g} f={f} />
      <small>{!left.length ? '三つの支えは、すべて崩れている。' : `${left.map((p) => p.name).join('と')}が残っている。${lost ? '崩してから挑めば、次はずっと軽くなる。' : `大名のHPは${Math.round(P.supportBulk * n * 100)}%増し。崩すほど軽くなる。`}`}</small></div>
  );
}
/** How to knock each of them away, and what for. */
export function PropsDetail({ g, f }: { g: GameState; f: MajorId }) {
  const n = 3 - G.supportsDown(G.supportsOf(g, f));
  return <>
    <p class="note">{n > 0 ? <>残る支えの分、大名のHPが<b>{Math.round(P.supportBulk * n * 100)}%</b>増えている。崩さずに挑んでもよい。</> : 'すべて崩した。攻めるなら今。'}</p>
    <ul class="proplist">{propsOf(g, f).map((p) => <li key={p.key} class={look(p.down)}><p><Icon n={p.icon} /><b>{p.name}</b><i>{p.down >= 1 ? '崩れた' : p.key === 'rice' ? `領地 ${p.state}` : p.state}</i></p><span><small>崩し方</small>{p.how}</span><span><small>崩すと</small>{p.then}</span></li>)}</ul>
  </>;
}

/** Restless places, the closest to a rising first. */
export function troubled(g: GameState): string[] {
  const rank = (t: string) => { const m = G.moodOf(g, t)!; return m.way === 'worse' ? m.left : m.way === 'still' ? 50 : 100 + m.left; };
  return G.restless(g).sort((a, b) => rank(a) - rank(b));
}
/** In a few words, for lists of places. */
export function moodWord(g: GameState, t: string): string {
  const m = G.moodOf(g, t);
  return !m ? '' : m.way === 'better' ? `不穏・平穏まで${m.left}ターン` : m.way === 'still' ? '不穏・治まらない' : `不穏・一揆まで${m.left}ターン`;
}
/** The sign beside a head on the map. */
export function MoodSign({ g, t }: { g: GameState; t: string }) {
  const m = G.moodOf(g, t);
  return m && <i class={`mood-sign ${m.way}`}>{m.way === 'better' ? `穏${m.left}` : m.way === 'still' ? '不穏' : `揆${m.left}`}</i>;
}
export function Mood({ g, t, onLetGo }: { g: GameState; t: string; onLetGo?: () => void }) {
  const m = G.moodOf(g, t);
  if (!m) return null;
  return (
    <div key={m.way} class={`mood ${m.way}`}><Icon n="flame" />
      <p><b>不穏</b><span>{m.way === 'better' ? <>あと<strong>{m.left}ターン</strong>で平穏</> : m.way === 'still' ? '守備だけでは治まらない' : <>あと<strong>{m.left}ターン</strong>で一揆</>}</span><Gauge n={m.calm} of={1} /></p>
      {onLetGo && <button type="button" class="letgo" onClick={onLetGo}>手放す</button>}
    </div>
  );
}
export function LetGo({ g, t, onClose, onDone }: { g: GameState; t: string; onClose: () => void; onDone: () => void }) {
  const here = Object.values(g.warriors).filter((w) => w.territory === t && w.faction === g.player);
  return (
    <Modal title={`${TERRITORIES[t].name}を手放す`} onClose={onClose} foot={<><Btn onClick={onClose}>やめる</Btn><Btn kind="danger" snd="shuffle" onClick={onDone}>手放す</Btn></>}>
      <p>この地は無の一党のものになり、鎮める費用（ターンごとに金{fmt(P.unrestCost)}）がなくなる。行動は使わない。</p>
      {here.length > 0 && <p class="note">{here.map((w) => WARRIORS[w.defId].name).join('と')}は待機に戻る。</p>}
      <p class="note">あとで取り返すこともできる。ただし、内政を任せるまで不穏は消えない。</p>
    </Modal>
  );
}
