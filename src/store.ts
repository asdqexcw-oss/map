import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Category, Place, Route, RouteStop, TileStyle } from './types';
import { ROUTE_COLORS } from './types';

const samplePlaces: Place[] = [
  {
    id: 'sample-1',
    name: 'Эйфелева башня',
    category: 'visited',
    lat: 48.8584,
    lng: 2.2945,
    country: 'Франция',
    city: 'Париж',
    visitedDate: '2024-06-12',
    rating: 5,
    notes: 'Невероятный закат сверху, очередь на лифт — 1.5 часа, но того стоит.',
    photos: [],
    tags: ['архитектура', 'романтика'],
    createdAt: new Date('2024-06-13').toISOString(),
    updatedAt: new Date('2024-06-13').toISOString(),
  },
  {
    id: 'sample-2',
    name: 'Фьорды Норвегии',
    category: 'planned',
    lat: 60.8633,
    lng: 6.7616,
    country: 'Норвегия',
    city: 'Согне-фьорд',
    visitedDate: '',
    rating: 0,
    notes: 'Бронирую круиз на лето 2026. Хочу пройти Несбё-маршрут.',
    photos: [],
    tags: ['природа', 'круиз'],
    createdAt: new Date('2025-11-02').toISOString(),
    updatedAt: new Date('2025-11-02').toISOString(),
  },
  {
    id: 'sample-3',
    name: 'Мачу-Пикчу',
    category: 'dream',
    lat: -13.1631,
    lng: -72.545,
    country: 'Перу',
    city: 'Куско',
    visitedDate: '',
    rating: 0,
    notes: 'Главная мечта десятилетия. Тропа инков, 4 дня пешком.',
    photos: [],
    tags: ['треккинг', 'история'],
    createdAt: new Date('2025-09-01').toISOString(),
    updatedAt: new Date('2025-09-01').toISOString(),
  },
];

export type ModalState =
  | { kind: 'closed' }
  | { kind: 'create'; lat: number; lng: number }
  | { kind: 'edit'; id: string }
  | { kind: 'route'; id: string | null };

export type Theme = 'dark' | 'light';
export type SidebarTab = 'places' | 'routes';

export interface Toast {
  id: number;
  kind: 'info' | 'error' | 'success';
  message: string;
}

export interface PendingMove {
  placeId: string;
  newLat: number;
  newLng: number;
  oldLat: number;
  oldLng: number;
}

interface AppState {
  places: Place[];
  routes: Route[];
  filters: { categories: Category[]; search: string };
  selectedId: string | null;
  selectedRouteId: string | null;
  modal: ModalState;
  view: 'map' | 'stats';
  flyToToken: { lat: number; lng: number; zoom?: number; ts: number } | null;
  fitBoundsToken: { coords: [number, number][]; ts: number } | null;
  theme: Theme;
  tileStyle: TileStyle;
  sidebarOpen: boolean;
  sidebarTab: SidebarTab;
  toasts: Toast[];

  draftStops: RouteStop[];
  draftStopsBackup: RouteStop[] | null;
  drawingMode: boolean;

  pendingMove: PendingMove | null;

  addPlace: (data: Omit<Place, 'id' | 'createdAt' | 'updatedAt'>) => string;
  updatePlace: (id: string, patch: Partial<Place>) => void;
  movePlace: (id: string, lat: number, lng: number) => void;
  removePlace: (id: string) => void;

  addRoute: (data: Omit<Route, 'id' | 'createdAt' | 'updatedAt'>) => string;
  updateRoute: (id: string, patch: Partial<Route>) => void;
  removeRoute: (id: string) => void;
  selectRoute: (id: string | null) => void;
  toggleRouteVisibility: (id: string) => void;
  setAllRoutesHidden: (hidden: boolean) => void;

  setDraftStops: (stops: RouteStop[]) => void;
  appendDraftPlace: (placeId: string) => void;
  appendDraftPoint: (lat: number, lng: number) => void;
  removeDraftStopAt: (idx: number) => void;
  moveDraftStop: (idx: number, dir: -1 | 1) => void;
  beginDrawing: () => void;
  finishDrawing: () => void;
  cancelDrawing: () => void;

  beginPendingMove: (placeId: string, newLat: number, newLng: number) => void;
  confirmPendingMove: () => void;
  cancelPendingMove: () => void;

  toggleCategory: (c: Category) => void;
  setSearch: (q: string) => void;

