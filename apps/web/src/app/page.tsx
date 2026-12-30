
import SiteHeader from "../components/site-header";
import MediaShelf from "../components/media-shelf";
import Link from "next/link";
import { createClient } from "../lib/supabase/server";
import { getMangaUpdatesHomeCatalog } from "../lib/catalog/mangaupdates";

type WeeklyTop10Item = {
  id: string;
  title: string;
  slug: string;
  media_type: string;
  cover_url: string | null;
  release_year: number | null;
  weekly_rating: number;
  weekly_rating_count: number;
};

function pickRandomItems<T>(items: T[], count: number): T[] {
  const shuffled = [...items];

  for (let index = shuffled.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [
      shuffled[swapIndex],
      shuffled[index],
    ];
  }

  return shuffled.slice(0, count);
}

export default async function HomePage() {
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

  const catalog = await getMangaUpdatesHomeCatalog(showAdultContent);
  const allCatalogItems = [
    ...(catalog.manga ?? []),
    ...(catalog.manhwa ?? []),
    ...(catalog.manhua ?? []),
    ...(catalog.light_novel ?? []),
  ];

  let visibleIds = new Set<string>();

  if (allCatalogItems.length > 0) {
    const { data: visibleRows, error } = await supabase
      .from("media")
      .select("id")
      .in(
        "id",
        allCatalogItems.map((item) => item.id)
      );

    if (error) throw error;
    visibleIds = new Set((visibleRows ?? []).map((row) => row.id));
  }

  const filterVisible = (items: typeof catalog.manga) =>
    items.filter((item) => visibleIds.has(item.id));

  const manga = pickRandomItems(filterVisible(catalog.manga ?? []), 8);
  const manhwa = pickRandomItems(filterVisible(catalog.manhwa ?? []), 8);
  const manhua = pickRandomItems(filterVisible(catalog.manhua ?? []), 8);
  const lightNovels = pickRandomItems(
    filterVisible(catalog.light_novel ?? []),
    8
  );

  const { data: recentMedia } = await supabase
    .from("media")
    .select("id, title, slug, media_type, cover_url, release_year")
    .order("created_at", { ascending: false })
    .limit(8);

  const {
    data: weeklyTop10Data,
    error: weeklyTop10Error,
  } = await supabase.rpc("get_weekly_top_10");
  const weeklyTop10 = weeklyTop10Data as WeeklyTop10Item[] | null;

  return (
    <main className="min-h-screen bg-[#141414] text-white">
      <SiteHeader />

      {/* Hero */}
      <section className="mx-auto max-w-7xl px-6 py-20">
        <div className="max-w-3xl">
          <p className="text-sm font-semibold uppercase tracking-[0.25em] text-[#e6a23c]">
            Your stories. Your collection.
          </p>

          <h1 className="mt-5 text-5xl font-bold leading-tight md:text-7xl">
            Every story has a place.
          </h1>

          <p className="mt-6 max-w-2xl text-lg leading-8 text-gray-400">
            Discover manga, manhwa, manhua, light novels, and books.
            Keep track of what you read and find your next favorite story
            with KakiDoki.
          </p>

          <div className="mt-9 flex flex-wrap gap-4">
            <Link
              href="/explore"
              className="rounded-lg bg-[#e6a23c] px-7 py-3 font-semibold text-black hover:bg-[#f0b34f]"
            >
              Explore Stories
            </Link>

            {!user && (
              <Link
                href="/register"
                className="rounded-lg border border-white/20 px-7 py-3 hover:bg-white/10"
              >
                Join KakiDoki
              </Link>
            )}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 pb-16">
        <div>
          <p className="text-sm text-[#e6a23c]">COMMUNITY PICKS</p>
          <h2 className="mt-2 text-2xl font-bold">Weekly Top 10</h2>
          <p className="mt-2 text-sm text-gray-400">
            Highest-rated stories from the past seven days.
          </p>
        </div>

        {weeklyTop10Error ? (
          <p className="mt-6 text-sm text-red-400">
            Unable to load this week’s top stories.
          </p>
        ) : weeklyTop10 && weeklyTop10.length > 0 ? (
          <div className="mt-8 flex gap-5 overflow-x-auto pb-4">
            {weeklyTop10.map((item, index) => (
              <Link
                key={item.id}
                href={`/media/${item.slug}`}
                className="group relative w-40 shrink-0 sm:w-48"
              >
                <div className="relative aspect-[2/3] overflow-hidden rounded-lg bg-[#242424]">
                  {item.cover_url ? (
                    <img
                      src={item.cover_url}
                      alt={`${item.title} cover`}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-sm text-gray-500">
                      No cover
                    </div>
                  )}

                  <span className="absolute bottom-1 left-2 text-5xl font-black text-white drop-shadow-lg">
                    {index + 1}
                  </span>
                </div>

                <h3 className="mt-3 line-clamp-2 font-semibold group-hover:text-[#e6a23c]">
                  {item.title}
                </h3>

                <p className="mt-1 text-xs capitalize text-gray-500">
                  {item.media_type.replace("_", " ")}
                  {item.release_year ? ` · ${item.release_year}` : ""}
                </p>

                <p className="mt-2 text-sm text-[#e6a23c]">
                  ★ {Number(item.weekly_rating).toFixed(1)}
                  <span className="ml-1 text-xs text-gray-500">
                    ({item.weekly_rating_count}{" "}
                    {item.weekly_rating_count === 1 ? "rating" : "ratings"})
                  </span>
                </p>
              </Link>
            ))}
          </div>
        ) : (
          <p className="mt-6 text-sm text-gray-500">
            Stories will appear here after they receive ratings this week.
          </p>
        )}
      </section>

      {/* Recently Added */}
      <section className="mx-auto max-w-7xl px-6 pb-16">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-[#e6a23c]">DISCOVER</p>
            <h2 className="mt-2 text-2xl font-bold">Recently Added</h2>
          </div>

          <Link href="/explore" className="text-sm text-gray-400 hover:text-white">
            View all →
          </Link>
        </div>

        {recentMedia && recentMedia.length > 0 ? (
          <div className="mt-8 flex gap-4 overflow-x-auto pb-4">
            {recentMedia.map((item) => (
              <Link
                key={item.id}
                href={`/media/${item.slug}`}
                className="group w-36 shrink-0 sm:w-44"
              >
                <div className="aspect-[2/3] overflow-hidden rounded-lg bg-[#242424]">
                  {item.cover_url ? (
                    <img
                      src={item.cover_url}
                      alt={`${item.title} cover`}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-sm text-gray-500">
                      No cover
                    </div>
                  )}
                </div>

                <h3 className="mt-3 line-clamp-2 font-semibold group-hover:text-[#e6a23c]">
                  {item.title}
                </h3>

                <p className="mt-1 text-xs capitalize text-gray-500">
                  {item.media_type.replace("_", " ")}
                </p>
                {item.release_year && (
                  <p className="mt-1 text-xs text-gray-500">
                    {item.release_year}
                  </p>
                )}
              </Link>
            ))}
          </div>
        ) : (
          <p className="mt-8 text-gray-500">
            Stories will appear here as the catalog grows.
          </p>
        )}
      </section>

      <MediaShelf
        title="Manga"
        href="/explore?type=manga"
        items={manga ?? []}
      />

      <MediaShelf
        title="Manhwa"
        href="/explore?type=manhwa"
        items={manhwa ?? []}
      />

      <MediaShelf
        title="Manhua"
        href="/explore?type=manhua"
        items={manhua ?? []}
      />

      <MediaShelf
        title="Light Novels"
        href="/explore?type=light_novel"
        items={lightNovels ?? []}
      />

      <p className="mx-auto max-w-7xl px-6 pb-12 text-xs text-gray-500">
        Catalog information provided by{" "}
        <a
          href="https://www.mangaupdates.com/"
          target="_blank"
          rel="noreferrer"
          className="text-[#e6a23c] hover:underline"
        >
          MangaUpdates
        </a>
        .
      </p>

      {/* Footer */}
      <footer className="border-t border-white/10 px-6 py-8 text-center text-sm text-gray-500">
        © {new Date().getFullYear()} KakiDoki. All rights reserved.
      </footer>
    </main>
  );
}
