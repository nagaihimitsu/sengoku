import { useEffect } from 'preact/hooks';
import { CARDS } from '../data/cards';
import { ITEMS } from '../data/items';
import { RELICS } from '../data/relics';
import { WARRIORS } from '../data/warriors';
import { relicArtUrl } from './art';
import { CardFace } from './cards';
import { ItemIcon } from './items';
import { calm } from './settings';
import { sfx } from './sfx';
import { forget, gains, store, type Gain } from './store';
import { Face } from './warriors';

/** A new card, relic or follower is shown for a moment and then goes to where it belongs. Nothing has to be tapped. */
export function Gained() {
  const x = gains.list[0];
  return x ? <Show key={x.key} x={x} /> : null;
}
function Show({ x }: { x: Gain }) {
  useEffect(() => { sfx(x.kind === 'warrior' ? 'capture' : 'reward'); const t = setTimeout(() => forget(x.key), calm() ? 900 : 1250); return () => clearTimeout(t); }, []);
  return (
    <div class={`gained ${x.kind}`} role="status">
      <div class="prize">{x.kind === 'card' ? <CardFace card={CARDS[x.id]} /> : x.kind === 'relic' ? <><img src={relicArtUrl(RELICS[x.id])} width={96} height={96} alt="" /><b>{RELICS[x.id].name}</b></> : x.kind === 'item' ? <><ItemIcon id={x.id} size={104} /><b>{ITEMS[x.id].name}</b></> : <><Face id={x.id} f={store.game!.player} size={96} /><b>{WARRIORS[x.id].name}</b></>}</div>
      <p>{x.kind === 'card' ? '束に加わった' : x.kind === 'relic' ? '家宝を得た' : x.kind === 'item' ? '道具を得た' : '仲間に加わった'}</p>
    </div>
  );
}
