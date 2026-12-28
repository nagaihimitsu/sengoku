import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import mapUrl from '../assets/map.webp';
import roofBlack from '../assets/roof-black.png';
import roofBlue from '../assets/roof-blue.png';
import roofNeutral from '../assets/roof-neutral.png';
import roofRed from '../assets/roof-red.png';
import roofYellow from '../assets/roof-yellow.png';
import { FACTIONS } from '../data/factions';
import { BUILDINGS, MAP_SIZE, ROADS, TERRITORIES, TERRITORY_IDS } from '../data/territories';
import * as G from '../engine/strategy';
import { siteStatus } from '../engine/sites';
import type { FactionId, GameState } from '../engine/types';
import { Crest, Icon } from './kit';
import { HeavenSigns, heavenWord } from './heavens';
import { calm } from './settings';
import { sfx } from './sfx';
import { Face, HpBar } from './warriors';

const { width: W, height: H } = MAP_SIZE;
const ROOF: Record<FactionId, string> = { red: roofRed, blue: roofBlue, yellow: roofYellow, black: roofBlack, neutral: roofNeutral };
let images: Promise<Record<string, HTMLImageElement>> | null = null;
function loadImages() {
  images ??= Promise.all(Object.entries({ map: mapUrl, ...ROOF }).map(([k, src]) => new Promise<[string, HTMLImageElement]>((ok, bad) => {
    const i = new Image(); i.onload = () => ok([k, i]); i.onerror = bad; i.src = src;
  }))).then((e) => Object.fromEntries(e));
  images.catch(() => { images = null; });
  return images;
}
/** The supplied art stays as it is; only the roofs of owned buildings take their owner's colour. */
function paint(c: HTMLCanvasElement, img: Record<string, HTMLImageElement>, owner: GameState['owner']) {
  const x = c.getContext('2d')!;
  x.drawImage(img.map, 0, 0, W, H);
  for (const b of BUILDINGS) x.drawImage(img[owner[b.t]], b.x, b.y, b.w, b.h, b.x, b.y, b.w, b.h);
}

