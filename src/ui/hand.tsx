import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { CARDS } from '../data/cards';
import { CARD_RARITY, describeCard, SCHOOL, termsOf } from '../data/text';
import * as B from '../engine/battle';
import type { BattleState, CardDef, Choice, HandCard } from '../engine/types';
import { Btn, CardFace, Costs, Glossary, Modal, SmallCard } from './common';
import { sfx } from './sfx';

export const cardNeed = (c: CardDef) => B.needsTarget(B.effectsOf(c));
interface HandProps {
  b: BattleState; chosen: number | null; phone: boolean;
  /** Mouse, keyboard and assistive tools. */ onClick: (h: HandCard) => void;
  /** Touch: null puts the card back. */ onChoose: (uid: number | null) => void;
  onUse: (uid: number, target: number | null) => void;
  /** Unit under a finger that drags a card. */ onHover: (unit: number | null) => void;
}
/**
 * The cards in hand. With a finger: touch to read a card, slide sideways to leaf through the hand, push a card up and
 * let go to use it (on an enemy or friend if it needs one), or touch the chosen card again.
 */
export function Hand({ b, chosen, phone, onClick, onChoose, onUse, onHover }: HandProps) {
  const box = useRef<HTMLDivElement>(null);
  const touch = useRef<{ id: number; uid: number; before: number | null; x: number; y: number; moved: boolean; lifted: boolean } | null>(null);
  const lastTouch = useRef(0);
  const [lift, setLift] = useState<{ x: number; y: number; uid: number } | null>(null);
  // A slide over the cards must not become a scroll or a flick of the page: browsers swallow the tap after a flick.
  useEffect(() => { const el = box.current!, stop = (e: TouchEvent) => { if (e.cancelable) e.preventDefault(); }; el.addEventListener('touchmove', stop, { passive: false }); return () => el.removeEventListener('touchmove', stop); }, []);
  const at = (x: number): number | null => {
    const cards = [...box.current!.querySelectorAll<HTMLElement>('.hc')];
    const hit = cards.filter((c) => c.offsetLeft + box.current!.getBoundingClientRect().left <= x).pop() ?? cards[0];
    return hit ? Number(hit.dataset.uid) : null;
  };
  const unitAt = (x: number, y: number, uid: number): number | null => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-u]'), need = cardNeed(CARDS[b.hand.find((h) => h.uid === uid)!.id]);
    const u = el && b.units[Number(el.dataset.u)];
    return u && need && (need === 'enemy') === (u.side === 'enemy') && u.state === 'up' ? u.index : null;
  };
  const down = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' || touch.current) return;
    const uid = at(e.clientX);
    if (uid === null) return;
    touch.current = { id: e.pointerId, uid, before: chosen, x: e.clientX, y: e.clientY, moved: false, lifted: false };
    box.current!.setPointerCapture(e.pointerId);
    if (uid !== chosen) { sfx('card'); onChoose(uid); }
  };
  const move = (e: PointerEvent) => {
    const t = touch.current;
    if (!t || t.id !== e.pointerId) return;
    if (Math.hypot(e.clientX - t.x, e.clientY - t.y) > 10) t.moved = true;
    if (!t.lifted && t.y - e.clientY > 44 && t.y - e.clientY > Math.abs(e.clientX - t.x) * 0.8) t.lifted = true;
    if (t.lifted) { setLift({ x: e.clientX, y: e.clientY, uid: t.uid }); onHover(unitAt(e.clientX, e.clientY, t.uid)); return; }
    const uid = at(e.clientX);
    if (t.moved && uid !== null && uid !== t.uid) { t.uid = uid; t.before = null; onChoose(uid); }
  };
  const up = (e: PointerEvent) => {
    const t = touch.current;
    if (!t || t.id !== e.pointerId) return;
    touch.current = null; lastTouch.current = Date.now(); setLift(null); onHover(null);
    const h = b.hand.find((x) => x.uid === t.uid);
    if (!h || e.type === 'pointercancel') return;
    const need = cardNeed(CARDS[h.id]), sole = need ? B.alive(b, need).length === 1 : true;
    if (t.lifted) {
      if (e.clientY > box.current!.getBoundingClientRect().top) return; // brought back
      const u = unitAt(e.clientX, e.clientY, t.uid);
      if (u !== null || sole) onUse(t.uid, u);
    } else if (!t.moved && t.before === t.uid) { if (sole && B.canPlay(b, h)) onUse(t.uid, null); else onChoose(null); }
  };
  const lifted = lift && b.hand.find((h) => h.uid === lift.uid);
  return (
    <div class={`hand ${b.hand.length > 5 ? 'tight' : ''}`} ref={box} data-n={b.hand.length} style={{ '--n': b.hand.length, '--gaps': Math.max(1, b.hand.length - 1) }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      {b.hand.map((h) => {
        const d = CARDS[h.id], poor = !B.canPlay(b, h);
        return (
          <button type="button" key={h.uid} class={`hc ${chosen === h.uid ? 'on' : ''} ${lift?.uid === h.uid ? 'away' : ''}`} data-card={h.id} data-uid={h.uid} aria-label={`${d.name}　${describeCard(d)}`}
            onClick={() => { if (Date.now() - lastTouch.current > 700) onClick(h); }}>
            {phone ? <SmallCard card={d} battle={b} held={h} poor={poor} /> : <CardFace card={d} battle={b} held={h} poor={poor} />}
          </button>
        );
      })}
      {lifted && <div class="lifted" style={{ left: `${lift!.x}px`, top: `${lift!.y}px` }}><SmallCard card={CARDS[lifted.id]} battle={b} held={lifted} /></div>}
    </div>
  );
}

