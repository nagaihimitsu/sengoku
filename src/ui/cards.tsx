import { Fragment } from 'preact';
import { useState } from 'preact/hooks';
import { CARDS, SCHOOL_OF } from '../data/cards';
import { MAJORS } from '../data/factions';
import { cardsOf, leanings, stylesFor, stylesOf, type StyleDef } from '../data/styles';
import { briefCard, CARD_RARITY, cardKind, cardTags, describeCard, KIND, PLAIN, SCHOOL, termsOf, type CardKind, type Real } from '../data/text';
import { ammoNeed, cardDamage, costOf, goldCost, livePreview, realBlock, realHeal, realStatus } from '../engine/battle';
import type { BattleState, CardDef, HandCard } from '../engine/types';
import { cardArtUrl } from './art';
import type { IconName } from './icons';
import { Head, Icon } from './kit';
import { sfx } from './sfx';
import { store } from './store';

export const KIND_ICON: Record<CardKind, IconName> = { attack: 'attack', guard: 'shield', art: 'art', stance: 'stance', junk: 'skull' };
/** One character stands for the school, beside its colour and pattern. */
const MARK: Record<CardDef['school'], string> = { sword: '剣', ninja: '忍', magic: '呪', gun: '砲', free: '無', status: '乱', curse: '呪' };
const GEMS: Partial<Record<CardDef['rarity'], number>> = { common: 1, uncommon: 2, rare: 3, legend: 4 };

