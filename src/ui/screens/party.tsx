import { useState } from 'preact/hooks';
import { CONFIRMED } from '../../data/config';
import { FACTIONS } from '../../data/factions';
import { foeOf } from '../../data/foes';
import { traitsAt } from '../../data/growth';
import { TERRITORIES } from '../../data/territories';
import { describeLeader } from '../../data/text';
import { WARRIORS } from '../../data/warriors';
import { startSiteFight } from '../../engine/sites';
import * as G from '../../engine/strategy';
import type { FactionId, GameState, WarriorState } from '../../engine/types';
import { Btn, Chip, Icon, Modal } from '../kit';
import { sfx } from '../sfx';
import { beginBattle, commit } from '../store';
import { HpBar, Sprite, WarriorRow } from '../warriors';
import { Lineup } from './territory';

const seed = (w: WarriorState) => ({ warriorId: null, defId: w.defId, level: w.level, hp: w.hp });
export const strongest = (a: WarriorState, b: WarriorState) => G.unitPower(seed(b)) - G.unitPower(seed(a));
const DEEP = 0.4; // below this share of HP the party screen warns

export function AssignModal({ g, t, onClose }: { g: GameState; t: string; onClose: () => void }) {
  const cur = G.guardOf(g, t), set = (id: string, tid: string | null) => { G.assign(g, id, tid); sfx('stamp'); commit(); onClose(); };
  const list = G.roster(g, g.player).sort((a, b) => Number(!!a.territory) - Number(!!b.territory) || strongest(a, b));
  return (
    <Modal title={`${TERRITORIES[t].name}の守将`} onClose={onClose} foot={cur && <Btn onClick={() => set(cur.id, null)}>守将を外す</Btn>}>
      <p class="note">守将は収入を左右し、攻められると大将として戦う。配置中は出陣できない。</p>
      <div class="wlist one">{list.map((w) => <WarriorRow key={w.id} w={w} income on={w.id === cur?.id} badge={w.id === cur?.id ? '現在' : ''} onClick={() => set(w.id, t)} />)}</div>
    </Modal>
  );
}
interface PartyProps {
  title: string; pool: WarriorState[]; size: number; fixed?: WarriorState; note?: string; boss?: boolean;
  foe?: { f: FactionId; guard: WarriorState | null }; intro?: string; foes?: string[]; onGo: (ids: string[]) => void; onClose?: () => void; onRest?: () => void;
}
/** Who goes to battle. The enemy above, the own three below, everybody available underneath. */
export function PartyModal({ title, pool, size, fixed, note, foe, boss, intro, foes, onGo, onClose, onRest }: PartyProps) {
  const need = Math.min(size, pool.length), sorted = [...pool].sort(strongest);
  const [ids, setIds] = useState<string[]>(() => sorted.slice(0, need).map((w) => w.id));
  const picked = ids.map((id) => pool.find((w) => w.id === id)!).filter(Boolean), party = fixed ? [fixed, ...picked] : picked;
  const leader = party[0], hurt = party.filter((w) => G.hpShare(w) < DEEP);
  const toggle = (id: string) => setIds((o) => (o.includes(id) ? o.filter((x) => x !== id) : o.length < need ? [...o, id] : [...o.slice(0, -1), id]));
  const band = foe?.guard ? G.bandOf(foe.guard) : null;
  return (
    <Modal title={title} wide kind="muster" onClose={onClose} foot={<>{onClose && <Btn onClick={onClose}>やめる</Btn>}{onRest && <Btn icon="rest" onClick={onRest}>1ターン休む</Btn>}<Btn kind="danger" icon="swords" snd="drum" disabled={picked.length !== need} onClick={() => onGo(ids)}>{picked.length === need ? '戦を始める' : `あと${need - picked.length}人`}</Btn></>}>
      {boss && <div class="omen"><Sprite id="tenma" size={144} /><p>二つの国を平らげ、天下は統一された。<br />その時、天が裂け、異形の神が舞い降りる。<br /><b>天魔アマツカミを討て。</b></p></div>}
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
                <i>{i === 0 ? '大将' : w && !fixed ? '大将にする' : '供'}</i><Sprite id={w ? w.defId : 'ashigaru'} size={84} /><b>{w ? WARRIORS[w.defId].name : i >= need + (fixed ? 1 : 0) ? '足軽（補充）' : '未選択'}</b>{w && <><HpBar w={w} /><small>Lv{w.level}</small></>}</button>;
            })}
          </div>
          {hurt.length > 0 && <p class="bad alarm"><Icon n="skull" /><span>深手を負っている：{hurt.map((w) => WARRIORS[w.defId].name).join('、')}。このまま戦うと、力尽きて討死するおそれがある。</span></p>}
          {note && <p class="note">{note}</p>}
          <div class="wlist">{sorted.map((w) => <WarriorRow key={w.id} w={w} on={ids.includes(w.id)} badge={!fixed && ids[0] === w.id ? '大将' : ids.includes(w.id) ? '選択' : ''} onClick={() => toggle(w.id)} />)}</div>
        </div>
      </div>
    </Modal>
  );
}
export function Defense({ g }: { g: GameState }) {
  const p = g.pending!, guard = G.guardOf(g, p.territory)!;
  return <PartyModal title={`${TERRITORIES[p.territory].name}を守れ！`} fixed={guard} size={CONFIRMED.partySize - 1} foe={{ f: p.attacker, guard: g.warriors[p.party[0]] }} note={`${FACTIONS[p.attacker].name}が攻めてきた。守将が大将となる。加勢する2人を選べ。他の領地の守将も駆けつけられる。`}
    pool={G.roster(g, g.player).filter((w) => w.id !== guard.id)} onGo={(ids) => beginBattle(G.startDefense(g, ids))} />;
}
export function SiteFight({ g }: { g: GameState }) {
  const e = g.event!, x = e.todo[0], guard = G.guardOf(g, e.site)!;
  if (x?.t !== 'fight') return null;
  return <PartyModal title={`${TERRITORIES[e.site].name}の変事`} fixed={guard} size={CONFIRMED.partySize - 1} intro={e.text} foes={x.foes} note="この地の守将が大将となる。加勢する2人を選べ。負けても領地は失わない。"
    pool={G.roster(g, g.player).filter((w) => w.id !== guard.id)} onGo={(ids) => beginBattle(startSiteFight(g, ids))} />;
}
