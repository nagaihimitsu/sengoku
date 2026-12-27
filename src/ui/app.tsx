import { useEffect } from 'preact/hooks';
import { pieceFor } from '../data/music';
import { BattleScreen } from './battle';
import { music } from './bgm';
import { Gained } from './gained';
import { Guide } from './guide';
import { mustPart, overladen } from '../engine/strategy';
import { Overladen } from './items';
import { Overfull } from './parting';
import { Labyrinth } from './screens/labyrinth';
import { LevelUp, nextMilestone } from './screens/levelup';
import { Recruit } from './screens/recruit';
import { Strategy } from './screens/strategy';
import { Ending } from './screens/scroll';
import { Title } from './screens/title';
import { recruiting, useGame } from './store';

export function App() {
  const g = useGame(), piece = pieceFor(g);
  useEffect(() => music(piece), [piece]);
  if (!g) return <Title />;
  if (g.phase === 'gameover' || g.phase === 'victory') return <Ending g={g} />;
  const rise = nextMilestone(g);
  return (
    <>
      {g.phase === 'battle' ? <BattleScreen g={g} key="battle" /> : g.dungeon ? <Labyrinth g={g} key="deep" /> : <Strategy g={g} key="map" />}
      {recruiting.open && <Recruit g={g} />}
      <Gained />
      <Guide g={g} />
      {!rise && g.phase !== 'result' && mustPart(g) && <Overfull g={g} />}
      {!rise && !mustPart(g) && overladen(g) && <Overladen key={g.items.length} g={g} />}
      {rise && <LevelUp key={`${rise.warriorId}${rise.to}`} g={g} m={rise} />}
    </>
  );
}
