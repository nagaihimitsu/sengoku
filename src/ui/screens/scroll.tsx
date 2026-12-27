import { useEffect, useRef, useState } from 'preact/hooks';
import mapUrl from '../../assets/map.webp';
import { CARDS } from '../../data/cards';
import { FACTIONS, MAJORS } from '../../data/factions';
import { BUILDINGS, MAP_SIZE, TERRITORIES } from '../../data/territories';
import { WARRIORS } from '../../data/warriors';
import type { GameState } from '../../engine/types';
import { sceneUrl } from '../art';
import { CardFace } from '../cards';
import { Btn, Crest, Icon, Modal, shortName } from '../kit';
import { deedWord, endWord, kanji, scenesOf, type Scene, type Scroll } from '../scroll-text';
import { keepScroll, scrolls } from '../scrolls';
import { calm } from '../settings';
import { sfx } from '../sfx';
import { toTitle } from '../store';
import { Sprite } from '../warriors';

/** The story of a finished campaign as a picture scroll: read from right to left, unrolled by hand. */
const nation = (s: Scroll) => ({ '--c': FACTIONS[s.player].color, '--d': FACTIONS[s.player].dark });
/** How much of the painted map one picture shows, in its own pixels. */
const ZOOM = 1.4;
function ground(at: string) {
  const t = TERRITORIES[at], b = BUILDINGS.find((k) => k.t === at), x = b ? b.x + b.w / 2 : t.x, y = b ? b.y + b.h / 2 : t.y, W = MAP_SIZE.width * ZOOM, H = MAP_SIZE.height * ZOOM;
  // As far as the map reaches, the place stands in the middle, above the people in front of it.
  return { backgroundImage: `url(${mapUrl})`, backgroundSize: `${W}px ${H}px`, backgroundPosition: `clamp(calc(100% - ${W}px), calc(50cqw - ${x * ZOOM}px), 0px) clamp(calc(100cqh - ${H}px), calc(40cqh - ${y * ZOOM}px), 0px)` };
}
function Cast({ x }: { x: Scene }) {
  const ours = x.cast.filter((c) => !c.foe), foes = x.cast.filter((c) => c.foe), size = (n: number) => (n > 2 ? 84 : n > 1 ? 100 : 124);
  return <div class={`cast ${foes.length && ours.length ? 'facing' : ''}`}>
    {foes.length > 0 && <span class="them">{foes.map((c) => <Sprite key={c.id} id={c.id} size={112} />)}</span>}
    {ours.length > 0 && <span class="us">{ours.map((c, i) => <span key={c.id + i} class={c.gone ? 'gone' : ''}><Sprite id={c.id} size={size(ours.length)} flip /></span>)}</span>}
  </div>;
}
function Picture({ x }: { x: Scene }) {
  const back = x.at && TERRITORIES[x.at] ? ground(x.at) : { backgroundImage: `url("${sceneUrl(x.k === 'sky' || x.k === 'end' ? 'heaven' : 'plain')}")`, backgroundSize: 'cover', backgroundPosition: '50% 50%' };
  return <div class="pic"><div class="view"><i class="land" style={back} /></div><i class="mist" /><Cast x={x} />{x.card && <div class="won"><CardFace card={CARDS[x.card]} /></div>}</div>;
}
function Part({ x, s }: { x: Scene; s: Scroll }) {
  const when = x.turn > 0 && x.k !== 'start' && x.k !== 'end' && <small>第{kanji(x.turn)}ターン</small>;
  if (x.k === 'heroes') return <section class="sc heroes"><h3>{x.title}</h3>{s.heroes.filter((h) => WARRIORS[h.id]).map((h, i) => <div class="worthy" key={h.id}><Sprite id={h.id} size={i ? 96 : 122} flip /><p><b>{WARRIORS[h.id].name}</b>{deedWord(h)}{s.annals.some((a) => a.k === 'fell' && a.who === h.id) && <small>志半ばで散る</small>}</p></div>)}</section>;
  if (x.k === 'end') return <section class="sc end"><p class="last">{x.text}</p><h3>{x.title}</h3><p class="seal"><Crest f={s.player} size={58} /></p></section>;
  if (x.k === 'small') return <section class="sc small">{when}<h3>{x.title}</h3><p>{x.text}</p>{x.cast.length > 0 && <div class="aside">{x.cast.map((c) => <span key={c.id} class={c.gone ? 'gone' : ''}><Sprite id={c.id} size={66} flip={!c.foe} /></span>)}</div>}</section>;
  return <section class={`sc ${x.k}`}><div class="words">{when}<h3>{x.title}</h3><p>{x.text}</p></div><Picture x={x} /></section>;
}
export function Makimono({ s }: { s: Scroll }) {
  const ref = useRef<HTMLDivElement>(null), [at, setAt] = useState(0), scenes = scenesOf(s);
  /** 0 at the right end, where the story begins, 1 at the left. */
  const read = () => { const e = ref.current; if (e) setAt(e.scrollWidth > e.clientWidth ? Math.min(1, Math.abs(e.scrollLeft) / (e.scrollWidth - e.clientWidth)) : 1); };
  const roll = (d: 1 | -1) => { const e = ref.current!; sfx('card'); e.scrollBy({ left: -d * e.clientWidth * 0.82, behavior: calm() ? 'auto' : 'smooth' }); };
  useEffect(() => {
    read();
    const e = ref.current!, wheel = (w: WheelEvent) => { if (Math.abs(w.deltaY) > Math.abs(w.deltaX)) { w.preventDefault(); e.scrollLeft -= w.deltaY; } };
    const key = (k: KeyboardEvent) => { if (k.key === 'ArrowLeft') roll(1); else if (k.key === 'ArrowRight') roll(-1); };
    e.addEventListener('wheel', wheel, { passive: false }); addEventListener('keydown', key); addEventListener('resize', read);
    return () => { e.removeEventListener('wheel', wheel); removeEventListener('keydown', key); removeEventListener('resize', read); };
  }, []);
  return <>
    <div class="strip"><div class="maki" ref={ref} onScroll={read} tabIndex={0} aria-label="天下絵巻">
      <i class="rod" />
      <section class="sc brocade"><h2>天下絵巻</h2><p>{FACTIONS[s.player].name}の旅路</p></section>
      {scenes.map((x, i) => <Part key={i} x={x} s={s} />)}
      <i class="rod" />
    </div></div>
    <div class="rolls"><Btn disabled={at >= 0.995} onClick={() => roll(1)}>‹ 先へ</Btn><span class="far" aria-hidden="true"><i style={{ width: `${at * 100}%` }} /></span><Btn disabled={at <= 0.005} onClick={() => roll(-1)}>戻す ›</Btn></div>
  </>;
}
const Told = ({ s }: { s: Scroll }) => <p class="tale"><Crest f={s.player} size={24} /><b>{FACTIONS[s.player].name}</b><span>{s.turns}ターン</span><span>領地{s.lands}</span><span>本拠{s.annals.filter((a) => a.k === 'seat').length}/{MAJORS.length - 1}</span></p>;
/** The end of a campaign, won or lost. */
export function Ending({ g }: { g: GameState }) {
  const win = g.phase === 'victory', [s] = useState(() => keepScroll(g)), left = g.stars.filter((x) => !x.out).length;
  useEffect(() => sfx(win ? 'win' : 'lose'), []);
  return (
    <main class={`ending scrolled ${win ? 'win-end' : 'lose-end'}`} style={{ '--art': `url(${mapUrl})`, ...nation(s) }}>
      <header><h1>{endWord(s)}</h1><Told s={s} />
        {!win && g.finale && left > 0 && <p class="note">消さずに残した凶星 {left}つ。消しておけば、天魔はその分だけ弱くなる。</p>}</header>
      <Makimono s={s} />
      <footer><small>絵巻はこの端末に残り、題字の画面からいつでも開ける。</small><Btn kind="primary" onClick={toTitle}>題字に戻る</Btn></footer>
    </main>
  );
}
/** The shelf on the title screen. */
export function Shelf({ onClose }: { onClose: () => void }) {
  const [all] = useState(scrolls), [open, setOpen] = useState<Scroll | null>(null);
  if (open) return <main class={`ending scrolled again ${open.won ? 'win-end' : 'lose-end'}`} style={{ '--art': `url(${mapUrl})`, ...nation(open) }}><header><h1>{endWord(open)}</h1><Told s={open} /></header><Makimono s={open} /><footer><Btn kind="primary" onClick={() => setOpen(null)}>絵巻の棚へ</Btn></footer></main>;
  return (
    <Modal title="天下絵巻" onClose={onClose}>
      <p class="note">終えた旅路は、勝っても負けても絵巻になる。新しいものから{all.length}本。</p>
      <div class="shelf">{all.map((s) => {
        const top = s.heroes.find((h) => WARRIORS[h.id]), day = new Date(s.kept);
        return <button type="button" key={s.id} class={s.won ? 'won' : 'lost'} style={nation(s)} onClick={() => { sfx('open'); setOpen(s); }}>{top ? <Sprite id={top.id} size={62} /> : <Crest f={s.player} size={48} />}<span><b>{endWord(s)}</b><small>{FACTIONS[s.player].name}　{s.turns}ターン</small>{top && <small>最も働いた者　{shortName(WARRIORS[top.id].name)}</small>}</span><em>{day.getMonth() + 1}月{day.getDate()}日</em><Icon n="book" /></button>;
      })}</div>
    </Modal>
  );
}
