import "server-only";

import { unstable_cache } from "next/cache";
import { createClient as createSupabaseAdminClient } from "@supabase/supabase-js";

export type CatalogShelfItem = {
  id: string;
  title: string;
  slug: string;
  media_type: string;
  cover_url: string | null;
  release_year: number | null;
  content_rating: string;
};

export type CatalogPageResult = {
  items: CatalogShelfItem[];
  hasMore: boolean;
};

export class CatalogSyncError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CatalogSyncError";
  }
}

type FeedType = {
  sourceType: string;
  mediaType: string;
};

type SearchRow = {
  series_id?: number | string;
  record?: {
    series_id?: number | string;
  };
};

type MangaUpdatesSeries = {
  series_id?: number | string;
  title?: string;
  type?: string;
  description?: string | null;
  associated?: { title?: string }[];
  image?: {
    url?: string | { original?: string | null; thumb?: string | null } | null;
  } | null;
  year?: number | string | null;
  completed?: boolean;
  status?: string | null;
  genres?: { genre?: string }[];
  categories?: { category?: string }[];
};

const feedTypes: FeedType[] = [
  { sourceType: "Manga", mediaType: "manga" },
  { sourceType: "Manhwa", mediaType: "manhwa" },
  { sourceType: "Manhua", mediaType: "manhua" },
  { sourceType: "Novel", mediaType: "light_novel" },
];

const catalogPageSize = 25;
const homeShelfSize = catalogPageSize;

async function getRankedIds(sourceType: string): Promise<string[]> {
  const response = await fetch(
    "https://api.mangaupdates.com/v1/series/search",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        type: [sourceType],
        orderby: "rating",
        page: 1,
        perpage: catalogPageSize,
      }),
      cache: "no-store",
    }
  );

  if (!response.ok) {
    throw new CatalogSyncError(
      `MangaUpdates ${sourceType} ranking failed (${response.status}).`
    );
  }

  const body = (await response.json()) as { results?: SearchRow[] };
  const rows = Array.isArray(body.results) ? body.results : [];

  return [
    ...new Set(
      rows
        .map((row) => String(row.record?.series_id ?? row.series_id ?? ""))
        .filter((id) => /^\d{1,20}$/.test(id))
    ),
  ].slice(0, catalogPageSize);
}

async function getSeriesDetails(
  seriesId: string
): Promise<MangaUpdatesSeries> {
  const response = await fetch(
    `https://api.mangaupdates.com/v1/series/${seriesId}`,
    {
      headers: { Accept: "application/json" },
      cache: "no-store",
    }
  );

  if (!response.ok) {
    throw new CatalogSyncError(
      `MangaUpdates title ${seriesId} could not be loaded (${response.status}).`
    );
  }

  return (await response.json()) as MangaUpdatesSeries;
}

function getCoverUrl(series: MangaUpdatesSeries): string | null {
  const url = series.image?.url;

  if (typeof url === "string") return url;

  return url?.original ?? url?.thumb ?? null;
}

function getStatus(series: MangaUpdatesSeries) {
  const statusText = String(series.status ?? "").toLowerCase();

  if (series.completed) return "completed";
  if (statusText.includes("hiatus")) return "hiatus";
  if (statusText.includes("cancel")) return "cancelled";
  if (statusText.includes("ongoing") || statusText.includes("publish")) {
    return "publishing";
  }

  return null;
}

function isAdultTitle(series: MangaUpdatesSeries) {
  const labels = [
    series.title ?? "",
    series.description ?? "",
    ...(series.genres ?? []).map((item) => item.genre ?? ""),
    ...(series.categories ?? []).map((item) => item.category ?? ""),
  ]
    .join(" ")
    .replace(/<[^>]*>/g, " ");

  return /(?:\b(?:hentai|erotic(?:a)?|porn(?:ographic)?|smut)\b|\br[\s-]?18\b|18\s*\+|\badult[\s-]+only\b|\bmature audiences?\b|\b(?:explicit sex|explicit sexual content|sexual content|sexual violence|sexual assault|sexual exploitation|sexually explicit|explicit nudity|full nudity|graphic nudity|graphic violence|graphic gore|rape)\b)/i.test(
    labels
  );
}

