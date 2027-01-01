"use client";

import { startTransition, useOptimistic, useState } from "react";
import { setMediaLike } from "../app/media/[slug]/actions";
import { HeartIcon } from "./story-icons";

export default function LikeButton({
  mediaId,
  slug,
  liked: savedLiked,
  likes: savedLikes,
}: {
  mediaId: string;
  slug: string;
  liked: boolean;
  likes: number;
}) {
  // Show the change straight away; React reverts it if saving fails.
  const [{ liked, likes }, applyLike] = useOptimistic(
    { liked: savedLiked, likes: savedLikes },
    (current, next: boolean) =>
      current.liked === next
        ? current
        : { liked: next, likes: current.likes + (next ? 1 : -1) }
  );
  const [error, setError] = useState("");

  function toggle() {
    const next = !liked;
    setError("");
    startTransition(async () => {
      applyLike(next);
      const result = await setMediaLike(mediaId, slug, next);
      if (result.error) setError(result.error);
    });
  }

  return (
    <>
      <button
        type="button"
        aria-pressed={liked}
        onClick={toggle}
        className={`flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition ${
          liked
            ? "border-accent bg-accent/15 text-accent-ink"
            : "border-ink/20 text-ink-soft hover:bg-ink/10"
        }`}
      >
        <HeartIcon filled={liked} />
        {liked ? "Liked" : "Like"}
        <span className="text-ink-muted">{likes.toLocaleString("en")}</span>
      </button>
      {error && (
        <p role="alert" className="w-full text-sm text-danger">
          {error}
        </p>
      )}
    </>
  );
}
