import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { FACTIONS } from '../data/factions';
import { mustPart, recruitOpen } from '../engine/strategy';
import type { FactionId } from '../engine/types';
import { guide } from './guide-state';
import { ICONS, type IconName } from './icons';
import { calm } from './settings';
import { sfx, type Sfx } from './sfx';
import { recruiting, showRecruit, store } from './store';

/** The building blocks every screen is made of. Their looks live in styles/kit.css. */
export const fmt = (n: number) => n.toLocaleString('ja-JP');
export const shortName = (n: string) => n.split(' ')[0];

export function Icon({ n, class: c = '' }: { n: IconName; class?: string }) {
  return <svg class={`icon ${c}`} viewBox="0 0 512 512" aria-hidden="true"><path d={ICONS[n]} /></svg>;
}
export function Btn({ onClick, children, kind = '', disabled, title, icon, snd = 'click' }: { onClick: () => void; children: ComponentChildren; kind?: string; disabled?: boolean; title?: string; icon?: IconName; snd?: Sfx }) {
  return <button type="button" class={`btn ${kind}`} disabled={disabled} title={title} onClick={() => { sfx(snd); onClick(); }}>{icon && <Icon n={icon} />}{children}</button>;
}
/** A nation's sign: colour and character, so that colour is never the only difference. */
export function Crest({ f, size = 28 }: { f: FactionId; size?: number }) {
  return <span class="crest" style={{ '--c': FACTIONS[f].color, '--d': FACTIONS[f].dark, '--s': `${size}px` }} aria-hidden="true">{FACTIONS[f].short}</span>;
}
export function Chip({ f }: { f: FactionId }) {
  return <span class="chip" style={{ '--c': FACTIONS[f].color, '--d': FACTIONS[f].dark }}>{f !== 'neutral' && <i>{FACTIONS[f].short}</i>}{f === 'neutral' ? '無の地' : FACTIONS[f].name}</span>;
}
/** A number that runs to its new value and lights up on the way. */
export function Count({ n, sign }: { n: number; sign?: boolean }) {
  const [now, set] = useState(n), from = useRef(n), box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const a = from.current;
    if (a === n) return;
    if (calm()) { from.current = n; set(n); return; }
    box.current?.animate([{ color: n > a ? '#ffe9a8' : '#ff9d86', transform: 'scale(1.12)' }, { transform: 'none' }], { duration: 620, easing: 'ease-out' });
    const t0 = performance.now(); let id = 0;
    const step = (t: number) => { const k = Math.min(1, (t - t0) / 520), v = Math.round(a + (n - a) * (1 - (1 - k) ** 3)); from.current = v; set(v); if (k < 1) id = requestAnimationFrame(step); };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [n]);
  return <span class="count" ref={box}>{sign && now > 0 ? '+' : ''}{fmt(now)}</span>;
}
/** In the header of the windows of a running campaign, but for those that ask to confirm something, and never in a battle. */
export function RecruitButton() {
  if (!store.game || store.game.phase === 'battle' || !recruitOpen(store.game) || recruiting.open || mustPart(store.game)) return null;
  return <button type="button" class="btn sm recruitbtn" onClick={() => { sfx('open'); showRecruit(true); }}><Icon n="hire" />募兵</button>;
}
/**
 * The keyboard goes into a window when it opens, and when it closes back to where it was: to the button that opened it, or else to the
 * window underneath, so that Escape always closes the one on top.
 */
export function useHeld() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const me = ref.current, was = document.activeElement as HTMLElement | null, on = { preventScroll: true };
    me?.focus(on);
    return () => {
      const now = document.activeElement;
      if (now && now !== document.body && !me?.contains(now)) return; // somebody has taken it meanwhile
      if (was?.isConnected && was !== document.body) was.focus(on);
      if (document.activeElement !== was || was === document.body) [...document.querySelectorAll<HTMLElement>('[role=dialog]')].filter((x) => x !== me && !me?.contains(x)).at(-1)?.focus(on);
    };
  }, []);
  return ref;
}
/**
 * A window over the present screen. `page` turns it into one of the main sections: it fills the space between the
 * resources above and the navigation below, both of which stay in reach. `rules` are what a player has to read once and not every time:
 * they wait behind a question mark, open while somebody is led through their first turns or where `ruled` says that they matter right now.
 * `ask` marks a question to be answered with yes or no: nothing in it leads elsewhere.
 */
