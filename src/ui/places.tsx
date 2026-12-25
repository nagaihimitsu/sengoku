import { useState } from 'preact/hooks';
import { CARDS, SCHOOL_OF } from '../data/cards';
import { CONFIRMED } from '../data/config';
import { FACTIONS } from '../data/factions';
import { RELICS } from '../data/relics';
import { SITES } from '../data/sites';
import { TERRITORIES } from '../data/territories';
import { describeFx, describeLeader, describeRelic, RELIC_RARITY, SCHOOL } from '../data/text';
import { WARRIORS } from '../data/warriors';
import * as Shop from '../engine/shop';
import * as Sites from '../engine/sites';
import * as G from '../engine/strategy';
import type { GameState, SiteOption } from '../engine/types';
import { figureUrl, MERCHANT, relicArtUrl, sceneUrl } from './art';
import { Btn, byKind, CardChoice, CardFace, fmt, Modal, Sprite } from './common';
import { sfx } from './sfx';
import { commit } from './store';

// ---------- relics ----------
export function RelicIcon({ id, size = 40 }: { id: string; size?: number }) {
  return <img class="relicon" src={relicArtUrl(RELICS[id])} width={size} height={size} alt="" draggable={false} />;
}
export function RelicLine({ id }: { id: string }) {
  const r = RELICS[id];
  return <div class="relicline"><RelicIcon id={id} size={52} /><p><b>{r.name}</b><small>{RELIC_RARITY[r.rarity]}</small><br />{describeRelic(r)}</p></div>;
}
/** Relics and temporary omens, always in view on the map. Tap for their effects. */
export function RelicBar({ g }: { g: GameState }) {
  const [open, setOpen] = useState(false);
  if (!g.relics.length && !g.omens.length) return null;
  return (
    <>
      <button type="button" class="relicbar" aria-label={`家宝${g.relics.length}、前触れ${g.omens.length}`} onClick={() => { sfx('click'); setOpen(true); }}>
        {g.relics.map((id) => <RelicIcon key={id} id={id} size={34} />)}
        {g.omens.map((o, i) => <span key={i} class={`omenchip ${Object.values(o.mods).every((n) => n! > 0) ? 'good' : 'bad'}`}>{o.name}<b>{o.battles}</b></span>)}
      </button>
      {open && <Modal title="家宝と前触れ" onClose={() => setOpen(false)}><RelicList g={g} /></Modal>}
    </>
  );
}
export function RelicList({ g }: { g: GameState }) {
  return (
    <>
      {g.relics.map((id) => <RelicLine key={id} id={id} />)}
      {g.omens.map((o, i) => <p key={i} class="omenline"><b>{o.name}</b>（あと{o.battles}戦）　{describeLeader({ mods: o.mods })}</p>)}
      {!g.relics.length && <p class="note">家宝はまだない。各地の逸話や旅商人から手に入る。</p>}
    </>
  );
}

