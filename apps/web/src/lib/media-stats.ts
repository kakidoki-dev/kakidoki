import type { createClient } from "./supabase/server";

export type MediaStats = {
  views: number;
  likes: number;
  readers: number | null;
};

// Null means the counts could not be loaded, so nothing should be shown.
export async function getMediaStats(
  supabase: Awaited<ReturnType<typeof createClient>>,
  mediaIds: string[]
): Promise<Map<string, MediaStats> | null> {
  if (mediaIds.length === 0) return new Map();

  const { data, error } = await supabase.rpc("media_stats", {
    p_media_ids: mediaIds,
  });

  if (error) {
    console.error("Loading story stats failed:", error.message);
    return null;
  }

  return new Map(
    (
      (data ?? []) as {
        media_id: string;
        views: number;
        likes: number;
        readers?: number | null;
      }[]
    ).map((row) => [
      row.media_id,
      {
        views: Number(row.views),
        likes: Number(row.likes),
        readers:
          row.readers == null || !Number.isFinite(Number(row.readers))
            ? null
            : Number(row.readers),
      },
    ])
  );
}
