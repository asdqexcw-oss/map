import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore, type ModalState } from '../store';
import { CATEGORY_LIST, type Category } from '../types';
import { formatCoord, reverseGeocode, fileToCompressedDataUrl } from '../utils/format';

interface Props {
  modal: Extract<ModalState, { kind: 'create' } | { kind: 'edit' }>;
}

interface FormState {
  name: string;
  category: Category;
  country: string;
  city: string;
  visitedDate: string;
  rating: number;
  notes: string;
  photos: string[];
  photoUrlInput: string;
  tagsInput: string;
}

const emptyForm: FormState = {
  name: '',
  category: 'planned',
  country: '',
  city: '',
  visitedDate: '',
  rating: 0,
  notes: '',
  photos: [],
  photoUrlInput: '',
  tagsInput: '',
};

export function PlaceModal({ modal }: Props) {
  const places = useStore((s) => s.places);
  const addPlace = useStore((s) => s.addPlace);
  const updatePlace = useStore((s) => s.updatePlace);
  const removePlace = useStore((s) => s.removePlace);
  const closeModal = useStore((s) => s.closeModal);
  const flyTo = useStore((s) => s.flyTo);
  const pushToast = useStore((s) => s.pushToast);

  const editing = useMemo(
    () => (modal.kind === 'edit' ? places.find((p) => p.id === modal.id) ?? null : null),
    [modal, places],
  );

  const [form, setForm] = useState<FormState>(emptyForm);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [geocoding, setGeocoding] = useState(false);
  const [photoLoading, setPhotoLoading] = useState(false);
  const photoInput = useRef<HTMLInputElement>(null);

  const lat = modal.kind === 'create' ? modal.lat : editing?.lat ?? 0;
  const lng = modal.kind === 'create' ? modal.lng : editing?.lng ?? 0;

  useEffect(() => {
    if (editing) {
      setForm({
        name: editing.name,
        category: editing.category,
        country: editing.country ?? '',
        city: editing.city ?? '',
        visitedDate: editing.visitedDate ?? '',
        rating: editing.rating ?? 0,
        notes: editing.notes ?? '',
        photos: editing.photos ?? [],
        photoUrlInput: '',
        tagsInput: (editing.tags ?? []).join(', '),
      });
    } else {
      setForm({ ...emptyForm, category: 'planned' });
    }
    setConfirmDelete(false);
  }, [editing, modal.kind]);

  useEffect(() => {
    if (modal.kind !== 'create') return;
    let cancelled = false;
    setGeocoding(true);
    reverseGeocode(modal.lat, modal.lng)
      .then((loc) => {
        if (cancelled) return;
        setForm((f) => ({
          ...f,
          country: f.country || loc.country || '',
          city: f.city || loc.city || '',
        }));
      })
      .finally(() => !cancelled && setGeocoding(false));
    return () => {
      cancelled = true;
    };
  }, [modal]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeModal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [closeModal]);

  const onPickPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    if (!files.length) return;
    setPhotoLoading(true);
    try {
      const dataUrls: string[] = [];
      for (const file of files) {
        if (!file.type.startsWith('image/')) continue;
        if (file.size > 10 * 1024 * 1024) {
          pushToast({ kind: 'error', message: `${file.name}: больше 10 МБ — пропущено` });
          continue;
        }
        const dataUrl = await fileToCompressedDataUrl(file, 1280, 0.82);
        dataUrls.push(dataUrl);
      }
      if (dataUrls.length) {
        setForm((f) => ({ ...f, photos: [...f.photos, ...dataUrls] }));
      }
    } catch (err) {
      pushToast({
        kind: 'error',
        message: `Не удалось обработать фото: ${err instanceof Error ? err.message : err}`,
      });
    } finally {
      setPhotoLoading(false);
    }
  };

  const addPhotoFromUrl = () => {
    const url = form.photoUrlInput.trim();
    if (!url) return;
    setForm((f) => ({ ...f, photos: [...f.photos, url], photoUrlInput: '' }));
  };

  const removePhotoAt = (idx: number) =>
    setForm((f) => ({ ...f, photos: f.photos.filter((_, i) => i !== idx) }));

  const movePhoto = (idx: number, dir: -1 | 1) =>
    setForm((f) => {
      const next = [...f.photos];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return f;
      [next[idx], next[target]] = [next[target], next[idx]];
      return { ...f, photos: next };
    });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const tags = form.tagsInput
      .split(',')
      .map((t) => t.trim().replace(/^#/, ''))
      .filter(Boolean);
    const payload = {
      name: form.name.trim(),
      category: form.category,
      country: form.country.trim(),
      city: form.city.trim(),
      visitedDate: form.visitedDate,
      rating: form.rating,
      notes: form.notes.trim(),
      photos: form.photos,
      tags,
    };
    if (modal.kind === 'create') {
      addPlace({ ...payload, lat: modal.lat, lng: modal.lng });
      flyTo(modal.lat, modal.lng);
      pushToast({ kind: 'success', message: `Добавлено: ${payload.name}` });
    } else {
      updatePlace(modal.id, payload);
    }
    closeModal();
  };

  const onDelete = () => {
    if (modal.kind !== 'edit') return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    removePlace(modal.id);
    pushToast({ kind: 'info', message: 'Место удалено' });
    closeModal();
  };

  return (
    <div className="modal" role="dialog" aria-modal="true" onClick={closeModal}>
      <div className="modal__panel" onClick={(e) => e.stopPropagation()}>
        <header className="modal__header">
          <h2>{modal.kind === 'create' ? 'Новое место' : 'Редактирование'}</h2>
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
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Например, Колизей"
            />
          </div>

          <div className="field">
            <label>Категория</label>
            <div className="cat-picker">
              {CATEGORY_LIST.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  className={`cat-option ${form.category === c.key ? 'cat-option--active' : ''}`}
                  onClick={() => setForm({ ...form, category: c.key })}
                  style={{ ['--c' as string]: c.color, ['--bg' as string]: c.accent }}
                >
                  <span className="cat-option__icon">{c.icon}</span>
                  <span>{c.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid-2">
            <div className="field">
              <label>
                Страна {geocoding && <span className="hint">(определяю…)</span>}
              </label>
              <input
                value={form.country}
                onChange={(e) => setForm({ ...form, country: e.target.value })}
                placeholder="Италия"
              />
            </div>
            <div className="field">
              <label>Город</label>
              <input
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                placeholder="Рим"
              />
            </div>
          </div>

          <div className="grid-2">
            <div className="field">
              <label>Дата</label>
              <input
                type="date"
                value={form.visitedDate}
                onChange={(e) => setForm({ ...form, visitedDate: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Оценка</label>
              <div className="stars">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={`star ${form.rating >= n ? 'star--on' : ''}`}
                    onClick={() => setForm({ ...form, rating: form.rating === n ? 0 : n })}
                    aria-label={`${n} из 5`}
                  >
                    ★
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="field">
            <label>Заметки дневника</label>
            <textarea
              rows={4}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Впечатления, маршрут, что запомнилось…"
            />
          </div>

          <div className="field">
            <label>Фото ({form.photos.length})</label>
            <div className="photo-row">
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => photoInput.current?.click()}
                disabled={photoLoading}
              >
                {photoLoading ? 'Загрузка…' : '📎 Загрузить с устройства'}
              </button>
              <input
                ref={photoInput}
                type="file"
                accept="image/*"
                multiple
                hidden
                onChange={onPickPhotos}
              />
            </div>
            <div className="photo-row">
              <input
                type="url"
                value={form.photoUrlInput}
                onChange={(e) => setForm({ ...form, photoUrlInput: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addPhotoFromUrl();
                  }
                }}
                placeholder="…или вставьте ссылку https://…"
              />
              <button
                type="button"
                className="btn btn--ghost btn--small"
                onClick={addPhotoFromUrl}
                disabled={!form.photoUrlInput.trim()}
              >
                + URL
              </button>
            </div>

            {form.photos.length > 0 && (
              <div className="gallery-grid">
                {form.photos.map((src, idx) => (
                  <div key={`${src.slice(0, 24)}-${idx}`} className="gallery-thumb">
                    <img
                      src={src}
                      alt=""
                      onError={(e) => ((e.target as HTMLImageElement).style.opacity = '0.3')}
                    />
                    <div className="gallery-thumb__overlay">
                      <button
                        type="button"
                        className="icon-btn icon-btn--sm"
                        onClick={() => movePhoto(idx, -1)}
                        disabled={idx === 0}
                        aria-label="Раньше"
                      >
                        ←
                      </button>
                      <button
                        type="button"
                        className="icon-btn icon-btn--sm"
                        onClick={() => movePhoto(idx, 1)}
                        disabled={idx === form.photos.length - 1}
                        aria-label="Позже"
                      >
                        →
                      </button>
                      <button
                        type="button"
                        className="icon-btn icon-btn--sm icon-btn--danger"
                        onClick={() => removePhotoAt(idx)}
                        aria-label="Удалить"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="field">
            <label>Теги через запятую</label>
            <input
              value={form.tagsInput}
              onChange={(e) => setForm({ ...form, tagsInput: e.target.value })}
              placeholder="природа, гастро, треккинг"
            />
          </div>

          <div className="modal__coords">
            <span>
              📍 {formatCoord(lat, 'lat')}, {formatCoord(lng, 'lng')}
              {modal.kind === 'edit' && (
                <span className="hint"> · перетащите маркер на карте, чтобы изменить</span>
              )}
            </span>
          </div>

          <footer className="modal__footer">
            {modal.kind === 'edit' && (
              <button
                type="button"
                className={`btn btn--danger ${confirmDelete ? 'btn--danger-confirm' : ''}`}
                onClick={onDelete}
              >
                {confirmDelete ? 'Точно удалить?' : 'Удалить'}
              </button>
            )}
            <div className="modal__footer-spacer" />
            <button type="button" className="btn btn--ghost" onClick={closeModal}>
              Отмена
            </button>
            <button type="submit" className="btn btn--primary">
              {modal.kind === 'create' ? 'Добавить' : 'Сохранить'}
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