// ---------- stories of places ----------
/** Section of the territory panel: available, untold or finished. */
export function SiteNote({ g, t, onVisit }: { g: GameState; t: string; onVisit: () => void }) {
  const st = Sites.siteStatus(g, t);
  if (st === 'none') return null;
  if (st === 'done') return <p class="site done"><b>✓ 逸話</b>「{SITES[t].title}」は、すでに終わった。</p>;
  const guard = G.guardOf(g, t);
  if (st === 'available') {
    return <div class="site ready"><p><b>！ 逸話</b>{WARRIORS[guard!.defId].name}が何かに気づいた。</p><Btn kind="gold" disabled={!Sites.canVisit(g, t)} onClick={onVisit}>{g.attacked ? '今ターンはもう動けない' : g.phase === 'player' ? '訪れる（1ターン使う）' : '他国の番'}</Btn></div>;
  }
  return <p class="site"><b>？ 逸話</b>{g.owner[t] !== g.player ? 'この地には言い伝えがある。領有して武将を置くと、何かに気づくことがある。' : guard ? `${WARRIORS[guard.defId].name}は、まだ何も見つけていない。` : '武将を置くと、何かに気づくことがある。'}</p>;
}
export function VisitModal({ g, t, onClose, onDetail }: { g: GameState; t: string; onClose: () => void; onDetail: () => void }) {
  const guard = G.guardOf(g, t);
  if (!guard) return null;
  const cap = FACTIONS[g.player].capital!, open = !G.guardOf(g, cap);
  return (
    <Modal title={`${TERRITORIES[t].name}の気配`} onClose={onClose} foot={<><Btn onClick={onDetail}>領地の詳細</Btn><Btn kind="gold" disabled={!Sites.canVisit(g, t)} onClick={() => { if (Sites.visitSite(g, t)) { sfx('drum'); commit(); onClose(); } }}>{g.attacked ? '今ターンはもう動けない' : '訪れる'}</Btn></>}>
      <div class="scout"><span class="face" style={{ background: FACTIONS[g.player].dark }}><Sprite id={guard.defId} size={72} /></span><p class="speech">「この{TERRITORIES[t].name}で、気になるものを見つけました。確かめに参りますか？」</p></div>
      <p>訪れると、このターンの行動を使い、すぐに他国の番になる。出陣はできない。<br /><b>逸話は一度きり</b>で、選んだ結果は取り消せない。</p>
      {open && <p class="bad">{TERRITORIES[cap].name}に守将がいない。攻められると戦わずに落ち、敗北となる。</p>}
      <p class="note">急がなくても、武将を置いている間は気配は消えない。</p>
    </Modal>
  );
}
function Hint({ g, o }: { g: GameState; o: SiteOption }) {
  const total = o.outcomes.reduce((n, x) => n + (x.weight ?? 1), 0);
  return (
    <span class="hint">
      {!!o.cost && <em class="bad">金-{fmt(Sites.money(g, o.cost))}</em>}
      {o.outcomes.map((x, i) => {
        const parts = x.fx.map((f) => describeFx(f, (n) => Sites.money(g, n)));
        return <em key={i}>{o.outcomes.length > 1 && <i>{Math.round(((x.weight ?? 1) / total) * 100)}%</i>}
          {x.goto ? '先へ進む' : parts.length ? parts.map((p, j) => <span key={j} class={p.good ? 'good' : 'bad'}>{p.text}</span>) : <span class="bad">何も得られない</span>}</em>;
      })}
    </span>
  );
}
/** Everything except the party choice before a fight, which the strategy screen shows. */
export function SiteModal({ g }: { g: GameState }) {
  const e = g.event!, d = SITES[e.site], place = TERRITORIES[e.site];
  const [card, setCard] = useState<string | null>(null);
  const [give, setGive] = useState<number | null>(null);
  const done = (ok: boolean) => { if (ok) { setCard(null); setGive(null); commit(); } };
  const foot = e.stage === 'end' ? <Btn kind="primary" onClick={() => done(Sites.leaveSite(g))}>この地を後にする</Btn>
    : e.stage === 'pick' ? <><Btn onClick={() => done(Sites.pickSiteCard(g, null))}>受け取らない</Btn><Btn kind="primary" disabled={!card} onClick={() => { sfx('heal'); done(Sites.pickSiteCard(g, card)); }}>この札を得る</Btn></>
    : e.stage === 'remove' || e.stage === 'swap' ? <Btn kind="primary" disabled={give === null} onClick={() => { sfx('card'); done(Sites.giveUpCard(g, give!)); }}>{e.stage === 'swap' ? 'この札を差し出す' : 'この札を手放す'}</Btn> : undefined;
  return (
    <Modal key={`${e.node}${e.stage}`} title={d.title} wide foot={foot}>
      <div class="scene" style={{ backgroundImage: `url("${sceneUrl(place.terrain)}")` }}><Sprite id={d.who} size={150} flip /><span>{place.name}</span></div>
      <p class="story">{e.stage === 'choose' ? d.nodes[e.node].text : e.text}</p>
      {e.stage === 'choose' && <div class="options">{Sites.currentOptions(g).map((o, i) => {
        const ok = Sites.affordable(g, o);
        return <button type="button" key={i} class="option" disabled={!ok} onClick={() => { sfx('drum'); done(Sites.chooseOption(g, i)); }}><b>{o.label}</b>{!ok && <small class="bad">金が足りない</small>}<Hint g={g} o={o} /></button>;
      })}</div>}
      {e.notes.length > 0 && <ul class="notes">{e.notes.map((n, i) => <li key={i} class={n.good ? 'good' : 'bad'}>{n.text}</li>)}</ul>}
      {e.stage === 'pick' && <CardChoice ids={e.cards} value={card} onPick={setCard} />}
      {(e.stage === 'remove' || e.stage === 'swap') && <><h3>{e.stage === 'swap' ? '別の札に変える1枚を選べ' : '手放す1枚を選べ'}</h3><DeckPicker g={g} value={give} onPick={setGive} /></>}
      {e.stage === 'choose' && <p class="note">所持金 {fmt(g.money)}</p>}
    </Modal>
  );
}
export function DeckPicker({ g, value, onPick }: { g: GameState; value: number | null; onPick: (i: number) => void }) {
  const list = [...new Set(g.deck)].sort(byKind); // equal cards are shown once; it does not matter which copy goes
  return <div class="cardgrid">{list.map((id) => { const i = g.deck.indexOf(id), d = CARDS[id]; return <button type="button" key={id} class={`pick ${value === i ? 'on' : ''}`} disabled={d.bound} aria-pressed={value === i} aria-label={d.name} onClick={() => { sfx('card'); onPick(i); }}><CardFace card={d} poor={d.bound} count={g.deck.filter((x) => x === id).length} /></button>; })}</div>;
}

