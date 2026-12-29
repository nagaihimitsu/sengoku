import { Fragment } from 'preact';
import { useState } from 'preact/hooks';
import { CARDS, SCHOOL_OF } from '../../data/cards';
import { PROVISIONAL as P } from '../../data/config';
import { ARRIVALS, LINEAGES, MUSTER, STAGES } from '../../data/campaign';
import { DUNGEONS, dungeonFoesOf, DUNGEON_SITES } from '../../data/dungeons';
import { ENCOUNTER, ENCOUNTERS } from '../../data/encounters';
import { HOMES } from '../../data/homes';
import { FACTIONS, MAJORS } from '../../data/factions';
import { foeOf, MOB_FOES } from '../../data/foes';
import { GROWTH, ladder, maxLevel } from '../../data/growth';
import { cardsOf, STYLES } from '../../data/styles';
import { ITEMS } from '../../data/items';
import { RELICS } from '../../data/relics';
import { CARD_RARITY, describeEffect, describeLeader, ITEM_KIND, PASSIVE_TEXT, RELIC_RARITY, SCHOOL, SCHOOL_NOTE, STATUS_INFO, traitName, WORDS, type Real } from '../../data/text';
import { FAMED, WARRIORS } from '../../data/warriors';
import { foeDamage, nextPhase } from '../../engine/battle';
import type { BattleState, CardDef, FactionId, FoeDef, ItemKind, Move, PassiveId, RelicRarity, School, Stage, StatusId, Unit } from '../../engine/types';
import { CardFace, Glossary, StyleCards, StyleNote } from '../cards';
import { Pips } from '../acts';
import { sceneUrl } from '../art';
import type { IconName } from '../icons';
import { ItemLine } from '../items';
import { Crest, Facts, Head, Icon, Modal, shortName, Tabs } from '../kit';
import { RelicLine } from '../relics';
import { sfx } from '../sfx';
import { store } from '../store';
import { TERRITORIES } from '../../data/territories';
import { NUMERAL } from './stage';
import { Abilities, Face, Hero, Post, riderText, Sprite, STEP } from '../warriors';

export const MOVE_ICON: Record<Move['icon'], IconName> = { attack: 'attack', guard: 'shield', buff: 'up', debuff: 'curse' };
/** What an enemy can do, and what is peculiar to it. */
function Moves({ foe, real }: { foe: Pick<FoeDef, 'moves' | 'passive' | 'calls'>; real?: Real }) {
  return (
    <ul class="abilities">
      {Object.entries(foe.passive ?? {}).map(([k, n]) => <li key={k} class="habit"><i>性質</i><p><b>{traitName(foe, k as PassiveId)}</b>{PASSIVE_TEXT[k as PassiveId].text(n!)}</p></li>)}
      {foe.moves.map((m, i) => <li key={i} class={`mv ${m.icon}`}><i class={`tag mv ${m.icon}`}><Icon n={MOVE_ICON[m.icon]} /></i><p><b>{m.name}</b>{m.effects.map((e) => describeEffect(e, real, 'enemy')).join('。')}{m.hunt && '（HPが最も低い者を狙う）'}{m.follow && '（転ばされる者を狙う）'}</p></li>)}
    </ul>
  );
}
/** Moves, order and traits of an enemy. Inside a battle the numbers are the real ones. */
export function FoeInfo({ foe, b, u }: { foe: FoeDef; b?: BattleState; u?: Unit }) {
  const real: Real | undefined = b && u ? { dmg: (n) => foeDamage(b, u, n), st: (_, n) => n, blk: (n) => n, heal: (n) => n } : undefined;
  const form = b && u ? nextPhase(b, u) : null;
  return (
    <div class="foeinfo">
      <p class="tip"><Icon n="eye" /><span>{foe.tip}</span></p>
      <Moves foe={foe} real={real} />
      {form && <p class="tip form"><Icon n="crown" /><span>HPが{form.at}%になると「{form.name}」に入り、動きと性質が変わる。そこを越えて一気に討ち取ることはできない。</span></p>}
      <p class="note">動きの順：{foe.pattern.map((i) => foe.moves[i].name).join(' → ')} →（繰り返し）{!foe.own && '。二手目に固有技を使い、その後も数合ごとに使う'}</p>
      {!real && foe.phases?.map((p) => <section key={p.name} class="formset"><Head icon="crown" note={`HP${p.at}%で変わる・「${STAGES[p.stage - 1].name}」から`}>{p.name}</Head><p class="tip"><Icon n="eye" /><span>{p.tip}</span></p><Moves foe={{ ...foe, moves: p.moves, passive: p.passive }} /></section>)}
      {!real && <p class="note">数字はLv1の時のもの。敵はレベルが1上がるごとに、一撃が{Math.round(P.foeBlowPerLevel * 100)}%重くなる。</p>}
    </div>
  );
}

