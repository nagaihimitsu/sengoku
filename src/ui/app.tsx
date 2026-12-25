import { useEffect, useState } from 'preact/hooks';
import mapUrl from '../assets/map.webp';
import { CARDS, SCHOOL_OF } from '../data/cards';
import { CONFIRMED, PROVISIONAL as P } from '../data/config';
import { FACTIONS, MAJORS } from '../data/factions';
import { TERRITORIES } from '../data/territories';
import { foeOf } from '../data/foes';
import { describeLeader, SCHOOL, SCHOOL_NOTE } from '../data/text';
import { WARRIORS } from '../data/warriors';
import { statsAt } from '../engine/battle';
import { availableSites, siteStatus, startSiteFight } from '../engine/sites';
import * as G from '../engine/strategy';
import type { FactionId, GameState, MajorId, WarriorState } from '../engine/types';
import { BattleScreen } from './battle';
import { Codex } from './codex';
import { Btn, CardChoice, CardPile, captureRule, Chip, fmt, Glossary, HpBar, Modal, Skills, Sprite, StatRow, WarriorDetail, WarriorRow } from './common';
import { MapView } from './map';
import { RelicBar, RelicLine, RelicList, ShopScreen, SiteModal, SiteNote, VisitModal } from './places';
import { sfx, soundOn, toggleSound } from './sfx';
import { beginBattle, commit, load, peek, recruiting, save, showRecruit, start, toTitle, useGame } from './store';

export function App() {
  const g = useGame();
  if (!g) return <Title />;
  if (g.phase === 'gameover' || g.phase === 'victory') return <Ending g={g} />;
  return <>{g.phase === 'battle' ? <BattleScreen g={g} key="battle" /> : <Strategy g={g} key="map" />}{recruiting.open && <Recruit g={g} />}</>;
}

// ---------- title ----------
const LEADERS: Record<MajorId, string[]> = { red: ['akane', 'enjou', 'gondou'], blue: ['shizuku', 'kaidou', 'isogai'], yellow: ['kohaku', 'kinjou', 'raizan'] };
function Title() {
  const [f, setF] = useState<MajorId>('blue');
  const auto = peek('auto'), manual = peek('manual');
  const [help, setHelp] = useState(false), [codex, setCodex] = useState(false);
  const label = (s: GameState) => `${FACTIONS[s.player].name}・第${s.turn}ターン`;
  return (
    <main class="title" style={{ backgroundImage: `url(${mapUrl})` }}>
      <div class="logo"><h1>天下布札</h1><p>国を獲り、将を束ね、札で討て</p></div>
      <section class="win picker" style={{ '--c': FACTIONS[f].color, '--d': FACTIONS[f].dark }}>
        <h2>どの国を率いる？</h2>
        <div class="banners">
          {MAJORS.map((m) => (
            <button type="button" key={m} class={`flag ${m === f ? 'on' : ''}`} aria-pressed={m === f} data-faction={m} style={{ '--c': FACTIONS[m].color, '--d': FACTIONS[m].dark }} onClick={() => { sfx('drum'); setF(m); }}>
              <span class="trio">{LEADERS[m].map((id) => <Sprite key={id} id={id} size={72} />)}</span><b>{FACTIONS[m].name}</b><small>本拠　{TERRITORIES[FACTIONS[m].capital!].name}</small>
            </button>
          ))}
        </div>
        <p class="intro">{FACTIONS[f].intro}<br /><b>{SCHOOL[SCHOOL_OF[f]]}</b>　{SCHOOL_NOTE[SCHOOL_OF[f]].replace(/^[^。]*。/, '')}</p>
        <div class="row">
          <Btn kind="primary" onClick={() => start(f)}>{FACTIONS[f].name}で始める</Btn>
          {auto && auto.phase !== 'gameover' && auto.phase !== 'victory' && <Btn onClick={() => load('auto')}>続きから（{label(auto)}）</Btn>}
          {manual && <Btn onClick={() => load('manual')}>記録を読む（{label(manual)}）</Btn>}
          <Btn onClick={() => setHelp(true)}>遊び方</Btn><Btn onClick={() => setCodex(true)}>図鑑</Btn>
        </div>
      </section>
      {help && <Help onClose={() => setHelp(false)} />}{codex && <Codex onClose={() => setCodex(false)} />}
    </main>
  );
}

