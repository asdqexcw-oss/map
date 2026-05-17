export type Category = 'visited' | 'planned' | 'dream';

export interface Place {
  id: string;
  name: string;
  category: Category;
  lat: number;
  lng: number;
  country?: string;
  city?: string;
  visitedDate?: string;
  rating?: number;
  notes?: string;
  photos: string[];
  tags?: string[];
  createdAt: string;
  updatedAt: string;
}

export type RouteStop =
  | { type: 'place'; placeId: string }
  | { type: 'point'; lat: number; lng: number };

export interface Route {
  id: string;
  name: string;
  color: string;
  stops: RouteStop[];
  notes?: string;
  hidden?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ResolvedStop {
  coord: [number, number];
  label: string;
  kind: 'place' | 'point';
  placeId?: string;
}

export function resolveStops(stops: RouteStop[], places: Place[]): ResolvedStop[] {
  const out: ResolvedStop[] = [];
  let pointIdx = 0;
  for (const s of stops) {
    if (s.type === 'place') {
      const p = places.find((pl) => pl.id === s.placeId);
      if (!p) continue;
      out.push({ coord: [p.lat, p.lng], label: p.name, kind: 'place', placeId: p.id });
    } else {
      pointIdx++;
      out.push({
        coord: [s.lat, s.lng],
        label: `Точка ${pointIdx}`,
        kind: 'point',
      });
    }
  }
  return out;
}

export interface CategoryMeta {
  key: Category;
  label: string;
  color: string;
  accent: string;
  icon: string;
}

export const CATEGORIES: Record<Category, CategoryMeta> = {
  visited: {
    key: 'visited',
    label: 'Посещено',
    color: '#10b981',
    accent: 'rgba(16, 185, 129, 0.15)',
    icon: '✓',
  },
  planned: {
    key: 'planned',
    label: 'Планирую',
    color: '#3b82f6',
    accent: 'rgba(59, 130, 246, 0.15)',
    icon: '◷',
  },
  dream: {
    key: 'dream',
    label: 'Мечта',
    color: '#ec4899',
    accent: 'rgba(236, 72, 153, 0.15)',
    icon: '★',
  },
};

export const CATEGORY_LIST: CategoryMeta[] = [
  CATEGORIES.visited,
  CATEGORIES.planned,
  CATEGORIES.dream,
];

export type TileStyle = 'standard' | 'dark' | 'light' | 'satellite';

export interface TileStyleMeta {
  key: TileStyle;
  label: string;
  url: string;
  attribution: string;
  maxZoom: number;
}

export const TILE_STYLES: Record<TileStyle, TileStyleMeta> = {
  standard: {
    key: 'standard',
    label: 'Стандарт',
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19,
  },
  dark: {
    key: 'dark',
    label: 'Тёмная',
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap &copy; <a href="https://carto.com/attributions">CARTO</a>',
    maxZoom: 19,
  },
  light: {
    key: 'light',
    label: 'Светлая',
    url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap &copy; <a href="https://carto.com/attributions">CARTO</a>',
    maxZoom: 19,
  },
  satellite: {
    key: 'satellite',
    label: 'Спутник',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution:
      'Tiles &copy; Esri — Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community',
    maxZoom: 19,
  },
};

export const TILE_STYLE_LIST: TileStyleMeta[] = [
  TILE_STYLES.standard,
  TILE_STYLES.light,
  TILE_STYLES.dark,
  TILE_STYLES.satellite,
];

export const ROUTE_COLORS = [
  '#6366f1',
  '#ec4899',
  '#10b981',
  '#f59e0b',
  '#06b6d4',
  '#a855f7',
  '#ef4444',
  '#14b8a6',
];
