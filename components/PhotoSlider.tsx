"use client";

import { useEffect, useState } from "react";

export default function PhotoSlider({
  photos,
  alt,
  className = "",
}: {
  photos: string[];
  alt: string;
  className?: string;
}) {
  const isReview = className.includes("review-photo-slider");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [zoom, setZoom] = useState(1);

  const safeIndex = Math.min(currentIndex, Math.max(0, photos.length - 1));

  useEffect(() => {
    if (lightboxIndex === null) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setLightboxIndex(null);
        setZoom(1);
      } else if (event.key === "ArrowLeft" && photos.length > 1) {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev - 1 + photos.length) % photos.length
        );
        setZoom(1);
      } else if (event.key === "ArrowRight" && photos.length > 1) {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % photos.length
        );
        setZoom(1);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxIndex, photos.length]);

  if (!photos.length) return null;

  function openLightbox(index: number) {
    setLightboxIndex(index);
    setZoom(1);
  }

  function closeLightbox() {
    setLightboxIndex(null);
    setZoom(1);
  }

  function moveHero(delta: number) {
    setCurrentIndex((prev) => (prev + delta + photos.length) % photos.length);
  }

  function moveLightbox(delta: number) {
    setLightboxIndex((prev) =>
      prev === null ? null : (prev + delta + photos.length) % photos.length
    );
    setZoom(1);
  }

  function changeZoom(delta: number) {
    setZoom((prev) => Math.min(3, Math.max(1, Number((prev + delta).toFixed(2)))));
  }

  return (
    <>
      {isReview ? (
        <div className={`photo-slider review-strip-slider ${className}`}>
          <div className="review-strip-track">
            {photos.map((photo, index) => (
              <button
                type="button"
                key={`${photo}-${index}`}
                className="review-strip-item"
                onClick={() => openLightbox(index)}
                aria-label={`${alt} ${index + 1} 크게 보기`}
              >
                <img src={photo} alt={`${alt} ${index + 1}`} />
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className={`photo-slider hero-carousel-slider ${className}`}>
          <button
            type="button"
            className="hero-carousel-stage"
            onClick={() => openLightbox(safeIndex)}
            aria-label={`${alt} ${safeIndex + 1} 크게 보기`}
          >
            <img
              src={photos[safeIndex]}
              alt={`${alt} ${safeIndex + 1}`}
              className="hero-carousel-image"
            />
          </button>

          {photos.length > 1 && (
            <>
              <button
                type="button"
                className="hero-carousel-arrow hero-carousel-arrow-left"
                onClick={(event) => {
                  event.stopPropagation();
                  moveHero(-1);
                }}
                aria-label="이전 사진"
              >
                ‹
              </button>
              <button
                type="button"
                className="hero-carousel-arrow hero-carousel-arrow-right"
                onClick={(event) => {
                  event.stopPropagation();
                  moveHero(1);
                }}
                aria-label="다음 사진"
              >
                ›
              </button>
              <span className="hero-carousel-counter">
                {safeIndex + 1}/{photos.length}
              </span>
            </>
          )}
        </div>
      )}

      {lightboxIndex !== null && (
        <div
          className="photo-lightbox-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="사진 확대 보기"
          onClick={closeLightbox}
        >
          <div
            className="photo-lightbox-toolbar"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="photo-lightbox-zoom-controls">
              <button
                type="button"
                onClick={() => changeZoom(-0.5)}
                disabled={zoom <= 1}
                aria-label="축소"
              >
                −
              </button>
              <span>{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                onClick={() => changeZoom(0.5)}
                disabled={zoom >= 3}
                aria-label="확대"
              >
                +
              </button>
            </div>
            <button
              type="button"
              className="photo-lightbox-close"
              onClick={closeLightbox}
              aria-label="닫기"
            >
              ×
            </button>
          </div>

          <div
            className="photo-lightbox-frame"
            onClick={(event) => event.stopPropagation()}
          >
            <div
              className="photo-lightbox-stage"
              onWheel={(event) => {
                event.preventDefault();
                changeZoom(event.deltaY < 0 ? 0.25 : -0.25);
              }}
            >
              <img
                src={photos[lightboxIndex]}
                alt={`${alt} ${lightboxIndex + 1}`}
                className="photo-lightbox-image"
                style={{ transform: `scale(${zoom})` }}
                onDoubleClick={() => setZoom((prev) => (prev > 1 ? 1 : 2))}
              />
            </div>

            {photos.length > 1 && (
              <>
                <button
                  type="button"
                  className="photo-lightbox-arrow photo-lightbox-arrow-left"
                  onClick={() => moveLightbox(-1)}
                  aria-label="이전 사진"
                >
                  ‹
                </button>
                <button
                  type="button"
                  className="photo-lightbox-arrow photo-lightbox-arrow-right"
                  onClick={() => moveLightbox(1)}
                  aria-label="다음 사진"
                >
                  ›
                </button>
              </>
            )}
          </div>

          {photos.length > 1 && (
            <div
              className="photo-lightbox-counter"
              onClick={(event) => event.stopPropagation()}
            >
              {lightboxIndex + 1}/{photos.length}
            </div>
          )}
        </div>
      )}
    </>
  );
}