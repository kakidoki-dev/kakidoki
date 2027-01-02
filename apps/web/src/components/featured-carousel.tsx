"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { MediaStats } from "../lib/media-stats";
import type {
  HomeShelfList,
  HomeShelfStoryData,
} from "../lib/home-shelf-data";
import HomeStoryActions from "./home-story-actions";

export type FeaturedItem = {
  id: string;
  title: string;
  slug: string;
  media_type: string;
  cover_url: string | null;
  genres: string[];
  stats: MediaStats | null;
  actionData: HomeShelfStoryData;
};

const types = [
  ["all", "All"],
  ["manga", "Manga"],
  ["manhwa", "Manhwa"],
  ["manhua", "Manhua"],
  ["light_novel", "Light Novels"],
] as const;

const maxShown = 24;
const moveEvery = 4000;
// A genre with fewer stories than this would leave the row half empty.
const minPerGenre = 3;

export default function FeaturedCarousel({
  items,
  lists,
  signedIn,
}: {
  items: FeaturedItem[];
  lists: HomeShelfList[];
  signedIn: boolean;
}) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [type, setType] = useState<string>("all");
  const [genre, setGenre] = useState("");
  const [playing, setPlaying] = useState(true);

  const ofType = items.filter(
    (item) => type === "all" || item.media_type === type
  );
  const counts = new Map<string, number>();
  for (const name of ofType.flatMap((item) => item.genres)) {
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  const genres = [...counts.keys()]
    .filter((name) => counts.get(name)! >= minPerGenre)
    .sort();
  // A genre this type doesn't have is ignored instead of showing nothing.
  const activeGenre = genres.includes(genre) ? genre : "";
  const shown = ofType
    .filter((item) => !activeGenre || item.genres.includes(activeGenre))
    .slice(0, maxShown);
  const canMove = shown.length > 3;

  function move(direction: -1 | 1, wholePage: boolean) {
    const viewport = viewportRef.current;
    const card = viewport?.firstElementChild;
    if (!viewport || !card) return;

    const gap = parseFloat(getComputedStyle(viewport).columnGap) || 0;
    const step = wholePage
      ? viewport.clientWidth + gap
      : card.clientWidth + gap;
    const end = viewport.scrollWidth - viewport.clientWidth;
    const now = viewport.scrollLeft;
    const left =
      direction === 1 && now >= end - 2
        ? 0
        : direction === -1 && now <= 2
          ? end
          : now + direction * step;

    viewport.scrollTo({
      left,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
  }

  useEffect(() => {
    if (!playing || !canMove) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const timer = window.setInterval(() => {
      // Hold still while someone is looking at a cover or tabbing through.
      const busy = viewportRef.current?.matches(":hover, :focus-within");
      if (!busy && !document.hidden) move(1, false);
    }, moveEvery);

    return () => window.clearInterval(timer);
  }, [playing, canMove, type, activeGenre]);

  function showFromStart() {
    viewportRef.current?.scrollTo({ left: 0, behavior: "auto" });
  }

  if (items.length === 0) return null;

  return (
    <section
      aria-label="Featured stories"
      className="hidden w-full min-w-0 lg:block"
    >
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm font-semibold text-ink-soft">Featured stories</p>
        {canMove && (
          <div className="flex gap-1">
            <ControlButton
              label="Scroll featured stories left"
              path="m15 18-6-6 6-6"
              onClick={() => move(-1, true)}
            />
            <ControlButton
              label={playing ? "Stop auto-scrolling" : "Start auto-scrolling"}
              path={playing ? "M9 6v12M15 6v12" : "m8 5 11 7-11 7Z"}
              onClick={() => setPlaying(!playing)}
              className="motion-reduce:hidden"
            />
            <ControlButton
              label="Scroll featured stories right"
              path="m9 18 6-6-6-6"
              onClick={() => move(1, true)}
            />
          </div>
        )}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {types
          .filter(
            ([value]) =>
              value === "all" || items.some((item) => item.media_type === value)
          )
          .map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={type === value}
              onClick={() => {
                setType(value);
                showFromStart();
              }}
              className={`rounded-full border px-3 py-1 text-sm transition ${
                type === value
                  ? "border-accent bg-accent/15 text-accent-ink"
                  : "border-ink/15 text-ink-soft hover:border-ink/40"
              }`}
            >
              {label}
            </button>
          ))}
        {genres.length > 0 && (
          <select
            aria-label="Genre"
            value={activeGenre}
            onChange={(event) => {
              setGenre(event.target.value);
              showFromStart();
            }}
            className="ml-auto rounded-full border border-ink/15 bg-surface px-3 py-1 text-sm text-ink-soft"
          >
            <option value="">All genres</option>
            {genres.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        )}
      </div>

      <div
        ref={viewportRef}
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2"
      >
        {shown.map((item) => (
          <article
            key={item.id}
            style={{ width: "calc((100% - 1.5rem) / 3)" }}
            className="group min-w-0 shrink-0 snap-start"
          >
            <div className="relative aspect-[2/3]">
              <Link
                href={`/media/${item.slug}`}
                aria-label={`View ${item.title}`}
                className="absolute inset-0 overflow-hidden rounded-lg bg-raised"
              >
                <img
                  src={item.cover_url ?? ""}
                  alt={`${item.title} cover`}
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                />
              </Link>
              <HomeStoryActions
                story={item}
                stats={item.stats}
                data={item.actionData}
                lists={lists}
                signedIn={signedIn}
              />
            </div>
            <p className="mt-2 truncate text-[10px] font-semibold uppercase tracking-wide text-accent-ink">
              {item.media_type.replace("_", " ")}
            </p>
            <Link
              href={`/media/${item.slug}`}
              className="block truncate text-sm font-semibold group-hover:text-accent-ink"
            >
              {item.title}
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}

function ControlButton({
  label,
  path,
  onClick,
  className = "",
}: {
  label: string;
  path: string;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`rounded-full p-1.5 text-ink-muted hover:bg-ink/10 hover:text-ink ${className}`}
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
        <path d={path} />
      </svg>
    </button>
  );
}
