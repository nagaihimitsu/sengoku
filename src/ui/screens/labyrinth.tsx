import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { CARDS } from '../../data/cards';
import { CONFIRMED } from '../../data/config';
import { DUNGEONS } from '../../data/dungeons';
import { foeOf } from '../../data/foes';
import { ITEMS } from '../../data/items';
import { TERRITORIES } from '../../data/territories';
import { WARRIORS } from '../../data/warriors';
import * as D from '../../engine/dungeon';
import { taleOf } from '../../engine/sites';
import * as G from '../../engine/strategy';
import type { DungeonDef, GameState, StepKind } from '../../engine/types';
import { ActTag, Pips } from '../acts';
import { chestUrl, sceneUrl, stairsUrl } from '../art';
import { CardChoice, CardFace } from '../cards';
import type { IconName } from '../icons';
import { ItemIcon, ItemLine } from '../items';
import { Btn, Head, Icon, Modal, RecruitButton, shortName, useSeen } from '../kit';
import { RelicIcon, RelicLine } from '../relics';
import { SoundSwitches } from './settings';
import { calm } from '../settings';
import { sfx } from '../sfx';
import { beginBattle, commit, gained } from '../store';
import { Face, HpBar, Sprite } from '../warriors';
import { useBelongings } from './belongings';
import { FoeInfo } from './codex';
import { PartyModal } from './party';
import { Result } from './result';
import { SiteModal } from './story';

const STEP: Record<StepKind, { name: string; icon: IconName }> = { stairs: { name: '階段', icon: 'stairs' }, enemy: { name: '敵', icon: 'swords' }, chest: { name: '宝箱', icon: 'bag' }, trap: { name: '罠', icon: 'skull' }, event: { name: '異変', icon: 'eye' } };
const START = '入口';

/** Up to three of those who can come, before the way down. The windows for a sortie and for this one are the same. */
export function DescendModal({ g, t, onClose }: { g: GameState; t: string; onClose: () => void }) {
  const d = DUNGEONS[t], st = g.dungeons[t], rest = D.restingFloor(st), cost = D.entryCost(g, t);
  return <PartyModal g={g} title={`${d.name}へ降りる`} pool={D.dungeonPool(g, t)} size={CONFIRMED.dungeonParty} onClose={onClose} go={<>降りる<ActTag n={cost} /></>}
    intro={rest ? `見つけてある最後の階段、地下${rest}階「${d.floors[rest - 1].name}」から続ける。` : d.motto}
    note={`待機中の者と、${TERRITORIES[t].name}やその隣を守る者から、${CONFIRMED.dungeonParty}人まで。傷は地上のまま持ち込まれ、階段を見つけるまで引き返せず、敵からも逃げられない。${cost ? '' : '見つけたばかりの今は、行動を使わずに降りられる。'}`}
    onGo={(ids) => { if (D.enterDungeon(g, t, ids)) { sfx('drum'); commit(); onClose(); } }} />;
}