// ---------- strategy ----------
type Panel = null | 'roster' | 'deck' | 'economy' | 'log' | 'menu' | 'help' | 'codex' | 'endwarn';
function Strategy({ g }: { g: GameState }) {
  const [sel, setSel] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [assignFor, setAssignFor] = useState<string | null>(null);
  const [attack, setAttack] = useState<string | null>(null);
  const [report, setReport] = useState<G.AiReport | null>(null);
  const [toast, setToast] = useState('');
  const [visit, setVisit] = useState<string | null>(null);
  const [look, setLook] = useState<string | null>(null);

  useEffect(() => { // rival factions act one after another, with a pause so the player can follow
    if (g.phase !== 'ai') return;
    const t = setTimeout(() => {
      const r = G.stepAi(g);
      setReport(r);
      if (r?.conquered || g.phase === 'defenseSelect') sfx('drum');
      commit();
    }, !report ? 350 : report.territory ? 1500 : 650);
    return () => clearTimeout(t);
  }, [g.phase, g.queue.length, report]);
  useEffect(() => {
    if (g.phase !== 'player' || !report) return;
    const t = setTimeout(() => setReport(null), 1200);
    return () => clearTimeout(t);
  }, [g.phase, report]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 2200); return () => clearTimeout(t); }, [toast]);

  const mine = g.phase === 'player', stories = mine ? availableSites(g) : [];
  // A signalling warrior is tapped to hear them out; every other space opens its details.
  const select = (t: string | null) => { if (t && mine && siteStatus(g, t) === 'available') { setSel(null); setVisit(t); } else setSel(t); };
  const nextStory = () => { const t = stories[(stories.indexOf(look ?? '') + 1) % stories.length]; sfx('click'); setLook(null); setTimeout(() => setLook(t)); };
  const go = (t: string) => {
    if (G.guardOf(g, t)) return setAttack(t);
    const name = TERRITORIES[t].name;
    if (beginBattle(G.startAttack(g, t, []))) { sfx('win'); setToast(`守りのない${name}を無血で占領した`); }
  };
  const endTurn = () => { setPanel(null); setSel(null); setReport(null); G.endPlayerTurn(g); commit(); };
  const askEnd = () => (G.guardOf(g, FACTIONS[g.player].capital!) ? endTurn() : setPanel('endwarn'));
  return (
    <main class="strategy" style={{ '--c': FACTIONS[g.player].color, '--d': FACTIONS[g.player].dark }}>
      <TopBar g={g} />
      <div class="field">
        <MapView g={g} selected={sel} focus={mine ? look : report?.territory ?? null} onSelect={select} />
        <RelicBar g={g} />
        {stories.length > 0 && <button type="button" class="storypill" onClick={nextStory}><b>！</b>逸話の気配 {stories.length}</button>}
        {sel && <TerritoryPanel g={g} t={sel} onClose={() => setSel(null)} onAssign={() => setAssignFor(sel)} onAttack={() => go(sel)} onVisit={() => setVisit(sel)} />}
        {report?.text && !toast && <div class="report" role="status" style={{ '--c': report.faction ? FACTIONS[report.faction].color : '#fff' }}>{report.text}</div>}
        {toast && <div class="report" role="status">{toast}</div>}
      </div>
      <nav class="cmd">
        <Btn onClick={() => setPanel('roster')}>武将</Btn><Btn onClick={() => showRecruit(true)}>募兵</Btn><Btn onClick={() => setPanel('deck')}>札<small>{g.deck.length}</small></Btn>
        <Btn onClick={() => setPanel('economy')}>収支</Btn><Btn onClick={() => setPanel('log')}>戦記</Btn><Btn onClick={() => setPanel('menu')}>設定</Btn>
        <Btn kind="primary end" disabled={!mine} onClick={askEnd}>{mine ? 'ターン終了' : '他国の番…'}</Btn>
      </nav>
      {panel === 'roster' && <Roster g={g} onClose={() => setPanel(null)} />}
      {panel === 'deck' && <Modal title={`札の束（${g.deck.length}枚）`} wide onClose={() => setPanel(null)}><h3>家宝</h3><RelicList g={g} /><h3>札</h3><p class="note">3人の武将がこの束を共有して戦う。戦や逸話で得る札は1ターンに1枚まで。旅商人から買う札は別。{g.cardGained && '今ターンはすでに札を得た。'}</p><CardPile ids={g.deck} /><Glossary ids={g.deck} /></Modal>}
      {panel === 'economy' && <Economy g={g} onClose={() => setPanel(null)} />}
      {panel === 'log' && <Modal title="戦記" onClose={() => setPanel(null)}><ul class="log">{g.log.map((l, i) => <li key={i} class={l.important ? 'big' : ''} style={{ '--c': l.faction ? FACTIONS[l.faction].color : '#888' }}><small>第{l.turn}ターン</small>{l.text}</li>)}</ul></Modal>}
      {panel === 'help' && <Help onClose={() => setPanel(null)} />}
      {panel === 'codex' && <Codex onClose={() => setPanel(null)} />}
      {panel === 'menu' && <Menu g={g} onClose={() => setPanel(null)} onHelp={() => setPanel('help')} onCodex={() => setPanel('codex')} say={(t) => { setPanel(null); setToast(t); }} />}
      {panel === 'endwarn' && <Modal title="本拠が無防備です" onClose={() => setPanel(null)} foot={<><Btn onClick={() => setPanel(null)}>戻る</Btn><Btn kind="danger" onClick={endTurn}>このまま終える</Btn></>}><p>{TERRITORIES[FACTIONS[g.player].capital!].name}に守将がいません。攻められると戦わずに落ち、その場で敗北となります。</p></Modal>}
      {assignFor && <AssignModal g={g} t={assignFor} onClose={() => setAssignFor(null)} />}
      {attack && g.phase === 'player' && <PartyModal key={attack} title={`${TERRITORIES[attack].name}へ出陣`} pool={G.reserves(g, g.player)} foe={{ f: g.owner[attack], guard: G.guardOf(g, attack) }} foes={G.defenseParty(g, attack).map((u) => u.defId)}
        note="配置中の武将は出陣できない。" size={CONFIRMED.partySize} onClose={() => setAttack(null)} onGo={(ids) => { const ok = beginBattle(G.startAttack(g, attack, ids)); if (ok) setAttack(null); }} />}
      {g.phase === 'defenseSelect' && g.pending && <Defense g={g} />}
      {g.phase === 'bossSelect' && <PartyModal title="天より来たる者" pool={G.roster(g, g.player)} size={CONFIRMED.partySize} boss note={`傷は戦のあとも残る。休めば、全員のHPが最大の${P.recoveryPct}%ずつ回復する。`} onRest={() => { G.restBeforeBoss(g); commit(); }} onGo={(ids) => beginBattle(G.startBoss(g, ids))} />}
      {g.phase === 'result' && <Result g={g} />}
      {g.phase === 'event' && (g.event!.stage === 'party' ? <SiteFight g={g} /> : <SiteModal g={g} />)}
      {g.phase === 'shop' && <ShopScreen g={g} />}
      {visit && mine && <VisitModal g={g} t={visit} onClose={() => setVisit(null)} onDetail={() => { setSel(visit); setVisit(null); }} />}
    </main>
  );
}

