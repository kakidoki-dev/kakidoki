"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { addToReaderListFromHome } from "../app/lists/actions";
import {
  addToReadLater,
  markStoryReadFromHome,
  rateStoryFromHome,
  setMediaLike,
} from "../app/media/[slug]/actions";
import type {
  HomeShelfList,
  HomeShelfStoryData,
} from "../lib/home-shelf-data";
import type { MediaStats } from "../lib/media-stats";
import { BookOpenIcon, HeartIcon } from "./story-icons";
import QuickLogControl from "./quick-log-control";

type Story = {
  id: string;
  title: string;
  slug: string;
  cover_url: string | null;
};

const formatCount = new Intl.NumberFormat("en", { notation: "compact" }).format;
const starPath =
  "M12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21 12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2Z";
const statusLabels: Record<string, string> = {
  reading: "Currently reading",
  completed: "Completed",
  on_hold: "On hold",
  dropped: "Dropped",
  plan_to_read: "Read later",
};

export default function HomeStoryActions({
  story,
  stats,
  data,
  lists,
  signedIn,
}: {
  story: Story;
  stats: MediaStats | null;
  data: HomeShelfStoryData;
  lists: HomeShelfList[];
  signedIn: boolean;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [quickLogOpen, setQuickLogOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState<{
    top: number;
    left: number;
    width: number;
  } | null>(null);
  const [panel, setPanel] = useState<"activity" | "add-lists" | "show-lists" | null>(
    null
  );
  const [listVisibility, setListVisibility] = useState<"public" | "private">(
    "public"
  );
  const [ownListIds, setOwnListIds] = useState(data.ownListIds);
  const [includedLists, setIncludedLists] = useState(data.includedLists);
  const [libraryStatus, setLibraryStatus] = useState(data.libraryStatus);
  const [rating, setRating] = useState(data.rating);
  const [ratingPreview, setRatingPreview] = useState<number | null>(null);
  const [reviewText, setReviewText] = useState(data.reviewText);
  const [liked, setLiked] = useState(data.liked);
  const [likeCount, setLikeCount] = useState(stats?.likes ?? 0);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [likeSaving, setLikeSaving] = useState(false);
  const [readSaving, setReadSaving] = useState(false);
  const [ratingSaving, setRatingSaving] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!panel) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPanel(null);
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [panel]);

  useLayoutEffect(() => {
    if (!menuOpen) return;

    function placeMenu() {
      const trigger = triggerRef.current;
      if (!trigger) return;

      const rect = trigger.getBoundingClientRect();
      const width = Math.max(1, Math.min(224, window.innerWidth - 16));
      const gap = 8;
      const side =
        rect.right + gap + width <= window.innerWidth - 8 ? "right" : "left";
      const left =
        side === "right"
          ? rect.right + gap
          : Math.max(8, rect.left - width - gap);
      const maxHeight = Math.max(1, Math.min(320, window.innerHeight - 16));
      const menuHeight = Math.min(
        menuRef.current?.getBoundingClientRect().height ?? 220,
        maxHeight
      );
      const anchorY = rect.top + rect.height / 2;
      const opensAbove = anchorY - menuHeight >= 8;
      const top = opensAbove
        ? anchorY - menuHeight
        : Math.max(
            8,
            Math.min(anchorY, window.innerHeight - menuHeight - 8)
          );
      const next = { top, left, width };

      setMenuPosition((current) =>
        current &&
        current.top === next.top &&
        current.left === next.left &&
        current.width === next.width
          ? current
          : next
      );
    }

    function closeOutside(event: PointerEvent) {
      if (!(event.target instanceof Node)) return;
      if (
        menuRef.current?.contains(event.target) ||
        triggerRef.current?.contains(event.target)
      ) {
        return;
      }
      if (quickLogOpen) return;
      setMenuOpen(false);
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuOpen(false);
    }

    placeMenu();
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    window.addEventListener("resize", placeMenu);
    window.addEventListener("scroll", placeMenu, true);

    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
      window.removeEventListener("resize", placeMenu);
      window.removeEventListener("scroll", placeMenu, true);
    };
  }, [menuOpen, quickLogOpen, menuPosition]);

  async function addToList(listId: string) {
    if (saving || ownListIds.includes(listId)) return;
    setSaving(true);
    setError("");
    try {
      const result = await addToReaderListFromHome(story.id, listId, story.slug);
      if (result.error) {
        setError(result.error);
      } else {
        setOwnListIds((current) => [...current, listId]);
        const addedList = lists.find((list) => list.id === listId);
        if (addedList) {
          setIncludedLists((current) => [...current, addedList]);
        }
      }
    } catch {
      setError("Unable to add this story to your list. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function addToLibrary() {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      const result = await addToReadLater(story.id, story.slug);
      if (result.error) {
        setError(result.error);
      } else {
        setLibraryStatus("plan_to_read");
      }
    } catch {
      setError("Unable to update your library. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  function updateLiked(nextLiked: boolean) {
    if (nextLiked !== liked) {
      setLikeCount((current) =>
        Math.max(0, current + (nextLiked ? 1 : -1))
      );
    }
    setLiked(nextLiked);
  }

  async function toggleLike() {
    if (likeSaving) return;
    setLikeSaving(true);
    setError("");
    try {
      const result = await setMediaLike(story.id, story.slug, !liked);
      if (result.error) {
        setError(result.error);
        setMenuOpen(true);
      } else {
        updateLiked(!liked);
      }
    } catch {
      setError("Your like wasn’t saved. Please try again.");
      setMenuOpen(true);
    } finally {
      setLikeSaving(false);
    }
  }

  async function markAsRead() {
    if (readSaving) return;
    setReadSaving(true);
    setError("");
    try {
      const result = await markStoryReadFromHome(story.id, story.slug);
      if (result.error) {
        setError(result.error);
        setMenuOpen(true);
      } else {
        setLibraryStatus("completed");
      }
    } catch {
      setError("Unable to mark this story as read. Please try again.");
      setMenuOpen(true);
    } finally {
      setReadSaving(false);
    }
  }

  async function saveRating(nextRating: number) {
    if (ratingSaving) return;
    setRatingSaving(true);
    setError("");
    try {
      const result = await rateStoryFromHome(
        story.id,
        story.slug,
        nextRating
      );
      if (result.error) {
        setError(result.error);
        setMenuOpen(true);
      } else {
        setRating(nextRating);
        if (result.warning) {
          setError(result.warning);
          setMenuOpen(true);
        } else {
          setLibraryStatus("completed");
        }
      }
    } catch {
      setError("Your rating couldn’t be saved. Please try again.");
      setMenuOpen(true);
    } finally {
      setRatingSaving(false);
      setRatingPreview(null);
    }
  }

  const buttonClass =
    "block w-full rounded px-3 py-2 text-left text-sm text-ink-soft hover:bg-ink/10 hover:text-ink";
  const dialogTitle =
    panel === "activity"
      ? "Your activity"
      : panel === "add-lists"
        ? `Add “${story.title}” to a list`
        : `Lists that include “${story.title}”`;
  const loginHref = `/login?next=${encodeURIComponent(`/media/${story.slug}`)}`;
  const hasRead =
    rating !== null ||
    libraryStatus === "reading" ||
    libraryStatus === "completed";
  const ratingToShow = ratingPreview ?? rating ?? 0;

  return (
    <>
      <div
        className="pointer-events-none absolute inset-0"
      >
        <div
          className={`pointer-events-auto absolute bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-black/60 px-3 py-1.5 text-xs font-semibold text-white shadow-sm backdrop-blur-sm transition-opacity ${
            menuOpen
              ? "opacity-100"
              : "opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
          }`}
        >
          {signedIn ? (
            <button
              type="button"
              aria-label={
                libraryStatus === "reading"
                  ? `Mark ${story.title} as completed`
                  : hasRead
                    ? `${story.title} is marked as read`
                    : `Mark ${story.title} as read`
              }
              aria-pressed={hasRead}
              disabled={readSaving}
              onClick={markAsRead}
              className={`flex h-6 items-center justify-center rounded-full hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white disabled:opacity-60 ${
                hasRead ? "text-green-400" : ""
              }`}
            >
              <BookOpenIcon className="h-4 w-4" />
            </button>
          ) : (
            <Link
              href={loginHref}
              aria-label="Log in to mark this story as read"
              className="flex h-6 items-center justify-center rounded-full hover:bg-white/20"
            >
              <BookOpenIcon className="h-4 w-4" />
            </Link>
          )}
          {stats &&
            typeof stats.readers === "number" &&
            Number.isFinite(stats.readers) && (
            <span
              title={`Read by ${stats.readers.toLocaleString("en")} ${
                stats.readers === 1 ? "member" : "members"
              }`}
              aria-label={`Read by ${stats.readers.toLocaleString("en")} ${
                stats.readers === 1 ? "member" : "members"
              }`}
              className="whitespace-nowrap text-[10px] leading-none"
            >
              {formatCount(stats.readers)}
            </span>
          )}
          {signedIn ? (
            <button
              type="button"
              aria-label={`${liked ? "Unlike" : "Like"} ${story.title}; ${formatCount(likeCount)} likes`}
              aria-pressed={liked}
              disabled={likeSaving}
              onClick={toggleLike}
              className="flex items-center gap-1 rounded-full hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white disabled:opacity-60"
            >
              <HeartIcon
                filled
                className={`h-3.5 w-3.5 ${liked ? "text-red-500" : ""}`}
              />
              {stats && <span>{formatCount(likeCount)}</span>}
            </button>
          ) : (
            <Link
              href={loginHref}
              aria-label={`Log in to like ${story.title}`}
              className="flex items-center gap-1 rounded-full hover:bg-white/20"
            >
              <HeartIcon filled className="h-3.5 w-3.5" />
              {stats && <span>{formatCount(likeCount)}</span>}
            </Link>
          )}
          <button
            ref={triggerRef}
            type="button"
            aria-label={`More actions for ${story.title}`}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
            className="flex h-6 w-6 items-center justify-center rounded-full text-sm leading-none hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
          >
            <span aria-hidden="true">···</span>
          </button>
        </div>
      </div>

      {menuOpen &&
        menuPosition &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="menu"
            aria-label={`${story.title} actions`}
            ref={menuRef}
            style={{
              position: "fixed",
              top: menuPosition.top,
              left: menuPosition.left,
              width: menuPosition.width,
              maxHeight: Math.max(1, Math.min(320, window.innerHeight - 16)),
            }}
            className="fixed z-[80] overflow-y-auto rounded-lg border border-ink/15 bg-surface p-1 text-ink shadow-xl"
          >
          <div
            role="group"
            aria-label={`Rate ${story.title}`}
            onMouseLeave={() => setRatingPreview(null)}
            className="flex items-center justify-center gap-0.5 border-b border-ink/10 px-2 py-2"
          >
            {Array.from({ length: 5 }, (_, index) => {
              const halfRating = index + 0.5;
              const fullRating = index + 1;
              const fill = Math.max(
                0,
                Math.min(1, ratingToShow - index)
              );

              return (
                <span key={index} className="relative block h-6 w-6">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="pointer-events-none absolute inset-0 m-auto h-5 w-5"
                  >
                    <path
                      d={starPath}
                      fill="currentColor"
                      className="text-green-500"
                      style={{
                        clipPath: `inset(0 ${100 - fill * 100}% 0 0)`,
                      }}
                    />
                    <path
                      d={starPath}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      className={
                        rating !== null || ratingPreview !== null
                          ? "text-green-500"
                          : "text-ink-muted"
                      }
                    />
                  </svg>
                  {signedIn ? (
                    <>
                      <button
                        type="button"
                        role="menuitemradio"
                        aria-label={`Rate ${story.title} ${halfRating} out of 5`}
                        aria-checked={rating === halfRating}
                        disabled={ratingSaving}
                        onMouseEnter={() => setRatingPreview(halfRating)}
                        onFocus={() => setRatingPreview(halfRating)}
                        onBlur={() => setRatingPreview(null)}
                        onClick={() => saveRating(halfRating)}
                        className="absolute inset-y-0 left-0 z-10 w-1/2 cursor-pointer rounded-l-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-wait"
                      />
                      <button
                        type="button"
                        role="menuitemradio"
                        aria-label={`Rate ${story.title} ${fullRating} out of 5`}
                        aria-checked={rating === fullRating}
                        disabled={ratingSaving}
                        onMouseEnter={() => setRatingPreview(fullRating)}
                        onFocus={() => setRatingPreview(fullRating)}
                        onBlur={() => setRatingPreview(null)}
                        onClick={() => saveRating(fullRating)}
                        className="absolute inset-y-0 right-0 z-10 w-1/2 cursor-pointer rounded-r-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-wait"
                      />
                    </>
                  ) : (
                    <>
                      <Link
                        href={loginHref}
                        role="menuitem"
                        aria-label={`Log in to rate ${story.title}`}
                        className="absolute inset-y-0 left-0 z-10 w-1/2"
                      />
                      <Link
                        href={loginHref}
                        role="menuitem"
                        aria-label={`Log in to rate ${story.title}`}
                        className="absolute inset-y-0 right-0 z-10 w-1/2"
                      />
                    </>
                  )}
                </span>
              );
            })}
          </div>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenuOpen(false);
              setPanel("activity");
            }}
            className={buttonClass}
          >
            Show your activity
          </button>
          {signedIn && (
            <div role="none">
              <QuickLogControl
                variant="story"
                initialStory={{
                  ...story,
                  also_known_as: null,
                  liked,
                  review: {
                    rating: rating ?? 0,
                    review_text: reviewText,
                    read_before: false,
                    read_on: null,
                  },
                }}
                onSaved={(nextRating, nextReviewText) => {
                  setRating(nextRating);
                  setReviewText(nextReviewText);
                  setLibraryStatus("completed");
                }}
                onLiked={updateLiked}
                onDialogOpen={() => setQuickLogOpen(true)}
                onDialogClose={() => {
                  setQuickLogOpen(false);
                  setMenuOpen(false);
                }}
              />
            </div>
          )}
          {signedIn ? (
            <button
              type="button"
              role="menuitem"
              onClick={addToLibrary}
              disabled={saving || libraryStatus === "plan_to_read"}
              className={`${buttonClass} disabled:cursor-default disabled:opacity-60`}
            >
              {libraryStatus === "plan_to_read"
                ? "Already in library"
                : "Add to library"}
            </button>
          ) : (
            <Link
              role="menuitem"
              href={loginHref}
              className={buttonClass}
            >
              Log in to add to your library
            </Link>
          )}
          {signedIn ? (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setError("");
                setMenuOpen(false);
                setPanel("add-lists");
              }}
              className={buttonClass}
            >
              Add to lists…
            </button>
          ) : (
            <Link
              role="menuitem"
              href={loginHref}
              className={buttonClass}
            >
              Log in to add to lists
            </Link>
          )}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenuOpen(false);
              setPanel("show-lists");
            }}
            className={buttonClass}
          >
            Show in lists
          </button>
          {error && (
            <p role="alert" className="px-3 py-2 text-xs text-danger">
              {error}
            </p>
          )}
          </div>,
          document.body
        )}

      {panel && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPanel(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label={dialogTitle}
            className="w-full max-w-lg overflow-hidden rounded-xl border border-ink/10 bg-surface text-ink shadow-2xl"
          >
            <header className="flex items-center justify-between gap-4 border-b border-ink/10 px-5 py-4">
              <h2 className="font-semibold">{dialogTitle}</h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setPanel(null)}
                className="rounded px-2 py-1 text-xl leading-none text-ink-muted hover:bg-ink/10"
              >
                ×
              </button>
            </header>

            {panel === "activity" ? (
              <div className="space-y-4 p-5">
                {!signedIn ? (
                  <p className="text-sm text-ink-muted">
                    <Link
                      className="text-accent-ink hover:underline"
                      href={`/login?next=${encodeURIComponent(`/media/${story.slug}`)}`}
                    >
                      Log in
                    </Link>{" "}
                    to see your rating and library activity.
                  </p>
                ) : data.activityError ? (
                  <p role="alert" className="text-sm text-danger">
                    Your activity could not be loaded. Please refresh and try again.
                  </p>
                ) : (
                  <>
                    <p className="text-sm">
                      Your rating:{" "}
                      <strong>
                        {rating === null ? "Not rated yet" : `★ ${rating} / 5`}
                      </strong>
                    </p>
                    <p className="text-sm">
                      Like: <strong>{liked ? "Liked" : "Not liked"}</strong>
                    </p>
                    <p className="text-sm">
                      Library:{" "}
                      <strong>
                        {libraryStatus
                          ? statusLabels[libraryStatus] ?? libraryStatus
                          : "Not in your library"}
                      </strong>
                    </p>
                    {reviewText && (
                      <p className="whitespace-pre-wrap rounded-lg bg-raised p-3 text-sm text-ink-muted">
                        {reviewText}
                      </p>
                    )}
                  </>
                )}
                <Link
                  href={`/media/${story.slug}`}
                  className="inline-block rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-black hover:bg-accent-hover"
                >
                  View story
                </Link>
              </div>
            ) : panel === "add-lists" ? (
              <div className="p-5">
                {data.listsError ? (
                  <p role="alert" className="text-sm text-danger">
                    Your lists could not be loaded. Please refresh and try again.
                  </p>
                ) : (
                  <>
                    <div
                      role="group"
                      aria-label="List visibility"
                      className="mb-4 grid grid-cols-2 rounded-full bg-ink/10 p-1"
                    >
                      {(["public", "private"] as const).map((visibility) => (
                        <button
                          key={visibility}
                          type="button"
                          aria-pressed={listVisibility === visibility}
                          onClick={() => setListVisibility(visibility)}
                          className={`rounded-full px-3 py-2 text-sm font-semibold capitalize ${
                            listVisibility === visibility
                              ? "bg-accent text-black"
                              : "text-ink-muted hover:text-ink"
                          }`}
                        >
                          {visibility}
                        </button>
                      ))}
                    </div>
                    <ul className="max-h-64 divide-y divide-ink/10 overflow-y-auto">
                      {lists
                        .filter((list) =>
                          listVisibility === "public"
                            ? list.visibility === "public"
                            : list.visibility !== "public"
                        )
                        .map((list) => {
                          const added = ownListIds.includes(list.id);
                          return (
                            <li
                              key={list.id}
                              className="flex items-center justify-between gap-3 py-3"
                            >
                              <span className="min-w-0 truncate text-sm">
                                {list.title}
                                {list.visibility !== listVisibility && (
                                  <span className="ml-2 text-xs capitalize text-ink-faint">
                                    {list.visibility}
                                  </span>
                                )}
                              </span>
                              <button
                                type="button"
                                onClick={() => addToList(list.id)}
                                disabled={added || saving}
                                className="shrink-0 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-black hover:bg-accent-hover disabled:cursor-default disabled:opacity-60"
                              >
                                {added ? "Added" : saving ? "Adding…" : "Add"}
                              </button>
                            </li>
                          );
                        })}
                    </ul>
                    {!lists.some((list) =>
                      listVisibility === "public"
                        ? list.visibility === "public"
                        : list.visibility !== "public"
                    ) && (
                      <p className="py-4 text-sm text-ink-muted">
                        No {listVisibility} lists yet.
                      </p>
                    )}
                    {error && (
                      <p role="alert" className="mt-3 text-sm text-danger">
                        {error}
                      </p>
                    )}
                    <Link
                      href={`/lists/new?add=${story.id}`}
                      className="mt-4 inline-block text-sm text-accent-ink hover:underline"
                    >
                      + Create a new list with this story
                    </Link>
                  </>
                )}
              </div>
            ) : (
              <div className="p-5">
                {data.listsError ? (
                  <p role="alert" className="text-sm text-danger">
                    The lists for this story could not be loaded. Please refresh and try again.
                  </p>
                ) : includedLists.length > 0 ? (
                  <ul className="divide-y divide-ink/10">
                    {includedLists.map((list) => (
                      <li key={list.id} className="py-3">
                        <Link
                          href={`/lists/${list.id}`}
                          className="font-medium text-accent-ink hover:underline"
                        >
                          {list.title}
                        </Link>
                        {list.visibility !== "public" && (
                          <span className="ml-2 text-xs text-ink-faint">
                            {list.visibility}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-ink-muted">
                    This story is not in any lists you can view.
                  </p>
                )}
              </div>
            )}
          </section>
        </div>
      )}
    </>
  );
}
