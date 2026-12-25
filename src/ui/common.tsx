import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { CARDS, isX } from '../data/cards';
import { CONFIRMED, expToNext } from '../data/config';
import { FACTIONS } from '../data/factions';
import { TERRITORIES } from '../data/territories';
import { CARD_RARITY, cardTags, describeEffect, describeEffects, describeLeader, SCHOOL, STATUS_INFO } from '../data/text';
import { WARRIORS } from '../data/warriors';
import { cardDamage, livePreview, statsAt } from '../engine/battle';
import type { BattleState, CardDef, FactionId, StatusId, WarriorState } from '../engine/types';
import { sfx } from './sfx';
import { cardArtUrl, figureUrl } from './art';
import { hpShare, maxHpOf, recruitOpen, turnsToHeal, usable } from '../engine/strategy';
import { recruiting, showRecruit, store } from './store';

export const fmt = (n: number) => n.toLocaleString('ja-JP');
export const shortName = (n: string) => n.split(' ')[0];

export function Sprite({ id, size = 48, flip }: { id: string; size?: number; flip?: boolean }) {
  const d = WARRIORS[id];
  return <img class="sprite" src={figureUrl(id, d.sprite)} width={size} height={size} alt="" draggable={false} style={flip ? { transform: 'scaleX(-1)' } : undefined} />;
}
export function Btn({ onClick, children, kind = '', disabled, title }: { onClick: () => void; children: ComponentChildren; kind?: string; disabled?: boolean; title?: string }) {
  return <button type="button" class={`btn ${kind}`} disabled={disabled} title={title} onClick={() => { sfx('click'); onClick(); }}>{children}</button>;
}
export function Chip({ f }: { f: FactionId }) {
  return <span class="chip" style={{ background: FACTIONS[f].dark, borderColor: FACTIONS[f].color }}>{FACTIONS[f].name}</span>;
}
/** Shown in the header of every screen and window of a running campaign. */
export function RecruitButton() {
  if (!store.game || !recruitOpen(store.game) || recruiting.open) return null;
  return <button type="button" class="btn sm recruitbtn" onClick={() => { sfx('click'); showRecruit(true); }}>募兵</button>;
}
export function Modal({ title, children, onClose, foot, wide }: { title: string; children: ComponentChildren; onClose?: () => void; foot?: ComponentChildren; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.focus(); }, []);
  return (
    <div class="veil" onClick={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div class={`modal win ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}
        onKeyDown={(e) => { if (e.key === 'Escape') onClose?.(); }}>
        <header><h2>{title}</h2><RecruitButton />{onClose && <button type="button" class="x" aria-label="閉じる" onClick={onClose}>×</button>}</header>
        <div class="body">{children}</div>
        {foot && <footer>{foot}</footer>}
      </div>
    </div>
  );
}

/** `battle` turns the printed numbers into what the card would do right now. */
export function CardFace({ card, battle, poor }: { card: CardDef; battle?: BattleState; poor?: boolean }) {
  const now = battle ? livePreview(battle, card) : null, x = isX(card);
  const cost = x && 'per' in card.effect && card.effect.per === 'mana' ? card.energy : x ? '全' : card.energy;
  return (
    <div class={`card ${card.school} ${card.rarity} ${poor ? 'poor' : ''}`}>
      <div class="costs"><b class="cost-e" title="気力">{cost}</b>{card.mana > 0 ? <b class="cost-m" title="霊力">霊{card.mana}</b> : x && cost !== '全' && <b class="cost-m" title="霊力">霊全</b>}</div>
      <div class="cart"><img src={cardArtUrl(card)} alt="" draggable={false} />{now !== null && <b class="now">今 {now}</b>}</div>
      <div class="cname">{card.name}</div>
      <div class="cdesc"><span>{describeEffect(card.effect, battle && ((n) => cardDamage(battle, n, card)))}</span></div>
      <div class="ctags"><i title={CARD_RARITY[card.rarity]}>{SCHOOL[card.school]}{(card.rarity === 'uncommon' || card.rarity === 'rare') && <u>{CARD_RARITY[card.rarity]}</u>}</i>{cardTags(card).map(([t, why]) => <b key={t} title={why}>{t}</b>)}</div>
    </div>
  );
}
/** Explains the special words used by a set of cards. */
export function Glossary({ ids }: { ids: string[] }) {
  const cards = [...new Set(ids)].map((id) => CARDS[id]);
  const words = new Map(cards.flatMap((c) => cardTags(c)).map(([t, why]) => [t.startsWith('HP') ? 'HP（数字）' : t, t.startsWith('HP') ? '使うと、大将のHPが数字の分だけ減る' : why]));
  const st = [...new Set(cards.flatMap((c) => ('status' in c.effect ? [c.effect.status] : 'versus' in c.effect && c.effect.versus ? [c.effect.versus] : [])))] as StatusId[];
  if (!words.size && !st.length) return null;
  return (
    <details class="terms"><summary>言葉の意味</summary>
      <dl>{[...words].map(([t, why]) => <div key={t}><dt>{t}</dt><dd>{why}</dd></div>)}{st.map((k) => <div key={k}><dt>{STATUS_INFO[k].name}</dt><dd>{STATUS_INFO[k].desc}</dd></div>)}</dl>
    </details>
  );
}
export function Tabs<T extends string>({ items, value, onPick }: { items: Array<[T, string]>; value: T; onPick: (v: T) => void }) {
  return <div class="tabs plain">{items.map(([k, l]) => <button type="button" key={k} class={k === value ? 'on' : ''} aria-pressed={k === value} onClick={() => { sfx('click'); onPick(k); }}>{l}</button>)}</div>;
}
export function CardChoice({ ids, value, onPick }: { ids: string[]; value: string | null; onPick: (id: string) => void }) {
  return (
    <div class="choices">
      {ids.map((id) => (
        <button type="button" key={id} class={`pick ${value === id ? 'on' : ''}`} aria-pressed={value === id} onClick={() => { sfx('card'); onPick(id); }}><CardFace card={CARDS[id]} /></button>
      ))}
    </div>
  );
}

/** HP a warrior carries between battles. */
export function HpBar({ w }: { w: WarriorState }) {
  const r = hpShare(w);
  return <span class={`whp ${r < 0.35 ? 'low' : r < 0.7 ? 'mid' : ''}`} role="img" aria-label={`HP ${w.hp}/${maxHpOf(w)}`}><i style={{ width: `${r * 100}%` }} /><b>{w.hp}/{maxHpOf(w)}</b></span>;
}
export const STAT_LABELS = [['hp', '最大HP'], ['atk', '攻撃'], ['def', '防御'], ['luck', '運'], ['income', '収入'], ['governance', '統治']] as const;
export function StatRow({ id, level }: { id: string; level: number }) {
  const s = statsAt(id, level);
  return <dl class="stats">{STAT_LABELS.map(([k, l]) => <div key={k}><dt>{l}</dt><dd>{s[k]}{k === 'income' ? '%' : ''}</dd></div>)}</dl>;
}
export function Skills({ id }: { id: string }) {
  const d = WARRIORS[id];
  return (
    <div class="skills">
      <p><b class="tag tech">固有技</b><strong>{d.technique.name}</strong><span class="mana">霊{d.technique.mana}</span><br />{describeEffects(d.technique.effects)}</p>
      <p><b class="tag lead">大将技</b><strong>{d.leaderSkill.name}</strong><br />{describeLeader(d.leaderSkill)}</p>
    </div>
  );
}
export function statusText(w: WarriorState): string {
  if (w.status === 'dead') return '討死';
  if (w.status === 'ronin') return '主のない流浪の身';
  const post = w.territory ? `${TERRITORIES[w.territory].name}に配置中` : '待機中';
  return w.status === 'captured' ? `${post}（元・${FACTIONS[w.homeFaction].name}）` : post;
}
export function WarriorDetail({ w }: { w: WarriorState }) {
  const d = WARRIORS[w.defId];
  const next = expToNext(w.level);
  return (
    <div class="wdetail">
      <div class="whead">
        <div class="portrait" style={{ background: FACTIONS[w.faction].dark }}><Sprite id={w.defId} size={96} /></div>
        <div><small>{d.title}</small><h3>{d.name}</h3><p><Chip f={w.faction} /> Lv{w.level}　{d.growthLabel}</p>
          <div class="bar exp" title="経験値"><i style={{ width: `${(w.exp / next) * 100}%` }} /><span>経験 {w.exp}/{next}</span></div></div>
      </div>
      {w.status !== 'dead' && <div class="hpline"><span>HP</span><HpBar w={w} /><small>{w.hp >= maxHpOf(w) ? '万全' : `全快まで${turnsToHeal(w, store.game ?? undefined)}ターン`}</small></div>}
      <StatRow id={w.defId} level={w.level} />
      <p class="kv"><span>俸禄 <b>{fmt(d.salary)}</b>／ターン</span><span>{statusText(w)}</span>{!d.capturable && <span>捕縛不可</span>}</p>
      <Skills id={w.defId} />
    </div>
  );
}
/** Compact selectable row used for parties and assignments. */
export function WarriorRow({ w, on, badge, onClick, disabled }: { w: WarriorState; on?: boolean; badge?: string; onClick: () => void; disabled?: boolean }) {
  const s = statsAt(w.defId, w.level), d = WARRIORS[w.defId];
  return (
    <button type="button" class={`wrow ${on ? 'on' : ''}`} aria-pressed={!!on} disabled={disabled} onClick={() => { sfx('click'); onClick(); }}>
      <span class="face" style={{ background: FACTIONS[w.faction].dark }}><Sprite id={w.defId} size={48} /></span>
      <span class="winfo"><b>{d.name}</b><small>Lv{w.level}　{w.territory ? TERRITORIES[w.territory].name : '待機'}</small>
        {usable(w) && <HpBar w={w} />}<small>攻{s.atk} 防{s.def} 運{s.luck} 収{s.income}%</small></span>
      {badge && <em>{badge}</em>}
    </button>
  );
}
export const captureRule = `敵のHPが${CONFIRMED.captureHp}以下になると捕縛を試せる。HPが低いほど成功しやすい`;
