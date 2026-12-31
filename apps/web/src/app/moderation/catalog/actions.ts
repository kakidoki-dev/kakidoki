"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { isAdultTitle } from "../../../lib/catalog/series";
import { createClient } from "../../../lib/supabase/server";

export async function importMangaUpdatesSeries(formData: FormData) {
  const seriesId = String(formData.get("seriesId") ?? "").trim();

  if (!/^\d{1,20}$/.test(seriesId)) {
    redirect("/moderation/catalog?error=Invalid%20series%20ID");
  }

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const response = await fetch(
    `https://api.mangaupdates.com/v1/series/${seriesId}`,
    {
      headers: { Accept: "application/json" },
      cache: "no-store",
    }
  );

  if (!response.ok) {
    redirect(
      "/moderation/catalog?error=Unable%20to%20load%20that%20MangaUpdates%20title"
    );
  }

  const series = await response.json();
  const title = String(series.title ?? "").trim();

  if (!title || String(series.series_id) !== seriesId) {
    redirect("/moderation/catalog?error=Invalid%20MangaUpdates%20response");
  }

  const alternativeTitles = Array.isArray(series.associated)
    ? series.associated
        .map((entry: { title?: string }) => String(entry.title ?? "").trim())
        .filter((entry: string) => entry && entry !== title)
    : [];

  const yearText = String(series.year ?? "");
  const releaseYear = /^\d{4}$/.test(yearText) ? Number(yearText) : null;

  const coverUrl = series.image?.url?.original
    ? String(series.image.url.original)
    : null;

  const { data: slug, error } = await supabase.rpc(
    "add_mangaupdates_series",
    {
      p_series_id: seriesId,
      p_title: title,
      p_alternative_titles: alternativeTitles,
      p_description: series.description
        ? String(series.description).slice(0, 10000)
        : null,
      p_cover_url: coverUrl,
      p_release_year: releaseYear,
      p_completed: Boolean(series.completed),
      p_status_text: String(series.status ?? ""),
      p_source_type: String(series.type ?? ""),
      p_is_adult: isAdultTitle(series),
    }
  );

  if (error || !slug) {
    redirect(
      `/moderation/catalog?error=${encodeURIComponent(
        error?.message ?? "Unable to add this title"
      )}`
    );
  }

  revalidatePath("/explore");
  revalidatePath("/dashboard");

  redirect(`/media/${slug}`);
}
