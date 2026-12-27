import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { CONFIRMED } from '../../data/config';
import { FACTIONS, MAJORS } from '../../data/factions';
import { mustChoose } from '../../data/growth';
import { TERRITORIES } from '../../data/territories';
import { WARRIORS } from '../../data/warriors';
import * as G from '../../engine/strategy';
import type { FactionId, GameState } from '../../engine/types';
import { worksWord } from '../acts';
import { Btn, Crest, Icon, Modal, NARROW, Tabs, useMedia } from '../kit';
import { DUTY, useMuster } from '../muster';
import { strongest } from '../order';
import { Farewell } from '../parting';
import { sfx } from '../sfx';
import { commit } from '../store';
import { WarriorDetail, WarriorRow } from '../warriors';

/** All warriors of a nation. On narrow screens the list comes first and a warrior opens over it. */
export function Roster({ g, first = null, onClose }: { g: GameState; /** opened at this warrior */ first?: string | null; onClose: () => void }) {
  const [f, setF] = useState<FactionId>(g.player), [id, setId] = useState<string | null>(first), [place, setPlace] = useState<G.Role | 'part' | null>(null), narrow = useMedia(NARROW);
  const everyone = Object.values(g.warriors).filter((w) => w.faction === f && (w.status !== 'dead' || G.isNamed(w.defId))), own = f === g.player, { shown, bar } = useMuster(g, everyone);
  const list = own ? [...shown].sort((a, b) => Number(!G.usable(a)) - Number(!G.usable(b)) || Number(mustChoose(b)) - Number(mustChoose(a))) : [...everyone].sort((a, b) => Number(!G.usable(a)) - Number(!G.usable(b)) || strongest(a, b));
  const w = list.find((x) => x.id === id) ?? (narrow ? undefined : list[0]);
  // On a phone the list and the warrior share one page: a warrior opens at the top, and going back finds the list where it was left.
  const split = useRef<HTMLDivElement>(null), kept = useRef(0), alone = narrow && !!w, page = () => split.current?.parentElement;
  useLayoutEffect(() => { const p = page(); if (p && narrow) p.scrollTop = alone ? 0 : kept.current; }, [alone]);
  const free = w && own && G.usable(w) && g.phase === 'player', count = G.roster(g, g.player).length, part = () => { G.dismiss(g, w!.id); setPlace(null); setId(null); commit(); };
  const back = narrow && w ? () => { sfx('close'); setId(null); setPlace(null); } : undefined;
  const duties = (['ready', 'hurt', 'defense', 'admin'] as G.Duty[]).map((k) => [k, everyone.filter((x) => G.dutyOf(g, x) === k).length] as const);
  return (
    <Modal title={back ? '武将' : '武将名鑑'} wide page onClose={onClose} sub={back ? <>{free && !place && <Btn kind="sm" onClick={() => setPlace('part')}>暇を出す</Btn>}<button type="button" class="btn sm" onClick={back}>一覧へ</button></> : <span class={`headnote ${count >= CONFIRMED.maxWarriors ? 'full' : ''}`} title="召し抱えられる武将の数">{count}/{CONFIRMED.maxWarriors}人</span>}
      foot={free ? place ? <><Btn onClick={() => setPlace(null)}>やめる</Btn>{place === 'part' && <Btn kind="danger" snd="shuffle" onClick={part}>暇を出す</Btn>}</> : <>{!narrow && <Btn onClick={() => setPlace('part')}>暇を出す</Btn>}{w.territory && <Btn onClick={() => { G.assign(g, w.id, null); commit(); }}>待機へ</Btn>}<Btn kind="primary" icon={DUTY.defense.icon} onClick={() => setPlace('defense')}>守備へ</Btn><Btn kind="primary" icon={DUTY.admin.icon} onClick={() => setPlace('admin')}>内政へ</Btn></> : undefined}>
      {!back && <Tabs items={([g.player, ...MAJORS.filter((m) => m !== g.player), 'neutral'] as FactionId[]).map((m) => [m, <><Crest f={m} size={20} />{FACTIONS[m].name}</>])} value={f} onPick={(m) => { setF(m); setId(null); setPlace(null); }} />}
      {!back && own && <><div class="duties">{duties.map(([k, n]) => <span key={k} class={`duty d-${k} ${n ? '' : 'none'}`} title={DUTY[k].note}><Icon n={DUTY[k].icon} />{DUTY[k].name}<b>{n}</b></span>)}</div>{bar}</>}
      {!list.length ? <p>武将はいない。</p> : (
        <div class="split roster" ref={split}>
          {!back && <div class="wlist one">{list.map((x) => <WarriorRow key={x.id} w={x} on={x.id === w?.id} badge={x.status === 'dead' ? '討死' : x.status === 'ronin' ? '流浪' : ''} onClick={() => { kept.current = page()?.scrollTop ?? 0; setId(x.id); setPlace(null); }} />)}</div>}
          {w && <div key={w.id} class="onestage">{place === 'part' && free ? <Farewell g={g} w={w} /> : place && place !== 'part' && free ? <div class="places"><p class="note">{place === 'defense' ? '守備に就ける地を選ぶ（すでに守将がいれば交代する）。' : `内政を任せる地を選ぶ（1つの地に${CONFIRMED.adminSeats}人だけ。ほかの者が就いている地は、先にその者を外す）。ターンごとに開発が進む。`}HPは回復しない。</p>{G.territoriesOf(g, g.player).map((t) => { const q = G.guardOf(g, t); return <Btn key={t} snd="stamp" disabled={(w.territory === t && w.role === place) || (place === 'admin' && !G.canGovern(g, w, t))} onClick={() => { G.assign(g, w.id, t, place); setPlace(null); commit(); }}>{TERRITORIES[t].name}<small>{place === 'admin' ? (G.adminsOf(g, t).map((x) => WARRIORS[x.defId].name).join('、') || '空き') : q ? WARRIORS[q.defId].name : '空き'}</small>{place === 'admin' && <small class="dev">{worksWord(g, t)}</small>}</Btn>; })}</div> : <WarriorDetail w={w} />}</div>}
        </div>
      )}
    </Modal>
  );
}
