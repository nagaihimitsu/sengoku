import { CONFIRMED, PROVISIONAL as P } from '../data/config';
import { FACTIONS, MAJORS } from '../data/factions';
import { TERRITORIES } from '../data/territories';
import { WARRIORS } from '../data/warriors';
import * as G from '../engine/strategy';
import type { GameState } from '../engine/types';
import { Btn, Crest, fmt, Head, Icon, Modal } from './kit';
import { sfx } from './sfx';
import { Face } from './warriors';

/** The actions a turn has on the map: how many are left, what costs one, and where they come from. */
export const Pips = ({ n, of }: { n: number; of: number }) => <span class="pips" aria-hidden="true">{Array.from({ length: of }, (_, i) => <i key={i} class={i < n ? 'on' : ''} />)}</span>;
/** On every button that spends an action. */
export const ActTag = ({ n = 1 }: { n?: number }) => <i class={`acttag ${n ? '' : 'free'}`}>{n ? `行動${n}` : '行動なし'}</i>;
export function ActsButton({ g, onOpen }: { g: GameState; onOpen: () => void }) {
  const max = G.maxActions(g), n = g.phase === 'player' ? g.actions : 0;
  return (
    <button type="button" class={`acts ${n ? '' : 'spent'} ${g.phase === 'player' ? '' : 'away'}`} aria-label={`行動 残り${n}／${max}`} onClick={() => { sfx('open'); onOpen(); }}>
      <small>行動</small><Pips n={n} of={max} /><b key={n}>{n}<u>/{max}</u></b>
    </button>
  );
}
export function ActsInfo({ g, onClose }: { g: GameState; onClose: () => void }) {
  const max = G.maxActions(g), rivals = MAJORS.filter((f) => f !== g.player), got = G.taken(g);
  return (
    <Modal title="行動" onClose={onClose} foot={<Btn kind="primary" onClick={onClose}>閉じる</Btn>}>
      <div class={`actshead ${g.actions ? '' : 'spent'}`}><Pips n={g.actions} of={max} /><p><b>{g.actions}</b>／{max}<small>このターンの残り</small></p></div>
      <Head icon="flame" note="順番は自由">行動を1使うこと</Head>
      <ul class="effects">
        <li><b>出陣</b>隣り合う敵地や、無の地へ攻め込む</li>
        <li><b>逸話</b>領地の逸話を確かめる。見つけた地下迷宮へ入る</li>
        <li><b>開発</b>領地を一段ずつ開く。基本収入が{fmt(P.buildIncome)}増え、守りの戦の始めの防壁が{P.buildBlock}増える（{P.buildMax}段まで）</li>
      </ul>
      <p class="note">空き地の占領、守将の配置、募兵、敵の攻めを受ける戦では減らない。迷宮の中の一歩ごとにも減らない。使わなかった分は次のターンに持ち越せず、自分の番が来るたびに{max}に戻る。</p>
      <Head icon="crown">1ターンの行動の数</Head>
      <div class="actsrc"><p class="got"><Icon n="home" /><span>はじめから</span><b>{CONFIRMED.actions}</b></p>
        {rivals.map((f) => <p key={f} class={got.includes(f) ? 'got' : ''}><Crest f={f} size={24} /><span>{FACTIONS[f].name}の本拠{got.includes(f) ? 'を落とした' : 'を落とせば'}</span><b>+{CONFIRMED.actionsPerCapital}</b></p>)}</div>
    </Modal>
  );
}
/** Everything around one of the player's places: who would come if it were attacked, and where they stand. */
export function Neighbours({ g, t, onLook }: { g: GameState; t: string; onLook?: (t: string) => void }) {
  const help = G.reinforcements(g, t);
  return (
    <div class="neighbours">
      {TERRITORIES[t].adjacent.map((a) => {
        const own = g.owner[a] === g.player, w = help.find((x) => x.territory === a);
        const body = <>{w ? <Face id={w.defId} f={g.player} size={30} /> : <Crest f={g.owner[a]} size={22} />}<span><b>{TERRITORIES[a].name}</b><small class={w ? 'good' : ''}>{w ? WARRIORS[w.defId].name : own ? '守将なし' : FACTIONS[g.owner[a]].name}</small></span></>;
        return onLook ? <button type="button" key={a} class={w ? 'help' : ''} onClick={() => onLook(a)}>{body}</button> : <p key={a} class={w ? 'help' : ''}>{body}</p>;
      })}
    </div>
  );
}
