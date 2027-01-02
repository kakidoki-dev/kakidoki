"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { createQuickList } from "../app/lists/actions";
import { saveQuickLog, setMediaLike } from "../app/media/[slug]/actions";
import type { FoundStory } from "../lib/search";

type QuickLogMedia = FoundStory & {
  slug: string;
  liked: boolean;
  review: {
    rating: number;
    review_text: string | null;
    read_before: boolean;
    read_on: string | null;
  } | null;
};

const searchHistoryKey = "kakidoki:quick-log-search-history";
const searchHistoryLimit = 8;
const starPath =
  "M12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21 12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2Z";

function readSearchHistory(): string[] {
  const saved = window.localStorage.getItem(searchHistoryKey);
  if (!saved) return [];

  const parsed: unknown = JSON.parse(saved);
  if (!Array.isArray(parsed)) {
    throw new Error("Search history has an invalid format.");
  }

  return parsed
    .filter((item): item is string => typeof item === "string" && Boolean(item.trim()))
    .slice(0, searchHistoryLimit);
}

function localDate() {
  const date = new Date();
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 10);
}

export default function QuickLogControl({
  variant = "header",
}: {
  variant?: "header" | "mobile";
}) {
  const starId = useId().replace(/:/g, "");
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<QuickLogMedia[]>([]);
  const [resultsQuery, setResultsQuery] = useState("");
  const [searchHistory, setSearchHistory] = useState<string[]>([]);
  const [selected, setSelected] = useState<QuickLogMedia | null>(null);
  const [rating, setRating] = useState(0);
  const [reviewText, setReviewText] = useState("");
  const [readOnEnabled, setReadOnEnabled] = useState(false);
  const [readOn, setReadOn] = useState("");
  const [readBefore, setReadBefore] = useState(false);
  const [liked, setLiked] = useState(false);
  const [liking, setLiking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [savedNotice, setSavedNotice] = useState("");
  const [listMenuOpen, setListMenuOpen] = useState(false);
  const [createListOpen, setCreateListOpen] = useState(false);
  const [listTitle, setListTitle] = useState("");
  const [listDescription, setListDescription] = useState("");
  const [listIsPublic, setListIsPublic] = useState(true);
  const [listSaving, setListSaving] = useState(false);
  const [listError, setListError] = useState("");
  const [createdListId, setCreatedListId] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const listMenuRef = useRef<HTMLDivElement>(null);
  const listTitleRef = useRef<HTMLInputElement>(null);

  function rememberSearch(term: string) {
    try {
      const history = readSearchHistory();
      const next = [
        term,
        ...history.filter(
          (item) => item.toLocaleLowerCase() !== term.toLocaleLowerCase()
        ),
      ].slice(0, searchHistoryLimit);
      window.localStorage.setItem(searchHistoryKey, JSON.stringify(next));
      setSearchHistory(next);
    } catch {
      setError("Could not save search history in this browser.");
    }
  }

  function openDialog() {
    try {
      setSearchHistory(readSearchHistory());
      setError("");
    } catch {
      setSearchHistory([]);
      setError("Could not read search history in this browser.");
    }
    setSavedNotice("");
    setReadOn(localDate());
    setOpen(true);
  }

  function clearSearchHistory() {
    try {
      window.localStorage.removeItem(searchHistoryKey);
      setSearchHistory([]);
      setError("");
    } catch {
      setError("Could not clear search history in this browser.");
    }
  }

  useEffect(() => {
    if (!open) return;

    document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", closeOnEscape);
    if (!selected) searchRef.current?.focus();

    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open, selected]);

  useEffect(() => {
    if (!listMenuOpen) return;

    const closeMenu = (event: Event) => {
      if (
        event.type === "keydown" &&
        (event as KeyboardEvent).key === "Escape"
      ) {
        setListMenuOpen(false);
      } else if (
        event.type === "pointerdown" &&
        event.target instanceof Node &&
        !listMenuRef.current?.contains(event.target)
      ) {
        setListMenuOpen(false);
      }
    };

    document.addEventListener("keydown", closeMenu);
    document.addEventListener("pointerdown", closeMenu);
    return () => {
      document.removeEventListener("keydown", closeMenu);
      document.removeEventListener("pointerdown", closeMenu);
    };
  }, [listMenuOpen]);

  useEffect(() => {
    if (!createListOpen) return;

    document.body.style.overflow = "hidden";
    listTitleRef.current?.focus();
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setCreateListOpen(false);
    };
    document.addEventListener("keydown", closeOnEscape);

    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [createListOpen]);

  useEffect(() => {
    if (!open || selected || query.trim().length < 2) return;

    const controller = new AbortController();
    const searchQuery = query.trim();
    const timer = window.setTimeout(async () => {
      rememberSearch(searchQuery);
      try {
        const response = await fetch(
          `/api/suggest?full=2&q=${encodeURIComponent(searchQuery)}`,
          { signal: controller.signal }
        );
        if (!response.ok) throw new Error("Could not search titles.");
        const data: QuickLogMedia[] = await response.json();
        if (!controller.signal.aborted) {
          setResults(data);
          setResultsQuery(searchQuery);
          setError("");
        }
      } catch (searchError) {
        if (!controller.signal.aborted) {
          setResults([]);
          setError(
            searchError instanceof Error
              ? searchError.message
              : "Could not search titles."
          );
        }
      }
    }, 250);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, query, selected]);

  function close() {
    setOpen(false);
    setQuery("");
    setResults([]);
    setSelected(null);
    setRating(0);
    setReviewText("");
    setReadOnEnabled(false);
    setReadOn("");
    setReadBefore(false);
    setLiked(false);
    setError("");
    setSavedNotice("");
  }

  function chooseStory(story: QuickLogMedia) {
    setSelected(story);
    setRating(story.review?.rating ?? 0);
    setReviewText(story.review?.review_text ?? "");
    setReadOnEnabled(Boolean(story.review?.read_on));
    setReadOn(story.review?.read_on ?? localDate());
    setReadBefore(story.review?.read_before ?? false);
    setLiked(story.liked);
    setError("");
    setSavedNotice("");
  }

  async function toggleLike() {
    if (!selected || liking) return;
    setLiking(true);
    setError("");
    const nextLiked = !liked;
    try {
      const result = await setMediaLike(
        selected.id,
        selected.slug,
        nextLiked
      );
      if (result.error) {
        setError(result.error);
      } else {
        setLiked(nextLiked);
      }
    } catch {
      setError("Your like wasn’t saved. Please try again.");
    } finally {
      setLiking(false);
    }
  }

  async function submitReview(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;

    setSaving(true);
    setError("");
    setSavedNotice("");
    const formData = new FormData(event.currentTarget);
    formData.set("mediaId", selected.id);
    formData.set("slug", selected.slug);
    formData.set("rating", String(rating));
    formData.set("reviewText", reviewText);
    formData.set("readOn", readOnEnabled ? readOn : "");
    formData.set("readBefore", String(readBefore));

    try {
      const result = await saveQuickLog(formData);
      if (result.error) {
        setError(result.error);
      } else if (result.warning) {
        setSavedNotice(result.warning);
      } else {
        close();
      }
    } catch {
      setError("Your review couldn’t be saved. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  function openCreateList() {
    setListMenuOpen(false);
    setListTitle("");
    setListDescription("");
    setListIsPublic(true);
    setListError("");
    setCreatedListId("");
    setCreateListOpen(true);
  }

  function closeCreateList() {
    setCreateListOpen(false);
    setListError("");
    setCreatedListId("");
  }

  async function submitCreateList(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setListSaving(true);
    setListError("");

    try {
      const formData = new FormData(event.currentTarget);
      const result = await createQuickList(formData);
      if (result.error || !result.id) {
        setListError(result.error ?? "Unable to create your list. Please try again.");
      } else {
        setCreatedListId(result.id);
      }
    } catch {
      setListError("Unable to create your list. Please try again.");
    } finally {
      setListSaving(false);
    }
  }

  return (
    <>
      {variant === "mobile" ? (
        <button
          type="button"
          onClick={openDialog}
          aria-label="Log a story"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#00b82a] text-white shadow-lg transition hover:bg-[#00a725]"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            className="h-7 w-7"
          >
            <circle cx="12" cy="12" r="9" />
            <path d="M12 8v8M8 12h8" />
          </svg>
        </button>
      ) : (
        <div
          ref={listMenuRef}
          className="relative hidden w-[100px] items-center md:flex"
        >
          <button
            type="button"
            onClick={openDialog}
            className="flex h-[26px] w-3/4 items-center justify-center gap-1 rounded-l-sm bg-[#00b82a] text-sm font-bold text-white transition hover:bg-[#00a725]"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              className="h-3 w-3 shrink-0"
            >
              <path d="M8 2v12M2 8h12" />
            </svg>
            <span className="font-extrabold leading-none">LOG</span>
          </button>
          <button
            type="button"
            aria-label="List options"
            aria-haspopup="menu"
            aria-expanded={listMenuOpen}
            onClick={() => setListMenuOpen((isOpen) => !isOpen)}
            className="flex h-[26px] w-1/4 items-center justify-center rounded-r-sm border-l border-white/20 bg-[#009f24] text-white transition hover:bg-[#008f20]"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-3.5 w-3.5"
            >
              <path d="m7 10 5 5 5-5" />
            </svg>
          </button>
          {listMenuOpen && (
            <div
              role="menu"
              className="absolute right-0 top-full z-30 mt-1 min-w-48 rounded-md border border-ink/15 bg-surface p-1 text-ink shadow-xl"
            >
              <button
                type="button"
                role="menuitem"
                onClick={openCreateList}
                className="w-full rounded px-3 py-2 text-left text-sm hover:bg-raised"
              >
                Start a new list...
              </button>
            </div>
          )}
        </div>
      )}

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/70 p-3 backdrop-blur-sm sm:p-6"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) close();
            }}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="quick-log-title"
              className="my-auto max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-ink/10 bg-surface shadow-2xl"
            >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-ink/10 bg-surface/95 px-5 py-4 backdrop-blur">
              <div>
                <h2 id="quick-log-title" className="text-xl font-bold">
                  Log a story
                </h2>
                <p className="mt-1 text-sm text-ink-muted">
                  Find a story to rate and review.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close log dialog"
                onClick={close}
                className="rounded-full p-2 text-ink-muted hover:bg-ink/10 hover:text-ink"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  className="h-5 w-5"
                >
                  <path d="m18 6-12 12M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="p-5 sm:p-7">
              {!selected ? (
                <>
                  <label
                    htmlFor="quick-log-search"
                    className="mb-2 block text-sm font-semibold"
                  >
                    Search for a story
                  </label>
                  <input
                    ref={searchRef}
                    id="quick-log-search"
                    type="search"
                    value={query}
                    maxLength={100}
                    autoComplete="off"
                    onChange={(event) => {
                      setQuery(event.target.value);
                      setError("");
                    }}
                    placeholder="Type a title..."
                    className="w-full rounded-lg border border-ink/15 bg-raised px-4 py-3 text-ink outline-none focus:border-[#00b82a]"
                  />
                  {error && (
                    <p role="alert" className="mt-3 text-sm text-danger">
                      {error}
                    </p>
                  )}
                  {query.trim().length < 2 ? (
                    <>
                      {query.trim().length > 0 && (
                        <p className="mt-4 text-sm text-ink-muted">
                          Enter at least two characters to search.
                        </p>
                      )}
                      <div className="mt-5">
                        <div className="flex items-center justify-between gap-3">
                          <h3 className="text-sm font-semibold">
                            Recent searches
                          </h3>
                          <button
                            type="button"
                            onClick={clearSearchHistory}
                            disabled={searchHistory.length === 0}
                            className="text-sm text-ink-muted underline-offset-4 hover:text-ink hover:underline disabled:cursor-not-allowed disabled:opacity-50 disabled:no-underline"
                          >
                            Clear history
                          </button>
                        </div>
                        {searchHistory.length > 0 ? (
                          <ul className="mt-2 space-y-1">
                            {searchHistory.map((term) => (
                              <li key={term}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setError("");
                                    setQuery(term);
                                  }}
                                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm text-ink-soft hover:bg-ink/5 hover:text-ink"
                                >
                                  <svg
                                    aria-hidden="true"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.8"
                                    strokeLinecap="round"
                                    className="h-4 w-4 shrink-0 text-ink-faint"
                                  >
                                    <circle cx="11" cy="11" r="7" />
                                    <path d="m20 20-3.5-3.5M11 8v3l2 1" />
                                  </svg>
                                  <span className="truncate">{term}</span>
                                </button>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="mt-2 text-sm text-ink-muted">
                            No recent searches.
                          </p>
                        )}
                      </div>
                    </>
                  ) : resultsQuery === query.trim() && results.length > 0 ? (
                    <ul className="mt-4 max-h-[50vh] space-y-1 overflow-y-auto">
                      {results.map((story) => (
                        <li key={story.id}>
                          <button
                            type="button"
                            onClick={() => chooseStory(story)}
                            className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-ink/5"
                          >
                            <span className="h-16 w-11 shrink-0 overflow-hidden rounded bg-raised">
                              {story.cover_url && (
                                <img
                                  src={story.cover_url}
                                  alt=""
                                  className="h-full w-full object-cover"
                                />
                              )}
                            </span>
                            <span className="min-w-0">
                              <span className="block truncate font-semibold">
                                {story.title}
                              </span>
                              {story.also_known_as && (
                                <span className="block truncate text-xs text-ink-muted">
                                  {story.also_known_as}
                                </span>
                              )}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    !error && resultsQuery === query.trim() ? (
                      <p className="mt-5 text-sm text-ink-muted">
                        No matching stories found.
                      </p>
                    ) : !error ? (
                      <p className="mt-5 text-sm text-ink-muted">
                        Searching...
                      </p>
                    ) : (
                      null
                    )
                  )}
                </>
              ) : (
                <form onSubmit={submitReview} className="space-y-5">
                  <div className="flex items-start gap-4">
                    <div className="h-36 w-24 shrink-0 overflow-hidden rounded-lg bg-raised">
                      {selected.cover_url ? (
                        <img
                          src={selected.cover_url}
                          alt={`${selected.title} cover`}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center px-2 text-center text-xs text-ink-faint">
                          No cover
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => {
                          setSelected(null);
                          setError("");
                        }}
                        className="mb-3 text-sm text-ink-muted hover:text-ink"
                      >
                        ← Choose another story
                      </button>
                      <h3 className="break-words text-xl font-bold">
                        {selected.title}
                      </h3>
                      <p className="mt-1 text-sm text-ink-muted">
                        Your reading date (optional)
                      </p>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="flex items-center gap-2 rounded-lg border border-ink/10 bg-raised/50 p-3 text-sm">
                      <label className="flex min-w-0 flex-1 items-center gap-2">
                        <input
                          type="checkbox"
                          checked={readOnEnabled}
                          onChange={(event) => {
                            setSavedNotice("");
                            setReadOnEnabled(event.target.checked)
                          }}
                          className="h-4 w-4 accent-[#00b82a]"
                        />
                        Read on
                      </label>
                      {readOnEnabled && (
                        <input
                          aria-label="Date read"
                          type="date"
                          value={readOn}
                          onChange={(event) => {
                            setSavedNotice("");
                            setReadOn(event.target.value);
                          }}
                          required
                          className="min-w-0 max-w-[58%] rounded border border-ink/15 bg-surface px-2 py-1 text-xs text-ink"
                        />
                      )}
                    </div>
                    <label className="flex items-center gap-2 rounded-lg border border-ink/10 bg-raised/50 p-3 text-sm">
                      <input
                        type="checkbox"
                        checked={readBefore}
                        onChange={(event) => {
                          setSavedNotice("");
                          setReadBefore(event.target.checked)
                        }}
                        className="h-4 w-4 accent-[#00b82a]"
                      />
                      I’ve read this before
                    </label>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-semibold">
                      Your rating
                    </label>
                    <div
                      role="radiogroup"
                      aria-label="Rating out of five"
                      className="flex flex-wrap items-center gap-1"
                    >
                      {Array.from({ length: 5 }, (_, index) => {
                        const value = index + 1;
                        const halfValue = value - 0.5;
                        const fillRatio =
                          rating >= value
                            ? 1
                            : rating === halfValue
                              ? 0.5
                              : 0;
                        const clipId = `${starId}-star-${value}`;
                        return (
                          <span
                            key={value}
                            className="relative flex h-10 w-10 items-center justify-center"
                          >
                            <svg
                              aria-hidden="true"
                              viewBox="0 0 24 24"
                              className="h-9 w-9"
                            >
                              {fillRatio > 0 && (
                                <defs>
                                  <clipPath id={clipId}>
                                    <rect
                                      width={24 * fillRatio}
                                      height="24"
                                    />
                                  </clipPath>
                                </defs>
                              )}
                              <path
                                d={starPath}
                                fill="currentColor"
                                className="text-ink-faint"
                              />
                              {fillRatio > 0 && (
                                <path
                                  d={starPath}
                                  fill="#00b82a"
                                  clipPath={`url(#${clipId})`}
                                />
                              )}
                            </svg>
                            <button
                              type="button"
                              role="radio"
                              aria-checked={rating === halfValue}
                              aria-label={`${halfValue} out of 5 stars`}
                              onClick={() => {
                                setSavedNotice("");
                                setRating(halfValue);
                              }}
                              className="absolute inset-y-0 left-0 w-1/2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00b82a]"
                            />
                            <button
                              type="button"
                              role="radio"
                              aria-checked={rating === value}
                              aria-label={`${value} out of 5 stars`}
                              onClick={() => {
                                setSavedNotice("");
                                setRating(value);
                              }}
                              className="absolute inset-y-0 right-0 w-1/2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00b82a]"
                            />
                          </span>
                        );
                      })}
                      <span className="ml-2 text-sm text-ink-muted">
                        {rating ? `${rating} out of 5` : "Select a rating"}
                      </span>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="quick-log-review"
                      className="mb-2 block text-sm font-semibold"
                    >
                      Your review
                    </label>
                    <textarea
                      id="quick-log-review"
                      value={reviewText}
                      maxLength={2000}
                      rows={5}
                      onChange={(event) => {
                        setSavedNotice("");
                        setReviewText(event.target.value);
                      }}
                      placeholder="Write your review..."
                      className="w-full resize-y rounded-lg border border-ink/15 bg-raised p-3 text-ink placeholder:text-ink-faint outline-none focus:border-[#00b82a]"
                    />
                    <p className="mt-1 text-right text-xs text-ink-faint">
                      {reviewText.length}/2000
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink/10 pt-4">
                    <button
                      type="button"
                      onClick={toggleLike}
                      disabled={liking}
                      aria-pressed={liked}
                      className={`flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold ${
                        liked
                          ? "border-[#00b82a] bg-[#00b82a]/10 text-[#00b82a]"
                          : "border-ink/20 text-ink-soft hover:bg-ink/5"
                      }`}
                    >
                      <span aria-hidden="true">{liked ? "♥" : "♡"}</span>
                      {liked ? "Liked" : "Like"}
                    </button>
                    {savedNotice ? (
                      <button
                        type="button"
                        onClick={close}
                        className="rounded-lg bg-[#00b82a] px-6 py-3 font-bold text-white transition hover:bg-[#00a725]"
                      >
                        Done
                      </button>
                    ) : (
                      <button
                        type="submit"
                        disabled={
                          saving ||
                          rating === 0 ||
                          (readOnEnabled && !readOn)
                        }
                        className="rounded-lg bg-[#00b82a] px-6 py-3 font-bold text-white transition hover:bg-[#00a725] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {saving ? "Saving..." : "Save"}
                      </button>
                    )}
                  </div>
                  {error && (
                    <p role="alert" className="text-sm text-danger">
                      {error}
                    </p>
                  )}
                  {savedNotice && (
                    <p role="status" className="text-sm text-[#00b82a]">
                      {savedNotice}
                    </p>
                  )}
                </form>
              )}
            </div>
            </section>
          </div>,
          document.body
        )}

      {createListOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[110] flex items-center justify-center overflow-y-auto bg-black/70 p-3 backdrop-blur-sm sm:p-6"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) closeCreateList();
            }}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="quick-create-list-title"
              className="my-auto max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-xl border border-ink/10 bg-surface shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-ink/10 px-5 py-4">
                <div>
                  <h2
                    id="quick-create-list-title"
                    className="text-xl font-bold"
                  >
                    {createdListId ? "Your list is ready" : "Start a new list"}
                  </h2>
                  <p className="mt-1 text-sm text-ink-muted">
                    {createdListId
                      ? "You can add stories to it whenever you’re ready."
                      : "Give your list a name to get started."}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close create list dialog"
                  onClick={closeCreateList}
                  className="rounded-full p-2 text-ink-muted hover:bg-ink/10 hover:text-ink"
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    className="h-5 w-5"
                  >
                    <path d="m18 6-12 12M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <div className="p-5 sm:p-6">
                {createdListId ? (
                  <div className="flex flex-wrap justify-end gap-3">
                    <button
                      type="button"
                      onClick={closeCreateList}
                      className="rounded-lg border border-ink/15 px-5 py-3 font-semibold text-ink-soft hover:bg-ink/5"
                    >
                      Done
                    </button>
                    <Link
                      href={`/lists/${createdListId}`}
                      onClick={closeCreateList}
                      className="rounded-lg bg-[#00b82a] px-5 py-3 font-bold text-white transition hover:bg-[#00a725]"
                    >
                      Open list
                    </Link>
                  </div>
                ) : (
                  <form onSubmit={submitCreateList} className="space-y-5">
                    <label className="block text-sm text-ink-soft">
                      <span className="mb-2 block">Name</span>
                      <input
                        ref={listTitleRef}
                        name="title"
                        required
                        maxLength={100}
                        value={listTitle}
                        onChange={(event) => setListTitle(event.target.value)}
                        placeholder="Cozy reads for rainy days"
                        className="w-full rounded-lg border border-ink/15 bg-raised p-3 text-ink outline-none focus:border-[#00b82a]"
                      />
                    </label>
                    <label className="block text-sm text-ink-soft">
                      <span className="mb-2 block">Description (optional)</span>
                      <textarea
                        name="description"
                        maxLength={500}
                        rows={3}
                        value={listDescription}
                        onChange={(event) =>
                          setListDescription(event.target.value)
                        }
                        className="w-full resize-none rounded-lg border border-ink/15 bg-raised p-3 text-ink outline-none focus:border-[#00b82a]"
                      />
                    </label>
                    <label className="flex items-center gap-2 text-sm text-ink-soft">
                      <input
                        type="checkbox"
                        name="isPublic"
                        checked={listIsPublic}
                        onChange={(event) =>
                          setListIsPublic(event.target.checked)
                        }
                        className="accent-[#00b82a]"
                      />
                      Anyone can see this list
                    </label>
                    {listError && (
                      <p role="alert" className="text-sm text-danger">
                        {listError}
                      </p>
                    )}
                    <div className="flex justify-end border-t border-ink/10 pt-4">
                      <button
                        type="submit"
                        disabled={listSaving || !listTitle.trim()}
                        className="rounded-lg bg-[#00b82a] px-6 py-3 font-bold text-white transition hover:bg-[#00a725] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {listSaving ? "Creating..." : "Create list"}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </section>
          </div>,
          document.body
        )}
    </>
  );
}
