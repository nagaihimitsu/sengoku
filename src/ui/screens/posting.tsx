import { useState } from 'preact/hooks';
import { FACTIONS } from '../../data/factions';
import { TERRITORIES } from '../../data/territories';
import { WARRIORS } from '../../data/warriors';
import * as G from '../../engine/strategy';
import type { GameState } from '../../engine/types';
import { Btn, Head, Icon, Modal } from '../kit';
import { DUTY } from '../muster';
import { sfx } from '../sfx';
import { commit } from '../store';
import { Face } from '../warriors';

/** Everybody without a task gets one at a single touch. What is proposed is shown first, and any line can be struck out. */
export function AutoPost({ g, onClose, say }: { g: GameState; onClose: () => void; say: (t: string) => void }) {
  const [list] = useState(() => G.suggestPosts(g)), [off, setOff] = useState<string[]>([]), march = G.vanguardOf(g), take = list.filter((p) => !off.includes(p.id));
  const why = (p: G.Posting) => {
    if (p.role === 'admin') return G.unrestAt(g, p.tid) ? `平穏まで${G.calmIn(g, g.warriors[p.id], p.tid)}ターン${G.knowsLand(g, g.warriors[p.id], p.tid) ? '（元の国の者）' : ''}` : `収入${WARRIORS[g.warriors[p.id].defId].income}%・開発`;
    const beyond = [...new Set(TERRITORIES[p.tid].adjacent.map((a) => g.owner[a]).filter((f) => f !== g.player))].sort((a, b) => Number(a === 'neutral') - Number(b === 'neutral'));
    return p.tid === FACTIONS[g.player].capital ? '本拠' : `${FACTIONS[beyond[0] ?? 'neutral'].name}と隣り合う`;
  };
  const go = () => { const n = G.applyPosts(g, take); sfx('stamp'); commit(); say(`${n}人を配置した`); onClose(); };
  return (
    <Modal title="配置のおまかせ" wide onClose={onClose} foot={<><Btn onClick={onClose}>やめる</Btn><Btn kind="primary" icon="fan" disabled={!take.length} onClick={go}>{take.length}人を配置する</Btn></>}>
      <p class="note">前線に守備、奥と不穏の地に内政を割り振った。外したい行は、触れると外れる。{march.length > 0 && `出陣のために、${march.map((w) => WARRIORS[w.defId].name).join('、')}は待機に残す。`}</p>
      {!list.length && <p>いま動かしたほうがよい者はいない。</p>}
      {(['defense', 'admin'] as const).map((role) => { const rows = list.filter((p) => p.role === role); return rows.length > 0 && <div key={role}><Head icon={DUTY[role].icon} note={`${rows.length}人`}>{DUTY[role].name}</Head>
        <div class="postlist">{rows.map((p) => { const w = g.warriors[p.id], on = !off.includes(p.id); return (
          <button type="button" key={p.id} class={on ? 'on' : ''} aria-pressed={on} onClick={() => { sfx('click'); setOff(on ? [...off, p.id] : off.filter((x) => x !== p.id)); }}>
            <Face id={w.defId} f={g.player} size={40} /><span><b>{WARRIORS[w.defId].name}<i>→</i>{TERRITORIES[p.tid].name}</b><small>{why(p)}{p.from && `・${TERRITORIES[p.from].name}から移す`}</small></span><Icon n={on ? 'check' : 'gone'} />
          </button>); })}</div></div>; })}
    </Modal>
  );
}