/** The three below ground with the wounds they have. A touch puts someone in front; medicine is at hand while nothing is happening. */
export function PartyStrip({ g, live }: { g: GameState; live?: boolean }) {
  const r = g.dungeon!, up = D.partyOf(g), [care, setCare] = useState(false), ready = !!live && D.settled(g);
  const pills = g.items.map((id, i) => ({ id, i })).filter(({ id }) => D.healOf(id)), hurt = up.some((w) => w.hp < G.maxHpOf(w));
  return (<>
    <div class="pstrip" role="group" aria-label="一行">
      {r.party.map((id) => {
        const w = g.warriors[id], lost = !up.includes(w), first = up[0] === w, body = <><Face id={w.defId} f={g.player} size={46} /><span><b>{shortName(WARRIORS[w.defId].name)}</b>{lost ? <small class="bad">倒れた</small> : <><HpBar w={w} /><small>{first ? '先頭・大将' : ready ? '先頭にする' : `Lv${w.level}`}</small></>}</span></>;
        return ready && !lost ? <button type="button" key={id} class={first ? 'first' : ''} aria-pressed={first} onClick={() => { if (!first && D.takeLead(g, id)) { sfx('stamp'); commit(); } }}>{body}</button> : <p key={id} class={`${first ? 'first' : ''} ${lost ? 'lost' : ''}`}>{body}</p>;
      })}
      {live && <Btn kind="sm" icon="heart" snd="open" disabled={!ready || !pills.length || !hurt} onClick={() => setCare(true)}>手当て{pills.length > 0 && <b>{pills.length}</b>}</Btn>}
    </div>
    {care && <Modal title="手当て" onClose={() => setCare(false)}>
        <p class="note">持っている薬を、戦の外で使う。HPを癒やす働きだけが現れる。</p>
        {pills.length && hurt ? pills.map(({ id, i }) => { const h = D.healOf(id)!; return <div key={`${id}${i}`} class="cure"><ItemLine id={id} /><div>{(h.all ? [null] : up).map((w) => <Btn key={w?.id ?? 'all'} kind="sm" snd="heal" disabled={!!w && w.hp >= G.maxHpOf(w)} onClick={() => { if (D.mend(g, i, w?.id ?? up[0].id)) commit(); }}>{w ? `${shortName(WARRIORS[w.defId].name)}に` : '全員に'}<small>{w ? `${w.hp}→${Math.min(G.maxHpOf(w), w.hp + h.value)}` : `+${h.value}`}</small></Btn>)}</div></div>; }) : <p>{pills.length ? '全員、傷は癒えた。' : 'HPを癒やす道具を持っていない。'}</p>}
    </Modal>}
  </>);
}
/** From the surface to the lord: what has been walked, and where the party is. */
function Shaft({ g }: { g: GameState }) {
  const s = g.dungeons[g.dungeon!.site], at = g.dungeon!.stage === 'boss' || g.dungeon!.stage === 'spoils' ? CONFIRMED.dungeonFloors + 1 : g.dungeon!.stage === 'gate' ? D.restingFloor(s) : s.floor;
  const node = (n: number, label: string) => { const got = n === 0 || (n > CONFIRMED.dungeonFloors ? s.bossDown : n < s.floor || (n === s.floor && s.stairs)); return <li key={n} class={`${got ? 'got' : ''} ${n === at ? 'here' : ''}`} aria-current={n === at ? 'step' : undefined}><i>{label}</i></li>; };
  return <ol class="shaft" aria-label={`地下${at}階`}>{node(0, '地上')}{Array.from({ length: CONFIRMED.dungeonFloors }, (_, i) => node(i + 1, `${i + 1}`))}{node(CONFIRMED.dungeonFloors + 1, '主')}</ol>;
}
/** What this floor has brought so far. After two things that were not the stairs, the next one is. */
function Steps({ g }: { g: GameState }) {
  const s = g.dungeons[g.dungeon!.site], here = s.trail.filter((x) => x.floor === s.floor), sure = s.steps >= CONFIRMED.stepsBeforeStairs;
  return <p class={`steps ${sure ? 'sure' : ''}`}>{here.map((x, i) => <span key={i} class={x.kind} title={STEP[x.kind].name}><Icon n={STEP[x.kind].icon} />{STEP[x.kind].name}</span>)}{Array.from({ length: Math.max(0, CONFIRMED.stepsBeforeStairs - s.steps) }, (_, i) => <span key={`-${i}`} class="yet" />)}<b>{sure ? '次の一歩で、必ず階段が見つかる' : `あと${CONFIRMED.stepsBeforeStairs - s.steps}つ何かに出会えば、次は必ず階段`}</b></p>;
}
function HowTo({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="迷宮の歩き方" onClose={onClose} foot={<Btn kind="primary" onClick={onClose}>迷宮へ戻る</Btn>}>
      <Head icon="stairs">一歩ごとに出会うもの</Head>
      <ul class="odds5">{(Object.entries(CONFIRMED.stepOdds) as Array<[StepKind, number]>).map(([k, n]) => <li key={k} class={k}><Icon n={STEP[k].icon} /><b>{STEP[k].name}</b><span>{n}%</span></li>)}</ul>
      <ul class="effects">
        <li><b>階段</b>一つの階で階段でないものに{CONFIRMED.stepsBeforeStairs}度出会うと、次は必ず階段。見つけたら、降りるか地上へ戻るかを選ぶ</li>
        <li><b>敵</b>逃げられない。勝てば先へ進める。傷薬など、癒やしの道具を落としやすい</li>
        <li><b>宝箱</b>二つに一つは化け物。倒せば中身は手に入る。道具・並の家宝・稀な札のうち、一つだけ持ち帰れる</li>
        <li><b>罠と異変</b>何を選ぶかで結果が変わる。先頭を歩く者が、真っ先に巻き込まれる</li>
        <li><b>主</b>地下{CONFIRMED.dungeonFloors}階の階段の先にいる。倒した宝は一度きり</li>
      </ul>
      <p class="note">地上へ戻っても、見つけた階段、開けた宝箱、済んだ出来事はそのまま。次は最後に見つけた階段から始まる。同じものが二度手に入ることはない。敗れた時は、相手はその場で待っている。</p>
      <Head icon="music">音</Head><div class="switches"><SoundSwitches /></div>
    </Modal>
  );
}
/** One thing out of a chest, or out of the hoard of the lord. */
function Loot({ g, d }: { g: GameState; d: DungeonDef }) {
  const l = D.lootNow(g)!, hoard = g.dungeon!.stage === 'spoils', [pick, setPick] = useState<{ kind: 'item' | 'relic' | 'card'; id: string } | null>(null), bag = useBelongings(g), cards = useSeen();
  const is = (kind: string, id: string) => pick?.kind === kind && pick.id === id, line = (kind: 'item' | 'relic', id: string) => <button type="button" class={`ware ${is(kind, id) ? 'on' : ''}`} aria-pressed={is(kind, id)} onClick={() => { sfx('click'); setPick(is(kind, id) ? null : { kind, id }); }}>{kind === 'item' ? <ItemLine id={id} /> : <RelicLine id={id} />}</button>;
  const name = pick && (pick.kind === 'item' ? ITEMS[pick.id].name : pick.kind === 'card' ? CARDS[pick.id].name : '家宝');
  const take = () => { const p = pick!; if (!D.takeLoot(g, p.kind, p.id)) return; commit(); gained(p.kind, p.id); };
  return (<>
    <Modal title={hoard ? `「${d.name}」の主の宝` : '宝箱が開いた'} wide kind={`spoils won ${hoard ? 'hoard' : ''}`} foot={l.cards.length > 0 && !cards.seen ? <Btn kind="primary" icon="deck" snd="open" onClick={cards.show}>{hoard ? '極みの札を見る' : '稀な札を見る'}</Btn> : <Btn kind="primary" snd="stamp" disabled={!pick} onClick={take}>{pick ? `${name}を持ち帰る` : '一つ選べ'}</Btn>}>
      {hoard ? <><div class="scene low" style={{ backgroundImage: `url("${sceneUrl(d.terrain)}")` }}><Sprite id={d.boss.foes[0]} size={170} flip /><span class="stamp">討伐</span></div><p class="story">{d.boss.fall}</p></> : <div class="opened"><img src={chestUrl(WARRIORS[d.mimic.foes[0]].sprite, true)} width={76} height={80} alt="" /><p class="story">持ち帰れるのは、<b>この中の一つだけ</b>だ。</p></div>}
      {!hoard && <><Head icon="bag">道具</Head><div class="treasures">{l.item && line('item', l.item)}</div></>}
      <Head icon="star" note={hoard ? 'ここでしか手に入らない' : undefined}>{hoard ? '迷宮の宝' : '並の家宝'}</Head><div class="treasures">{l.relic ? line('relic', l.relic) : <p class="note">持っていない並の家宝は、もう残っていない。</p>}</div>
      {l.cards.length > 0 && <><Head icon="deck" note={`${l.cards.length}枚から1枚`}>{hoard ? '極みの札' : '稀な札'}</Head><div ref={cards.ref}><CardChoice ids={l.cards} value={pick?.kind === 'card' ? pick.id : null} onPick={(id) => setPick({ kind: 'card', id })} /></div></>}
      {bag.buttons}
    </Modal>{bag.sheet}
  </>);
}

