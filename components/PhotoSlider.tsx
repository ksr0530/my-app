"use client";

import { useRef } from "react";

export default function PhotoSlider({
  photos,
  alt,
  className = "",
}: {
  photos: string[];
  alt: string;
  className?: string;
}) {
  const listRef = useRef<HTMLDivElement>(null);

  function moveToEnd(direction: "start" | "end") {
    const list = listRef.current;
    if (!list) return;
    list.scrollTo({
      left: direction === "start" ? 0 : list.scrollWidth,
      behavior: "smooth",
    });
  }

  if (!photos.length) return null;

  return (
    <div className={`photo-slider ${className}`}>
      <button
        type="button"
        className="photo-slider-arrow photo-slider-arrow-left"
        onClick={() => moveToEnd("start")}
        aria-label="사진 목록 처음으로 이동"
      >
        ‹
      </button>
      <div className="photo-slider-track" ref={listRef}>
        {photos.map((photo, index) => (
          <img
            key={`${photo}-${index}`}
            src={photo}
            alt={`${alt} ${index + 1}`}
            className="photo-slider-image"
          />
        ))}
      </div>
      <button
        type="button"
        className="photo-slider-arrow photo-slider-arrow-right"
        onClick={() => moveToEnd("end")}
        aria-label="사진 목록 마지막으로 이동"
      >
        ›
      </button>
    </div>
  );
}
