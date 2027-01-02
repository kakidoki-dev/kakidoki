import "server-only";

import { unstable_cache } from "next/cache";
import { createClient as createAdminClient } from "@supabase/supabase-js";
import { createClient } from "../supabase/server";
import { getShowAdultContent } from "../adult-content";
import type { CatalogPageResult } from "./mangaupdates";

const getGcdCoverUrl = unstable_cache(
  async (seriesId: string): Promise<string | null> => {
    if (process.env.GCD_DISPLAY_COVERS !== "true") return null;

    const token = process.env.GCD_API_TOKEN;
    if (!token) return null;

    const url = new URL("https://www.comics.org/api/v2/issues/");
    url.searchParams.set("series", seriesId);
    url.searchParams.set("number", "1");
    url.searchParams.set("variant_of", "false");
    url.searchParams.set("page_size", "5");

    try {
      const response = await fetch(url, {
        headers: {
          Accept: "application/json",
          Authorization: `Token ${token}`,
        },
        cache: "no-store",
      });

      if (!response.ok) return null;

      const data = (await response.json()) as {
        results?: { cover_url?: string | null }[];
      };

      return (
        data.results?.find(
          (issue) =>
            typeof issue.cover_url === "string" &&
            issue.cover_url.startsWith("https://")
        )?.cover_url ?? null
      );
    } catch {
      return null;
    }
  },
  ["gcd-comic-cover-v1"],
  { revalidate: 300 }
);

type GcdSeries = {
  id: number;
  name: string;
  year_began: number | null;
};

type GcdResponse = {
  results: GcdSeries[];
  next: string | null;
};

const syncGcdPage = unstable_cache(
  async (query: string, page: number) => {
    const token = process.env.GCD_API_TOKEN;
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const secretKey = process.env.SUPABASE_SECRET_KEY;

    if (!token || !supabaseUrl || !secretKey) {
      throw new Error("GCD catalog configuration is missing.");
    }

    const url = new URL("https://www.comics.org/api/v2/series/");
    url.searchParams.set("page", String(page));
    url.searchParams.set("page_size", "25");

    if (query) url.searchParams.set("name", query);

    const response = await fetch(url, {
      headers: {
        Accept: "application/json",
        Authorization: `Token ${token}`,
      },
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error(`GCD returned ${response.status}.`);
    }

    const data = (await response.json()) as GcdResponse;
    const series = (data.results ?? []).filter(
      (item) =>
        Number.isInteger(item.id) &&
        item.id > 0 &&
        typeof item.name === "string" &&
        item.name.trim().length > 0
    );

    if (series.length === 0) {
      return { ids: [] as string[], hasMore: Boolean(data.next) };
    }

    const rows = series.map((item) => ({
      title: item.name.trim(),
      slug: `gcd-${item.id}`,
      media_type: "comics",
      external_source: "gcd",
      external_id: String(item.id),
      release_year: item.year_began || null,
      cover_url: null,
      content_rating: "general",
    }));

    const admin = createAdminClient(supabaseUrl, secretKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const { error } = await admin.from("media").upsert(rows, {
      onConflict: "external_source,external_id",
      ignoreDuplicates: true,
    });

    if (error) throw new Error(error.message);

    const { error: ratingError } = await admin
      .from("media")
      .update({ content_rating: "general" })
      .eq("external_source", "gcd")
      .in(
        "external_id",
        rows.map((row) => row.external_id)
      );

    if (ratingError) throw new Error(ratingError.message);

    return {
      ids: rows.map((row) => row.external_id),
      hasMore: Boolean(data.next),
    };
  },
  ["gcd-comics-v2"],
  { revalidate: 86400 }
);

export async function getGcdCatalogPage(
  query = "",
  page = 1
): Promise<CatalogPageResult> {
  const result = await syncGcdPage(
    query.trim().slice(0, 100),
    Math.max(1, Math.min(100, Math.floor(page)))
  );

  if (!result.ids.length) {
    return { items: [], hasMore: result.hasMore };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const showAdult = user ? await getShowAdultContent(supabase) : false;

  let lookup = supabase
    .from("media")
    .select(
      "id, title, slug, media_type, cover_url, release_year, content_rating, external_id"
    )
    .eq("external_source", "gcd")
    .in("external_id", result.ids);

  if (!showAdult) {
    lookup = lookup.neq("content_rating", "adult");
  }

  const { data, error } = await lookup;
  if (error) throw new Error(error.message);

  const byId = new Map((data ?? []).map((row) => [row.external_id, row]));

  const items = result.ids.flatMap((id) => {
    const row = byId.get(id);
    return row
      ? [
          {
            id: row.id,
            title: row.title,
            slug: row.slug,
            media_type: row.media_type,
            cover_url: row.cover_url,
            release_year: row.release_year,
            content_rating: row.content_rating,
          },
        ]
      : [];
  });

  const gcdIds = new Map((data ?? []).map((row) => [row.id, row.external_id]));

  const withCovers: typeof items = [];

  for (let index = 0; index < items.length; index += 4) {
    const batch = items.slice(index, index + 4);

    const enriched = await Promise.all(
      batch.map(async (item) => {
        const gcdId = gcdIds.get(item.id);

        if (item.cover_url || !gcdId) return item;

        return {
          ...item,
          cover_url: await getGcdCoverUrl(gcdId),
        };
      })
    );

    withCovers.push(...enriched);
  }

  return {
    items: withCovers,
    hasMore: result.hasMore && page < 100,
  };
}