// ---------- travelling merchant ----------
type Shelf = 'cards' | 'free' | 'relics';
type Pick = { kind: Shelf; i: number } | null;
export function ShopScreen({ g }: { g: GameState }) {
  const s = g.shop!;
  const [sel, setSel] = useState<Pick>(null);
  const [say, setSay] = useState('「戦のあとは物入りでしょう。よい品を揃えておりますよ」');
  const [purge, setPurge] = useState(false);
  const [give, setGive] = useState<number | null>(null);
  const item = sel ? s[sel.kind][sel.i] : null;
  const name = item && sel ? (sel.kind === 'relics' ? RELICS[item.id].name : CARDS[item.id].name) : '';
  const price = item ? Shop.itemPrice(g, item) : 0, fee = Shop.removalPrice(g);
  const buy = () => { if (sel && Shop.buy(g, sel.kind, sel.i)) { sfx('capture'); setSay(`「${name}、確かに。お目が高い」`); setSel(null); commit(); } };
  const tag = (n: number, sold: boolean, sale = false) => <span class={`price ${sold ? 'sold' : g.money < n ? 'short' : ''}`}>{sold ? '売切' : <>{sale && <i>半値</i>}金{fmt(n)}</>}</span>;
  const ware = (kind: Shelf, i: number) => ({
    type: 'button' as const, disabled: s[kind][i].sold, 'aria-pressed': sel?.kind === kind && sel.i === i,
    class: `ware ${kind} ${sel?.kind === kind && sel.i === i ? 'on' : ''}`, onClick: () => { sfx('click'); setSel({ kind, i }); },
  });
  if (purge) {
    return (
      <Modal title="札を引き取ってもらう" wide onClose={() => setPurge(false)} foot={<><Btn onClick={() => setPurge(false)}>戻る</Btn><Btn kind="danger" disabled={give === null || !Shop.canRemove(g)} onClick={() => { if (Shop.buyRemoval(g, give!)) { sfx('card'); setSay('「確かにお預かりしました。身軽が一番でございます」'); setPurge(false); setGive(null); commit(); } }}>手放す（金{fmt(fee)}）</Btn></>}>
        <p class="note">選んだ1枚を、束から永久に取り除く。</p><DeckPicker g={g} value={give} onPick={setGive} />
      </Modal>
    );
  }
  return (
    <Modal title="旅商人の店" wide foot={<><span class="purse">所持金 <b>{fmt(g.money)}</b></span><Btn onClick={() => { if (Shop.leaveShop(g)) commit(); }}>店を出る</Btn><Btn kind="gold" disabled={!item || item.sold || g.money < price} onClick={buy}>{!item ? '品を選べ' : g.money < price ? '金が足りない' : `${name}を買う`}</Btn></>}>
      <div class="stall" style={{ backgroundImage: `url("${sceneUrl('plain')}")` }}><img class="sprite" src={figureUrl('merchant', MERCHANT)} width={128} height={128} alt="" /><p class="speech" role="status">{say}</p></div>
      <h3 class="shelf">{SCHOOL[SCHOOL_OF[g.player]]}の札<small>{FACTIONS[g.player].name}の技</small></h3>
      <div class="wares">{s.cards.map((c, i) => <button key={i} {...ware('cards', i)}><CardFace card={CARDS[c.id]} />{tag(Shop.itemPrice(g, c), c.sold, c.sale)}</button>)}</div>
      <h3 class="shelf">無色の札<small>どの国でも使える、変わり種</small></h3>
      <div class="wares">{s.free.map((c, i) => <button key={i} {...ware('free', i)}><CardFace card={CARDS[c.id]} />{tag(Shop.itemPrice(g, c), c.sold, c.sale)}</button>)}</div>
      <h3 class="shelf">家宝と引き取り</h3>
      <div class="wares low">
        {s.relics.map((r, i) => <button key={r.id} {...ware('relics', i)}><RelicLine id={r.id} />{tag(Shop.itemPrice(g, r), r.sold)}</button>)}
        <button type="button" class="ware purge" disabled={!Shop.canRemove(g)} onClick={() => { sfx('click'); setPurge(true); }}><span class="relicline"><span class="cut" aria-hidden="true">✂</span><p><b>札の引き取り</b><br />束から札を1枚取り除く。頼むたびに高くなる</p></span>{tag(fee, s.removed)}</button>
      </div>
      <p class="note">召し抱えや俸禄にも金は要る。店の札は「1ターンに1枚まで」の数に入らない。{CONFIRMED.cardsPerTurn > 0 && G.perk(g, 'discountPct') > 0 && '割符のおかげで値引きされている。'}</p>
    </Modal>
  );
}
