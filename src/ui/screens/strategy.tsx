import { useEffect, useState } from 'preact/hooks';
import { CONFIRMED, PROVISIONAL as P } from '../../data/config';
import { FACTIONS, MAJORS } from '../../data/factions';
import { mustChoose } from '../../data/growth';
import { TERRITORIES } from '../../data/territories';
import { availableSites, siteStatus } from '../../engine/sites';
import * as G from '../../engine/strategy';
import type { FactionId, GameState } from '../../engine/types';
import { DeckView, Glossary } from '../cards';
import { Btn, Count, Crest, fmt, Head, Icon, Modal } from '../kit';
import type { IconName } from '../icons';
import { MapView } from '../map';
import { RelicBar, RelicList } from '../relics';
import { sfx } from '../sfx';
import { beginBattle, commit } from '../store';
import { Codex } from './codex';
import { Realm, Chronicle } from './realm';
import { Help } from './help';
import { nextMilestone } from './levelup';
import { AssignModal, Defense, PartyModal, SiteFight } from './party';
import { Recruit } from './recruit';
import { Result } from './result';
import { Roster } from './roster';
import { Settings } from './settings';
import { ShopScreen } from './shop';
import { SiteModal, VisitModal } from './story';
import { TerritoryPanel } from './territory';

type Page = 'roster' | 'recruit' | 'deck' | 'log' | 'menu' | 'realm';
const NAV: Array<[Page, IconName, string]> = [['roster', 'warriors', '武将'], ['recruit', 'hire', '募兵'], ['deck', 'deck', '札'], ['log', 'log', '戦記'], ['menu', 'gear', '設定']];
export function Strategy({ g }: { g: GameState }) {
  const [sel, setSel] = useState<string | null>(null), [page, setPage] = useState<Page | null>(null), [extra, setExtra] = useState<null | 'help' | 'codex' | 'endwarn'>(null);
  const [assignFor, setAssignFor] = useState<string | null>(null), [attack, setAttack] = useState<string | null>(null);
  const [report, setReport] = useState<G.AiReport | null>(null), [toast, setToast] = useState('');
  const [visit, setVisit] = useState<string | null>(null), [look, setLook] = useState<string | null>(null);
  const rising = !!nextMilestone(g);

  useEffect(() => { // rival factions act one after another, with a pause so the player can follow
    if (g.phase !== 'ai' || rising) return;
    const t = setTimeout(() => {
      const r = G.stepAi(g);
      setReport(r);
      if (r?.conquered || g.phase === 'defenseSelect') sfx('drum');
      commit();
    }, !report ? 350 : report.territory ? 1500 : 650);
    return () => clearTimeout(t);
  }, [g.phase, g.queue.length, report, rising]);
  useEffect(() => {
    if (g.phase !== 'player' || !report) return;
    const t = setTimeout(() => setReport(null), 1200);
    return () => clearTimeout(t);
  }, [g.phase, report]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 2200); return () => clearTimeout(t); }, [toast]);

  const mine = g.phase === 'player', stories = mine ? availableSites(g) : [];
  // A signalling warrior is tapped to hear them out; every other space opens its details.
  const select = (t: string | null) => { if (t) sfx('click'); if (t && mine && siteStatus(g, t) === 'available') { setSel(null); setVisit(t); } else setSel(t); };
  const nextStory = () => { const t = stories[(stories.indexOf(look ?? '') + 1) % stories.length]; sfx('click'); setLook(null); setTimeout(() => setLook(t)); };
  const go = (t: string) => {
    if (G.guardOf(g, t)) return setAttack(t);
    const name = TERRITORIES[t].name;
    if (beginBattle(G.startAttack(g, t, []))) { sfx('win'); setToast(`守りのない${name}を無血で占領した`); }
  };
  const turnTo = (p: Page) => { sfx(page === p ? 'close' : 'open'); setSel(null); setPage(page === p ? null : p); };
  const close = () => setPage(null);
  const endTurn = () => { setPage(null); setExtra(null); setSel(null); setReport(null); sfx('drum'); G.endPlayerTurn(g); commit(); };
  const askEnd = () => (G.guardOf(g, FACTIONS[g.player].capital!) ? endTurn() : setExtra('endwarn'));
  const forks = G.roster(g, g.player).filter(mustChoose).length;
  return (
    <main class="strategy" style={{ '--c': FACTIONS[g.player].color, '--d': FACTIONS[g.player].dark }}>
      <TopBar g={g} open={page === 'realm'} onRealm={() => turnTo('realm')} />
      <div class="field">
        <MapView g={g} selected={sel} focus={mine ? look : report?.territory ?? null} onSelect={select} />
        <RelicBar g={g} />
        {stories.length > 0 && !sel && <button type="button" class="storypill" onClick={nextStory}><b>！</b>逸話の気配 {stories.length}</button>}
        {sel && <TerritoryPanel g={g} t={sel} onClose={() => setSel(null)} onAssign={() => setAssignFor(sel)} onAttack={() => go(sel)} onVisit={() => setVisit(sel)} onLook={setSel} />}
        {report?.text && !toast && <div class="report" role="status" key={report.text} style={{ '--c': report.faction ? FACTIONS[report.faction].color : '#8d7fa8' }}>{report.faction && <Crest f={report.faction} size={26} />}{report.text}</div>}
        {toast && <div class="report" role="status" style={{ '--c': FACTIONS[g.player].color }}>{toast}</div>}
        {page === 'roster' && <Roster g={g} onClose={close} />}
        {page === 'recruit' && <Recruit g={g} page onClose={close} />}
        {page === 'deck' && <Deck g={g} onClose={close} />}
        {page === 'realm' && <Realm g={g} onClose={close} />}
        {page === 'log' && <Chronicle g={g} onClose={close} />}
        {page === 'menu' && <Settings g={g} page onClose={close} onHelp={() => setExtra('help')} onCodex={() => setExtra('codex')} say={(t) => { setPage(null); setToast(t); }} />}
      </div>
      <nav class="cmd" aria-label="国の仕事">
        {NAV.map(([k, icon, label]) => (
          <button type="button" key={k} class={`tab ${page === k ? 'on' : ''}`} aria-pressed={page === k} onClick={() => turnTo(k)}><Icon n={icon} /><span>{label}</span>{k === 'deck' && <small>{g.deck.length}</small>}{k === 'roster' && forks > 0 && <i class="dot" title="道を選べる者がいる">{forks}</i>}</button>
        ))}
        <Btn kind="end" disabled={!mine} snd="click" onClick={askEnd}>{mine ? 'ターン終了' : <><span class="spin" />他国の番</>}</Btn>
      </nav>
      {extra === 'help' && <Help onClose={() => setExtra(null)} />}
      {extra === 'codex' && <Codex onClose={() => setExtra(null)} />}
      {extra === 'endwarn' && <Modal title="本拠が無防備です" onClose={() => setExtra(null)} foot={<><Btn onClick={() => setExtra(null)}>戻る</Btn><Btn kind="danger" onClick={endTurn}>このまま終える</Btn></>}><p>{TERRITORIES[FACTIONS[g.player].capital!].name}に守将がいません。攻められると戦わずに落ち、その場で敗北となります。</p></Modal>}
      {assignFor && <AssignModal g={g} t={assignFor} onClose={() => setAssignFor(null)} />}
      {attack && mine && <PartyModal key={attack} title={`${TERRITORIES[attack].name}へ出陣`} pool={G.reserves(g, g.player)} foe={{ f: g.owner[attack], guard: G.guardOf(g, attack) }} foes={G.defenseParty(g, attack).map((u) => u.defId)}
        note="配置中の武将は出陣できない。" size={CONFIRMED.partySize} onClose={() => setAttack(null)} onGo={(ids) => { if (beginBattle(G.startAttack(g, attack, ids))) setAttack(null); }} />}
      {g.phase === 'defenseSelect' && g.pending && <Defense g={g} />}
      {g.phase === 'bossSelect' && !rising && <PartyModal title="天より来たる者" pool={G.roster(g, g.player)} size={CONFIRMED.partySize} boss note={`傷は戦のあとも残る。休めば、全員のHPが最大の${P.recoveryPct}%ずつ回復する。`} onRest={() => { G.restBeforeBoss(g); commit(); }} onGo={(ids) => beginBattle(G.startBoss(g, ids))} />}
      {g.phase === 'result' && <Result g={g} />}
      {g.phase === 'event' && (g.event!.stage === 'party' ? <SiteFight g={g} /> : <SiteModal g={g} />)}
      {g.phase === 'shop' && !rising && <ShopScreen g={g} />}
      {visit && mine && <VisitModal g={g} t={visit} onClose={() => setVisit(null)} onDetail={() => { setSel(visit); setVisit(null); }} />}
    </main>
  );
}

function TopBar({ g, open, onRealm }: { g: GameState; open: boolean; onRealm: () => void }) {
  const { income, salary } = G.forecast(g), net = income - salary;
  return (
    <header class="top">
      <div class="me"><Crest f={g.player} size={36} /><p><b>{FACTIONS[g.player].name}</b><span>第{g.turn}ターン</span></p></div>
      <button type="button" class={`purse-btn ${open ? 'on' : ''}`} aria-pressed={open} aria-label={`国の様子　金${fmt(g.money)}`} onClick={onRealm}><Icon n="gold" /><p><b class={g.money < 0 ? 'neg' : ''}><Count n={g.money} /></b><small class={net < 0 ? 'neg' : 'pos'}>{net >= 0 ? '+' : ''}{fmt(net)}／ターン</small></p><i class="more" /></button>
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
      <p class="note">3人の武将がこの束を共有して戦う。戦や逸話で得る札は1ターンに1枚まで。旅商人から買う札は別。{g.cardGained && '今ターンはすでに札を得た。'}</p>
      <Glossary ids={g.deck} />
    </Modal>
  );
}
