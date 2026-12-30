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
            className="rounded-full border border-white/10 px-3 py-1.5 text-sm text-gray-300 hover:border-white/30"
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
        <p className="rounded-lg border border-[#e6a23c]/20 bg-[#e6a23c]/5 p-3 text-sm text-gray-300">
          A moderator flagged this review for a second review. You can still
          edit or delete it, but can’t remove the spoiler mark.
        </p>
        <p className="whitespace-pre-wrap text-sm leading-7 text-gray-300">
          {text}
        </p>
      </div>
    );
  }

  if (isOwner || !containsSpoilers || !hideSpoilers || revealed) {
    return (
      <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-gray-300">
        {text}
      </p>
    );
  }

  return (
    <div className="mt-3 rounded-lg border border-white/10 bg-[#242424] p-4">
      <p className="text-sm font-semibold text-gray-200">🤢 Spoiler</p>
      <p className="mt-1 text-sm text-gray-400">
        This review contains spoilers.
      </p>
      <button
        type="button"
        onClick={() => setRevealed(true)}
        className="mt-3 rounded-lg border border-white/20 px-3 py-1.5 text-sm text-white hover:bg-white/5"
      >
        Reveal spoiler
      </button>
    </div>
  );
}