/** Large description of the chosen card or technique. It covers the half of the field that is not being aimed at. */
export function Peek({ away, head, school, name, note, text, terms, refusal, aim, busy, onUse, onClose, onMore }: {
  away: 'allies' | 'enemies'; head: ComponentChildren; school: string; name: string; note: string; text: string; terms: Array<[string, string]>;
  refusal: string | null; aim: string | null; busy: boolean; onUse: () => void; onClose: () => void; onMore?: () => void;
}) {
  return (
    <section class={`peek ${school} over-${away}`} aria-label={name}>
      <header>{head}<h3>{name}</h3><small>{note}</small><button type="button" class="x" aria-label="戻す" onClick={onClose}>×</button></header>
      <div class="pbody"><p class="ptext">{text}</p>{terms.map(([t, why]) => <p key={t} class="pterm"><b>{t}</b>{why}</p>)}</div>
      <footer>{onMore && <Btn kind="sm" onClick={onMore}>詳しく</Btn>}{refusal ? <span class="bad">{refusal}</span> : aim ? <span class="aimhint">{aim}</span> : <Btn kind="primary" disabled={busy} onClick={onUse}>使う</Btn>}</footer>
    </section>
  );
}
export function CardPeek({ b, h, ...rest }: { b: BattleState; h: HandCard; aim: string | null; busy: boolean; onUse: () => void; onClose: () => void }) {
  const c = CARDS[h.id], now = c.unplayable ? null : B.livePreview(b, h);
  const text = describeCard(c, (n) => B.cardDamage(b, n, c), (k, n) => B.scaledStatus(b, k, n, c), h.bonus);
  return <Peek {...rest} away={cardNeed(c) === 'ally' ? 'enemies' : 'allies'} school={c.school} name={c.name} note={`${SCHOOL[c.school]}・${CARD_RARITY[c.rarity]}`} head={<Costs card={c} battle={b} held={h} />}
    text={now === null ? text : `${text}（今 ${now}）`} terms={termsOf([c])} refusal={B.refusal(b, h)} />;
}

const ASK: Record<Choice['act'], (c: Choice) => string> = {
  toss: (c) => `捨てる札を${c.min}枚選べ`, burn: (c) => `放棄する札を${c.min}枚選べ`, copy: () => '写しを作る札を選べ', discover: () => '手札に加える札を1枚選べ',
  scry: () => '山札の上の札。いらない札を選んで捨てる', fetch: (c) => `${{ draw: '山札', discard: '捨札', exhausted: '放棄した札', hand: '手札', offer: '' }[c.from]}から${c.min}枚選べ`,
};
/** A card asks for cards. The field can be looked at before deciding. */
export function ChoiceSheet({ b, onDone }: { b: BattleState; onDone: (uids: number[]) => void }) {
  const c = b.choice!, [picked, setPicked] = useState<number[]>([]), [away, setAway] = useState(false);
  const pile = c.from === 'offer' ? c.offer : b[c.from];
  const cards = c.uids.map((u) => pile.find((x) => x.uid === u)!).filter(Boolean);
  if (c.act !== 'scry' && c.from === 'draw') cards.sort((x, y) => CARDS[x.id].name.localeCompare(CARDS[y.id].name, 'ja'));
  const tap = (u: number) => { sfx('card'); setPicked((o) => (o.includes(u) ? o.filter((x) => x !== u) : o.length < c.max ? [...o, u] : [...o.slice(1), u])); };
  const enough = picked.length >= c.min && picked.length <= c.max;
  if (away) return <button type="button" class="btn primary recall" onClick={() => setAway(false)}>札を選ぶ</button>;
  return (
    <Modal title={ASK[c.act](c)} wide foot={<><Btn onClick={() => setAway(true)}>戦場を見る</Btn><Btn kind="primary" disabled={!enough} onClick={() => onDone(picked)}>{c.act === 'scry' ? (picked.length ? `${picked.length}枚を捨てる` : '捨てずに進む') : c.max > 1 ? `決める（${picked.length}/${c.max}）` : '決める'}</Btn></>}>
      <div class="choices ask">{cards.map((h) => <button type="button" key={h.uid} class={`pick ${picked.includes(h.uid) ? 'on' : ''}`} aria-pressed={picked.includes(h.uid)} onClick={() => tap(h.uid)}><CardFace card={CARDS[h.id]} battle={b} held={h} /></button>)}</div>
      <Glossary ids={cards.map((h) => h.id)} />
    </Modal>
  );
}
