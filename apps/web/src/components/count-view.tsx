"use client";

import { useEffect } from "react";

const storageKey = "kakidoki-viewed";
const day = 24 * 60 * 60 * 1000;

// Counts one view per story per browser per day.
export default function CountView({ mediaId }: { mediaId: string }) {
  useEffect(() => {
    try {
      const now = Date.now();
      const seen = Object.entries(
        JSON.parse(localStorage.getItem(storageKey) ?? "{}") as Record<
          string,
          number
        >
      ).filter(([, time]) => now - time < day);

      if (seen.some(([id]) => id === mediaId)) return;

      localStorage.setItem(
        storageKey,
        JSON.stringify(Object.fromEntries([...seen, [mediaId, now]]))
      );
      void fetch("/api/views", {
        method: "POST",
        body: mediaId,
        keepalive: true,
      }).catch(() => {});
    } catch {
      // Without browser storage a repeat can't be recognised, so don't count.
    }
  }, [mediaId]);

  return null;
}
