import { useState } from 'preact/hooks';
import { CARDS, SCHOOL_OF } from '../../data/cards';
import { FACTIONS } from '../../data/factions';
import { ITEMS } from '../../data/items';
import { RELICS } from '../../data/relics';
import { SCHOOL } from '../../data/text';
import * as Shop from '../../engine/shop';
import * as G from '../../engine/strategy';
import type { GameState, MajorId } from '../../engine/types';
import { figureUrl, MERCHANT, sceneUrl } from '../art';
import { CardFace } from '../cards';
import { ItemLine } from '../items';
import { Btn, Count, fmt, Head, Icon, Modal } from '../kit';
import { RelicLine } from '../relics';
import { sfx } from '../sfx';
import { commit, gained } from '../store';
import { useBelongings } from './belongings';
import { DeckPicker } from './story';

/** The travelling merchant. A ware is chosen with one touch and bought with the button below. */
export function ShopScreen({ g }: { g: GameState }) {
  const s = g.shop!, [sel, setSel] = useState<{ kind: Shop.Shelf; i: number } | null>(null), [rice, setRice] = useState<MajorId | null>(null), [say, setSay] = useState('「戦のあとは物入りでしょう。よい品を揃えておりますよ」');
  const bag = useBelongings(g), have = (id: string) => { const n = g.deck.filter((x) => x === id).length; return n > 0 && <small class="owned">束に{n}枚</small>; };
  const [purge, setPurge] = useState(false), [give, setGive] = useState<number | null>(null);
  const item = sel ? s[sel.kind][sel.i] : null, name = item && sel ? (sel.kind === 'relics' ? RELICS[item.id].name : sel.kind === 'items' ? ITEMS[item.id].name : CARDS[item.id].name) : '';
  const price = item ? Shop.itemPrice(g, item) : 0, fee = Shop.removalPrice(g), full = sel?.kind === 'items' && G.beltFull(g), bale = Shop.ricePrice(g), stores = Shop.riceToBuy(g);
  const buyRice = () => { if (rice && Shop.buyRice(g, rice)) { setSay(`「${FACTIONS[rice].name}へ行くはずの米、残らずお譲りしましょう。……ご武運を」`); setRice(null); sfx('stamp'); commit(); } };
  const buy = () => { if (item && sel && Shop.buy(g, sel.kind, sel.i)) { setSay(`「${name}、確かに。お目が高い」`); setSel(null); commit(); gained(sel.kind === 'relics' ? 'relic' : sel.kind === 'items' ? 'item' : 'card', item.id); } };
  const tag = (n: number, sold: boolean, sale = false) => <span class={`price ${sold ? 'sold' : g.money < n ? 'short' : ''}`}>{sold ? '売切' : <>{sale && <i>半値</i>}金{fmt(n)}</>}</span>;
  const ware = (kind: Shop.Shelf, i: number) => ({
    type: 'button' as const, disabled: s[kind][i].sold, 'aria-pressed': sel?.kind === kind && sel.i === i,
    class: `ware ${kind} ${s[kind][i].sold ? 'gone' : ''} ${sel?.kind === kind && sel.i === i ? 'on' : ''}`, onClick: () => { sfx('card'); setRice(null); setSel({ kind, i }); },
  });
  const purse = <span class="purse"><Icon n="gold" /><b><Count n={g.money} /></b></span>;
  if (purge) {
    return (<>
      <Modal key="purge" title="札を引き取ってもらう" wide onClose={() => setPurge(false)} foot={<>{purse}<Btn onClick={() => setPurge(false)}>戻る</Btn><Btn kind="danger" icon="cut" snd="shuffle" disabled={give === null || !Shop.canRemove(g)} onClick={() => { if (Shop.buyRemoval(g, give!)) { setSay('「確かにお預かりしました。身軽が一番でございます」'); setPurge(false); setGive(null); commit(); } }}>手放す<small class="nb">金{fmt(fee)}</small></Btn></>}>
        <p class="note">選んだ1枚を、束から永久に取り除く。</p><DeckPicker g={g} value={give} onPick={setGive} />
      </Modal>{bag.sheet}
    </>);
  }
  return (<>
    <Modal key="shop" title="旅商人の店" wide kind="market" foot={<>{purse}<Btn icon="exit" onClick={() => { if (Shop.leaveShop(g)) commit(); }}>店を出る</Btn>{rice ? <Btn kind="gold" snd="coin" disabled={g.money < bale} onClick={buyRice}>{g.money < bale ? '金が足りない' : '米を買い占める'}</Btn> : <Btn kind="gold" snd="coin" disabled={!item || item.sold || g.money < price || full} onClick={buy}>{!item ? '品を選べ' : full ? '道具が持ちきれない' : g.money < price ? '金が足りない' : `${name}を買う`}</Btn>}</>}>
      <div class="stall" style={{ backgroundImage: `url("${sceneUrl('plain')}")` }}><img class="sprite" src={figureUrl('merchant', MERCHANT)} width={128} height={128} alt="" /><p class="speech" role="status" key={say}>{say}</p></div>
      {bag.buttons}
      <Head icon="deck" note={`${FACTIONS[g.player].name}の技`}>{SCHOOL[SCHOOL_OF[g.player]]}の札</Head>
      <div class="wares">{s.cards.map((c, i) => <button key={i} {...ware('cards', i)}><CardFace card={CARDS[c.id]} />{have(c.id)}{tag(Shop.itemPrice(g, c), c.sold, c.sale)}</button>)}</div>
      <Head icon="deck" note="どの国でも使える、変わり種">無色の札</Head>
      <div class="wares">{s.free.map((c, i) => <button key={i} {...ware('free', i)}><CardFace card={CARDS[c.id]} />{have(c.id)}{tag(Shop.itemPrice(g, c), c.sold, c.sale)}</button>)}</div>
      <Head icon="bag" note={`戦の最中に使える・${g.items.length}/${G.itemSlots(g)}`}>道具</Head>
      <div class="wares low">{s.items.map((x, i) => <button key={i} {...ware('items', i)}><ItemLine id={x.id} />{tag(Shop.itemPrice(g, x), x.sold)}</button>)}</div>
      {G.beltFull(g) && <p class="note">道具はこれ以上持てない。「持ち物を見る」の道具から、要らない物を捨てられる。</p>}
      <Head icon="star">家宝と引き取り</Head>
      <div class="wares low">
        {s.relics.map((r, i) => <button key={r.id} {...ware('relics', i)}><RelicLine id={r.id} />{tag(Shop.itemPrice(g, r), r.sold)}</button>)}
        <button type="button" class="ware purge" disabled={!Shop.canRemove(g)} onClick={() => { sfx('open'); setPurge(true); }}><span class="relicline"><span class="cut" aria-hidden="true"><Icon n="cut" /></span><p><b>札の引き取り</b><span>束から札を1枚取り除く。頼むたびに高くなる</span></p></span>{tag(fee, s.removed)}</button>
      </div>
      {stores.length > 0 && <><Head icon="rice" note="支えの兵糧を崩す">米の買い占め</Head>
      <div class="wares low">{stores.map((f) => <button type="button" key={f} class={`ware bale ${rice === f ? 'on' : ''}`} aria-pressed={rice === f} onClick={() => { sfx('card'); setSel(null); setRice(f); }}><span class="relicline"><span class="sack" aria-hidden="true" style={{ '--c': FACTIONS[f].color, '--d': FACTIONS[f].dark }}><Icon n="rice" /></span><p><b>{FACTIONS[f].name}の米</b><span>大名の構えが一つ減り、傷がターンごとに全快しなくなる。その国が滅ぶまで続く</span></p></span>{tag(bale, false)}</button>)}</div></>}
      <p class="note">召し抱えや俸禄にも金は要る。店の札は「1ターンに1枚まで」の数に入らない。{G.perk(g, 'discountPct') > 0 && '割符のおかげで値引きされている。'}</p>
    </Modal>{bag.sheet}
  </>);
}
