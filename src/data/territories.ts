import type { FactionId, Ground, Terrain, TerritoryDef } from '../engine/types';
import raw from './territories.json';
import roads from './roads.json';
import map from './map-shapes.json';

/** The board: every round space painted on the map plus its castles and landmarks, joined by the painted roads. */
export const MAP_SIZE = { width: map.width, height: map.height };
export const ROADS = map.roads;
export const BUILDINGS = map.buildings;
/**
 * What each place is like, read off the painting; what it means for hiring is in data/recruits.ts. Castles are castles, and every round
 * space that belonged to nobody at the start lies on a road between the nations; both follow from the map. Each nation begins with one
 * castle and two towns.
 */
const LIKE: Record<Exclude<Ground, 'castle' | 'road'>, string> = {
  town: 'n5 n12 n8 n13 n48 n57 n32 nc n19 nb n17 n37 n40 n46 n42 n44 n58 n59 yu',
  water: 'n4 n14 n2 n45 n16 n29 n20 n23 n27 n31 n25 n33 n41 n38 ne n55 n52 shiomi soukai taki koto iseki todai shima',
  wild: 'n1 n0 n3 n10 n15 n7 n22 n21 n34 n35 n18 kurogane taki yuki rai',
  waste: 'n49 n39 n43 n47 n53 n51 n54 n60 n26 n28 mukuro iseki iwaya kofun',
  temple: 'n10 na n11 n30 n36 koto shima yuki inari',
};
const groundsOf = (t: { id: string; kind: string; owner: string }): Ground[] => [
  ...(t.kind === 'castle' ? ['castle' as const] : []), ...(Object.keys(LIKE) as Array<keyof typeof LIKE>).filter((k) => LIKE[k].split(' ').includes(t.id)), ...(t.kind === 'circle' && t.owner === 'neutral' ? ['road' as const] : []),
];
export const TERRITORIES: Record<string, TerritoryDef> = Object.fromEntries(
  raw.map((t) => [t.id, {
    id: t.id, name: t.name, owner: t.owner as FactionId, capital: t.capital, kind: t.kind as TerritoryDef['kind'], income: t.income,
    terrain: t.terrain as Terrain, guard: t.guard, grounds: groundsOf(t), bonus: (t as { bonus?: TerritoryDef['bonus'] }).bonus, x: t.x, y: t.y,
    adjacent: roads.flatMap(([a, b]) => (a === t.id ? [b as string] : b === t.id ? [a as string] : [])),
  }]),
);
export const TERRITORY_IDS = Object.keys(TERRITORIES);

/** Road steps from the nearest of some places to every other that can be reached. `pass`: which places the way may lead through; the first ones always count. */
export function stepsFrom(from: string[], pass: (t: string) => boolean = () => true): Record<string, number> {
  const d: Record<string, number> = Object.fromEntries(from.map((t) => [t, 0])), q = [...from];
  for (const u of q) for (const v of TERRITORIES[u].adjacent) if (!(v in d) && pass(v)) { d[v] = d[u] + 1; q.push(v); }
  return d;
}
