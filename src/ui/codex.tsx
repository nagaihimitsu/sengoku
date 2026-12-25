import { Fragment } from 'preact';
import { useState } from 'preact/hooks';
import { CARDS } from '../data/cards';
import { PROVISIONAL as P } from '../data/config';
import { ENCOUNTERS } from '../data/encounters';
import { foeOf, MOB_FOES } from '../data/foes';
import { RELICS } from '../data/relics';
import { CARD_RARITY, describeEffect, PASSIVE_TEXT, RELIC_RARITY, SCHOOL, SCHOOL_NOTE, STATUS_INFO, WORDS } from '../data/text';
import { WARRIORS } from '../data/warriors';
import type { BattleState, CardDef, FoeDef, PassiveId, RelicRarity, School, StatusId, Unit } from '../engine/types';
import { foeDamage } from '../engine/battle';
import { CardFace, Glossary, Modal, Sprite, Tabs } from './common';
import { RelicLine } from './places';

const ICON = { attack: '攻', guard: '守', buff: '強', debuff: '呪' } as const;
export const moveIcon = (i: keyof typeof ICON) => ICON[i];
/** Moves, order and traits of an enemy. Inside a battle the numbers are the real ones. */
export function FoeInfo({ foe, b, u }: { foe: FoeDef; b?: BattleState; u?: Unit }) {
  const scale = b && u ? (n: number) => foeDamage(b, u, n) : undefined;
  return (
    <div class="foeinfo">
      <p class="tip">{foe.tip}</p>
      {Object.entries(foe.passive ?? {}).map(([k, n]) => <p key={k}><b class="tag trait">{PASSIVE_TEXT[k as PassiveId].name}</b>{PASSIVE_TEXT[k as PassiveId].text(n!)}</p>)}
      {foe.moves.map((m, i) => <p key={i}><b class={`tag mv ${m.icon}`}>{ICON[m.icon]}</b><strong>{m.name}</strong>　{m.effects.map((e) => describeEffect(e, scale, 'enemy')).join('。')}{m.hunt && '（HPが最も低い者を狙う）'}</p>)}
      <p class="note">動きの順：{foe.pattern.map((i) => foe.moves[i].name).join(' → ')} →（繰り返し）{!foe.own && '。数合ごとに固有技も使う'}</p>
      {!scale && <p class="note">ダメージは目安。相手の強さや状態で変わる。</p>}
    </div>
  );
}

type Tab = 'cards' | 'relics' | 'foes' | 'words';
const RANKS: CardDef['rarity'][] = ['starter', 'common', 'uncommon', 'rare', 'token', 'status', 'curse'];
/** Everything there is to find, open from the start: planning a deck needs to know what may turn up. */
export function Codex({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<Tab>('cards');
  const [school, setSchool] = useState<School>('sword');
  const [rank, setRank] = useState<RelicRarity>('common');
  const [foe, setFoe] = useState(MOB_FOES[0]);
  const relics = Object.values(RELICS).filter((r) => r.rarity === rank);
  const cards = Object.values(CARDS).filter((c) => c.school === school);
  return (
    <Modal title="図鑑" wide onClose={onClose}>
      <Tabs items={[['cards', '札'], ['relics', '家宝'], ['foes', '敵'], ['words', '言葉']]} value={tab} onPick={setTab} />
      {tab === 'cards' && <><Tabs items={(Object.keys(SCHOOL) as School[]).map((s) => [s, SCHOOL[s]])} value={school} onPick={setSchool} />
        <p class="note">{SCHOOL_NOTE[school]}（{cards.length}種）</p>
        <div class="cardgrid">{RANKS.map((r) => { const list = cards.filter((c) => c.rarity === r); return list.length > 0 && <Fragment key={r}><h3 class="rank">{CARD_RARITY[r]}　{list.length}</h3>{list.map((c) => <CardFace key={c.id} card={c} />)}</Fragment>; })}</div><Glossary ids={cards.map((c) => c.id)} /></>}
      {tab === 'relics' && <><Tabs items={(Object.keys(RELIC_RARITY) as RelicRarity[]).map((r) => [r, RELIC_RARITY[r]])} value={rank} onPick={setRank} />
        <p class="note">{{ common: '戦利品、逸話、旅商人から手に入る。', uncommon: '戦利品、逸話、旅商人から手に入る。', rare: 'めったに手に入らない。', shop: '旅商人だけが扱う。', treasure: '敵国の本拠を落とすと、3つの中から1つ選べる。強い力には代償がある。', unique: '決まった土地の逸話でだけ手に入る。' }[rank]}</p>
        <div class="codexrelics">{relics.map((r) => <RelicLine key={r.id} id={r.id} />)}</div></>}
      {tab === 'foes' && <div class="split"><div class="wdetail"><div class="whead"><div class="portrait"><Sprite id={foe} size={96} flip /></div><div><small>{WARRIORS[foe].title}</small><h3>{WARRIORS[foe].name}</h3></div></div><FoeInfo foe={foeOf(foe)} />
        <p class="note">現れる組：{ENCOUNTERS.filter((e) => e.foes.includes(foe)).map((e) => e.name).join('、') || '名のある者の供として'}</p></div>
        <div class="foegrid">{MOB_FOES.filter((id) => WARRIORS[id]?.mob !== 'heaven').map((id) => <button type="button" key={id} class={id === foe ? 'on' : ''} aria-pressed={id === foe} onClick={() => setFoe(id)}><Sprite id={id} size={56} /><small>{WARRIORS[id].name}</small></button>)}</div></div>}
      {tab === 'words' && <dl class="words">
        {(Object.keys(STATUS_INFO) as StatusId[]).map((k) => <div key={k}><dt class={STATUS_INFO[k].good ? 'good' : 'bad'}>{STATUS_INFO[k].name}</dt><dd>{STATUS_INFO[k].desc}</dd></div>)}
        {[...WORDS, ['構え', '使うと、この戦の間ずっと続く。重ねて使うと強くなる'], ['消滅', '使うと消える。放棄には数えない'], ['保持', '番を終えても手札に残る'], ['初手', '開戦時、必ず手札にある'], ['儚い', '番の終わりに手札にあれば、放棄される'], ['激昂', `${P.furyFrom}合目から、敵の攻撃が合ごとに強くなる`]].map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}
      </dl>}
    </Modal>
  );
}
