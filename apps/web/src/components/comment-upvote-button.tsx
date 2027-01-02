"use client";

import { useOptimistic, useRef, useState, useTransition } from "react";
import { setCommentUpvote } from "../app/media/[slug]/community-actions";
import { optimisticUpvote } from "../lib/comment-upvotes";

export default function CommentUpvoteButton({
  commentId, mediaId, slug, upvotes, upvotedByMe, isOwn,
}: {
  commentId: string;
  mediaId: string;
  slug: string;
  upvotes: number;
  upvotedByMe: boolean;
  isOwn: boolean;
}) {
  const [{ upvoted, count }, applyVote] = useOptimistic(
    { upvoted: upvotedByMe, count: upvotes }, optimisticUpvote
  );
  const [pending, startTransition] = useTransition();
  const inFlight = useRef(false);
  const [error, setError] = useState("");

  function vote() {
    if (inFlight.current || isOwn) return;
    inFlight.current = true;
    const next = !upvoted;
    setError("");
    startTransition(async () => {
      applyVote(next);
      try {
        const result = await setCommentUpvote(commentId, mediaId, slug, next);
        if (result.error) setError(result.error);
      } catch {
        setError("Your vote wasn’t saved. Please try again.");
      } finally {
        inFlight.current = false;
      }
    });
  }

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={pending || isOwn}
        aria-pressed={upvoted}
        aria-label={isOwn ? `${count} upvotes on your comment` : upvoted ? `Remove upvote (${count})` : `Upvote comment (${count})`}
        title={isOwn ? "You can’t upvote your own comment" : undefined}
        onClick={vote}
        className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition disabled:cursor-not-allowed disabled:opacity-60 ${
          upvoted ? "border-accent bg-accent/15 text-accent-ink" : "border-ink/20 text-ink-soft hover:bg-ink/5"
        }`}
      >
        <span aria-hidden="true">↑</span>
        {upvoted ? "Upvoted" : "Upvote"}
        <span aria-live="polite" aria-atomic="true">{count.toLocaleString("en-US")}</span>
      </button>
      {isOwn && <span className="text-xs text-ink-faint">Your comment</span>}
      {error && <p role="alert" className="w-full text-sm text-danger">{error}</p>}
    </div>
  );
}