  selectPlace: (id: string | null) => void;
  flyTo: (lat: number, lng: number, zoom?: number) => void;
  fitBounds: (coords: [number, number][]) => void;

  openCreate: (lat: number, lng: number) => void;
  openEdit: (id: string) => void;
  openRouteEditor: (id: string | null) => void;
  closeModal: () => void;

  setView: (v: 'map' | 'stats') => void;
  setTheme: (t: Theme) => void;
  toggleTheme: () => void;
  setTileStyle: (s: TileStyle) => void;

  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  setSidebarTab: (t: SidebarTab) => void;

  pushToast: (t: Omit<Toast, 'id'>) => void;
  dismissToast: (id: number) => void;

  exportData: () => string;
  importData: (json: string) => { ok: boolean; error?: string; count?: number };
  resetData: () => void;
}

let toastCounter = 1;

const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;

const nextRouteColor = (routes: Route[]): string => {
  const used = new Set(routes.map((r) => r.color));
  return ROUTE_COLORS.find((c) => !used.has(c)) ?? ROUTE_COLORS[routes.length % ROUTE_COLORS.length];
};

function migrateRoute(raw: unknown): Route | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const name = typeof r.name === 'string' ? r.name : '';
  if (!name) return null;
  let stops: RouteStop[] = [];
  if (Array.isArray(r.stops)) {
    for (const s of r.stops) {
      if (!s || typeof s !== 'object') continue;
      const x = s as Record<string, unknown>;
      if (x.type === 'place' && typeof x.placeId === 'string') {
        stops.push({ type: 'place', placeId: x.placeId });
      } else if (
        x.type === 'point' &&
        typeof x.lat === 'number' &&
        typeof x.lng === 'number' &&
        Number.isFinite(x.lat) &&
        Number.isFinite(x.lng)
      ) {
        stops.push({ type: 'point', lat: x.lat, lng: x.lng });
      }
    }
  } else if (Array.isArray(r.placeIds)) {
    stops = r.placeIds
      .filter((p): p is string => typeof p === 'string')
      .map((placeId) => ({ type: 'place' as const, placeId }));
  }
  return {
    id: typeof r.id === 'string' && r.id ? r.id : uid(),
    name,
    color: typeof r.color === 'string' ? r.color : ROUTE_COLORS[0],
    stops,
    notes: typeof r.notes === 'string' ? r.notes : '',
    hidden: typeof r.hidden === 'boolean' ? r.hidden : false,
    createdAt: typeof r.createdAt === 'string' ? r.createdAt : new Date().toISOString(),
    updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : new Date().toISOString(),
  };
}

