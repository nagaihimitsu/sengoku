import { useState } from 'preact/hooks';
import { RELICS } from '../data/relics';
import { describeLeader, describeRelic, RELIC_RARITY } from '../data/text';
import type { GameState } from '../engine/types';
import { relicArtUrl } from './art';
import { Belt, ItemList } from './items';
import { Head, Icon, Modal } from './kit';
import { sfx } from './sfx';

export function RelicIcon({ id, size = 40 }: { id: string; size?: number }) {
  return <span class={`relicon ${RELICS[id].rarity}`} style={{ '--s': `${size}px` }}><img src={relicArtUrl(RELICS[id])} alt="" draggable={false} /></span>;
}
export function RelicLine({ id }: { id: string }) {
  const r = RELICS[id];
  return <div class="relicline"><RelicIcon id={id} size={54} /><p><b>{r.name}</b><small class={`grade ${r.rarity}`}>{RELIC_RARITY[r.rarity]}</small><span>{describeRelic(r)}</span></p></div>;
}
/** Relics, consumable items and temporary omens, always in view on the map. Tap for their effects. */
export function RelicBar({ g }: { g: GameState }) {
  const [open, setOpen] = useState(false);
  const shown = g.relics.slice(-6), more = g.relics.length - shown.length;
  return (
    <>
      <button type="button" class="relicbar" aria-label={`家宝${g.relics.length}、道具${g.items.length}、前触れ${g.omens.length}`} onClick={() => { sfx('open'); setOpen(true); }}>
        {shown.map((id) => <RelicIcon key={id} id={id} size={34} />)}{more > 0 && <span class="more">他{more}</span>}
        <span class="carried"><Belt g={g} /></span>
        {g.omens.map((o, i) => <span key={i} class={`omenchip ${Object.values(o.mods).every((n) => n! > 0) ? 'good' : 'bad'}`}>{o.name}<b>{o.battles}</b></span>)}
      </button>
      {open && <Modal title="家宝と道具" onClose={() => setOpen(false)}><Head icon="bag">道具</Head><ItemList g={g} /><Head icon="star">家宝</Head><RelicList g={g} /></Modal>}
    </>
  );
}
export function RelicList({ g }: { g: GameState }) {
  return (
    <div class="reliclist">
      {g.relics.map((id) => <RelicLine key={id} id={id} />)}
      {g.omens.map((o, i) => <p key={i} class="omenline"><Icon n="aura" /><span><b>{o.name}</b>（あと{o.battles}戦）　{describeLeader({ mods: o.mods })}</span></p>)}
      {!g.relics.length && <p class="note">家宝はまだない。各地の逸話や旅商人から手に入る。</p>}
    </div>
  );
}
