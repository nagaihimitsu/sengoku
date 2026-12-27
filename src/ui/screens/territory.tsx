import { useState } from 'preact/hooks';
import { CONFIRMED, PROVISIONAL as P } from '../../data/config';
import { DUNGEONS } from '../../data/dungeons';
import { CAPITAL_BONUS, FACTIONS } from '../../data/factions';
import { foeOf } from '../../data/foes';
import { GROUNDS } from '../../data/recruits';
import { SITES } from '../../data/sites';
import { TERRITORIES } from '../../data/territories';
import { describeLeader } from '../../data/text';
import { WARRIORS } from '../../data/warriors';
import { entryCost, entryRefusal } from '../../engine/dungeon';
import * as Sites from '../../engine/sites';
import * as G from '../../engine/strategy';
import type { FactionId, GameState } from '../../engine/types';
import { ActTag, Gauge, Neighbours, Pips, Walls, Works } from '../acts';
import { HeavenNote } from '../heavens';
import { Mood, Props, PropsDetail, propsLabel } from '../holds';
import { sceneUrl } from '../art';
import { Btn, Chip, Crest, fmt, Icon, shortName, Tabs } from '../kit';
import { sfx } from '../sfx';
import { Face, HpBar, Rank, Sprite } from '../warriors';

type View = 'props' | 'guard' | 'income' | 'rule' | 'story' | 'land';
const VIEWS: Record<View, string> = { props: '支え', guard: '守備', income: '収入', rule: '内政・開発', story: '逸話', land: '土地' };
/** What has become of the story of a place, in one word. */
function storyWord(g: GameState, t: string): [label: string, word: string, look: string] {
  const st = Sites.siteStatus(g, t), deep = g.dungeons[t];
  if (st === 'open') { const rest = deep.stairs ? deep.floor : deep.floor - 1; return ['迷宮', rest ? `地下${rest}階` : '未踏', 'ready']; }
  return ['逸話', { none: 'なし', dormant: '未発見', available: '発見', done: '完了' }[st], { none: 'none', dormant: '', available: 'ready', done: 'done' }[st]];
}
/**
 * One place at a glance: who defends it and how well, what it yields, who governs it, how far it is developed and whether its story is told.
 * Nothing here has to be scrolled. Every row opens what lies behind it, in the same panel, so that the map stays in sight.
 */
