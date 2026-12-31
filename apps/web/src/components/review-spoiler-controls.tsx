"use client";

import { createContext, useContext, useState } from "react";
import type { ReactNode } from "react";

const SpoilerContext = createContext({
  hideSpoilers: true,
  toggleSpoilers: () => {},
});

export function ReviewSpoilerProvider({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const [hideSpoilers, setHideSpoilers] = useState(true);

  return (
    <SpoilerContext.Provider
      value={{
        hideSpoilers,
        toggleSpoilers: () => setHideSpoilers((hidden) => !hidden),
      }}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-semibold">{title}</h3>
          <button
            type="button"
            aria-pressed={hideSpoilers}
            onClick={() => setHideSpoilers((hidden) => !hidden)}
            className="rounded-full border border-ink/10 px-3 py-1.5 text-sm text-ink-soft hover:border-ink/30"
          >
            Hide Spoilers: {hideSpoilers ? "ON" : "OFF"}
          </button>
        </div>
        {children}
      </div>
    </SpoilerContext.Provider>
  );
}

export function SpoilerReviewText({
  text,
  containsSpoilers,
  isOwner,
  spoilerPendingReview,
}: {
  text: string;
  containsSpoilers: boolean;
  isOwner: boolean;
  spoilerPendingReview: boolean;
}) {
  const { hideSpoilers } = useContext(SpoilerContext);
  const [revealed, setRevealed] = useState(false);

  if (isOwner && spoilerPendingReview) {
    return (
      <div className="mt-3 space-y-3">
        <p className="rounded-lg border border-accent/20 bg-accent/5 p-3 text-sm text-ink-soft">
          A moderator flagged this review for a second review. You can still
          edit or delete it, but can’t remove the spoiler mark.
        </p>
        <p className="whitespace-pre-wrap text-sm leading-7 text-ink-soft">
          {text}
        </p>
      </div>
    );
  }

  if (isOwner || !containsSpoilers || !hideSpoilers || revealed) {
    return (
      <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-ink-soft">
        {text}
      </p>
    );
  }

  return (
    <div className="mt-3 rounded-lg border border-ink/10 bg-raised p-4">
      <p className="text-sm font-semibold text-ink-soft">🤢 Spoiler</p>
      <p className="mt-1 text-sm text-ink-muted">
        This review contains spoilers.
      </p>
      <button
        type="button"
        onClick={() => setRevealed(true)}
        className="mt-3 rounded-lg border border-ink/20 px-3 py-1.5 text-sm text-ink hover:bg-ink/5"
      >
        Reveal spoiler
      </button>
    </div>
  );
}
