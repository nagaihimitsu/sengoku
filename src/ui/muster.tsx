import { useState } from 'preact/hooks';
import { TERRITORIES } from '../data/territories';
import * as G from '../engine/strategy';
import type { GameState, WarriorState } from '../engine/types';
import type { IconName } from './icons';
import { Icon } from './kit';
import { SORTS, sortWarriors, type SortKey } from './order';
import { change, settings } from './settings';
import { sfx } from './sfx';

/** Whose hands are free and whose are not, and every list of warriors in the order the player wants. */
export const DUTY: Record<G.Duty, { name: string; icon: IconName; note: string }> = {
  ready: { name: '待機', icon: 'person', note: 'どの領地にも就いていない。出陣できるのは、待機中の者だけ' },
  hurt: { name: '療養', icon: 'heart', note: '傷が深い。待機しているが、癒えるまで休ませたい' },
  unpaid: { name: '出陣拒否', icon: 'gold', note: '俸禄が払われず、このターンは出陣しない。守備と内政なら就く' },
  defense: { name: '守備', icon: 'castle', note: '領地の守将。攻められると大将として戦い、隣の守りにも加勢できる' },
  admin: { name: '内政', icon: 'book', note: '領地を治めている。戦には出ないが、開発を進め、守りの備えを増やし、逸話に気づく' },
  field: { name: '出陣中', icon: 'swords', note: 'いま戦っている' },
  gone: { name: '不在', icon: 'skull', note: '討死、または国を離れた' },
};
/** Words, a sign and a colour together: which of them a player goes by does not matter. */
export function DutyTag({ g, w, place = true }: { g: GameState; w: WarriorState; place?: boolean }) {
  const k = G.dutyOf(g, w), d = DUTY[k];
  return <em class={`duty d-${k}`} title={d.note}><Icon n={w.status === 'held' ? 'hire' : d.icon} />{k === 'gone' ? (w.status === 'dead' ? '討死' : w.status === 'ronin' ? '流浪' : w.status === 'held' ? '加入待ち' : d.name) : d.name}{(k === 'defense' || k === 'admin') && place && <b>{TERRITORIES[w.territory!].name}</b>}{k === 'hurt' && place && <b>全快まで最長{G.turnsToHeal(w, g)}ターン</b>}</em>;
}

type Show = 'all' | 'free' | G.Role;
/** A list of warriors with its controls: how it is ordered (remembered on every screen) and which of them are shown. */
export function useMuster(g: GameState, list: WarriorState[], start: Show = 'all') {
  const [show, setShow] = useState<Show>(start), key = (settings.sort in SORTS ? settings.sort : 'power') as SortKey, [, redraw] = useState(0);
  const set = (s: Partial<typeof settings>) => { sfx('click'); change(s); redraw((n) => n + 1); };
  const is = (w: WarriorState, s: Show) => { const k = G.dutyOf(g, w); return s === 'all' || (s === 'free' ? k === 'ready' || k === 'hurt' || k === 'unpaid' : k === s); };
  const count = (s: Show) => list.filter((w) => is(w, s)).length, now: Show = count(show) ? show : 'all';
  const shown = sortWarriors(g, list.filter((w) => is(w, now)), key, settings.sortBack);
  const some = count('free') > 0 && count('free') < list.length;
  const bar = (
    <div class="sortbar">
      {some && <div class="shows">{([['all', '全員'], ['free', '役目なし'], ['defense', '守備'], ['admin', '内政']] as Array<[Show, string]>).filter(([s]) => s === 'all' || count(s)).map(([s, name]) => <button type="button" key={s} class={now === s ? 'on' : ''} aria-pressed={now === s} onClick={() => { sfx('click'); setShow(s); }}>{name}<b>{count(s)}</b></button>)}</div>}
      <label class="sorter"><span>並べ方</span><select value={key} onChange={(e) => set({ sort: (e.target as HTMLSelectElement).value })}>{Object.entries(SORTS).map(([k, s]) => <option key={k} value={k}>{s.name}</option>)}</select></label>
      <button type="button" class="turn" aria-label={settings.sortBack ? '逆順をやめる' : '逆順にする'} aria-pressed={settings.sortBack} title="逆順" onClick={() => set({ sortBack: !settings.sortBack })}><Icon n="up" class={settings.sortBack ? '' : 'down'} /></button>
    </div>
  );
  return { shown, bar };
}
