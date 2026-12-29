import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { CONFIRMED, expToNext, PROVISIONAL as P } from '../data/config';
import { FACTIONS } from '../data/factions';
import { GROWTH, ladder, maxLevel, mustChoose, techniqueAt, traitsAt, type Rung } from '../data/growth';
import { TERRITORIES } from '../data/territories';
import { describeEffect, describeEffects, describeLeader, PERSON_KIND, personKind } from '../data/text';
import { WARRIORS } from '../data/warriors';
import { adminBlock, choosePath, hpShare, maxHpOf, turnsToHeal, usable } from '../engine/strategy';
import type { FactionId, Trait, WarriorState } from '../engine/types';
import { figureUrl } from './art';
import { Bar, Btn, Chip, fmt, Head, Icon, shortName } from './kit';
import { DutyTag } from './muster';
import { sfx } from './sfx';
import { calm } from './settings';
import { commit, store } from './store';

export function Sprite({ id, size = 48, flip, dry, heap, ball, parts }: { id: string; size?: number; flip?: boolean; /** the water in the dish is gone */ dry?: boolean; /** it lies there as a heap of bones */ heap?: boolean; /** how big the snowball is by now */ ball?: number; /** how many heads or tails are left, or alight */ parts?: number }) {
  const d = WARRIORS[id].sprite;
  return <img class="sprite" src={heap ? figureUrl(`${id}:heap`, { ...d, body: 'bones' }) : dry && d.dish ? figureUrl(`${id}:dry`, { ...d, dish: 'dry' }) : ball && d.ball ? figureUrl(`${id}:ball${ball}`, { ...d, ball: ball as 1 | 2 | 3 }) : parts && d.tails ? figureUrl(`${id}:parts${parts}`, d.body === 'serpent' ? { ...d, heads: parts } : { ...d, tails: parts }) : figureUrl(id, d)} width={size} height={size} alt="" draggable={false} style={flip ? { transform: 'scaleX(-1)' } : undefined} />;
}
/** Head and shoulders in a frame of the nation's colour. Named warriors have a golden one. */
export function Face({ id, f, size = 52, flip }: { id: string; f: FactionId; size?: number; flip?: boolean }) {
  const named = !WARRIORS[id].mob && !WARRIORS[id].recruit;
  return <span class={`face ${named ? 'named' : ''}`} style={{ '--c': FACTIONS[f].color, '--d': FACTIONS[f].dark, '--s': `${size}px` }}><img src={figureUrl(id, WARRIORS[id].sprite)} alt="" draggable={false} style={flip ? { transform: 'scaleX(-1)' } : undefined} /></span>;
}
/** Who can only be won in battle, and who follows whoever pays. */
export function Rank({ id }: { id: string }) {
  const d = WARRIORS[id];
  return d.mob === undefined || d.recruit ? <span class={`rankmark ${d.recruit ? 'plain' : 'named'}`}>{d.recruit ? (d.yokai ? '妖の仲間' : '雇われ') : <><Icon n="crown" />名将</>}</span> : <span class="rankmark local">{d.mob === 'heaven' ? '天の者' : '野の者'}</span>;
}

