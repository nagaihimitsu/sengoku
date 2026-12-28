import { useState } from 'preact/hooks';
import { CONFIRMED } from '../data/config';
import { WARRIORS } from '../data/warriors';
import * as G from '../engine/strategy';
import type { GameState, WarriorState } from '../engine/types';
import type { IconName } from './icons';
import { Btn, fmt, Head, Icon, Modal } from './kit';
import { commit } from './store';
import { WarriorRow } from './warriors';

type Kind = 'again' | 'later' | 'spirit' | 'named' | 'new';
/** What letting somebody go means, by what they are; in the order the lists follow (strategy.partingOrder). */
const KINDS: Array<[Kind, { name: string; icon: IconName; note: string }]> = [
  ['again', { name: 'また雇える者', icon: 'hire', note: '募兵で、いつでも雇い直せる' }],
  ['later', { name: '今は雇い直せない者', icon: 'lock', note: '募兵の条件を満たすまで、雇い直せない' }],
  ['spirit', { name: '妖の仲間', icon: 'flame', note: '募兵では雇えず、もう戻らない' }],
  ['named', { name: '名将', icon: 'crown', note: '国を去り、いつか敵として現れるかもしれない' }],
  ['new', { name: '迎えずに放す', icon: 'exit', note: 'いま加わろうとしている者を断る' }],
];
const kindOf = (g: GameState, w: WarriorState): Kind => (w.status === 'held' ? 'new' : G.isNamed(w.defId) ? 'named' : WARRIORS[w.defId].yokai ? 'spirit' : G.handOpen(g, w.defId) ? 'again' : 'later');
const names = (list: WarriorState[]) => list.map((w) => WARRIORS[w.defId].name).join('、');

/**
 * Choosing who has to go when more people would serve than there are places for. Used by the result of a battle and by the window
 * below; both have nothing else to press until it is done, and nobody goes without having been chosen here.
 */
export function useParting(g: GameState) {
  const [ids, setIds] = useState<string[]>([]), need = G.surplus(g), waiting = G.held(g);
  const all = [...G.partingOrder(g), ...waiting], out = all.filter((w) => ids.includes(w.id)), left = need - out.length, in_ = waiting.filter((w) => !out.includes(w));
  const toggle = (w: WarriorState) => setIds(out.includes(w) ? out.filter((x) => x !== w).map((x) => x.id) : need === 1 ? [w.id] : [...out.map((x) => x.id), w.id]);
  const settle = () => { if (G.dismissAll(g, out.map((w) => w.id))) { setIds([]); commit(); } };
  const body = need > 0 && (
    <section class="parting" aria-label="暇を出す者を選ぶ">
      <p class="alarm"><Icon n="warriors" /><span>{waiting.length > 0 ? `${names(waiting)}を迎えると、` : ''}武将が{CONFIRMED.maxWarriors}人を超える。暇を出す者を{need}人選ぶ。</span></p>
      {KINDS.map(([k, d]) => { const list = all.filter((w) => kindOf(g, w) === k); return list.length > 0 && <div key={k} class={`part ${k}`}><Head icon={d.icon} note={d.note}>{d.name}</Head>
        <div class="wlist">{list.map((w) => { const on = out.includes(w); return <WarriorRow key={w.id} w={w} on={on} income disabled={!on && left <= 0 && need > 1} badge={on ? (k === 'new' ? '放す' : '暇を出す') : ''} onClick={() => toggle(w)} />; })}</div></div>; })}
    </section>
  );
  const foot = <><span class="chosen"><b>{out.length}</b>／{need}人</span><Btn kind="danger" snd="shuffle" disabled={left !== 0} onClick={settle}>{left > 0 ? `あと${left}人選ぶ` : in_.length ? '暇を出し、新しい者を迎える' : waiting.length ? 'この者たちを放す' : '暇を出す'}</Btn></>;
  return { need, body, foot };
}
/** On the map: somebody met in a story finds no place, or an older save holds more people than there are places. */
export function Overfull({ g }: { g: GameState }) {
  const { body, foot } = useParting(g);
  return <Modal title="武将がいっぱい" wide kind="overladen" foot={foot}>{body}</Modal>;
}
/** The question before one person is let go from the list of warriors. */
export function Farewell({ g, w }: { g: GameState; w: WarriorState }) {
  const d = WARRIORS[w.defId], k = kindOf(g, w), post = G.dutyOf(g, w);
  return (
    <div class="farewell">
      <p class="alarm"><Icon n="exit" /><span>{d.name}に暇を出す？</span></p>
      <ul class="effects">
        <li><b>{k === 'again' ? 'また雇える' : k === 'later' ? '今は雇い直せない' : k === 'spirit' ? 'もう戻らない' : '敵になるかもしれない'}</b>{k === 'again' ? `今なら金${fmt(G.recruitPrice(g, w.defId))}で雇い直せる。ただし、積んだ経験は戻らない。` : k === 'later' ? '募兵の条件を満たす土地を得るまで、募兵に応じない。積んだ経験も戻らない。' : k === 'spirit' ? '妖は募兵に応じない。別れれば、それきりになる。' : '名将はこの世に一人。しばらく姿を消したあと、敵として現れることがある。その時は、戦で捕縛すればまた迎えられる。'}</li>
        {(post === 'defense' || post === 'admin') && <li><b>役目が空く</b>{post === 'defense' ? 'いま守る地から守将がいなくなる。攻められると戦わずに落ちる。' : 'いま治める地に、内政の者がいなくなる。開発は止まるが、ここまでの進みは残る。'}</li>}
        <li><b>俸禄が減る</b>毎ターンの支払いが{fmt(Math.round(G.salaryOf(g, w)))}減る。</li>
      </ul>
    </div>
  );
}