const getCatalog = unstable_cache(
  async (showAdultContent: boolean) => {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const secretKey = process.env.SUPABASE_SECRET_KEY;

    if (!supabaseUrl || !secretKey) {
      throw new CatalogSyncError("Catalog sync needs SUPABASE_SECRET_KEY.");
    }

    const candidates = new Map<string, FeedType>();

    for (const feed of feedTypes) {
      const ids = await getRankedIds(feed.sourceType);
      for (const id of ids) {
        if (!candidates.has(id)) candidates.set(id, feed);
      }
    }

    const entries = [...candidates.entries()];
    const details: {
      id: string;
      feed: FeedType;
      series: MangaUpdatesSeries;
    }[] = [];

    for (let index = 0; index < entries.length; index += 4) {
      const batch = entries.slice(index, index + 4);

      const results = await Promise.all(
        batch.map(async ([id, feed]) => {
          const series = await getSeriesDetails(id);
          if (String(series.series_id ?? "") !== id) {
            throw new CatalogSyncError(
              `MangaUpdates returned mismatched title ${id}.`
            );
          }
          return { id, feed, series };
        })
      );

      details.push(...results);

      if (index + 4 < entries.length) {
        await new Promise((resolve) => setTimeout(resolve, 300));
      }
    }

    const rows = details.flatMap(({ id, feed, series }) => {
      const title = String(series.title ?? "").trim();
      if (!title) return [];

      const slugBase =
        title
          .normalize("NFKD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "")
          .slice(0, 140) || "story";

      const alternatives = [
        ...new Set(
          (series.associated ?? [])
            .map((item) => String(item.title ?? "").trim())
            .filter((item) => item && item !== title)
        ),
      ];

      const yearText = String(series.year ?? "");
      const yearMatch = yearText.match(/\d{4}/);
      const releaseYear = yearMatch ? Number(yearMatch[0]) : null;

      const description = series.description
        ? String(series.description)
            .replace(/<[^>]*>/g, " ")
            .replace(/\s+/g, " ")
            .trim()
            .slice(0, 10000)
        : null;

      return [
        {
          title,
          alternative_titles: alternatives,
          slug: `${slugBase}-mu-${id}`,
          description,
          media_type: feed.mediaType,
          status: getStatus(series),
          content_rating: isAdultTitle(series) ? "adult" : "teen",
          cover_url: getCoverUrl(series),
          release_year: releaseYear,
          external_source: "mangaupdates",
          external_id: id,
        },
      ];
    });

    if (rows.length === 0) {
      return Object.fromEntries(
        feedTypes.map((feed) => [feed.mediaType, [] as CatalogShelfItem[]])
      ) as Record<string, CatalogShelfItem[]>;
    }

    const admin = createSupabaseAdminClient(supabaseUrl, secretKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    const { error: upsertError } = await admin.from("media").upsert(rows, {
      onConflict: "external_source,external_id",
      ignoreDuplicates: false,
    });

    if (upsertError) {
      throw new CatalogSyncError(`Catalog sync failed: ${upsertError.message}`);
    }

    const adultExternalIds = new Set(
      rows
        .filter((row) => row.content_rating === "adult")
        .map((row) => row.external_id)
    );

    const { data: catalogRows, error: catalogError } = await admin
      .from("media")
      .select(
        "id, title, slug, media_type, cover_url, release_year, external_id, content_rating"
      )
      .eq("external_source", "mangaupdates")
      .in(
        "external_id",
        rows.map((row) => row.external_id)
      );

    if (catalogError) {
      throw new CatalogSyncError(
        `Catalog lookup failed: ${catalogError.message}`
      );
    }

    const rankByExternalId = new Map(
      rows.map((row, index) => [row.external_id, index])
    );

    return Object.fromEntries(
      feedTypes.map((feed) => [
        feed.mediaType,
        (catalogRows ?? [])
          .filter(
            (row) =>
              row.media_type === feed.mediaType &&
              (showAdultContent ||
                (row.content_rating !== "adult" &&
                  !adultExternalIds.has(row.external_id ?? "")))
          )
          .sort(
            (a, b) =>
              (rankByExternalId.get(a.external_id ?? "") ??
                Number.MAX_SAFE_INTEGER) -
              (rankByExternalId.get(b.external_id ?? "") ??
                Number.MAX_SAFE_INTEGER)
          )
          .slice(0, homeShelfSize)
          .map((row) => ({
            id: row.id,
            title: row.title,
            slug: row.slug,
            media_type: row.media_type,
            cover_url: row.cover_url,
            release_year: row.release_year,
            content_rating: row.content_rating,
          })),
      ])
    ) as Record<string, CatalogShelfItem[]>;
  },
  ["mangaupdates-automatic-home-catalog-v7"],
  { revalidate: 60 * 60 * 24 }
);

export async function getMangaUpdatesHomeCatalog(
  showAdultContent = false
) {
  return getCatalog(showAdultContent);
}

const sourceTypeByMediaType: Record<string, string> = {
  manga: "Manga",
  manhwa: "Manhwa",
  manhua: "Manhua",
  light_novel: "Novel",
};

async function loadMangaUpdatesCatalogPage(
  mediaType: string,
  page: number,
  query: string,
  showAdultContent: boolean
): Promise<CatalogPageResult> {
  const sourceType = sourceTypeByMediaType[mediaType];

  if (!sourceType) {
    return { items: [], hasMore: false };
  }

  const response = await fetch(
    "https://api.mangaupdates.com/v1/series/search",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        search: query || undefined,
        stype: "title",
        type: [sourceType],
        orderby: "rating",
        page,
        perpage: catalogPageSize,
      }),
      cache: "no-store",
    }
  );

  if (!response.ok) {
    throw new CatalogSyncError(
      `MangaUpdates search failed (${response.status}).`
    );
  }

  const body = (await response.json()) as { results?: SearchRow[] };
  const searchRows = Array.isArray(body.results) ? body.results : [];
  const ids = [
    ...new Set(
      searchRows
        .map((row) => String(row.record?.series_id ?? row.series_id ?? ""))
        .filter((id) => /^\d{1,20}$/.test(id))
    ),
  ];

  const details: { id: string; series: MangaUpdatesSeries }[] = [];

  for (let index = 0; index < ids.length; index += 4) {
    const batch = ids.slice(index, index + 4);
    const results = await Promise.all(
      batch.map(async (id) => {
        const series = await getSeriesDetails(id);
        if (String(series.series_id ?? "") !== id) {
          throw new CatalogSyncError(
            `MangaUpdates returned mismatched title ${id}.`
          );
        }
        return { id, series };
      })
    );

    details.push(...results);

    if (index + 4 < ids.length) {
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
  }

  const rows = details.flatMap(({ id, series }) => {
    const title = String(series.title ?? "").trim();
    if (
      !title ||
      (query && !title.toLowerCase().includes(query.toLowerCase()))
    ) {
      return [];
    }

    const slugBase =
      title
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 140) || "story";

    const alternativeTitles = [
      ...new Set(
        (series.associated ?? [])
          .map((item) => String(item.title ?? "").trim())
          .filter((item) => item && item !== title)
      ),
    ];

    const yearMatch = String(series.year ?? "").match(/\d{4}/);
    const releaseYear = yearMatch ? Number(yearMatch[0]) : null;

    const description = series.description
      ? String(series.description)
          .replace(/<[^>]*>/g, " ")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 10000)
      : null;

    return [
      {
        title,
        alternative_titles: alternativeTitles,
        slug: `${slugBase}-mu-${id}`,
        description,
        media_type: mediaType,
        status: getStatus(series),
        content_rating: isAdultTitle(series) ? "adult" : "teen",
        cover_url: getCoverUrl(series),
        release_year: releaseYear,
        external_source: "mangaupdates",
        external_id: id,
      },
    ];
  });

  if (rows.length === 0) {
    return {
      items: [],
      hasMore: page < 100 && searchRows.length === catalogPageSize,
    };
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!supabaseUrl || !secretKey) {
    throw new CatalogSyncError("Catalog sync needs SUPABASE_SECRET_KEY.");
  }

  const admin = createSupabaseAdminClient(supabaseUrl, secretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  const matchingIds = rows.map((row) => row.external_id);

  if (rows.length > 0) {
    const { error: upsertError } = await admin.from("media").upsert(rows, {
      onConflict: "external_source,external_id",
      ignoreDuplicates: false,
    });

    if (upsertError) {
      throw new CatalogSyncError(`Catalog sync failed: ${upsertError.message}`);
    }
  }

  const { data: catalogRows, error: catalogError } = await admin
    .from("media")
    .select(
      "id, title, slug, media_type, cover_url, release_year, external_id, content_rating"
    )
    .eq("external_source", "mangaupdates")
    .in("external_id", matchingIds);

  if (catalogError) {
    throw new CatalogSyncError(
      `Catalog lookup failed: ${catalogError.message}`
    );
  }

  const rowsByExternalId = new Map(
    (catalogRows ?? []).map((row) => [row.external_id, row])
  );
  const adultExternalIds = new Set(
    rows
      .filter((row) => row.content_rating === "adult")
      .map((row) => row.external_id)
  );

  const items = matchingIds.flatMap((id) => {
    const row = rowsByExternalId.get(id);

    if (
      !row ||
      row.media_type !== mediaType ||
      (!showAdultContent &&
        (row.content_rating === "adult" || adultExternalIds.has(id)))
    ) {
      return [];
    }

    return [
      {
        id: row.id,
        title: row.title,
        slug: row.slug,
        media_type: row.media_type,
        cover_url: row.cover_url,
        release_year: row.release_year,
        content_rating: row.content_rating,
      },
    ];
  });

  return {
    items,
    hasMore: page < 100 && searchRows.length === catalogPageSize,
  };
}

