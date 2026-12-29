import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { CARDS } from '../data/cards';
import { CONFIRMED, PROVISIONAL as P } from '../data/config';
import { traitsAt } from '../data/growth';
import { DUNGEONS } from '../data/dungeons';
import { foeOf } from '../data/foes';
import { RANKS } from '../data/finale';
import { ITEMS } from '../data/items';
import { SHIKI } from '../data/shiki';
import { TERRITORIES } from '../data/territories';
import { cardTags, describeEffects, describeLeader, PASSIVE_TEXT, STATUS_INFO, traitName, type Real } from '../data/text';
import { signOf } from '../data/signs';
import { WARRIORS } from '../data/warriors';
import * as B from '../engine/battle';
import { finishBattle, itemSlots } from '../engine/strategy';
import type { BattleEvent, BattleState, GameState, HandCard, PassiveId, StatusId, Unit, UnitSnap } from '../engine/types';
import { gripUrl, isBig, isTall, sceneUrl } from './art';
import { CardPile, Glossary, Words } from './cards';
import { CardPeek, cardNeed, ChoiceSheet, Hand, Peek, Sum } from './hand';
import { BattleBelt, ItemPeek } from './items';
import { Btn, fmt, Head, Icon, Modal, PHONE, shortName, Tabs, useMedia } from './kit';
import { FoeInfo, MOVE_ICON } from './screens/codex';
import { SoundSwitches } from './screens/settings';
import { calm } from './settings';
import { sfx, type Sfx } from './sfx';
import { commit, store } from './store';
import { Abilities, Face, Sprite } from './warriors';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** How long each event is on stage, in milliseconds. */
const DELAY: Partial<Record<BattleEvent['type'], number>> = {
  attack: 300, beat: 170, technique: 620, dodge: 280, block: 130, heal: 190, status: 150, poison: 280, curse: 200, down: 340, stunned: 380, guard: 160, captureOk: 800, captureFail: 600, turn: 560, card: 180, draw: 90, end: 700, resource: 60,
  doom: 460, revive: 480, flee: 480, grow: 170, explode: 360, steal: 220, drain: 260, litter: 260, stance: 160, trap: 320, shiki: 300, kenki: 90, crit: 40, dice: 700, gold: 200, load: 150, cannon: 260, phase: 1150, call: 420, item: 340, spill: 520, swell: 520, web: 200, lop: 420, grasp: 420, free: 360, march: 640,
};
const STATUS_IDS = Object.keys(STATUS_INFO) as StatusId[];
type Sel = { kind: 'card'; uid: number } | { kind: 'tech'; index: number } | { kind: 'item'; index: number } | null;
type Pile = 'draw' | 'discard' | 'exhausted';

/** Everything gathered on the player's side that no single warrior carries. */
function Gathered({ b }: { b: BattleState }) {
  const rage = B.fury(b), n = b.next, plus = (x: number) => `${x > 0 ? '+' : ''}${x}`, twice = (x: number) => (x > 1 ? `×${x}` : '');
  const chips = ([
    b.kenki && ['kenki', `剣気 ${b.kenki}`], b.powder && ['powder', `火薬 ${b.powder}`],
    b.echo.any && ['', `次の札が2回${twice(b.echo.any)}`], b.echo.attack && ['', `次の攻撃札が2回${twice(b.echo.attack)}`], b.echo.skill && ['', `次の攻撃でない札が2回${twice(b.echo.skill)}`],
    b.freeTech && ['', `次の固有技 霊0${twice(b.freeTech)}`], b.freeCards && ['', `次の札 気力0${twice(b.freeCards)}`],
    n.energy && [n.energy < 0 ? 'bad' : 'next', `次番 気力${plus(n.energy)}`], n.draw && [n.draw < 0 ? 'bad' : 'next', `次番 引く札${plus(n.draw)}`], n.block && ['next', `次番 防壁${plus(n.block)}`], n.mana && ['next', `次番 霊力${plus(n.mana)}`],
    b.gold && ['gold', `金${plus(b.gold)}`], rage && ['bad', `激昂 敵の一撃+${rage}`],
  ] as Array<[string, string] | 0>).filter((x): x is [string, string] => !!x);
  const slots = b.school === 'magic' || b.shiki.length ? B.shikiSlots(b) : 0, gauge = b.crit > 0 || B.leaderMod(b, 'ally', 'critGauge') > 0;
  const guns = b.school === 'gun' || b.ammo > 0, room = B.ammoMax(b);
  if (!chips.length && !slots && !gauge && !guns && !b.cannons.length) return null;
  return (
    <>
      {guns && <span class={`ammo ${b.ammo ? '' : 'none'}`} role="img" aria-label={`弾 ${b.ammo}/${room}`}>弾<i>{Array.from({ length: room }, (_, i) => <u key={i} class={i < b.ammo ? 'in' : ''} />)}</i></span>}
      {b.cannons.length > 0 && <span class="cannons" role="img" aria-label={`大筒 ${b.cannons.map((c) => `${cannonBlow(b, c.value)}ダメージ・${c.turns}番後`).join('、')}`}>{b.cannons.map((c, i) => <i key={i} class={c.turns <= 1 ? 'soon' : ''} title={cannonText(b, c)}>砲<b>{cannonBlow(b, c.value)}</b><small>{c.turns <= 1 ? '次番' : `${c.turns}番後`}</small></i>)}</span>}
      {gauge && <span class={`gauge ${B.critReady(b) ? 'full' : ''}`} role="img" aria-label={`会心 ${b.crit}/${P.critFull}`}>会心<i>{Array.from({ length: P.critFull }, (_, i) => <u key={i} class={i < b.crit ? 'in' : ''} />)}</i></span>}
      {slots > 0 && <span class="familiars" role="img" aria-label={`式神 ${b.shiki.map((k) => SHIKI[k].short).join('') || 'なし'}`}>{Array.from({ length: Math.max(slots, b.shiki.length) }, (_, i) => { const k = b.shiki[i]; return <i key={i} class={k ? 'in' : ''} style={k ? { background: SHIKI[k].tint } : undefined} title={k ? SHIKI[k].text(B.shikiPower(b, k, false), B.shikiPower(b, k, true)) : undefined}>{k ? SHIKI[k].short : ''}</i>; })}</span>}
      {chips.map(([kind, t]) => <span key={t} class={`gchip ${kind}`}>{t}</span>)}
    </>
  );
}
const cannonBlow = (b: BattleState, n: number) => n + B.leaderMod(b, 'ally', 'cannonBonus');
const cannonText = (b: BattleState, c: { value: number; turns: number }) => `${c.turns <= 1 ? '次の番' : `${c.turns}番後`}の始めに、敵全体へ${cannonBlow(b, c.value)}ダメージ`;
/** What a technique's numbers are worth for this warrior right now. */
const force = (b: BattleState, u: Unit): Real => ({ dmg: (n) => B.techniqueDamage(b, u, n), st: (k, n) => B.realStatus(b, k, n), blk: (n) => B.realBlock(b, n), heal: (n) => B.realHeal(b, n) });
function TechPeek({ b, u, ...rest }: { b: BattleState; u: Unit; refusal: string | null; aim: string | null; busy: boolean; onUse: () => void; onClose: () => void; onMore: () => void }) {
  const t = B.techniqueOf(u), now = describeEffects(t.effects, force(b, u)), hit = t.effects.find((e) => e.type === 'damage' && !e.per), parts: B.Part[] = [];
  const total = hit && 'value' in hit ? B.techniqueDamage(b, u, hit.value, parts) : 0;
  return <Peek {...rest} away={B.needsTarget(t.effects) === 'ally' ? 'enemies' : 'allies'} school="tech" name={t.name} note={`${shortName(u.name)}の固有技・一戦に一度`} head={<div class="costs"><b class="cost-m">霊{B.techniqueCost(b, u)}</b></div>}
    text={<Words plain={describeEffects(t.effects)} now={now} />} sum={hit && 'value' in hit ? <Sum base={hit.value} parts={parts} total={total} /> : undefined} terms={STATUS_IDS.filter((k) => now.includes(STATUS_INFO[k].name)).map((k) => [STATUS_INFO[k].name, STATUS_INFO[k].desc])} />;
}