function TopBar({ g }: { g: GameState }) {
  const { income, salary } = G.forecast(g), net = income - salary;
  return (
    <header class="top">
      <div class="me"><b>{FACTIONS[g.player].name}</b><span>第{g.turn}ターン</span></div>
      <dl>
        <div><dt>金</dt><dd class={g.money < 0 ? 'neg' : ''}>{fmt(g.money)}<small class={net < 0 ? 'neg' : 'pos'}>{net >= 0 ? '+' : ''}{fmt(net)}</small></dd></div>
        <div><dt>領地</dt><dd>{G.territoriesOf(g, g.player).length}</dd></div>
        <div><dt>武将</dt><dd>{G.roster(g, g.player).length}</dd></div>
        <div><dt>落とした本拠</dt><dd>{g.conqueredCapitals.length}/2</dd></div>
      </dl>
      <div class="rivals">
        {[...MAJORS.filter((f) => f !== g.player), 'neutral' as FactionId].map((f) => (
          <span key={f} class={g.eliminated.includes(f) ? 'gone' : ''} style={{ '--c': FACTIONS[f].color, '--d': FACTIONS[f].dark }}><b>{FACTIONS[f].short}</b>{g.eliminated.includes(f) ? '滅亡' : <>領{G.territoriesOf(g, f).length}<em>将{G.roster(g, f).length}</em></>}</span>
        ))}
      </div>
    </header>
  );
}

function TerritoryPanel({ g, t, onClose, onAssign, onAttack, onVisit }: { g: GameState; t: string; onClose: () => void; onAssign: () => void; onAttack: () => void; onVisit: () => void }) {
  const d = TERRITORIES[t], f = g.owner[t], guard = G.guardOf(g, t), own = f === g.player, can = G.canAttack(g, t);
  const reach = G.targetsOf(g, g.player).includes(t);
  return (
    <aside class="win tpanel" style={{ '--c': FACTIONS[f].color }}>
      <header><h2>{d.name}{d.capital && <i class="cap">本拠</i>}{d.kind === 'landmark' && <i class="cap">名所</i>}</h2><Chip f={f} /><button type="button" class="x" aria-label="閉じる" onClick={onClose}>×</button></header>
      <div class="body">
        <div class="guard">
          {guard ? <><span class="face" style={{ background: FACTIONS[f].dark }}><Sprite id={guard.defId} size={64} flip={!own} /></span><p><small>守将　Lv{guard.level}</small><b>{WARRIORS[guard.defId].name}</b><HpBar w={guard} /><small>大将技　{describeLeader(WARRIORS[guard.defId].leaderSkill)}</small></p></>
            : <p class="warn"><b>守将なし</b><small>{own ? '攻められると戦わずに奪われる' : '戦わずに占領できる'}</small></p>}
        </div>
        {!own && guard && <Lineup ids={G.defenseParty(g, t).map((u) => u.defId)} name={G.bandOf(guard)?.name} tip={G.bandOf(guard)?.tip ?? foeOf(guard.defId).tip} />}
        <SiteNote g={g} t={t} onVisit={onVisit} />
        {d.bonus && <p class="boon"><b>名所の加護</b>　{describeLeader({ mods: d.bonus })}<br /><small>{own ? '自国の戦すべてで働いている' : '領有すると、自国の戦すべてで働く'}</small></p>}
        <dl class="facts"><div><dt>基本収入</dt><dd>{fmt(d.income)}</dd></div><div><dt>実収入</dt><dd>{fmt(G.territoryIncome(g, t))}</dd></div><div><dt>統治</dt><dd>安定</dd></div></dl>
        <p class="adj"><small>隣接</small>{d.adjacent.map((a) => <span key={a} style={{ '--c': FACTIONS[g.owner[a]].color }}>{TERRITORIES[a].name}</span>)}</p>
        {own ? <Btn kind="primary" disabled={g.phase !== 'player'} onClick={onAssign}>{guard ? '守将を替える' : '守将を置く'}</Btn>
          : <Btn kind="danger" disabled={!can} onClick={onAttack}>{can ? (guard ? '攻め込む' : '占領する') : !reach ? '自領に隣接していない' : g.attacked ? '出陣は1ターンに1度まで' : '他国の番'}</Btn>}
      </div>
    </aside>
  );
}

