import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
  CircleMarker,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import MarkerClusterGroup from 'react-leaflet-cluster';
import L from 'leaflet';
import { useStore, filterPlaces } from '../store';
import {
  CATEGORIES,
  TILE_STYLES,
  TILE_STYLE_LIST,
  resolveStops,
  type Place,
} from '../types';
import { formatDate, formatKm, haversine } from '../utils/format';
import { AddressSearch } from './AddressSearch';
import { PhotoGallery } from './PhotoGallery';
import { MoveConfirm } from './MoveConfirm';
import { DrawingOverlay } from './DrawingOverlay';

function buildIcon(color: string, glyph: string, selected: boolean): L.DivIcon {
  const size = selected ? 44 : 36;
  const ring = selected
    ? '0 0 0 6px rgba(255,255,255,.25), 0 8px 24px rgba(0,0,0,.45)'
    : '0 6px 18px rgba(0,0,0,.4)';
  return L.divIcon({
    className: 'tm-marker',
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    popupAnchor: [0, -size + 6],
    html: `
      <div class="tm-marker__pin" style="--c:${color};--size:${size}px;box-shadow:${ring}">
        <span class="tm-marker__glyph">${glyph}</span>
      </div>
      <div class="tm-marker__shadow"></div>
    `,
  });
}

function clusterIconCreator(cluster: { getChildCount: () => number }): L.DivIcon {
  const n = cluster.getChildCount();
  const size = n < 10 ? 38 : n < 50 ? 44 : 52;
  return L.divIcon({
    className: 'tm-cluster',
    iconSize: [size, size],
    html: `<div class="tm-cluster__bubble" style="--size:${size}px">${n}</div>`,
  });
}

function FlyToHandler() {
  const map = useMap();
  const flyToken = useStore((s) => s.flyToToken);
  const fitToken = useStore((s) => s.fitBoundsToken);

  useEffect(() => {
    if (!flyToken) return;
    map.flyTo([flyToken.lat, flyToken.lng], flyToken.zoom ?? Math.max(map.getZoom(), 6), {
      duration: 1.0,
    });
  }, [flyToken, map]);

  useEffect(() => {
    if (!fitToken || !fitToken.coords.length) return;
    if (fitToken.coords.length === 1) {
      const [lat, lng] = fitToken.coords[0];
      map.flyTo([lat, lng], Math.max(map.getZoom(), 8), { duration: 0.8 });
    } else {
      const bounds = L.latLngBounds(fitToken.coords);
      map.flyToBounds(bounds, { padding: [60, 60], duration: 0.9 });
    }
  }, [fitToken, map]);

  return null;
}

function ResizeOnSidebarToggle() {
  const map = useMap();
  const sidebarOpen = useStore((s) => s.sidebarOpen);
  useEffect(() => {
    const ids = [60, 180, 320].map((ms) =>
      window.setTimeout(() => map.invalidateSize({ animate: false }), ms),
    );
    return () => ids.forEach(window.clearTimeout);
  }, [sidebarOpen, map]);
  return null;
}

function MapClickHandler() {
  const openCreate = useStore((s) => s.openCreate);
  const drawingMode = useStore((s) => s.drawingMode);
  const appendDraftPoint = useStore((s) => s.appendDraftPoint);
  const pendingMove = useStore((s) => s.pendingMove);

  useMapEvents({
    click(e) {
      if (pendingMove) return;
      if (drawingMode) {
        appendDraftPoint(e.latlng.lat, e.latlng.lng);
      } else {
        openCreate(e.latlng.lat, e.latlng.lng);
      }
    },
  });
  return null;
}

