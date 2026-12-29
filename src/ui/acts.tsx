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
        <li><b>迷宮</b>見つけた地下迷宮へ降りる</li>
      </ul>
      <p class="note">逸話を訪れること、空き地の占領、守備や内政の配置、内政による開発、募兵、敵の攻めを受ける戦では減らない。迷宮の中の一歩ごとにも減らない。使わなかった分は次のターンに持ち越せず、自分の番が来るたびに{max}に戻る。</p>
      <Head icon="heart" note="残すほど、よく休める">ターン終了時の回復</Head>
      <ul class="effects">{[0, 1, 2].map((n) => <li key={n}><b>残り{n}{n === 2 && '以上'}</b>自国の全員が、最大HPの{G.restShare(g, n)}%回復</li>)}</ul>
      <Head icon="crown">1ターンの行動の数</Head>
      <div class="actsrc"><p class="got"><Icon n="home" /><span>はじめから</span><b>{CONFIRMED.actions}</b></p>
        {rivals.map((f) => <p key={f} class={got.includes(f) ? 'got' : ''}><Crest f={f} size={24} /><span>{FACTIONS[f].name}の本拠{got.includes(f) ? 'を落とした' : 'を落とせば'}</span><b>+{CONFIRMED.actionsPerCapital}</b></p>)}</div>
    </Modal>
  );
}
/** How far a place of the player is developed, how far the next step is, and whether anybody is working on it. Nothing to press: whoever governs the place sees to it. */
export function Works({ g, t }: { g: GameState; t: string }) {
  const { level, max, done, need, left, going } = G.worksOf(g, t), ruler = G.adminsOf(g, t)[0], gain = (n: number) => `基本収入+${fmt(P.buildIncome * n)}・防壁+${P.buildBlock * n}`;
  return (
    <div class={`works ${level || going ? '' : 'bare'} ${going ? 'going' : ''}`}>
      <p class="lv"><b><Icon n="up" />開発</b><Pips n={level} of={max} /><strong>{level}/{max}段</strong></p>
      {need > 0 && <><Gauge n={done} of={need} /><p class="due"><span>進み<b>{done}/{need}ターン</b></span><span>次の段まで<b>あと{left}ターン</b></span></p></>}
      <small class="state">{!need ? 'いちばん上の段まで開けた。' : going ? `${WARRIORS[ruler.defId].name}が進めている。行動も金も使わない。` : done ? '内政の者がいないので止まっている。ここまでの進みは残る。' : '内政を任せると、ひとりでに進む。行動も金も使わない。'}</small>
      {level > 0 && <small>今の働き　{gain(level)}</small>}
      {need > 0 && <small>次の段で　{gain(1)}{level > 0 && '（さらに）'}</small>}
    </div>
  );
}
/** A thin bar cut into turns. */
export const Gauge = ({ n, of }: { n: number; of: number }) => <span class="gaugebar" style={{ '--n': of }} aria-hidden="true"><i style={{ width: `${of ? (n / of) * 100 : 100}%` }} /></span>;
/** The same in a few words, for lists of places. */
export function worksWord(g: GameState, t: string): string {
  const { level, max, need, left, going } = G.worksOf(g, t);
  return `開発${level}/${max}段${!need ? '' : going ? `・あと${left}ターン` : left < need ? `・残り${left}で停止中` : ''}`;
}
/** What the defenders of a place have ready before the first blow, and where it comes from. Of the rivals only this is known, not who governs there. */
export function Walls({ g, t }: { g: GameState; t: string }) {
  const own = g.owner[t] === g.player, n = own ? G.wallsOf(g, t) : G.fortOf(g, t), ward = own ? 0 : G.wardAt(g, t), d = TERRITORIES[t], built = G.builtUp(g, t) * P.buildBlock, ruled = G.adminsOf(g, t).reduce((x, w) => x + G.adminBlock(w), 0);
  const from = own ? [`地の利${P.homeBlock}`, built ? `開発${built}` : '', ruled ? `内政${ruled}` : ''].filter(Boolean).join('＋') : d.capital ? '本拠の備え' : d.kind === 'castle' ? '城の備え' : d.kind === 'landmark' ? '名所の備え' : '砦が築かれている';
  return <p class={`walls ${n ? '' : 'bare'}`}><b><Icon n="shield" />守りの備え</b><strong>{n ? `防壁${n}` : 'なし'}</strong><small>{n ? `${from}。守る全員が、この防壁で始まる${own || G.seatOf(g, t) ? '' : '。戦局が進むと厚くなる'}` : g.owner[t] === 'neutral' ? '無の地に、守りの備えはない' : '今は何もない。戦が長引くと、敵が砦を築くことがある'}{ward > 0 && <b class="bad">　兵を休めて備えている。最初の合だけ、さらに防壁{ward}</b>}</small></p>;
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
