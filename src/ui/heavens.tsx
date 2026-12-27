import { AMBITIONS } from '../data/ambitions';
import { ARRIVALS } from '../data/campaign';
import { CONFIRMED, PROVISIONAL as P } from '../data/config';
import { FACTIONS, MAJORS } from '../data/factions';
import { TERRITORIES } from '../data/territories';
import { WARRIORS } from '../data/warriors';
import * as G from '../engine/strategy';
import type { GameState, MajorId } from '../engine/types';
import { Pips } from './acts';
import { Btn, Crest, Icon, Modal, shortName } from './kit';
import { commit } from './store';
import { Face, Sprite } from './warriors';

/** What the rival lords are after, and the stars of ill omen: what the player has to see of both, wherever it comes up. */

const lord = (f: MajorId) => WARRIORS[ARRIVALS[f][0]].name, tint = (f: MajorId) => ({ '--c': FACTIONS[f].color, '--d': FACTIONS[f].dark });
/** What it means when a lord has got there. */
const AFTER = `大名の構えが一つ増え、HPも${Math.round((P.ambitionBulk - 1) * 100)}%増える。自国が攻められることも増える。その代わり、本拠を落とせば天下の宝を${P.ambitionPicks}つ選べる`;
/** One lord: how far they have come, and with which places. */
function Aim({ g, f }: { g: GameState; f: MajorId }) {
  const a = G.ambitionOf(g, f);
  if (!a) return null;
  return (
    <li class={a.done ? 'done' : ''} style={tint(f)}>
      <Face id={ARRIVALS[f][0]} f={f} size={44} />
      <div><p><b>{shortName(lord(f))}「{a.def.name}」</b>{a.done ? <em>成就</em> : <Pips n={a.have} of={a.want} />}</p>
        <small>{a.def.aim}</small>
        {!a.done && a.places.length > 0 && <span class="aims">{a.places.map((x) => <i key={x.id} class={x.held ? 'held' : g.owner[x.id] === g.player ? 'ours' : ''}>{TERRITORIES[x.id].name}{x.held ? '：押さえた' : g.owner[x.id] === g.player ? '：自国' : ''}</i>)}</span>}</div>
    </li>
  );
}
export function Aims({ g }: { g: GameState }) {
  const rivals = MAJORS.filter((f) => f !== g.player && !g.eliminated.includes(f));
  return <><ul class="ambitions">{rivals.map((f) => <Aim key={f} g={g} f={f} />)}</ul>
    <p class="note">野望が成った大名は手ごわくなる。{AFTER}。成る前に狙いの地を自国が押さえれば、止められる。</p></>;
}
/** The stars that have fallen so far, burning ones first. */
export function Stars({ g }: { g: GameState }) {
  const l = [...g.stars].sort((a, b) => Number(!!a.out) - Number(!!b.out));
  return <><div class="starlist">{l.map((x) => <span key={x.site + x.turn} class={x.out ? 'out' : ''}><Icon n="omen" />{TERRITORIES[x.site].name}{x.out ? '：消した' : ''}</span>)}</div>
    <p class="note">{G.burning(g).length ? `天兵の居座る地を攻め落とすと、星は消える。残した星1つにつき、最後に降りてくる天魔の構えが一つ増え、HPも${Math.round(P.starBulk * 100)}%増える。` : '燃えている星はない。'}</p></>;
}
/** Beside a head on the map: a flag where a lord wants to be, a star where one has fallen. */
export function HeavenSigns({ g, t }: { g: GameState; t: string }) {
  if (G.starAt(g, t)) return <i class="starsign"><Icon n="omen" /></i>;
  const f = G.covetedBy(g, t)[0];
  return f ? <i class={`aimsign ${g.owner[t] === f ? 'held' : ''}`} style={tint(f)}><Icon n="flag" /></i> : null;
}
export const heavenWord = (g: GameState, t: string) => (G.starAt(g, t) ? ' 凶星' : G.covetedBy(g, t).map((f) => ` ${FACTIONS[f].name}の野望の地`).join(''));
/** One line in the panel of a place. */
export function HeavenNote({ g, t }: { g: GameState; t: string }) {
  if (G.starAt(g, t)) return <p class="heavennote star"><Icon n="omen" /><span>落とせば星が消え{G.dungeonSealed(g, t) ? '、奥の入口も開く' : 'る'}</span></p>;
  const f = G.covetedBy(g, t)[0];
  if (!f) return null;
  const a = G.ambitionOf(g, f)!, held = g.owner[t] === f;
  return <p class="heavennote" style={tint(f)}><Icon n="flag" /><span><b>{shortName(lord(f))}の野望 {a.have}/{a.want}</b>　{g.owner[t] === g.player ? '自国が止めている' : held ? '奪えば遠のく' : '押さえれば遠のく'}</span></p>;
}
/** Told once: a star has fallen, or a lord has got what they wanted. */
/** Before marching on the seat of the last rival: what comes right after it. */
export function LastSeat({ g, t }: { g: GameState; t: string }) {
  if (!G.lastSeat(g, t)) return null;
  const fit = G.heavenFit(g).length, stars = G.burning(g).length, need = CONFIRMED.partySize * 3;
  return <p class="heavennote star lastseat"><Icon n="omen" /><span><b>落とすと、すぐ総力戦になる。</b>三人ずつ三つの陣に、{need}人が要る。今は{G.roster(g, g.player).length}人、Lv{P.finaleLevel}以上でHPが{Math.round(P.finaleHp * 10)}割以上の者は<b class={fit < need ? 'bad' : 'good'}>{fit}人</b>。{stars > 0 && `凶星は${stars}つ残っている。`}</span></p>;
}
export function HeavenNews({ g, onLook }: { g: GameState; onLook: (t: string) => void }) {
  const x = g.news[0], ok = () => { G.seeNews(g); commit(); };
  if (x.kind === 'ambition') { const f = x.of, a = AMBITIONS[f]; return (
    <Modal title="野望が成った" wide kind="news aimnews" foot={<Btn kind="primary" snd="stamp" onClick={ok}>心得た</Btn>}>
      <div class="told" style={tint(f)}><Sprite id={ARRIVALS[f][0]} size={132} flip /><p><small><Crest f={f} size={22} />{FACTIONS[f].name}　{lord(f)}</small><b>「{a.name}」</b>{a.done}</p></div>
      <p class="note">{AFTER}。</p>
    </Modal>); }
  const t = x.of;
  return (
    <Modal title="凶星が落ちた" wide kind="news starnews" foot={<><Btn icon="eye" onClick={() => { ok(); onLook(t); }}>地図で見る</Btn><Btn kind="primary" snd="stamp" onClick={ok}>心得た</Btn></>}>
      <div class="told star"><Sprite id={WARRIORS[G.guardOf(g, t)?.defId ?? 'hoshimori'].id} size={132} flip /><p><small><Icon n="omen" />天の異変</small><b>{TERRITORIES[t].name}</b>夜空を裂いて星が落ち、天の兵が居座った。どの国の者も、近づこうとしない。</p></div>
      <ul class="signs"><li>攻め落とせば、星は消える</li>{G.dungeonSealed(g, t) && <li>この城の奥への入口が開く</li>}<li>残した星の数だけ、天魔が強くなる</li></ul>
    </Modal>
  );
}
