import type { FactionId, Terrain, TerritoryDef } from '../engine/types';
import raw from './territories.json';
import roads from './roads.json';
import map from './map-shapes.json';

/** The board: every round space painted on the map plus its castles and landmarks, joined by the painted roads. */
export const MAP_SIZE = { width: map.width, height: map.height };
export const ROADS = map.roads;
export const BUILDINGS = map.buildings;
export const TERRITORIES: Record<string, TerritoryDef> = Object.fromEntries(
  raw.map((t) => [t.id, {
    id: t.id, name: t.name, owner: t.owner as FactionId, capital: t.capital, kind: t.kind as TerritoryDef['kind'], income: t.income,
    terrain: t.terrain as Terrain, guard: t.guard, bonus: (t as { bonus?: TerritoryDef['bonus'] }).bonus, x: t.x, y: t.y,
    adjacent: roads.flatMap(([a, b]) => (a === t.id ? [b as string] : b === t.id ? [a as string] : [])),
  }]),
);
export const TERRITORY_IDS = Object.keys(TERRITORIES);
