import { useEffect } from 'react';
import { useStore } from '../store';
import { formatCoord } from '../utils/format';

export function MoveConfirm() {
  const pendingMove = useStore((s) => s.pendingMove);
  const confirm = useStore((s) => s.confirmPendingMove);
  const cancel = useStore((s) => s.cancelPendingMove);
  const places = useStore((s) => s.places);

  useEffect(() => {
    if (!pendingMove) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cancel();
      else if (e.key === 'Enter') confirm();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pendingMove, cancel, confirm]);

  if (!pendingMove) return null;
  const place = places.find((p) => p.id === pendingMove.placeId);
  if (!place) return null;

  return (
    <div className="move-confirm" role="dialog" aria-label="Подтверждение перемещения">
      <div className="move-confirm__info">
        <strong>{place.name}</strong>
        <span className="move-confirm__coords">
          {formatCoord(pendingMove.newLat, 'lat')}, {formatCoord(pendingMove.newLng, 'lng')}
        </span>
      </div>
      <div className="move-confirm__actions">
        <button className="btn btn--ghost btn--small" onClick={cancel}>
          Отменить
        </button>
        <button className="btn btn--primary btn--small" onClick={confirm}>
          Сохранить
        </button>
      </div>
    </div>
  );
}
