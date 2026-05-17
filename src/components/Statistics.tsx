import { useMemo, useState } from 'react';
import { useStore } from '../store';
import { CATEGORIES, CATEGORY_LIST, type Category, type Place, resolveStops } from '../types';
import { formatDate, formatKm, haversine } from '../utils/format';

type DetailKey =
  | 'visited'
  | 'planned'
  | 'dream'
  | 'countries'
  | 'rating'
  | 'photos'
  | 'routes';

export function Statistics() {
  const places = useStore((s) => s.places);
  const routes = useStore((s) => s.routes);
  const flyTo = useStore((s) => s.flyTo);
  const setView = useStore((s) => s.setView);
  const selectPlace = useStore((s) => s.selectPlace);
  const selectRoute = useStore((s) => s.selectRoute);
  const openRouteEditor = useStore((s) => s.openRouteEditor);
  const fitBounds = useStore((s) => s.fitBounds);

  const [detail, setDetail] = useState<DetailKey | null>(null);
  const [showAllCountries, setShowAllCountries] = useState(false);

  const stats = useMemo(() => {
    const counts = { visited: 0, planned: 0, dream: 0 };
    const countries = new Map<string, number>();
    const cities = new Set<string>();
    let photoCount = 0;
    const visited = places.filter((p) => p.category === 'visited');
    for (const p of places) {
      counts[p.category]++;
      const c = (p.country ?? '').trim();
      if (c) countries.set(c, (countries.get(c) ?? 0) + 1);
      const city = (p.city ?? '').trim();
      if (city) cities.add(`${city}|${c}`);
      photoCount += p.photos?.length ?? 0;
    }
    const sortedCountries = [...countries.entries()].sort((a, b) => b[1] - a[1]);
    const ratedVisited = visited.filter((p) => (p.rating ?? 0) > 0);
    const avgRating =
      ratedVisited.length === 0
        ? 0
        : ratedVisited.reduce((s, p) => s + (p.rating ?? 0), 0) / ratedVisited.length;

    const yearMap = new Map<string, number>();
    for (const p of visited) {
      if (!p.visitedDate) continue;
      const year = p.visitedDate.slice(0, 4);
      yearMap.set(year, (yearMap.get(year) ?? 0) + 1);
    }
    const years = [...yearMap.entries()].sort((a, b) => a[0].localeCompare(b[0]));

    const recent = [...visited]
      .filter((p) => p.visitedDate)
      .sort((a, b) => (b.visitedDate ?? '').localeCompare(a.visitedDate ?? ''))
      .slice(0, 5);

    const routesWithKm = routes.map((r) => {
      const resolved = resolveStops(r.stops, places);
      let km = 0;
      for (let i = 1; i < resolved.length; i++) {
        km += haversine(resolved[i - 1].coord, resolved[i].coord);
      }
      return { route: r, count: resolved.length, km, coords: resolved.map((x) => x.coord) };
    });
    const totalRouteKm = routesWithKm.reduce((s, x) => s + x.km, 0);

    return {
      counts,
      sortedCountries,
      cityCount: cities.size,
      photoCount,
      avgRating,
      ratedVisited,
      years,
      recent,
      routesWithKm,
      totalRouteKm,
    };
  }, [places, routes]);

  const total = places.length;
  const maxYear = Math.max(1, ...stats.years.map(([, n]) => n));
  const visibleCountries = showAllCountries
    ? stats.sortedCountries
    : stats.sortedCountries.slice(0, 6);
  const maxCountry = stats.sortedCountries[0]?.[1] ?? 1;

  const goToPlace = (id: string) => {
    const p = places.find((x) => x.id === id);
    if (!p) return;
    selectPlace(p.id);
    flyTo(p.lat, p.lng);
    setView('map');
  };

  const goToRoute = (id: string, coords: [number, number][]) => {
    selectRoute(id);
    if (coords.length) fitBounds(coords);
    setView('map');
  };

  const toggleDetail = (key: DetailKey) => setDetail((d) => (d === key ? null : key));

  const placesByCategory = (cat: Category) =>
    places
      .filter((p) => p.category === cat)
      .sort((a, b) => (b.visitedDate ?? '').localeCompare(a.visitedDate ?? ''));

  const flyToCountry = (country: string) => {
    const target = places.find((p) => p.country === country);
    if (target) {
      selectPlace(target.id);
      flyTo(target.lat, target.lng, 5);
      setView('map');
    }
  };

  const detailTitle = (k: DetailKey): string => {
    switch (k) {
      case 'visited':
        return `Посещённые места (${stats.counts.visited})`;
      case 'planned':
        return `Запланированные (${stats.counts.planned})`;
      case 'dream':
        return `Мечты (${stats.counts.dream})`;
      case 'countries':
        return `Все страны (${stats.sortedCountries.length})`;
      case 'rating':
        return `Оценённые места (${stats.ratedVisited.length})`;
      case 'photos':
        return `Фото в коллекции (${stats.photoCount})`;
      case 'routes':
        return `Маршруты (${routes.length})`;
    }
  };

  return (
    <div className="stats">
      <div className="stats__head">
        <h2>Ваша статистика путешествий</h2>
        <p>Сводка по {total} {pluralPlaces(total)} в коллекции. Кликните любую карточку для подробностей.</p>
      </div>

      <div className="stats__grid">
        {CATEGORY_LIST.map((c) => (
          <button
            key={c.key}
            className={`stat-card ${detail === c.key ? 'stat-card--active' : ''}`}
            style={{ ['--c' as string]: c.color, ['--bg' as string]: c.accent }}
            onClick={() => toggleDetail(c.key)}
          >
            <div className="stat-card__icon">{c.icon}</div>
            <div className="stat-card__value">{stats.counts[c.key]}</div>
            <div className="stat-card__label">{c.label}</div>
          </button>
        ))}
        <button
          className={`stat-card stat-card--accent ${detail === 'countries' ? 'stat-card--active' : ''}`}
          onClick={() => toggleDetail('countries')}
        >
          <div className="stat-card__icon">🌎</div>
          <div className="stat-card__value">{stats.sortedCountries.length}</div>
          <div className="stat-card__label">стран · {stats.cityCount} городов</div>
        </button>
        <button
          className={`stat-card stat-card--accent ${detail === 'rating' ? 'stat-card--active' : ''}`}
          onClick={() => toggleDetail('rating')}
        >
          <div className="stat-card__icon">★</div>
          <div className="stat-card__value">{stats.avgRating ? stats.avgRating.toFixed(1) : '—'}</div>
          <div className="stat-card__label">средняя оценка</div>
        </button>
        <button
          className={`stat-card stat-card--accent ${detail === 'photos' ? 'stat-card--active' : ''}`}
          onClick={() => toggleDetail('photos')}
        >
          <div className="stat-card__icon">📷</div>
          <div className="stat-card__value">{stats.photoCount}</div>
          <div className="stat-card__label">фотографий</div>
        </button>
        <button
          className={`stat-card stat-card--accent ${detail === 'routes' ? 'stat-card--active' : ''}`}
          onClick={() => toggleDetail('routes')}
        >
          <div className="stat-card__icon">🧭</div>
          <div className="stat-card__value">{routes.length}</div>
          <div className="stat-card__label">
            маршрутов{routes.length > 0 ? ` · ${formatKm(stats.totalRouteKm)}` : ''}
          </div>
        </button>
      </div>

      {detail && (
        <section className="panel stats-detail">
          <header className="stats-detail__head">
            <h3>{detailTitle(detail)}</h3>
            <button
              className="icon-btn icon-btn--sm"
              onClick={() => setDetail(null)}
              aria-label="Закрыть"
            >
              ✕
            </button>
          </header>

          {(detail === 'visited' || detail === 'planned' || detail === 'dream') && (
            <PlaceList items={placesByCategory(detail)} onClick={goToPlace} />
          )}

          {detail === 'rating' && (
            <PlaceList
              items={[...stats.ratedVisited].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))}
              onClick={goToPlace}
              showRating
            />
          )}

          {detail === 'photos' && (
            <PlaceList
              items={places.filter((p) => p.photos?.length).sort((a, b) => b.photos.length - a.photos.length)}
              onClick={goToPlace}
              showPhotoCount
            />
          )}

          {detail === 'countries' && (
            <ul className="country-list">
              {stats.sortedCountries.map(([c, n]) => (
                <li key={c}>
                  <button onClick={() => flyToCountry(c)}>
                    <span className="country-list__name">{c}</span>
                    <span className="muted">
                      {n} {pluralPoints(n)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {detail === 'routes' && (
            <ul className="route-list">
              {stats.routesWithKm.length === 0 ? (
                <p className="muted">Маршрутов ещё нет. Создайте первый на вкладке «Маршруты».</p>
              ) : (
                stats.routesWithKm.map(({ route, count, km, coords }) => (
                  <li key={route.id} className="route-list__item">
                    <button
                      className="route-list__main"
                      onClick={() => goToRoute(route.id, coords)}
                    >
                      <span
                        className="route-list__dot"
                        style={{ background: route.color }}
                        aria-hidden="true"
                      />
                      <span className="route-list__name">{route.name}</span>
                      <span className="muted">
                        {count} точек · {formatKm(km)}
                      </span>
                    </button>
                    <button
                      className="icon-btn icon-btn--sm"
                      onClick={() => openRouteEditor(route.id)}
                      aria-label="Редактировать"
                    >
                      ✎
                    </button>
                  </li>
                ))
              )}
            </ul>
          )}
        </section>
      )}

      <div className="stats__row">
        <section className="panel">
          <div className="panel__head">
            <h3>Топ стран</h3>
            {stats.sortedCountries.length > 6 && (
              <button
                className="btn btn--ghost btn--small"
                onClick={() => setShowAllCountries((v) => !v)}
              >
                {showAllCountries ? 'Свернуть' : `Показать все (${stats.sortedCountries.length})`}
              </button>
            )}
          </div>
          {stats.sortedCountries.length === 0 ? (
            <p className="muted">Добавьте страну при создании места, чтобы увидеть распределение.</p>
          ) : (
            <ul className="bars">
              {visibleCountries.map(([country, n]) => (
                <li key={country}>
                  <button
                    className="bars__row"
                    onClick={() => flyToCountry(country)}
                    title={`Перейти к местам в стране «${country}»`}
                  >
                    <div className="bars__head">
                      <span>{country}</span>
                      <span className="muted">{n}</span>
                    </div>
                    <div className="bars__track">
                      <div
                        className="bars__fill"
                        style={{ width: `${(n / maxCountry) * 100}%` }}
                      />
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <h3>По годам</h3>
          {stats.years.length === 0 ? (
            <p className="muted">Укажите дату посещения — и здесь появится временной график.</p>
          ) : (
            <div className="chart">
              {stats.years.map(([year, n]) => (
                <div key={year} className="chart__col">
                  <div
                    className="chart__bar"
                    style={{ height: `${(n / maxYear) * 100}%` }}
                    title={`${year}: ${n}`}
                  >
                    <span className="chart__num">{n}</span>
                  </div>
                  <div className="chart__year">{year}</div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="panel">
        <h3>Последние поездки</h3>
        {stats.recent.length === 0 ? (
          <p className="muted">Заполните дату посещения, чтобы увидеть последние поездки.</p>
        ) : (
          <ul className="recent">
            {stats.recent.map((p) => {
              const meta = CATEGORIES[p.category];
              return (
                <li key={p.id}>
                  <button onClick={() => goToPlace(p.id)}>
                    <span className="recent__icon" style={{ color: meta.color, background: meta.accent }}>
                      {meta.icon}
                    </span>
                    <span className="recent__name">{p.name}</span>
                    <span className="recent__sub">
                      {[p.city, p.country].filter(Boolean).join(', ') || '—'}
                    </span>
                    <span className="recent__date">{formatDate(p.visitedDate)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function PlaceList({
  items,
  onClick,
  showRating,
  showPhotoCount,
}: {
  items: Place[];
  onClick: (id: string) => void;
  showRating?: boolean;
  showPhotoCount?: boolean;
}) {
  if (items.length === 0) return <p className="muted">Ничего нет.</p>;
  return (
    <ul className="detail-list">
      {items.map((p) => {
        const meta = CATEGORIES[p.category];
        return (
          <li key={p.id}>
            <button onClick={() => onClick(p.id)}>
              <span className="detail-list__icon" style={{ color: meta.color, background: meta.accent }}>
                {meta.icon}
              </span>
              <span className="detail-list__name">{p.name}</span>
              <span className="detail-list__sub">
                {[p.city, p.country].filter(Boolean).join(', ') || '—'}
              </span>
              <span className="detail-list__aux">
                {showRating && p.rating ? `★ ${p.rating}` : null}
                {showPhotoCount && p.photos?.length ? `📷 ${p.photos.length}` : null}
                {!showRating && !showPhotoCount && p.visitedDate ? formatDate(p.visitedDate) : null}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function pluralPlaces(n: number): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return 'месте';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return 'местах';
  return 'местах';
}

function pluralPoints(n: number): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return 'место';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return 'места';
  return 'мест';
}
