"use client";

import Link from "next/link";
import { useRef } from "react";

type SpotlightItem = {
  id: string;
  title: string;
  slug: string;
  media_type: string;
  cover_url: string | null;
};

export default function FeaturedCarousel({
  items,
}: {
  items: SpotlightItem[];
}) {
  const viewportRef = useRef<HTMLDivElement>(null);

  function scrollStories(direction: -1 | 1) {
    const viewport = viewportRef.current;
    if (!viewport) return;

    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)")
      .matches
      ? "auto"
      : "smooth";
    viewport.scrollBy({
      left: direction * viewport.clientWidth,
      behavior,
    });
  }

  if (items.length === 0) return null;

  return (
    <section
      aria-label="Featured stories"
      className="hidden w-full lg:block"
    >
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm font-semibold text-ink-soft">Featured stories</p>
        {items.length > 3 && (
          <div className="flex gap-1">
            <button
              type="button"
              aria-label="Scroll featured stories left"
              onClick={() => scrollStories(-1)}
              className="rounded-full p-1.5 text-ink-muted hover:bg-ink/10 hover:text-ink"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-5 w-5"
              >
                <path d="m15 18-6-6 6-6" />
              </svg>
            </button>
            <button
              type="button"
              aria-label="Scroll featured stories right"
              onClick={() => scrollStories(1)}
              className="rounded-full p-1.5 text-ink-muted hover:bg-ink/10 hover:text-ink"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-5 w-5"
              >
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>
          </div>
        )}
      </div>

      <div
        ref={viewportRef}
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2"
      >
        {items.map((item) => (
          <Link
            key={item.id}
            href={`/media/${item.slug}`}
            style={{ width: "calc((100% - 1.5rem) / 3)" }}
            className="group min-w-0 shrink-0 snap-start"
          >
            <div className="aspect-[2/3] overflow-hidden rounded-lg bg-raised">
              <img
                src={item.cover_url ?? ""}
                alt={`${item.title} cover`}
                className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
              />
            </div>
            <p className="mt-2 truncate text-[10px] font-semibold uppercase tracking-wide text-accent-ink">
              {item.media_type.replace("_", " ")}
            </p>
            <p className="truncate text-sm font-semibold group-hover:text-accent-ink">
              {item.title}
            </p>
          </Link>
        ))}
      </div>
    </section>
  );
}
