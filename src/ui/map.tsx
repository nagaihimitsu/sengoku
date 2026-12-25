import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import mapUrl from '../assets/map.webp';
import roofBlue from '../assets/roof-blue.png';
import roofNeutral from '../assets/roof-neutral.png';
import roofRed from '../assets/roof-red.png';
import roofYellow from '../assets/roof-yellow.png';
import { FACTIONS } from '../data/factions';
import { MAP_SIZE, SEA_ROUTES, TERRITORIES, TERRITORY_IDS } from '../data/territories';
import * as G from '../engine/strategy';
import type { FactionId, GameState } from '../engine/types';
import { Sprite } from './common';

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
const paths: Record<string, Path2D> = {};
const pathOf = (t: string) => (paths[t] ??= new Path2D(TERRITORIES[t].path));

/** Paints the art, then each territory's tint, faction border and recoloured roofs. */
function paint(c: HTMLCanvasElement, img: Record<string, HTMLImageElement>, owner: GameState['owner']) {
  const x = c.getContext('2d')!;
  x.drawImage(img.map, 0, 0, W, H);
  for (const t of TERRITORY_IDS) {
    const f = owner[t], p = pathOf(t);
    x.save(); x.clip(p);
    x.globalAlpha = f === 'neutral' ? 0.3 : 0.24; x.fillStyle = FACTIONS[f].color; x.fill(p);
    x.globalAlpha = 1; x.drawImage(img[f], 0, 0);
    x.globalAlpha = 0.85; x.strokeStyle = FACTIONS[f].color; x.lineWidth = 12; x.stroke(p);
    x.globalAlpha = 1; x.strokeStyle = '#1f1a36'; x.lineWidth = 4; x.stroke(p);
    x.restore();
  }
}

interface View { x: number; y: number; k: number }
export function MapView({ g, selected, focus, onSelect }: { g: GameState; selected: string | null; focus: string | null; onSelect: (t: string | null) => void }) {
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const [v, setV] = useState<View>({ x: 0, y: 0, k: 0.7 });
  const view = useRef(v);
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
  useEffect(() => { if (focus) center(focus); }, [focus]);

  const down = (e: PointerEvent) => { const d = drag.current; if (!d.pts.size) d.moved = false; d.pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); };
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
  const click = (t: string | null) => (e: MouseEvent) => { e.stopPropagation(); if (!drag.current.moved) onSelect(t); };

  const targets = new Set(g.phase === 'player' && !g.attacked ? G.targetsOf(g, g.player) : []);
  const near = selected ? TERRITORIES[selected].adjacent : [];
  const inv = Math.min(1.7, Math.max(0.8, 0.95 / v.k));
  return (
    <div class="map" ref={box} onPointerDown={down} onPointerMove={onMove} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up} onClick={click(null)}>
      <div class="world" style={{ width: `${W}px`, height: `${H}px`, transform: `translate(${v.x}px,${v.y}px) scale(${v.k})`, '--inv': inv }}>
        <canvas ref={canvas} width={W} height={H} />
        <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H}>
          {SEA_ROUTES.map(([a, b]) => { const p = TERRITORIES[a], q = TERRITORIES[b]; return <line key={a + b} class="route" x1={p.x} y1={p.y} x2={q.x} y2={q.y} />; })}
          {TERRITORY_IDS.map((t) => (
            <path key={t} data-t={t} d={TERRITORIES[t].path} class={`land ${targets.has(t) ? 'target' : ''} ${near.includes(t) ? 'near' : ''}`} onClick={click(t)} />
          ))}
          {selected && <path d={TERRITORIES[selected].path} class="chosen" />}
          {focus && <path d={TERRITORIES[focus].path} class="flash" />}
        </svg>
        {TERRITORY_IDS.map((t) => {
          const d = TERRITORIES[t], f = g.owner[t], guard = G.guardOf(g, t);
          return (
            <button type="button" key={t} class={`pin ${selected === t ? 'on' : ''} ${targets.has(t) ? 'target' : ''}`} style={{ left: `${d.x}px`, top: `${d.y + 28}px`, '--c': FACTIONS[f].color, '--d': FACTIONS[f].dark }} onClick={click(t)}
              aria-label={`${d.name} ${FACTIONS[f].name}${d.capital ? ' 本拠' : ''}${guard ? '' : ' 守将なし'}${targets.has(t) ? ' 攻撃可能' : ''}`}>
              {guard ? <span class="pawn"><Sprite id={guard.defId} size={48} /></span> : <span class="empty">空</span>}
              <span class="plate">{d.capital && <i>本</i>}{d.name}</span>
            </button>
          );
        })}
      </div>
      <div class="zoom" onClick={(e) => e.stopPropagation()}>
        <button type="button" aria-label="拡大" onClick={() => zoomMid(1.25)}>＋</button>
        <button type="button" aria-label="縮小" onClick={() => zoomMid(0.8)}>−</button>
        <button type="button" aria-label="本拠を表示" onClick={() => center(FACTIONS[g.player].capital!)}>本</button>
      </div>
    </div>
  );
}
