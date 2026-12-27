import { useEffect, useState } from 'preact/hooks';
import { CARDS } from '../../data/cards';
import { FACTIONS } from '../../data/factions';
import { DUNGEONS } from '../../data/dungeons';
import { ITEMS } from '../../data/items';
import { TERRITORIES } from '../../data/territories';
import { describeFx } from '../../data/text';
import * as Sites from '../../engine/sites';
import * as G from '../../engine/strategy';
import type { GameState, SiteOption } from '../../engine/types';
import { ActTag } from '../acts';
import { sceneUrl } from '../art';
import { byKind, CardChoice, CardFace } from '../cards';
import { Btn, Count, fmt, Head, Icon, Modal, useSeen } from '../kit';
import { ItemLine } from '../items';
import { sfx } from '../sfx';
import { commit, gained } from '../store';
import { Face, Sprite } from '../warriors';
import { useBelongings } from './belongings';
import { PartyStrip } from './labyrinth';

export function VisitModal({ g, t, onClose, onDetail }: { g: GameState; t: string; onClose: () => void; onDetail: () => void }) {
  const ruler = G.adminsOf(g, t)[0];
  if (!ruler) return null;
  const cap = FACTIONS[g.player].capital!, open = !G.guardOf(g, cap), second = g.sites.done.includes(t);
  return (
    <Modal title={`${TERRITORIES[t].name}の${second ? 'もう一つの' : ''}気配`} onClose={onClose} foot={<><Btn onClick={onDetail}>領地の詳細</Btn><Btn kind="primary" icon="bubble" snd="drum" disabled={!Sites.canVisit(g, t)} onClick={() => { if (Sites.visitSite(g, t)) { commit(); onClose(); } }}>{G.actRefusal(g) ?? <>訪れる<ActTag /></>}</Btn></>}>
      <div class="scout"><Face id={ruler.defId} f={g.player} size={76} /><p class="speech">{second ? `「長く治めているうちに、${TERRITORIES[t].name}にはまだ誰も知らないものがあると気づきました。人払いをして、共に確かめてはくださらぬか」` : `「この${TERRITORIES[t].name}で、気になるものを見つけました。確かめに参りますか？」`}</p></div>
      <p>訪れると行動を1使う（残り{g.actions}／{G.maxActions(g)}）。<b>逸話は一度きり</b>で、選んだ結果は取り消せない。</p>
      {open && <p class="bad alarm"><Icon n="skull" /><span>{TERRITORIES[cap].name}に守将がいない。このターンのうちに置かないと、攻められた時に戦わずに落ち、敗北となる。</span></p>}
      <p class="note">急がなくても、内政を任せている間は気配は消えない。</p>
    </Modal>
  );
}
/** What an option may lead to, in the words of the story data. Chances are shown where there are several endings. */
function Hint({ g, o }: { g: GameState; o: SiteOption }) {
  const total = o.outcomes.reduce((n, x) => n + (x.weight ?? 1), 0);
  // Labyrinths only hint at what may follow; prices are named all the same.
  if (o.hint !== undefined) return <span class="hint">{!!o.cost && <em><i class="toll"><Icon n="gold" />{fmt(Sites.money(g, o.cost))}</i></em>}{o.needs === 'item' && <em><i class="toll"><Icon n="bag" />道具を1つ選んで差し出す</i></em>}<em class="vague">{o.hint}</em></span>;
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
  const e = g.event!, d = Sites.taleOf(e), place = TERRITORIES[e.site], deep = g.dungeon ? DUNGEONS[e.site] : null, floor = g.dungeons[e.site]?.floor ?? 0;
  const [card, setCard] = useState<string | null>(null), [give, setGive] = useState<number | null>(null), bag = useBelongings(g), cards = useSeen();
  const done = (ok: boolean) => { if (ok) { setCard(null); setGive(null); commit(); } };
  useEffect(() => { if (e.stage === 'end' && e.notes.length) sfx(e.notes.some((n) => n.good) ? 'reward' : 'poison'); }, [e.stage]);
  const foot = e.stage === 'end' ? <Btn kind="primary" onClick={() => done(Sites.leaveSite(g))}>{deep ? '先へ進む' : 'この地を後にする'}</Btn>
    : e.stage === 'pick' && !cards.seen ? <Btn kind="primary" icon="deck" snd="open" onClick={cards.show}>札を見る</Btn>
    : e.stage === 'pick' ? <><Btn onClick={() => done(Sites.pickSiteCard(g, null))}>受け取らない</Btn><Btn kind="primary" snd="stamp" disabled={!card} onClick={() => { const c = card!; done(Sites.pickSiteCard(g, c)); gained('card', c); }}>この札を得る</Btn></>
    : e.stage === 'offer' ? <Btn kind="primary" snd="shuffle" disabled={give === null} onClick={() => done(Sites.giveUpItem(g, give!))}>{give === null ? '差し出す物を選べ' : `${ITEMS[g.items[give]].name}を差し出す`}</Btn>
    : e.stage === 'remove' || e.stage === 'swap' ? <Btn kind="primary" snd="shuffle" disabled={give === null} onClick={() => done(Sites.giveUpCard(g, give!))}>{e.stage === 'swap' ? 'この札を差し出す' : 'この札を手放す'}</Btn> : undefined;
  return (<>
    <Modal key={`${e.node}${e.stage}`} title={d.title} wide kind={`tale ${deep ? 'below' : ''}`} foot={foot} sub={<span class="purse"><Icon n="gold" /><b><Count n={g.money} /></b></span>}>
      <div class={`scene ${e.stage === 'pick' ? 'low' : ''}`} style={{ backgroundImage: `url("${sceneUrl(deep?.terrain ?? place.terrain)}")` }}><Sprite id={d.who} size={190} flip /><span class="where">{deep ? <>{e.tale!.includes('.t') ? <em class="bad">罠</em> : <em>異変</em>}地下{floor}階　{deep.floors[floor - 1].name}</> : place.name}</span></div>
      {deep && <PartyStrip g={g} />}
      <p class="story">{e.stage === 'choose' ? d.nodes[e.node].text : e.text}</p>
      {e.notes.length > 0 && <ul class="notes">{e.notes.map((n, i) => <li key={i} style={{ '--i': i }} class={n.good ? 'good' : 'bad'}><Icon n={n.good ? 'star' : 'skull'} /><span>{n.text}</span></li>)}</ul>}
      {e.stage === 'choose' && <div class="options">{Sites.currentOptions(g).map((o, i) => {
        const ok = Sites.affordable(g, o);
        return <button type="button" key={i} class="option" style={{ '--i': i }} disabled={!ok} onClick={() => { sfx('stamp'); done(Sites.chooseOption(g, i)); }}><b>{o.label}</b>{!ok && <small class="bad">{o.needs === 'item' && !g.items.length ? '差し出せる道具がない' : '金が足りない'}</small>}<Hint g={g} o={o} /></button>;
      })}</div>}
      {e.stage === 'pick' && <div ref={cards.ref}><CardChoice ids={e.cards} value={card} onPick={setCard} /></div>}
      {(e.stage === 'choose' || e.stage === 'pick') && bag.buttons}
      {e.stage === 'offer' && <><Head icon="bag">差し出す道具を1つ選べ</Head><div class="treasures">{g.items.map((id, i) => <button type="button" key={`${id}${i}`} class={`ware ${give === i ? 'on' : ''}`} aria-pressed={give === i} onClick={() => { sfx('click'); setGive(i); }}><ItemLine id={id} /></button>)}</div></>}
      {(e.stage === 'remove' || e.stage === 'swap') && <><Head icon="cut">{e.stage === 'swap' ? '別の札に変える1枚を選べ' : '手放す1枚を選べ'}</Head><DeckPicker g={g} value={give} onPick={setGive} /></>}
    </Modal>{bag.sheet}
  </>);
}
export function DeckPicker({ g, value, onPick }: { g: GameState; value: number | null; onPick: (i: number) => void }) {
  const list = [...new Set(g.deck)].sort(byKind); // equal cards are shown once; it does not matter which copy goes
  return <div class="cardgrid">{list.map((id) => { const i = g.deck.indexOf(id), d = CARDS[id]; return <button type="button" key={id} class={`pick ${value === i ? 'on' : ''}`} disabled={d.bound} aria-pressed={value === i} aria-label={d.name} onClick={() => { sfx('card'); onPick(i); }}><CardFace card={d} poor={d.bound} count={g.deck.filter((x) => x === id).length} /></button>; })}</div>;
}
