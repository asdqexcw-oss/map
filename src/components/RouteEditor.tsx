import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../store';
import { ROUTE_COLORS, resolveStops } from '../types';
import { formatCoord, formatKm, haversine } from '../utils/format';

interface Props {
  routeId: string | null;
}

export function RouteEditor({ routeId }: Props) {
  const places = useStore((s) => s.places);
  const routes = useStore((s) => s.routes);
  const addRoute = useStore((s) => s.addRoute);
  const updateRoute = useStore((s) => s.updateRoute);
  const removeRoute = useStore((s) => s.removeRoute);
  const closeModal = useStore((s) => s.closeModal);
  const fitBounds = useStore((s) => s.fitBounds);
  const selectRoute = useStore((s) => s.selectRoute);

  const draftStops = useStore((s) => s.draftStops);
  const setDraftStops = useStore((s) => s.setDraftStops);
  const appendDraftPlace = useStore((s) => s.appendDraftPlace);
  const removeDraftStopAt = useStore((s) => s.removeDraftStopAt);
  const moveDraftStop = useStore((s) => s.moveDraftStop);
  const beginDrawing = useStore((s) => s.beginDrawing);
  const drawingMode = useStore((s) => s.drawingMode);

  const route = useMemo(() => routes.find((r) => r.id === routeId) ?? null, [routes, routeId]);

  const [name, setName] = useState('');
  const [color, setColor] = useState<string>(ROUTE_COLORS[0]);
  const [notes, setNotes] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [addPickerOpen, setAddPickerOpen] = useState(false);
  const [initDone, setInitDone] = useState(false);

  useEffect(() => {
    if (route) {
      setName(route.name);
      setColor(route.color);
      setNotes(route.notes ?? '');
      setDraftStops(route.stops);
    } else {
      setName('');
      setColor(ROUTE_COLORS[routes.length % ROUTE_COLORS.length]);
      setNotes('');
      setDraftStops([]);
    }
    setConfirmDelete(false);
    setAddPickerOpen(false);
    setInitDone(true);
  }, [route, routes.length, setDraftStops]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !drawingMode) closeModal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [closeModal, drawingMode]);

  const resolved = useMemo(() => resolveStops(draftStops, places), [draftStops, places]);

  const distance = useMemo(() => {
    let total = 0;
    for (let i = 1; i < resolved.length; i++) {
      total += haversine(resolved[i - 1].coord, resolved[i].coord);
    }
    return total;
  }, [resolved]);

  const usedPlaceIds = useMemo(() => {
    const ids = new Set<string>();
    for (const s of draftStops) if (s.type === 'place') ids.add(s.placeId);
    return ids;
  }, [draftStops]);
  const available = useMemo(() => places.filter((p) => !usedPlaceIds.has(p.id)), [places, usedPlaceIds]);

  const previewOnMap = () => {
    if (!resolved.length) return;
    fitBounds(resolved.map((r) => r.coord));
  };

  const startDrawing = () => {
    beginDrawing();
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const payload = {
      name: name.trim(),
      color,
      notes: notes.trim(),
      stops: draftStops,
    };
    let id = route?.id;
    if (route) {
      updateRoute(route.id, payload);
    } else {
      id = addRoute(payload);
    }
    if (id) selectRoute(id);
    if (resolved.length) fitBounds(resolved.map((r) => r.coord));
    closeModal();
  };

  const onDelete = () => {
    if (!route) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    removeRoute(route.id);
    closeModal();
  };

  if (!initDone) return null;

  return (
    <div
      className={`modal ${drawingMode ? 'modal--hidden' : ''}`}
      role="dialog"
      aria-modal="true"
      onClick={() => !drawingMode && closeModal()}
    >
      <div className="modal__panel" onClick={(e) => e.stopPropagation()}>
        <header className="modal__header">
          <h2>{route ? 'Маршрут' : 'Новый маршрут'}</h2>
          <button className="icon-btn" onClick={closeModal} aria-label="Закрыть">
            ✕
          </button>
        </header>

        <form className="modal__form" onSubmit={submit}>
          <div className="field">
            <label>Название *</label>
            <input
              autoFocus
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Например, Скандинавия лето 2025"
            />
          </div>

          <div className="field">
            <label>Цвет</label>
            <div className="color-row">
              {ROUTE_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`color-dot ${color === c ? 'color-dot--active' : ''}`}
                  style={{ background: c }}
                  onClick={() => setColor(c)}
                  aria-label={c}
                />
              ))}
            </div>
          </div>

          <div className="field">
            <label>
              Точки маршрута ({resolved.length}) — {formatKm(distance)}
            </label>
            {resolved.length === 0 ? (
              <p className="muted">Добавьте хотя бы одно место или точку.</p>
            ) : (
              <ol className="waypoints">
                {resolved.map((r, idx) => (
                  <li key={idx} className={r.kind === 'point' ? 'waypoints__item--point' : ''}>
                    <span className="waypoints__num">{idx + 1}</span>
                    <span className="waypoints__name">
                      {r.kind === 'point' && <span className="waypoints__chip">точка</span>}
                      {r.label}
                    </span>
                    <span className="waypoints__sub">
                      {r.kind === 'place'
                        ? (() => {
                            const p = places.find((x) => x.id === r.placeId);
                            return p ? [p.city, p.country].filter(Boolean).join(', ') : '';
                          })()
                        : `${formatCoord(r.coord[0], 'lat')}, ${formatCoord(r.coord[1], 'lng')}`}
                    </span>
                    <span className="waypoints__ctrl">
                      <button
                        type="button"
                        className="icon-btn icon-btn--sm"
                        onClick={() => moveDraftStop(idx, -1)}
                        disabled={idx === 0}
                        aria-label="Выше"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        className="icon-btn icon-btn--sm"
                        onClick={() => moveDraftStop(idx, 1)}
                        disabled={idx === resolved.length - 1}
                        aria-label="Ниже"
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        className="icon-btn icon-btn--sm"
                        onClick={() => removeDraftStopAt(idx)}
                        aria-label="Убрать"
                      >
                        ✕
                      </button>
                    </span>
                  </li>
                ))}
              </ol>
            )}

            <div className="waypoints__actions">
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => setAddPickerOpen((v) => !v)}
                disabled={available.length === 0}
              >
                {addPickerOpen ? 'Скрыть выбор' : '+ Из мест'}
              </button>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={startDrawing}
                title="Кликайте по карте, чтобы добавить промежуточные точки"
              >
                ✎ На карте
              </button>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={previewOnMap}
                disabled={resolved.length === 0}
              >
                Показать
              </button>
            </div>

            {addPickerOpen && (
              <div className="picker">
                {available.length === 0 ? (
                  <p className="muted" style={{ padding: '12px 14px' }}>
                    Все места уже добавлены.
                  </p>
                ) : (
                  available.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className="picker__item"
                      onClick={() => {
                        appendDraftPlace(p.id);
                        setAddPickerOpen(false);
                      }}
                    >
                      <span>{p.name}</span>
                      <span className="muted">
                        {[p.city, p.country].filter(Boolean).join(', ')}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          <div className="field">
            <label>Заметки</label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="План на поездку, ссылки на отели и т.п."
            />
          </div>

          <footer className="modal__footer">
            {route && (
              <button
                type="button"
                className={`btn btn--danger ${confirmDelete ? 'btn--danger-confirm' : ''}`}
                onClick={onDelete}
              >
                {confirmDelete ? 'Точно удалить?' : 'Удалить маршрут'}
              </button>
            )}
            <div className="modal__footer-spacer" />
            <button type="button" className="btn btn--ghost" onClick={closeModal}>
              Отмена
            </button>
            <button type="submit" className="btn btn--primary">
              {route ? 'Сохранить' : 'Создать'}
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
