// Turns AniList and MyAnimeList data into one shape. Free of server imports so
// it can be unit tested directly.

export type ReadingStatus =
  | "reading"
  | "completed"
  | "on_hold"
  | "dropped"
  | "plan_to_read";

export type ImportEntry = {
  titles: string[];
  status: ReadingStatus;
  progress: number;
  total: number | null;
  mediaType: string | null;
};

export const maxImportEntries = 1000;
export const importBatchSize = 6;

const statuses: Record<string, ReadingStatus> = {
  // AniList
  CURRENT: "reading",
  REPEATING: "reading",
  COMPLETED: "completed",
  PAUSED: "on_hold",
  DROPPED: "dropped",
  PLANNING: "plan_to_read",
  // MyAnimeList
  Reading: "reading",
  Completed: "completed",
  "On-Hold": "on_hold",
  Dropped: "dropped",
  "Plan to Read": "plan_to_read",
};

const mediaTypes = ["manga", "manhwa", "manhua", "light_novel"];

const toCount = (value: unknown) => {
  const count = Math.floor(Number(value));
  return Number.isFinite(count) && count > 0 ? Math.min(count, 100_000) : 0;
};

function uniqueEntries(entries: ImportEntry[]) {
  const seen = new Set<string>();

  return entries.filter((entry) => {
    const key = `${entry.titles[0]}|${entry.mediaType}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

type AniListEntry = {
  status?: string;
  progress?: number;
  media?: {
    title?: Record<"romaji" | "english" | "native", string | null>;
    format?: string | null;
    countryOfOrigin?: string | null;
    chapters?: number | null;
  };
};

export function fromAniList(entries: AniListEntry[]): ImportEntry[] {
  const typeByCountry: Record<string, string> = {
    KR: "manhwa",
    CN: "manhua",
    TW: "manhua",
  };

  return uniqueEntries(
    entries.flatMap(({ status, progress, media }) => {
      const { romaji, english, native } = media?.title ?? {};
      const titles = [romaji, english, native].filter(
        (title): title is string => Boolean(title?.trim())
      );
      if (titles.length === 0) return [];

      return [
        {
          titles,
          status: statuses[status ?? ""] ?? "plan_to_read",
          progress: toCount(progress),
          total: toCount(media?.chapters) || null,
          mediaType:
            media?.format === "NOVEL"
              ? "light_novel"
              : (typeByCountry[media?.countryOfOrigin ?? ""] ?? "manga"),
        },
      ];
    })
  );
}

export function parseMalExport(xml: string): ImportEntry[] {
  const read = (block: string, tag: string) => {
    const match = block.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`));
    return (match?.[1] ?? "")
      .replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, "$1")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#0?39;|&apos;/g, "'")
      .replace(/&amp;/g, "&")
      .trim();
  };

  return uniqueEntries(
    (xml.match(/<manga>[\s\S]*?<\/manga>/g) ?? []).flatMap((block) => {
      const title = read(block, "manga_title") || read(block, "series_title");
      if (!title) return [];

      return [
        {
          titles: [title],
          status: statuses[read(block, "my_status")] ?? "plan_to_read",
          progress: toCount(read(block, "my_read_chapters")),
          total: toCount(read(block, "manga_chapters")) || null,
          mediaType: null,
        },
      ];
    })
  );
}

// Batches come back from the browser, so they are checked again.
export function cleanBatch(value: unknown): ImportEntry[] {
  if (!Array.isArray(value)) return [];

  return value.slice(0, importBatchSize).flatMap((entry) => {
    const titles = (Array.isArray(entry?.titles) ? entry.titles : [])
      .filter((title: unknown) => typeof title === "string" && title.trim())
      .slice(0, 3)
      .map((title: string) => title.trim().slice(0, 300));
    const status = Object.values(statuses).find((s) => s === entry?.status);
    if (titles.length === 0 || !status) return [];

    const progress = toCount(entry.progress);
    const total = toCount(entry.total);

    return [
      {
        titles,
        status,
        progress,
        total: total >= progress && total > 0 ? total : null,
        mediaType: mediaTypes.includes(entry.mediaType)
          ? entry.mediaType
          : null,
      },
    ];
  });
}
