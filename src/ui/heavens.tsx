import { ARRIVALS } from '../data/campaign';
import { PROVISIONAL as P } from '../data/config';
import { FACTIONS } from '../data/factions';
import { TERRITORIES, TERRITORY_IDS } from '../data/territories';
import { WARRIORS } from '../data/warriors';
import * as G from '../engine/strategy';
import type { GameState } from '../engine/types';
import { Btn, Crest, Icon, Modal } from './kit';
import { commit } from './store';
import { Sprite } from './warriors';

/** The stars of ill omen: what the player has to see of them, wherever it comes up. */

/** The stars that have fallen so far, burning ones first. */
export function Stars({ g }: { g: GameState }) {
  const l = [...g.stars].sort((a, b) => Number(!!a.out) - Number(!!b.out));
  return <><div class="starlist">{l.map((x) => <span key={x.site + x.turn} class={x.out ? 'out' : ''}><Icon n="omen" />{TERRITORIES[x.site].name}{x.out ? '：消した' : ''}</span>)}</div>
    <p class="note">{G.burning(g).length ? `天兵の居座る地を攻め落とすと、星は消える。残した星1つにつき、最後に降りてくる天魔の形相が一つ増え、HPも${Math.round(P.starBulk * 100)}%増える。` : '燃えている星はない。'}</p></>;
}
/** Beside a head on the map. */
export const HeavenSigns = ({ g, t }: { g: GameState; t: string }) => (G.starAt(g, t) ? <i class="starsign"><Icon n="omen" /></i> : null);
export const heavenWord = (g: GameState, t: string) => (G.starAt(g, t) ? ' 凶星' : '');
/** One line in the panel of a place. */
export function HeavenNote({ g, t }: { g: GameState; t: string }) {
  if (G.starAt(g, t)) return <p class="heavennote star"><Icon n="omen" /><span>落とせば星が消え{G.dungeonSealed(g, t) ? '、奥の入口も開く' : 'る'}</span></p>;
  return null;
}
/** Told once: a star has fallen, or the whole country is one. */
export function HeavenNews({ g, onLook }: { g: GameState; onLook: (t: string) => void }) {
  const x = g.news[0], ok = () => { G.seeNews(g); commit(); };
  if (x.kind === 'unite') return (
    <Modal title="天下統一" wide kind="news unitenews" foot={<Btn kind="primary" snd="stamp" onClick={ok}>心得た</Btn>}>
      <div class="told" style={{ '--c': FACTIONS[g.player].color, '--d': FACTIONS[g.player].dark }}><Sprite id={ARRIVALS[g.player][0]} size={132} /><p><small><Crest f={g.player} size={22} />{FACTIONS[g.player].name}</small><b>{TERRITORY_IDS.length}の地が一つに</b>もはや、国の中に争う者はいない。残るは、天にいるものだけ。</p></div>
      <p class="note">凶星も残っていないので、天魔は最も弱い姿で降りてくる。支度が整ったら、地図の「天魔に挑む」から始める。</p>
    </Modal>);
  const t = x.of;
  return (
    <Modal title="凶星が落ちた" wide kind="news starnews" foot={<><Btn icon="eye" onClick={() => { ok(); onLook(t); }}>地図で見る</Btn><Btn kind="primary" snd="stamp" onClick={ok}>心得た</Btn></>}>
      <div class="told star"><Sprite id={WARRIORS[G.guardOf(g, t)?.defId ?? 'hoshimori'].id} size={132} flip /><p><small><Icon n="omen" />天の異変</small><b>{TERRITORIES[t].name}</b>夜空を裂いて星が落ち、天の兵が居座った。どの国の者も、近づこうとしない。</p></div>
      <ul class="signs"><li>攻め落とせば、星は消える</li>{G.dungeonSealed(g, t) && <li>この城の奥への入口が開く</li>}<li>残した星の数だけ、天魔が強くなる</li></ul>
    </Modal>
  );
}