/** Who will be met, and one line of advice. */
function Lineup({ ids, name, tip }: { ids: string[]; name?: string; tip: string }) {
  return <div class="lineup"><p>{name && <b>{name}</b>}<small>{tip}</small></p><div>{ids.map((id, i) => <span key={i}><Sprite id={id} size={44} flip /><small>{WARRIORS[id].name.split(' ')[0]}</small></span>)}</div></div>;
}
function AssignModal({ g, t, onClose }: { g: GameState; t: string; onClose: () => void }) {
  const cur = G.guardOf(g, t);
  const set = (id: string, tid: string | null) => { G.assign(g, id, tid); commit(); onClose(); };
  const list = G.roster(g, g.player).sort((a, b) => Number(!!a.territory) - Number(!!b.territory));
  return (
    <Modal title={`${TERRITORIES[t].name}の守将`} onClose={onClose} foot={cur && <Btn onClick={() => set(cur.id, null)}>守将を外す</Btn>}>
      <p class="note">守将は収入を増減させ、攻められると大将として戦う。配置中は出陣できない。</p>
      <div class="wlist">{list.map((w) => <WarriorRow key={w.id} w={w} on={w.id === cur?.id} badge={w.id === cur?.id ? '現在' : ''} onClick={() => set(w.id, t)} />)}</div>
    </Modal>
  );
}

const strongest = (a: WarriorState, b: WarriorState) => G.unitPower({ warriorId: null, defId: b.defId, level: b.level, hp: b.hp }) - G.unitPower({ warriorId: null, defId: a.defId, level: a.level, hp: a.hp });
const DEEP = 0.4; // below this share of HP the party screen warns
interface PartyProps {
  title: string; pool: WarriorState[]; size: number; fixed?: WarriorState; note?: string; boss?: boolean;
  foe?: { f: FactionId; guard: WarriorState | null }; intro?: string; foes?: string[]; onGo: (ids: string[]) => void; onClose?: () => void; onRest?: () => void;
}
function PartyModal({ title, pool, size, fixed, note, foe, boss, intro, foes, onGo, onClose, onRest }: PartyProps) {
  const need = Math.min(size, pool.length);
  const sorted = [...pool].sort(strongest);
  const [ids, setIds] = useState<string[]>(() => sorted.slice(0, need).map((w) => w.id));
  const picked = ids.map((id) => pool.find((w) => w.id === id)!).filter(Boolean);
  const party = fixed ? [fixed, ...picked] : picked;
  const leader = party[0], hurt = party.filter((w) => G.hpShare(w) < DEEP);
  const toggle = (id: string) => setIds((o) => (o.includes(id) ? o.filter((x) => x !== id) : o.length < need ? [...o, id] : [...o.slice(0, -1), id]));
  return (
    <Modal title={title} wide onClose={onClose} foot={<>{onClose && <Btn onClick={onClose}>やめる</Btn>}{onRest && <Btn onClick={onRest}>1ターン休む</Btn>}<Btn kind="danger" disabled={picked.length !== need} onClick={() => onGo(ids)}>{picked.length === need ? '戦を始める' : `あと${need - picked.length}人`}</Btn></>}>
      {boss && <div class="omen"><Sprite id="tenma" size={144} /><p>二つの国を平らげ、天下は統一された。<br />その時、天が裂け、異形の神が舞い降りる。<br /><b>天魔アマツカミを討て。</b></p></div>}
      {intro && <p class="story">{intro}</p>}
      {foe?.guard && <p class="foe"><Chip f={foe.f} /><Sprite id={foe.guard.defId} size={48} flip /><span>敵大将　<b>{WARRIORS[foe.guard.defId].name}</b>　Lv{foe.guard.level}<br /><HpBar w={foe.guard} /><small>{describeLeader(WARRIORS[foe.guard.defId].leaderSkill)}</small></span></p>}
      {foes && <Lineup ids={foes} name={foe?.guard ? G.bandOf(foe.guard)?.name : undefined} tip={(foe?.guard && G.bandOf(foe.guard)?.tip) || foeOf(foes[0]).tip} />}
      <div class="slots">
        {Array.from({ length: CONFIRMED.partySize }, (_, i) => {
          const w = party[i];
          return <button type="button" key={i} class={`slot ${i === 0 ? 'leader' : ''}`} disabled={!w || i === 0 || !!fixed} onClick={() => { sfx('click'); setIds([w.id, ...ids.filter((x) => x !== w.id)]); }}>
            <i>{i === 0 ? '大将' : w && !fixed ? '大将にする' : '供'}</i>{w ? <Sprite id={w.defId} size={72} /> : <Sprite id="ashigaru" size={72} />}<b>{w ? WARRIORS[w.defId].name : i >= need + (fixed ? 1 : 0) ? '足軽（補充）' : '未選択'}</b>{w && <HpBar w={w} />}</button>;
        })}
      </div>
      {leader && <p class="leadskill"><b class="tag lead">大将技</b><strong>{WARRIORS[leader.defId].leaderSkill.name}</strong>　{describeLeader(WARRIORS[leader.defId].leaderSkill)}</p>}
      {hurt.length > 0 && <p class="bad">深手を負っている：{hurt.map((w) => WARRIORS[w.defId].name).join('、')}。このまま戦うと、力尽きて討死するおそれがある。</p>}
      {note && <p class="note">{note}</p>}
      <div class="wlist">{sorted.map((w) => <WarriorRow key={w.id} w={w} on={ids.includes(w.id)} badge={!fixed && ids[0] === w.id ? '大将' : ids.includes(w.id) ? '選択' : ''} onClick={() => toggle(w.id)} />)}</div>
    </Modal>
  );
}
function Defense({ g }: { g: GameState }) {
  const p = g.pending!, guard = G.guardOf(g, p.territory)!;
  const foe = g.warriors[p.party[0]];
  return <PartyModal title={`${TERRITORIES[p.territory].name}を守れ！`} fixed={guard} size={CONFIRMED.partySize - 1} foe={{ f: p.attacker, guard: foe }} note="守将が大将となる。加勢する2人を選べ。他の領地の守将も駆けつけられる。"
    pool={G.roster(g, g.player).filter((w) => w.id !== guard.id)} onGo={(ids) => beginBattle(G.startDefense(g, ids))} />;
}