const burns = (u: Unit) => !!foeOf(u.defId).passive?.kindle;
/** Threads of fire between those who would set each other alight. They are measured, because every layout puts the figures elsewhere. */
function Fire({ at, units, standing }: { at: { current: HTMLDivElement | null }; units: Unit[]; standing: boolean[] }) {
  const [lines, setLines] = useState<string[]>([]), key = standing.join();
  useLayoutEffect(() => {
    const measure = () => {
      const box = at.current?.getBoundingClientRect();
      if (!box) return;
      const mid = (i: number) => { const r = at.current!.querySelector(`[data-u="${i}"] .figure`)!.getBoundingClientRect(); return [r.left + r.width / 2 - box.left, r.top + r.height * 0.62 - box.top]; };
      setLines(units.flatMap((u, i) => {
        const v = units[i + 1];
        if (u.side !== 'enemy' || !v || !standing[i] || !standing[i + 1] || !(burns(u) || burns(v))) return [];
        const [x, y] = mid(i), [p, q] = mid(i + 1);
        return [`M${x} ${y}Q${(x + p) / 2} ${(y + q) / 2 + 26} ${p} ${q}`];
      }));
    };
    measure();
    const seen = new ResizeObserver(measure); seen.observe(at.current!);
    return () => seen.disconnect();
  }, [key]);
  return <svg class="firethread" aria-hidden="true">{lines.map((d) => <g key={d}><path d={d} /><path d={d} /></g>)}</svg>;
}

