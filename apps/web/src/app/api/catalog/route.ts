import { NextResponse } from "next/server";
import { getShowAdultContent } from "../../../lib/adult-content";
import {
  CatalogSyncError,
  getMangaUpdatesCatalogPage,
} from "../../../lib/catalog/mangaupdates";
import { getGcdCatalogPage } from "../../../lib/catalog/gcd";
import { createClient } from "../../../lib/supabase/server";

const allowedTypes = new Set([
  "all",
  "manga",
  "manhwa",
  "manhua",
  "light_novel",
  "comics",
]);

export async function GET(request: Request) {
  const url = new URL(request.url);
  const type = url.searchParams.get("type") ?? "";
  const page = Number(url.searchParams.get("page") ?? "1");
  const query = url.searchParams.get("q") ?? "";

  if (!allowedTypes.has(type)) {
    return NextResponse.json({ error: "Invalid category." }, { status: 400 });
  }

  if (!Number.isInteger(page) || page < 1 || page > 100) {
    return NextResponse.json({ error: "Invalid page number." }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const showAdultContent = user ? await getShowAdultContent(supabase) : false;

  try {
    const result =
      type === "comics"
        ? await getGcdCatalogPage(query, page)
        : await getMangaUpdatesCatalogPage(
            type,
            page,
            query,
            showAdultContent
          );

    if (result.items.length === 0) {
      return NextResponse.json(result);
    }

    const { data: visibleRows, error: visibilityError } = await supabase
      .from("media")
      .select("id")
      .in(
        "id",
        result.items.map((item) => item.id)
      );

    if (visibilityError) {
      throw new CatalogSyncError("Could not verify story visibility.");
    }

    const visibleIds = new Set((visibleRows ?? []).map((row) => row.id));

    return NextResponse.json({
      ...result,
      items: result.items.filter((item) => visibleIds.has(item.id)),
    });
  } catch (error) {
    console.error("Catalog page load failed:", error);
    return NextResponse.json(
      { error: "Could not load more stories right now." },
      { status: 502 }
    );
  }
}
