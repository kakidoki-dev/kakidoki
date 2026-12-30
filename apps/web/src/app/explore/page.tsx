
import Link from "next/link";
import { createClient } from "../../lib/supabase/server";
import SiteHeader from "../../components/site-header";
import StarRating from "../../components/star-rating";
import InfiniteCatalogGrid from "../../components/infinite-catalog-grid";
import {
  getMangaUpdatesCatalogPage,
  type CatalogPageResult,
} from "../../lib/catalog/mangaupdates";

const mediaTypes = [
  { value: "all", label: "All" },
  { value: "manga", label: "Manga" },
  { value: "manhwa", label: "Manhwa" },
  { value: "manhua", label: "Manhua" },
  { value: "light_novel", label: "Light Novels" },
  { value: "novel", label: "Novels" },
  { value: "book", label: "Books" },
];

const statuses = [
  { value: "all", label: "All statuses" },
  { value: "publishing", label: "Publishing" },
  { value: "completed", label: "Completed" },
  { value: "hiatus", label: "Hiatus" },
  { value: "cancelled", label: "Cancelled" },
];

type ExplorePageProps = {
  searchParams: Promise<{
    q?: string;
    type?: string;
    status?: string;
  }>;
};

export default async function ExplorePage({
  searchParams,
}: ExplorePageProps) {
  const params = await searchParams;

  const query = (params.q ?? "").trim().slice(0, 100);
  const selectedType = mediaTypes.some(
    (item) => item.value === params.type
  )
    ? params.type!
    : "all";

  const selectedStatus = statuses.some(
    (item) => item.value === params.status
  )
    ? params.status!
    : "all";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let showAdultContent = false;

  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("is_adult_content_enabled")
      .eq("id", user.id)
      .maybeSingle();

    showAdultContent = profile?.is_adult_content_enabled ?? false;
  }

  const usesMangaUpdates =
    selectedStatus === "all" &&
    (selectedType === "all" ||
      ["manga", "manhwa", "manhua", "light_novel"].includes(selectedType));

  let catalogPage: CatalogPageResult | null = null;

  if (usesMangaUpdates) {
    catalogPage = await getMangaUpdatesCatalogPage(
      selectedType,
      1,
      query,
      showAdultContent
    );

    if (catalogPage.items.length > 0) {
      const { data: visibleRows, error } = await supabase
        .from("media")
        .select("id")
        .in(
          "id",
          catalogPage.items.map((item) => item.id)
        );

      if (error) throw error;

      const visibleIds = new Set((visibleRows ?? []).map((row) => row.id));
      catalogPage = {
        ...catalogPage,
        items: catalogPage.items.filter((item) => visibleIds.has(item.id)),
      };
    }
  }

  let mediaQuery = supabase
    .from("media")
    .select(
      "id, title, slug, description, media_type, status, cover_url, release_year, average_rating, rating_count"
    )
    .order("title", { ascending: true })
    .limit(24);

  if (query) {
    mediaQuery = mediaQuery.ilike("title", `%${query}%`);
  }

  if (selectedType !== "all") {
    mediaQuery = mediaQuery.eq(
      "media_type",
      selectedType as
        | "manga"
        | "manhwa"
        | "manhua"
        | "light_novel"
        | "novel"
        | "book"
    );
  }

  if (selectedStatus !== "all") {
    mediaQuery = mediaQuery.eq(
      "status",
      selectedStatus as
        | "publishing"
        | "completed"
        | "hiatus"
        | "cancelled"
    );
  }

  const { data: media, error } = usesMangaUpdates
    ? { data: null, error: null }
    : await mediaQuery;

  return (
    <main className="min-h-screen bg-[#141414] text-white">
      <SiteHeader />

      <section className="mx-auto max-w-7xl px-6 py-12">
        <div>
          <p className="text-sm font-semibold uppercase tracking-widest text-[#e6a23c]">
            Discover something new
          </p>
          <h1 className="mt-3 text-4xl font-bold">Explore</h1>
          <p className="mt-3 text-gray-400">
            Discover manga, manhwa, novels, and books.
          </p>
        </div>

        <form
          action="/explore"
          method="GET"
          className="mt-10 grid gap-3 md:grid-cols-[1fr_200px_200px_auto]"
        >
          <input
            name="q"
            defaultValue={query}
            placeholder="Search titles..."
            className="rounded-lg border border-white/10 bg-[#1c1c1c] px-4 py-3 outline-none focus:border-[#e6a23c]"
          />

          <select
            name="type"
            defaultValue={selectedType}
            className="rounded-lg border border-white/10 bg-[#1c1c1c] px-4 py-3"
          >
            {mediaTypes.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </select>

          <select
            name="status"
            defaultValue={selectedStatus}
            className="rounded-lg border border-white/10 bg-[#1c1c1c] px-4 py-3"
          >
            {statuses.map((status) => (
              <option key={status.value} value={status.value}>
                {status.label}
              </option>
            ))}
          </select>

          <button
            type="submit"
            className="rounded-lg bg-[#e6a23c] px-6 py-3 font-semibold text-black hover:bg-[#f0b34f]"
          >
            Search
          </button>
        </form>

        <div className="mt-10 flex items-center justify-between">
          <h2 className="text-xl font-semibold">Browse titles</h2>
          <p className="text-sm text-gray-500">
            {catalogPage
              ? "MangaUpdates ranked results"
              : "Showing up to 24 results"}
          </p>
        </div>

        {catalogPage ? (
          <InfiniteCatalogGrid
            key={`${selectedType}:${query}`}
            type={selectedType}
            query={query}
            initialItems={catalogPage.items}
            initialHasMore={catalogPage.hasMore}
          />
        ) : error ? (
          <p className="mt-8 text-red-400">
            Unable to load the media catalog. Please try again.
          </p>
        ) : media && media.length > 0 ? (
          <div className="mt-6 grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {media.map((item) => (
              <article key={item.id} className="min-w-0">
                <Link href={`/media/${item.slug}`} className="group">
                  <div className="aspect-[2/3] overflow-hidden rounded-lg bg-[#242424]">
                    {item.cover_url ? (
                      <img
                        src={item.cover_url}
                        alt={`${item.title} cover`}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center p-4 text-center text-sm text-gray-500">
                        No cover available
                      </div>
                    )}
                  </div>

                  <h3 className="mt-3 line-clamp-2 font-semibold group-hover:text-[#e6a23c]">
                    {item.title}
                  </h3>

                  <p className="mt-1 text-xs capitalize text-gray-500">
                    {item.media_type.replace("_", " ")}
                    {item.release_year ? ` · ${item.release_year}` : ""}
                  </p>

                  <StarRating
                    rating={item.average_rating}
                    ratingCount={item.rating_count}
                  />
                </Link>
              </article>
            ))}
          </div>
        ) : (
          <div className="mt-8 rounded-xl border border-white/10 bg-[#1c1c1c] px-6 py-16 text-center">
            <h3 className="text-xl font-semibold">No titles found</h3>
            <p className="mt-2 text-sm text-gray-400">
              Try another search or category.
            </p>
          </div>
        )}

      </section>
    </main>
  );
}
