import { useState } from 'preact/hooks';
import { CONFIRMED, PROVISIONAL as P } from '../../data/config';
import { RANKS } from '../../data/finale';
import { foeOf } from '../../data/foes';
import { TERRITORIES, TERRITORY_IDS } from '../../data/territories';
import { WARRIORS } from '../../data/warriors';
import * as G from '../../engine/strategy';
import type { GameState } from '../../engine/types';
import { Btn, Head, Icon, Modal, shortName, Tabs } from '../kit';
import { useMuster } from '../muster';
import { sfx } from '../sfx';
import { beginBattle, commit } from '../store';
import { HpBar, Sprite, WarriorRow } from '../warriors';

/**
 * The last battle: three parties for three battles. First everybody is given a place, then the battles follow one another; between them the
 * window stays where it is, and the campaign is saved. It can be put aside to look at the map or to hire somebody.
 */
const KANJI = ['一', '二', '三'];
export function Finale({ g, onAside }: { g: GameState; onAside: () => void }) {
  return g.finale!.teams ? <March g={g} /> : <Muster g={g} onAside={onAside} />;
}
/** The last rival is gone: whether the lord of the heavens is called now, or the rest of the country is united first. Asked once, and again whenever the player calls. */
export function Summons({ g, onClose }: { g: GameState; onClose: () => void }) {
  const first = g.phase === 'bossSelect', left = TERRITORY_IDS.length - G.territoriesOf(g, g.player).length, fit = G.heavenFit(g).length, need = CONFIRMED.partySize * RANKS.length, stars = G.burning(g);
  const go = () => { sfx('drum'); G.openFinale(g); commit(); onClose(); };
  const later = <Btn icon="land" onClick={() => { if (first) G.uniteFirst(g); commit(); onClose(); }}>{first ? '残る地を平らげる' : 'まだ挑まない'}</Btn>;
  return (
    <Modal title={first ? '三国、ここに滅ぶ' : '天魔に挑む'} wide kind="news summons" onClose={first ? undefined : onClose} foot={<>{(left > 0 || !first) && later}<Btn kind="danger" icon="swords" snd="drum" onClick={go}>天魔に挑む</Btn></>}>
      <p class="story">{first ? '争う国は、もうない。だが空の高みで、何かがこちらを見下ろしている。' : '空の高みに、天魔アマツカミがいる。'}</p>
      <ul class="signs">
        <li class={fit < need ? '' : 'calm'}>天魔とは、{CONFIRMED.partySize}人ずつ三つの陣で戦う。Lv{P.finaleLevel}以上でHPが{Math.round(P.finaleHp * 10)}割以上の者は、今<b class={fit < need ? 'bad' : 'good'}>{fit}/{need}人</b></li>
        <li class={stars.length ? '' : 'calm'}>{stars.length ? <>燃えている凶星が<b class="bad">{stars.length}つ</b>ある（{stars.map((x) => TERRITORIES[x.site].name).join('、')}）。その数だけ、天魔は強くなる</> : '凶星は一つも燃えていない。天魔は最も弱い姿で降りてくる'}</li>
        <li class="calm">{left ? <>まだ<b>{left}か所</b>が、誰にも従っていない。急ぐ理由はない。すべて平らげて、天下統一を果たしてから挑んでもよい</> : `${TERRITORY_IDS.length}の地のすべてが、一つになっている`}</li>
      </ul>
      <p class="note">挑むと、もう地図の戦には戻れない。</p>
    </Modal>
  );
}
/** The three battles from first to last: who waits there, and how it went. */
function Road({ g }: { g: GameState }) {
  const f = g.finale!, forms = G.heavenForms(g);
  return (
    <ol class="ranks3">{RANKS.map((r, i) => {
      const won = i < 2 && f.beaten[i], lost = f.joined.some((x) => x.defId === r.foes[0]), now = !!f.teams && f.at === i, extra = i === 2 ? f.joined : [];
      return (
        <li key={r.name} class={`${won ? 'won' : ''} ${lost ? 'lost' : ''} ${now ? 'due' : ''}`}>
          <p><b>{r.name}</b>{won ? <em>破った</em> : lost ? <em class="bad">敗れた</em> : now ? <em class="go">次の戦</em> : null}</p>
          <span class="foes3">{[...r.foes, ...extra.map((x) => x.defId)].map((id, k) => <Sprite key={k} id={id} size={k ? 40 : 62} flip />)}</span>
          <small>{WARRIORS[r.foes[0]].name}　Lv{r.level}{i === 2 && <><br />形相 {forms + 1}つ{G.burning(g).length > 0 && `（凶星${G.burning(g).length}）`}{extra.length > 0 && `・控え${extra.length}人`}</>}</small>
        </li>);
    })}</ol>
  );
}
function Muster({ g, onAside }: { g: GameState; onAside: () => void }) {
  const f = g.finale!, open = G.openRanks(g), [teams, setTeams] = useState<string[][]>(() => G.suggestTeams(g)), [at, setAt] = useState(2), [rest, setRest] = useState(false);
  const pool = G.roster(g, g.player), { shown, bar } = useMuster(g, pool), alive = new Set(pool.map((w) => w.id)), of = (i: number) => teams[i].filter((id) => alive.has(id));
  const inTeam = (id: string) => teams.findIndex((t) => t.includes(id)), full = of(at).length >= CONFIRMED.partySize;
  const toggle = (id: string) => setTeams((o) => { const was = o.findIndex((t) => t.includes(id)), out = o.map((t) => t.filter((x) => x !== id && alive.has(x))); if (was !== at) { if (out[at].length >= CONFIRMED.partySize) out[at].pop(); out[at].push(id); } return out; });
  const lead = (i: number, id: string) => setTeams((o) => o.map((t, k) => (k === i ? [id, ...t.filter((x) => x !== id)] : t)));
  const hurt = open.flatMap(of).filter((id) => G.hpShare(g.warriors[id]) < P.deepWound), doomed = G.doomed(g), seat = doomed.length >= G.territoriesOf(g, g.player).length, short = open.some((i) => of(i).length < CONFIRMED.partySize), names = doomed.slice(0, 3).map((t) => TERRITORIES[t].name).join('、');
  const go = () => { if (!G.beginFinale(g, teams.map((_, i) => (open.includes(i) ? of(i) : [])))) return; commit(); };
  return (<>
    <Modal title="総力戦" wide kind="muster finale" sub={<button type="button" class="btn sm aside" onClick={() => { sfx('close'); onAside(); }}><Icon n="land" />地図を見る</button>}
      foot={<><Btn icon="rest" onClick={() => setRest(true)}>1ターン休む</Btn><Btn kind="danger" icon="swords" snd="drum" disabled={!of(2).length} onClick={go}>{of(2).length ? 'この陣立てで挑む' : '三の陣に人がいない'}</Btn></>}>
      <p class="story">{f.tries ? `天魔はなお天にある。${f.beaten.some(Boolean) ? '破った陣は、破れたまま。' : ''}闇はもう${f.swallowed.length}か所を呑んだ。` : '天が裂け、異形の神が降りてきた。三つの陣を続けて戦う。同じ者は、一つの陣にしか出られない。'}</p>
      <Road g={g} />
      <p class="note">一と二の陣で敗れると、その将が三の陣の後ろに控える。三の陣で敗れるか、1ターン休むと、天の闇が国の端から領地を呑んでいく。次は{G.nextNight(g)}か所。本拠まで呑まれたら終わり。この総力戦では、力尽きても討死しない。</p>
      <div class="ranks">
        <div class="col">
          <Head icon="warriors" note={<button type="button" class="auto" onClick={() => { sfx('stamp'); setTeams(G.suggestTeams(g)); }}>おまかせに戻す</button>}>陣立て</Head>
          <div class="teams">{open.map((i) => (
            <div key={i} class={`team ${at === i ? 'on' : ''}`}>
              <button type="button" class="tname" aria-pressed={at === i} onClick={() => { sfx('click'); setAt(i); }}><b>{RANKS[i].name}</b><small>{of(i).length}/{CONFIRMED.partySize}</small></button>
              {Array.from({ length: CONFIRMED.partySize }, (_, k) => { const w = g.warriors[of(i)[k] ?? '']; return <button type="button" key={k} class={`tslot ${k ? '' : 'leader'} ${w ? '' : 'vacant'}`} aria-label={w ? `${WARRIORS[w.defId].name}${k ? 'を大将にする' : ' 大将'}` : '足軽が入る'} onClick={() => { sfx(w && k ? 'stamp' : 'click'); setAt(i); if (w && k) lead(i, w.id); }}>{k === 0 && <i>大将</i>}<Sprite id={w ? w.defId : 'ashigaru'} size={54} /><b>{w ? shortName(WARRIORS[w.defId].name) : '足軽'}</b>{w && <HpBar w={w} />}</button>; })}
            </div>))}</div>
          {short && <p class="note">空いた所には足軽が入る。人が足りなければ、今からでも募兵できる。</p>}
          {hurt.length > 0 && <p class="bad alarm"><Icon n="heart" /><span>深手の者がいる：{hurt.map((id) => shortName(WARRIORS[g.warriors[id].defId].name)).join('、')}</span></p>}
        </div>
        <div class="col">
          <div class="whose"><Tabs items={open.map((i): [string, string] => [String(i), `${RANKS[i].name} ${of(i).length}/${CONFIRMED.partySize}`])} value={String(at)} onPick={(i) => setAt(Number(i))} /></div>
          <p class="tip"><Icon n="eye" /><span>{RANKS[at].text}{foeOf(RANKS[at].foes[0]).tip}</span></p>
          {bar}
          <div class="wlist">{shown.map((w) => { const i = inTeam(w.id); return <WarriorRow key={w.id} w={w} on={i === at} badge={i < 0 ? '' : i === at ? (teams[i][0] === w.id ? '大将' : '選択') : `${KANJI[i]}の陣`} onClick={() => toggle(w.id)} />; })}</div>
          {full && <p class="note">{RANKS[at].name}は3人そろっている。別の者に触れると、最後の1人と入れ替わる。</p>}
        </div>
      </div>
    </Modal>
    {rest && <Modal title="1ターン休む" onClose={() => setRest(false)} foot={<><Btn onClick={() => setRest(false)}>やめる</Btn><Btn kind="danger" icon="rest" snd="lose" onClick={() => { setRest(false); G.restBeforeFinale(g); setTeams(G.suggestTeams(g)); commit(); }}>休む</Btn></>}>
      <p>全員のHPが最大の{P.recoveryPct}%回復する。その間に、天の闇が<b>{doomed.length}か所</b>を呑む{doomed.length > 0 && `（${names}${doomed.length > 3 ? 'など' : ''}）`}。</p>
      {seat ? <p class="bad alarm"><Icon n="skull" /><span>本拠まで呑まれる。休めば、そこで敗北となる。</span></p> : <p class="note">呑まれた地は戻らない。次に休む時は、さらに{P.darkGrowth}倍の広さが呑まれる。</p>}
    </Modal>}
  </>);
}
/** The teams stand; one battle after another. */
function March({ g }: { g: GameState }) {
  const f = g.finale!, r = RANKS[f.at], team = f.teams![f.at].map((id) => g.warriors[id]).filter((w) => G.usable(w)), start = f.at === G.openRanks(g)[0];
  return (
    <Modal title="総力戦" wide kind="muster finale" foot={<Btn kind="danger" icon="swords" snd="drum" onClick={() => beginBattle(G.fightFinale(g))}>{r.name}へ</Btn>}>
      <Road g={g} />
      <div class="nextrank"><Head icon="swords">{r.name}</Head>
        <p class="tip"><Icon n="eye" /><span>{r.text}{foeOf(r.foes[0]).tip}{f.at === 2 && f.joined.length > 0 && `${f.joined.map((x) => shortName(WARRIORS[x.defId].name)).join('と')}が後ろに控え、倒れた者に代わって出てくる。`}</span></p>
        <div class="slots">{Array.from({ length: CONFIRMED.partySize }, (_, i) => { const w = team[i]; return <div key={i} class={`slot ${i ? '' : 'leader'} ${w ? '' : 'vacant'}`}><i>{i ? '供' : '大将'}</i><Sprite id={w ? w.defId : 'ashigaru'} size={84} /><b>{w ? WARRIORS[w.defId].name : '足軽（補充）'}</b>{w && <><HpBar w={w} /><small>Lv{w.level}</small></>}</div>; })}</div>
        <p class="note">{start ? '始まったら、三の陣が終わるまで休めない。' : 'ここまでの戦は記録されている。'}</p></div>
    </Modal>
  );
}