function PlaceMarker({ place }: { place: Place }) {
  const selectedId = useStore((s) => s.selectedId);
  const select = useStore((s) => s.selectPlace);
  const openEdit = useStore((s) => s.openEdit);
  const beginPendingMove = useStore((s) => s.beginPendingMove);
  const pendingMove = useStore((s) => s.pendingMove);
  const meta = CATEGORIES[place.category];

  const markerRef = useRef<L.Marker | null>(null);
  const isPending = pendingMove?.placeId === place.id;

  const icon = useMemo(
    () => buildIcon(meta.color, meta.icon, selectedId === place.id),
    [meta.color, meta.icon, selectedId, place.id],
  );

  // Stable reference: react-leaflet compares position by reference (`!==`) and
  // calls setLatLng on every re-render with an inline literal — that would
  // snap the marker back to its old place during a pending move.
  const position = useMemo<[number, number]>(
    () => [place.lat, place.lng],
    [place.lat, place.lng],
  );

  // Reset marker to canonical position ONLY when user cancels a pending move.
  // We trigger on the isPending false→ transition; if place.lat/lng changed
  // (i.e. the move was confirmed), react-leaflet already handled it via the
  // memoized `position` prop above.
  const wasPending = useRef(false);
  useEffect(() => {
    if (wasPending.current && !isPending && markerRef.current) {
      markerRef.current.setLatLng([place.lat, place.lng]);
    }
    wasPending.current = isPending;
  }, [isPending, place.lat, place.lng]);

  return (
    <Marker
      ref={markerRef}
      position={position}
      icon={icon}
      draggable={!pendingMove}
      eventHandlers={{
        click: () => select(place.id),
        dragend: (e) => {
          const m = e.target as L.Marker;
          const { lat, lng } = m.getLatLng();
          beginPendingMove(place.id, lat, lng);
        },
      }}
    >
      <Popup>
        <div className="popup">
          <div className="popup__head">
            <span className="popup__badge" style={{ background: meta.accent, color: meta.color }}>
              {meta.icon} {meta.label}
            </span>
            {place.rating ? <span className="popup__rating">{'★'.repeat(place.rating)}</span> : null}
          </div>
          <h3 className="popup__title">{place.name}</h3>
          {(place.city || place.country) && (
            <p className="popup__sub">{[place.city, place.country].filter(Boolean).join(', ')}</p>
          )}
          {place.visitedDate && <p className="popup__date">{formatDate(place.visitedDate)}</p>}
          {place.photos.length > 0 && <PhotoGallery photos={place.photos} />}
          {place.notes && <p className="popup__notes">{place.notes}</p>}
          <button className="btn btn--small btn--primary" onClick={() => openEdit(place.id)}>
            Открыть
          </button>
        </div>
      </Popup>
    </Marker>
  );
}

function RoutePolylines() {
  const routes = useStore((s) => s.routes);
  const places = useStore((s) => s.places);
  const selectedRouteId = useStore((s) => s.selectedRouteId);
  const openRouteEditor = useStore((s) => s.openRouteEditor);
  const selectRoute = useStore((s) => s.selectRoute);

  const lines = useMemo(() => {
    return routes
      .filter((r) => !r.hidden)
      .map((r) => {
        const resolved = resolveStops(r.stops, places);
        const positions = resolved.map((x) => x.coord);
        let km = 0;
        for (let i = 1; i < positions.length; i++) km += haversine(positions[i - 1], positions[i]);
        return { route: r, positions, resolved, km };
      });
  }, [routes, places]);

  return (
    <>
      {lines.map(({ route, positions, resolved, km }) => {
        if (positions.length < 2) return null;
        const isSelected = selectedRouteId === route.id;
        return (
          <Fragment key={route.id}>
            <Polyline
              positions={positions}
              pathOptions={{
                color: route.color,
                weight: isSelected ? 5 : 3,
                opacity: isSelected ? 0.95 : 0.5,
                dashArray: isSelected ? undefined : '6 8',
              }}
              eventHandlers={{ click: () => selectRoute(route.id) }}
            >
              <Popup>
                <div className="popup">
                  <h3 className="popup__title" style={{ color: route.color }}>
                    {route.name}
                  </h3>
                  <p className="popup__sub">
                    {positions.length} точек · {formatKm(km)}
                  </p>
                  {route.notes && <p className="popup__notes">{route.notes}</p>}
                  <button
                    className="btn btn--small btn--primary"
                    onClick={() => openRouteEditor(route.id)}
                  >
                    Редактировать
                  </button>
                </div>
              </Popup>
            </Polyline>
            {isSelected &&
              resolved
                .filter((r) => r.kind === 'point')
                .map((r, i) => (
                  <CircleMarker
                    key={`wp-${route.id}-${i}`}
                    center={r.coord}
                    radius={5}
                    pathOptions={{
                      color: '#fff',
                      weight: 2,
                      fillColor: route.color,
                      fillOpacity: 1,
                    }}
                  />
                ))}
          </Fragment>
        );
      })}
    </>
  );
}

