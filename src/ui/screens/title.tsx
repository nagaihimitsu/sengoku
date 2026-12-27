import { useState } from 'preact/hooks';
import mapUrl from '../../assets/map.webp';
import { SCHOOL_OF } from '../../data/cards';
import { FACTIONS, MAJORS } from '../../data/factions';
import { TERRITORIES } from '../../data/territories';
import { SCHOOL, SCHOOL_NOTE } from '../../data/text';
import type { GameState, MajorId } from '../../engine/types';
import { Btn, Crest, Icon } from '../kit';
import { sfx } from '../sfx';
import { scrolls } from '../scrolls';
import { load, peek, start } from '../store';
import { Sprite } from '../warriors';
import { Codex } from './codex';
import { Help } from './help';
import { Archive } from './archive';
import { Shelf } from './scroll';
import { Settings } from './settings';

const LEADERS: Record<MajorId, string[]> = { red: ['akane', 'enjou', 'gondou'], blue: ['shizuku', 'kaidou', 'isogai'], yellow: ['kohaku', 'kinjou', 'raizan'], black: ['suzume', 'tenzen', 'goroza'] };
const nation = (f: MajorId) => ({ '--c': FACTIONS[f].color, '--d': FACTIONS[f].dark });
export function Title() {
  const auto = peek('auto'), manual = peek('manual'), going = auto && auto.phase !== 'gameover' && auto.phase !== 'victory' ? auto : null;
  const [f, setF] = useState<MajorId>('blue'), [open, setOpen] = useState<null | 'help' | 'codex' | 'settings' | 'archive' | 'scrolls'>(null), [told] = useState(() => scrolls().length);
  const label = (s: GameState) => <small>{FACTIONS[s.player].name}・第{s.turn}ターン</small>;
  return (
    <main class="title" style={{ '--art': `url(${mapUrl})`, ...nation(f) }}>
      <div class="logo"><h1>天下布札</h1><p>国を獲り、将を束ね、札で討て</p></div>
      <section class="picker">
        {(going || manual) && <div class="resume">{going && <Btn kind="primary" icon="flame" snd="drum" onClick={() => load('auto')}>続きから{label(going)}</Btn>}{manual && <Btn icon="load" onClick={() => load('manual')}>記録を読む{label(manual)}</Btn>}</div>}
        {!going && !manual && <button type="button" class="bringin" onClick={() => { sfx('open'); setOpen('archive'); }}>書き出した記録を読み込む</button>}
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
          <Btn kind={going ? '' : 'primary'} snd="drum" onClick={() => start(f)}>{FACTIONS[f].name}で始める</Btn>
          <Btn icon="help" onClick={() => setOpen('help')}>遊び方</Btn><Btn icon="book" onClick={() => setOpen('codex')}>図鑑</Btn>{told > 0 && <Btn icon="quill" snd="open" onClick={() => setOpen('scrolls')}>絵巻</Btn>}<Btn kind="round" title="設定" onClick={() => setOpen('settings')}><Icon n="gear" /><span class="sr">設定</span></Btn>
        </div>
      </section>
      {open === 'help' && <Help onClose={() => setOpen(null)} />}{open === 'codex' && <Codex onClose={() => setOpen(null)} />}
      {open === 'scrolls' && <Shelf onClose={() => setOpen(null)} />}
      {open === 'archive' && <Archive g={going ?? manual} onClose={() => setOpen(null)} />}
      {open === 'settings' && <Settings onClose={() => setOpen(null)} onArchive={() => setOpen('archive')} />}
    </main>
  );
}
