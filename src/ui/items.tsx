import { useState } from 'preact/hooks';
import { ITEMS } from '../data/items';
import { describeItem, ITEM_KIND, itemTerms, RELIC_RARITY } from '../data/text';
import * as B from '../engine/battle';
import * as G from '../engine/strategy';
import type { BattleState, GameState } from '../engine/types';
import { Peek } from './hand';
import { itemArtUrl } from './item-art';
import { Btn, Modal } from './kit';
import { sfx } from './sfx';
import { commit } from './store';

/** Without a size, the place it stands in decides. */
export function ItemIcon({ id, size }: { id: string; size?: number }) {
  return <span class={`itemicon ${ITEMS[id].rarity}`} style={size ? { '--s': `${size}px` } : undefined}><img src={itemArtUrl(ITEMS[id])} alt="" draggable={false} /></span>;
}
export function ItemLine({ id }: { id: string }) {
  const x = ITEMS[id];
  return <div class="relicline"><ItemIcon id={id} size={54} /><p><b>{x.name}</b><small class={`grade ${x.rarity}`}>{ITEM_KIND[x.kind]}・{RELIC_RARITY[x.rarity]}</small><span>{describeItem(x)}</span></p></div>;
}
/** What is carried, and the places still free. */
export function Belt({ g, size = 34 }: { g: GameState; size?: number }) {
  return <>{g.items.map((id, i) => <ItemIcon key={`${id}${i}`} id={id} size={size} />)}{Array.from({ length: Math.max(0, G.itemSlots(g) - g.items.length) }, (_, i) => <span key={`-${i}`} class="itemicon none" style={{ '--s': `${size}px` }} />)}</>;
}
/** The items carried, each with a button to leave it behind. Throwing something away takes a second touch. */
export function ItemList({ g }: { g: GameState }) {
  const [sure, setSure] = useState<number | null>(null);
  return (
    <div class="reliclist">
      {g.items.map((id, i) => <div key={`${id}${i}`} class="itemrow"><ItemLine id={id} />{sure === i ? <Btn kind="danger" snd="shuffle" onClick={() => { if (G.dropItem(g, i)) commit(); setSure(null); }}>本当に捨てる</Btn> : <Btn kind="sm" onClick={() => setSure(i)}>捨てる</Btn>}</div>)}
      <p class="note">道具は{G.itemSlots(g)}つまで持ち歩ける（今{g.items.length}つ）。戦の最中、自分の番ならいつでも使え、気力も霊力も要らない。使うとなくなる。旅商人、戦の戦利品、逸話、空き地の占領で手に入る。</p>
    </div>
  );
}
/** More items than places: one has to stay behind before anything else goes on. */
export function Overladen({ g }: { g: GameState }) {
  const [out, setOut] = useState<number | null>(null), more = g.items.length - G.itemSlots(g);
  return (
    <Modal title="道具が持ちきれない" kind="overladen" foot={<Btn kind="primary" disabled={out === null} snd="shuffle" onClick={() => { if (G.dropItem(g, out!)) commit(); setOut(null); }}>{out === null ? '置いていく物を選べ' : `${ITEMS[g.items[out]]?.name ?? ''}を置いていく`}</Btn>}>
      <p class="note">持ち歩ける道具は{G.itemSlots(g)}つまで。置いていく物をあと{more}つ選ぶ。</p>
      <div class="treasures">{g.items.map((id, i) => <button type="button" key={`${id}${i}`} class={`ware ${out === i ? 'on' : ''}`} aria-pressed={out === i} onClick={() => { sfx('click'); setOut(out === i ? null : i); }}><ItemLine id={id} /></button>)}</div>
    </Modal>
  );
}
/** The belt in battle: empty places stay visible, so it is clear how many more would fit. */
export function BattleBelt({ b, slots, chosen, busy, onPick }: { b: BattleState; slots: number; chosen: number | null; busy: boolean; onPick: (i: number) => void }) {
  return (
    <div class="belt" role="group" aria-label={`道具 ${b.items.length}/${slots}`} data-n={Math.max(slots, b.items.length)}>
      {b.items.map((id, i) => <button type="button" key={`${id}${i}`} class={`pouch ${chosen === i ? 'on' : ''} ${busy ? 'wait' : ''}`} data-item={id} aria-pressed={chosen === i} aria-label={`道具 ${ITEMS[id].name}　${describeItem(ITEMS[id])}`} title={`${ITEMS[id].name}：${describeItem(ITEMS[id])}`} onClick={() => onPick(i)}><ItemIcon id={id} /></button>)}
      {Array.from({ length: Math.max(0, slots - b.items.length) }, (_, i) => <span key={`-${i}`} class="pouch"><span class="itemicon none" /></span>)}
    </div>
  );
}
export function ItemPeek({ b, i, ...rest }: { b: BattleState; i: number; aim: string | null; busy: boolean; onUse: () => void; onClose: () => void }) {
  const id = b.items[i], x = ITEMS[id];
  return <Peek {...rest} away={B.needsTarget(x.effects) === 'ally' ? 'enemies' : 'allies'} school="item" name={x.name} note={`道具・${ITEM_KIND[x.kind]}`} head={<ItemIcon id={id} size={36} />} text={describeItem(x)} terms={itemTerms(x)} refusal={B.itemRefusal(b, id)} />;
}