/** HP a warrior carries between battles. */
export function HpBar({ w }: { w: WarriorState }) {
  const r = hpShare(w);
  return <Bar share={r} kind={`whp ${r < P.deepWound ? 'low' : r < 0.7 ? 'mid' : ''}`} label={`HP ${w.hp}/${maxHpOf(w)}`}>{w.hp}/{maxHpOf(w)}</Bar>;
}
export function ExpBar({ w }: { w: WarriorState }) {
  const top = w.level >= maxLevel(w.defId), next = expToNext(w.level);
  return <Bar share={top ? 1 : w.exp / next} kind="exp" label="経験">{top ? '極めた' : `経験 ${w.exp}/${next}`}</Bar>;
}
export function TraitLine({ t, tag, kind = 'trait' }: { t: Trait; tag: string; kind?: string }) {
  return <li class={kind}><i>{tag}</i><p><b>{t.name}</b>{describeLeader(t)}</p></li>;
}
/** What a warrior can do at a level: traits for everybody, the technique for mana, the leader's skill when leading. */
export function Abilities({ id, level, path, enemy }: { id: string; level: number; path?: number; enemy?: boolean }) {
  const t = techniqueAt(id, level), lead = WARRIORS[id].leaderSkill;
  return (
    <ul class="abilities">
      {!enemy && traitsAt(id, level, path).map((x) => <TraitLine key={x.name} t={x} tag="特性" />)}
      <li class="tech"><i>固有技</i><p><b>{t.name}</b><em class="mana">霊{t.mana}・一戦に一度</em>{describeEffects(t.effects)}</p></li>
      {describeLeader(lead, enemy ? 'enemy' : 'ally') !== '効果なし' && <TraitLine t={lead} tag="大将技" kind="lead" />}
    </ul>
  );
}
export const STEP: Record<Rung['kind'], string> = { trait: '特性', up: '特性が深まる', path: '二つの道', tech: '固有技が冴える', peak: '極意' };
/** What the technique gains at its rung. */
export const riderText = (id: string, r: Rung): string => `「${WARRIORS[id].technique.name}」${'mana' in r.rider! ? `の霊力-${r.rider.mana}` : `に、${describeEffect(r.rider!)}が加わる`}`;
/** The road from the first level to the last: what is reached, what comes next, and the fork that waits for a decision. */
export function Road({ w, own }: { w: WarriorState; own: boolean }) {
  const rungs = ladder(w.defId), next = rungs.find((r) => r.level > w.level);
  return (
    <ol class="ladder">
      {rungs.map((r) => {
        const got = w.level >= r.level, fork = r.kind === 'path' && got && w.path === undefined;
        return (
          <li key={r.level} class={`${got ? 'got' : ''} ${r === next ? 'next' : ''} ${fork ? 'fork' : ''}`}>
            <span class="lv"><small>Lv</small>{r.level}</span>
            <div><b class="step">{STEP[r.kind]}{!got && <Icon n="lock" />}</b>
              {r.kind === 'tech' && <p>{riderText(w.defId, r)}</p>}
              {r.kind === 'path' ? (fork && own ? <Fork w={w} /> : r.traits.map((t, i) => <p key={t.name} class={got && w.path !== i ? 'not' : ''}><strong>{t.name}</strong>{describeLeader(t)}</p>)) : r.traits.map((t) => <p key={t.name}><strong>{t.name}</strong>{describeLeader(t)}</p>)}</div>
          </li>
        );
      })}
    </ol>
  );
}
/** One of two abilities, for good: the first touch only picks, the button below decides. */
export function Fork({ w, onDone }: { w: WarriorState; onDone?: () => void }) {
  const g = store.game!, paths = GROWTH[w.defId].paths!, [pick, setPick] = useState<0 | 1 | null>(null), box = useRef<HTMLDivElement>(null);
  useEffect(() => { if (pick !== null) box.current?.lastElementChild?.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' }); }, [pick]); // on a small screen the button lies below
  return (
    <div class="forks" ref={box}>
      {paths.map((t, i) => <button type="button" key={t.name} class={`fork ${pick === i ? 'on' : ''}`} aria-pressed={pick === i} disabled={g.phase === 'battle'} onClick={() => { sfx('click'); setPick(pick === i ? null : i as 0 | 1); }}><b>{t.name}</b><span>{describeLeader(t)}</span></button>)}
      <small>{g.phase === 'battle' ? '戦が終わってから選べる。' : '一度決めると変えられない。'}</small>
      {g.phase !== 'battle' && <Btn kind="primary" snd="stamp" disabled={pick === null} onClick={() => { if (choosePath(g, w.id, pick!)) { commit(); onDone?.(); } }}>{pick === null ? '道を選べ' : `「${paths[pick].name}」に決める`}</Btn>}
    </div>
  );
}
export function statusText(w: WarriorState): string {
  if (w.status === 'dead') return '討死';
  if (w.status === 'ronin') return '主のない流浪の身';
  if (w.status === 'away') return 'まだ戦場に出ていない';
  if (w.status === 'held') return '加わる場所を待っている';
  const post = w.territory ? `${TERRITORIES[w.territory].name}に配置中` : '待機中';
  return w.status === 'captured' ? `${post}（元・${FACTIONS[w.homeFaction].name}）` : post;
}
/** The full page of one warrior. */
export function WarriorDetail({ w }: { w: WarriorState }) {
  const own = !!store.game && w.faction === store.game.player && usable(w), grows = !!GROWTH[w.defId];
  return (
    <div class="wdetail">
      <Hero id={w.defId} f={w.faction} level={w.level} dead={w.status === 'dead'}>
        <p class="where">{own ? <DutyTag g={store.game!} w={w} /> : <><Icon n={w.territory ? 'land' : 'rest'} />{statusText(w)}</>}{own && <button type="button" class={`star ${w.star ? 'on' : ''}`} aria-pressed={!!w.star} aria-label="一覧の先頭に出す" title="一覧の先頭に出す" onClick={() => { w.star = !w.star; sfx('click'); commit(); }}><Icon n="star" />{w.star ? '先頭に出している' : '先頭に出す'}</button>}</p>
        {grows && <ExpBar w={w} />}
      </Hero>
      {w.status !== 'dead' && <div class="hpline"><Icon n="heart" /><HpBar w={w} /><small>{w.hp >= maxHpOf(w) ? '万全' : `全快まで${w.faction === store.game?.player ? '最長' : ''}${turnsToHeal(w, store.game ?? undefined)}ターン`}</small></div>}
      <Abilities id={w.defId} level={w.level} path={w.path} enemy={!grows} />
      <Post id={w.defId} level={w.level} />
      {grows && <><Head icon="up" note={`最大Lv${maxLevel(w.defId)}・Lvごとに最大HP+${GROWTH[w.defId].hp}`}>成長の道</Head><Road w={w} own={own} /></>}
    </div>
  );
}
export function Hero({ id, f, level, dead, children }: { id: string; f: FactionId; level: number; dead?: boolean; children?: preact.ComponentChildren }) {
  const d = WARRIORS[id];
  return (
    <div class={`hero ${dead ? 'dead' : ''} ${d.recruit || d.mob ? '' : 'named'}`} style={{ '--c': FACTIONS[f].color, '--d': FACTIONS[f].dark }}>
      <Sprite id={id} size={132} />
      <div><p class="tags"><Rank id={id} /><Chip f={f} /></p><small>{d.title}</small><h3>{d.name}</h3><span class="biglv"><small>Lv</small>{level}</span>{children}</div>
    </div>
  );
}
/** What a warrior is worth at a post, and what they cost. */
export function Post({ id, level = 1 }: { id: string; level?: number }) {
  const d = WARRIORS[id];
  return <p class="post"><span title="内政を任せた領地の収入にかかる倍率。守将に就けても働かない"><Icon n="gold" />内政での収入 <b class={d.income > 100 ? 'good' : d.income < 100 ? 'bad' : ''}>{d.income}%</b></span><span title="内政を任せた地の、守りの戦の始めの防壁"><Icon n="shield" />内政での防壁 <b>+{adminBlock({ defId: id, level })}</b></span><span><Icon n="tag" />俸禄 <b>{fmt(d.salary)}</b>／ターン{personKind(d) === 'yokai' && !d.mob && <small>妖は銭を求めない</small>}</span>{!d.capturable && !d.recruit && <span>捕縛できない</span>}</p>;
}
/** One place in a party: whoever takes it, or nobody. `small` where several parties stand below one another. */
export function Slot({ w, tag, lead, none = '空き', small, label, disabled, onClick }: { w?: WarriorState; tag?: string; lead?: boolean; /** said of an empty place */ none?: string; small?: boolean; label?: string; disabled?: boolean; onClick?: () => void }) {
  const Tag = onClick ? 'button' : 'div', d = w && WARRIORS[w.defId];
  return (
    <Tag type={onClick && 'button'} class={`${small ? 'tslot' : 'slot'} ${lead ? 'leader' : ''} ${w ? '' : 'vacant'}`} aria-label={label} disabled={onClick && disabled} onClick={onClick}>
      {tag && w && <i>{tag}</i>}{w ? <Sprite id={w.defId} size={small ? 54 : 84} /> : <Icon n="person" />}<b>{!d ? none : small ? shortName(d.name) : d.name}</b>{w && <HpBar w={w} />}{w && !small && <small>Lv{w.level}</small>}
    </Tag>
  );
}
/** A row in any list of people: the face, a name with what stands beside and below it, and a mark at the end. */
export function PersonRow({ id, f, on, look = '', name, below, bar, end, disabled, onClick }: { id: string; f: FactionId; on?: boolean; look?: string; /** beside the name */ name?: ComponentChildren; below: ComponentChildren; bar?: ComponentChildren; end?: ComponentChildren; disabled?: boolean; onClick: () => void }) {
  const d = WARRIORS[id];
  return (
    <button type="button" class={`wrow ${on ? 'on' : ''} ${d.recruit || d.mob ? 'plain' : 'named'} ${look}`} aria-pressed={!!on} disabled={disabled} onClick={() => { sfx('click'); onClick(); }}>
      <Face id={id} f={f} /><span class="winfo"><span class="l1">{name}</span>{bar}<small class="l3">{below}</small></span>{end}
    </button>
  );
}
/** Somebody in service, for parties, assignments and the roster. */
export function WarriorRow({ w, on, badge, onClick, disabled, income, govern }: { w: WarriorState; on?: boolean; badge?: string; onClick: () => void; disabled?: boolean; /** what they are worth in the government of a place */ income?: boolean; /** and what they add to its defence there */ govern?: boolean }) {
  const d = WARRIORS[w.defId], r = hpShare(w), alive = usable(w) || w.status === 'held', traits = traitsAt(w.defId, w.level, w.path);
  const own = store.game?.player === w.faction;
  return (
    <PersonRow id={w.defId} f={w.faction} on={on} look={alive ? '' : 'lost'} disabled={disabled} onClick={onClick}
      name={<>{w.star && <Icon n="star" class="starred" />}<b>{d.name}</b><em class="lv">Lv{w.level}</em></>} bar={alive && <HpBar w={w} />}
      below={<>{own && alive ? <DutyTag g={store.game!} w={w} /> : w.territory ? <><Icon n="land" />{TERRITORIES[w.territory].name}</> : traits.length ? traits[traits.length - 1].name : ''}{own && alive && !govern && <span class="kindof">{PERSON_KIND[personKind(d)]}</span>}{income && <span class={d.income > 100 ? 'good' : d.income < 100 ? 'bad' : ''}><Icon n="gold" />{d.income}%</span>}{govern && <span class="good"><Icon n="shield" />+{adminBlock(w)}</span>}</>}
      end={badge ? <em class="badge">{badge}</em> : own && mustChoose(w) ? <em class="badge new">道を選べ</em> : alive && r < P.deepWound ? <em class="badge hurt">深手</em> : null} />
  );
}
export const captureRule = `敵のHPが${CONFIRMED.captureHp}以下になると捕縛を試せる。HPが低いほど成功しやすい`;
