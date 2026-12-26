import { useState } from 'preact/hooks';
import { FACTIONS, MAJORS } from '../../data/factions';
import { mustChoose } from '../../data/growth';
import { TERRITORIES } from '../../data/territories';
import { WARRIORS } from '../../data/warriors';
import * as G from '../../engine/strategy';
import type { FactionId, GameState } from '../../engine/types';
import { Btn, Crest, Icon, Modal, NARROW, Tabs, useMedia } from '../kit';
import { DUTY, useMuster } from '../muster';
import { strongest } from '../order';
import { sfx } from '../sfx';
import { commit } from '../store';
import { WarriorDetail, WarriorRow } from '../warriors';

/** All warriors of a nation. On narrow screens the list comes first and a warrior opens over it. */
export function Roster({ g, first = null, onClose }: { g: GameState; /** opened at this warrior */ first?: string | null; onClose: () => void }) {
  const [f, setF] = useState<FactionId>(g.player), [id, setId] = useState<string | null>(first), [place, setPlace] = useState(false), narrow = useMedia(NARROW);
  const everyone = Object.values(g.warriors).filter((w) => w.faction === f && (w.status !== 'dead' || G.isNamed(w.defId))), own = f === g.player, { shown, bar } = useMuster(g, everyone);
  const list = own ? [...shown].sort((a, b) => Number(!G.usable(a)) - Number(!G.usable(b)) || Number(mustChoose(b)) - Number(mustChoose(a))) : [...everyone].sort((a, b) => Number(!G.usable(a)) - Number(!G.usable(b)) || strongest(a, b));
  const w = list.find((x) => x.id === id) ?? (narrow ? undefined : list[0]);
  const free = w && own && G.usable(w) && g.phase === 'player';
  const back = narrow && w ? () => { sfx('close'); setId(null); setPlace(false); } : undefined;
  const duties = (['ready', 'hurt', 'post'] as G.Duty[]).map((k) => [k, everyone.filter((x) => G.dutyOf(g, x) === k).length] as const);
  return (
    <Modal title={back ? '武将' : '武将名鑑'} wide page onClose={onClose} sub={back ? <button type="button" class="btn sm" onClick={back}>一覧へ</button> : undefined}
      foot={free ? place ? <Btn onClick={() => setPlace(false)}>やめる</Btn> : <>{w.territory && <Btn onClick={() => { G.assign(g, w.id, null); commit(); }}>待機に戻す</Btn>}<Btn kind="primary" icon="land" onClick={() => setPlace(true)}>領地に配置する</Btn></> : undefined}>
      {!back && <Tabs items={([g.player, ...MAJORS.filter((m) => m !== g.player), 'neutral'] as FactionId[]).map((m) => [m, <><Crest f={m} size={20} />{FACTIONS[m].name}</>])} value={f} onPick={(m) => { setF(m); setId(null); setPlace(false); }} />}
      {!back && own && <><div class="duties">{duties.map(([k, n]) => <span key={k} class={`duty d-${k} ${n ? '' : 'none'}`} title={DUTY[k].note}><Icon n={DUTY[k].icon} />{DUTY[k].name}<b>{n}</b></span>)}</div>{bar}</>}
      {!list.length ? <p>武将はいない。</p> : (
        <div class="split roster">
          {!back && <div class="wlist one">{list.map((x) => <WarriorRow key={x.id} w={x} on={x.id === w?.id} badge={x.status === 'dead' ? '討死' : x.status === 'ronin' ? '流浪' : ''} onClick={() => { setId(x.id); setPlace(false); }} />)}</div>}
          {w && <div key={w.id} class="onestage">{place && free ? <div class="places"><p class="note">配置先を選ぶ（すでに守将がいれば交代する）</p>{G.territoriesOf(g, g.player).map((t) => { const q = G.guardOf(g, t); return <Btn key={t} snd="stamp" disabled={q?.id === w.id} onClick={() => { G.assign(g, w.id, t); setPlace(false); commit(); }}>{TERRITORIES[t].name}<small>{q ? WARRIORS[q.defId].name : '空き'}</small></Btn>; })}</div> : <WarriorDetail w={w} />}</div>}
        </div>
      )}
    </Modal>
  );
}