export function BattleScreen({ g }: { g: GameState }) {
  const b = g.battle!;
  const [snap, setSnap] = useState<UnitSnap[] | null>(null), [busy, setBusy] = useState(false), [sel, setSel] = useState<Sel>(null), [info, setInfo] = useState<number | null>(null);
  const [pile, setPile] = useState<Pile | null>(null), [aura, setAura] = useState(false), [quit, setQuit] = useState(false);
  const [banner, setBanner] = useState<{ text: string; sub?: string; kind: string; who?: string } | null>(null), [hover, setHover] = useState<number | null>(null), [look, setLook] = useState<number | null>(null);
  /** While the enemy moves: the figures of the own turn that just ended. The engine has already dealt the next hand. */
  const [rest, setRest] = useState<{ turn: number; energy: number; mana: number; draw: number; discard: number } | null>(null);
  const phone = useMedia(PHONE), noHover = useMedia('(hover: none)');
  /** Without a mouse nothing is used at the first touch: it is shown first. */
  const careful = phone || noHover;
  const [msg, setMsg] = useState(careful ? '札か味方に触れると、効果が大きく出る' : '札を使うか、味方に触れて固有技を放て');
  const stage = useRef<HTMLDivElement>(null), field = useRef<HTMLElement>(null), live = useRef(true), lock = useRef(false);
  /** While events play, the enemy who stood there at the time: the engine is already ahead. */
  const nameAt = (e: BattleEvent, i?: number) => (i === undefined ? '' : shortName(WARRIORS[e.snap[i].defId].name));
  const el = (i?: number) => (i === undefined ? null : stage.current?.querySelector<HTMLElement>(`[data-u="${i}"]`) ?? null);

  // ---------- small movements; the state never depends on them ----------
  const float = (i: number | undefined, text: string, cls: string) => {
    const u = el(i);
    if (!u) return;
    const s = document.createElement('span'), n = u.querySelectorAll('.float').length;
    s.className = `float ${cls}`; s.textContent = text; s.style.setProperty('--dx', `${Math.random() * 40 - 20}px`); s.style.setProperty('--dy', `${-n * 20}px`);
    u.append(s); setTimeout(() => s.remove(), 1000);
  };
  const lunge = (i: number | undefined, px: number) => {
    const u = i === undefined ? null : b.units[i];
    if (!u || calm()) return;
    const x = u.side === 'ally' ? px : -px, move = phone ? `translateY(${u.side === 'ally' ? -Math.abs(px) * 0.5 : Math.abs(px) * 0.5}px) scale(1.08)` : `translate(${x}px,-10px)`;
    el(i)?.querySelector('.figure')?.animate([{ transform: 'none' }, { transform: phone ? 'scale(.94)' : `translateX(${-x * 0.18}px)`, offset: 0.22 }, { transform: move, offset: 0.5 }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.3,.1,.3,1)' });
  };
  const burst = (i: number | undefined, kind: string, ms = 420) => { const u = el(i); if (!u) return; const s = document.createElement('span'); s.className = `burst ${kind}`; u.append(s); setTimeout(() => s.remove(), ms); };
  const hurt = (i: number | undefined, amount: number, heavy?: boolean) => {
    const u = el(i);
    if (!u) return;
    burst(i, heavy ? 'slash heavy' : 'slash', 340);
    if (calm()) return;
    const k = Math.min(1.8, 0.7 + amount / 26);
    u.querySelector('.figure')?.animate([{ transform: 'none', filter: 'brightness(3.4) saturate(.2)' }, { transform: `translateX(${-8 * k}px) rotate(${-2 * k}deg)`, filter: 'brightness(1.7)' }, { transform: `translateX(${7 * k}px)` }, { transform: 'none' }], { duration: 270 });
    if (heavy || amount >= 24) stage.current?.animate([{ transform: 'none' }, { transform: 'translate(-7px,5px)' }, { transform: 'translate(6px,-4px)' }, { transform: 'translate(-3px,2px)' }, { transform: 'none' }], { duration: 260 });
  };
  /** A copy of a card in hand that can fly while the hand itself already shows what comes next. */
  const ghostOf = (from: HTMLElement) => {
    const r = from.firstElementChild!.getBoundingClientRect(), ghost = from.firstElementChild!.cloneNode(true) as HTMLElement;
    ghost.classList.add('ghost'); Object.assign(ghost.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    field.current!.append(ghost);
    return { ghost, r };
  };
  /** A used card leaves the hand towards its target. */
  const throwCard = (uid: number, target: number | null) => {
    const from = field.current?.querySelector<HTMLElement>(`.hc[data-uid="${uid}"]`), to = (target === null ? stage.current : el(target))?.getBoundingClientRect();
    if (!from || !to || calm()) return;
    from.classList.add('thrown');
    const { ghost, r } = ghostOf(from), dx = to.left + to.width / 2 - r.left - r.width / 2, dy = to.top + to.height / 2 - r.top - r.height / 2;
    ghost.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${dx * 0.55}px,${dy * 0.6 - 30}px) scale(1.12)`, opacity: 1, offset: 0.45 }, { transform: `translate(${dx}px,${dy}px) scale(.32) rotate(8deg)`, opacity: 0 }], { duration: 270, easing: 'ease-in' }).onfinish = () => ghost.remove();
  };
  /** A used item grows out of the belt and flies to where it works. */
  const throwItem = (i: number, target: number | null) => {
    const from = field.current?.querySelectorAll<HTMLElement>('.belt .pouch')[i]?.querySelector('img'), to = (target === null ? stage.current : el(target))?.getBoundingClientRect();
    if (!from || !to || calm()) return;
    const r = from.getBoundingClientRect(), ghost = from.cloneNode(true) as HTMLElement, dx = to.left + to.width / 2 - r.left - r.width / 2, dy = to.top + to.height / 2 - r.top - r.height / 2;
    ghost.classList.add('ghost', 'thrown'); Object.assign(ghost.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    field.current!.append(ghost);
    ghost.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${dx * 0.5}px,${dy * 0.5}px) scale(2.4) rotate(-10deg)`, opacity: 1, offset: 0.5 }, { transform: `translate(${dx}px,${dy}px) scale(1.7) rotate(12deg)`, opacity: 0 }], { duration: 380, easing: 'ease-in-out' }).onfinish = () => ghost.remove();
  };
  /** The rest of the hand goes to the discard pile. */
  const sweep = () => {
    const to = field.current?.querySelector('.pilebtn.to')?.getBoundingClientRect();
    if (!to || calm()) return;
    field.current!.querySelectorAll<HTMLElement>('.hc:not(.thrown):not(.stays)').forEach((h, i) => { const { ghost, r } = ghostOf(h); ghost.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${to.left + to.width / 2 - r.left - r.width / 2}px,${to.top + to.height / 2 - r.top - r.height / 2}px) scale(.18) rotate(14deg)`, opacity: 0.2 }], { duration: 240, delay: i * 24, easing: 'ease-in', fill: 'both' }).onfinish = () => ghost.remove(); });
  };

  async function play(events: BattleEvent[]) {
    lock.current = true; setBusy(true);
    try { await show(events); } catch (e) { console.error(e); setBanner(null); } // it has all happened already: a picture that fails holds nobody up
    if (!live.current) return;
    lock.current = false;
    setSnap(null); setRest(null); setBusy(false);
    if (b.phase !== 'player') { await wait(calm() ? 300 : 700); if (live.current) finish(); }
  }
  async function show(events: BattleEvent[]) {
    let last = snap;
    for (const e of events) {
      if (!live.current) return;
      const who = (i?: number) => nameAt(e, i), good = e.type === 'status' && STATUS_INFO[e.text as StatusId].good;
      let s: Sfx | null = null;
      switch (e.type) {
        case 'attack': lunge(e.from, 54); if (e.amount) hurt(e.to, e.amount, e.crit); else burst(e.to, 'parry');
          s = e.crit ? 'crit' : !e.amount ? 'block' : e.amount >= 24 ? 'heavy' : 'hit';
          if (e.blocked && e.amount) float(e.to, `防${e.blocked}`, 'blk small');
          float(e.to, e.amount ? `${e.amount}` : '防いだ', e.crit ? 'crit' : e.amount ? 'dmg' : 'blk');
          setMsg(`${e.from === undefined ? '' : `${who(e.from)}の攻撃！ `}${who(e.to)}に${e.amount}${e.crit ? '（会心）' : ''}${e.blocked ? `（防壁が${e.blocked}防いだ）` : ''}`); break;
        case 'beat': s = 'block'; lunge(e.from, 14); for (const [i, x] of e.snap.entries()) if (b.units[i].side === 'ally' && x.state === 'up') { const lost = (last?.[i].hp ?? x.hp) - x.hp; burst(i, 'parry'); if (lost > 0) float(i, `${lost}`, 'bad small'); } setMsg(`${who(e.from)}の威圧が、札を使った一行を打つ`); break;
        case 'trap': s = 'crit'; float(e.to, `罠 ${e.amount}`, 'bad'); hurt(e.to, e.amount ?? 0, true); setMsg(`${who(e.to)}が罠にかかった！`); break;
        case 'shiki': s = 'tech'; setMsg(e.text!); break;
        case 'kenki': s = 'card'; setMsg(`剣気+${e.amount}`); break;
        case 'crit': if (e.amount === P.critFull) { s = 'shield'; setMsg('会心の気が満ちた！ 次の攻撃札は2倍'); } break;
        case 'dice': s = 'drum'; setBanner({ text: `賽の目　${e.amount}`, kind: 'ally' }); setMsg(`賽の目は${e.amount}！`); break;
        case 'gold': s = 'coin'; setMsg(e.amount! > 0 ? `金${fmt(e.amount!)}を得た` : `金${fmt(-e.amount!)}を払った`); break;
        case 'technique': s = 'tech'; lunge(e.from, 30); burst(e.from, 'aura', 620); setBanner({ text: e.text!, sub: `${b.units[e.from!].name}の固有技`, kind: `tech ${b.units[e.from!].side}`, who: b.units[e.from!].defId }); setMsg(`${who(e.from)}の固有技「${e.text}」`); break;
        case 'dodge': s = 'dodge'; lunge(e.from, 40); lunge(e.to, -30); float(e.to, '回避', 'blk'); setMsg(`${who(e.to)}は身をかわした`); break;
        case 'block': s = e.amount ? 'shield' : 'block'; float(e.to, e.amount ? `防壁+${e.amount}` : '剥がれた', 'blk'); if (e.amount) burst(e.to, 'guard'); break;
        case 'heal': s = 'heal'; float(e.to, e.text === 'max' ? `最大HP+${e.amount}` : `+${e.amount}`, 'heal'); burst(e.to, 'mend', 600); if (e.from !== undefined && b.units[e.from].side === 'enemy' && b.units[e.to!].side === 'ally') setMsg(`${who(e.from)}が、${who(e.to)}の傷に薬を塗ってくれた`); break;
        case 'status': s = good ? 'shield' : 'poison'; float(e.to, `${STATUS_INFO[e.text as StatusId].name}+${e.amount}`, good ? 'heal small' : 'bad small'); break;
        case 'poison': s = 'poison'; float(e.to, `毒 ${e.amount}`, 'bad'); break;
        case 'curse': s = 'poison'; float(e.to, `${e.amount}`, 'bad'); setMsg(e.text === 'blood' ? `${who(e.to)}は血を代償にした` : '手札の厄が一行を蝕む'); break;
        case 'down': s = 'down'; burst(e.to, 'fall', 600); setMsg(e.snap[e.to!].bones ? `${who(e.to)}は骨の山になった。放っておくと起き上がる` : `${who(e.to)}、倒れる！`); break;
        case 'swell': s = 'drum'; float(e.to, e.text ? '一気に！' : 'ごろり', e.text ? 'crit' : 'bad'); setMsg(e.amount === 3 ? `${who(e.to)}の雪玉が${e.text ?? ''}見上げる大きさになった！ 次は雪崩だ！` : `${who(e.to)}が、雪玉をひと回り大きくした`); break;
        case 'web': s = e.amount! > 0 ? 'dodge' : 'card'; setMsg(e.amount! > 0 ? `糸が、手札を${e.amount}枚巻き取った。攻撃札で切れる` : `糸が切れて、「${e.text}」がほどけた`); break;
        case 'lop': s = 'heavy'; float(e.to, '首が落ちた', 'heal'); burst(e.to, 'fall', 520); setMsg(`${who(e.to)}の首が落ちた！ 残る首は${e.amount}つ`); break;
        case 'grasp': s = 'down'; lunge(e.from, 34); float(e.to, '握られた', 'bad'); setMsg(`大きな骨の手が、${who(e.to)}を握った！ 気力${P.gripCost}で振りほどける`); break;
        case 'free': s = 'dodge'; float(e.to, '振りほどいた', 'heal'); setMsg(`${who(e.to)}は骨の手から逃れた`); break;
        case 'march': s = e.amount! < 0 ? 'drum' : 'tech'; if (e.amount! < 0) { setBanner({ text: '行列が破れた', sub: '狐火が、いっせいにこちらを向く', kind: 'phase' }); setMsg('行列に手を出した！ 敵が襲ってくる！'); } else { burst(e.to, 'aura', 620); float(e.to, '尾が増えた', 'bad'); setMsg(e.amount ? `行列が通っていく。尾は${e.snap[e.to!].parts}本。あと${e.amount}合で通り過ぎる` : `行列の終わりが来た。${e.snap[e.to!].parts}本の尾が、こちらを向く！`); } break;
        case 'stunned': float(e.to, '動けない', 'bad'); setMsg(`${who(e.to)}は動けない`); break;
        case 'guard': lunge(e.from, 18); setMsg(e.from === undefined ? `「${e.text}」が災いする` : `${who(e.from)}の「${e.text}」`); break;
        case 'doom': s = 'crit'; float(e.to, '死相', 'bad'); setMsg(`${who(e.to)}の死相が満ちた…`); break;
        case 'revive': s = 'heal'; float(e.to, b.units[e.to!].side === 'ally' ? '踏みとどまる' : '蘇り', 'heal'); setMsg(`${who(e.to)}は${b.units[e.to!].side === 'ally' ? 'こらえた！' : '起き上がった！'}`); break;
        case 'flee': s = 'dodge'; float(e.to, e.text!.startsWith('金') ? '逃走' : '去った', 'blk'); setMsg(`${who(e.to)}は${e.text}`); break;
        case 'spill': s = e.text === 'お辞儀' ? 'dodge' : 'down'; float(e.to, e.text!, 'heal'); burst(e.to, 'splash', 520); setMsg(e.text === 'お辞儀' ? `${who(e.to)}はお辞儀を返し、皿の水をこぼした！` : `重い一撃で、${who(e.to)}の皿の水がこぼれた！`); break;
        case 'grow': float(e.to, `一撃${e.amount! > 0 ? '+' : ''}${e.amount}`, e.amount! > 0 ? 'crit small' : 'bad small'); break;
        case 'explode': s = 'heavy'; setMsg(e.from === undefined ? `${e.text}${e.text === '大筒' ? 'が火を噴く' : ''}！` : e.text === '自爆' ? `${who(e.from)}が爆ぜた！` : e.text === '燃え移り' ? `${who(e.from)}の火が、隣へ燃え移った！` : `${who(e.from)}の${e.text}！`);
          if (!calm() && e.text !== '爆発') stage.current?.animate([{ transform: 'none' }, { transform: 'translate(5px,6px)' }, { transform: 'translate(-6px,-3px)' }, { transform: 'none' }], { duration: 240 }); break;
        case 'load': s = 'shield'; setMsg(e.text === 'powder' ? `火薬を${e.amount}詰めた` : `弾を${e.amount}発込めた`); break;
        case 'cannon': s = 'stamp'; setMsg('大筒を据えた'); break;
        case 'phase': s = 'drum'; burst(e.to, 'aura', 620); setBanner({ text: e.text!, sub: `${WARRIORS[e.snap[e.to!].defId].name}、形相を変える`, kind: 'phase', who: e.snap[e.to!].defId }); setMsg(`${who(e.to)}が「${e.text}」に入った！`);
          if (!calm()) stage.current?.animate([{ filter: 'none' }, { filter: 'brightness(1.9) saturate(.4)' }, { filter: 'none' }], { duration: 420 }); break;
        case 'call': s = 'dodge'; burst(e.to, 'guard'); float(e.to, '参上', 'bad small'); setMsg(`${e.text}が加わった！`); break;
        case 'steal': float(e.from, '盗み', 'bad'); setMsg(`${who(e.from)}に金を盗まれた。倒せば取り返せる`); break;
        case 'drain': s = 'dodge'; setMsg(`${who(e.from)}に霊力を${e.amount}奪われた`); break;
        case 'litter': s = 'card'; float(e.from, `${e.text}×${e.amount}`, 'bad small'); setMsg(`捨札に「${e.text}」が${e.amount}枚混ざった`); break;
        case 'stance': s = 'shield'; break;
        case 'captureOk': s = 'capture'; float(e.to, '捕縛！', 'heal'); setMsg(`${who(e.to)}を捕らえた！`); break;
        case 'captureFail': s = 'dodge'; float(e.to, '失敗', 'bad'); setMsg(`捕縛失敗…（成功率${e.amount}%）`); break;
        case 'turn': s = 'drum'; if (e.text === 'ally') setRest(null); setBanner({ text: e.text === 'ally' ? '自軍の番' : '敵軍の番', sub: e.text === 'ally' ? `第${e.amount}合` : undefined, kind: `turn ${e.text!}` }); break;
        case 'item': s = 'reward'; setMsg(`道具「${e.text}」を使った`); break;
        case 'card': s = 'play'; setMsg(`「${e.text}」`); break;
        case 'draw': s = 'draw'; break;
        case 'end': s = b.phase === 'won' ? 'win' : 'lose'; setBanner({ text: b.phase === 'won' ? '勝利' : '敗北', kind: `finish ${b.phase}` }); break;
      }
      if (s) sfx(s);
      setSnap(e.snap); last = e.snap;
      await wait((DELAY[e.type] ?? 100) * (calm() ? 0.35 : 1));
      if (e.type === 'turn' || e.type === 'technique' || e.type === 'dice' || e.type === 'phase' || e.type === 'march') setBanner(null);
    }
  }
  /** The first look at the enemy, once the doors are open: one line, then the battle begins. */
  async function reveal(line: string) {
    lock.current = true; setBusy(true); setMsg(line); setBanner({ text: line, kind: 'sign' });
    await wait(calm() ? 700 : 1500);
    if (live.current) setBanner(null);
  }
  function finish() { if (store.game?.battle === b) { finishBattle(g); commit(); } }
  useEffect(() => {
    live.current = true;
    const ev = store.opening; store.opening = [];
    if (ev.length) { const line = b.kind === 'dungeon' ? null : b.units.filter((u) => u.side === 'enemy').map((u) => signOf(u.defId)).find((x) => x); void (async () => { if (line) await reveal(line); if (live.current) await play(ev); })(); } else if (b.phase !== 'player') finish();
    return () => { live.current = false; };
  }, []);

  /** Runs an engine action, then animates what happened. The engine is the only source of truth. */
  const act = (fn: () => BattleEvent[] | null) => {
    if (lock.current) return;
    const now = { turn: b.turn, energy: 0, mana: b.mana, draw: b.draw.length, discard: b.discard.length + b.hand.length }, ev = fn();
    setSel(null); setLook(null);
    // The turn is over, whether by the button or by the bell of a foe: the old hand goes, the new one waits until it is the player's turn again.
    if (ev?.some((e) => e.type === 'turn')) { sweep(); setRest(now); }
    if (ev) { commit(); void play(ev); }
  };
  const held = sel?.kind === 'card' ? b.hand.find((c) => c.uid === sel.uid) : undefined, caster = sel?.kind === 'tech' ? b.units[sel.index] : undefined, tool = sel?.kind === 'item' ? b.items[sel.index] : undefined, toolAt = sel?.kind === 'item' ? sel.index : -1;
  const selEffects = held ? B.effectsOf(CARDS[held.id]) : caster ? B.techniqueOf(caster).effects : tool ? ITEMS[tool].effects : null, usable = held ? B.canPlay(b, held) : tool ? !B.itemRefusal(b, tool) : !!caster && B.canUseTechnique(b, caster);
  const aim = selEffects && usable ? B.needsTarget(selEffects) : null;
  /** More than one possible target: the player has to point at one. */
  const many = !!aim && B.alive(b, aim).length > 1;
  const use = (uid: number, target: number | null) => { const h = b.hand.find((x) => x.uid === uid); if (lock.current || !h) return; if (B.canPlay(b, h)) throwCard(uid, target ?? (cardNeed(CARDS[h.id]) ? B.alive(b, cardNeed(CARDS[h.id])!)[0]?.index ?? null : null)); act(() => B.playCard(b, uid, target, g)); };
  const useItem = (i: number, target: number | null) => { if (lock.current || !b.items[i]) return; const need = B.needsTarget(ITEMS[b.items[i]].effects); if (!B.itemRefusal(b, b.items[i])) throwItem(i, target ?? (need ? B.alive(b, need)[0]?.index ?? null : null)); act(() => B.useItem(b, i, target, g)); };
  const fire = (target: number | null) => { if (tool) useItem(toolAt, target); else if (held) use(held.uid, target); else if (caster) act(() => B.useTechnique(b, caster.index, target, g)); };
  const clickCard = (h: HandCard) => {
    if (sel?.kind === 'card' && sel.uid === h.uid) { sfx('close'); return setSel(null); }
    if (careful) { sfx('card'); return setSel({ kind: 'card', uid: h.uid }); }
    if (lock.current) return;
    const c = CARDS[h.id], no = B.refusal(b, h);
    if (no) { sfx('deny'); setSel(null); return setMsg(no); }
    const need = cardNeed(c);
    if (need && B.alive(b, need).length > 1) { sfx('card'); setSel({ kind: 'card', uid: h.uid }); return setMsg(`${need === 'enemy' ? '狙う敵を選べ' : '味方を選べ'}${cardTags(c).map(([t]) => `・${t}`).join('')}`); }
    use(h.uid, null);
  };
  const clickItem = (i: number) => {
    if (sel?.kind === 'item' && sel.index === i) return setSel(null);
    if (careful) { sfx('card'); return setSel({ kind: 'item', index: i }); }
    if (lock.current) return;
    const x = ITEMS[b.items[i]], no = B.itemRefusal(b, x.id), need = B.needsTarget(x.effects);
    if (no) { sfx('deny'); setSel(null); return setMsg(no); }
    // An item is gone for good, so even with a mouse it is shown before it is used, unless a target has to be pointed at anyway.
    sfx('card'); setSel({ kind: 'item', index: i }); setMsg(need && B.alive(b, need).length > 1 ? `${x.name}：${need === 'enemy' ? '狙う敵を選べ' : '味方を選べ'}` : `${x.name}：使うなら「使う」を押せ`);
  };
  const clickUnit = (u: Unit) => {
    if (careful && u.side === 'ally' && u.state === 'up' && u.held === undefined && !(sel?.kind === 'tech' && sel.index === u.index)) { sfx('click'); return setSel({ kind: 'tech', index: u.index }); }
    if (lock.current) return;
    if (u.side === 'enemy') { sfx('open'); setSel(null); return setInfo(u.index); }
    if (sel?.kind === 'tech' && sel.index === u.index) { sfx('close'); return setSel(null); }
    if (u.state !== 'up') return;
    const t = B.techniqueOf(u);
    if (u.held !== undefined) { if (B.canBreakFree(b, u)) return act(() => B.breakFree(b, u.index, g)); sfx('deny'); return setMsg(u.status.stun ? '気絶している' : `振りほどくには気力が${P.gripCost}要る`); }
    if (!B.canUseTechnique(b, u)) { sfx('deny'); return setMsg(`${shortName(u.name)}：${B.techniqueRefusal(b, u) ?? '今は使えない'}`); }
    const need = B.needsTarget(t.effects);
    if (need && B.alive(b, need).length > 1) { sfx('click'); setSel({ kind: 'tech', index: u.index }); return setMsg(`${t.name}：狙う敵を選べ`); }
    act(() => B.useTechnique(b, u.index, null, g));
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setSel(null); };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, []);
  /** What the chosen card or technique, or the card under the mouse, would do to each enemy. */
  const plan = busy || b.phase !== 'player' || b.choice ? null : held ? (usable ? { uid: held.uid } : null) : caster ? (usable ? { unit: caster.index } : null) : tool ? (usable ? { item: toolAt } : null) : look !== null && b.hand.some((h) => h.uid === look && B.canPlay(b, h)) ? { uid: look } : null;

  const unitView = (u: Unit) => {
    const s = snap?.[u.index] ?? u, enemy = u.side === 'enemy', big = isBig(WARRIORS[s.defId].sprite), form = enemy && !busy ? B.nextPhase(b, u) : null;
    const targetable = !!aim && (aim === 'enemy') === enemy && u.state === 'up' && !busy, t = B.techniqueOf(u), ready = !enemy && !busy && B.canUseTechnique(b, u);
    const it = u.intent, veil = B.veiled(u), ball = enemy ? snap ? snap[u.index].ball ?? 0 : B.ballOf(u) : 0, parts = enemy ? snap ? snap[u.index].parts ?? 0 : B.partsOf(u) : 0, held = snap ? !!snap[u.index].held : u.held !== undefined, heap = s.state === 'down' ? s.bones : 0, move = B.moveOf(u), form0 = enemy ? B.habits(u) : null, trait = form0?.passive ?? {}, blow = move?.effects.find((x) => x.type === 'damage'), aimAt = B.preyOf(b, u);
    const f = enemy && plan && u.state === 'up' ? B.foresee(b, plan, u.index) : null, fore = f && (f.loss || f.blocked || f.down) ? f : null, share = s.hp / s.maxHp;
    return (
      <div key={u.index} data-u={u.index} class={`unit ${u.side} s${u.side === 'ally' ? u.index : u.index - allies} ${s.state} ${targetable ? 'aim' : ''} ${hover === u.index ? 'hot' : ''} ${ready && !sel ? 'ready' : ''} ${sel?.kind === 'tech' && sel.index === u.index ? 'casting' : ''} ${big ? 'big' : ''} ${enemy && isTall(WARRIORS[s.defId].sprite) ? 'tall' : ''} ${s.dry ? 'dry' : ''} ${u.fled ? 'fled' : ''} ${heap ? 'boneheap' : ''} ${ball ? `ball${ball}` : ''} ${s.block > 0 ? 'walled' : ''} ${held && s.state === 'up' ? 'held' : ''}`}
        onClickCapture={(ev) => { if (!targetable) return; ev.stopPropagation(); fire(u.index); }}>
        {enemy && s.state === 'up' && !busy && it && B.brewing(u) && <div class="brew" title={describeEffects(t.effects)}>次：{t.name}</div>}
        {heap ? <div class="intent wakes"><Icon n="up" />{heap > 1 ? <><b>{heap}</b><span>合で起きる</span></> : <span>この合に起きる</span>}</div> : null}
        {enemy && s.state === 'up' && !busy && it && (
          <div class={`intent ${it.type} ${veil ? 'veiled' : move?.icon ?? ''} ${blow?.type === 'damage' && blow.flat ? 'dire' : ''}`} title={veil ? '次の手は見えない。手の順は、いつも同じ' : move ? `${move.name}：${describeEffects(move.effects)}` : undefined}>
            {s.status.stun > 0 ? <span>動けない</span> : veil ? <b class="odd" aria-label="次の手は見えない">？</b> : s.status.confuse > 0 && B.isAttacking(u) ? <><Icon n="wind" /><b class="odd">惑い</b><span>仲間へ</span></> : it.type === 'capture' ? <><Icon n="seal" /><b>捕縛</b><span>{shortName(aimAt?.name ?? '')}へ</span></> : it.type === 'technique' ? (s.status.seal > 0 ? <span>技を封じた</span> : <><Icon n="art" /><b>技</b><span>{t.name}</span></>)
              : move && <><Icon n={MOVE_ICON[move.icon]} />{it.type === 'pass' ? <span>通り過ぎる</span> : blow?.type === 'damage' ? <><b>{B.attackPreview(b, u)}{blow.hits || blow.each ? `×${B.hitsOf(u, blow)}` : ''}</b><span>{blow.target === 'all' ? '全員' : blow.target === 'random' ? '誰か' : blow.target === 'held' ? '握られた者' : shortName(aimAt?.name ?? '')}{blow.flat && '貫通'}{move.effects.length > 1 && <i>＋</i>}</span></> : move.effects[0].type === 'swell' ? <><b>{3 - B.ballOf(u)}</b><span>合で雪崩</span></> : <span>{move.name}</span>}</>}
          </div>
        )}
        <button type="button" class="figure" onClick={() => clickUnit(u)} aria-label={enemy ? `${u.name}` : `${u.name} 固有技 ${t.name}`}><Sprite id={s.defId} flip={enemy && !big} dry={s.dry} heap={!!heap} ball={ball} parts={parts} />{held && s.state === 'up' && <img class="grip" src={gripUrl()} alt="骨の手に握られている" draggable={false} />}</button>
        <div class="plate2">
          <div class="nm">{u.leader && <i>将</i>}<span>{shortName(WARRIORS[s.defId].name)}</span><small>Lv{u.level}</small>{!enemy && <button type="button" class="q" aria-label={`${u.name}の詳細`} onClick={() => { sfx('open'); setInfo(u.index); }}>？</button>}</div>
          <div class="hp"><u style={{ width: `${share * 100}%` }} /><i style={{ width: `${share * 100}%` }} class={s.hp <= CONFIRMED.captureHp || share < P.deepWound ? 'low' : ''} />{fore && <s style={{ left: `${Math.max(0, s.hp - fore.loss) / s.maxHp * 100}%`, width: `${Math.min(s.hp, fore.loss) / s.maxHp * 100}%` }} />}{form && <q style={{ left: `${form.at}%` }} title={`HPが${form.at}%になると、形相を変える`} />}<span>{s.hp}/{s.maxHp}</span>{s.block > 0 && <em key={s.block} title="防壁"><Icon n="shield" />{s.block}</em>}{fore && <b class={`fore ${fore.down ? 'kill' : ''}`}>{fore.down ? (B.passive(u, 'bones') && B.alive(b, 'enemy').length > 1 ? '骨の山へ' : '討ち取る') : fore.loss ? `−${fore.loss}` : '防がれる'}</b>}</div>
          <div class="sts">{STATUS_IDS.filter((k) => s.status[k] > 0).map((k) => <span key={k} class={`${STATUS_INFO[k].good ? 'good' : 'bad'} ${k === 'doom' && s.status.doom >= s.hp ? 'lethal' : ''}`} title={STATUS_INFO[k].desc}>{STATUS_INFO[k].short}{s.status[k]}</span>)}
            {enemy && u.grow !== 0 && <span class={`trait ${u.grow < 0 ? 'faded' : ''}`} title={`一撃${u.grow > 0 ? '+' : ''}${u.grow}`}>{u.grow > 0 ? '怒' : '萎'}{Math.abs(u.grow)}</span>}{enemy && B.steady(b, u) && <span class="trait" title="気絶した次の番は、気絶しない">不屈</span>}{(Object.keys(trait) as PassiveId[]).filter((k) => k !== 'evade' && k !== 'thorns' && !(k === 'dish' && s.dry) && !(k === 'march' && !u.march)).map((k) => <span key={k} class="trait" title={PASSIVE_TEXT[k].text(trait[k]!)}>{k === 'heads' ? `残る首 ${B.headsOf(u)}` : k === 'march' ? `行列 残${u.march}合` : traitName(form0!, k)}{k === 'clock' && ` ${u.tally ?? 0}/${trait[k]}`}</span>)}</div>
          {!enemy && s.state === 'up' && held && <button type="button" class="techbtn wrench" disabled={!B.canBreakFree(b, u)} title="握られている間、固有技は使えない" onClick={() => clickUnit(u)}><span>振りほどく</span><b>気{P.gripCost}</b></button>}
          {!enemy && s.state === 'up' && !held && <button type="button" class="techbtn" disabled={!ready && !careful} aria-disabled={!ready} onClick={() => clickUnit(u)}><span>{t.name}</span><b>{u.techUsed ? '済' : `霊${B.techniqueCost(b, u)}`}</b></button>}
          {enemy && !busy && B.canCapture(b, u) && <button type="button" class="capbtn" onClick={() => act(() => B.attemptCapture(b, u.index, g))}><Icon n="seal" />捕縛 {B.captureChance(u.hp)}%</button>}
        </div>
      </div>
    );
  };
  const iu = info === null ? null : b.units[info], place = b.territory ? TERRITORIES[b.territory].name : '天上', lead = b.units.find((u) => u.side === 'ally' && u.leader)!, stances = Object.keys(b.stances).length, allies = b.units.filter((u) => u.side === 'ally').length, chief = b.units.find((u) => u.side === 'enemy' && u.leader);
  /** Fire that jumps to whoever stands next. There, and where one enemy goes on with what the one before began, they stand in their order on a phone, too. */
  const chain = b.units.some((u) => u.side === 'enemy' && burns(u));
  const aimText = many ? (aim === 'enemy' ? '光っている敵に触れると使う' : '光っている味方に触れると使う') : null;
  const helpers = b.units.filter((u) => u.side === 'ally' && u.state === 'up').flatMap((u) => traitsAt(u.defId, u.level, u.path).map((t) => ({ u, t })));
  const hud = rest ?? { turn: b.turn, energy: b.energy, mana: b.mana, draw: b.draw.length, discard: b.discard.length };
  const belt = <BattleBelt b={b} slots={itemSlots(g)} chosen={sel?.kind === 'item' ? sel.index : null} busy={busy} onPick={clickItem} />;
  const openPile = (p: Pile) => { sfx('open'); setPile(p); };
  return (
    <main class={`battle ${phone ? 'phone' : ''} ${busy ? 'busy' : ''} ${b.kind}`} ref={field}>
      <div class="bhead">
        <p class="where"><b>{b.kind === 'offense' ? `${place}${phone ? '攻め' : '攻略戦'}` : b.kind === 'defense' ? `${place}${phone ? '守り' : '防衛戦'}` : b.kind === 'event' ? `${place}の変事` : b.kind === 'dungeon' ? `${DUNGEONS[b.territory!].name}　${g.dungeon!.stage === 'boss' ? '主の間' : `地下${g.dungeons[b.territory!].floor}階`}` : `${phone ? '' : '天魔との総力戦　'}${RANKS[g.finale?.at ?? 2].name}`}</b><span class="round">第{hud.turn}合{b.reserve && b.reserve.length > 0 && <em title="倒れた者に代わって出てくる">{phone ? '控え' : '敵の控え'}{b.reserve.length}</em>}</span></p>
        {phone && belt}
        <span class="leadinfo">大将技「{WARRIORS[lead.defId].leaderSkill.name}」{describeLeader(WARRIORS[lead.defId].leaderSkill)}</span>
        <Btn kind="sm" snd="open" onClick={() => setAura(true)}>効果{stances > 0 && <em class="tally">{stances}</em>}</Btn>
        {B.canRetreat(b) ? <Btn kind="sm" onClick={() => setQuit(true)}>撤退</Btn> : <span class="noway" title="迷宮の戦からは退けない">退路なし</span>}
      </div>
      <div class={`stage ${aim ? 'aiming' : ''} ${chain || b.units.some((u) => u.side === 'enemy' && foeOf(u.defId).moves.some((m) => m.follow)) ? 'inrow' : ''}`} ref={stage} onClick={(e) => { if (e.target === e.currentTarget) setSel(null); }} style={{ '--scene': `url("${sceneUrl(b.terrain)}")` }}>
        {chain && <Fire at={stage} units={b.units} standing={b.units.map((u) => (snap?.[u.index] ?? u).state === 'up')} />}
        {b.units.map(unitView)}
        <button type="button" class="auras" aria-label="働いている効果" onClick={() => { sfx('open'); setAura(true); }}><Gathered b={b} /></button>
        {banner && <div class={`banner ${banner.kind}`} key={banner.text}>{banner.who && <Sprite id={banner.who} size={120} />}<p>{banner.sub && <small>{banner.sub}</small>}{banner.text}</p></div>}
        <p class="msg" aria-live="polite">{msg}</p>
        {careful && held && <CardPeek key={held.uid} b={b} h={held} busy={busy} aim={aimText} onUse={() => fire(null)} onClose={() => setSel(null)} />}
        {tool && <ItemPeek key={`i${toolAt}${tool}`} b={b} i={toolAt} busy={busy} aim={aimText} onUse={() => fire(null)} onClose={() => setSel(null)} />}
        {careful && caster && <TechPeek key={`t${caster.index}`} b={b} u={caster} refusal={usable ? null : B.techniqueRefusal(b, caster) ?? '今は使えない'} aim={aimText} busy={busy} onUse={() => fire(null)} onClose={() => setSel(null)} onMore={() => setInfo(caster.index)} />}
      </div>
      <div class="hud">
        <div class="res">
          <div class={`energy ${hud.energy ? '' : 'spent'}`} title="気力：札を使うための力。合ごとに全回復"><small>気力</small><b key={hud.energy}>{hud.energy}</b><span>/{b.energyPerTurn}</span></div>
          <div class="manabox" title={`霊力：固有技と一部の札に使う。合ごとに${b.manaRegen}回復`}><small>霊力 <b>{hud.mana}</b><span>/{CONFIRMED.manaMax}</span><em>＋{b.manaRegen}/合</em></small><div class="mbar"><i style={{ width: `${hud.mana}%` }} /></div></div>
          {phone ? <button type="button" class="pilebtn both to" aria-label={`山札 ${hud.draw}、捨札 ${hud.discard}、放棄 ${b.exhausted.length}`} onClick={() => openPile('draw')}><span><Icon n="draw" /><b>{hud.draw}</b></span><span><Icon n="discard" /><b>{hud.discard}</b></span></button> : <>
            <button type="button" class="pilebtn" onClick={() => openPile('draw')}><Icon n="draw" />山札<b>{hud.draw}</b></button>
            <button type="button" class="pilebtn to" onClick={() => openPile('discard')}><Icon n="discard" />捨札<b>{hud.discard}</b></button>{b.exhausted.length > 0 && <button type="button" class="pilebtn gone" onClick={() => openPile('exhausted')}><Icon n="gone" />放棄<b>{b.exhausted.length}</b></button>}{belt}</>}
          <Btn kind={`end ${b.hand.some((h) => B.canPlay(b, h)) || busy ? '' : 'call'}`} disabled={busy || b.phase !== 'player' || !!b.choice} onClick={() => act(() => B.endTurn(b, g))}>番を終える</Btn>
        </div>
        <Hand b={b} dealt={!rest} phone={phone} chosen={sel?.kind === 'card' ? sel.uid : null} onClick={clickCard} onChoose={(uid) => setSel(uid === null ? null : { kind: 'card', uid })} onUse={use} onHover={setHover} onLook={setLook} />
      </div>
      {b.choice && !busy && b.phase === 'player' && <ChoiceSheet key={b.choice.uids.join()} b={b} onDone={(uids) => act(() => B.choose(b, uids, g))} />}
      {iu && (
        <Modal title={iu.name} onClose={() => setInfo(null)}>
          <div class="wdetail">
            <div class="brief-unit"><Face id={iu.defId} f={iu.side === 'ally' ? g.player : b.attacker !== 'heaven' && b.kind === 'defense' ? b.attacker : b.kind === 'offense' && b.territory ? g.owner[b.territory] : 'neutral'} size={84} flip={iu.side === 'enemy'} /><div><small>{WARRIORS[iu.defId].title}</small><p><b>Lv{iu.level}</b>　HP {iu.hp}/{iu.maxHp}　防壁 {iu.block}</p><p class="tags">{iu.leader && <span class="mark gold">{iu.side === 'ally' ? '大将' : '敵大将'}</span>}{iu.side === 'enemy' && <span class="mark">{iu.capturable ? '捕縛できる' : '捕縛できない'}</span>}</p></div></div>
            {STATUS_IDS.some((k) => iu.status[k] > 0) && <ul class="abilities afflictions">{STATUS_IDS.filter((k) => iu.status[k] > 0).map((k) => <li key={k} class={STATUS_INFO[k].good ? 'boost' : 'ill'}><i>{STATUS_INFO[k].short}{iu.status[k]}</i><p><b>{STATUS_INFO[k].name}</b>{STATUS_INFO[k].desc}</p></li>)}</ul>}
            {iu.side === 'enemy' && <FoeInfo foe={B.habits(iu)} b={b} u={iu} />}
            {!(iu.side === 'enemy' && B.habits(iu).own) && <Abilities id={iu.defId} level={iu.level} path={iu.path} enemy={iu.side === 'enemy'} />}
            {!iu.leader && iu.side === 'ally' && <p class="note">大将技は、大将の時だけ働く。特性は、立っている間いつも働く。</p>}</div>
        </Modal>
      )}
      {pile && (
        <Modal title="札の行方" onClose={() => setPile(null)} wide>
          <Tabs items={[['draw', `山札 ${b.draw.length}`], ['discard', `捨札 ${b.discard.length}`], ['exhausted', `放棄 ${b.exhausted.length}`]]} value={pile} onPick={setPile} />
          <p class="note">{pile === 'draw' ? `次に引く札。並びは順不同。尽きると、捨札を切り直して引き続ける。何度でも切り直せる。` : pile === 'discard' ? '山札が尽きると、切り直して山札になる。' : 'この戦の間は戻らない。戦が終われば束に戻る。'}</p>
          <CardPile ids={b[pile].map((c) => c.id)} />
          {b[pile].length ? <Glossary ids={b[pile].map((c) => c.id)} /> : <p>札はない。</p>}
        </Modal>
      )}
      {aura && (
        <Modal title="働いている効果" onClose={() => setAura(false)}>
          {(b.school === 'gun' || b.ammo > 0 || b.powder > 0 || b.cannons.length > 0) && <ul class="effects">
            {(b.school === 'gun' || b.ammo > 0) && <li><b>弾 {b.ammo}/{B.ammoMax(b)}</b>弾を使う札に要る。{b.school === 'gun' && `番の始めに${P.ammoPerTurn + B.leaderMod(b, 'ally', 'loadTurn')}発ずつ込める`}</li>}
            {b.powder > 0 && <li><b>火薬 {b.powder}</b>次に弾を使って攻撃する札の、一撃のダメージ+{b.powder}</li>}{b.cannons.map((c, i) => <li key={i}><b>大筒</b>{cannonText(b, c)}</li>)}</ul>}
          {(b.kenki > 0 || b.shiki.length > 0) && <ul class="effects">{b.kenki > 0 && <li><b>剣気 {b.kenki}</b>攻撃札の一撃ごとに、ダメージ+{b.kenki}</li>}{b.shiki.map((k, i) => <li key={i} style={{ '--c': SHIKI[k].tint }}><b>{SHIKI[k].name}</b>{SHIKI[k].text(B.shikiPower(b, k, false), B.shikiPower(b, k, true))}</li>)}</ul>}
          <Head icon="stance">この戦で得た構え</Head>{stances ? <ul class="effects">{Object.entries(b.stances).map(([k, v]) => <li key={k}>{describeLeader({ mods: { [k]: v } })}</li>)}</ul> : <p class="note">「構え」と記された札を使うと、ここに積み重なる。</p>}
          <Head icon="crown">大将技</Head><ul class="effects"><li><b>{shortName(lead.name)}</b>{describeLeader(WARRIORS[lead.defId].leaderSkill)}</li>{chief && describeLeader(WARRIORS[chief.defId].leaderSkill, 'enemy') !== '効果なし' && <li class="foeside"><b>敵将 {shortName(chief.name)}</b>{describeLeader(WARRIORS[chief.defId].leaderSkill, 'enemy')}</li>}</ul>
          <Head icon="star" note="立っている間だけ働く">特性</Head>{helpers.length ? <ul class="effects">{helpers.map(({ u, t }) => <li key={u.index + t.name}><b>{shortName(u.name)}・{t.name}</b>{describeLeader(t)}</li>)}</ul> : <p class="note">なし</p>}
          <Head icon="shrine">家宝・名所・前触れ・守りの備え</Head>{Object.keys(b.land.ally).length ? <ul class="effects">{Object.entries(b.land.ally).map(([k, v]) => <li key={k}>{describeLeader({ mods: { [k]: v } })}</li>)}</ul> : <p class="note">なし</p>}
          {Object.keys(b.land.enemy).length > 0 && <><Head icon="skull">敵の守りの備えと名所の加護</Head><ul class="effects">{Object.entries(b.land.enemy).map(([k, v]) => <li key={k} class="foeside">{describeLeader({ mods: { [k]: v } }, 'enemy')}</li>)}</ul></>}
          <p class="note">{P.furyFrom}合目から、敵は激昂して合ごとに一撃が{P.furyStep}ずつ重くなる。</p>
          <Head icon="music">音</Head><div class="switches"><SoundSwitches /></div>
        </Modal>
      )}
      {quit && (
        <Modal title="撤退する？" ask onClose={() => setQuit(false)} foot={<><Btn onClick={() => setQuit(false)}>戦いを続ける</Btn><Btn kind="danger" onClick={() => { if (lock.current) return; setQuit(false); B.retreat(b); finish(); }} disabled={busy}>撤退する</Btn></>}>
          <p>撤退は敗北になる。{b.kind === 'defense' && `${place}は敵の手に落ちる。`}</p>
        </Modal>
      )}
      <div class="doors" aria-hidden="true"><i /><i /><b>{b.kind === 'defense' ? '守' : b.kind === 'boss' ? '天' : b.kind === 'dungeon' ? '迷宮' : '出陣'}</b></div>
    </main>
  );
}
