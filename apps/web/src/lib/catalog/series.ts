// Pure helpers for MangaUpdates data. Kept free of server imports so they can
// be unit tested directly.

export type MangaUpdatesSeries = {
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

// "Mature" is left out on purpose: it covers about half of the top-rated manga.
// Violent titles are still caught by the words in their description.
const adultGenres = new Set(["adult", "hentai", "smut"]);

const adultWords =
  /(?:\b(?:hentai|erotic(?:a)?|porn(?:ographic)?|smut)\b|\br[\s-]?18\b|18\s*\+|\badult[\s-]+only\b|\bmature audiences?\b|\b(?:explicit sex|explicit sexual content|sexual content|sexual violence|sexual assault|sexual exploitation|sexually explicit|explicit nudity|full nudity|graphic nudity|graphic violence|graphic gore|rape)\b)/i;

export function isAdultTitle(series: MangaUpdatesSeries): boolean {
  const genres = (series.genres ?? []).map((item) => item.genre ?? "");

  if (genres.some((genre) => adultGenres.has(genre.trim().toLowerCase()))) {
    return true;
  }

  const labels = [
    series.title ?? "",
    series.description ?? "",
    ...genres,
    ...(series.categories ?? []).map((item) => item.category ?? ""),
  ]
    .join(" ")
    .replace(/<[^>]*>/g, " ");

  return adultWords.test(labels);
}

export function getGenres(series: MangaUpdatesSeries): string[] {
  return [
    ...new Set(
      (series.genres ?? [])
        .map((item) => String(item.genre ?? "").trim())
        .filter(Boolean)
    ),
  ];
}

export function getStatus(series: MangaUpdatesSeries) {
  const statusText = String(series.status ?? "").toLowerCase();

  if (series.completed) return "completed";
  if (statusText.includes("hiatus")) return "hiatus";
  if (statusText.includes("cancel")) return "cancelled";
  if (statusText.includes("ongoing") || statusText.includes("publish")) {
    return "publishing";
  }

  return null;
}

function getCoverUrl(series: MangaUpdatesSeries): string | null {
  const url = series.image?.url;

  if (typeof url === "string") return url;

  return url?.original ?? url?.thumb ?? null;
}

function getSlug(title: string, id: string) {
  const base =
    title
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 140) || "story";

  return `${base}-mu-${id}`;
}

export function getAlternativeTitles(series: MangaUpdatesSeries): string[] {
  const title = String(series.title ?? "").trim();

  return [
    ...new Set(
      (series.associated ?? [])
        .map((item) => String(item.title ?? "").trim())
        .filter((item) => item && item !== title)
    ),
  ];
}

export function toMediaRow(
  series: MangaUpdatesSeries,
  id: string,
  mediaType: string
) {
  const title = String(series.title ?? "").trim();
  if (!title) return null;

  const year = String(series.year ?? "").match(/\d{4}/);

  return {
    title,
    slug: getSlug(title, id),
    description: series.description
      ? String(series.description)
          .replace(/<[^>]*>/g, " ")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 10000)
      : null,
    media_type: mediaType,
    content_rating: isAdultTitle(series) ? "adult" : "teen",
    cover_url: getCoverUrl(series),
    release_year: year ? Number(year[0]) : null,
    external_source: "mangaupdates",
    external_id: id,
  };
}

function normalizeText(value: string) {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

// Every searched word must appear in the title or in the alternative title
// that MangaUpdates matched (for example a Japanese or Korean name).
export function matchesQuery(query: string, titles: (string | undefined)[]) {
  const words = normalizeText(query).split(" ").filter(Boolean);
  if (words.length === 0) return true;

  return titles.some((title) => {
    const text = normalizeText(title ?? "");
    return words.every((word) => text.includes(word));
  });
}

// Alternates between lists so one type does not fill the top of the page.
export function interleave<T>(lists: T[][]): T[] {
  const longest = Math.max(0, ...lists.map((list) => list.length));

  return Array.from({ length: longest }).flatMap((_, index) =>
    lists.flatMap((list) => (index < list.length ? [list[index]] : []))
  );
}

// MangaUpdates marks novels as "Title (Novel)", which other sites do not.
export function sameTitle(a: string, b: string) {
  const clean = (value: string) =>
    normalizeText(value.replace(/\s*\(novel\)\s*$/i, ""));

  return clean(a) !== "" && clean(a) === clean(b);
}

// The home page adds one extra ranking page per type and swaps it every half
// hour, so it keeps showing different stories. Pages 2 to 8 take turns.
export function rotatingPage(now: number, offset: number) {
  return 2 + ((Math.floor(now / (30 * 60_000)) + offset * 2) % 7);
}
