"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type SpotlightItem = {
  id: string;
  title: string;
  slug: string;
  media_type: string;
  cover_url: string | null;
};

export default function Spotlight({ items }: { items: SpotlightItem[] }) {
  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    if (paused || hovered || items.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const timer = window.setTimeout(
      () => setCurrent((index) => (index + 1) % items.length),
      6000
    );
    return () => window.clearTimeout(timer);
  }, [current, paused, hovered, items.length]);

  const item = items[current];
  if (!item) return null;

  // Load the next cover early, so it is ready when its turn comes.
  const next = items[(current + 1) % items.length];

  return (
    <section
      aria-label="Story spotlight"
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
      className="hidden w-64 lg:block"
    >
      <Link href={`/media/${item.slug}`} className="group block">
        <div className="relative aspect-[2/3] overflow-hidden rounded-xl bg-raised shadow-2xl">
          {[item, next].map((shown, index) => (
            <img
              key={shown.id}
              src={shown.cover_url ?? ""}
              alt={index === 0 ? `${shown.title} cover` : ""}
              className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 motion-reduce:transition-none ${
                index === 0 ? "opacity-100" : "opacity-0"
              }`}
            />
          ))}
        </div>
        <p className="mt-4 text-xs font-semibold uppercase tracking-widest text-accent-ink">
          {item.media_type.replace("_", " ")}
        </p>
        <p className="mt-1 line-clamp-1 font-semibold group-hover:text-accent-ink">
          {item.title}
        </p>
      </Link>

      <div className="mt-3 flex items-center gap-1">
        {items.map((shown, index) => (
          <button
            key={shown.id}
            type="button"
            aria-label={`Show ${shown.title}`}
            aria-current={index === current}
            onClick={() => setCurrent(index)}
            className="p-1"
          >
            <span
              className={`block h-2 rounded-full transition-all ${
                index === current ? "w-5 bg-accent" : "w-2 bg-ink/25"
              }`}
            />
          </button>
        ))}
        <button
          type="button"
          onClick={() => setPaused((value) => !value)}
          className="ml-auto text-xs text-ink-muted hover:text-ink"
        >
          {paused ? "Play" : "Pause"}
        </button>
      </div>
    </section>
  );
}
