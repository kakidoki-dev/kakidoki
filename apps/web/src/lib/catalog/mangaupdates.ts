import "server-only";

import { unstable_cache } from "next/cache";
import { after } from "next/server";
import { createClient as createSupabaseAdminClient } from "@supabase/supabase-js";
import {
  getAlternativeTitles,
  getGenres,
  getStatus,
  interleave,
  isAdultTitle,
  matchesQuery,
  rotatingPage,
  sameTitle,
  toMediaRow,
  type MangaUpdatesSeries,
} from "./series";

export type CatalogShelfItem = {
  id: string;
  title: string;
  slug: string;
  media_type: string;
  cover_url: string | null;
  release_year: number | null;
  content_rating: string;
  genres?: string[];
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

export class CatalogBusyError extends CatalogSyncError {
  constructor() {
    super("Too many MangaUpdates requests. Try again in a minute.");
    this.name = "CatalogBusyError";
  }
}

type SearchRow = {
  record?: MangaUpdatesSeries;
  hit_title?: string;
};

type CachedItem = CatalogShelfItem & {
  externalId: string;
  needsDetails: boolean;
};

const apiUrl = "https://api.mangaupdates.com/v1/series";
const catalogPageSize = 25;
const maxPage = 100;

const sourceTypeByMediaType: Record<string, string> = {
  manga: "Manga",
  manhwa: "Manhwa",
  manhua: "Manhua",
  light_novel: "Novel",
};

// Visitors choose the search text, so cap uncached loads per server instance.
// Each one costs a single MangaUpdates request; cached pages are not counted.
function createBudget(perMinute: number) {
  let times: number[] = [];

  return () => {
    const now = Date.now();
    times = times.filter((time) => now - time < 60_000);
    if (times.length >= perMinute) throw new CatalogBusyError();
    times.push(now);
  };
}

const reserveUncachedLoad = createBudget(120);
// Imports get their own share, so they cannot use up the visitors' one.
const reserveImportSearch = createBudget(90);

function createAdminClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!supabaseUrl || !secretKey) {
    throw new CatalogSyncError("Catalog sync needs SUPABASE_SECRET_KEY.");
  }

  return createSupabaseAdminClient(supabaseUrl, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

// Titles are created from search results, which lack the status and alternative
// titles. updated_at only moves past created_at once those have been filled in.
export function needsDetails(row: { created_at: string; updated_at: string }) {
  return row.created_at === row.updated_at;
}

async function searchSeries(
  sourceTypes: string[],
  page: number,
  query: string
) {
  const response = await fetch(`${apiUrl}/search`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      // Sorting a search by rating buries the title that was searched for.
      ...(query ? { search: query, stype: "title" } : { orderby: "rating" }),
      type: sourceTypes,
      page,
      perpage: catalogPageSize,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    throw new CatalogSyncError(
      `MangaUpdates ${sourceTypes.join()} search failed (${response.status}).`
    );
  }

  const body = (await response.json()) as { results?: SearchRow[] };
  return Array.isArray(body.results) ? body.results : [];
}

async function loadCatalogPage(
  mediaType: string,
  page: number,
  query: string
): Promise<{ items: CachedItem[]; hasMore: boolean }> {
  const admin = createAdminClient();
  reserveUncachedLoad();

  const results = await searchSeries(
    [sourceTypeByMediaType[mediaType]],
    page,
    query
  );
  const hasMore = page < maxPage && results.length === catalogPageSize;

  const rows = new Map(
    results.flatMap(({ record, hit_title }) => {
      const id = String(record?.series_id ?? "");
      if (!record || !/^\d{1,20}$/.test(id)) return [];
      if (query && !matchesQuery(query, [record.title, hit_title])) return [];

      const row = toMediaRow(record, id, mediaType);
      return row ? [[id, row] as const] : [];
    })
  );

  const stored = await storeRows(admin, rows);
  const genres = new Map(
    results.map(({ record }) => [
      String(record?.series_id ?? ""),
      getGenres(record ?? {}),
    ])
  );

  return {
    hasMore,
    items: [...rows.keys()].flatMap((externalId) => {
      const row = stored.get(externalId);
      if (!row || row.media_type !== mediaType) return [];

      return [
        {
          id: row.id,
          title: row.title,
          slug: row.slug,
          media_type: row.media_type,
          cover_url: row.cover_url,
          release_year: row.release_year,
          content_rating: row.content_rating,
          genres: genres.get(externalId),
          externalId,
          needsDetails: needsDetails(row),
        },
      ];
    }),
  };
}

type MediaRow = NonNullable<ReturnType<typeof toMediaRow>>;

async function storeRows(
  admin: ReturnType<typeof createAdminClient>,
  rows: Map<string, MediaRow>
) {
  if (rows.size === 0) return new Map();

  // Only adds new titles: stored ones may hold details the search lacks.
  const { error: insertError } = await admin
    .from("media")
    .upsert([...rows.values()], {
      onConflict: "external_source,external_id",
      ignoreDuplicates: true,
    });

  if (insertError) {
    throw new CatalogSyncError(`Catalog sync failed: ${insertError.message}`);
  }

  const { data, error } = await admin
    .from("media")
    .select(
      "id, title, slug, media_type, cover_url, release_year, external_id, content_rating, created_at, updated_at"
    )
    .eq("external_source", "mangaupdates")
    .in("external_id", [...rows.keys()]);

  if (error) {
    throw new CatalogSyncError(`Catalog lookup failed: ${error.message}`);
  }

  // Ratings are only ever raised to adult here, never lowered.
  const underrated = (data ?? []).filter(
    (row) =>
      row.content_rating !== "adult" &&
      rows.get(row.external_id)?.content_rating === "adult"
  );

  if (underrated.length > 0) {
    const { error: ratingError } = await admin
      .from("media")
      .update({ content_rating: "adult" })
      .in(
        "id",
        underrated.map((row) => row.id)
      );

    if (ratingError) {
      throw new CatalogSyncError(`Rating sync failed: ${ratingError.message}`);
    }

    for (const row of underrated) row.content_rating = "adult";
  }

  return new Map((data ?? []).map((row) => [row.external_id, row]));
}

// Finds a title from another site's list, adding it to the catalog if needed.
// Only exact title matches count: a missing story beats a wrong one.
export async function findOrAddSeries(
  titles: string[],
  mediaType: string | null
): Promise<string | null> {
  const admin = createAdminClient();
  const types = mediaType ? [mediaType] : Object.keys(sourceTypeByMediaType);

  const { data: known, error } = await admin
    .from("media")
    .select("id")
    .in("title", titles)
    .in("media_type", types)
    .limit(1);

  if (error) throw new CatalogSyncError(error.message);
  if (known?.[0]) return known[0].id;

  for (const title of titles.slice(0, 2)) {
    reserveImportSearch();

    const results = await searchSeries(
      types.map((type) => sourceTypeByMediaType[type]),
      1,
      title
    );
    const match = results.find(({ record, hit_title }) =>
      titles.some(
        (wanted) =>
          sameTitle(wanted, record?.title ?? "") ||
          sameTitle(wanted, hit_title ?? "")
      )
    )?.record;
    const id = String(match?.series_id ?? "");
    const type = types.find((key) => sourceTypeByMediaType[key] === match?.type);
    if (!match || !type || !/^\d{1,20}$/.test(id)) continue;

    const row = toMediaRow(match, id, type);
    if (!row) continue;

    return (await storeRows(admin, new Map([[id, row]]))).get(id)?.id ?? null;
  }

  return null;
}

const getCachedCatalogPage = unstable_cache(
  loadCatalogPage,
  ["mangaupdates-category-page-v9"],
  { revalidate: 60 * 60 * 24 }
);

const maxDetailsPerRun = 40;
const detailsInProgress = new Set<string>();

async function fillInDetails(externalIds: string[]) {
  const ids = externalIds.filter((id) => !detailsInProgress.has(id));
  if (ids.length === 0) return;

  for (const id of ids) detailsInProgress.add(id);

  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("media")
      .select("id, external_id, created_at, updated_at")
      .eq("external_source", "mangaupdates")
      .in("external_id", ids);

    if (error) throw new CatalogSyncError(error.message);

    const pending = (data ?? []).filter(needsDetails).slice(0, maxDetailsPerRun);

    for (let index = 0; index < pending.length; index += 4) {
      if (index > 0) await new Promise((resolve) => setTimeout(resolve, 300));

      await Promise.all(
        pending.slice(index, index + 4).map(async (row) => {
          const response = await fetch(`${apiUrl}/${row.external_id}`, {
            headers: { Accept: "application/json" },
            cache: "no-store",
            signal: AbortSignal.timeout(10_000),
          });

          if (!response.ok) return;

          const series = (await response.json()) as MangaUpdatesSeries;
          if (String(series.series_id ?? "") !== row.external_id) return;

          const { error: updateError } = await admin
            .from("media")
            .update({
              alternative_titles: getAlternativeTitles(series),
              status: getStatus(series),
              updated_at: new Date().toISOString(),
              ...(isAdultTitle(series) ? { content_rating: "adult" } : {}),
            })
            .eq("id", row.id);

          if (updateError) throw new CatalogSyncError(updateError.message);
        })
      );
    }
  } catch (error) {
    // Best effort: whatever is left is picked up on a later visit.
    console.error("MangaUpdates detail sync failed:", error);
  } finally {
    for (const id of ids) detailsInProgress.delete(id);
  }
}