export function Modal({ title, children, onClose, foot, wide, page, ask, kind = '', sub, rules, ruled }: { title: string; ask?: boolean; rules?: ComponentChildren; ruled?: boolean; children: ComponentChildren; onClose?: () => void; foot?: ComponentChildren; wide?: boolean; page?: boolean; kind?: string; sub?: ComponentChildren }) {
  const ref = useHeld(), [told, tell] = useState(guide.on || !!ruled);
  const close = onClose && (() => { sfx('close'); onClose(); });
  return (
    <div class={`veil ${page ? 'page' : ''} ${kind}`} onClick={(e) => { if (e.target === e.currentTarget) close?.(); }}>
      <div class={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal={!page} aria-label={title} tabIndex={-1} ref={ref}
        onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); close?.(); } }}>
        <header><h2>{title}</h2>{sub}{rules && <button type="button" class={`x why ${told ? 'on' : ''}`} aria-label="決まりを見る" aria-expanded={told} onClick={() => { sfx('click'); tell(!told); }}><i aria-hidden="true">？</i></button>}{!page && !ask && <RecruitButton />}{close && <button type="button" class="x" aria-label="閉じる" onClick={close}>×</button>}</header>
        <div class="body">{rules && told && <p class="note rules">{rules}</p>}{children}</div>
        {foot && <footer>{foot}</footer>}
      </div>
    </div>
  );
}
/**
 * For something further down in a window that nobody should decide without having seen: whether it has come into view (once seen, it stays
 * seen), and a way there. `ref` goes on the thing itself.
 */
export function useSeen() {
  const ref = useRef<HTMLDivElement>(null), [seen, set] = useState(false);
  useLayoutEffect(() => {
    const e = ref.current, body = e?.closest<HTMLElement>('.body');
    if (seen || !e || !body) return;
    const look = () => { if (body.getBoundingClientRect().bottom - e.getBoundingClientRect().top > 70) set(true); };
    look(); body.addEventListener('scroll', look, { passive: true }); addEventListener('resize', look);
    return () => { body.removeEventListener('scroll', look); removeEventListener('resize', look); };
  });
  return { ref, seen, show: () => ref.current?.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' }) };
}
/** A heading with a line drawn to the end of the row. */
export function Head({ children, icon, note }: { children: ComponentChildren; icon?: IconName; note?: ComponentChildren }) {
  return <h3 class="head">{icon && <Icon n={icon} />}<span>{children}</span>{note && <small>{note}</small>}</h3>;
}
/** A heading that opens what lies under it. `note` says how much that is, so that nothing is hidden without a word. */
export function Fold({ title, icon, note, open, children }: { title: ComponentChildren; icon?: IconName; note?: ComponentChildren; open?: boolean; children: ComponentChildren }) {
  return <details class="fold" open={open}><summary onClick={() => sfx('click')}>{icon && <Icon n={icon} />}<span>{title}</span>{note && <small>{note}</small>}<i class="more" aria-hidden="true" /></summary><div class="under">{children}</div></details>;
}
export function Tabs<T extends string>({ items, value, onPick }: { items: Array<[T, ComponentChildren]>; value: T; onPick: (v: T) => void }) {
  return <div class="tabs">{items.map(([k, l]) => <button type="button" key={k} class={k === value ? 'on' : ''} aria-pressed={k === value} onClick={() => { sfx('click'); onPick(k); }}>{l}</button>)}</div>;
}
export function Facts({ items }: { items: Array<[string, ComponentChildren, string?]> }) {
  return <dl class="facts">{items.map(([k, v, c]) => <div key={k}><dt>{k}</dt><dd class={c}>{v}</dd></div>)}</dl>;
}
/** A gauge. The pale strip behind follows more slowly, so that a loss can be seen. */
export function Bar({ share, kind = '', label, children }: { share: number; kind?: string; label?: string; children?: ComponentChildren }) {
  return <span class={`bar ${kind}`} role={label ? 'img' : undefined} aria-label={label}><u style={{ width: `${Math.min(100, share * 100)}%` }} /><i style={{ width: `${Math.min(100, share * 100)}%` }} />{children && <b>{children}</b>}</span>;
}

/** Follows a media query, e.g. when a phone is turned on its side. */
export function useMedia(query: string): boolean {
  const [on, set] = useState(() => matchMedia(query).matches);
  useEffect(() => { const m = matchMedia(query), f = () => set(m.matches); m.addEventListener('change', f); f(); return () => m.removeEventListener('change', f); }, [query]);
  return on;
}
/** Phones, upright or on their side: small cards in hand, a large description of the chosen one. */
export const PHONE = '(max-width: 720px), (max-height: 560px)';
/** Phones held upright: windows rise from the lower edge. */
export const NARROW = '(max-width: 720px)';
