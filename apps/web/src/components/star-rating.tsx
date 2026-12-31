
type StarRatingProps = {
  rating: number | null;
  ratingCount: number | null;
};

export default function StarRating({
  rating,
  ratingCount,
}: StarRatingProps) {
  const count =
    typeof ratingCount === "number" && Number.isFinite(ratingCount)
      ? ratingCount
      : 0;

  const average =
    typeof rating === "number" && Number.isFinite(rating)
      ? Math.min(5, Math.max(0, rating))
      : 0;

  if (count === 0) {
    return (
      <p className="mt-2 text-xs text-ink-faint">
        No ratings yet
      </p>
    );
  }

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <div className="flex items-center" aria-label={`${average.toFixed(2)} out of 5 stars`}>
        {Array.from({ length: 5 }, (_, index) => {
          const fill = Math.min(1, Math.max(0, average - index));

          return (
            <span
              key={index}
              className="text-sm leading-none"
              style={{
                background: `linear-gradient(90deg, var(--accent-ink) ${fill * 100}%, var(--star-empty) ${fill * 100}%)`,
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
              }}
            >
              ★
            </span>
          );
        })}
      </div>

      <span className="text-xs font-semibold text-accent-ink">
        {average.toFixed(2)}
      </span>

      <span className="text-xs text-ink-faint">
        ({count} {count === 1 ? "rating" : "ratings"})
      </span>
    </div>
  );
}
