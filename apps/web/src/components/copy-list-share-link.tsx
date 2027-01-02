"use client";

import { useState } from "react";

export default function CopyListShareLink({
  listId,
  shareToken,
}: {
  listId: string;
  shareToken: string;
}) {
  const [shareUrl, setShareUrl] = useState("");
  const [status, setStatus] = useState("");

  async function copyLink() {
    const url = new URL(
      `/lists/${listId}?share=${shareToken}`,
      window.location.origin
    ).href;
    setShareUrl(url);
    try {
      await navigator.clipboard.writeText(url);
      setStatus("Link copied.");
    } catch {
      setStatus("Copy failed. Select and copy the link above.");
    }
  }

  return (
    <div className="flex flex-wrap items-end gap-2">
      {shareUrl && (
        <label className="min-w-60 flex-1 text-xs text-ink-muted">
          Share link
          <input
            readOnly
            value={shareUrl}
            onFocus={(event) => event.currentTarget.select()}
            className="mt-1 w-full rounded-lg border border-ink/15 bg-surface px-3 py-2 text-sm text-ink"
          />
        </label>
      )}
      <button
        type="button"
        onClick={copyLink}
        className="rounded-lg border border-ink/20 px-4 py-2 text-sm font-semibold hover:bg-ink/5"
      >
        Copy link
      </button>
      {status && (
        <span role="status" className="text-xs text-ink-muted">
          {status}
        </span>
      )}
    </div>
  );
}
