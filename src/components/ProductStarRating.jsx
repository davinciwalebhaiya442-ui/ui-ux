'use client';

import { Star } from 'lucide-react';

/**
 * Design 04: 5 Mini Gold Stars Row
 * Displays 5 compact stars + average rating (when > 0) + review count.
 */
export default function ProductStarRating({ averageRating = 0, reviewCount = 0, className = '' }) {
  const count = Number(reviewCount) || 0;
  const avg = Number(averageRating) || 0;
  const filledStars = count > 0 ? Math.round(avg) : 0;

  return (
    <div
      className={`inline-flex items-center gap-1.5 select-none ${className}`}
      aria-label={count > 0 ? `Rated ${avg.toFixed(1)} out of 5 from ${count} reviews` : 'No reviews yet'}
    >
      <div className="flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((star) => {
          const isFilled = star <= filledStars;
          return (
            <Star
              key={star}
              className={`w-3 h-3 ${
                isFilled
                  ? 'fill-sky-300 text-sky-300 star-shimmer-wave'
                  : 'fill-transparent text-white/20'
              }`}
              style={isFilled ? { animationDelay: `${(star - 1) * 110}ms` } : undefined}
              strokeWidth={1.75}
            />
          );
        })}
      </div>
      {count > 0 ? (
        <span className="font-mono text-[11px] leading-none text-white/75 tabular-nums">
          {avg.toFixed(1)} <span className="text-white/40">({count})</span>
        </span>
      ) : (
        <span className="font-mono text-[11px] leading-none text-white/35 tabular-nums">
          (0)
        </span>
      )}
    </div>
  );
}