/** What the printed numbers of a card are worth in this battle. */
export const worth = (card: CardDef, b?: BattleState): Real => (b ? { dmg: (n) => cardDamage(b, n, card), st: (k, n) => realStatus(b, k, n, card), blk: (n) => realBlock(b, n), heal: (n) => realHeal(b, n) } : PLAIN);
/** A text with its present numbers; those that differ from the printed ones are marked. */
export function Words({ plain, now }: { plain: string; now: string }) {
  const a = plain.split(/(\d+)/), b = now.split(/(\d+)/);
  if (a.length !== b.length || plain === now) return <>{now}</>;
  return <>{b.map((t, i) => (i % 2 && t !== a[i] ? <b key={i} class={Number(t) > Number(a[i]) ? 'up' : 'dn'}>{t}</b> : t))}</>;
}
export function Costs({ card, battle, held }: { card: CardDef; battle?: BattleState; held?: HandCard }) {
  const per = 'per' in card.effect ? card.effect.per : undefined, now = battle && held ? costOf(battle, held) : card.energy;
  if (card.unplayable) return null;
  const short = battle && battle.ammo < ammoNeed(card);
  return <div class="costs"><b class={`cost-e ${now < card.energy ? 'cheap' : ''}`} title="気力">{per === 'energy' || (card.effect.type === 'damage' && card.effect.flurry) ? '全' : now}</b>{card.mana > 0 ? <b class="cost-m" title="霊力">霊{card.mana}</b> : per === 'mana' && <b class="cost-m" title="霊力">霊全</b>}{card.ammo && <b class={`cost-a ${short ? 'out' : ''}`} title="弾">弾{card.ammo === 'all' ? '全' : card.ammo}</b>}</div>;
}
export function KindMark({ card }: { card: CardDef }) {
  const k = cardKind(card);
  return <i class={`kind ${k}`} title={KIND[k].name}><Icon n={KIND_ICON[k]} />{KIND[k].char}</i>;
}
/** `battle` and `held` turn the printed numbers into what the card would do right now. */
export function CardFace({ card, battle, held, poor, count }: { card: CardDef; battle?: BattleState; held?: HandCard; poor?: boolean; count?: number }) {
  const now = battle && held ? livePreview(battle, held) : null;
  const tags = cardTags(card).filter(([t]) => !/^(全弾|弾\d+)$/.test(t)).map(([t, why]) => [battle && card.gold && t.startsWith('金') ? `金${goldCost(battle, card)}` : t, why]);
  const text = describeCard(card, worth(card, battle), held?.bonus), gems = GEMS[card.rarity] ?? 0, ways = stylesFor(card);
  return (
    <div class={`card ${card.school} ${card.rarity} ${poor ? 'poor' : ''} ${text.length > 27 ? 'wordy' : ''}`}>
      <div class="cart"><img src={cardArtUrl(card)} alt="" draggable={false} />{now !== null && <b class="now">今 {now}</b>}</div>
      <Costs card={card} battle={battle} held={held} />
      <div class="cname"><KindMark card={card} /><span>{card.name}</span>{!!count && count > 1 && <em class="times">×{count}</em>}</div>
      <div class="cdesc"><span><Words plain={describeCard(card)} now={text} /></span></div>
      <div class="ctags"><i class="school" title={ways.length ? `流派：${ways.map((s) => s.name).join('、')}` : SCHOOL[card.school]}>{ways.length ? ways.map((s) => s.short).join('・') : SCHOOL[card.school]}</i>{gems > 0 && <u class="gems" title={`珍しさ：${CARD_RARITY[card.rarity]}`}>{'◆'.repeat(gems)}<small>{CARD_RARITY[card.rarity]}</small></u>}{tags.map(([t, why]) => <b key={t} title={why}>{t}</b>)}</div>
    </div>
  );
}
/** A card in hand on a phone: price, picture, name and the gist. The full text is shown for the chosen card. */
export function SmallCard({ card, battle, held, poor }: { card: CardDef; battle: BattleState; held: HandCard; poor?: boolean }) {
  const real = worth(card, battle), [main, rest] = briefCard(card, real, held.bonus), [printed] = briefCard(card), now = livePreview(battle, held);
  const shown = now ?? main, breadth = [...shown].reduce((n, c) => n + (c < ' ' ? 0.56 : 1), 0); // in full-width letters
  return (
    <div class={`card small ${card.school} ${card.rarity} ${poor ? 'poor' : ''}`}>
      <div class="cart"><img src={cardArtUrl(card)} alt="" draggable={false} /><i class="mark">{MARK[card.school]}</i><KindMark card={card} /></div>
      <Costs card={card} battle={battle} held={held} />
      <div class="cname"><span>{card.name}</span></div>
      <div class="brief"><b class={breadth > 4.3 ? 'long' : breadth > 3.2 ? 'mid' : ''}>{now ?? <Words plain={printed} now={main} />}</b>{rest && <small>{rest}</small>}</div>
    </div>
  );
}
/** The back of a card, for piles and for rewards that have not been turned over. */
export const CardBack = () => <span class="cardback" aria-hidden="true" />;
/** Explains the special words used by a set of cards. */
export function Glossary({ ids, open }: { ids: string[]; open?: boolean }) {
  const words = termsOf([...new Set(ids)].map((id) => CARDS[id]));
  if (!words.length) return null;
  return <details class="terms" open={open}><summary>言葉の意味</summary><dl>{words.map(([t, why]) => <div key={t}><dt>{t}</dt><dd>{why}</dd></div>)}</dl></details>;
}
const RANK: Record<CardDef['rarity'], number> = { curse: 0, status: 1, legend: 2, rare: 3, uncommon: 4, common: 5, token: 6, starter: 7 };
/** Burdens first, then from rare to plain. */
export const byKind = (a: string, z: string) => RANK[CARDS[a].rarity] - RANK[CARDS[z].rarity] || CARDS[a].school.localeCompare(CARDS[z].school) || a.localeCompare(z);
/** Every card of a pile once, with how often it is there. */
export function CardPile({ ids }: { ids: string[] }) {
  const n = new Map<string, number>();
  for (const id of ids) n.set(id, (n.get(id) ?? 0) + 1);
  return <div class="cardgrid">{[...n].sort((a, z) => byKind(a[0], z[0])).map(([id, count]) => <CardFace key={id} card={CARDS[id]} count={count} />)}</div>;
}
/** What a style lives on, how it plays, how it wins and where it fails. */
export function StyleNote({ style: s }: { style: StyleDef }) {
  return <div class="way"><p><b>{s.name}</b>{s.core}</p><dl><dt>戦い方</dt><dd>{s.flow}</dd><dt>勝ち筋</dt><dd>{s.win}</dd><dt>弱み</dt><dd>{s.weak}</dd></dl></div>;
}
/** The nation whose cards a deck is made of. */
const nationOf = (ids: string[]) => MAJORS.find((f) => ids.some((id) => CARDS[id].school === SCHOOL_OF[f]));
/** The deck, with what it is made of and where it is heading: a filter by kind and by style. */
export function DeckView({ ids }: { ids: string[] }) {
  const [only, setOnly] = useState<CardKind | null>(null), of = (k: CardKind) => ids.filter((id) => cardKind(CARDS[id]) === k);
  const [way, setWay] = useState<string | null>(null), nation = nationOf(ids), lean = nation ? leanings(ids, nation) : [], style = lean.find((x) => x.style.id === way)?.style;
  const shown = (only ? of(only) : ids).filter((id) => !style || cardsOf(style).includes(id) || style.free.includes(id));
  return (
    <>
      {lean.length > 0 && <div class="ways" role="group" aria-label="流派ごとの札の数"><small>流派</small>{lean.map(({ style: s, n }) => <button type="button" key={s.id} class={way === s.id ? 'on' : ''} aria-pressed={way === s.id} onClick={() => { sfx('click'); setWay(way === s.id ? null : s.id); }}>{s.name}<b>{n}</b></button>)}</div>}
      {style && <StyleNote style={style} />}
      <div class="kinds">{(Object.keys(KIND) as CardKind[]).filter((k) => of(k).length).map((k) => <button type="button" key={k} class={`${k} ${only === k ? 'on' : ''}`} aria-pressed={only === k} onClick={() => { sfx('click'); setOnly(only === k ? null : k); }}><Icon n={KIND_ICON[k]} />{KIND[k].name}<b>{of(k).length}</b></button>)}</div>
      <CardPile ids={shown} />
    </>
  );
}
/** Under a card on offer: how many cards of its styles are in the deck already. */
function Fit({ id }: { id: string }) {
  const g = store.game, ways = stylesFor(CARDS[id]);
  if (!g) return null;
  const lean = new Map(leanings(g.deck, g.player).map((x) => [x.style.id, x.n])), list = ways.length ? ways : stylesOf(g.player).filter((s) => s.free.includes(id) && lean.has(s.id));
  return list.length ? <span class="fit">{list.map((s) => <span key={s.id}>{s.name}<b>{lean.get(s.id) ?? 0}枚</b></span>)}</span> : null;
}
export function CardChoice({ ids, value, onPick }: { ids: string[]; value: string | null; onPick: (id: string) => void }) {
  return (
    <div class="choices reveal">
      {ids.map((id, i) => (
        <button type="button" key={id} style={{ '--i': i }} class={`pick ${value === id ? 'on' : value ? 'off' : ''}`} aria-pressed={value === id} onClick={() => { sfx('card'); onPick(id); }}><CardFace card={CARDS[id]} /><Fit id={id} /></button>
      ))}
    </div>
  );
}
/** The cards of a style by the part they play in it. */
export function StyleCards({ style: s }: { style: StyleDef }) {
  const parts: Array<[string, string, string[]]> = [['軸', 'これが来たら、この流派を考える', s.key], ['支え', '仕組みを動かし、身を守り、札と気力を回す', s.support], ['決め手', 'ためたものを勝ちに変える', s.payoff], ['助けになる無色の札', '', s.free]];
  return <div class="cardgrid">{parts.map(([name, why, ids]) => <Fragment key={name}><Head note={why || `${ids.length}種`}>{name}</Head>{[...ids].sort((a, z) => byKind(z, a)).map((id) => <CardFace key={id} card={CARDS[id]} />)}</Fragment>)}</div>;
}
