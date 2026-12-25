import { useEffect, useRef, useState } from 'preact/hooks';
import { CARDS } from '../data/cards';
import { CONFIRMED, PROVISIONAL as P } from '../data/config';
import { foeOf } from '../data/foes';
import { TERRITORIES } from '../data/territories';
import { SHIKI } from '../data/shiki';
import { cardTags, describeEffects, describeLeader, PASSIVE_TEXT, STATUS_INFO } from '../data/text';
import { WARRIORS } from '../data/warriors';
import * as B from '../engine/battle';
import { finishBattle } from '../engine/strategy';
import type { BattleEvent, BattleState, GameState, HandCard, PassiveId, StatusId, Unit, UnitSnap } from '../engine/types';
import { FoeInfo, moveIcon } from './codex';
import { Btn, CardPile, fmt, Glossary, Modal, PHONE, Skills, shortName, Sprite, StatRow, RecruitButton, Tabs, useMedia } from './common';
import { CardPeek, cardNeed, ChoiceSheet, Hand, Peek } from './hand';
import { sfx, type Sfx } from './sfx';
import { isBig, sceneUrl } from './art';
import { commit, store } from './store';

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const DELAY: Partial<Record<BattleEvent['type'], number>> = {
  attack: 300, technique: 620, dodge: 280, block: 130, heal: 190, status: 150, poison: 280, curse: 200, down: 340, stunned: 380, guard: 160, captureOk: 800, captureFail: 600, turn: 560, card: 130, draw: 90, end: 500, resource: 60,
  doom: 460, revive: 480, flee: 480, grow: 170, explode: 360, steal: 220, drain: 260, litter: 260, stance: 160, trap: 320, shiki: 300, kenki: 90, dice: 700, gold: 200,
};
type Sel = { kind: 'card'; uid: number } | { kind: 'tech'; index: number } | null;

/** Everything gathered on the player's side that no single warrior carries. */
function Gathered({ b }: { b: BattleState }) {
  const rage = B.fury(b), n = b.next, plus = (x: number) => `${x > 0 ? '+' : ''}${x}`;
  const chips: Array<[string, string]> = [
    ...(b.kenki ? [['kenki', `剣気 ${b.kenki}`] as [string, string]] : []),
    ...(b.echo.any ? [['', `次の札が2回${b.echo.any > 1 ? `×${b.echo.any}` : ''}`] as [string, string]] : []),
    ...(b.echo.attack ? [['', `次の攻撃札が2回${b.echo.attack > 1 ? `×${b.echo.attack}` : ''}`] as [string, string]] : []),
    ...(b.echo.skill ? [['', `次の攻撃でない札が2回${b.echo.skill > 1 ? `×${b.echo.skill}` : ''}`] as [string, string]] : []),
    ...(b.freeTech ? [['', '次の固有技 霊0'] as [string, string]] : []),
    ...(n.energy ? [[n.energy < 0 ? 'bad' : 'next', `次番 気力${plus(n.energy)}`] as [string, string]] : []), ...(n.draw ? [[n.draw < 0 ? 'bad' : 'next', `次番 引く札${plus(n.draw)}`] as [string, string]] : []),
    ...(n.block ? [['next', `次番 防壁${plus(n.block)}`] as [string, string]] : []), ...(n.mana ? [['next', `次番 霊力${plus(n.mana)}`] as [string, string]] : []),
    ...(b.gold ? [['gold', `金${plus(b.gold)}`] as [string, string]] : []), ...(rage ? [['bad', `激昂 敵の攻撃+${rage}%`] as [string, string]] : []),
  ];
  const slots = b.school === 'magic' || b.shiki.length ? B.shikiSlots(b) : 0;
  if (!chips.length && !slots) return null;
  return (
    <>
      {slots > 0 && <span class="familiars" role="img" aria-label={`式神 ${b.shiki.map((k) => SHIKI[k].short).join('') || 'なし'}`}>{Array.from({ length: Math.max(slots, b.shiki.length) }, (_, i) => { const k = b.shiki[i]; return <i key={i} class={k ? 'in' : ''} style={k ? { background: SHIKI[k].tint } : undefined} title={k ? SHIKI[k].text(B.shikiPower(b, k, false), B.shikiPower(b, k, true)) : undefined}>{k ? SHIKI[k].short : ''}</i>; })}</span>}
      {chips.map(([kind, t]) => <span key={t} class={`gchip ${kind}`}>{t}</span>)}
    </>
  );
}