export function TerritoryPanel({ g, t, onClose, onAssign, onAttack, onYield, onVisit, onLook, onDescend, onLetGo }: { g: GameState; t: string; onClose: () => void; onAssign: (role: G.Role) => void; onAttack: () => void; onYield: () => void; onVisit: () => void; onLook: (t: string) => void; onDescend: () => void; onLetGo: () => void }) {
  const [view, setView] = useState<View | null>(null), show = (v: View | null) => { sfx(v ? 'open' : 'close'); setView(v); };
  const d = TERRITORIES[t], f = g.owner[t], guard = G.guardOf(g, t), own = f === g.player, free = G.canOccupy(g, t), gives = !own && G.yields(g, t), can = free || G.canAttack(g, t), reach = G.targetsOf(g, g.player).includes(t), admins = G.adminsOf(g, t);
  const walls = own ? G.wallsOf(g, t) : G.fortOf(g, t), base = G.baseIncome(g, t), total = G.territoryIncome(g, t), more = total - base, pct = G.incomeRate(g, t) - 100, [label, word, look] = storyWord(g, t), works = G.worksOf(g, t);
  const seat = G.seatOf(g, t), mood = G.moodOf(g, t), sour = !own && !!g.unrest[t];
  const prize = d.capital && !own && f !== 'neutral' && !G.taken(g).includes(f) ? CAPITAL_BONUS[f] : null;
  const views = (Object.keys(VIEWS) as View[]).filter((v) => v === 'props' ? !!seat : v === 'rule' ? own : v === 'story' ? look !== 'none' : true);
  return (
    <aside class="tpanel" style={{ '--c': FACTIONS[f].color, '--d': FACTIONS[f].dark }} aria-label={d.name}>
      <header style={{ '--scene': `url("${sceneUrl(d.terrain)}")` }}>
        <h2>{d.name}</h2><Chip f={f} />{d.capital && <span class="mark gold"><Icon n="crown" />本拠</span>}{d.kind === 'castle' && !d.capital && <span class="mark"><Icon n="castle" />城</span>}{d.kind === 'landmark' && <span class="mark gold"><Icon n="shrine" />名所</span>}{G.starAt(g, t) ? <span class="mark sour"><Icon n="omen" />凶星</span> : G.covetedBy(g, t).length > 0 && <span class="mark aimed"><Icon n="flag" />野望</span>}{sour && <span class="mark sour"><Icon n="flame" />不穏</span>}
        <button type="button" class="x" aria-label="閉じる" onClick={onClose}>×</button>
      </header>
      {view ? <>
        <Tabs items={[['glance', '概要'], ...views.map((v): [View, string] => [v, VIEWS[v]])] as Array<[View | 'glance', string]>} value={view} onPick={(v) => setView(v === 'glance' ? null : v)} />
        <div class="body" key={view}>
          {view === 'props' && seat && <PropsDetail g={g} f={seat} />}
          {view === 'guard' && <Guarding g={g} t={t} onLook={onLook} />}
          {view === 'income' && <Yield g={g} t={t} />}
          {view === 'rule' && <Rule g={g} t={t} />}
          {view === 'story' && <SiteNote g={g} t={t} onVisit={onVisit} onDescend={onDescend} />}
          {view === 'land' && <>
            {d.bonus && <p class="boon"><b><Icon n="shrine" />名所の加護</b>{describeLeader({ mods: d.bonus })}<small>{own ? '自国の戦すべてで働いている' : '領有すると、自国の戦すべてで働く'}</small></p>}
            {prize && <p class="boon"><b><Icon n="flame" />{prize.name}</b>{prize.text}<small>この本拠を落とすと、ずっと働く。{FACTIONS[f].name}の全領地も手に入る</small></p>}
            <p class="ground"><small>土地柄</small>{d.grounds.map((x) => <b key={x} title={GROUNDS[x].note}>{GROUNDS[x].name}</b>)}<small>{own ? '募兵に応じる者の顔ぶれを決めている' : '領有すると、募兵に応じる者が増えることがある'}</small></p>
            <div class="adj"><small>隣の地</small>{d.adjacent.map((a) => <button type="button" key={a} onClick={() => onLook(a)}><Crest f={g.owner[a]} size={18} />{TERRITORIES[a].name}</button>)}</div></>}
        </div></>
        : <div class="body glance">
          <button type="button" class="holder" onClick={() => show('guard')}>
            {guard ? <><Face id={guard.defId} f={f} size={52} flip={!own} /><span class="name"><span><b>{WARRIORS[guard.defId].name}</b><em>Lv{guard.level}</em></span><span><Rank id={guard.defId} /><HpBar w={guard} /></span></span></>
              : <><span class="face vacant"><Icon n="person" /></span><span class="name"><b class="neg">守将なし</b><small>{own ? '攻められると戦わずに落ちる' : G.isVacant(g, t) ? '空き地。行動を使わず占領できる' : '戦わずに占領できる'}</small></span></>}
            {(own || guard) && <span class="wallnum"><small><Icon n="shield" />防壁</small><strong>{walls}</strong></span>}
          </button>
          {seat && <button type="button" class="propsbtn" aria-label={propsLabel(g, seat)} onClick={() => show('props')}><small>大名の支え</small><Props g={g} f={seat} /></button>}
          {mood && <Mood g={g} t={t} onLetGo={onLetGo} />}
          <HeavenNote g={g} t={t} />
          {gives && <p class="giveup"><Icon n="flag" /><span><b>戦わずに降る</b>と言っている。経験と褒美は、戦った時だけ。</span></p>}
          <button type="button" class="earn" onClick={() => show('income')}>
            <span class="sum"><small><Icon n="gold" />{mood ? '鎮める費用' : yieldName(g, t)}</small><strong class={mood ? 'neg' : ''}>{mood ? signed(total) : fmt(total)}</strong></span>
            {mood ? <span><small>平穏になれば、ターンごとに</small><b class="pos">+{fmt(Math.round((base * (pct + 100)) / 100))}</b></span> : <><span><small>基本</small><b>{fmt(base)}</b></span>
            <span class={more < 0 ? 'neg' : more ? 'pos' : ''}><small>{more < 0 ? '目減り' : '上乗せ'}</small><b>{signed(more)}<i>（{signed(pct)}%）</i></b></span></>}
          </button>
          <div class="cells">
            {own ? <>
              <button type="button" class={`wide ${admins.length ? '' : 'none'}`} onClick={() => show('rule')}><small><Icon n="book" />内政</small><b>{!admins.length ? 'なし' : admins.length === 1 ? WARRIORS[admins[0].defId].name : admins.map((w) => shortName(WARRIORS[w.defId].name)).join('・')}</b></button>
              <button type="button" class={`dev ${works.going || !works.need ? '' : 'none'}`} aria-label={`開発 ${works.level}/${works.max}段${works.need ? `、進み${works.done}/${works.need}ターン` : ''}`} onClick={() => show('rule')}><small><Icon n="up" />開発 {works.level}/{works.max}段</small><b>{!works.need ? '最高段' : mood ? '平穏の後' : works.going ? `あと${works.left}ターン` : works.done ? '停止中' : '未着手'}</b><Gauge n={works.done} of={works.need} /></button></>
              : guard && <button type="button" class="wide" aria-label={`守る三人：${G.defenseParty(g, t).map((u) => WARRIORS[u.defId].name).join('、')}`} onClick={() => show('guard')}><small><Icon n="warriors" />守る三人</small><span class="three">{G.defenseParty(g, t).map((u, i) => <Face key={i} id={u.defId} f={f} size={26} flip />)}</span></button>}
            <button type="button" class={look} disabled={look === 'none'} onClick={() => (Sites.canVisit(g, t) ? onVisit() : show('story'))}><small><Icon n={label === '迷宮' ? 'stairs' : 'bubble'} />{label}</small><b>{word}</b></button>
            {(d.bonus || !own) && <button type="button" onClick={() => show('land')}><small><Icon n={prize ? 'flame' : d.bonus ? 'shrine' : 'land'} />{prize ? '褒美' : d.bonus ? '加護' : '隣の地'}</small><b>{prize ? prize.name : d.bonus ? (own ? '発動中' : 'あり') : `${d.adjacent.length}か所`}</b></button>}
          </div>
        </div>}
      <footer class={gives ? 'either' : ''}>{own ? <><Btn kind="primary" icon="castle" disabled={g.phase !== 'player'} onClick={() => onAssign('defense')}>{guard ? '守将を替える' : '守将を置く'}</Btn><Btn kind="primary" icon="book" disabled={g.phase !== 'player'} onClick={() => onAssign('admin')}>{admins.length ? '内政を替える' : '内政を任せる'}</Btn></>
        : <>{gives && <Btn kind="primary" icon="flag" disabled={!G.canAct(g)} onClick={onYield}>降伏を受ける<ActTag /></Btn>}<Btn kind={free ? 'primary' : 'danger'} icon={free ? 'land' : can ? 'swords' : undefined} disabled={!can} onClick={onAttack}>{free ? <>占領する<ActTag n={0} /></> : can ? <>{guard ? '攻め込む' : '占領する'}<ActTag /></> : !reach ? '自領に隣接していない' : G.actRefusal(g)}</Btn></>}</footer>
    </aside>
  );
}
const signed = (n: number) => (n ? `${n < 0 ? '-' : '+'}${fmt(Math.abs(n))}` : '±0');
const yieldName = (g: GameState, t: string) => (g.owner[t] === g.player ? '今の収入' : G.isVacant(g, t) ? 'この地の収入' : '持ち主の収入');
/** Who stands ready, what they start with, and who would come to help. */
function Guarding({ g, t, onLook }: { g: GameState; t: string; onLook: (t: string) => void }) {
  const own = g.owner[t] === g.player, guard = G.guardOf(g, t), band = guard && G.bandOf(guard);
  if (!own) return guard ? <>
    <Walls g={g} t={t} />
    <Lineup ids={G.defenseParty(g, t).map((u) => u.defId)} name={band?.name} tip={band?.tip ?? foeOf(guard.defId).tip} lead={describeLeader(WARRIORS[guard.defId].leaderSkill, 'enemy')} />
    <p class="note">この地だけを守る三人。ほかの地を攻めても減らず、隣から加勢も来ない。{g.owner[t] !== 'neutral' && '敵の内政に誰が就いているかは、うかがえない。'}{G.mayYield(g, t) && !G.yields(g, t) && `こちらの領地が${P.yieldLand}か所以上（今は${G.territoriesOf(g, g.player).length}）で、待機中の上位${CONFIRMED.partySize}人の力がこの一党の${P.yieldOdds}倍以上（今は${(Math.floor(G.oddsAt(g, t) * 10) / 10).toFixed(1)}倍）なら、戦わずに降る。`}</p>
  </> : <p class="note">{G.isVacant(g, t) ? '誰のものでもない空き地。行動を使わずに占領できる。' : '守る者がいない。戦わずに占領できるが、出陣として行動を1使う。'}</p>;
  return <>
    {!guard && <p class="bad alarm"><Icon n="skull" /><span>守将がいない。攻められると戦わずに落ちる。{G.adminsOf(g, t).length > 0 && '内政の者は戦えず、捕縛や討死のおそれもある。'}</span></p>}
    <Walls g={g} t={t} />
    <div class="adj"><small>隣の地　攻められた時は、隣で守備に就く者から{CONFIRMED.partySize - 1}人まで駆けつける{G.reinforcements(g, t).length === 0 && <b class="bad">（今は誰も来られず、足軽が補う）</b>}</small><Neighbours g={g} t={t} onLook={onLook} /></div>
  </>;
}
/** Where the income of a place comes from, sum by sum. */
function Yield({ g, t }: { g: GameState; t: string }) {
  const own = g.owner[t] === g.player, built = G.builtUp(g, t), base = G.baseIncome(g, t), total = G.territoryIncome(g, t), best = G.stewardOf(g, t), guard = G.guardOf(g, t), realm = G.perk(g, 'incomePct');
  if (G.unrestAt(g, t)) return <>
    <dl class="account"><div class="neg"><dt>不穏を鎮める費用</dt><dd>-{fmt(P.unrestCost)}</dd></div><div class="line"><dt>平穏になった後の基本収入</dt><dd>{fmt(base)}</dd></div></dl>
    <p class="note">敵国から奪った地は、不穏から始まる。平穏になるまで収入はなく、ターンごとに費用がかかる。</p></>;
  return <>
    <dl class="account">
      <div><dt>土地の収入</dt><dd>{fmt(TERRITORIES[t].income)}</dd></div>
      {(own || built > 0) && <div><dt>開発 {built}/{P.buildTurns.length}段</dt><dd>+{fmt(P.buildIncome * built)}</dd></div>}
      <div class="line"><dt>基本収入</dt><dd>{fmt(base)}</dd></div>
      <div class={total < base ? 'neg' : 'pos'}><dt>{best ? `内政・${WARRIORS[best.defId].name} ${G.incomeRate(g, t)}%` : own ? '内政の者がいない' : '増減'}</dt><dd>{signed(total - base)}</dd></div>
      <div class="line total"><dt>{yieldName(g, t)}</dt><dd>{fmt(total)}</dd></div>
    </dl>
    {own && <p class="note">収入を増減させるのは、内政を任せた者だけ。守将{guard ? `の${shortName(WARRIORS[guard.defId].name)}` : ''}は守りに専念し、収入には影響しない。{realm !== 0 && `このほか家宝の効果（${signed(realm)}%）が、国全体の収入にまとめてかかる。`}</p>}
  </>;
}
/** Who governs the place and what they do for it, and how far it is developed. */
function Rule({ g, t }: { g: GameState; t: string }) {
  const admins = G.adminsOf(g, t), mood = G.moodOf(g, t);
  return <>
    {mood ? <><Mood g={g} t={t} /><p class="note">{mood.way === 'better' ? '平穏になると、収入が入り、開発が進み始める。' : `内政を任せると、統治の才に応じて2〜5ターンで平穏になる。${FACTIONS[g.unrest[t].from].name}から降った者なら半分で済む。${mood.way === 'still' ? '守備だけでは、良くも悪くもならない。' : ''}`}</p></> : <Works g={g} t={t} />}
    <div class={`office ${admins.length ? '' : 'bare'}`}><p><b><Icon n="book" />内政</b><Pips n={admins.length} of={CONFIRMED.adminSeats} /><small>{admins.length ? '開発を進め、備えを増やし、逸話に気づく。戦には出ない' : '1人だけ任せられる。開発が進み、守りの備えが増え、逸話に気づけるようになる'}</small></p>
      {admins.length > 0 && <div class="rulers">{admins.map((w) => <span key={w.id}><Face id={w.defId} f={g.player} size={34} /><span><b>{WARRIORS[w.defId].name}</b><small>防壁+{G.adminBlock(w)}</small></span></span>)}</div>}</div>
  </>;
}
/** Who will be met, and one line of advice. */
export function Lineup({ ids, name, tip, lead, head }: { ids: string[]; name?: string; tip: string; lead?: string; head?: { f: FactionId; level: number } }) {
  return (
    <div class="lineup">
      <div class="foes">{ids.map((id, i) => <span key={i} class={i === 0 ? 'first' : ''}><Sprite id={id} size={i === 0 ? 64 : 52} flip /><small>{i === 0 && <i>将</i>}{shortName(WARRIORS[id].name)}{i === 0 && head ? ` Lv${head.level}` : ''}</small></span>)}</div>
      <p>{name && <b>{name}</b>}<span class="tipline"><Icon n="eye" />{tip}</span>{lead && lead !== '効果なし' && <small><i class="tag lead">大将技</i>{lead}</small>}</p>
    </div>
  );
}
/** Section about the story of a place: available, untold or finished. */
function SiteNote({ g, t, onVisit, onDescend }: { g: GameState; t: string; onVisit: () => void; onDescend: () => void }) {
  const st = Sites.siteStatus(g, t);
  if (st === 'none') return null;
  const ruler = G.adminsOf(g, t)[0], mine = g.owner[t] === g.player, deep = g.dungeons[t], refusal = G.actRefusal(g), told = <p class="site done"><b>✓ 逸話</b>「{SITES[t].title}」は、すでに終わった。</p>;
  if (st === 'done') return <>{told}{deep && (deep.rewarded ? <p class="site done"><b>✓ 迷宮</b>「{DUNGEONS[t].name}」は、最後まで踏破した。</p>
    : <p class="site"><b>…</b>この城には、まだ語られていないことがある気がする。{!mine ? '' : ruler ? `${WARRIORS[ruler.defId].name}が、城の奥を気にかけている。` : '内政を任せておけば、いつか気づくかもしれない。'}</p>)}</>;
  if (st === 'open') {
    const no = entryRefusal(g, t), rest = deep.stairs ? deep.floor : deep.floor - 1, d = DUNGEONS[t];
    return <div class="site deepsite" style={{ '--tint': d.tint, '--scene': `url("${sceneUrl(d.terrain)}")` }}><p><b>地下迷宮「{d.name}」</b><span>{rest ? `最後の階段：地下${rest}階「${d.floors[rest - 1].name}」` : '入口が開いている。まだ誰も降りていない'}</span></p><Pips n={rest} of={CONFIRMED.dungeonFloors} /><Btn kind="primary" icon="stairs" disabled={!!no} onClick={onDescend}>{no ?? <>迷宮へ降りる<ActTag n={entryCost(g, t)} /></>}</Btn></div>;
  }
  if (st === 'available') return <div class="site ready"><p><b>！ 逸話</b>{WARRIORS[ruler.defId].name}が{g.sites.done.includes(t) ? '、まだ誰も知らないこと' : '何か'}に気づいた。</p><Btn kind="primary" icon="bubble" disabled={!Sites.canVisit(g, t)} onClick={onVisit}>{refusal ?? <>訪れる<ActTag /></>}</Btn></div>;
  return <p class="site"><b>？ 逸話</b>{!mine ? 'この地には言い伝えがある。領有して内政を任せると、何かに気づくことがある。' : ruler ? `${WARRIORS[ruler.defId].name}は、まだ何も見つけていない。` : g.sites.noticed.includes(t) ? '気配は残っている。内政の者を置けば、確かめに行ける。' : '内政を任せた者だけが、何かに気づくことがある。'}</p>;
}