/** Enemies by where they are met, each with the stage of the campaign from which on they are common. A nation's own come with its lord. */
const FOES: Record<FactionId, Array<[string, Stage]>> = (() => {
  const groups = Object.values(ENCOUNTER), abroad = new Set(groups.flatMap((e) => e.foes)); // creatures of the labyrinths stay a secret, unless they come up to the light as well
  const seen = new Set<string>(DUNGEON_SITES.flatMap((t) => dungeonFoesOf(t).map(([id]) => id)).filter((id) => !abroad.has(id))), out = { neutral: [] } as unknown as Record<FactionId, Array<[string, Stage]>>;
  for (const f of MAJORS) {
    const list: Array<[string, Stage]> = [[ARRIVALS[f][0], 1], ...FAMED[f].map((id): [string, Stage] => [id, 1])];
    for (const st of STAGES) for (const id of [...MUSTER[f][st.id].soldiers, ...MUSTER[f][st.id].guard]) if (id !== 'ashigaru' && !list.some(([x]) => x === id)) list.push([id, st.id]);
    for (const p of foeOf(ARRIVALS[f][0]).phases ?? []) for (const e of [...p.enter, ...p.moves.flatMap((m) => m.effects)]) if (e.type === 'call' && !list.some(([x]) => x === e.id)) list.push([e.id, p.stage]);
    out[f] = list; for (const [id] of list) seen.add(id);
  }
  for (const id of MOB_FOES) if (!seen.has(id) && abroad.has(id)) out.neutral.push([id, Math.min(...groups.filter((e) => e.foes.includes(id)).map((e) => e.tier)) as Stage]);
  out.neutral.sort((a, b) => a[1] - b[1]);
  return out;
})();
const NATIONS: FactionId[] = ['red', 'blue', 'yellow', 'black', 'neutral'];

/** Where a creature lives: the places by name, or the groups it goes with if it has no home. */
function haunts(foe: string): string {
  const at = Object.keys(HOMES).filter((t) => Object.values(HOMES[t]).some((lots) => lots.some((l) => l.some((e) => e.foes.includes(foe))))).map((t) => TERRITORIES[t].name);
  if (at.length) return at.slice(0, 10).join('、') + (at.length > 10 ? `ほか${at.length - 10}か所` : '');
  return ENCOUNTERS.filter((e) => e.foes.includes(foe)).map((e) => e.name).join('、') || '名のある者の供として';
}

