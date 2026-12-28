import { useState } from 'preact/hooks';
import { RELICS } from '../data/relics';
import { describeLeader, describeRelic, RELIC_RARITY } from '../data/text';
import type { GameState } from '../engine/types';
import { relicArtUrl } from './art';
import { Belt, ItemList } from './items';
import { Head, Icon, Modal, PHONE, useMedia } from './kit';
import { change, settings } from './settings';
import { sfx } from './sfx';

export function RelicIcon({ id, size = 40 }: { id: string; size?: number }) {
  return <span class={`relicon ${RELICS[id].rarity}`} style={{ '--s': `${size}px` }}><img src={relicArtUrl(RELICS[id])} alt="" draggable={false} /></span>;
}
export function RelicLine({ id }: { id: string }) {
  const r = RELICS[id];
  return <div class="relicline"><RelicIcon id={id} size={54} /><p><b>{r.name}</b><small class={`grade ${r.rarity}`}>{RELIC_RARITY[r.rarity]}</small><span>{describeRelic(r)}</span></p></div>;
}
/**
 * Relics, consumable items and temporary omens on the map. On a phone they would lie over the land, so there they are one small button with
 * the newest relic and how much there is of each; it opens the strip, and whether the strip is open is remembered. A touch on the strip
 * tells what everything does.
 */
export function RelicBar({ g }: { g: GameState }) {
  const [look, setLook] = useState(false), [, redraw] = useState(0), phone = useMedia(PHONE), open = settings.band ?? !phone;
  const shown = g.relics.slice(-6), more = g.relics.length - shown.length, all = `家宝${g.relics.length}、道具${g.items.length}、前触れ${g.omens.length}`;
  const turn = (band: boolean) => { sfx(band ? 'open' : 'close'); change({ band }); redraw((n) => n + 1); };
  return (
    <><div class="relicbar">
      {!open ? <button type="button" class="band shut" aria-label={`${all}　並べて見る`} aria-expanded={false} onClick={() => turn(true)}>
        {g.relics.length > 0 && <span><RelicIcon id={g.relics.at(-1)!} size={28} /><b>{g.relics.length}</b></span>}<span><Icon n="bag" /><b>{g.items.length}</b></span>{g.omens.length > 0 && <span><Icon n="aura" /><b>{g.omens.length}</b></span>}
      </button> : <>
        <button type="button" class="band" aria-label={`${all}　働きを見る`} onClick={() => { sfx('open'); setLook(true); }}>
          {shown.map((id) => <RelicIcon key={id} id={id} size={34} />)}{more > 0 && <span class="rest">他{more}</span>}
          <span class="carried"><Belt g={g} /></span>
          {g.omens.map((o, i) => <span key={i} class={`omenchip ${Object.values(o.mods).every((n) => n! > 0) ? 'good' : 'bad'}`}>{o.name}<b>{o.battles}</b></span>)}
        </button>
        <button type="button" class="foldup" aria-label="家宝と道具の帯をたたむ" aria-expanded onClick={() => turn(false)}><i class="more" /></button></>}
    </div>
    {look && <Modal title="家宝と道具" onClose={() => setLook(false)}><Head icon="bag">道具</Head><ItemList g={g} /><Head icon="star">家宝</Head><RelicList g={g} /></Modal>}</>
  );
}
const Omens = ({ g }: { g: GameState }) => <>{g.omens.map((o, i) => <p key={i} class="omenline"><Icon n="aura" /><span><b>{o.name}</b>（あと{o.battles}戦）　{describeLeader({ mods: o.mods })}</span></p>)}</>;
export function RelicList({ g }: { g: GameState }) {
  return (
    <div class="reliclist">
      {g.relics.map((id) => <RelicLine key={id} id={id} />)}<Omens g={g} />
      {!g.relics.length && <p class="note">家宝はまだない。各地の逸話や旅商人から手に入る。</p>}
    </div>
  );
}
/** The same in little room: only the pictures, and what the touched one does. */
export function RelicRow({ g }: { g: GameState }) {
  const [at, setAt] = useState<string | null>(null);
  return (
    <div class="reliclist">
      <div class="relicrow">{g.relics.map((id) => <button type="button" key={id} class={at === id ? 'on' : ''} aria-pressed={at === id} aria-label={RELICS[id].name} title={RELICS[id].name} onClick={() => { sfx('click'); setAt(at === id ? null : id); }}><RelicIcon id={id} size={40} /></button>)}</div>
      {at ? <RelicLine id={at} /> : g.relics.length > 0 && <p class="note">絵に触れると、働きが出る。</p>}<Omens g={g} />
    </div>
  );
}
