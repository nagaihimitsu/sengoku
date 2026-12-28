import { ARRIVALS, EDGE, FORTS, LINEAGES, MUSTER, nextStage, STAGES, type StageDef } from '../../data/campaign';
import { PROVISIONAL as P } from '../../data/config';
import { CAPITAL_BONUS, FACTIONS, MAJORS } from '../../data/factions';
import { WARRIORS } from '../../data/warriors';
import * as G from '../../engine/strategy';
import type { GameState, MajorId } from '../../engine/types';
import { Btn, Crest, Head, Icon, Modal } from '../kit';
import { commit } from '../store';
import { Sprite } from '../warriors';

/** The stages are numbered like the volumes of an old chronicle. */
export const NUMERAL = ['', '壱', '弐', '参', '肆'];
/** How far the present stage has run, from 0 to 1; the last one never ends. */
const share = (g: GameState): number => { const now = G.stageOf(g), next = nextStage(g.progress); return next ? (g.progress - now.from) / (next.from - now.from) : 1; };

/** Always in sight above the map: the stage of the campaign and how far it has run. */
export function StageButton({ g, on, onOpen }: { g: GameState; on: boolean; onOpen: () => void }) {
  const now = G.stageOf(g), next = nextStage(g.progress);
  return (
    <button type="button" class={`stagebtn st${now.id} ${on ? 'on' : ''}`} aria-pressed={on} aria-label={`戦局 ${now.name}${next ? `、次の段階まで${next.from - g.progress}` : ''}`} onClick={onOpen}>
      <b>{NUMERAL[now.id]}</b><span>{now.name}<i class="run">{STAGES.map((x) => <u key={x.id}><s style={{ width: `${(x.id < now.id ? 1 : x.id > now.id ? 0 : share(g)) * 100}%` }} /></u>)}</i></span>
    </button>
  );
}
/** The soldiers a nation raises at a stage, each kind once. */
const kinds = (f: MajorId, id: StageDef['id']) => [...new Set([...MUSTER[f][id].soldiers, ...MUSTER[f][id].guard])].filter((x) => x !== 'ashigaru').slice(0, 3);
function Forces({ g, st }: { g: GameState; st: StageDef }) {
  const rivals = MAJORS.filter((f) => f !== g.player && !g.eliminated.includes(f));
  return (
    <div class="forces">
      {rivals.map((f) => <div key={f} style={{ '--c': FACTIONS[f].color, '--d': FACTIONS[f].dark }}><p><Crest f={f} size={22} /><b>{FACTIONS[f].name}</b></p>
        <span class="row3">{kinds(f, st.id).map((id) => <figure key={id}><Sprite id={id} size={54} flip /><figcaption>{WARRIORS[id].name}</figcaption></figure>)}</span></div>)}
      <div style={{ '--c': FACTIONS.neutral.color, '--d': FACTIONS.neutral.dark }}><p><Crest f="neutral" size={22} /><b>野の者</b></p>
        <span class="row3">{LINEAGES.filter((_, i) => i < 4).map((l) => <figure key={l.name}><Sprite id={l.forms[st.id - 1]} size={54} flip /><figcaption>{WARRIORS[l.forms[st.id - 1]].name}</figcaption></figure>)}</span></div>
    </div>
  );
}
/** Told once, when a stage begins. */
export function StageNews({ g }: { g: GameState }) {
  const st = G.stageOf(g), faces = MAJORS.filter((f) => f !== g.player && !g.eliminated.includes(f)).map((f) => kinds(f, st.id)[0]).filter(Boolean);
  return (
    <Modal title="戦局が動いた" wide kind={`news st${st.id}`} foot={<Btn kind="primary" snd="stamp" onClick={() => { G.seeStage(g); commit(); }}>心得た</Btn>}>
      <div class="stagehead"><b>{NUMERAL[st.id]}</b><h3>{st.name}</h3><p>{st.text}</p></div>
      {faces.length > 0 && <div class="row3 newfaces">{faces.map((id) => <figure key={id}><Sprite id={id} size={72} flip /><figcaption>{WARRIORS[id].name}</figcaption></figure>)}</div>}
      <ul class="signs">{st.signs.map((x) => <li key={x}>{x}</li>)}</ul>
      <p class="note">少しずつ入れ替わっていく。詳しくは、画面の上の「{st.name}」から。</p>
    </Modal>
  );
}
/** Where the campaign stands, what drives it and what is still to come. */
export function StageWindow({ g, onClose }: { g: GameState; onClose: () => void }) {
  const now = G.stageOf(g), next = nextStage(g.progress), rivals = MAJORS.filter((f) => f !== g.player && !g.eliminated.includes(f));
  return (
    <Modal title="戦局" wide page onClose={onClose}>
      <div class={`stagehead st${now.id}`}><b>{NUMERAL[now.id]}</b><h3>{now.name}</h3><p>{now.text}</p></div>
      <ol class="road4">{STAGES.map((x) => <li key={x.id} class={x.id === now.id ? 'here' : x.id < now.id ? 'past' : ''}><i>{NUMERAL[x.id]}</i><b>{x.name}</b><u><s style={{ width: `${(x.id < now.id ? 1 : x.id > now.id ? 0 : share(g)) * 100}%` }} /></u></li>)}</ol>
      <p class="until">{next ? <>「{next.name}」まで <b>あと{next.from - g.progress}</b></> : 'これより先の段階はない。'}</p>
      <p class="note">戦局は1ターンごとに1つ進み、四つの国の領地が合わせて増えるとさらに進む。どの国が滅びたかは関わらず、待っていても止まらない。段階が進むたび、<b>凶星</b>が城か名所に一つ落ちる。</p>
      <Head icon="skull">いま戦場にいる者</Head><Forces g={g} st={now} />
      <ul class="signs">{now.signs.map((x) => <li key={x}>{x}</li>)}</ul>
      <Head icon="swords">敵国の勢い</Head>
      <ul class="effects">
        <li><b>参陣する武将</b>1国につき{now.generals}人まで</li>
        <li><b>兵の補充</b>1国につき毎ターン{now.levy}人まで。人が尽きた国はさらに集める</li>
        <li><b>敵国の一手</b>空いた地に入ったあと、攻める、名将を登用する、兵を休めるのどれかを行う。休んだ国は次の戦で、最初の合だけ全員が防壁{P.restBlock}を持ち、次のターンには必ず攻めてくる</li>
        <li><b>自国への攻撃</b>守将のいる領地が攻められるのは、敵国すべてを合わせて、いまは1ターンに{G.siegesAllowed(g)}回まで。自国の領地が{P.landPerSiege}か所増えるごとに1回増える{now.respite > 0 && '。攻められた次のターンは攻めてこない'}。兵を休めた国の攻めは、この数に縛られない</li>
        <li><b>敵の守りの備え</b>攻めた時、守る者は防壁を持って戦を始める。城{FORTS.castle[now.id - 1]}、名所{FORTS.landmark[now.id - 1]}。ふつうの領地は無防備だが、日が経つと砦（{FORTS.circle[now.id - 1]}）が築かれていく</li>
        <li><b>敵の大名</b>本拠の大名の強さは、戦局が進んでも変わらない。変わるのは、敵国の本拠を落とした時だけ</li>
        {rivals.filter((f) => EDGE[f]).map((f) => <li key={f}><b>{FACTIONS[f].name}</b>天下の真ん中に大城を構える大国。ほかの国より兵が多く、Lvも{EDGE[f]!.level}高い。大名と側近も一段強い</li>)}
      </ul>
      <div class="lords">{rivals.map((f) => <figure key={f} style={{ '--c': FACTIONS[f].color, '--d': FACTIONS[f].dark }}><Sprite id={ARRIVALS[f][0]} size={72} /><figcaption><small>{FACTIONS[f].name}</small>{WARRIORS[ARRIVALS[f][0]].name}</figcaption></figure>)}</div>
      {next && <><Head icon="eye">「{next.name}」になると</Head><p class="note">{next.text}</p><ul class="signs dim">{next.signs.map((x) => <li key={x}>{x}</li>)}</ul></>}
    </Modal>
  );
}
/** What taking the seat of a rival brings for good. */
export function Spoils({ g }: { g: GameState }) {
  return (
    <ul class="spoils4">{MAJORS.filter((f) => f !== g.player).map((f) => { const got = G.taken(g).includes(f); return <li key={f} class={got ? 'got' : ''} style={{ '--c': FACTIONS[f].color, '--d': FACTIONS[f].dark }}><Crest f={f} size={26} /><p><b>{CAPITAL_BONUS[f].name}</b>{CAPITAL_BONUS[f].text}</p>{got ? <em><Icon n="seal" />獲得</em> : <em class="yet">未獲得</em>}</li>; })}</ul>
  );
}
