import { useState } from 'preact/hooks';
import mapUrl from '../../assets/map.webp';
import { SCHOOL_OF } from '../../data/cards';
import { FACTIONS, MAJORS } from '../../data/factions';
import { TERRITORIES } from '../../data/territories';
import { SCHOOL, SCHOOL_NOTE } from '../../data/text';
import type { GameState, MajorId } from '../../engine/types';
import { Btn, Crest, Icon } from '../kit';
import { useOffline } from '../offline';
import { sfx } from '../sfx';
import { scrolls } from '../scrolls';
import { load, peek, running, start, unreadable, written } from '../store';
import { Sprite } from '../warriors';
import { Codex } from './codex';
import { Help } from './help';
import { Archive, Replace } from './archive';
import { Shelf } from './scroll';
import { OfflineWindow } from './offline';
import { Settings } from './settings';

const LEADERS: Record<MajorId, string[]> = { red: ['akane', 'enjou', 'gondou'], blue: ['shizuku', 'kaidou', 'isogai'], yellow: ['kohaku', 'kinjou', 'raizan'], black: ['suzume', 'tenzen', 'goroza'] };
const nation = (f: MajorId) => ({ '--c': FACTIONS[f].color, '--d': FACTIONS[f].dark });
export function Title() {
  const last = running(), manual = peek('manual'), going = last && last.g.phase !== 'gameover' && last.g.phase !== 'victory' ? last.g : null, early = !!last?.early;
  const [f, setF] = useState<MajorId>('blue'), [open, setOpen] = useState<null | 'help' | 'codex' | 'settings' | 'archive' | 'scrolls' | 'offline'>(null), off = useOffline().phase, [told] = useState(() => scrolls().length), [broken] = useState(unreadable);
  const [ask, setAsk] = useState<{ by: string; go: () => void } | null>(null), stake = going && !written(going) ? going : null;
  /** Whatever takes the place of a campaign that is written down nowhere else is asked about first. */
  const over = (by: string, go: () => void) => (stake ? setAsk({ by, go }) : go());
  const label = (s: GameState, from = '') => <small>{FACTIONS[s.player].name}・第{s.turn}ターン{from}</small>;
  return (
    <main class="title" style={{ '--art': `url(${mapUrl})`, ...nation(f) }}>
      <div class="logo"><h1>天下布札</h1><p>国を獲り、将を束ね、札で討て</p></div>
      <section class="picker">
        {(going || manual) && <div class="resume">{going && <Btn kind="primary" icon="flame" snd="drum" onClick={() => load('auto')}>続きから{label(going, early ? 'の始め' : '')}</Btn>}{manual && <Btn icon="load" onClick={() => over('記録を読む', () => load('manual'))}>記録を読む{label(manual)}</Btn>}</div>}
        {broken && <p class="bad alarm" role="alert"><Icon n="skull" /><span>前の記録を読み取れなかった。消さずに取ってある。{early && 'そのターンの始めからなら、続けられる。'}</span></p>}
        {(broken || (!going && !manual)) && <button type="button" class="bringin" onClick={() => { sfx('open'); setOpen('archive'); }}>{broken ? '読み取れなかった記録を取り出す' : '書き出した記録を読み込む'}</button>}
        <h2>どの国を率いる？</h2>
        <div class="banners">
          {MAJORS.map((m) => (
            <button type="button" key={m} class={`flag ${m === f ? 'on' : ''}`} aria-pressed={m === f} data-faction={m} style={nation(m)} onClick={() => { sfx('drum'); setF(m); }}>
              <span class="trio">{LEADERS[m].map((id) => <Sprite key={id} id={id} size={72} />)}</span><b>{FACTIONS[m].name}</b><small>{SCHOOL[SCHOOL_OF[m]]}</small>
            </button>
          ))}
        </div>
        <div class="intro" key={f}><p><Crest f={f} size={24} /><b>{SCHOOL[SCHOOL_OF[f]]}</b>{SCHOOL_NOTE[SCHOOL_OF[f]].replace(/^[^。]*。/, '')}</p><p>{FACTIONS[f].intro}　本拠は{TERRITORIES[FACTIONS[f].capital!].name}。</p></div>
        <div class="row">
          <Btn kind={going ? '' : 'primary'} snd="drum" onClick={() => over(`${FACTIONS[f].name}で始める`, () => start(f))}>{FACTIONS[f].name}で始める</Btn>
          <Btn icon="help" onClick={() => setOpen('help')}>遊び方</Btn><Btn icon="book" onClick={() => setOpen('codex')}>図鑑</Btn>{told > 0 && <Btn icon="quill" snd="open" onClick={() => setOpen('scrolls')}>絵巻</Btn>}<Btn kind="round" title="設定" onClick={() => setOpen('settings')}><Icon n="gear" /><span class="sr">設定</span></Btn>
        </div>
        {(off === 'none' || off === 'loading') && <button type="button" class="bringin" onClick={() => { sfx('open'); setOpen('offline'); }}>{off === 'loading' ? 'ダウンロード中…' : 'ダウンロードして、通信なしで遊ぶ'}</button>}
      </section>
      {open === 'help' && <Help onClose={() => setOpen(null)} />}{open === 'codex' && <Codex onClose={() => setOpen(null)} />}
      {open === 'scrolls' && <Shelf onClose={() => setOpen(null)} />}
      {open === 'offline' && <OfflineWindow onClose={() => setOpen(null)} />}
      {open === 'archive' && <Archive g={going ?? manual} onClose={() => setOpen(null)} />}
      {ask && stake && open !== 'archive' && <Replace g={stake} by={ask.by} onBack={() => setAsk(null)} onGo={ask.go} onArchive={() => setOpen('archive')} />}
      {open === 'settings' && <Settings onClose={() => setOpen(null)} onArchive={() => setOpen('archive')} />}
    </main>
  );
}
