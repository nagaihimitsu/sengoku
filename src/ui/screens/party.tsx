import { useState } from 'preact/hooks';
import { CONFIRMED, PROVISIONAL as P } from '../../data/config';
import { FACTIONS } from '../../data/factions';
import { foeOf } from '../../data/foes';
import { traitsAt } from '../../data/growth';
import { TERRITORIES } from '../../data/territories';
import { describeLeader } from '../../data/text';
import { WARRIORS } from '../../data/warriors';
import { startSiteFight } from '../../engine/sites';
import * as G from '../../engine/strategy';
import type { FactionId, GameState, WarriorState } from '../../engine/types';
import { Neighbours, Pips, Walls, Works } from '../acts';
import { Mood } from '../holds';
import { Btn, Chip, Icon, Modal } from '../kit';
import { useMuster } from '../muster';
import { strongest } from '../order';
import { sfx } from '../sfx';
import { beginBattle, commit } from '../store';
import { HpBar, Sprite, WarriorRow } from '../warriors';
import { Lineup } from './territory';

/** Who governs a place. Up to a few can, so the window stays open; a touch sends someone there or back. */
export function GovernModal({ g, t, onClose }: { g: GameState; t: string; onClose: () => void }) {
  const now = G.adminsOf(g, t), full = now.length >= CONFIRMED.adminSeats, guard = G.guardOf(g, t), gain = now.reduce((n, w) => n + G.adminBlock(w), 0);
  const { shown, bar } = useMuster(g, G.roster(g, g.player), G.reserves(g, g.player).length ? 'free' : 'all');
  const restless = !!G.unrestAt(g, t), calm = (w: WarriorState) => (restless ? G.calmIn(g, w, t) : undefined), rest = shown.filter((w) => !now.includes(w));
  const list = [...now, ...(restless ? [...rest].sort((a, b) => calm(a)! - calm(b)!) : rest)];
  return (
    <Modal title={`${TERRITORIES[t].name}の内政`} onClose={onClose} foot={<Btn kind="primary" onClick={onClose}>閉じる</Btn>}>
      <p class="seats"><Pips n={now.length} of={CONFIRMED.adminSeats} /><b>{now.length}/{CONFIRMED.adminSeats}人</b><span>守りの備え <b class={gain ? 'good' : ''}>+{gain}</b></span></p>
      {full && <p class="note">内政を任せられるのは1つの地に{CONFIRMED.adminSeats}人だけ。替えるには、先に今の者に触れて外す。</p>}
      <p class="note">内政の者は、領地の収入に自分の倍率をかけ、ターンごとに開発を進め、守る三人の防壁を増やし、逸話に気づく。戦には出ず、出陣もできない。領地が落ちると、捕縛や討死のおそれがある。HPは回復しない。</p>
      {restless ? <><Mood g={g} t={t} /><p class="note">統治の才がある者ほど、早く平穏になる。{FACTIONS[g.unrest[t].from].name}から降った者なら半分で済む。早い順に並べている。</p></> : <Works g={g} t={t} />}
      {!guard && <p class="bad alarm"><Icon n="skull" /><span>この地には守将がいない。攻められると戦わずに落ちる。</span></p>}{bar}
      <div class="wlist one">{list.map((w) => { const on = now.includes(w); return <WarriorRow key={w.id} w={w} income={!restless} govern calm={on ? undefined : calm(w)} on={on} disabled={full && !on} badge={on ? '内政' : w.id === guard?.id ? '守将' : ''} onClick={() => { if (G.assign(g, w.id, on ? null : t, on ? 'defense' : 'admin')) { sfx('stamp'); commit(); } }} />; })}</div>
    </Modal>
  );
}
export function AssignModal({ g, t, onClose }: { g: GameState; t: string; onClose: () => void }) {
  const cur = G.guardOf(g, t), set = (id: string, tid: string | null) => { G.assign(g, id, tid); sfx('stamp'); commit(); onClose(); };
  const { shown, bar } = useMuster(g, G.roster(g, g.player), G.reserves(g, g.player).length ? 'free' : 'all');
  return (
    <Modal title={`${TERRITORIES[t].name}の守将`} onClose={onClose} foot={cur && <Btn onClick={() => set(cur.id, null)}>守将を外す</Btn>}>
      <p class="note">守備に就いた者は、攻められると必ず大将となり、隣の地の守りにも加勢できる。収入には影響しない。出陣はできない。ほかの地に就いている者を選ぶと、そこは空く。HPは回復しない。</p>{bar}
      <div class="wlist one">{shown.map((w) => <WarriorRow key={w.id} w={w} on={w.id === cur?.id} badge={w.id === cur?.id ? '現在' : ''} onClick={() => set(w.id, t)} />)}</div>
    </Modal>
  );
}
interface PartyProps {
  g: GameState; title: string; pool: WarriorState[]; size: number; /** fewer than `size` will do from this many on */ least?: number; fixed?: WarriorState; note?: string; boss?: boolean;
  foe?: { f: FactionId; guard: WarriorState | null }; intro?: string; foes?: string[]; /** what the button says once enough have been chosen */ go?: preact.ComponentChildren; /** laid between the chosen and the list */ extra?: preact.ComponentChildren; onGo: (ids: string[]) => void; onClose?: () => void; onRest?: () => void;
}
/** Who goes to battle. The enemy above, the own three below, everybody available underneath. */
export function PartyModal({ g, title, pool, size, least, fixed, note, foe, boss, intro, foes, go, extra, onGo, onClose, onRest }: PartyProps) {
  const need = Math.min(size, pool.length), enough = Math.min(need, least ?? need), { shown, bar } = useMuster(g, pool);
  const [ids, setIds] = useState<string[]>(() => [...pool].sort((a, b) => (fixed ? Number(G.hpShare(a) < P.deepWound) - Number(G.hpShare(b) < P.deepWound) : 0) || strongest(a, b)).slice(0, enough).map((w) => w.id));
  const picked = ids.map((id) => pool.find((w) => w.id === id)!).filter(Boolean), party = fixed ? [fixed, ...picked] : picked;
  const leader = party[0], hurt = party.filter((w) => G.hpShare(w) < P.deepWound);
  const toggle = (id: string) => setIds((o) => (o.includes(id) ? o.filter((x) => x !== id) : o.length < need ? [...o, id] : [...o.slice(0, -1), id]));
  const band = foe?.guard ? G.bandOf(foe.guard) : null;
  return (
    <Modal title={title} wide kind="muster" onClose={onClose} foot={<>{onClose && <Btn onClick={onClose}>やめる</Btn>}{onRest && <Btn icon="rest" onClick={onRest}>1ターン休む</Btn>}<Btn kind="danger" icon="swords" snd="drum" disabled={picked.length < enough} onClick={() => onGo(ids)}>{picked.length >= enough ? go ?? '戦を始める' : `あと${enough - picked.length}人`}</Btn></>}>
      {boss && <div class="omen"><Sprite id="tenma" size={144} /><p>諸国を平らげ、天下は統一された。<br />その時、天が裂け、異形の神が舞い降りる。<br /><b>天魔アマツカミを討て。</b></p></div>}
      {intro && <p class="story">{intro}</p>}
      <div class="ranks">
        <div class="col">
          {foes && <div class="versus">{foe?.guard && <p class="foe"><Chip f={foe.f} /><HpBar w={foe.guard} /></p>}<Lineup ids={foes} name={band?.name} tip={band?.tip || foeOf(foes[0]).tip} lead={foe?.guard ? describeLeader(WARRIORS[foe.guard.defId].leaderSkill, 'enemy') : undefined} head={foe?.guard ? { f: foe.f, level: foe.guard.level } : undefined} /></div>}
          {!foes && foe?.guard && <div class="versus"><p class="foe"><Chip f={foe.f} /><HpBar w={foe.guard} /></p><Lineup ids={[foe.guard.defId]} tip={foeOf(foe.guard.defId).tip} lead={describeLeader(WARRIORS[foe.guard.defId].leaderSkill, 'enemy')} head={{ f: foe.f, level: foe.guard.level }} /></div>}
          {leader && <ul class="partyskills"><li class="lead"><i>大将技</i><b>{WARRIORS[leader.defId].leaderSkill.name}</b>{describeLeader(WARRIORS[leader.defId].leaderSkill)}</li>
            {party.flatMap((w) => traitsAt(w.defId, w.level, w.path).map((t) => <li key={w.id + t.name}><i>特性</i><b>{t.name}</b>{describeLeader(t)}</li>))}</ul>}
        </div>
        <div class="col">
          <div class="slots">
            {Array.from({ length: CONFIRMED.partySize }, (_, i) => {
              const w = party[i];
              return <button type="button" key={w?.id ?? i} class={`slot ${i === 0 ? 'leader' : ''} ${w ? '' : 'vacant'}`} disabled={!w || i === 0 || !!fixed} onClick={() => { sfx('stamp'); setIds([w.id, ...ids.filter((x) => x !== w.id)]); }}>
                <i>{i === 0 ? '大将' : w && !fixed ? '大将にする' : '供'}</i><Sprite id={w ? w.defId : 'ashigaru'} size={84} /><b>{w ? WARRIORS[w.defId].name : i >= enough + (fixed ? 1 : 0) ? '足軽（補充）' : '未選択'}</b>{w && <><HpBar w={w} /><small>Lv{w.level}</small></>}</button>;
            })}
          </div>
          {hurt.length > 0 && <p class="bad alarm"><Icon n="skull" /><span>深手を負っている：{hurt.map((w) => WARRIORS[w.defId].name).join('、')}。このまま戦うと、力尽きて討死するおそれがある。</span></p>}
          {extra}{note && <p class="note">{note}</p>}{pool.length > 0 && bar}
          <div class="wlist">{shown.map((w) => <WarriorRow key={w.id} w={w} on={ids.includes(w.id)} badge={!fixed && ids[0] === w.id ? '大将' : ids.includes(w.id) ? '選択' : ''} onClick={() => toggle(w.id)} />)}</div>
        </div>
      </div>
    </Modal>
  );
}
/** Only those stationed right beside a place can reach it in time; the guard of the place leads. */
export function Defense({ g }: { g: GameState }) {
  const p = g.pending!, t = p.territory, guard = G.guardOf(g, t)!, help = G.reinforcements(g, t), due = G.reinforcementsDue(g, t), admins = G.adminsOf(g, t);
  return <PartyModal g={g} title={`${TERRITORIES[t].name}を守れ！`} fixed={guard} size={CONFIRMED.partySize - 1} least={due} pool={help} foe={{ f: p.attacker, guard: g.warriors[p.party[0]] }} go="守りの戦を始める" onGo={(ids) => beginBattle(G.startDefense(g, ids))}
    extra={<div class="adj"><Walls g={g} t={t} /><small>{TERRITORIES[t].name}の隣　加勢できるのは、ここで守備に就いている者だけ</small><Neighbours g={g} t={t} /></div>}
    note={`${FACTIONS[p.attacker].name}が攻めてきた。守将${WARRIORS[guard.defId].name}が必ず大将となる。${help.length ? `隣から駆けつける者を${CONFIRMED.partySize - 1}人まで選べ。` : '隣に守将がいないため、誰も駆けつけられない。'}${help.length < CONFIRMED.partySize - 1 || due < Math.min(help.length, CONFIRMED.partySize - 1) ? '足りない分は足軽が補う。' : ''}${admins.length ? `内政の${admins.map((w) => WARRIORS[w.defId].name).join('と')}は戦わない。敗れると、捕縛や討死のおそれがある。` : ''}`} />;
}
export function SiteFight({ g }: { g: GameState }) {
  const e = g.event!, x = e.todo[0], lead = G.tellerOf(g, e.site)!;
  if (x?.t !== 'fight') return null;
  return <PartyModal g={g} title={`${TERRITORIES[e.site].name}の変事`} fixed={lead} size={CONFIRMED.partySize - 1} intro={e.text} foes={x.foes} note="逸話に気づいた者が大将となる。加勢する2人を選べ。負けても領地は失わない。"
    pool={G.helpersAt(g, lead)} onGo={(ids) => beginBattle(startSiteFight(g, ids))} />;
}
