import type { RatingBar } from "../lib/profile-stats";

const label = ({ stars, count }: RatingBar) =>
  `${stars} ★: ${count} ${count === 1 ? "rating" : "ratings"}`;

export default function RatingChart({ bars }: { bars: RatingBar[] }) {
  const highest = Math.max(1, ...bars.map((bar) => bar.count));

  return (
    <div>
      <div
        aria-hidden="true"
        className="mt-6 flex h-24 items-end gap-0.5 border-b border-ink/20"
      >
        {bars.map((bar) => (
          <div
            key={bar.stars}
            className="group relative flex h-full flex-1 items-end"
          >
            <div
              className="w-full rounded-t bg-accent-ink group-hover:opacity-75"
              style={{
                height: `${(bar.count / highest) * 100}%`,
                minHeight: bar.count > 0 ? 3 : 0,
              }}
            />
            <span className="pointer-events-none absolute -top-6 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded bg-ink px-2 py-0.5 text-xs text-canvas group-hover:block">
              {label(bar)}
            </span>
          </div>
        ))}
      </div>
      <div
        aria-hidden="true"
        className="mt-1 flex justify-between text-xs text-ink-faint"
      >
        <span>0.5 ★</span>
        <span>5 ★</span>
      </div>
      <ul className="sr-only">
        {bars.map((bar) => (
          <li key={bar.stars}>{label(bar)}</li>
        ))}
      </ul>
    </div>
  );
}
