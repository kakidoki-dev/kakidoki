"use client";

import { useEffect, useState } from "react";

export type PickedTitle = {
  id: string;
  title: string;
  cover_url: string | null;
};

const small =
  "rounded border border-ink/20 px-2 py-1 text-xs hover:bg-ink/10 disabled:opacity-40";

// Sends the chosen stories, in order, as repeated "mediaId" fields.
export default function TitlePicker({
  initial,
  library = [],
  max,
  label,
}: {
  initial: PickedTitle[];
  // Offered until the reader types something; searching covers every story.
  library?: PickedTitle[];
  max: number;
  label: string;
}) {
  const [picked, setPicked] = useState(initial);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{
    query: string;
    titles: PickedTitle[];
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
        if (response.ok) {
          setResults({ query: search, titles: await response.json() });
        }
      } catch {
        // A newer search replaced this one, or the network dropped.
      }
    }, 250);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [search]);

  const current = results?.query === search ? results.titles : null;
  const notPicked = (title: PickedTitle) =>
    !picked.some((item) => item.id === title.id);
  const choices = (current ?? []).filter(notPicked);
  const fromLibrary = library.filter(notPicked);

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
      {picked.map((item) => (
        <input key={item.id} type="hidden" name="mediaId" value={item.id} />
      ))}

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
          isFull ? `You’ve picked the most you can (${max})` : "Search for a story..."
        }
        className="w-full rounded-lg border border-ink/10 bg-surface p-3 outline-none focus:border-accent disabled:opacity-60"
      />

      {search.length >= 2 && (
        <div className="mt-2 rounded-lg border border-ink/10 bg-surface p-2">
          {current === null ? (
            <p role="status" className="p-2 text-sm text-ink-muted">
              Searching...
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
        <ol className="mt-4 space-y-2">
          {picked.map((item, index) => (
            <li
              key={item.id}
              className="flex items-center gap-3 rounded-lg border border-ink/10 bg-surface p-2"
            >
              <span className="w-6 text-center text-sm text-ink-muted">
                {index + 1}
              </span>
              <Cover url={item.cover_url} />
              <span className="min-w-0 flex-1 truncate text-sm">
                {item.title}
              </span>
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
                disabled={index === picked.length - 1}
                aria-label={`Move ${item.title} down`}
                onClick={() => move(index, 1)}
              >
                ↓
              </button>
              <button
                type="button"
                className={small}
                aria-label={`Remove ${item.title}`}
                onClick={() =>
                  setPicked((items) => items.filter(({ id }) => id !== item.id))
                }
              >
                ✕
              </button>
            </li>
          ))}
        </ol>
      )}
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