// Runs after the response is sent, so visitors never wait for it.
export function scheduleDetails(externalIds: string[]) {
  if (externalIds.length > 0) after(() => fillInDetails(externalIds));
}

function toVisibleItems(
  items: CachedItem[],
  showAdultContent: boolean
): CatalogShelfItem[] {
  return items
    .filter((item) => showAdultContent || item.content_rating !== "adult")
    .map((item) => ({
      id: item.id,
      title: item.title,
      slug: item.slug,
      media_type: item.media_type,
      cover_url: item.cover_url,
      release_year: item.release_year,
      content_rating: item.content_rating,
      genres: item.genres,
    }));
}

export async function getMangaUpdatesHomeCatalog(
  showAdultContent = false
): Promise<Record<string, CatalogShelfItem[]>> {
  const types = Object.keys(sourceTypeByMediaType);
  const now = Date.now();

  const shelves = await Promise.all(
    types.map(async (type, index) => {
      const pages = await Promise.allSettled(
        [1, rotatingPage(now, index)].map((page) =>
          getCachedCatalogPage(type, page, "")
        )
      );

      const items = pages.flatMap((page) => {
        if (page.status === "fulfilled") return page.value.items;
        console.error("MangaUpdates home shelf failed:", page.reason);
        return [];
      });

      scheduleDetails(
        items.filter((item) => item.needsDetails).map((item) => item.externalId)
      );

      return [type, toVisibleItems(items, showAdultContent)] as const;
    })
  );

  return Object.fromEntries(shelves);
}

