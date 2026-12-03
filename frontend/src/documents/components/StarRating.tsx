import React, { useState } from 'react';

interface StarRatingProps {
  averageRating?: number;
  ratingCount?: number;
  userRating?: number | null;
  onRate: (rating: number) => void;
  disabled?: boolean;
}

export function StarRating({
  averageRating = 0,
  ratingCount = 0,
  userRating = null,
  onRate,
  disabled = false,
}: StarRatingProps) {
  const [hoveredStar, setHoveredStar] = useState<number | null>(null);

  const displayValue = hoveredStar ?? userRating ?? Math.round(averageRating);

  return (
    <div className="flex items-center gap-2">
      <div
        className="inline-flex items-center gap-0.5"
        onMouseLeave={() => setHoveredStar(null)}
        role="group"
        aria-label="Evaluare document de la 1 la 5 stele"
      >
        {[1, 2, 3, 4, 5].map((star) => {
          const isFilled = star <= displayValue;
          const isUserChoice = hoveredStar === null && userRating !== null && star <= userRating;

          return (
            <button
              key={star}
              type="button"
              disabled={disabled}
              onMouseEnter={() => setHoveredStar(star)}
              onClick={() => onRate(star)}
              aria-label={`Acordă ${star} ${star === 1 ? 'stea' : 'stele'}`}
              title={`Acordă ${star} ${star === 1 ? 'stea' : 'stele'}`}
              className="rounded p-0.5 transition-transform hover:scale-110 disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none"
            >
              <svg
                className={`h-4 w-4 transition-colors ${
                  isFilled
                    ? isUserChoice
                      ? 'fill-amber-500 text-amber-500'
                      : 'fill-amber-400 text-amber-400'
                    : 'fill-slate-100 text-slate-300 hover:text-amber-300'
                }`}
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1.6}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z"
                />
              </svg>
            </button>
          );
        })}
      </div>

      <span className="text-xs font-medium text-slate-600">
        {averageRating > 0 ? averageRating.toFixed(1) : '—'}
        <span className="ml-1 font-normal text-slate-400">({ratingCount})</span>
      </span>

      {userRating !== null && (
        <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-700">
          Nota ta: {userRating}★
        </span>
      )}
    </div>
  );
}