import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import mapUrl from '../assets/map.webp';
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
import { calm } from './settings';
import { Face, HpBar } from './warriors';

const { width: W, height: H } = MAP_SIZE;
const ROOF: Record<FactionId, string> = { red: roofRed, blue: roofBlue, yellow: roofYellow, neutral: roofNeutral };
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
export function MapView({ g, selected, focus, onSelect }: { g: GameState; selected: string | null; /** shown and centred, e.g. where a rival acts */ focus: string | null; onSelect: (t: string | null) => void }) {
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const [v, setV] = useState<View>({ x: 0, y: 0, k: 0.7 });
  const view = useRef(v);
  const [glide, setGlide] = useState(false);
  /** Places that have just changed hands, for the ripple in the new owner's colour. */
  const [taken, setTaken] = useState<string[]>([]);
  const owners = useRef(g.owner);
  const drag = useRef({ pts: new Map<number, { x: number; y: number }>(), moved: false });
  const ownerKey = TERRITORY_IDS.map((t) => g.owner[t][0]).join('');

  const clamp = (n: View): View => {
    const { clientWidth: w, clientHeight: h } = box.current!;
    const k = Math.min(1.8, Math.max(Math.min(w / W, h / H), n.k)); // fully zoomed out shows the whole map
    const fit = (p: number, size: number, room: number) => (size <= room ? (room - size) / 2 : Math.min(0, Math.max(room - size, p)));
    return { k, x: fit(n.x, W * k, w), y: fit(n.y, H * k, h) };
  };
  const move = (n: View) => { view.current = clamp(n); setV(view.current); };
  const zoomAt = (px: number, py: number, f: number) => {
    const o = view.current, k = clamp({ ...o, k: o.k * f }).k;
    move({ k, x: px - ((px - o.x) * k) / o.k, y: py - ((py - o.y) * k) / o.k });
  };
  const center = (t: string, k = view.current.k) => {
    const b = box.current!, d = TERRITORIES[t];
    move({ k, x: b.clientWidth / 2 - d.x * k, y: b.clientHeight * 0.42 - d.y * k });
  };
  /** Like `center`, as a short movement the eye can follow. */
  const glideTo = (t: string) => { if (!calm()) setGlide(true); center(t); };
  const zoomMid = (f: number) => zoomAt(box.current!.clientWidth / 2, box.current!.clientHeight / 2, f);

  useLayoutEffect(() => {
    const b = box.current!;
    const cover = () => Math.max(b.clientWidth / W, b.clientHeight / H);
    center(FACTIONS[g.player].capital!, cover());
    const ro = new ResizeObserver(() => move({ ...view.current, k: Math.max(view.current.k, Math.min(cover(), 0.9)) }));
    ro.observe(b);
    const wheel = (e: WheelEvent) => { e.preventDefault(); const r = b.getBoundingClientRect(); zoomAt(e.clientX - r.left, e.clientY - r.top, e.deltaY < 0 ? 1.12 : 0.89); };
    b.addEventListener('wheel', wheel, { passive: false });
    return () => { ro.disconnect(); b.removeEventListener('wheel', wheel); };
  }, []);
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

  const down = (e: PointerEvent) => { const d = drag.current; setGlide(false); if (!d.pts.size) d.moved = false; d.pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); };
  const onMove = (e: PointerEvent) => {
    const d = drag.current, p = d.pts.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (!d.moved && d.pts.size === 1 && Math.hypot(dx, dy) < 7) return;
    if (!d.moved) { d.moved = true; box.current!.setPointerCapture(e.pointerId); }
    const others = [...d.pts.entries()].filter(([id]) => id !== e.pointerId);
    d.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (others.length) {
      const o = others[0][1], r = box.current!.getBoundingClientRect();
      const was = Math.hypot(p.x - o.x, p.y - o.y), now = Math.hypot(e.clientX - o.x, e.clientY - o.y);
      if (was > 10) zoomAt((e.clientX + o.x) / 2 - r.left, (e.clientY + o.y) / 2 - r.top, now / was);
    } else move({ ...view.current, x: view.current.x + dx, y: view.current.y + dy });
  };
  const up = (e: PointerEvent) => { drag.current.pts.delete(e.pointerId); setTimeout(() => { if (!drag.current.pts.size) drag.current.moved = false; }); };
  /** Zoomed out, the heads are smaller than a fingertip and overlap: a touch takes the space whose middle is closest. */
  const closest = (e: MouseEvent): string | null => {
    const r = box.current!.getBoundingClientRect(), { x, y, k } = view.current, up = 12 * Math.min(1.3, Math.max(0.62, 0.95 / k));
    let best: string | null = null, far = 30;
    for (const t of TERRITORY_IDS) { const d = TERRITORIES[t], n = Math.hypot(d.x * k + x - (e.clientX - r.left), (d.y - up) * k + y - (e.clientY - r.top)); if (n < far) { far = n; best = t; } }
    return best;
  };
  const click = (t: string | null) => (e: MouseEvent) => { e.stopPropagation(); if (!drag.current.moved) onSelect((e.detail ? closest(e) : null) ?? t); };

  const targets = new Set(g.phase === 'player' && !g.attacked ? G.targetsOf(g, g.player) : []);
  const near = selected ? TERRITORIES[selected].adjacent : [];
  const inv = Math.min(1.3, Math.max(0.62, 0.95 / v.k)), attack = !!selected && targets.has(selected);
  return (
    <div class={`map ${v.k < 0.56 ? 'far' : ''}`} ref={box} onPointerDown={down} onPointerMove={onMove} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up} onClick={click(null)}>
      <div class={`world ${glide ? 'glide' : ''}`} style={{ width: `${W}px`, height: `${H}px`, transform: `translate(${v.x}px,${v.y}px) scale(${v.k})`, '--inv': inv }}>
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
              {targets.has(t) && <ellipse class="ring" rx={castle ? 46 : 31} ry={castle ? 24 : 18} />}
              {(f !== 'neutral' || castle) && <><ellipse class="rim" rx={castle ? 36 : 23} ry={castle ? 17 : 12} /><ellipse class="disc" rx={castle ? 31 : 18.5} ry={castle ? 13 : 8.5} /></>}
              {selected === t && <ellipse class={`chosen ${attack ? 'foe' : ''}`} rx={castle ? 44 : 30} ry={castle ? 22 : 17} />}
              {focus === t && <ellipse class="flash" rx="70" ry="40" />}
              {taken.includes(t) && [0, 1].map((n) => <ellipse key={n} class="ripple" style={{ '--i': n }} rx="60" ry="34" />)}
            </g>;
          })}
        </svg>
        {[...TERRITORY_IDS].sort((a, b) => TERRITORIES[a].y - TERRITORIES[b].y).map((t) => {
          const d = TERRITORIES[t], f = g.owner[t], guard = G.guardOf(g, t), story = siteStatus(g, t) === 'available', target = targets.has(t), own = f === g.player;
          return (
            <button type="button" key={t} data-t={t} class={`pin ${d.kind} ${f} ${selected === t ? 'on' : ''} ${near.includes(t) ? 'near' : ''} ${target ? 'target' : ''} ${taken.includes(t) ? 'taken' : ''}`} style={{ left: `${d.x}px`, top: `${d.y}px`, '--c': FACTIONS[f].color, '--d': FACTIONS[f].dark }} onClick={click(t)}
              aria-label={`${d.name} ${FACTIONS[f].name}${d.capital ? ' 本拠' : d.kind === 'landmark' ? ' 名所' : ''}${guard ? '' : ' 守将なし'}${target ? ' 攻撃可能' : ''}${story ? ' 逸話あり' : ''}`}>
              {guard ? <span class="medal"><Face id={guard.defId} f={f} size={d.kind === 'castle' ? 46 : d.kind === 'landmark' ? 42 : 36} flip={!own} />{f !== 'neutral' && <Crest f={f} size={15} />}{target && <span class="sword"><Icon n="swords" /></span>}{G.hpShare(guard) < 1 && <HpBar w={guard} />}{story && <span class="emote">！</span>}</span>
                : <span class={`medal empty ${own ? 'own' : ''}`}>{target ? <Icon n="swords" /> : own ? '空' : ''}</span>}
            </button>
          );
        })}
        {TERRITORY_IDS.map((t) => { // names sit above every figure so that none is covered
          const d = TERRITORIES[t], f = g.owner[t], st = siteStatus(g, t);
          return <span key={t} aria-hidden="true" class={`label ${d.kind} ${selected === t ? 'on' : ''} ${near.includes(t) || targets.has(t) ? 'near' : ''}`} style={{ left: `${d.x}px`, top: `${d.y}px`, '--c': FACTIONS[f].color, '--d': FACTIONS[f].dark }}><span class="plate">{d.capital && <Icon n="crown" />}{d.kind === 'landmark' && <Icon n="shrine" />}{d.name}{st !== 'none' && <u class={st}>{st === 'done' ? '✓' : st === 'available' ? '！' : '？'}</u>}</span></span>;
        })}
      </div>
      <div class="zoom" onClick={(e) => e.stopPropagation()}>
        <button type="button" aria-label="拡大" onClick={() => zoomMid(1.25)}>＋</button>
        <button type="button" aria-label="縮小" onClick={() => zoomMid(0.8)}>−</button>
        <button type="button" aria-label="本拠を表示" onClick={() => glideTo(FACTIONS[g.player].capital!)}><Icon n="castle" /></button>
      </div>
    </div>
  );
}
