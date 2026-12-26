import { useEffect, useState } from 'preact/hooks';
import { CARDS } from '../../data/cards';
import { FACTIONS } from '../../data/factions';
import { SITES } from '../../data/sites';
import { TERRITORIES } from '../../data/territories';
import { describeFx } from '../../data/text';
import * as Sites from '../../engine/sites';
import * as G from '../../engine/strategy';
import type { GameState, SiteOption } from '../../engine/types';
import { sceneUrl } from '../art';
import { byKind, CardChoice, CardFace } from '../cards';
import { Btn, Count, fmt, Head, Icon, Modal } from '../kit';
import { sfx } from '../sfx';
import { commit, gained } from '../store';
import { Face, Sprite } from '../warriors';
import { useBelongings } from './belongings';

export function VisitModal({ g, t, onClose, onDetail }: { g: GameState; t: string; onClose: () => void; onDetail: () => void }) {
  const guard = G.guardOf(g, t);
  if (!guard) return null;
  const cap = FACTIONS[g.player].capital!, open = !G.guardOf(g, cap);
  return (
    <Modal title={`${TERRITORIES[t].name}の気配`} onClose={onClose} foot={<><Btn onClick={onDetail}>領地の詳細</Btn><Btn kind="primary" icon="bubble" snd="drum" disabled={!Sites.canVisit(g, t)} onClick={() => { if (Sites.visitSite(g, t)) { commit(); onClose(); } }}>{g.attacked ? '今ターンはもう動けない' : '訪れる'}</Btn></>}>
      <div class="scout"><Face id={guard.defId} f={g.player} size={76} /><p class="speech">「この{TERRITORIES[t].name}で、気になるものを見つけました。確かめに参りますか？」</p></div>
      <p>訪れると、このターンの行動を使い、すぐに他国の番になる。出陣はできない。<b>逸話は一度きり</b>で、選んだ結果は取り消せない。</p>
      {open && <p class="bad alarm"><Icon n="skull" /><span>{TERRITORIES[cap].name}に守将がいない。攻められると戦わずに落ち、敗北となる。</span></p>}
      <p class="note">急がなくても、武将を置いている間は気配は消えない。</p>
    </Modal>
  );
}
/** What an option may lead to, in the words of the story data. Chances are shown where there are several endings. */
function Hint({ g, o }: { g: GameState; o: SiteOption }) {
  const total = o.outcomes.reduce((n, x) => n + (x.weight ?? 1), 0);
  return (
    <span class="hint">
      {!!o.cost && <em><i class="toll"><Icon n="gold" />{fmt(Sites.money(g, o.cost))}</i></em>}
      {o.outcomes.map((x, i) => {
        const parts = x.fx.map((f) => describeFx(f, (n) => Sites.money(g, n)));
        return <em key={i}>{o.outcomes.length > 1 && <i class="odds">{Math.round(((x.weight ?? 1) / total) * 100)}%</i>}
          {x.goto ? <span>先へ進む</span> : parts.length ? parts.map((p, j) => <span key={j} class={p.good ? 'good' : 'bad'}>{p.text}</span>) : <span class="none">何も得られない</span>}</em>;
      })}
    </span>
  );
}
/** Everything except the party choice before a fight, which the strategy screen shows. */
export function SiteModal({ g }: { g: GameState }) {
  const e = g.event!, d = SITES[e.site], place = TERRITORIES[e.site];
  const [card, setCard] = useState<string | null>(null), [give, setGive] = useState<number | null>(null), bag = useBelongings(g);
  const done = (ok: boolean) => { if (ok) { setCard(null); setGive(null); commit(); } };
  useEffect(() => { if (e.stage === 'end' && e.notes.length) sfx(e.notes.some((n) => n.good) ? 'reward' : 'poison'); }, [e.stage]);
  const foot = e.stage === 'end' ? <Btn kind="primary" onClick={() => done(Sites.leaveSite(g))}>この地を後にする</Btn>
    : e.stage === 'pick' ? <><Btn onClick={() => done(Sites.pickSiteCard(g, null))}>受け取らない</Btn><Btn kind="primary" snd="stamp" disabled={!card} onClick={() => { const c = card!; done(Sites.pickSiteCard(g, c)); gained('card', c); }}>この札を得る</Btn></>
    : e.stage === 'remove' || e.stage === 'swap' ? <Btn kind="primary" snd="shuffle" disabled={give === null} onClick={() => done(Sites.giveUpCard(g, give!))}>{e.stage === 'swap' ? 'この札を差し出す' : 'この札を手放す'}</Btn> : undefined;
  return (<>
    <Modal key={`${e.node}${e.stage}`} title={d.title} wide kind="tale" foot={foot} sub={<span class="purse"><Icon n="gold" /><b><Count n={g.money} /></b></span>}>
      <div class="scene" style={{ backgroundImage: `url("${sceneUrl(place.terrain)}")` }}><Sprite id={d.who} size={190} flip /><span class="where">{place.name}</span></div>
      <p class="story">{e.stage === 'choose' ? d.nodes[e.node].text : e.text}</p>
      {e.notes.length > 0 && <ul class="notes">{e.notes.map((n, i) => <li key={i} style={{ '--i': i }} class={n.good ? 'good' : 'bad'}><Icon n={n.good ? 'star' : 'skull'} /><span>{n.text}</span></li>)}</ul>}
      {e.stage === 'choose' && <div class="options">{Sites.currentOptions(g).map((o, i) => {
        const ok = Sites.affordable(g, o);
        return <button type="button" key={i} class="option" style={{ '--i': i }} disabled={!ok} onClick={() => { sfx('stamp'); done(Sites.chooseOption(g, i)); }}><b>{o.label}</b>{!ok && <small class="bad">金が足りない</small>}<Hint g={g} o={o} /></button>;
      })}</div>}
      {(e.stage === 'choose' || e.stage === 'pick') && bag.buttons}
      {e.stage === 'pick' && <CardChoice ids={e.cards} value={card} onPick={setCard} />}
      {(e.stage === 'remove' || e.stage === 'swap') && <><Head icon="cut">{e.stage === 'swap' ? '別の札に変える1枚を選べ' : '手放す1枚を選べ'}</Head><DeckPicker g={g} value={give} onPick={setGive} /></>}
    </Modal>{bag.sheet}
  </>);
}
export function DeckPicker({ g, value, onPick }: { g: GameState; value: number | null; onPick: (i: number) => void }) {
  const list = [...new Set(g.deck)].sort(byKind); // equal cards are shown once; it does not matter which copy goes
  return <div class="cardgrid">{list.map((id) => { const i = g.deck.indexOf(id), d = CARDS[id]; return <button type="button" key={id} class={`pick ${value === i ? 'on' : ''}`} disabled={d.bound} aria-pressed={value === i} aria-label={d.name} onClick={() => { sfx('card'); onPick(i); }}><CardFace card={d} poor={d.bound} count={g.deck.filter((x) => x === id).length} /></button>; })}</div>;
}
