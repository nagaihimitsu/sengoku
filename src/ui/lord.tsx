import { ARRIVALS } from '../data/campaign';
import { FACTIONS } from '../data/factions';
import { foeOf } from '../data/foes';
import { WARRIORS } from '../data/warriors';
import * as G from '../engine/strategy';
import type { GameState } from '../engine/types';
import { Icon, shortName } from './kit';

/**
 * The lord at the seat of a rival nation: how much is left of them after the attempts so far. The bar is cut where they change to another
 * form, so that it shows at a glance which of these are behind the player for good.
 */
export function LordNote({ g, t, lost, brief }: { g: GameState; t: string; /** told right after an attempt that failed */ lost?: boolean; /** one short line */ brief?: boolean }) {
  const f = G.seatOf(g, t), w = f && G.lordAt(g, t);
  if (!f || !w) return null;
  const cuts = (foeOf(ARRIVALS[f][0]).phases ?? []).slice(0, G.formsOf(g, f)).map((p) => p.at), left = G.lordLeft(g, t), broken = cuts.filter((at) => left <= at).length;
  return (
    <div class={`lordnote ${left < 100 ? 'hurt' : ''}`} style={{ '--c': FACTIONS[f].color }}>
      <p><b>{shortName(WARRIORS[w.defId].name)}の残りHP</b><strong>{left}%</strong><span class="lordbar" role="img" aria-label={`形相${cuts.length + 1}つのうち${broken}つを破った`}><i style={{ width: `${left}%` }} />{cuts.map((at) => <u key={at} class={left <= at ? 'past' : ''} style={{ left: `${at}%` }} />)}</span></p>
      <small>{lost ? <><Icon n="swords" />大名に与えた傷は癒えない。{broken > 0 && `形相も${broken}つ破った。`}次は、続きから挑める。</>
        : left < 100 ? '与えた傷は癒えない。続きから挑める'
        : brief ? '敗れても、与えた傷は癒えずに残る'
        : '大名は初めから手ごわい。敗れても、与えた傷は癒えずに残る。領地を広げ、札と家宝と人をそろえるほど楽になる。'}</small>
    </div>
  );
}
