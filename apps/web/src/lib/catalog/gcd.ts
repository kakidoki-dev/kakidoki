import "server-only";

import { createClient } from "../supabase/server";
import type { CatalogPageResult } from "./mangaupdates";
import { catalogWindow, literalSearch } from "./gcd-data";

// Public requests only read the imported catalog, with the reader's RLS rules.
// GCD access and privileged writes belong to the operator-run import command.
export async function getGcdCatalogPage(
  query = "",
  page = 1
): Promise<CatalogPageResult> {
  const { start, end, size, page: currentPage } = catalogWindow(page);
  const supabase = await createClient();
  let lookup = supabase
    .from("media")
    .select("id, title, slug, media_type, cover_url, release_year, content_rating")
    .eq("media_type", "comics")
    .order("title")
    .order("id")
    .range(start, end);

  const search = query.trim().slice(0, 100);
  if (search) lookup = lookup.ilike("title", `%${literalSearch(search)}%`);

  const { data, error } = await lookup;
  if (error) throw new Error("Could not load the comics catalog.");
  return {
    items: (data ?? []).slice(0, size),
    hasMore: (data?.length ?? 0) > size && currentPage < 100,
  };
}
