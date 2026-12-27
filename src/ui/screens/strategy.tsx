import { useEffect, useRef, useState } from 'preact/hooks';
import { CONFIRMED } from '../../data/config';
import { FACTIONS, MAJORS } from '../../data/factions';
import { mustChoose } from '../../data/growth';
import { TERRITORIES } from '../../data/territories';
import { WARRIORS } from '../../data/warriors';
import { availableSites, siteStatus } from '../../engine/sites';
import * as G from '../../engine/strategy';
import type { FactionId, GameState } from '../../engine/types';
import { ActsButton, ActsInfo, ActTag, Walls } from '../acts';
import { HeavenNews, LastSeat } from '../heavens';
import { LetGo, PropsLeft, troubled } from '../holds';
import { DeckView, Glossary } from '../cards';
import { Btn, Count, Crest, fmt, Head, Icon, Modal } from '../kit';
import type { IconName } from '../icons';
import { MapView } from '../map';
import { DUTY } from '../muster';
import { sortWarriors } from '../order';
import { RelicBar, RelicList } from '../relics';
import { sfx } from '../sfx';
import { beginBattle, commit, gained } from '../store';
import { Face, HpBar } from '../warriors';
import { Archive } from './archive';
import { Codex } from './codex';
import { Realm, Chronicle } from './realm';
import { Finale } from './finale';
import { Help } from './help';
import { nextMilestone } from './levelup';
import { DescendModal } from './labyrinth';
import { AssignModal, Defense, GovernModal, PartyModal, SiteFight } from './party';
import { AutoPost } from './posting';
import { Recruit } from './recruit';
import { Result } from './result';
import { Roster } from './roster';
import { Settings } from './settings';
import { ShopScreen } from './shop';
import { SiteModal, VisitModal } from './story';
import { StageButton, StageNews, StageWindow } from './stage';
import { TerritoryPanel } from './territory';