interface View { x: number; y: number; k: number }
const invOf = (k: number) => Math.min(1.3, Math.max(0.62, 0.95 / k)), isFar = (k: number) => k < 0.56;
/** A finger has to travel this far before it drags; anything shorter is a tap. A mouse is steadier. */
const SLOP = { touch: 10, mouse: 5 };
/** After a drag the map glides on: speed kept per frame of 16 ms, and the speed (px per ms) below which it rests. */
const GLIDE = 0.945, REST = 0.03;
export function MapView({ g, selected, focus, onSelect }: { g: GameState; selected: string | null; /** shown and centred, e.g. where a rival acts */ focus: string | null; onSelect: (t: string | null) => void }) {
  const box = useRef<HTMLDivElement>(null), world = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  /** The view lives outside the state: dragging only moves one element and never draws the sixty places anew. */
  const view = useRef<View>({ x: 0, y: 0, k: 0.7 }), [far, setFar] = useState(false);
  const [glide, setGlide] = useState(false);
  /** Places that have just changed hands, for the ripple in the new owner's colour. */
  const [taken, setTaken] = useState<string[]>([]);
  const owners = useRef(g.owner);
  const drag = useRef({ pts: new Map<number, { x: number; y: number }>(), moved: false, /** when the last drag ended */ ended: 0, track: [] as Array<{ t: number; x: number; y: number }>, frame: 0 });
  /** What a panel hides at the lower edge; the map can be pushed up by as much. */
  const hidden = useRef(0);
  /** What the relics and items hide at the upper edge; the map can be pulled down by as much, so that no place stays underneath. */
  const covered = useRef(0);
  const ownerKey = TERRITORY_IDS.map((t) => g.owner[t]).join();

  const clamp = (n: View): View => {
    const { clientWidth: w, clientHeight: h } = box.current!;
    const k = Math.min(1.8, Math.max(Math.min(w / W, h / H), n.k)); // fully zoomed out shows the whole map
    const fit = (p: number, size: number, room: number, under = 0, over = 0) => { const spare = room - under - size, rest = Math.max(0, spare / 2); return spare >= 0 ? Math.min(Math.max(rest, over), Math.max(rest, p)) : Math.min(over, Math.max(spare, p)); };
    return { k, x: fit(n.x, W * k, w), y: fit(n.y, H * k, h, hidden.current, covered.current) };
  };
  const show = () => { const { x, y, k } = view.current, s = world.current!.style; s.transform = `translate3d(${x}px,${y}px,0) scale(${k})`; s.setProperty('--inv', String(invOf(k))); };
  const move = (n: View) => { view.current = clamp(n); show(); setFar(isFar(view.current.k)); };
  const zoomAt = (px: number, py: number, f: number) => {
    const o = view.current, k = clamp({ ...o, k: o.k * f }).k;
    move({ k, x: px - ((px - o.x) * k) / o.k, y: py - ((py - o.y) * k) / o.k });
  };
  const center = (t: string, k = view.current.k) => {
    const b = box.current!, d = TERRITORIES[t];
    // The upper edge of the map stays at the edge of the screen, unless the place itself would lie under the relics.
    const y = (b.clientHeight - hidden.current) * (hidden.current ? 0.55 : 0.42) - d.y * k;
    move({ k, x: b.clientWidth / 2 - d.x * k, y: Math.min(y, Math.max(0, covered.current + 46 - d.y * k)) });
  };
  /** Like `center`, as a short movement the eye can follow. */
  const glideTo = (t: string) => { if (!calm()) setGlide(true); center(t); };
  const zoomMid = (f: number) => zoomAt(box.current!.clientWidth / 2, box.current!.clientHeight / 2, f);

  const cover = () => { const bar = box.current!.parentElement?.querySelector<HTMLElement>('.relicbar'); covered.current = bar ? bar.offsetTop + bar.offsetHeight : 0; };
  useLayoutEffect(cover);
  useLayoutEffect(() => {
    const b = box.current!;
    const whole = () => Math.max(b.clientWidth / W, b.clientHeight / H);
    center(FACTIONS[g.player].capital!, whole());
    const ro = new ResizeObserver(() => move({ ...view.current, k: Math.max(view.current.k, Math.min(whole(), 0.9)) }));
    ro.observe(b);
    const wheel = (e: WheelEvent) => { e.preventDefault(); const r = b.getBoundingClientRect(); zoomAt(e.clientX - r.left, e.clientY - r.top, e.deltaY < 0 ? 1.12 : 0.89); };
    b.addEventListener('wheel', wheel, { passive: false });
    // Safari decides at the first touch who may scroll. Saying no here keeps the page still wherever on the map a finger lands.
    const still = (e: TouchEvent) => { if (e.cancelable) e.preventDefault(); };
    b.addEventListener('touchmove', still, { passive: false });
    return () => { ro.disconnect(); cancelAnimationFrame(drag.current.frame); b.removeEventListener('wheel', wheel); b.removeEventListener('touchmove', still); };
  }, []);
  useLayoutEffect(show); // drawing anew must not bring an older position back
  useLayoutEffect(() => { // a place chosen under the panel that opens at the lower edge comes into view, and stays there when the panel grows
    const b = box.current!, p = selected ? b.parentElement?.querySelector<HTMLElement>('.tpanel') : null;
    const fit = () => {
      const under = p && p.offsetWidth > b.clientWidth * 0.8 ? p.offsetHeight : 0, was = hidden.current;
      hidden.current = under;
      if (under && selected) { const y = TERRITORIES[selected].y * view.current.k + view.current.y; if (y > b.clientHeight - under - 34 || y < 56) glideTo(selected); else move(view.current); } else if (was) { if (!calm()) setGlide(true); move(view.current); }
    };
    fit();
    if (!p) return;
    let h = p.offsetHeight; const ro = new ResizeObserver(() => { if (p.offsetHeight > h) fit(); h = p.offsetHeight; });
    ro.observe(p);
    return () => ro.disconnect();
  }, [selected]);
  useEffect(() => { let live = true; void loadImages().then((i) => { if (live && canvas.current) paint(canvas.current, i, g.owner); }).catch(() => {}); return () => { live = false; }; }, [ownerKey]);
  useEffect(() => { if (focus) glideTo(focus); }, [focus]);
  useEffect(() => { if (!glide) return; const t = setTimeout(() => setGlide(false), 460); return () => clearTimeout(t); }, [glide, focus]);
  useEffect(() => {
    const now = TERRITORY_IDS.filter((t) => owners.current[t] !== g.owner[t]);
    owners.current = { ...g.owner };
    if (!now.length) return;
    setTaken(now);
    const t = setTimeout(() => setTaken([]), 1700);
    return () => clearTimeout(t);
  }, [ownerKey]);

  const coast = () => {
    const d = drag.current, now = performance.now(), t = d.track.filter((p) => now - p.t < 110), a = t[0], z = t[t.length - 1];
    if (calm() || t.length < 2 || z.t - a.t < 8) return;
    let vx = (z.x - a.x) / (z.t - a.t), vy = (z.y - a.y) / (z.t - a.t), last = now;
    const cap = Math.min(1, 3.2 / Math.max(0.01, Math.hypot(vx, vy)));
    vx *= cap; vy *= cap;
    const step = (at: number) => {
      const dt = Math.min(40, at - last), o = view.current, keep = GLIDE ** (dt / 16);
      last = at;
      move({ ...o, x: o.x + vx * dt, y: o.y + vy * dt });
      if (view.current.x === o.x) vx = 0;
      if (view.current.y === o.y) vy = 0;
      vx *= keep; vy *= keep;
      d.frame = Math.hypot(vx, vy) > REST ? requestAnimationFrame(step) : 0;
    };
    if (Math.hypot(vx, vy) > REST * 4) d.frame = requestAnimationFrame(step);
  };
  const down = (e: PointerEvent) => {
    const d = drag.current;
    if ((e.target as Element).closest('.zoom')) return;
    setGlide(false); cover();
    if (!d.pts.size) d.moved = !!d.frame; // a touch that stops the gliding map chooses nothing
    cancelAnimationFrame(d.frame); d.frame = 0; d.track = [];
    d.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const onMove = (e: PointerEvent) => {
    const d = drag.current, p = d.pts.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (!d.moved && d.pts.size === 1 && Math.hypot(dx, dy) < (e.pointerType === 'mouse' ? SLOP.mouse : SLOP.touch)) return;
    d.moved = true;
    if (!box.current!.hasPointerCapture(e.pointerId)) box.current!.setPointerCapture(e.pointerId);
    d.track = d.pts.size > 1 ? [] : [...d.track.slice(-7), { t: performance.now(), x: e.clientX, y: e.clientY }];
    const others = [...d.pts.entries()].filter(([id]) => id !== e.pointerId);
    d.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (others.length) {
      const o = others[0][1], r = box.current!.getBoundingClientRect();
      const was = Math.hypot(p.x - o.x, p.y - o.y), now = Math.hypot(e.clientX - o.x, e.clientY - o.y);
      if (was > 10) zoomAt((e.clientX + o.x) / 2 - r.left, (e.clientY + o.y) / 2 - r.top, now / was);
    } else move({ ...view.current, x: view.current.x + dx, y: view.current.y + dy });
  };
  const up = (e: PointerEvent) => {
    const d = drag.current;
    // A finger is first held by the place it landed on. When the map takes it over, that place reports a loss: the drag goes on.
    if (e.type === 'lostpointercapture' && e.target !== box.current) return;
    if (!d.pts.delete(e.pointerId) || d.pts.size) { d.track = []; return; }
    if (d.moved) { d.ended = performance.now(); if (e.type === 'pointerup') coast(); }
    d.moved = false;
  };
  /** Zoomed out, the heads are smaller than a fingertip and overlap: a touch takes the space whose middle is closest. */
  const closest = (e: MouseEvent): string | null => {
    const r = box.current!.getBoundingClientRect(), { x, y, k } = view.current, up = 12 * invOf(k);
    let best: string | null = null, far = 30;
    for (const t of TERRITORY_IDS) { const d = TERRITORIES[t], n = Math.hypot(d.x * k + x - (e.clientX - r.left), (d.y - up) * k + y - (e.clientY - r.top)); if (n < far) { far = n; best = t; } }
    return best;
  };
  /** Browsers may send a click after a drag, some of them late. It is not a tap. */
  const click = (t: string | null) => (e: MouseEvent) => { e.stopPropagation(); if (!drag.current.moved && performance.now() - drag.current.ended > 350) onSelect((e.detail ? closest(e) : null) ?? t); };

  const reach = g.phase === 'player' ? G.targetsOf(g, g.player) : [], vacant = new Set(reach.filter((t) => G.isVacant(g, t)));
  const givesUp = new Set(g.phase === 'player' ? G.dueToYield(g) : []);
  const targets = new Set(reach.filter((t) => vacant.has(t) || G.canAct(g)));
  const dark = new Set(g.phase === 'bossSelect' && g.finale ? G.doomed(g) : []);
  const near = selected ? TERRITORIES[selected].adjacent : [], v = view.current;
  const attack = !!selected && targets.has(selected);
  return (
    <div class={`map ${far ? 'far' : ''}`} ref={box} onPointerDown={down} onPointerMove={onMove} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up} onClick={click(null)}>
      <div class={`world ${glide ? 'glide' : ''}`} ref={world} style={{ width: `${W}px`, height: `${H}px`, transform: `translate3d(${v.x}px,${v.y}px,0) scale(${v.k})`, '--inv': invOf(v.k) }}>
        <canvas ref={canvas} width={W} height={H} />
        <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H}>
          {ROADS.map((r) => {
            const f = g.owner[r.a], own = f !== 'neutral' && f === g.owner[r.b], hot = selected === r.a || selected === r.b, from = selected === r.a ? r.b : r.a;
            const march = hot && attack && g.owner[from] === g.player;
            return <g key={r.a + r.b}>
              {own && <><path d={r.path} class="road bed" /><path d={r.path} class="road own" style={{ '--c': FACTIONS[f].color }} /></>}
              {!own && !r.painted && <path d={r.path} class="road link" />}
              {hot && <path d={r.path} class={`road ${march ? 'march' : 'hot'}`} />}
            </g>;
          })}
          {TERRITORY_IDS.map((t) => {
            const d = TERRITORIES[t], f = g.owner[t], castle = d.kind !== 'circle';
            return <g key={t} transform={`translate(${d.x} ${d.y})`} class={`space ${d.kind} ${f}`} style={{ '--c': FACTIONS[f].color, '--d': FACTIONS[f].dark }}>
              {targets.has(t) && <ellipse class={`ring ${vacant.has(t) ? 'free' : ''}`} rx={castle ? 46 : 31} ry={castle ? 24 : 18} />}
              {(f !== 'neutral' || castle) && <><ellipse class="rim" rx={castle ? 36 : 23} ry={castle ? 17 : 12} /><ellipse class="disc" rx={castle ? 31 : 18.5} ry={castle ? 13 : 8.5} /></>}
              {selected === t && <ellipse class={`chosen ${attack ? 'foe' : ''}`} rx={castle ? 44 : 30} ry={castle ? 22 : 17} />}
              {focus === t && <ellipse class="flash" rx="70" ry="40" />}
              {taken.includes(t) && [0, 1].map((n) => <ellipse key={n} class="ripple" style={{ '--i': n }} rx="60" ry="34" />)}
            </g>;
          })}
        </svg>
        {[...TERRITORY_IDS].sort((a, b) => TERRITORIES[a].y - TERRITORIES[b].y).map((t) => {
          const d = TERRITORIES[t], f = g.owner[t], guard = G.guardOf(g, t), story = siteStatus(g, t) === 'available', target = targets.has(t), own = f === g.player, ruled = own ? G.adminsOf(g, t).length : 0;
          const signs = <><HeavenSigns g={g} t={t} />{dark.has(t) && <i class="darksign">闇</i>}{ruled > 0 && <i class="gov">政</i>}{story && <span class="emote">！</span>}</>;
          return (
            <button type="button" key={t} data-t={t} class={`pin ${d.kind} ${f} ${selected === t ? 'on' : ''} ${near.includes(t) ? 'near' : ''} ${target ? 'target' : ''} ${taken.includes(t) ? 'taken' : ''}`} style={{ left: `${d.x}px`, top: `${d.y}px`, '--c': FACTIONS[f].color, '--d': FACTIONS[f].dark }} onClick={click(t)}
              aria-label={`${d.name} ${FACTIONS[f].name}${d.capital ? ' 本拠' : d.kind === 'landmark' ? ' 名所' : ''}${guard ? '' : ' 守将なし'}${ruled ? ` 内政${ruled}人` : ''}${vacant.has(t) ? ' 行動なしで占領可能' : givesUp.has(t) ? ' まもなく戦わずに降る' : target ? ' 攻撃可能' : ''}${heavenWord(g, t)}${dark.has(t) ? ' 次に闇が呑む' : ''}${story ? ' 逸話あり' : ''}${siteStatus(g, t) === 'open' ? ' 迷宮あり' : ''}`}>
              {guard ? <span class="medal"><Face id={guard.defId} f={f} size={d.kind === 'castle' ? 46 : d.kind === 'landmark' ? 42 : 36} flip={!own} />{f !== 'neutral' && <Crest f={f} size={15} />}{target && <span class={`sword ${givesUp.has(t) ? 'gives' : ''}`}><Icon n={givesUp.has(t) ? 'flag' : 'swords'} /></span>}{G.hpShare(guard) < 1 && <HpBar w={guard} />}{signs}</span>
                : <span class={`medal empty ${own ? 'own' : ''} ${f === 'neutral' ? 'vacant' : ''}`}>{vacant.has(t) ? <Icon n="land" /> : target ? <Icon n="swords" /> : own ? '空' : ''}{signs}</span>}
            </button>
          );
        })}
        {TERRITORY_IDS.map((t) => { // names sit above every figure so that none is covered
          const d = TERRITORIES[t], f = g.owner[t], st = siteStatus(g, t);
          return <span key={t} aria-hidden="true" class={`label ${d.kind} ${selected === t ? 'on' : ''} ${near.includes(t) || targets.has(t) ? 'near' : ''}`} style={{ left: `${d.x}px`, top: `${d.y}px`, '--c': FACTIONS[f].color, '--d': FACTIONS[f].dark }}><span class="plate">{d.capital && <Icon n="crown" />}{d.kind === 'landmark' && <Icon n="shrine" />}{d.name}{st !== 'none' && <u class={st}>{st === 'done' ? '✓' : st === 'available' ? '！' : st === 'open' ? '迷' : '？'}</u>}</span></span>;
        })}
      </div>
      <div class="zoom" onClick={(e) => e.stopPropagation()}>
        <button type="button" aria-label="拡大" onClick={() => { sfx('click'); zoomMid(1.25); }}>＋</button>
        <button type="button" aria-label="縮小" onClick={() => { sfx('click'); zoomMid(0.8); }}>−</button>
        <button type="button" aria-label="本拠を表示" onClick={() => { sfx('click'); glideTo(FACTIONS[g.player].capital!); }}><Icon n="castle" /></button>
      </div>
    </div>
  );
}
