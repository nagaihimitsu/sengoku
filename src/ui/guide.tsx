import { useEffect, useRef, useState } from 'preact/hooks';
import type { GameState } from '../engine/types';
import { guide, GUIDED_TURNS, setGuide, told } from './guide-state';
import { FAREWELL, STEPS, type Step } from './guide-steps';
import { sfx } from './sfx';
import { lookAt } from './store';

/**
 * A hand on the shoulder for the first turns: one sentence beside the thing it is about. It never stands in the way: everything stays usable,
 * the text lets touches through, and it can be sent away at any time.
 */
interface Shown { step: Step | null; /** null: nothing to point at, the sentence stands alone */ box: { x: number; y: number; w: number; h: number } | null }
const pick = <T,>(v: T | ((g: GameState) => T), g: GameState): T => (typeof v === 'function' ? (v as (g: GameState) => T)(g) : v);
/** The part of the screen an element takes up, or null if it cannot be touched right now. */
function inSight(sel: string): Shown['box'] {
  for (const e of document.querySelectorAll<HTMLElement>(sel)) {
    const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = Math.min(r.top + r.height / 2, innerHeight - 4), top = r.width > 4 && x > 0 && y > 0 && x < innerWidth && y < innerHeight ? document.elementFromPoint(x, y) : null;
    if (top && (e.contains(top) || top.contains(e) && !top.matches('.veil,.modal'))) return { x: r.left, y: r.top, w: r.width, h: r.height };
  }
  return null;
}
const covered = () => !!document.querySelector('.veil,.reveal,.risen,.doors');
function now(g: GameState): Shown | null {
  for (const step of STEPS) {
    if (guide.seen.includes(step.id) || (step.until && guide.seen.includes(step.until)) || !step.when(g)) continue;
    const box = inSight(pick(step.at, g));
    if (box) return { step, box };
    // out of the picture, but the map lies open: offer to bring it back
    if (step.place && !covered() && !document.querySelector('.tpanel')) return { step, box: null };
  }
  return g.phase === 'player' && !g.dungeon && !covered() && (g.turn > GUIDED_TURNS || guide.seen.includes('lord')) ? { step: null, box: null } : null;
}
export function Guide({ g }: { g: GameState }) {
  const [at, setAt] = useState<Shown | null>(null), last = useRef(''), gone = useRef(0), bubble = useRef<HTMLDivElement>(null), [tall, setTall] = useState(120);
  useEffect(() => {
    // Something may fly past in front of the target for a moment: only when nothing is found twice in a row does the sentence go.
    const look = () => { const x = guide.on ? now(g) : null; if (!x && last.current && gone.current++ < 1) return; gone.current = 0; const key = JSON.stringify([x?.step?.id, x?.box && Object.values(x.box).map(Math.round)]); if (key !== last.current) { last.current = key; setAt(x); } };
    look(); const id = setInterval(look, 160);
    return () => clearInterval(id);
  }, [g]);
  useEffect(() => { if (bubble.current) setTall(bubble.current.offsetHeight); });
  if (!guide.on || !at) return null;
  const { step, box } = at, W = Math.min(340, innerWidth - 20), next = () => { sfx('stamp'); if (step) told(step.id); else setGuide(false); last.current = ''; setAt(null); };
  const mid = box ? box.x + box.w / 2 : innerWidth / 2, left = Math.min(innerWidth - W - 10, Math.max(10, mid - W / 2)), below = box ? box.y + box.h + 16 + tall < innerHeight - 6 && (box.y < tall + 24 || box.y + box.h / 2 < innerHeight * 0.42) : false;
  // Above its target the bubble hangs from its lower edge: its height is only known once it is there.
  const high = !box ? { top: `${Math.max(70, innerHeight * 0.22)}px` } : below ? { top: `${box.y + box.h + 14}px` } : box.y - tall - 14 > 6 ? { bottom: `${innerHeight - box.y + 14}px` } : { top: '6px' };
  return (
    <div class="guide">
      {box && <i class="hoop" style={{ left: `${box.x - 6}px`, top: `${box.y - 6}px`, width: `${box.w + 12}px`, height: `${box.h + 12}px` }} />}
      {!(step?.quiet && document.querySelector(step.quiet)) && <div class={`nudge ${box ? (below ? 'under' : 'over') : 'alone'}`} key={step?.id ?? 'bye'} ref={bubble} role="status" style={{ left: `${left}px`, ...high, width: `${W}px`, '--tip': `${Math.min(W - 26, Math.max(26, mid - left))}px` }}>
        <p dangerouslySetInnerHTML={{ __html: step ? pick(step.text, g) : FAREWELL }} />
        <div class="row"><button type="button" class="quit" onClick={() => { sfx('close'); setGuide(false); setAt(null); }}>{step ? '手引きをやめる' : ''}</button>
          {step?.place && !box && <button type="button" class="ok" onClick={() => { sfx('click'); lookAt(step.place!(g)); }}>そこを見る</button>}{(!step || step.ok) && <button type="button" class="ok" onClick={next}>{step ? '分かった' : 'いざ、天下へ'}</button>}</div>
      </div>}
    </div>
  );
}