export const useStore = create<AppState>()(
  persist(
    (set, get) => ({
      places: samplePlaces,
      routes: [],
      filters: { categories: ['visited', 'planned', 'dream'], search: '' },
      selectedId: null,
      selectedRouteId: null,
      modal: { kind: 'closed' },
      view: 'map',
      flyToToken: null,
      fitBoundsToken: null,
      theme: 'dark',
      tileStyle: 'standard',
      sidebarOpen:
        typeof window !== 'undefined' ? window.matchMedia('(min-width: 769px)').matches : true,
      sidebarTab: 'places',
      toasts: [],

      draftStops: [],
      draftStopsBackup: null,
      drawingMode: false,

      pendingMove: null,

      addPlace: (data) => {
        const now = new Date().toISOString();
        const id = uid();
        const place: Place = {
          ...data,
          photos: data.photos ?? [],
          id,
          createdAt: now,
          updatedAt: now,
        };
        set((s) => ({ places: [place, ...s.places], selectedId: id }));
        return id;
      },

      updatePlace: (id, patch) => {
        set((s) => ({
          places: s.places.map((p) =>
            p.id === id ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p,
          ),
        }));
      },

      movePlace: (id, lat, lng) => {
        set((s) => ({
          places: s.places.map((p) =>
            p.id === id ? { ...p, lat, lng, updatedAt: new Date().toISOString() } : p,
          ),
        }));
      },

      removePlace: (id) => {
        set((s) => ({
          places: s.places.filter((p) => p.id !== id),
          routes: s.routes.map((r) => ({
            ...r,
            stops: r.stops.filter((stop) => !(stop.type === 'place' && stop.placeId === id)),
          })),
          selectedId: s.selectedId === id ? null : s.selectedId,
          modal: s.modal.kind === 'edit' && s.modal.id === id ? { kind: 'closed' } : s.modal,
        }));
      },

      addRoute: (data) => {
        const now = new Date().toISOString();
        const id = uid();
        const route: Route = {
          ...data,
          color: data.color || nextRouteColor(get().routes),
          id,
          createdAt: now,
          updatedAt: now,
        };
        set((s) => ({ routes: [route, ...s.routes], selectedRouteId: id }));
        return id;
      },

      updateRoute: (id, patch) => {
        set((s) => ({
          routes: s.routes.map((r) =>
            r.id === id ? { ...r, ...patch, updatedAt: new Date().toISOString() } : r,
          ),
        }));
      },

      removeRoute: (id) => {
        set((s) => ({
          routes: s.routes.filter((r) => r.id !== id),
          selectedRouteId: s.selectedRouteId === id ? null : s.selectedRouteId,
          modal: s.modal.kind === 'route' && s.modal.id === id ? { kind: 'closed' } : s.modal,
        }));
      },

      selectRoute: (id) => set({ selectedRouteId: id }),

      toggleRouteVisibility: (id) =>
        set((s) => ({
          routes: s.routes.map((r) => (r.id === id ? { ...r, hidden: !r.hidden } : r)),
        })),

      setAllRoutesHidden: (hidden) =>
        set((s) => ({
          routes: s.routes.map((r) => ({ ...r, hidden })),
        })),

      setDraftStops: (stops) => set({ draftStops: stops }),
      appendDraftPlace: (placeId) =>
        set((s) => ({ draftStops: [...s.draftStops, { type: 'place', placeId }] })),
      appendDraftPoint: (lat, lng) =>
        set((s) => ({ draftStops: [...s.draftStops, { type: 'point', lat, lng }] })),
      removeDraftStopAt: (idx) =>
        set((s) => ({ draftStops: s.draftStops.filter((_, i) => i !== idx) })),
      moveDraftStop: (idx, dir) =>
        set((s) => {
          const next = [...s.draftStops];
          const target = idx + dir;
          if (target < 0 || target >= next.length) return s;
          [next[idx], next[target]] = [next[target], next[idx]];
          return { draftStops: next };
        }),
      beginDrawing: () =>
        set((s) => ({ drawingMode: true, draftStopsBackup: s.draftStops })),
      finishDrawing: () => set({ drawingMode: false, draftStopsBackup: null }),
      cancelDrawing: () =>
        set((s) => ({
          drawingMode: false,
          draftStops: s.draftStopsBackup ?? s.draftStops,
          draftStopsBackup: null,
        })),

      beginPendingMove: (placeId, newLat, newLng) => {
        const place = get().places.find((p) => p.id === placeId);
        if (!place) return;
        set({
          pendingMove: {
            placeId,
            newLat,
            newLng,
            oldLat: place.lat,
            oldLng: place.lng,
          },
        });
      },
      confirmPendingMove: () => {
        const pm = get().pendingMove;
        if (!pm) return;
        get().movePlace(pm.placeId, pm.newLat, pm.newLng);
        set({ pendingMove: null });
        get().pushToast({ kind: 'success', message: 'Координаты сохранены' });
      },
      cancelPendingMove: () => {
        set({ pendingMove: null });
      },

      toggleCategory: (c) => {
        set((s) => {
          const has = s.filters.categories.includes(c);
          const next = has
            ? s.filters.categories.filter((x) => x !== c)
            : [...s.filters.categories, c];
          return { filters: { ...s.filters, categories: next } };
        });
      },

      setSearch: (q) => set((s) => ({ filters: { ...s.filters, search: q } })),

      selectPlace: (id) => set({ selectedId: id }),

      flyTo: (lat, lng, zoom) => set({ flyToToken: { lat, lng, zoom, ts: Date.now() } }),
      fitBounds: (coords) =>
        set({ fitBoundsToken: coords.length ? { coords, ts: Date.now() } : null }),

      openCreate: (lat, lng) => set({ modal: { kind: 'create', lat, lng } }),
      openEdit: (id) => set({ modal: { kind: 'edit', id } }),
      openRouteEditor: (id) => set({ modal: { kind: 'route', id } }),
      closeModal: () =>
        set({ modal: { kind: 'closed' }, drawingMode: false, draftStopsBackup: null }),

      setView: (v) => set({ view: v }),

      setTheme: (t) => {
        set({ theme: t });
        if (typeof document !== 'undefined') {
          document.documentElement.dataset.theme = t;
        }
      },

      toggleTheme: () => {
        const next: Theme = get().theme === 'dark' ? 'light' : 'dark';
        get().setTheme(next);
      },

      setTileStyle: (s) => set({ tileStyle: s }),

      setSidebarOpen: (open) => set({ sidebarOpen: open }),
      toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
      setSidebarTab: (t) => set({ sidebarTab: t }),

      pushToast: (t) => {
        const id = toastCounter++;
        set((s) => ({ toasts: [...s.toasts, { ...t, id }] }));
        setTimeout(() => {
          set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) }));
        }, 3500);
      },

      dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

      exportData: () => {
        const { places, routes } = get();
        return JSON.stringify(
          { version: 4, exportedAt: new Date().toISOString(), places, routes },
          null,
          2,
        );
      },

      importData: (json) => {
        try {
          const parsed = JSON.parse(json);
          const placesRaw: unknown = Array.isArray(parsed) ? parsed : parsed?.places;
          const routesRaw: unknown = parsed?.routes;
          if (!Array.isArray(placesRaw))
            return { ok: false, error: 'Ожидается массив places' };

          const cleanedPlaces: Place[] = [];
          for (const raw of placesRaw) {
            if (!raw || typeof raw !== 'object') continue;
            const r = raw as Record<string, unknown>;
            const lat = Number(r.lat);
            const lng = Number(r.lng);
            const name = typeof r.name === 'string' ? r.name : '';
            const category = r.category;
            if (!name || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
            if (category !== 'visited' && category !== 'planned' && category !== 'dream') continue;
            const legacyPhoto = typeof r.photoUrl === 'string' && r.photoUrl ? [r.photoUrl] : [];
            const photos = Array.isArray(r.photos)
              ? r.photos.filter((p): p is string => typeof p === 'string')
              : legacyPhoto;
            cleanedPlaces.push({
              id: typeof r.id === 'string' && r.id ? r.id : uid(),
              name,
              category,
              lat,
              lng,
              country: typeof r.country === 'string' ? r.country : '',
              city: typeof r.city === 'string' ? r.city : '',
              visitedDate: typeof r.visitedDate === 'string' ? r.visitedDate : '',
              rating: typeof r.rating === 'number' ? r.rating : 0,
              notes: typeof r.notes === 'string' ? r.notes : '',
              photos,
              tags: Array.isArray(r.tags)
                ? r.tags.filter((t): t is string => typeof t === 'string')
                : [],
              createdAt: typeof r.createdAt === 'string' ? r.createdAt : new Date().toISOString(),
              updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : new Date().toISOString(),
            });
          }

          const cleanedRoutes: Route[] = [];
          if (Array.isArray(routesRaw)) {
            const validIds = new Set(cleanedPlaces.map((p) => p.id));
            for (const raw of routesRaw) {
              const route = migrateRoute(raw);
              if (!route) continue;
              route.stops = route.stops.filter((s) =>
                s.type === 'point' ? true : validIds.has(s.placeId),
              );
              cleanedRoutes.push(route);
            }
          }

          set({ places: cleanedPlaces, routes: cleanedRoutes });
          return { ok: true, count: cleanedPlaces.length };
        } catch (e) {
          return { ok: false, error: e instanceof Error ? e.message : 'Не удалось разобрать JSON' };
        }
      },

      resetData: () =>
        set({
          places: [],
          routes: [],
          selectedId: null,
          selectedRouteId: null,
          modal: { kind: 'closed' },
        }),
    }),
    {
      name: 'traveler-map:v3',
      version: 2,
      migrate: (persistedState) => {
        const s = (persistedState ?? {}) as Record<string, unknown>;
        if (Array.isArray(s.routes)) {
          s.routes = (s.routes as unknown[])
            .map((r) => migrateRoute(r))
            .filter((r): r is Route => r !== null);
        }
        return s;
      },
      partialize: (s) => ({
        places: s.places,
        routes: s.routes,
        filters: s.filters,
        view: s.view,
        theme: s.theme,
        tileStyle: s.tileStyle,
        sidebarTab: s.sidebarTab,
      }),
    },
  ),
);

export function filterPlaces(
  places: Place[],
  filters: { categories: Category[]; search: string },
): Place[] {
  const q = filters.search.trim().toLowerCase();
  const cats = new Set(filters.categories);
  return places.filter((p) => {
    if (!cats.has(p.category)) return false;
    if (!q) return true;
    const blob = [p.name, p.country, p.city, p.notes, ...(p.tags ?? [])]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return blob.includes(q);
  });
}