export async function getMangaUpdatesCatalogPage(
  mediaType: string,
  page: number,
  query = "",
  showAdultContent = false
): Promise<CatalogPageResult> {
  const safePage = Math.max(1, Math.min(maxPage, Math.floor(page)));
  const safeQuery = query.trim().slice(0, 100);
  const types =
    mediaType === "all"
      ? Object.keys(sourceTypeByMediaType)
      : mediaType in sourceTypeByMediaType
        ? [mediaType]
        : [];

  const results = await Promise.all(
    types.map((type) => getCachedCatalogPage(type, safePage, safeQuery))
  );

  scheduleDetails(
    results
      .flatMap((result) => result.items)
      .filter((item) => item.needsDetails)
      .map((item) => item.externalId)
  );

  const items = interleave(
    results.map((result) => toVisibleItems(result.items, showAdultContent))
  );

  if (safeQuery) {
    const wanted = safeQuery.toLowerCase();
    const rank = ({ title }: CatalogShelfItem) => {
      const text = title.toLowerCase();
      if (text === wanted) return 0;
      if (text.startsWith(wanted)) return 1;
      return text.includes(wanted) ? 2 : 3;
    };

    // Stable sort: equal ranks keep the MangaUpdates relevance order.
    items.sort((a, b) => rank(a) - rank(b));
  }

  return { items, hasMore: results.some((result) => result.hasMore) };
}
