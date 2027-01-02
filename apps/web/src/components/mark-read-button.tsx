"use client";

import Link from "next/link";
import { useState } from "react";
import { markStoryReadFromHome } from "../app/media/[slug]/actions";
import { BookOpenIcon } from "./story-icons";

export default function MarkReadButton({
  mediaId,
  slug,
  signedIn,
  initialStatus,
  hasRating,
}: {
  mediaId: string;
  slug: string;
  signedIn: boolean;
  initialStatus: string | null;
  hasRating: boolean;
}) {
  const [status, setStatus] = useState(initialStatus);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const hasRead =
    hasRating || status === "reading" || status === "completed";

  async function markAsRead() {
    if (saving || status === "completed") return;
    setSaving(true);
    setError("");
    try {
      const result = await markStoryReadFromHome(mediaId, slug);
      if (result.error) {
        setError(result.error);
      } else {
        setStatus("completed");
      }
    } catch {
      setError("Unable to mark this story as read. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      {signedIn ? (
        <button
          type="button"
          aria-pressed={hasRead}
          disabled={saving || status === "completed"}
          onClick={markAsRead}
          className={`flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition disabled:cursor-default disabled:opacity-70 ${
            hasRead
              ? "border-accent bg-accent/15 text-accent-ink"
              : "border-ink/20 text-ink-soft hover:bg-ink/10"
          }`}
        >
          <BookOpenIcon />
          {status === "completed" || hasRating
            ? "Read"
            : status === "reading"
              ? "Currently reading"
              : saving
                ? "Marking read…"
                : "Mark as read"}
        </button>
      ) : (
        <Link
          href={`/login?next=${encodeURIComponent(`/media/${slug}`)}`}
          className="flex items-center gap-2 rounded-full border border-ink/20 px-4 py-2 text-sm font-semibold text-ink-soft transition hover:bg-ink/10"
        >
          <BookOpenIcon />
          Log in to mark as read
        </Link>
      )}
      {error && (
        <p role="alert" className="w-full text-sm text-danger">
          {error}
        </p>
      )}
    </>
  );
}
