import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store';
import { searchAddress, type AddressHit } from '../utils/format';

export function AddressSearch() {
  const flyTo = useStore((s) => s.flyTo);
  const openCreate = useStore((s) => s.openCreate);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<AddressHit[]>([]);
  const [loading, setLoading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!query.trim()) {
      setHits([]);
      return;
    }
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    setLoading(true);
    const t = window.setTimeout(() => {
      searchAddress(query, ac.signal)
        .then((res) => {
          if (!ac.signal.aborted) setHits(res);
        })
        .catch(() => {
          if (!ac.signal.aborted) setHits([]);
        })
        .finally(() => {
          if (!ac.signal.aborted) setLoading(false);
        });
    }, 350);
    return () => {
      window.clearTimeout(t);
      ac.abort();
    };
  }, [query]);

  const onPick = (h: AddressHit) => {
    flyTo(h.lat, h.lng, 14);
    setOpen(false);
    setQuery('');
    setHits([]);
  };

  const onAddHere = (h: AddressHit) => {
    flyTo(h.lat, h.lng, 14);
    openCreate(h.lat, h.lng);
    setOpen(false);
    setQuery('');
    setHits([]);
  };

  return (
    <div className={`address ${open ? 'address--open' : ''}`}>
      {!open ? (
        <button
          className="address__toggle"
          onClick={() => setOpen(true)}
          title="Поиск по адресу"
          aria-label="Поиск по адресу"
        >
          <svg viewBox="0 0 24 24" width="18" height="18">
            <path
              fill="currentColor"
              d="M10 2a8 8 0 105.3 14L20 20.7 21.4 19.3 16.7 14.7A8 8 0 0010 2zm0 2a6 6 0 110 12 6 6 0 010-12z"
            />
          </svg>
          <span>Найти адрес…</span>
        </button>
      ) : (
        <>
          <div className="address__bar">
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
              <path
                fill="currentColor"
                d="M10 2a8 8 0 105.3 14L20 20.7 21.4 19.3 16.7 14.7A8 8 0 0010 2zm0 2a6 6 0 110 12 6 6 0 010-12z"
              />
            </svg>
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Город, улица, дом…"
              type="search"
            />
            <button
              className="icon-btn icon-btn--sm"
              onClick={() => {
                setOpen(false);
                setQuery('');
                setHits([]);
              }}
              aria-label="Закрыть"
            >
              ✕
            </button>
          </div>
          {(loading || hits.length > 0) && (
            <div className="address__results">
              {loading && <div className="address__hint">Ищу…</div>}
              {!loading && hits.length === 0 && query && (
                <div className="address__hint">Ничего не найдено</div>
              )}
              {hits.map((h) => (
                <div key={h.id} className="address__item">
                  <button className="address__item-main" onClick={() => onPick(h)} title={h.label}>
                    <span className="address__label">{h.label}</span>
                  </button>
                  <button
                    className="btn btn--small"
                    onClick={() => onAddHere(h)}
                    title="Добавить место здесь"
                  >
                    + Добавить
                  </button>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
