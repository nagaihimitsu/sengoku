import { useState } from 'preact/hooks';
import { FACTIONS, MAJORS } from '../../data/factions';
import { mustChoose } from '../../data/growth';
import { TERRITORIES } from '../../data/territories';
import { WARRIORS } from '../../data/warriors';
import * as G from '../../engine/strategy';
import type { FactionId, GameState } from '../../engine/types';
import { Btn, Crest, Modal, NARROW, Tabs, useMedia } from '../kit';
import { sfx } from '../sfx';
import { commit } from '../store';
import { WarriorDetail, WarriorRow } from '../warriors';
import { strongest } from './party';

/** All warriors of a nation. On narrow screens the list comes first and a warrior opens over it. */
export function Roster({ g, onClose }: { g: GameState; onClose: () => void }) {
  const [f, setF] = useState<FactionId>(g.player), [id, setId] = useState<string | null>(null), [place, setPlace] = useState(false), narrow = useMedia(NARROW);
  const list = Object.values(g.warriors).filter((w) => w.faction === f && (w.status !== 'dead' || G.isNamed(w.defId))).sort((a, b) => Number(!G.usable(a)) - Number(!G.usable(b)) || (f === g.player ? Number(mustChoose(b)) - Number(mustChoose(a)) : 0) || strongest(a, b));
  const w = list.find((x) => x.id === id) ?? (narrow ? undefined : list[0]);
  const own = w && w.faction === g.player && G.usable(w) && g.phase === 'player';
  const back = narrow && w ? () => { sfx('close'); setId(null); setPlace(false); } : undefined;
  const resting = list.filter((x) => G.usable(x) && !x.territory).length;
  return (
    <Modal title={back ? '武将' : '武将名鑑'} wide page onClose={onClose} sub={back ? <button type="button" class="btn sm" onClick={back}>一覧へ</button> : undefined}
      foot={own ? place ? <Btn onClick={() => setPlace(false)}>やめる</Btn> : <>{w.territory && <Btn onClick={() => { G.assign(g, w.id, null); commit(); }}>待機に戻す</Btn>}<Btn kind="primary" icon="land" onClick={() => setPlace(true)}>領地に配置する</Btn></> : undefined}>
      {!back && <Tabs items={([g.player, ...MAJORS.filter((m) => m !== g.player), 'neutral'] as FactionId[]).map((m) => [m, <><Crest f={m} size={20} />{FACTIONS[m].name}</>])} value={f} onPick={(m) => { setF(m); setId(null); setPlace(false); }} />}
      {!back && f === g.player && <p class="note">{list.filter(G.usable).length}人のうち、待機中は{resting}人。出陣できるのは待機中の者だけ。</p>}
      {!list.length ? <p>武将はいない。</p> : (
        <div class="split roster">
          {!back && <div class="wlist one">{list.map((x) => <WarriorRow key={x.id} w={x} on={x.id === w?.id} badge={x.status === 'dead' ? '討死' : x.status === 'ronin' ? '流浪' : ''} onClick={() => { setId(x.id); setPlace(false); }} />)}</div>}
          {w && <div key={w.id} class="onestage">{place && own ? <div class="places"><p class="note">配置先を選ぶ（すでに守将がいれば交代する）</p>{G.territoriesOf(g, g.player).map((t) => { const q = G.guardOf(g, t); return <Btn key={t} snd="stamp" disabled={q?.id === w.id} onClick={() => { G.assign(g, w.id, t); setPlace(false); commit(); }}>{TERRITORIES[t].name}<small>{q ? WARRIORS[q.defId].name : '空き'}</small></Btn>; })}</div> : <WarriorDetail w={w} />}</div>}
        </div>
      )}
    </Modal>
  );
}