type Tab = 'cards' | 'people' | 'relics' | 'items' | 'foes' | 'deep' | 'words';
const RANKS: CardDef['rarity'][] = ['starter', 'common', 'uncommon', 'rare', 'legend', 'token', 'status', 'curse'];
const ofKind = (k: ItemKind) => Object.values(ITEMS).filter((x) => x.kind === k && !x.home);
const PEOPLE = Object.keys(GROWTH);
/** The line an enemy belongs to: what the same creature is at every stage of the campaign. */
function Lineage({ id }: { id: string }) {
  const lines = LINEAGES.filter((l) => l.forms.includes(id));
  return <>{lines.map((l) => <p key={l.name} class="lineage"><small>{l.name}の系譜</small>{[...new Set(l.forms)].map((x, i) => <Fragment key={x}>{i > 0 && '→'}<b class={x === id ? 'on' : ''}>{WARRIORS[x].name}</b></Fragment>)}</p>)}</>;
}
/** The labyrinths are the one thing the book keeps to itself: a page is written once its way down has been found. */
function Deep() {
  const g = store.game, known = DUNGEON_SITES.filter((t) => g?.dungeons[t].found), [site, setSite] = useState(known[0] ?? ''), [foe, setFoe] = useState(''), d = DUNGEONS[site];
  if (!g || !d) return <p class="story">まだ、ひとつも見つかっていない。{'\n'}古い城の下には、城より古いものが眠っていることがあるという。逸話を聞いた後も、そこに長く詰めている者だけが気づくのだとか。</p>;
  const s = g.dungeons[site], met = dungeonFoesOf(site).filter(([id, floor]) => (id === d.boss.foes[0] ? s.bossDown || (s.floor === 5 && s.stairs) : floor <= Math.max(1, s.floor))), at = met.some(([id]) => id === foe) ? foe : met[0][0], rest = s.stairs ? s.floor : s.floor - 1;
  return <><Tabs items={known.map((t) => [t, DUNGEONS[t].name])} value={site} onPick={(t) => { setSite(t); setFoe(''); }} />
    <div class="scene" style={{ backgroundImage: `url("${sceneUrl(d.terrain)}")` }}><Sprite id={at} size={170} flip /><span class="where">{TERRITORIES[site].name}の地下</span></div>
    <p class="story">{d.motto}</p>
    <Facts items={[['異変', `${s.events.length}/${Object.keys(d.events).length}`], ['罠', `${s.traps.length}/${Object.keys(d.traps).length}`], ['開けた宝箱', s.chests], ['勝った戦', s.wins]]} />
    <div class="reached"><span>{s.rewarded ? '踏破した' : '見つけた階段'}</span><Pips n={rest} of={5} /><b>{rest ? `地下${rest}階` : '入口'}</b></div>
    <p class="note">歩いた深さまでの敵を記す。迷宮ではどの敵からも逃げられず、癒やしの道具を落としやすい。{known.length < DUNGEON_SITES.length && `まだ見つかっていない迷宮が、あと${DUNGEON_SITES.length - known.length}つある。`}</p>
    <div class="split book"><div class="foegrid">{met.map(([id, floor]) => <button type="button" key={id} class={id === at ? 'on' : ''} aria-pressed={id === at} onClick={() => { sfx('click'); setFoe(id); }}><Sprite id={id} size={56} /><i class={`num ${id === d.boss.foes[0] ? 'st4' : ''}`}>{id === d.boss.foes[0] ? '主' : floor}</i><small>{shortName(WARRIORS[id].name)}</small></button>)}</div>
      <div class="wdetail" key={at}><Hero id={at} f="neutral" level={1} /><FoeInfo foe={foeOf(at)} /></div></div></>;
}
/** Everything there is to find, open from the start: planning a deck needs to know what may turn up. */
export function Codex({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<Tab>('cards'), [school, setSchool] = useState<School>('sword'), [way, setWay] = useState(''), [rank, setRank] = useState<RelicRarity>('common');
  const [foe, setFoe] = useState(FOES.neutral[0][0]), [land, setLand] = useState<FactionId>('neutral'), [home, setHome] = useState<FactionId>('red'), of = (f: FactionId) => PEOPLE.filter((id) => (WARRIORS[id].home ?? WARRIORS[id].faction) === f), [who, setWho] = useState(of('red')[0]);
  const relics = Object.values(RELICS).filter((r) => r.rarity === rank), cards = Object.values(CARDS).filter((c) => c.school === school), styles = STYLES.filter((s) => SCHOOL_OF[s.nation] === school), style = styles.find((s) => s.id === way);
  return (
    <Modal title="図鑑" wide kind="codex" onClose={onClose}>
      <Tabs items={[['cards', '札'], ['people', '武将'], ['relics', '家宝'], ['items', '道具'], ['foes', '敵'], ['deep', '迷宮'], ['words', '言葉']]} value={tab} onPick={setTab} />
      {tab === 'cards' && <><Tabs items={(Object.keys(SCHOOL) as School[]).map((s) => [s, SCHOOL[s]])} value={school} onPick={(s) => { setSchool(s); setWay(''); }} />
        <p class="note">{SCHOOL_NOTE[school]}（{cards.length}種）</p>
        {styles.length > 0 && <div class="ways" role="group" aria-label="流派"><small>流派</small>{styles.map((s) => <button type="button" key={s.id} class={way === s.id ? 'on' : ''} aria-pressed={way === s.id} onClick={() => { sfx('click'); setWay(way === s.id ? '' : s.id); }}>{s.name}</button>)}</div>}
        {style ? <><StyleNote style={style} /><StyleCards style={style} /></> : <div class="cardgrid">{RANKS.map((r) => { const list = cards.filter((c) => c.rarity === r); return list.length > 0 && <Fragment key={r}><Head note={`${list.length}種`}>{CARD_RARITY[r]}</Head>{list.map((c) => <CardFace key={c.id} card={c} />)}</Fragment>; })}</div>}<Glossary ids={style ? [...cardsOf(style), ...style.free] : cards.map((c) => c.id)} /></>}
      {tab === 'people' && <><Tabs items={NATIONS.map((f) => [f, <><Crest f={f} size={20} />{FACTIONS[f].name}</>])} value={home} onPick={(f) => { setHome(f); setWho(of(f)[0]); }} />
        <div class="split book"><div class="foegrid">{of(home).map((id) => <button type="button" key={id} class={id === who ? 'on' : ''} aria-pressed={id === who} onClick={() => { sfx('click'); setWho(id); }}><Face id={id} f={home} size={52} /><small>{WARRIORS[id].name.split(' ').pop()}</small></button>)}</div>
          <div class="wdetail" key={who}><Hero id={who} f={home} level={1} /><Abilities id={who} level={1} /><Post id={who} />
            <Head icon="up" note={`最大Lv${maxLevel(who)}・Lvごとに最大HP+${GROWTH[who].hp}`}>成長の道</Head><ol class="ladder">{ladder(who).slice(1).map((r) => <li key={r.level}><span class="lv"><small>Lv</small>{r.level}</span><div><b class="step">{STEP[r.kind]}</b>{r.kind === 'tech' ? <p>{riderText(who, r)}</p> : r.traits.map((t) => <p key={t.name}><strong>{t.name}</strong>{describeLeader(t)}</p>)}</div></li>)}</ol></div></div></>}
      {tab === 'relics' && <><Tabs items={(Object.keys(RELIC_RARITY) as RelicRarity[]).map((r) => [r, RELIC_RARITY[r]])} value={rank} onPick={setRank} />
        <p class="note">{{ common: '逸話、旅商人、迷宮で手に入る。', uncommon: '逸話、旅商人、迷宮で手に入る。', rare: 'めったに手に入らない。', shop: '旅商人だけが扱う。', treasure: '敵国の本拠を落とすと、3つの中から1つ選べる。強い力には代償がある。', unique: '決まった土地の逸話でだけ手に入る。', depth: '地下迷宮の主を討った時だけ、極みの札と引き換えに選べる。' }[rank]}</p>
        <div class="codexrelics">{relics.map((r) => <RelicLine key={r.id} id={r.id} />)}</div></>}
      {tab === 'items' && <><p class="note">札とは別に持ち歩き、戦の最中に使う物。旅商人、戦の戦利品、逸話、空き地の占領で手に入る。国ごとの道具は、その国で始めた時だけ現れる。（{Object.keys(ITEMS).length}種）</p>
        {(Object.keys(ITEM_KIND) as ItemKind[]).map((k) => <Fragment key={k}><Head note={`${ofKind(k).length}種`}>{ITEM_KIND[k]}</Head><div class="codexrelics">{ofKind(k).map((x) => <ItemLine key={x.id} id={x.id} />)}</div></Fragment>)}
        {MAJORS.map((f) => <Fragment key={f}><Head note={FACTIONS[f].name}>{SCHOOL[SCHOOL_OF[f]]}の道具</Head><div class="codexrelics">{Object.values(ITEMS).filter((x) => x.home === f).map((x) => <ItemLine key={x.id} id={x.id} />)}</div></Fragment>)}</>}
      {tab === 'foes' && <><Tabs items={[...NATIONS].reverse().map((f) => [f, <><Crest f={f} size={20} />{f === 'neutral' ? '野の者' : FACTIONS[f].name}</>])} value={land} onPick={(f) => { setLand(f); setFoe(FOES[f][0][0]); }} />
        <p class="note">印の数字は、戦局のどの段階から多く現れるか。{STAGES.map((x) => `${NUMERAL[x.id]}は${x.name}`).join('、')}。</p><div class="split book">
        <div class="foegrid">{FOES[land].map(([id, st]) => <button type="button" key={id} class={id === foe ? 'on' : ''} aria-pressed={id === foe} onClick={() => { sfx('click'); setFoe(id); }}><Sprite id={id} size={56} /><i class={`num st${st}`}>{NUMERAL[st]}</i><small>{shortName(WARRIORS[id].name)}</small></button>)}</div>
        <div class="wdetail" key={foe}><Hero id={foe} f={land} level={1} /><Lineage id={foe} /><FoeInfo foe={foeOf(foe)} /><p class="note">現れる所：{land !== 'neutral' ? (foe === ARRIVALS[land][0] ? `${FACTIONS[land].name}の本拠を守る` : `${FACTIONS[land].name}の軍勢`) : haunts(foe)}</p></div></div></>}
      {tab === 'deep' && <Deep />}
      {tab === 'words' && <dl class="words">
        {(Object.keys(STATUS_INFO) as StatusId[]).map((k) => <div key={k}><dt class={STATUS_INFO[k].good ? 'good' : 'bad'}>{STATUS_INFO[k].name}</dt><dd>{STATUS_INFO[k].desc}</dd></div>)}
        {[...WORDS, ['構え', '使うと、この戦の間ずっと続く。重ねて使うと強くなる'], ['消滅', '使うと消える。放棄には数えない'], ['保持', '番を終えても手札に残る'], ['初手', '開戦時、必ず手札にある'], ['儚い', '番の終わりに手札にあれば、放棄される'], ['激昂', `${P.furyFrom}合目から、敵の一撃が合ごとに${P.furyStep}ずつ重くなる`]].map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}
      </dl>}
    </Modal>
  );
}