const getCachedMangaUpdatesCatalogPage = unstable_cache(
  loadMangaUpdatesCatalogPage,
  ["mangaupdates-category-page-v7"],
  { revalidate: 60 * 60 * 24 }
);

export async function getMangaUpdatesCatalogPage(
  mediaType: string,
  page: number,
  query = "",
  showAdultContent = false
) {
  const safePage = Math.max(1, Math.min(100, Math.floor(page)));
  const safeQuery = query.trim().slice(0, 100);

  const requestedTypes =
    mediaType === "all"
      ? Object.keys(sourceTypeByMediaType)
      : sourceTypeByMediaType[mediaType]
        ? [mediaType]
        : [];

  if (requestedTypes.length === 0) {
    return { items: [], hasMore: false };
  }

  const results = await Promise.all(
    requestedTypes.map((type) =>
      getCachedMangaUpdatesCatalogPage(
        type,
        safePage,
        safeQuery,
        showAdultContent
      )
    )
  );

  return {
    items: results
      .flatMap((result) => result.items)
      .sort((a, b) => {
        if (!safeQuery) {
          return a.title.localeCompare(b.title);
        }

        const normalizedQuery = safeQuery.toLowerCase();
        const matchRank = (title: string) => {
          const normalizedTitle = title.toLowerCase();
          if (normalizedTitle === normalizedQuery) return 0;
          if (normalizedTitle.startsWith(normalizedQuery)) return 1;
          return 2;
        };

        return (
          matchRank(a.title) - matchRank(b.title) ||
          a.title.localeCompare(b.title)
        );
      }),
    hasMore: results.some((result) => result.hasMore),
  };
}
