import { useEffect } from 'react';
import { useStore } from '../store';

export function DrawingOverlay() {
  const drawingMode = useStore((s) => s.drawingMode);
  const draftStops = useStore((s) => s.draftStops);
  const draftBackup = useStore((s) => s.draftStopsBackup);
  const finishDrawing = useStore((s) => s.finishDrawing);
  const cancelDrawing = useStore((s) => s.cancelDrawing);
  const undoLast = useStore((s) => s.removeDraftStopAt);

  useEffect(() => {
    if (!drawingMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cancelDrawing();
      else if (e.key === 'Enter') finishDrawing();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawingMode, cancelDrawing, finishDrawing]);

  if (!drawingMode) return null;
  const added = Math.max(0, draftStops.length - (draftBackup?.length ?? 0));

  return (
    <div className="draw-overlay" role="dialog" aria-label="Режим рисования маршрута">
      <div className="draw-overlay__head">
        <span className="draw-overlay__dot" />
        <strong>Кликайте по карте</strong>
        <span className="muted">— добавляйте промежуточные точки</span>
      </div>
      <div className="draw-overlay__info">
        Точек в маршруте: <strong>{draftStops.length}</strong>
        {added > 0 && <span className="muted"> · добавлено за сессию: {added}</span>}
      </div>
      <div className="draw-overlay__actions">
        <button
          className="btn btn--ghost btn--small"
          onClick={() => undoLast(draftStops.length - 1)}
          disabled={added === 0}
        >
          ↶ Отменить точку
        </button>
        <button className="btn btn--ghost btn--small" onClick={cancelDrawing}>
          Отмена
        </button>
        <button className="btn btn--primary btn--small" onClick={finishDrawing}>
          Готово
        </button>
      </div>
    </div>
  );
}
