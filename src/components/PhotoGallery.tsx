import { useState } from 'react';

interface Props {
  photos: string[];
}

export function PhotoGallery({ photos }: Props) {
  const [idx, setIdx] = useState(0);
  if (!photos.length) return null;
  const current = photos[Math.min(idx, photos.length - 1)];
  const prev = () => setIdx((i) => (i - 1 + photos.length) % photos.length);
  const next = () => setIdx((i) => (i + 1) % photos.length);

  return (
    <div className="popup-gallery">
      <img
        src={current}
        alt=""
        className="popup-gallery__img"
        onError={(e) => ((e.target as HTMLImageElement).style.opacity = '0.3')}
      />
      {photos.length > 1 && (
        <>
          <button className="popup-gallery__nav popup-gallery__nav--prev" onClick={prev} aria-label="Назад">
            ‹
          </button>
          <button className="popup-gallery__nav popup-gallery__nav--next" onClick={next} aria-label="Вперёд">
            ›
          </button>
          <div className="popup-gallery__dots">
            {photos.map((_, i) => (
              <span
                key={i}
                className={`popup-gallery__dot ${i === idx ? 'popup-gallery__dot--active' : ''}`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
