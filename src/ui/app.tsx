import type { ComponentChildren } from 'preact';
import { useEffect, useErrorBoundary, useState } from 'preact/hooks';
import { FACTIONS } from '../data/factions';
import { pieceFor } from '../data/music';
import { BattleScreen } from './battle';
import { music } from './bgm';
import { Gained } from './gained';
import { Guide } from './guide';
import { mustPart, nextRises, overladen } from '../engine/strategy';
import { Overladen } from './items';
import { Btn } from './kit';
import { Overfull } from './parting';
import { Archive, Unsaved } from './screens/archive';
import { Labyrinth } from './screens/labyrinth';
import { LevelUp, Rises } from './screens/levelup';
import { Recruit } from './screens/recruit';
import { Strategy } from './screens/strategy';
import { Ending } from './screens/scroll';
import { Title } from './screens/title';
import { goOn, keeping, load, peek, recruiting, store, toTitle, trouble, useGame } from './store';

export function App() {
  const g = useGame(), piece = pieceFor(g);
  useEffect(() => music(piece), [piece]);
  if (!g) return <Title />;
  if (keeping.elsewhere) return <Elsewhere />;
  if (trouble.halted) return <Broken title="この一手は進められなかった" onGo={goOn}>途中で止まったので、この一手の前に戻した。旅路は失われていない。同じ所で何度も止まるなら、書き出しておけば、直った版で続けられる。</Broken>;
  if (g.phase === 'gameover' || g.phase === 'victory') return <Ending g={g} />;
  const rise = nextRises(g);
  return (
    <>
      {g.phase === 'battle' ? <BattleScreen g={g} key="battle" /> : g.dungeon ? <Labyrinth g={g} key="deep" /> : <Strategy g={g} key="map" />}
      {recruiting.open && <Recruit g={g} />}
      <Gained />
      <Guide g={g} />
      {!rise && g.phase !== 'result' && mustPart(g) && <Overfull g={g} />}
      {!rise && !mustPart(g) && overladen(g) && <Overladen key={g.items.length} g={g} />}
      {rise && (rise.length > 1 ? <Rises key={rise.map((m) => m.warriorId + m.to).join()} g={g} ms={rise} /> : <LevelUp key={`${rise[0].warriorId}${rise[0].to}`} g={g} m={rise[0]} />)}
      {keeping.failing && !keeping.told && <Unsaved g={g} />}
    </>
  );
}

/** The same campaign has gone on in another window. Going on here would throw away what was done there, so this window reads it again first. */
function Elsewhere() {
  const now = peek('auto');
  return (
    <main class="broken">
      <h1>別の窓で進んでいる</h1>
      <p>{now ? <>この旅路は、別の窓で<b>{FACTIONS[now.player].name}・第{now.turn}ターン</b>まで進んでいる。巻き戻らないように、この窓では先へ進めない。</> : 'この旅路は、別の窓の新しい版で進んでいる。ページを開き直すと、この窓でも続けられる。'}</p>
      <div class="menu">{now && <Btn kind="primary" icon="load" snd="stamp" onClick={() => load('auto')}>読み直して続ける</Btn>}<Btn icon="exit" onClick={toTitle}>題字に戻る</Btn></div>
    </main>
  );
}
/** What is left when something could not be drawn or done: a way on or out, and the campaign to take along. */
function Broken({ title, onGo, onBack = toTitle, children }: { title: string; onGo?: () => void; onBack?: () => void; children: ComponentChildren }) {
  const [out, setOut] = useState(false), g = store.game;
  return (
    <main class="broken">
      <h1>{title}</h1>
      <p>{children}</p>
      <div class="menu">{onGo && <Btn kind="primary" icon="load" snd="stamp" onClick={onGo}>続ける</Btn>}<Btn kind={onGo ? '' : 'primary'} icon="exit" onClick={onBack}>題字に戻る</Btn>{g && <Btn icon="log" snd="open" onClick={() => setOut(true)}>旅路を書き出す</Btn>}</div>
      {out && g && <Archive g={g} onClose={() => setOut(false)} />}
    </main>
  );
}
export function Safe({ children }: { children: ComponentChildren }) {
  const [error, reset] = useErrorBoundary((e) => console.error(e));
  return error ? <Broken title="画面を描けなかった" onBack={() => { toTitle(); reset(); }}>旅路はそのままになっている。題字に戻り、「続きから」で開き直してほしい。{store.game && 'それでも直らなければ、書き出しておけば、後で読み込める。'}</Broken> : <>{children}</>;
}
