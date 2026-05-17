import { useMemo } from 'react';
import { useStore, filterPlaces } from '../store';
import { CATEGORIES, CATEGORY_LIST, resolveStops, type Place } from '../types';
import { formatDate, formatKm, haversine } from '../utils/format';

export function Sidebar() {
  const filters = useStore((s) => s.filters);
  const toggleCategory = useStore((s) => s.toggleCategory);
  const setSearch = useStore((s) => s.setSearch);
  const selectPlace = useStore((s) => s.selectPlace);
  const flyTo = useStore((s) => s.flyTo);
  const openEdit = useStore((s) => s.openEdit);
  const selectedId = useStore((s) => s.selectedId);
  const allPlaces = useStore((s) => s.places);
  const isOpen = useStore((s) => s.sidebarOpen);
  const setSidebarOpen = useStore((s) => s.setSidebarOpen);
  const sidebarTab = useStore((s) => s.sidebarTab);
  const setSidebarTab = useStore((s) => s.setSidebarTab);

  const routes = useStore((s) => s.routes);
  const selectedRouteId = useStore((s) => s.selectedRouteId);
  const selectRoute = useStore((s) => s.selectRoute);
  const openRouteEditor = useStore((s) => s.openRouteEditor);
  const fitBounds = useStore((s) => s.fitBounds);
  const toggleRouteVisibility = useStore((s) => s.toggleRouteVisibility);
  const setAllRoutesHidden = useStore((s) => s.setAllRoutesHidden);

  const counts = useMemo(
    () => ({
      visited: allPlaces.filter((p) => p.category === 'visited').length,
      planned: allPlaces.filter((p) => p.category === 'planned').length,
      dream: allPlaces.filter((p) => p.category === 'dream').length,
    }),
    [allPlaces],
  );

  const places = useMemo(() => filterPlaces(allPlaces, filters), [allPlaces, filters]);

  const routeStats = useMemo(() => {
    return routes.map((r) => {
      const resolved = resolveStops(r.stops, allPlaces);
      const coords = resolved.map((x) => x.coord);
      let km = 0;
      for (let i = 1; i < coords.length; i++) km += haversine(coords[i - 1], coords[i]);
      return { route: r, coords, count: resolved.length, km };
    });
  }, [routes, allPlaces]);

  const handlePlaceClick = (p: Place) => {
    selectPlace(p.id);
    flyTo(p.lat, p.lng);
    if (window.matchMedia('(max-width: 768px)').matches) setSidebarOpen(false);
  };

  const handleRouteClick = (id: string, coords: [number, number][]) => {
    selectRoute(id === selectedRouteId ? null : id);
    if (id !== selectedRouteId && coords.length) fitBounds(coords);
    if (window.matchMedia('(max-width: 768px)').matches) setSidebarOpen(false);
  };

  const close = () => setSidebarOpen(false);

  return (
    <>
      <aside className={`sidebar ${isOpen ? 'sidebar--open' : 'sidebar--closed'}`}>
        <div className="sidebar__head">
          <div className="sidebar__tabs">
            <button
              className={`sidebar__tab ${sidebarTab === 'places' ? 'sidebar__tab--active' : ''}`}
              onClick={() => setSidebarTab('places')}
            >
              Места <span className="sidebar__tab-count">{allPlaces.length}</span>
            </button>
            <button
              className={`sidebar__tab ${sidebarTab === 'routes' ? 'sidebar__tab--active' : ''}`}
              onClick={() => setSidebarTab('routes')}
            >
              Маршруты <span className="sidebar__tab-count">{routes.length}</span>
            </button>
          </div>
        </div>

        {sidebarTab === 'places' ? (
          <>
            <div className="sidebar__section">
              <label className="search">
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M10 2a8 8 0 105.3 14L20 20.7 21.4 19.3 16.7 14.7A8 8 0 0010 2zm0 2a6 6 0 110 12 6 6 0 010-12z"
                  />
                </svg>
                <input
                  type="search"
                  value={filters.search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Поиск по названию, стране, тегам…"
                />
              </label>
            </div>

            <div className="sidebar__section">
              <div className="filter-row">
                {CATEGORY_LIST.map((c) => {
                  const active = filters.categories.includes(c.key);
                  return (
                    <button
                      key={c.key}
                      type="button"
                      className={`chip ${active ? 'chip--active' : ''}`}
                      onClick={() => toggleCategory(c.key)}
                      style={{
                        ['--chip-color' as string]: c.color,
                        ['--chip-bg' as string]: c.accent,
                      }}
                    >
                      <span className="chip__dot" />
                      <span>{c.label}</span>
                      <span className="chip__count">{counts[c.key]}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="sidebar__list">
              {places.length === 0 ? (
                <div className="empty">
                  <div className="empty__icon">🌍</div>
                  <p className="empty__title">Пока пусто</p>
                  <p className="empty__sub">
                    Кликните по карте, чтобы отметить первое место, или измените фильтры выше.
                  </p>
                </div>
              ) : (
                places.map((p) => {
                  const meta = CATEGORIES[p.category];
                  return (
                    <div
                      key={p.id}
                      className={`card ${selectedId === p.id ? 'card--selected' : ''}`}
                      onClick={() => handlePlaceClick(p)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handlePlaceClick(p);
                      }}
                    >
                      <div className="card__bar" style={{ background: meta.color }} />
                      {p.photos[0] && (
                        <div
                          className="card__cover"
                          style={{ backgroundImage: `url("${p.photos[0]}")` }}
                          aria-hidden="true"
                        />
                      )}
                      <div className="card__body">
                        <div className="card__head">
                          <span
                            className="card__icon"
                            style={{ color: meta.color, background: meta.accent }}
                          >
                            {meta.icon}
                          </span>
                          <span className="card__name">{p.name}</span>
                        </div>
                        <div className="card__meta">
                          {(p.city || p.country) && (
                            <span>{[p.city, p.country].filter(Boolean).join(', ')}</span>
                          )}
                          {p.visitedDate && <span>· {formatDate(p.visitedDate)}</span>}
                        </div>
                        {p.rating ? (
                          <div className="card__rating">
                            {'★'.repeat(p.rating)}
                            {'☆'.repeat(5 - p.rating)}
                          </div>
                        ) : null}
                        {p.tags && p.tags.length > 0 && (
                          <div className="card__tags">
                            {p.tags.slice(0, 4).map((t) => (
                              <span key={t} className="tag">
                                #{t}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        className="card__edit"
                        aria-label="Редактировать"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEdit(p.id);
                        }}
                      >
                        ✎
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </>
        ) : (
          <>
            <div className="sidebar__section sidebar__section--row">
              <button
                className="btn btn--primary sidebar__add"
                onClick={() => openRouteEditor(null)}
              >
                + Новый маршрут
              </button>
              {routes.length > 1 &&
                (() => {
                  const anyVisible = routes.some((r) => !r.hidden);
                  return (
                    <button
                      type="button"
                      className="btn btn--ghost btn--small sidebar__bulk"
                      onClick={() => setAllRoutesHidden(anyVisible)}
                      title={anyVisible ? 'Скрыть все маршруты на карте' : 'Показать все маршруты'}
                    >
                      {anyVisible ? 'Скрыть все' : 'Показать все'}
                    </button>
                  );
                })()}
            </div>
            <div className="sidebar__list">
              {routeStats.length === 0 ? (
                <div className="empty">
                  <div className="empty__icon">🧭</div>
                  <p className="empty__title">Маршрутов ещё нет</p>
                  <p className="empty__sub">
                    Создайте маршрут — соединит точки линиями и посчитает километраж.
                  </p>
                </div>
              ) : (
                routeStats.map(({ route, coords, count, km }) => (
                  <div
                    key={route.id}
                    className={`route-card ${selectedRouteId === route.id ? 'route-card--selected' : ''} ${route.hidden ? 'route-card--hidden' : ''}`}
                    onClick={() => !route.hidden && handleRouteClick(route.id, coords)}
                    role="button"
                    tabIndex={0}
                  >
                    <span className="route-card__bar" style={{ background: route.color }} />
                    <div className="route-card__body">
                      <span className="route-card__name">{route.name}</span>
                      <span className="route-card__meta">
                        {count} точек · {formatKm(km)}
                        {route.hidden && <span className="route-card__hidden-tag"> · скрыт</span>}
                      </span>
                      {route.notes && <span className="route-card__notes">{route.notes}</span>}
                    </div>
                    <div className="route-card__ctrl">
                      <button
                        type="button"
                        className={`card__edit ${route.hidden ? 'card__edit--off' : ''}`}
                        aria-label={route.hidden ? 'Показать на карте' : 'Скрыть с карты'}
                        title={route.hidden ? 'Показать на карте' : 'Скрыть с карты'}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleRouteVisibility(route.id);
                        }}
                      >
                        {route.hidden ? (
                          <svg viewBox="0 0 24 24" width="16" height="16">
                            <path
                              fill="currentColor"
                              d="M2 5.3L3.3 4l16.7 16.7-1.3 1.3-3-3a11 11 0 01-3.7.7C5 19.7 1 12.7 1 12.7s1.5-2.6 4.3-4.8L2 5.3zm10 4.7a2.7 2.7 0 012.7 2.7c0 .4-.1.7-.2 1l-3.5-3.5c.3-.1.6-.2 1-.2zM12 6.3c-1 0-1.9.2-2.8.4l1.7 1.6c.4-.1.7-.2 1.1-.2a4.7 4.7 0 014.7 4.7c0 .4-.1.8-.2 1.1l2.7 2.7c1.5-1.6 2.4-3.4 2.8-4.3-.3-.8-3.4-7-9-7zm0 11.4l-1.7-1.7a4.7 4.7 0 01-3.7-4.7c0-.6.1-1.1.3-1.6l-2.3-2.2c-1.7 1.4-2.8 3-3.3 3.9.6 1.2 3.6 6.3 8.7 6.3z"
                            />
                          </svg>
                        ) : (
                          <svg viewBox="0 0 24 24" width="16" height="16">
                            <path
                              fill="currentColor"
                              d="M12 5.3C5 5.3 1 12.7 1 12.7s4 7.3 11 7.3 11-7.3 11-7.3-4-7.3-11-7.3zm0 12.4a5 5 0 110-10 5 5 0 010 10zm0-8a3 3 0 100 6 3 3 0 000-6z"
                            />
                          </svg>
                        )}
                      </button>
                      <button
                        type="button"
                        className="card__edit"
                        aria-label="Редактировать"
                        onClick={(e) => {
                          e.stopPropagation();
                          openRouteEditor(route.id);
                        }}
                      >
                        ✎
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </>
        )}
      </aside>
      {isOpen && <div className="backdrop" onClick={close} aria-hidden="true" />}
    </>
  );
}
