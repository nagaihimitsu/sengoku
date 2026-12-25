import type { FactionId, Terrain, TerritoryDef } from '../engine/types';
import raw from './territories.json';
import map from './map-shapes.json';

const shapes = map.shapes as Record<string, { path: string; x: number; y: number; adjacent: string[] }>;
export const MAP_SIZE = { width: map.width, height: map.height };
export const SEA_ROUTES = map.seaRoutes as [string, string][];
export const TERRITORIES: Record<string, TerritoryDef> = Object.fromEntries(
  raw.map((t) => [t.id, {
    id: t.id, name: t.name, owner: t.owner as FactionId, capital: !!t.capital, income: t.income,
    terrain: t.terrain as Terrain, ...shapes[t.id],
  }]),
);
export const TERRITORY_IDS = Object.keys(TERRITORIES);