function SiteFight({ g }: { g: GameState }) {
  const e = g.event!, x = e.todo[0], guard = G.guardOf(g, e.site)!;
  if (x?.t !== 'fight') return null;
  return <PartyModal title={`${TERRITORIES[e.site].name}の変事`} fixed={guard} size={CONFIRMED.partySize - 1} intro={e.text} foes={x.foes} note="この地の守将が大将となる。加勢する2人を選べ。負けても領地は失わない。"
    pool={G.roster(g, g.player).filter((w) => w.id !== guard.id)} onGo={(ids) => beginBattle(startSiteFight(g, ids))} />;
}

function Result({ g }: { g: GameState }) {
  const r = g.result!, [card, setCard] = useState<string | null>(null), [relic, setRelic] = useState<string | null>(null);
  const choice = r.capitalBonus && r.relics.length > 0, offers = r.cards.length > 0 || choice;
  const name = (id: string) => WARRIORS[(g.warriors[id] ?? { defId: id.split('#')[0] }).defId].name;
  const place = r.territory ? TERRITORIES[r.territory].name : '';
  const title = r.kind === 'event' ? (r.won ? `${place}で勝利！` : `${place}で敗れた…`) : r.kind === 'boss' ? (r.won ? '天魔、討伐！' : '敗北…') : r.won ? (r.kind === 'offense' ? `${place}を制圧！` : `${place}を守り抜いた！`) : r.kind === 'offense' ? '攻略失敗…' : `${place}を失った…`;
  const p = G.params(g);
  const done = (c: string | null, x: string | null = null) => { G.closeResult(g, c, x); commit(); };
  return (
    <Modal title={title} wide foot={offers ? <><Btn onClick={() => done(null)}>{choice ? '何も取らずに進む' : '札を取らずに進む'}</Btn><Btn kind="primary" disabled={!card && !relic} onClick={() => done(card, relic)}>{card && relic ? '札と宝を得る' : relic ? 'この宝を得る' : 'この札を得る'}</Btn></> : <Btn kind="primary" onClick={() => done(null)}>進む</Btn>}>
      {r.eliminated && r.won && <p class="fanfare"><b>{FACTIONS[r.eliminated].name}、滅亡！</b><br />その全領地が我が国のものとなった。</p>}
      {r.capitalBonus && <p class="fanfare bonus">敵本拠を落とした恩恵<br /><b>気力 {p.energy}／合　初期手札 {p.draw}枚　霊力回復 {p.manaRegen}／合</b></p>}
      {r.captured.length > 0 && <p class="good">捕縛：{r.captured.map(name).join('、')}　<small>我が軍に加わった</small></p>}
      {r.lostCaptured.length > 0 && <p class="bad">敵に捕らわれた：{r.lostCaptured.map(name).join('、')}</p>}
      {r.curses.length > 0 && <p class="bad">呪い札が束に加わった：{r.curses.map((id) => CARDS[id].name).join('、')}</p>}
      {r.dead.length > 0 && <p class="bad">討死：{r.dead.map(name).join('、')}</p>}
      {r.exp.length > 0 && <div class="exps">{r.exp.map((e) => <div key={e.warriorId}><Sprite id={g.warriors[e.warriorId].defId} size={48} /><span>{name(e.warriorId)}<br /><small>経験 +{e.gained}</small>{G.usable(g.warriors[e.warriorId]) && <HpBar w={g.warriors[e.warriorId]} />}</span>{e.levels > 0 && <b>Lv{e.level}！</b>}</div>)}</div>}
      {r.gold !== 0 && <p class={r.gold > 0 ? 'good' : 'bad'}>{r.gold > 0 ? `金${fmt(r.gold)}を得た` : `金${fmt(-r.gold)}を盗まれた`}</p>}
      {!choice && r.relics.length > 0 && <div class="spoil"><h3>戦利品</h3>{r.relics.map((id) => <RelicLine key={id} id={id} />)}</div>}
      {choice && <><h3>天下の宝を1つ選べ</h3><div class="treasures">{r.relics.map((id) => <button type="button" key={id} class={`ware ${relic === id ? 'on' : ''}`} aria-pressed={relic === id} onClick={() => { sfx('click'); setRelic(relic === id ? null : id); }}><RelicLine id={id} /></button>)}</div></>}
      {r.cards.length > 0 && <><h3>札を1枚選べ</h3><CardChoice ids={r.cards} value={card} onPick={setCard} /></>}
      {r.cardBlocked && <p class="note">このターンはすでに札を得ているため、新たな札は得られない。</p>}
    </Modal>
  );
}
function Roster({ g, onClose }: { g: GameState; onClose: () => void }) {
  const [f, setF] = useState<FactionId>(g.player);
  const list = Object.values(g.warriors).filter((w) => w.faction === f && (w.status !== 'dead' || G.isNamed(w.defId))).sort((a, b) => Number(!G.usable(a)) - Number(!G.usable(b)) || strongest(a, b));
  const [id, setId] = useState<string | null>(null);
  const [place, setPlace] = useState(false);
  const w = list.find((x) => x.id === id) ?? list[0];
  const own = w && w.faction === g.player && G.usable(w) && g.phase === 'player';
  return (
    <Modal title="武将名鑑" wide onClose={onClose}>
      <div class="tabs">{([g.player, ...MAJORS.filter((m) => m !== g.player), 'neutral'] as FactionId[]).map((m) => <button type="button" key={m} class={m === f ? 'on' : ''} style={{ '--c': FACTIONS[m].color }} onClick={() => { setF(m); setId(null); setPlace(false); }}>{FACTIONS[m].name}</button>)}</div>
      {!w ? <p>武将はいない。</p> : (
        <div class="split">
          <div>
            <WarriorDetail w={w} />
            {own && !place && <div class="row"><Btn kind="primary" onClick={() => setPlace(true)}>領地に配置する</Btn>{w.territory && <Btn onClick={() => { G.assign(g, w.id, null); commit(); }}>待機に戻す</Btn>}</div>}
            {own && place && <div class="places"><p class="note">配置先を選ぶ（すでに守将がいれば交代する）</p>{G.territoriesOf(g, g.player).map((t) => { const q = G.guardOf(g, t); return <Btn key={t} disabled={q?.id === w.id} onClick={() => { G.assign(g, w.id, t); setPlace(false); commit(); }}>{TERRITORIES[t].name}<small>{q ? WARRIORS[q.defId].name : '空き'}</small></Btn>; })}</div>}
          </div>
          <div class="wlist one">{list.map((x) => <WarriorRow key={x.id} w={x} on={x.id === w.id} badge={x.status === 'dead' ? '討死' : x.status === 'ronin' ? '流浪' : ''} onClick={() => { setId(x.id); setPlace(false); }} />)}</div>
        </div>
      )}
    </Modal>
  );
}
/** Ordinary people for hire. Opens over any screen, also in the middle of a battle. */
function Recruit({ g }: { g: GameState }) {
  const list = G.recruitsOf(g.player).sort((a, b) => G.recruitPrice(g, a) - G.recruitPrice(g, b));
  const [id, setId] = useState(() => list.find((x) => G.canRecruit(g, x)) ?? list[0]);
  const [said, setSaid] = useState('');
  const d = WARRIORS[id], level = G.recruitLevel(g), price = G.recruitPrice(g, id), owned = G.ownsKind(g, id), { income, salary } = G.forecast(g);
  const hire = () => { if (G.recruit(g, id)) { sfx('capture'); setSaid(`${d.name}が加わった。待機中の武将として、すぐ配置や出陣ができる。`); commit(); } };
  return (
    <div class="over">
      <Modal title="募兵" wide onClose={() => showRecruit(false)} foot={<><span class="purse">所持金 <b>{fmt(g.money)}</b></span><Btn onClick={() => showRecruit(false)}>閉じる</Btn><Btn kind="gold" disabled={!G.canRecruit(g, id)} onClick={hire}>{owned ? '雇用中' : g.money < price ? '金が足りない' : <>{d.name}を雇う<small class="nb">金{fmt(price)}</small></>}</Btn></>}>
        <p class="note" role="status">{said || (g.phase === 'battle' ? '戦いの最中に雇った者は、次の戦から使える。' : `${FACTIONS[g.player].name}の者と、どの国にも属さない者を雇える。同じ者は1人まで。討死などで失えば、また雇える。名のある武将は戦で捕縛して仲間にする。`)}</p>
        <div class="split hiring">
          <div class="wdetail">
            <div class="whead"><div class="portrait" style={{ background: FACTIONS[g.player].dark }}><Sprite id={id} size={96} /></div><div><small>{d.title}</small><h3>{d.name}</h3><p>Lv{level}　{d.growthLabel}</p></div></div>
            <StatRow id={id} level={level} />
            <p class="kv"><span>支度金 <b>{fmt(price)}</b></span><span>俸禄 <b>{fmt(d.salary)}</b>／ターン</span><span>今の差引 {fmt(income - salary)}／ターン</span></p>
            <Skills id={id} />
          </div>
          <div class="wlist one">{list.map((x) => {
            const st = statsAt(x, level), have = G.ownsKind(g, x), cost = G.recruitPrice(g, x);
            return <button type="button" key={x} class={`wrow ${x === id ? 'on' : ''} ${have ? 'have' : ''}`} aria-pressed={x === id} onClick={() => { sfx('click'); setSaid(''); setId(x); }}>
              <span class="face"><Sprite id={x} size={48} /></span><span class="winfo"><b>{WARRIORS[x].name}</b><small>体{st.hp} 攻{st.atk} 防{st.def} 運{st.luck} 収{st.income}%</small></span>
              <span class={`price ${have ? 'sold' : g.money < cost ? 'short' : ''}`}>{have ? '雇用中' : `金${fmt(cost)}`}</span></button>;
          })}</div>
        </div>
      </Modal>
    </div>
  );
}
function Economy({ g, onClose }: { g: GameState; onClose: () => void }) {
  const { income, salary } = G.forecast(g), boons = G.territoriesOf(g, g.player).filter((t) => TERRITORIES[t].bonus);
  return (
    <Modal title="収支" onClose={onClose}>
      <dl class="facts big"><div><dt>収入</dt><dd class="pos">+{fmt(income)}</dd></div><div><dt>俸禄</dt><dd class="neg">-{fmt(salary)}</dd></div><div><dt>差引／ターン</dt><dd class={income < salary ? 'neg' : 'pos'}>{fmt(income - salary)}</dd></div></dl>
      {boons.length > 0 && <><h3>名所の加護</h3><table><tbody>{boons.map((t) => <tr key={t}><td>{TERRITORIES[t].name}</td><td>{describeLeader({ mods: TERRITORIES[t].bonus! })}</td></tr>)}</tbody></table></>}
      {(G.perk(g, 'incomePct') > 0 || G.perk(g, 'salaryPct') > 0) && <p class="note">上の合計には家宝の効果（収入+{G.perk(g, 'incomePct')}%、俸禄-{G.perk(g, 'salaryPct')}%）を含む。</p>}
      <h3>領地の収入</h3>
      <table><thead><tr><th>領地</th><th>守将</th><th>基本×倍率</th><th>実収入</th></tr></thead><tbody>
        {G.territoriesOf(g, g.player).map((t) => { const q = G.guardOf(g, t), v = G.territoryIncome(g, t); return <tr key={t}><td>{TERRITORIES[t].name}</td><td>{q ? WARRIORS[q.defId].name : 'なし'}</td><td>{TERRITORIES[t].income}×{Math.round((v / TERRITORIES[t].income) * 100)}%</td><td>{fmt(v)}</td></tr>; })}
      </tbody></table>
      <h3>武将の俸禄</h3>
      <table><tbody>{G.roster(g, g.player).map((w) => <tr key={w.id}><td>{WARRIORS[w.defId].name}</td><td>{fmt(WARRIORS[w.defId].salary)}</td></tr>)}</tbody></table>
    </Modal>
  );
}
function Menu({ g, onClose, onHelp, onCodex, say }: { g: GameState; onClose: () => void; onHelp: () => void; onCodex: () => void; say: (t: string) => void }) {
  const [snd, setSnd] = useState(soundOn());
  const m = peek('manual');
  return (
    <Modal title="設定と記録" onClose={onClose}>
      <div class="menu">
        <Btn onClick={() => say(save('manual') ? '記録した' : '記録できなかった（ブラウザの保存領域が使えない）')}>記録する</Btn>
        <Btn disabled={!m} onClick={() => { if (load('manual')) say('記録を読み込んだ'); }}>記録を読む{m && <small>第{m.turn}ターン</small>}</Btn>
        <Btn onClick={() => setSnd(toggleSound())}>効果音：{snd ? '入' : '切'}</Btn><Btn onClick={onHelp}>遊び方</Btn><Btn onClick={onCodex}>図鑑</Btn><Btn kind="danger" onClick={toTitle}>題字に戻る</Btn>
      </div>
      <p class="note">進み具合はこのブラウザに自動で保存される（第{g.turn}ターン）。</p>
    </Modal>
  );
}
function Help({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="遊び方" onClose={onClose} wide>
      <div class="help">
        <h3>目的</h3><p>敵国の本拠を2つとも落とし、最後に降臨する天魔を討てば勝利。自国の本拠を失うと敗北。本拠を落とすと、その国の全領地が手に入る。</p>
        <h3>国を動かす</h3><p>地図の丸いマスと城、名所が領地で、道でつながった所が隣どうし。白い丸はどの国のものでもない「無」の地、色のついた丸は各国の領地。光る輪のある所へは攻め込める（1ターンに1度）。守将のいない領地は、敵も味方も戦わずに奪われる。守将に置いた武将は出陣できない。</p>
        <h3>名所</h3><p>滝や灯台、離れ島などの名所には手ごわい主がいる。押さえている間、自国の戦すべてに加護が働く。敵国が押さえれば敵に働く。</p>
        <h3>逸話</h3><p>城や名所、五重塔には、その地だけの逸話が眠る。領有して武将を置くと、時おり<b>！</b>の吹き出しで知らせてくる。武将に触れて訪れると、そのターンの行動を使う。逸話は1か所につき一度きり。地図の名札の<b>？</b>はまだ、<b>！</b>は訪問できる、<b>✓</b>は終わった印。</p>
        <h3>家宝と旅商人</h3><p>家宝は最後まで効き続ける。無の城や名所を初めて攻め落とすと1つ、敵国の本拠を落とすと「天下の宝」を3つの中から1つ得る。天下の宝は強いが代償もある。戦に勝ったあと、旅商人が現れることもある。札と家宝を買い、いらない札を引き取ってもらえる。</p>
        <h3>募兵</h3><p>「募兵」はどの画面からでも開ける。自国の者と、町人や浪人、野武士など、どの国にも属さない普通の人々を金で雇える。他国の者は雇えない。同じ者を同時に雇えるのは1人まで。討死などで失えば、また雇える。名のある武将は募兵には出ない。戦で捕縛して仲間にする。主を失った名将は、無の地に身を寄せることがある。</p>
        <h3>戦い</h3><p>3人で1つの札の束を使う。札は<b>気力</b>で使い、味方に触れると<b>霊力</b>で固有技を放つ。霊力は最大100で、次の番に持ち越せる。大将技は大将のものだけが働く。敵の頭上には次の行動が出る。敵に触れると、動きの順と弱みがわかる。{P.furyFrom}合目からは敵が激昂し、攻撃が強まり続ける。</p>
        <h3>札の流儀</h3><p>国ごとに使う札が違う。赤ノ国は<b>剣術</b>、青ノ国は<b>忍術</b>、黄ノ国は<b>呪術</b>。戦の褒美で増えるのは自国の札で、似た狙いの札を集めるほど強い。どの国でも使える<b>無色</b>の札は、旅商人の「無色の札」の棚、土地の逸話、城や名所を初めて落とした時の褒美で手に入る。すべての札と言葉の意味は「図鑑」で見られる。</p>
        <h3>邪魔な札</h3><p><b>状態札</b>は敵が戦の最中に投げ込む札で、戦が終われば消える。<b>呪い札</b>は戦が終わっても束に残り、逸話の報いや死神の呪いで増える。旅商人の引き取りや、逸話で取り除ける。黄ノ国には、これらを力に変える札もある。</p>
        <h3>札の使い方（スマホ）</h3><p>札に触れると、効果が大きく出る。指を横に滑らせると手札をめくれる。「使う」を押すか、同じ札にもう一度触れるか、上へ引き上げて放すと使う。相手を選ぶ札は、光っている敵や味方に触れるか、そこまで引いて放す。</p>
        <h3>傷と休息</h3><p>戦で減ったHPは、勝っても負けても次の戦に持ち越す。全員の番が終わるたびに、最大HPの{P.recoveryPct}%ずつ回復する。配置中も待機中も同じだけ回復する。力尽きた者は討死することがあり、生き残ってもHPは1になる。大将技や家宝で最大HPが増えている間は、同じ割合のままHPも増え、戦が終わると元の目盛りに戻る。敵の傷も残るので、立て続けに攻めるのも手。強い武将に頼りきらず、交代で戦わせよう。</p>
        <h3>捕縛</h3><p>{captureRule}（HP1で100%、HP10で10%）。試せるのは1合に1度で、勝てば配下になる。</p>
        <h3>本拠を落とした恩恵</h3><p>1つにつき、気力+1、初期手札+1、霊力回復+25。</p>
        <h3>札と育成</h3><p>戦や逸話で札が増えるのは1ターンに1枚まで。選ばずに進み、束を絞るのも手。戦った武将は経験を積み、大将は少し多く得る。</p>
      </div>
    </Modal>
  );
}
function Ending({ g }: { g: GameState }) {
  const win = g.phase === 'victory';
  useEffect(() => sfx(win ? 'win' : 'lose'), []);
  const heroes = G.roster(g, g.player).sort(strongest).slice(0, 5);
  return (
    <main class={`ending ${win ? 'win-end' : 'lose-end'}`} style={{ backgroundImage: `url(${mapUrl})`, '--c': FACTIONS[g.player].color }}>
      <h1>{win ? '天下泰平' : '落城'}</h1>
      <p>{win ? `天魔は去り、${FACTIONS[g.player].name}のもとに戦乱の世は終わった。` : `${TERRITORIES[FACTIONS[g.player].capital!].name}は陥落し、${FACTIONS[g.player].name}は滅びた。`}</p>
      <div class="trio">{heroes.map((w) => <Sprite key={w.id} id={w.defId} size={96} />)}</div>
      <dl class="facts big"><div><dt>ターン</dt><dd>{g.turn}</dd></div><div><dt>領地</dt><dd>{G.territoriesOf(g, g.player).length}</dd></div><div><dt>札</dt><dd>{g.deck.length}</dd></div></dl>
      <Btn kind="primary" onClick={toTitle}>題字に戻る</Btn>
    </main>
  );
}