type Page = 'roster' | 'recruit' | 'deck' | 'log' | 'menu' | 'realm' | 'stage';
const NAV: Array<[Page, IconName, string]> = [['roster', 'warriors', '武将'], ['recruit', 'hire', '募兵'], ['deck', 'deck', '札'], ['log', 'log', '戦記'], ['menu', 'gear', '設定']];
export function Strategy({ g }: { g: GameState }) {
  const [sel, setSel] = useState<string | null>(null), [page, setPage] = useState<Page | null>(null), [extra, setExtra] = useState<null | 'help' | 'codex' | 'archive' | 'endwarn' | 'acts' | 'posts'>(null);
  const [assignFor, setAssignFor] = useState<{ t: string; role: G.Role } | null>(null), [attack, setAttack] = useState<string | null>(null);
  const [report, setReport] = useState<G.AiReport | null>(null), [toast, setToast] = useState('');
  const [who, setWho] = useState<string | null>(null);
  const [visit, setVisit] = useState<string | null>(null), [look, setLook] = useState<string | null>(null), [down, setDown] = useState<string | null>(null), [aside, setAside] = useState(false), [letGo, setLetGo] = useState<string | null>(null);
  const rising = !!nextMilestone(g);

  useEffect(() => { // rival factions act one after another, with a pause so the player can follow
    if (g.phase !== 'ai' || rising) return;
    const t = setTimeout(() => {
      const r = G.stepAi(g);
      setReport(r);
      if (r?.conquered || g.phase === 'defenseSelect') sfx('drum'); else if (r?.news) sfx(r.news === 'bad' ? 'lose' : 'stamp');
      commit();
    }, !report ? 350 : report.territory ? 1500 : 650);
    return () => clearTimeout(t);
  }, [g.phase, g.queue.length, report, rising]);
  useEffect(() => {
    if (g.phase !== 'player' || !report) return;
    const t = setTimeout(() => setReport(null), report.news ? 3200 : 1200);
    return () => clearTimeout(t);
  }, [g.phase, report]);
  useEffect(() => { if (G.stageNews(g) && g.phase === 'player' && !rising) sfx('drum'); }, [g.phase, rising]);
  useEffect(() => { if (g.news.length && g.phase === 'player' && !rising) sfx(g.news[0].kind === 'star' ? 'lose' : 'drum'); }, [g.phase, rising, g.news.length]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 2200); return () => clearTimeout(t); }, [toast]);

  const fallen = useRef(g.conqueredCapitals.length - Number(g.phase === 'result' && !!g.result?.eliminated)); // this screen comes back only after the battle
  useEffect(() => { // a nation has just fallen: its people wait for somebody to govern them
    if (g.phase !== 'player' || fallen.current === g.conqueredCapitals.length) return;
    fallen.current = g.conqueredCapitals.length;
    if (G.restless(g).length && G.suggestPosts(g).length) setExtra('posts');
  }, [g.phase, g.conqueredCapitals.length]);
  const mine = g.phase === 'player', turned = mine && !rising && !!G.stageNews(g), omen = mine && !rising && !turned && g.news.length > 0, news = turned || omen, last = g.phase === 'bossSelect', stories = mine ? availableSites(g) : [], restless = mine ? troubled(g).filter((t) => G.moodOf(g, t)!.way !== 'better') : [];
  // A signalling warrior is tapped to hear them out; every other space opens its details.
  const select = (t: string | null) => { if (t) sfx('click'); if (t && mine && siteStatus(g, t) === 'available') { setSel(null); setVisit(t); } else setSel(t); };
  const nextOf = (l: string[], open?: boolean) => () => { const t = l[(l.indexOf(look ?? '') + 1) % l.length]; sfx('click'); setLook(null); setTimeout(() => { setLook(t); if (open) setSel(t); }); };
  const go = (t: string) => {
    if (G.guardOf(g, t)) return setAttack(t);
    const name = TERRITORIES[t].name;
    if (G.canOccupy(g, t)) { const had = g.items.length; G.occupy(g, t); commit(); sfx('stamp'); if (g.items.length > had) gained('item', g.items[had]); return setToast(`空き地の${name}を自国に加えた（行動は使わない）`); }
    if (beginBattle(G.startAttack(g, t, []))) { sfx('win'); setToast(`守りのない${name}を無血で占領した（行動 残り${g.actions}）`); }
  };
  const yieldTo = (t: string) => {
    const name = TERRITORIES[t].name, band = G.bandOf(G.guardOf(g, t)!)?.name;
    if (!G.acceptYield(g, t)) return;
    commit(); sfx('win'); setToast(`${band ? `${name}の${band}` : name}が、戦わずに降った（行動 残り${g.actions}）`);
  };
  const turnTo = (p: Page, id: string | null = null) => { sfx(page === p ? 'close' : 'open'); setSel(null); setWho(id); setPage(page === p ? null : p); };
  const close = () => setPage(null);
  const endTurn = () => { setPage(null); setExtra(null); setSel(null); setReport(null); sfx('drum'); G.endPlayerTurn(g); commit(); };
  const askEnd = () => (G.guardOf(g, FACTIONS[g.player].capital!) ? endTurn() : setExtra('endwarn'));
  const forks = G.roster(g, g.player).filter(mustChoose).length, idle = G.reserves(g, g.player).length;
  return (
    <main class="strategy" style={{ '--c': FACTIONS[g.player].color, '--d': FACTIONS[g.player].dark }}>
      <TopBar g={g} open={page} onRealm={() => turnTo('realm')} onStage={() => turnTo('stage')} onActs={() => setExtra('acts')} />
      <div class="field">
        <MapView g={g} selected={sel} focus={mine ? look : report?.territory ?? null} onSelect={select} />
        <RelicBar g={g} />
        {!sel && !page && <IdleBar g={g} onOpen={(id) => turnTo('roster', id)} onHire={() => turnTo('recruit')} onPosts={() => { sfx('open'); setExtra('posts'); }} />}
        {last && aside && !page && <div class="pills"><button type="button" class="storypill toheaven" onClick={() => { sfx('drum'); setSel(null); setAside(false); }}><b><Icon n="omen" /></b>総力戦へ戻る</button></div>}
        {!sel && (stories.length > 0 || restless.length > 0) && <div class="pills">{restless.length > 0 && <button type="button" class="storypill restless" onClick={nextOf(restless, true)}><b><Icon n="flame" /></b>不穏 {restless.length}</button>}{stories.length > 0 && <button type="button" class="storypill" onClick={nextOf(stories)}><b>！</b>逸話の気配 {stories.length}</button>}</div>}
        {sel && <TerritoryPanel key={sel} g={g} t={sel} onClose={() => setSel(null)} onAssign={(role) => setAssignFor({ t: sel, role })} onAttack={() => go(sel)} onYield={() => yieldTo(sel)} onVisit={() => setVisit(sel)} onLook={setSel} onDescend={() => setDown(sel)} onLetGo={() => { sfx('open'); setLetGo(sel); }} />}
        {report?.text && !toast && <div class="report" role="status" key={report.text} style={{ '--c': report.faction ? FACTIONS[report.faction].color : '#8d7fa8' }}>{report.faction && <Crest f={report.faction} size={26} />}{report.text}</div>}
        {toast && <div class="report" role="status" style={{ '--c': FACTIONS[g.player].color }}>{toast}</div>}
        {page === 'roster' && <Roster g={g} first={who} onClose={close} />}
        {page === 'recruit' && <Recruit g={g} page onClose={close} />}
        {page === 'deck' && <Deck g={g} onClose={close} />}
        {page === 'realm' && <Realm g={g} onClose={close} />}
        {page === 'stage' && <StageWindow g={g} onClose={close} />}
        {page === 'log' && <Chronicle g={g} onClose={close} />}
        {page === 'menu' && <Settings g={g} page onClose={close} onArchive={() => setExtra('archive')} onHelp={() => setExtra('help')} onCodex={() => setExtra('codex')} say={(t) => { setPage(null); setToast(t); }} />}
      </div>
      <nav class="cmd" aria-label="国の仕事">
        {NAV.map(([k, icon, label]) => (
          <button type="button" key={k} class={`tab ${page === k ? 'on' : ''}`} aria-pressed={page === k} onClick={() => turnTo(k)}><Icon n={icon} /><span>{label}</span>{k === 'deck' && <small>{g.deck.length}</small>}{k === 'roster' && forks > 0 && <i class="dot" title="道を選べる者がいる">{forks}</i>}{k === 'roster' && !forks && idle > 0 && <small class="idle" title="待機中の人数">待{idle}</small>}</button>
        ))}
        <Btn kind="end" disabled={!mine} snd="click" onClick={askEnd}>{mine ? <span class="endlabel">ターン終了{g.actions > 0 && <small>行動 残り{g.actions}</small>}</span> : <>{last ? '天魔、降臨' : <><span class="spin" />他国の番</>}</>}</Btn>
      </nav>
      {turned && <StageNews g={g} />}
      {omen && <HeavenNews key={g.news.length} g={g} onLook={(t) => { setLook(null); setTimeout(() => { setLook(t); setSel(t); }); }} />}
      {extra === 'posts' && mine && !news && !rising && <AutoPost g={g} onClose={() => setExtra(null)} say={setToast} />}
      {letGo && mine && <LetGo g={g} t={letGo} onClose={() => setLetGo(null)} onDone={() => { const name = TERRITORIES[letGo].name; if (G.release(g, letGo)) { commit(); setToast(`${name}を手放した`); } setLetGo(null); }} />}
      {extra === 'acts' && <ActsInfo g={g} onClose={() => setExtra(null)} />}
      {extra === 'help' && <Help onClose={() => setExtra(null)} />}
      {extra === 'codex' && <Codex onClose={() => setExtra(null)} />}
      {extra === 'archive' && <Archive g={g} onClose={() => setExtra(null)} say={(t) => { setSel(null); setPage(null); setToast(t); }} />}
      {extra === 'endwarn' && <Modal title="本拠が無防備です" onClose={() => setExtra(null)} foot={<><Btn onClick={() => setExtra(null)}>戻る</Btn><Btn kind="danger" onClick={endTurn}>このまま終える</Btn></>}><p>{TERRITORIES[FACTIONS[g.player].capital!].name}に守将がいません。攻められると戦わずに落ち、その場で敗北となります。</p></Modal>}
      {assignFor && (assignFor.role === 'admin' ? <GovernModal g={g} t={assignFor.t} onClose={() => setAssignFor(null)} /> : <AssignModal g={g} t={assignFor.t} onClose={() => setAssignFor(null)} />)}
      {attack && mine && <PartyModal key={attack} g={g} title={`${TERRITORIES[attack].name}へ出陣`} pool={G.sortiePool(g)} foe={{ f: g.owner[attack], guard: G.guardOf(g, attack) }} foes={G.defenseParty(g, attack).map((u) => u.defId)}
        extra={<><LastSeat g={g} t={attack} /><Walls g={g} t={attack} />{G.seatOf(g, attack) && <PropsLeft g={g} f={G.seatOf(g, attack)!} />}</>} note={`出陣できるのは、待機中の者だけ。守備や内政に就く者は、「武将」の一覧で待機へ移すと選べる。${g.unpaid.length ? '俸禄を払えなかった者は、このターンは出陣しない。' : ''}${G.sortiePool(g).length < CONFIRMED.partySize ? '足りない分は足軽が補う。' : ''}`} size={CONFIRMED.partySize} onClose={() => setAttack(null)} go={<>出陣する<ActTag /></>} onGo={(ids) => { if (beginBattle(G.startAttack(g, attack, ids))) setAttack(null); }} />}
      {down && mine && <DescendModal g={g} t={down} onClose={() => setDown(null)} />}
      {g.phase === 'defenseSelect' && g.pending && <Defense g={g} />}
      {last && !rising && !aside && <Finale g={g} onAside={() => { setPage(null); setAside(true); }} />}
      {g.phase === 'result' && <Result g={g} />}
      {g.phase === 'event' && (g.event!.stage === 'party' ? <SiteFight g={g} /> : <SiteModal g={g} />)}
      {g.phase === 'shop' && !rising && <ShopScreen g={g} />}
      {visit && mine && <VisitModal g={g} t={visit} onClose={() => setVisit(null)} onDetail={() => { setSel(visit); setVisit(null); }} />}
    </main>
  );
}