interface View { key: string; tag?: [string, string]; rank?: string; title: string; text: string; right?: ComponentChildren; foes?: string[]; tip?: string; extra?: ComponentChildren; acts: ComponentChildren; note?: string }
export function Labyrinth({ g }: { g: GameState }) {
  const r = g.dungeon!, d = DUNGEONS[r.site], s = g.dungeons[r.site], [walking, setWalking] = useState(false), [look, setLook] = useState<string | null>(null), [how, setHow] = useState(false), bag = useBelongings(g), lock = useRef(false);
  const up = D.partyOf(g), rest = D.restingFloor(s), foes = D.dungeonFoes(g), chest = s.open?.kind === 'chest' ? s.open : null, tale = g.phase === 'event' && g.event!.stage === 'party';
  const act = (ok: unknown, snd: Parameters<typeof sfx>[0] = 'click') => { if (ok) { sfx(snd); commit(); } };
  const step = () => { // a few paces into the dark before anything shows itself
    if (lock.current) return;
    lock.current = true; setWalking(true); sfx('card');
    setTimeout(() => { lock.current = false; setWalking(false); const k = D.explore(g); act(k, k === 'stairs' ? 'reward' : k === 'chest' ? 'coin' : k === 'enemy' ? 'drum' : 'deny'); }, calm() ? 60 : 640);
  };
  const fight = () => { if (beginBattle(D.fightInDungeon(g))) sfx('drum'); };
  useEffect(() => { document.querySelector('.deepbox')?.scrollTo(0, 0); }, [r.stage, s.floor, s.steps]);
  const where = r.stage === 'boss' || r.stage === 'spoils' ? '主の間' : r.stage === 'gate' ? (rest ? `地下${rest}階　${d.floors[rest - 1].name}` : START) : s.floor ? `地下${s.floor}階　${d.floors[s.floor - 1].name}` : START;
  const home = <Btn onClick={() => act(D.goHome(g), 'close')}>地上へ戻る</Btn>;
  const meet = <Btn kind="danger" icon="swords" snd="drum" onClick={fight}>迎え撃つ</Btn>, noway = '迷宮の敵からは逃げられない。先頭の者が大将になる。';
  const view: View = ((): View => {
    if (tale) return { key: `t${g.event!.tale}`, tag: ['enemy', '戦い'], title: taleOf(g.event!).title, text: g.event!.text, foes: foes!.foes, tip: foeOf(foes!.foes[0]).tip, acts: meet, note: noway };
    switch (r.stage) {
      case 'gate': {
        const lord = D.nearLord(s), back = !s.stairs, stairs = <img class="prop" src={stairsUrl(d.tint)} alt="" />, found = r.last === 'stairs';
        return {
          key: `g${rest}${found}`, tag: found ? ['stairs', '階段を見つけた'] : undefined, right: stairs, title: lord ? '主の間へ続く階段' : rest ? '下へ続く階段' : d.name,
          text: lord ? d.boss.gate : !rest && !back ? d.motto : back ? `地下${s.floor}階は、まだ途中だ。${s.open ? '退けられなかった相手が、同じ場所で待っている。' : ''}` : found ? d.stairs : 'ここまでは、もう歩いた道。明かりの跡も、開けた箱も、そのまま残っている。',
          acts: <>{home}<Btn kind={lord ? 'danger' : 'primary'} icon={lord ? 'skull' : 'stairs'} snd="drum" onClick={() => act(D.descend(g))}>{lord ? '主の間へ踏み込む' : `地下${rest + 1}階へ降りる`}</Btn></>,
          note: rest ? `地上へ戻っても、ここまでの歩みは残る。次は、この階段から始まる。${lord ? '主からは逃げられない。' : ''}` : '一度降りると、階段を見つけるまで戻れない。',
        };
      }
      case 'walk': return { key: `w${s.floor}${s.steps}`, title: d.floors[s.floor - 1].name, text: s.steps ? d.steps[(s.floor + s.steps) % d.steps.length] : d.floors[s.floor - 1].text, extra: <Steps g={g} />, acts: <Btn kind="primary" icon="run" disabled={walking} onClick={step}>{walking ? '進んでいる…' : '奥へ進む'}</Btn> };
      case 'foe': { const p = d.packs[(s.open as { pack: number }).pack]; return { key: `f${s.trail.length}`, tag: ['enemy', '敵'], title: p.name, text: '', foes: [...p.foes], tip: p.tip, acts: meet, note: noway }; }
      case 'chest': return chest?.mimic ? { key: 'm', tag: ['trap', '化け物だ！'], title: `${WARRIORS[d.mimic.foes[0]].name}`, text: d.mimic.text, foes: [...d.mimic.foes], tip: foeOf(d.mimic.foes[0]).tip, acts: meet, note: '倒せば、呑み込んでいた宝が手に入る。' }
        : { key: 'c', tag: ['chest', '宝箱'], title: '箱がある', text: d.chest, right: <img class="prop" src={chestUrl(WARRIORS[d.mimic.foes[0]].sprite, false)} alt="" />, acts: <><Btn onClick={() => act(D.passChest(g))}>触れずに進む</Btn><Btn kind="primary" icon="bag" onClick={() => { const k = D.openChest(g); act(k, k === 'mimic' ? 'down' : 'reward'); }}>蓋を開ける</Btn></>, note: '二つに一つは、宝に化けた妖。触れずに進めば、この箱には二度と出会えない。' };
      case 'boss': return { key: 'b', rank: d.boss.title, title: WARRIORS[d.boss.foes[0]].name, text: d.boss.intro, foes: [...d.boss.foes], tip: foeOf(d.boss.foes[0]).tip, acts: <Btn kind="danger" icon="swords" snd="drum" onClick={fight}>主に挑む</Btn>, note: noway };
      default: return { key: r.stage, title: '', text: '', acts: null };
    }
  })();
  const deepest = s.bossDown ? '最深部' : rest ? `地下${rest}階の階段` : '入口';
  return (
    <main class={`deep ${walking ? 'walking' : ''} ${r.stage === 'boss' ? 'lordly' : ''}`} style={{ '--tint': d.tint, '--scene': `url("${sceneUrl(d.terrain)}")` }}>
      <header class="deephead"><p><b>{d.name}</b><small>{where}</small></p><RecruitButton /><Btn kind="sm" icon="bag" snd="open" onClick={bag.open}>持ち物</Btn><button type="button" class="q" aria-label="迷宮の歩き方" onClick={() => { sfx('open'); setHow(true); }}>？</button></header>
      <Shaft g={g} />
      <div class="deepfield" key={view.key}>
        <div class="crew">{up.map((w) => <Sprite key={w.id} id={w.defId} size={104} />)}</div>
        {view.tag && <span class={`found ${view.tag[0]}`}>{view.tag[1]}</span>}
        {!walking && view.right && <div class="ahead">{view.right}</div>}
        {!walking && view.foes && <div class={`ahead horde ${foes?.lord ? 'lord' : ''}`}>{view.foes.map((id, i) => <button type="button" key={i} class={i ? '' : 'first'} aria-label={`${WARRIORS[id].name}の動き`} onClick={() => { sfx('open'); setLook(id); }}><Sprite id={id} size={i ? 96 : 128} flip /></button>)}</div>}
      </div>
      {r.stage !== 'out' && <section class="deepbox" key={`b${view.key}`}>
        <h2>{view.rank && <i>{view.rank}</i>}{view.title}{foes && <em class="lv">Lv{foes.level + 1}</em>}</h2>
        {view.text && <p class="story">{view.text}</p>}
        {view.foes && <p class="who">{[...new Set(view.foes)].map((id) => { const n = view.foes!.filter((x) => x === id).length; return <button type="button" key={id} onClick={() => { sfx('open'); setLook(id); }}>{WARRIORS[id].name}{n > 1 && `×${n}`}<Icon n="eye" /></button>; })}</p>}
        {view.tip && <p class="tip"><Icon n="eye" /><span>{view.tip}</span></p>}
        {view.extra}
        {view.note && <p class="note">{view.note}</p>}
      </section>}
      {r.stage !== 'out' && <div class="deepacts">{view.acts}</div>}
      <PartyStrip g={g} live />
      {r.stage === 'out' && g.phase === 'dungeon' && <Modal title={s.rewarded && s.bossDown ? `「${d.name}」踏破` : r.beaten ? '命からがら、地上へ' : '地上へ戻った'} kind={`spoils ${r.beaten ? 'lost' : 'won'}`} foot={<Btn kind="primary" onClick={() => act(D.leaveDungeon(g))}>地図へ戻る</Btn>}>
        <p class="story">{s.rewarded ? '主は去り、迷宮は静まり返った。もう、ここへ降りる用はない。' : r.beaten ? '仲間の肩を借り、どうにか光の下へ出た。迷宮は、逃げはしない。' : '日の光がまぶしい。迷宮の口は、いつでも開いている。'}</p>
        <div class="reached"><span>{r.from ? `地下${r.from}階` : START}から</span><Pips n={rest} of={CONFIRMED.dungeonFloors} /><b>{deepest}まで</b></div>
        <Head icon="star">今回の収穫</Head>
        {r.haul.length ? <div class="haul">{r.haul.map((x, i) => (x.kind === 'card' ? <div key={i} class="hcard"><CardFace card={CARDS[x.id]} /></div> : <p key={i}>{x.kind === 'relic' ? <RelicIcon id={x.id} size={52} /> : <ItemIcon id={x.id} size={52} />}</p>))}</div> : <p class="note">持ち帰ったものはない。</p>}
        {!s.rewarded && <p class="note">{TERRITORIES[r.site].name}の迷宮から、いつでも続きを歩ける（行動1）。{r.beaten && '倒せなかった相手は、同じ場所で待っている。'}</p>}
      </Modal>}
      {(r.stage === 'loot' || r.stage === 'spoils') && g.phase === 'dungeon' && <Loot g={g} d={d} />}
      {g.phase === 'event' && !tale && <SiteModal g={g} />}
      {g.phase === 'result' && <Result g={g} />}
      {look && <Modal title={WARRIORS[look].name} onClose={() => setLook(null)}><p class="note">{WARRIORS[look].title}</p><FoeInfo foe={foeOf(look)} /></Modal>}
      {how && <HowTo onClose={() => setHow(false)} />}
      {bag.sheet}
    </main>
  );
}
