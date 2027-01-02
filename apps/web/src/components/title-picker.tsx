"use client";

import { useEffect, useState } from "react";
import {
  isListSortOrder,
  listSortOptions,
  sortListStories,
  type ListDisplayMode,
  type ListSortOrder,
} from "../lib/reader-lists";

export type PickedTitle = {
  id: string;
  title: string;
  cover_url: string | null;
  release_year?: number | null;
  owner_rating?: number | null;
  average_rating?: number;
};

const small =
  "rounded border border-ink/20 px-2 py-1 text-xs hover:bg-ink/10 disabled:opacity-40";

// Sends the chosen stories, in order, as repeated "mediaId" fields.
export default function TitlePicker({
  initial,
  library = [],
  max,
  label,
  displayMode = "rows",
  onDisplayModeChange,
  isRanked = false,
  sortOrder,
}: {
  initial: PickedTitle[];
  // Offered until the reader types something; searching covers every story.
  library?: PickedTitle[];
  max: number;
  label: string;
  displayMode?: ListDisplayMode;
  onDisplayModeChange?: (mode: ListDisplayMode) => void;
  isRanked?: boolean;
  sortOrder?: ListSortOrder;
}) {
  const [picked, setPicked] = useState(initial);
  const [query, setQuery] = useState("");
  const [selectedSort, setSelectedSort] = useState(sortOrder ?? "manual");
  const [results, setResults] = useState<{
    query: string;
    titles: PickedTitle[];
    error?: string;
  } | null>(null);

  const search = query.trim();
  const isFull = picked.length >= max;

  useEffect(() => {
    if (search.length < 2) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/suggest?full=1&q=${encodeURIComponent(search)}`,
          { signal: controller.signal }
        );
        if (!response.ok) {
          setResults({
            query: search,
            titles: [],
            error: "Could not search titles. Please try again.",
          });
          return;
        }
        setResults({ query: search, titles: await response.json() });
      } catch {
        if (!controller.signal.aborted) {
          setResults({
            query: search,
            titles: [],
            error: "Could not search titles. Please try again.",
          });
        }
      }
    }, 250);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [search]);

  const current = results?.query === search ? results : null;
  const notPicked = (title: PickedTitle) =>
    !picked.some((item) => item.id === title.id);
  const choices = (current?.titles ?? []).filter(notPicked);
  const fromLibrary = library.filter(notPicked);
  const orderedPicked =
    selectedSort === "manual"
      ? picked
      : sortListStories(
          picked.map((item, index) => ({
            ...item,
            position: index + 1,
            diary_date: null,
            release_year: item.release_year ?? null,
            owner_rating: item.owner_rating ?? null,
            average_rating: item.average_rating ?? 0,
            story_length: null,
          })),
          selectedSort
        );

  const add = (title: PickedTitle) => {
    setPicked((items) => [...items, title]);
    setQuery("");
  };

  const move = (index: number, step: number) =>
    setPicked((items) => {
      const next = [...items];
      [next[index], next[index + step]] = [next[index + step], next[index]];
      return next;
    });

  return (
    <div>
      {orderedPicked.map((item) => (
        <input key={item.id} type="hidden" name="mediaId" value={item.id} />
      ))}

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            // Enter picks the first match instead of saving the whole form.
            if (event.key !== "Enter") return;
            event.preventDefault();
            if (choices[0] && !isFull) add(choices[0]);
          }}
          disabled={isFull}
          maxLength={100}
          autoComplete="off"
          aria-label={label}
          placeholder={
            isFull
              ? `You’ve picked the most you can (${max})`
              : "Search for a story..."
          }
          className="min-w-52 flex-1 rounded-lg border border-ink/10 bg-surface p-3 outline-none focus:border-accent disabled:opacity-60"
        />
        {onDisplayModeChange && (
          <>
            <input type="hidden" name="displayMode" value={displayMode} />
            <div role="group" aria-label="Story display">
              <button
                type="button"
                aria-label="List view"
                aria-pressed={displayMode === "rows"}
                onClick={() => onDisplayModeChange("rows")}
                className={`rounded-l border border-ink/20 p-2 ${
                  displayMode === "rows"
                    ? "bg-ink/15 text-ink"
                    : "text-ink-muted hover:bg-ink/10"
                }`}
              >
                <ListIcon />
              </button>
              <button
                type="button"
                aria-label="Grid view"
                aria-pressed={displayMode === "grid"}
                onClick={() => onDisplayModeChange("grid")}
                className={`rounded-r border border-l-0 border-ink/20 p-2 ${
                  displayMode === "grid"
                    ? "bg-ink/15 text-ink"
                    : "text-ink-muted hover:bg-ink/10"
                }`}
              >
                <GridIcon />
              </button>
            </div>
          </>
        )}
        {sortOrder && (
          <label className="flex items-center gap-2 text-sm font-medium text-ink-soft">
            <span>Sort by</span>
            <select
              name="sortOrder"
              value={selectedSort}
              onChange={(event) => {
                if (isListSortOrder(event.currentTarget.value)) {
                  setSelectedSort(event.currentTarget.value);
                }
              }}
              className="rounded-lg border border-ink/10 bg-surface p-2 outline-none focus:border-accent"
            >
              {listSortOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {search.length >= 2 && (
        <div className="mt-2 rounded-lg border border-ink/10 bg-surface p-2">
          {current === null ? (
            <p role="status" className="p-2 text-sm text-ink-muted">
              Searching...
            </p>
          ) : current.error ? (
            <p role="alert" className="p-2 text-sm text-danger">
              {current.error}
            </p>
          ) : choices.length === 0 ? (
            <p role="status" className="p-2 text-sm text-ink-muted">
              Nothing new found. If the story is missing, open it once from
              Explore and it will show up here.
            </p>
          ) : (
            <Choices titles={choices} onPick={add} />
          )}
        </div>
      )}

      {search.length < 2 && !isFull && fromLibrary.length > 0 && (
        <div className="mt-2 rounded-lg border border-ink/10 bg-surface p-2">
          <p className="p-2 text-xs font-semibold text-ink-muted">
            From your library
          </p>
          <div className="max-h-72 overflow-y-auto">
            <Choices titles={fromLibrary} onPick={add} />
          </div>
        </div>
      )}

      {picked.length > 0 && (
        <ol
          className={`mt-4 list-none ${
            displayMode === "grid"
              ? "flex flex-wrap gap-2"
              : "space-y-2"
          }`}
        >
          {orderedPicked.map((item, index) => (
            <li
              key={item.id}
              className={
                displayMode === "grid"
                  ? "w-28 rounded-lg border border-ink/10 bg-surface p-2"
                  : "flex items-center gap-3 rounded-lg border border-ink/10 bg-surface p-2"
              }
            >
              {displayMode === "grid" ? (
                <>
                  <div className="relative">
                    <LargeCover url={item.cover_url} title={item.title} />
                    {isRanked && (
                      <span className="absolute bottom-1 left-1 rounded bg-black/75 px-1.5 py-0.5 text-xs font-bold text-white">
                        {index + 1}
                      </span>
                    )}
                  </div>
                  <span className="mt-1 block truncate text-xs font-medium">
                    {item.title}
                  </span>
                  <PickerActions
                    item={item}
                    index={index}
                    count={orderedPicked.length}
                    canReorder={selectedSort === "manual"}
                    move={move}
                    remove={() =>
                      setPicked((items) =>
                        items.filter(({ id }) => id !== item.id)
                      )
                    }
                  />
                </>
              ) : (
                <>
                  {isRanked && (
                    <span className="w-6 text-center text-sm font-bold text-ink-muted">
                      {index + 1}
                    </span>
                  )}
                  <Cover url={item.cover_url} />
                  <span className="min-w-0 flex-1 truncate text-sm">
                    {item.title}
                  </span>
                  <PickerActions
                    item={item}
                    index={index}
                    count={orderedPicked.length}
                    canReorder={selectedSort === "manual"}
                    move={move}
                    remove={() =>
                      setPicked((items) =>
                        items.filter(({ id }) => id !== item.id)
                      )
                    }
                  />
                </>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function ListIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-5 w-5"
    >
      <path d="M7 6h14M7 12h14M7 18h14" />
      <circle cx="3" cy="6" r=".6" fill="currentColor" />
      <circle cx="3" cy="12" r=".6" fill="currentColor" />
      <circle cx="3" cy="18" r=".6" fill="currentColor" />
    </svg>
  );
}

function GridIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-5 w-5"
    >
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </svg>
  );
}

function PickerActions({
  item,
  index,
  count,
  canReorder,
  move,
  remove,
}: {
  item: PickedTitle;
  index: number;
  count: number;
  canReorder: boolean;
  move: (index: number, step: number) => void;
  remove: () => void;
}) {
  return (
    <div className="flex shrink-0 items-center gap-1">
      {canReorder && (
        <>
          <button
            type="button"
            className={small}
            disabled={index === 0}
            aria-label={`Move ${item.title} up`}
            onClick={() => move(index, -1)}
          >
            ↑
          </button>
          <button
            type="button"
            className={small}
            disabled={index === count - 1}
            aria-label={`Move ${item.title} down`}
            onClick={() => move(index, 1)}
          >
            ↓
          </button>
        </>
      )}
      <button
        type="button"
        className={small}
        aria-label={`Remove ${item.title}`}
        onClick={remove}
      >
        ✕
      </button>
    </div>
  );
}

function Choices({
  titles,
  onPick,
}: {
  titles: PickedTitle[];
  onPick: (title: PickedTitle) => void;
}) {
  return (
    <ul>
      {titles.map((title) => (
        <li key={title.id}>
          <button
            type="button"
            onClick={() => onPick(title)}
            className="flex w-full items-center gap-3 rounded p-2 text-left text-sm hover:bg-ink/10"
          >
            <Cover url={title.cover_url} />
            {title.title}
          </button>
        </li>
      ))}
    </ul>
  );
}

function LargeCover({ url, title }: { url: string | null; title: string }) {
  return (
    <div className="aspect-[2/3] w-full overflow-hidden rounded bg-raised">
      {url ? (
        <img
          src={url}
          alt={`Cover of ${title}`}
          loading="lazy"
          className="h-full w-full object-cover"
        />
      ) : (
        <span className="flex h-full items-center justify-center px-2 text-center text-xs text-ink-muted">
          No cover
        </span>
      )}
    </div>
  );
}

function Cover({ url }: { url: string | null }) {
  return url ? (
    <img
      src={url}
      alt=""
      loading="lazy"
      className="h-12 w-8 shrink-0 rounded object-cover"
    />
  ) : (
    <span className="h-12 w-8 shrink-0 rounded bg-raised" />
  );
}