/** Whose hands are free, always in sight on the map: nobody has to look through the lands to find out. */
function IdleBar({ g, onOpen, onHire, onPosts }: { g: GameState; onOpen: (id: string | null) => void; onHire: () => void; onPosts: () => void }) {
  const free = sortWarriors(g, G.reserves(g, g.player), 'duty'), count = (k: G.Duty) => free.filter((w) => G.dutyOf(g, w) === k).length, hurt = count('hurt'), unpaid = count('unpaid');
  return (
    <div class={`idlebar ${free.length ? '' : 'none'}`} role="group" aria-label="手の空いている武将">
      <button type="button" class="idlehead" onClick={() => onOpen(null)}><span class="duty d-ready"><Icon n={DUTY.ready.icon} />待機<b>{count('ready')}</b></span>{hurt > 0 && <span class="duty d-hurt"><Icon n={DUTY.hurt.icon} />療養<b>{hurt}</b></span>}{unpaid > 0 && <span class="duty d-unpaid"><Icon n={DUTY.unpaid.icon} />拒否<b>{unpaid}</b></span>}</button>
      {free.length ? <div class="idlers">{free.map((w) => <button type="button" key={w.id} class={G.dutyOf(g, w)} aria-label={`${WARRIORS[w.defId].name} Lv${w.level} HP${w.hp}/${G.maxHpOf(w)} ${DUTY[G.dutyOf(g, w)].name}`} onClick={() => onOpen(w.id)}><Face id={w.defId} f={w.faction} size={40} /><HpBar w={w} />{G.dutyOf(g, w) === 'hurt' && <Icon n="heart" />}{G.dutyOf(g, w) === 'unpaid' && <Icon n="gold" />}</button>)}</div>
        : <button type="button" class="idlenone" onClick={onHire}>待機中の者がいない。出陣は足軽だけになる</button>}
      {g.phase === 'player' && G.suggestPosts(g).length > 0 && <button type="button" class="idleauto" onClick={onPosts}><Icon n="fan" />おまかせ<small>配置</small></button>}
    </div>
  );
}
function TopBar({ g, open, onRealm, onStage, onActs }: { g: GameState; open: Page | null; onRealm: () => void; onStage: () => void; onActs: () => void }) {
  const { income, salary } = G.forecast(g), net = income - salary, short = G.shortfall(g) > 0;
  return (
    <header class="top">
      <div class="me"><Crest f={g.player} size={36} /><p><b>{FACTIONS[g.player].name}</b><span>第{g.turn}ターン</span></p></div>
      <button type="button" class={`purse-btn ${open === 'realm' ? 'on' : ''} ${short || g.unpaid.length ? 'short' : ''}`} aria-pressed={open === 'realm'} aria-label={`国の様子　金${fmt(g.money)}${short ? '　次のターンの俸禄が足りない' : ''}`} onClick={onRealm}><Icon n="gold" /><p><b><Count n={g.money} /></b><small class={net < 0 ? 'neg' : 'pos'}>{short ? '俸禄が不足' : `${net >= 0 ? '+' : ''}${fmt(net)}／ターン`}</small></p><i class="more" /></button>
      <StageButton g={g} on={open === 'stage'} onOpen={onStage} />
      <ActsButton g={g} onOpen={onActs} />
      <div class="powers" role="img" aria-label="各国の領地の数">
        {([g.player, ...MAJORS.filter((f) => f !== g.player), 'neutral'] as FactionId[]).map((f) => {
          const gone = g.eliminated.includes(f);
          return <span key={f} class={gone ? 'gone' : ''}><Crest f={f} size={22} /><b>{gone ? '滅' : <Count n={G.territoriesOf(g, f).length} />}</b></span>;
        })}
      </div>
    </header>
  );
}
function Deck({ g, onClose }: { g: GameState; onClose: () => void }) {
  return (
    <Modal title="札の束" sub={<span class="headnote">{g.deck.length}枚</span>} wide page onClose={onClose}>
      {(g.relics.length > 0 || g.omens.length > 0) && <><Head icon="star">家宝</Head><RelicList g={g} /><Head icon="deck">札</Head></>}
      <DeckView ids={g.deck} />
      <p class="note">3人の武将がこの束を共有して戦う。戦や逸話で得る札は1ターンに1枚まで。旅商人から買う札と、迷宮で見つけた札は別。{g.cardGained && '今ターンはすでに札を得た。'}</p>
      <Glossary ids={g.deck} />
    </Modal>
  );
}