function DraftPreview() {
  const drawingMode = useStore((s) => s.drawingMode);
  const draftStops = useStore((s) => s.draftStops);
  const places = useStore((s) => s.places);

  if (!drawingMode) return null;
  const resolved = resolveStops(draftStops, places);
  if (resolved.length === 0) return null;
  const positions = resolved.map((r) => r.coord);

  return (
    <>
      {positions.length >= 2 && (
        <Polyline
          positions={positions}
          pathOptions={{ color: '#818cf8', weight: 4, opacity: 0.85, dashArray: '4 6' }}
        />
      )}
      {resolved
        .filter((r) => r.kind === 'point')
        .map((r, i) => (
          <CircleMarker
            key={`draft-${i}`}
            center={r.coord}
            radius={7}
            pathOptions={{
              color: '#fff',
              weight: 2,
              fillColor: '#818cf8',
              fillOpacity: 1,
              className: 'pulse-circle',
            }}
          />
        ))}
    </>
  );
}

function MapControls() {
  const tileStyle = useStore((s) => s.tileStyle);
  const setTileStyle = useStore((s) => s.setTileStyle);
  const [open, setOpen] = useState(false);

  return (
    <div className="map-ctrl">
      <button
        className="map-ctrl__btn"
        onClick={() => setOpen((v) => !v)}
        title="Стиль карты"
        aria-label="Стиль карты"
      >
        🗺
      </button>
      {open && (
        <div className="map-ctrl__panel">
          {TILE_STYLE_LIST.map((s) => (
            <button
              key={s.key}
              className={`map-ctrl__item ${tileStyle === s.key ? 'map-ctrl__item--active' : ''}`}
              onClick={() => {
                setTileStyle(s.key);
                setOpen(false);
              }}
            >
              {s.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function MapView() {
  const allPlaces = useStore((s) => s.places);
  const filters = useStore((s) => s.filters);
  const tileStyle = useStore((s) => s.tileStyle);
  const drawingMode = useStore((s) => s.drawingMode);
  const places = useMemo(() => filterPlaces(allPlaces, filters), [allPlaces, filters]);

  const tile = TILE_STYLES[tileStyle];

  return (
    <div className={`map ${drawingMode ? 'map--drawing' : ''}`}>
      <MapContainer
        center={[30, 10]}
        zoom={2}
        minZoom={2}
        maxZoom={tile.maxZoom}
        worldCopyJump
        zoomControl={false}
        className="map__container"
        maxBounds={[
          [-85, -540],
          [85, 540],
        ]}
        maxBoundsViscosity={1}
      >
        <TileLayer key={tile.key} attribution={tile.attribution} url={tile.url} maxZoom={tile.maxZoom} />
        <FlyToHandler />
        <ResizeOnSidebarToggle />
        <MapClickHandler />
        <RoutePolylines />
        <DraftPreview />
        <MarkerClusterGroup
          chunkedLoading
          showCoverageOnHover={false}
          spiderfyOnMaxZoom
          maxClusterRadius={60}
          iconCreateFunction={clusterIconCreator}
        >
          {places.map((p) => (
            <PlaceMarker key={p.id} place={p} />
          ))}
        </MarkerClusterGroup>
      </MapContainer>

      <div className="map-overlay map-overlay--tl">
        <AddressSearch />
      </div>
      <div className="map-overlay map-overlay--tr">
        <MapControls />
      </div>
      <div className="map__hint">
        <kbd>Клик</kbd> — добавить · <kbd>Перетащить</kbd> маркер — изменить координаты
      </div>

      <MoveConfirm />
      <DrawingOverlay />
    </div>
  );
}
