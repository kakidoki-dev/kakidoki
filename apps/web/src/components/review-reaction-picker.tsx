"use client";

import { useOptimistic, useRef, useState } from "react";
import type {
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
} from "react";
import { reportUnmarkedSpoiler } from "../app/media/[slug]/actions";
import { toggleReviewReaction } from "../app/media/[slug]/actions";

export type ReactionType = "heart" | "sad" | "funny" | "angry";
export type ReactionCounts = Record<ReactionType, number>;

const options: { type: ReactionType; emoji: string; label: string }[] = [
  { type: "heart", emoji: "❤️", label: "Heart" },
  { type: "sad", emoji: "😢", label: "Sad" },
  { type: "funny", emoji: "😂", label: "Funny" },
  { type: "angry", emoji: "😡", label: "Angry" },
];

const reportLabels: Record<string, string> = {
  pending: "Report pending",
  confirmed: "Report accepted",
  rejected: "Report reviewed",
};

type Props = {
  mediaId: string;
  slug: string;
  reviewId: string;
  counts: ReactionCounts;
  myReaction: ReactionType | null;
  disabled: boolean;
  canReport: boolean;
  reportStatus: string | null;
};

export default function ReviewReactionPicker({
  mediaId,
  slug,
  reviewId,
  counts: savedCounts,
  myReaction: savedReaction,
  disabled,
  canReport,
  reportStatus,
}: Props) {
  // Show the new reaction straight away; React reverts it if saving fails.
  const [{ counts, myReaction }, applyReaction] = useOptimistic(
    { counts: savedCounts, myReaction: savedReaction },
    (current, chosen: ReactionType) => {
      const next = { ...current.counts };
      if (current.myReaction) next[current.myReaction] -= 1;
      if (current.myReaction === chosen) {
        return { counts: next, myReaction: null };
      }
      next[chosen] += 1;
      return { counts: next, myReaction: chosen };
    }
  );
  const [open, setOpen] = useState(false);
  const [showCounts, setShowCounts] = useState(false);
  const [shareStatus, setShareStatus] = useState("");
  const pressTimer = useRef<number | null>(null);
  const closeTimer = useRef<number | null>(null);
  const longPressTriggered = useRef(false);

  function keepMenuOpen() {
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
    setOpen(true);
  }

  function scheduleMenuClose() {
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current);
    }
    closeTimer.current = window.setTimeout(() => {
      setOpen(false);
      closeTimer.current = null;
    }, 300);
  }

  function clearPressTimer() {
    if (pressTimer.current !== null) {
      window.clearTimeout(pressTimer.current);
      pressTimer.current = null;
    }
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLButtonElement>) {
    if (disabled || event.pointerType !== "touch") return;

    longPressTriggered.current = false;
    pressTimer.current = window.setTimeout(() => {
      longPressTriggered.current = true;
      setOpen(true);
    }, 500);
  }

  function handleHeartClick(event: ReactMouseEvent<HTMLButtonElement>) {
    if (longPressTriggered.current) {
      event.preventDefault();
      longPressTriggered.current = false;
    }
  }

  async function react(formData: FormData) {
    applyReaction(formData.get("reactionType") as ReactionType);
    setOpen(false);
    await toggleReviewReaction(formData);
  }

  async function handleShare() {
    const url =
      `${window.location.origin}/media/${encodeURIComponent(slug)}` +
      `#review-${encodeURIComponent(reviewId)}`;

    try {
      if (navigator.share) {
        await navigator.share({
          title: "KakiDoki review",
          text: "Check out this review on KakiDoki",
          url,
        });
      } else {
        await navigator.clipboard.writeText(url);
        setShareStatus("Link copied");
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setShareStatus("Could not share link");
    }
  }

  const selectedOption = myReaction
    ? options.find((option) => option.type === myReaction) ?? options[0]
    : null;

  const displayedOption = selectedOption ?? options[0];
  const primaryType = displayedOption.type;
  const totalCount = counts.heart + counts.sad + counts.funny + counts.angry;
  const activeOptions = options.filter(({ type }) => counts[type] > 0);

  return (
    <div className="mt-4 flex w-full items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        {/* Heart button and hover/long-press reaction picker */}
        <div
          className="relative inline-flex"
          onPointerEnter={(event) => {
            if (event.pointerType === "mouse") keepMenuOpen();
          }}
          onPointerLeave={(event) => {
            if (event.pointerType === "mouse") scheduleMenuClose();
          }}
        >
          <form action={react}>
            <input type="hidden" name="mediaId" value={mediaId} />
            <input type="hidden" name="slug" value={slug} />
            <input type="hidden" name="reviewId" value={reviewId} />
            <input type="hidden" name="reactionType" value={primaryType} />

            <button
              type="submit"
              disabled={disabled}
              aria-label={`${displayedOption.label} reaction`}
              aria-expanded={open}
              aria-controls={`reaction-menu-${reviewId}`}
              onPointerDown={handlePointerDown}
              onPointerUp={clearPressTimer}
              onPointerCancel={clearPressTimer}
              onPointerLeave={clearPressTimer}
              onContextMenu={(event) => event.preventDefault()}
              onClick={handleHeartClick}
              aria-pressed={myReaction !== null}
              className={`rounded-full border px-3 py-1.5 text-sm text-ink-soft hover:border-ink/30 disabled:opacity-50 ${
                myReaction ? "border-accent bg-accent/15" : "border-ink/10"
              }`}
            >
              {displayedOption.emoji}
            </button>
          </form>

          {open && !disabled && (
            <div
              id={`reaction-menu-${reviewId}`}
              role="menu"
              onPointerEnter={keepMenuOpen}
              onPointerLeave={scheduleMenuClose}
              className="absolute bottom-full left-0 z-10 pb-2"
            >
              <div className="flex gap-1 rounded-lg border border-ink/10 bg-surface p-2 shadow-lg">
                {options.map(({ type, emoji, label }) => (
                  <form action={react} key={type}>
                    <input type="hidden" name="mediaId" value={mediaId} />
                    <input type="hidden" name="slug" value={slug} />
                    <input type="hidden" name="reviewId" value={reviewId} />
                    <input type="hidden" name="reactionType" value={type} />

                    <button
                      type="submit"
                      role="menuitem"
                      aria-label={label}
                      title={label}
                      className="rounded px-2 py-2 hover:bg-ink/10"
                    >
                      {emoji}
                    </button>
                  </form>
                ))}
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={handleShare}
          className="rounded-full px-3 py-1.5 text-sm text-ink-muted hover:bg-ink/5 hover:text-ink"
        >
          Share
        </button>

        {shareStatus && (
          <span role="status" className="text-xs text-ink-muted">
            {shareStatus}
          </span>
        )}
      </div>

      {/* Right-side report action, reaction total, and breakdown */}
      {(canReport || totalCount > 0) && (
        <div className="relative flex flex-col items-end gap-1">
          {canReport &&
            (reportStatus ? (
              <span className="px-2 py-1 text-xs text-ink-faint">
                {reportLabels[reportStatus] ?? "Reported"}
              </span>
            ) : (
              <form action={reportUnmarkedSpoiler}>
                <input type="hidden" name="mediaId" value={mediaId} />
                <input type="hidden" name="slug" value={slug} />
                <input type="hidden" name="reviewId" value={reviewId} />
                <button
                  type="submit"
                  aria-label="Report this review as an unmarked spoiler"
                  title="Report as spoiler"
                  className="rounded px-2 py-1 text-sm text-ink-muted hover:bg-ink/5 hover:text-ink"
                >
                  ⚑
                </button>
              </form>
            ))}

          {totalCount > 0 && (
            <div className="relative">
              <button
                type="button"
                aria-label={`Show breakdown of ${totalCount} reactions`}
                aria-expanded={showCounts}
                aria-controls={`reaction-counts-${reviewId}`}
                onClick={() => setShowCounts((shown) => !shown)}
                className="flex items-center gap-2 rounded-full px-2 py-1 text-sm text-ink-soft hover:bg-ink/5"
              >
                <span className="flex -space-x-1">
                  {activeOptions.map(({ type, emoji }) => (
                    <span
                      key={type}
                      aria-hidden="true"
                      className="flex h-6 w-6 items-center justify-center rounded-full border border-surface bg-raised text-xs"
                    >
                      {emoji}
                    </span>
                  ))}
                </span>
                <span>{totalCount}</span>
              </button>

              {showCounts && (
                <div
                  id={`reaction-counts-${reviewId}`}
                  className="absolute bottom-full right-0 z-20 mb-2 min-w-36 rounded-lg border border-ink/10 bg-surface p-3 shadow-lg"
                >
                  {activeOptions.map(({ type, emoji, label }) => (
                    <div
                      key={type}
                      className="flex items-center justify-between gap-4 py-1 text-sm text-ink-soft"
                    >
                      <span>
                        {emoji} {label}
                      </span>
                      <span>{counts[type]}</span>
                    </div>
                  ))}
                  <div className="mt-2 border-t border-ink/10 pt-2 text-sm font-semibold text-ink">
                    Total: {totalCount}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