export function BattleScreen({ g }: { g: GameState }) {
  const b = g.battle!;
  const [snap, setSnap] = useState<UnitSnap[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [sel, setSel] = useState<Sel>(null);
  const [info, setInfo] = useState<number | null>(null);
  const [pile, setPile] = useState<'draw' | 'discard' | 'exhausted' | null>(null);
  const [aura, setAura] = useState(false);
  const [quit, setQuit] = useState(false);
  const [banner, setBanner] = useState<{ text: string; kind: string } | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const phone = useMedia(PHONE), noHover = useMedia('(hover: none)');
  /** Without a mouse nothing is used at the first touch: it is shown first. */
  const careful = phone || noHover;
  const [msg, setMsg] = useState(careful ? '札か味方に触れると、効果が大きく出る' : '札を使うか、味方に触れて固有技を放て');
  const stage = useRef<HTMLDivElement>(null);
  const live = useRef(true);
  const lock = useRef(false);
  const el = (i?: number) => (i === undefined ? null : stage.current?.querySelector<HTMLElement>(`[data-u="${i}"]`) ?? null);

  const float = (i: number | undefined, text: string, cls: string) => {
    const u = el(i);
    if (!u) return;
    const s = document.createElement('span');
    s.className = `float ${cls}`; s.textContent = text; s.style.marginLeft = `${Math.random() * 36 - 18}px`;
    u.append(s); setTimeout(() => s.remove(), 900);
  };
  const lunge = (i: number | undefined, px: number) => {
    const u = i === undefined ? null : b.units[i];
    if (!u || still) return;
    el(i)?.querySelector('.figure')?.animate([{ transform: 'none' }, { transform: `translate(${u.side === 'ally' ? px : -px}px,-10px)`, offset: 0.35 }, { transform: 'none' }], { duration: 300, easing: 'ease-out' });
  };
  const hurt = (i: number | undefined, crit?: boolean) => {
    const u = el(i);
    if (!u) return;
    const cut = document.createElement('span'); cut.className = `slash ${crit ? 'crit' : ''}`; u.append(cut); setTimeout(() => cut.remove(), 320);
    if (still) return;
    u.querySelector('.figure')?.animate([{ transform: 'translateX(0)', filter: 'brightness(4) saturate(0)' }, { transform: 'translateX(-9px)', filter: 'brightness(2)' }, { transform: 'translateX(8px)' }, { transform: 'translateX(0)' }], { duration: 260 });
    if (crit) stage.current?.animate([{ transform: 'translate(0)' }, { transform: 'translate(-7px,4px)' }, { transform: 'translate(6px,-4px)' }, { transform: 'translate(0)' }], { duration: 220 });
  };

  async function play(events: BattleEvent[]) {
    lock.current = true; setBusy(true);
    for (const e of events) {
      if (!live.current) return;
      const who = (i?: number) => (i === undefined ? '' : shortName(b.units[i].name));
      let s: Sfx | null = null;
      switch (e.type) {
        case 'attack': lunge(e.from, 54); hurt(e.to, e.crit); s = e.crit ? 'crit' : e.amount ? 'hit' : 'block';
          float(e.to, e.amount ? `${e.amount}` : '防いだ', e.crit ? 'crit' : e.amount ? 'dmg' : 'blk');
          setMsg(`${e.from === undefined ? '' : `${who(e.from)}の攻撃！ `}${who(e.to)}に${e.amount}${e.crit ? '（会心）' : ''}`); break;
        case 'trap': s = 'crit'; float(e.to, `罠 ${e.amount}`, 'bad'); hurt(e.to); setMsg(`${who(e.to)}が罠にかかった！`); break;
        case 'shiki': s = 'tech'; setMsg(e.text!); break;
        case 'kenki': s = 'card'; setMsg(`剣気+${e.amount}`); break;
        case 'dice': s = 'drum'; setBanner({ text: `賽の目　${e.amount}`, kind: 'ally' }); setMsg(`賽の目は${e.amount}！`); break;
        case 'gold': s = 'capture'; setMsg(e.amount! > 0 ? `金${fmt(e.amount!)}を得た` : `金${fmt(-e.amount!)}を払った`); break;
        case 'technique': s = 'tech'; lunge(e.from, 30); setBanner({ text: e.text!, kind: b.units[e.from!].side }); setMsg(`${who(e.from)}の固有技「${e.text}」`); break;
        case 'dodge': s = 'dodge'; lunge(e.from, 40); lunge(e.to, -30); float(e.to, '回避', 'blk'); setMsg(`${who(e.to)}は身をかわした`); break;
        case 'block': s = 'block'; float(e.to, e.amount ? `防壁+${e.amount}` : '剥がれた', 'blk'); break;
        case 'heal': s = 'heal'; float(e.to, `+${e.amount}`, 'heal'); break;
        case 'status': float(e.to, `${STATUS_INFO[e.text as StatusId].name}+${e.amount}`, STATUS_INFO[e.text as StatusId].good ? 'heal' : 'bad'); break;
        case 'poison': s = 'hit'; float(e.to, `毒 ${e.amount}`, 'bad'); break;
        case 'curse': s = 'hit'; float(e.to, `${e.amount}`, 'bad'); setMsg(e.text === 'blood' ? `${who(e.to)}は血を代償にした` : '手札の厄が一行を蝕む'); break;
        case 'down': s = 'down'; setMsg(`${who(e.to)}、倒れる！`); break;
        case 'stunned': float(e.to, '動けない', 'bad'); setMsg(`${who(e.to)}は動けない`); break;
        case 'guard': lunge(e.from, 18); setMsg(e.from === undefined ? `「${e.text}」が災いする` : `${who(e.from)}の「${e.text}」`); break;
        case 'doom': s = 'crit'; float(e.to, '死相', 'bad'); setMsg(`${who(e.to)}の死相が満ちた…`); break;
        case 'revive': s = 'heal'; float(e.to, b.units[e.to!].side === 'ally' ? '踏みとどまる' : '蘇り', 'heal'); setMsg(`${who(e.to)}は${b.units[e.to!].side === 'ally' ? 'こらえた！' : '起き上がった！'}`); break;
        case 'flee': s = 'dodge'; float(e.to, '逃走', 'blk'); setMsg(`${who(e.to)}は金を持って逃げ去った！`); break;
        case 'grow': float(e.to, `攻撃+${e.amount}%`, 'crit small'); break;
        case 'explode': s = 'crit'; setMsg(`${who(e.from)}が爆ぜた！`); break;
        case 'steal': float(e.from, '盗み', 'bad'); setMsg(`${who(e.from)}に金を盗まれた。倒せば取り返せる`); break;
        case 'drain': s = 'dodge'; setMsg(`${who(e.from)}に霊力を${e.amount}奪われた`); break;
        case 'litter': s = 'card'; float(e.from, `${e.text}×${e.amount}`, 'bad'); setMsg(`捨札に「${e.text}」が${e.amount}枚混ざった`); break;
        case 'captureOk': s = 'capture'; float(e.to, '捕縛！', 'heal'); setMsg(`${who(e.to)}を捕らえた！`); break;
        case 'captureFail': s = 'dodge'; float(e.to, '失敗', 'bad'); setMsg(`捕縛失敗…（成功率${e.amount}%）`); break;
        case 'turn': s = 'drum'; setBanner({ text: e.text === 'ally' ? `第${e.amount}合　自軍の番` : '敵軍の番', kind: e.text! }); break;
        case 'card': s = 'card'; setMsg(`「${e.text}」`); break;
        case 'end': s = b.phase === 'won' ? 'win' : 'lose'; setBanner({ text: b.phase === 'won' ? '勝利' : '敗北', kind: 'finish' }); break;
      }
      if (s) sfx(s);
      setSnap(e.snap);
      await wait((DELAY[e.type] ?? 100) * (still ? 0.35 : 1));
      if (e.type === 'turn' || e.type === 'technique' || e.type === 'dice') setBanner(null);
    }
    if (!live.current) return;
    lock.current = false;
    setSnap(null); setBusy(false);
    if (b.phase !== 'player') { await wait(700); if (live.current) finish(); }
  }
  function finish() { if (store.game?.battle === b) { finishBattle(g); commit(); } }
  useEffect(() => {
    live.current = true;
    const ev = store.opening; store.opening = [];
    if (ev.length) void play(ev); else if (b.phase !== 'player') finish();
    return () => { live.current = false; };
  }, []);

  /** Runs an engine action, then animates what happened. The engine is the only source of truth. */
  const act = (fn: () => BattleEvent[] | null) => {
    if (lock.current) return;
    const ev = fn();
    setSel(null);
    if (ev) { commit(); void play(ev); }
  };
  const held = sel?.kind === 'card' ? b.hand.find((c) => c.uid === sel.uid) : undefined;
  const caster = sel?.kind === 'tech' ? b.units[sel.index] : undefined;
  const selEffects = held ? B.effectsOf(CARDS[held.id]) : caster ? WARRIORS[caster.defId].technique.effects : null;
  const usable = held ? B.canPlay(b, held) : !!caster && B.canUseTechnique(b, caster);
  const aim = selEffects && usable ? B.needsTarget(selEffects) : null;
  /** More than one possible target: the player has to point at one. */
  const many = !!aim && B.alive(b, aim).length > 1;
  const use = (uid: number, target: number | null) => act(() => B.playCard(b, uid, target, g));
  const fire = (target: number | null) => {
    if (held) use(held.uid, target);
    else if (caster) act(() => B.useTechnique(b, caster.index, target, g));
  };
  const clickCard = (h: HandCard) => {
    if (sel?.kind === 'card' && sel.uid === h.uid) return setSel(null);
    if (careful) { sfx('card'); return setSel({ kind: 'card', uid: h.uid }); }
    if (lock.current) return;
    const c = CARDS[h.id], no = B.refusal(b, h);
    if (no) { setSel(null); return setMsg(no); }
    const need = cardNeed(c);
    if (need && B.alive(b, need).length > 1) { setSel({ kind: 'card', uid: h.uid }); return setMsg(`${need === 'enemy' ? '狙う敵を選べ' : '味方を選べ'}${cardTags(c).map(([t]) => `・${t}`).join('')}`); }
    use(h.uid, null);
  };
  const clickUnit = (u: Unit) => {
    if (careful && u.side === 'ally' && u.state === 'up' && !(sel?.kind === 'tech' && sel.index === u.index)) { sfx('click'); return setSel({ kind: 'tech', index: u.index }); }
    if (lock.current) return;
    if (u.side === 'enemy') { setSel(null); return setInfo(u.index); }
    if (sel?.kind === 'tech' && sel.index === u.index) return setSel(null);
    if (u.state !== 'up') return;
    const t = WARRIORS[u.defId].technique;
    if (!B.canUseTechnique(b, u)) return setMsg(u.status.stun ? `${shortName(u.name)}は気絶している` : `霊力が足りない（${t.name}：${B.techniqueCost(b, u)}）`);
    const need = B.needsTarget(t.effects);
    if (need && B.alive(b, need).length > 1) { setSel({ kind: 'tech', index: u.index }); return setMsg(`${t.name}：狙う敵を選べ`); }
    act(() => B.useTechnique(b, u.index, null, g));
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setSel(null); };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, []);

  const unitView = (u: Unit) => {
    const s = snap?.[u.index] ?? u;
    const enemy = u.side === 'enemy', big = isBig(WARRIORS[u.defId].sprite);
    const targetable = !!aim && (aim === 'enemy') === enemy && u.state === 'up' && !busy;
    const t = WARRIORS[u.defId].technique, ready = !enemy && !busy && B.canUseTechnique(b, u);
    const it = u.intent, move = B.moveOf(u), trait = enemy ? foeOf(u.defId).passive ?? {} : {};
    const blow = move?.effects.find((x) => x.type === 'damage'), aimAt = it?.target === undefined ? null : b.units.find((x) => x.side === 'ally' && x.state === 'up' && x.status.taunt > 0) ?? b.units[it.target];
    const slot = u.index % 3;
    return (
      <div key={u.index} data-u={u.index} class={`unit ${u.side} s${slot} ${s.state} ${targetable ? 'aim' : ''} ${hover === u.index ? 'hot' : ''} ${ready && !sel ? 'ready' : ''} ${sel?.kind === 'tech' && sel.index === u.index ? 'casting' : ''} ${big ? 'big' : ''} ${u.fled ? 'fled' : ''}`}
        onClickCapture={(ev) => { if (!targetable) return; ev.stopPropagation(); fire(u.index); }}>
        {enemy && s.state === 'up' && !busy && it && (
          <div class={`intent ${it.type} ${move?.icon ?? ''}`} title={move ? `${move.name}：${describeEffects(move.effects)}` : undefined}>
            {s.status.stun > 0 ? '動けない' : s.status.confuse > 0 && B.isAttacking(u) ? <><b class="odd">惑い</b> →仲間</> : it.type === 'capture' ? <><b>捕縛</b> →{shortName(aimAt!.name)}</> : it.type === 'technique' ? (s.status.seal > 0 ? <>技を封じた</> : <><b>技</b> {t.name}</>)
              : move && <>{blow?.type === 'damage' ? <><b>攻 {B.attackPreview(b, u)}{blow.hits ? `×${blow.hits}` : ''}</b> →{blow.target === 'all' ? '全員' : blow.target === 'random' ? '誰か' : shortName(aimAt!.name)}{move.effects.length > 1 && <i>＋</i>}</> : <><b>{moveIcon(move.icon)}</b> {move.name}</>}</>}
          </div>
        )}
        <button type="button" class="figure" onClick={() => clickUnit(u)} aria-label={enemy ? `${u.name}` : `${u.name} 固有技 ${t.name}`}>
          <Sprite id={u.defId} flip={enemy && !big} />
        </button>
        <div class="plate2">
          <div class="nm">{u.leader && <i>将</i>}{shortName(u.name)}<small>Lv{u.level}</small>{!enemy && <button type="button" class="q" aria-label={`${u.name}の詳細`} onClick={() => setInfo(u.index)}>？</button>}</div>
          <div class="hp"><i style={{ width: `${(s.hp / u.maxHp) * 100}%` }} class={s.hp <= CONFIRMED.captureHp ? 'low' : ''} /><span>{s.hp}/{u.maxHp}</span>{s.block > 0 && <em title="防壁">{s.block}</em>}</div>
          <div class="sts">{(Object.keys(STATUS_INFO) as StatusId[]).filter((k) => s.status[k] > 0).map((k) => <span key={k} class={`${STATUS_INFO[k].good ? 'good' : 'bad'} ${k === 'doom' && s.status.doom >= s.hp ? 'lethal' : ''}`} title={STATUS_INFO[k].desc}>{STATUS_INFO[k].short}{s.status[k]}</span>)}
            {enemy && u.grow > 0 && <span class="trait" title={`攻撃+${u.grow}%`}>怒{u.grow}</span>}{(Object.keys(trait) as PassiveId[]).filter((k) => k !== 'evade' && k !== 'thorns').map((k) => <span key={k} class="trait" title={PASSIVE_TEXT[k].text(trait[k]!)}>{PASSIVE_TEXT[k].name}</span>)}</div>
          {!enemy && s.state === 'up' && <button type="button" class="techbtn" disabled={!ready && !careful} aria-disabled={!ready} onClick={() => clickUnit(u)}>{t.name}<b>霊{B.techniqueCost(b, u)}</b></button>}
          {enemy && !busy && B.canCapture(b, u) && <button type="button" class="capbtn" onClick={() => act(() => B.attemptCapture(b, u.index, g))}>捕縛 {B.captureChance(u.hp)}%</button>}
        </div>
      </div>
    );
  };
  const iu = info === null ? null : b.units[info];
  const place = b.territory ? TERRITORIES[b.territory].name : '天上';
  const lead = b.units.find((u) => u.side === 'ally' && u.leader)!;
  const stances = Object.keys(b.stances).length;
  const aimText = many ? (aim === 'enemy' ? '光っている敵に触れると使う' : '光っている味方に触れると使う') : null;
  return (
    <main class={`battle ${phone ? 'phone' : ''} ${busy ? 'busy' : ''}`}>
      <div class="bhead">
        <b>{b.kind === 'offense' ? `${place}${phone ? '攻め' : '攻略戦'}` : b.kind === 'defense' ? `${place}${phone ? '守り' : '防衛戦'}` : b.kind === 'event' ? `${place}の変事` : '最終決戦'}</b><span>第{b.turn}合</span>
        <span class="leadinfo">大将技「{WARRIORS[lead.defId].leaderSkill.name}」{describeLeader(WARRIORS[lead.defId].leaderSkill)}</span>
        <RecruitButton />
        <button type="button" class="btn sm" onClick={() => setAura(true)}>効果{stances > 0 && <em class="count">{stances}</em>}</button>
        <button type="button" class="btn sm" onClick={() => setQuit(true)}>撤退</button>
      </div>
      <div class={`stage ${aim ? 'aiming' : ''}`} ref={stage} onClick={(e) => { if (e.target === e.currentTarget) setSel(null); }} style={{ backgroundImage: `url("${sceneUrl(b.terrain)}")` }}>
        {b.units.map(unitView)}
        <button type="button" class="auras" aria-label="働いている効果" onClick={() => setAura(true)}><Gathered b={b} /></button>
        {banner && <div class={`banner ${banner.kind}`}>{banner.text}</div>}
        <p class="msg" aria-live="polite">{msg}</p>
        {careful && held && <CardPeek b={b} h={held} busy={busy} aim={aimText} onUse={() => fire(null)} onClose={() => setSel(null)} />}
        {careful && caster && (() => {
          const t = WARRIORS[caster.defId].technique, words = describeEffects(t.effects, (n) => B.techniqueDamage(b, caster, n), (k, n) => B.scaledStatus(b, k, n, undefined, caster.atk));
          return <Peek away={B.needsTarget(t.effects) === 'ally' ? 'enemies' : 'allies'} school="tech" name={t.name} note={`${shortName(caster.name)}の固有技`} head={<div class="costs"><b class="cost-m">霊{B.techniqueCost(b, caster)}</b></div>} text={words}
            terms={(Object.keys(STATUS_INFO) as StatusId[]).filter((k) => words.includes(STATUS_INFO[k].name)).map((k) => [STATUS_INFO[k].name, STATUS_INFO[k].desc])}
            refusal={usable ? null : caster.status.stun ? '気絶している' : '霊力が足りない'} aim={aimText} busy={busy} onUse={() => fire(null)} onClose={() => setSel(null)} onMore={() => setInfo(caster.index)} />;
        })()}
      </div>
      <div class="hud">
        <div class="res">
          <div class="energy" title="気力：札を使うための力。毎ターン全回復"><small>気力</small><b>{b.energy}</b><span>/{b.energyPerTurn}</span></div>
          <div class="manabox" title={`霊力：固有技と一部の札に使う。毎ターン${b.manaRegen}回復`}><small>霊力 <b>{b.mana}</b><span>/{CONFIRMED.manaMax}</span><em>＋{b.manaRegen}/合</em></small><div class="bar"><i style={{ width: `${b.mana}%` }} /></div></div>
          {phone ? <button type="button" class="pilebtn both" aria-label={`山札 ${b.draw.length}、捨札 ${b.discard.length}、放棄 ${b.exhausted.length}`} onClick={() => setPile('draw')}><span>山<b>{b.draw.length}</b></span><span>捨<b>{b.discard.length}</b></span></button> : <>
            <button type="button" class="pilebtn" onClick={() => setPile('draw')}>山札<b>{b.draw.length}</b></button>
            <button type="button" class="pilebtn" onClick={() => setPile('discard')}>捨札<b>{b.discard.length}</b></button>{b.exhausted.length > 0 && <button type="button" class="pilebtn gone" onClick={() => setPile('exhausted')}>放棄<b>{b.exhausted.length}</b></button>}</>}
          <Btn kind="primary end" disabled={busy || b.phase !== 'player' || !!b.choice} onClick={() => act(() => B.endTurn(b, g))}>番を終える</Btn>
        </div>
        <Hand b={b} phone={phone} chosen={sel?.kind === 'card' ? sel.uid : null} onClick={clickCard} onChoose={(uid) => setSel(uid === null ? null : { kind: 'card', uid })} onUse={use} onHover={setHover} />
      </div>
      {b.choice && !busy && b.phase === 'player' && <ChoiceSheet key={b.choice.uids.join()} b={b} onDone={(uids) => act(() => B.choose(b, uids, g))} />}
      {iu && (
        <Modal title={iu.name} onClose={() => setInfo(null)}>
          <div class="wdetail"><div class="whead"><div class="portrait"><Sprite id={iu.defId} size={96} flip={iu.side === 'enemy'} /></div><div><small>{WARRIORS[iu.defId].title}</small><p>Lv{iu.level}　HP {iu.hp}/{iu.maxHp}　防壁 {iu.block}</p><p>{iu.capturable ? '捕縛できる' : '捕縛できない'}</p></div></div>
            {iu.side === 'enemy' && <FoeInfo foe={foeOf(iu.defId)} b={b} u={iu} />}<StatRow id={iu.defId} level={iu.level} />{!(iu.side === 'enemy' && foeOf(iu.defId).own) && <Skills id={iu.defId} />}
            {!iu.leader && iu.side === 'ally' && <p class="note">大将技は大将の時だけ発動する。</p>}
            {(Object.keys(STATUS_INFO) as StatusId[]).filter((k) => iu.status[k] > 0).map((k) => <p key={k}><b>{STATUS_INFO[k].name}{iu.status[k]}</b>　{STATUS_INFO[k].desc}</p>)}</div>
        </Modal>
      )}
      {pile && (
        <Modal title="札の行方" onClose={() => setPile(null)} wide>
          <Tabs items={[['draw', `山札 ${b.draw.length}`], ['discard', `捨札 ${b.discard.length}`], ['exhausted', `放棄 ${b.exhausted.length}`]]} value={pile} onPick={setPile} />
          <p class="note">{pile === 'draw' ? '次に引く札。並びは順不同。尽きると捨札を切り直す。' : pile === 'discard' ? '山札が尽きると、切り直して山札になる。' : 'この戦の間は戻らない。戦が終われば束に戻る。'}</p>
          <CardPile ids={b[pile].map((c) => c.id)} />
          {b[pile].length ? <Glossary ids={b[pile].map((c) => c.id)} /> : <p>札はない。</p>}
        </Modal>
      )}
      {aura && (
        <Modal title="働いている効果" onClose={() => setAura(false)}>
          {(b.kenki > 0 || b.shiki.length > 0) && <ul class="effects">{b.kenki > 0 && <li>剣気 {b.kenki}　攻撃札の一撃ごとに、ダメージ+{b.kenki}</li>}{b.shiki.map((k, i) => <li key={i} style={{ borderColor: SHIKI[k].tint }}>{SHIKI[k].name}　{SHIKI[k].text(B.shikiPower(b, k, false), B.shikiPower(b, k, true))}</li>)}</ul>}
          <h3>この戦で得た構え</h3>{stances ? <ul class="effects">{Object.entries(b.stances).map(([k, v]) => <li key={k}>{describeLeader({ mods: { [k]: v } })}</li>)}</ul> : <p class="note">「構え」と記された札を使うと、ここに積み重なる。</p>}
          <h3>大将技</h3><ul class="effects"><li>{describeLeader(WARRIORS[lead.defId].leaderSkill)}</li>{b.units[3].leader && <li class="foeside">敵将　{describeLeader(WARRIORS[b.units[3].defId].leaderSkill)}</li>}</ul>
          <h3>家宝・名所・前触れ</h3>{Object.keys(b.land.ally).length ? <ul class="effects">{Object.entries(b.land.ally).map(([k, v]) => <li key={k}>{describeLeader({ mods: { [k]: v } })}</li>)}</ul> : <p class="note">なし</p>}
          {Object.keys(b.land.enemy).length > 0 && <><h3>敵の名所の加護</h3><ul class="effects">{Object.entries(b.land.enemy).map(([k, v]) => <li key={k} class="foeside">{describeLeader({ mods: { [k]: v } })}</li>)}</ul></>}
          <p class="note">{P.furyFrom}合目から、敵は激昂して合ごとに攻撃が{P.furyPct}%ずつ増す。</p>
        </Modal>
      )}
      {quit && (
        <Modal title="撤退しますか？" onClose={() => setQuit(false)} foot={<><Btn onClick={() => setQuit(false)}>戦いを続ける</Btn><Btn kind="danger" onClick={() => { if (lock.current) return; setQuit(false); B.retreat(b); finish(); }} disabled={busy}>撤退する</Btn></>}>
          <p>撤退は敗北として扱われます。{b.kind === 'defense' && `${place}は敵の手に落ちます。`}</p>
        </Modal>
      )}
    </main>
  );
}
