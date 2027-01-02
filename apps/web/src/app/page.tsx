
import SiteHeader from "../components/site-header";
import MediaShelf from "../components/media-shelf";
import { ShelfSkeleton } from "../components/skeletons";
import Link from "next/link";
import { cache, Suspense } from "react";
import { HomeCommunity, HomeFeatures } from "../components/home-community";
import HomeMutualReviews from "../components/home-mutual-reviews";
import FeaturedCarousel from "../components/featured-carousel";
import HomeStoryActions from "../components/home-story-actions";
import { getCurrentUser } from "../lib/supabase/current-user";
import { createClient } from "../lib/supabase/server";
import { getShowAdultContent } from "../lib/adult-content";
import {
  getMangaUpdatesHomeCatalog,
  type CatalogShelfItem,
} from "../lib/catalog/mangaupdates";
import { getGcdCatalogPage } from "../lib/catalog/gcd";
import {
  getHomeShelfData,
  type HomeShelfStoryData,
} from "../lib/home-shelf-data";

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

const shelfSize = 8;

type HomeMediaType = "manga" | "manhwa" | "manhua" | "light_novel";

function getShelfStoryData(
  stories: Map<string, HomeShelfStoryData>,
  mediaId: string
) {
  const storyData = stories.get(mediaId);
  if (!storyData) {
    throw new Error(`Missing home shelf data for story ${mediaId}.`);
  }
  return storyData;
}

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

// Each section loads on its own, so a slow one never holds back the page.
export default function HomePage() {
  return (
    <main className="min-h-screen bg-canvas text-ink">
      <SiteHeader />

      {/* Hero */}
      <section className="mx-auto grid max-w-[1680px] items-center gap-12 px-6 py-16 lg:grid-cols-2">
        <div className="max-w-3xl">
          <p className="text-sm font-semibold uppercase tracking-[0.25em] text-accent-ink">
            Your stories. Your collection.
          </p>

          <h1 className="mt-5 text-5xl font-bold leading-tight md:text-7xl">
            Every story has a place.
          </h1>

          <p className="mt-6 max-w-2xl text-lg leading-8 text-ink-muted">
            Discover manga, manhwa, manhua, and light novels.
            Keep track of what you read and find your next favorite story
            with KakiDoki.
          </p>

          <div className="mt-9 flex flex-wrap gap-4">
            <Link
              href="/explore"
              className="rounded-lg bg-accent px-7 py-3 font-semibold text-black hover:bg-accent-hover"
            >
              Explore Stories
            </Link>

            <Suspense fallback={null}>
              <JoinLink />
            </Suspense>
          </div>
        </div>

        <Suspense
          fallback={
            <div className="hidden h-[320px] w-full animate-pulse rounded-xl bg-ink/5 lg:block" />
          }
        >
          <HomeSpotlight />
        </Suspense>
      </section>

      <Suspense fallback={null}>
        <HomeFeatures />
      </Suspense>

      <Suspense fallback={null}>
        <HomeMutualReviews />
      </Suspense>

      <Suspense fallback={<ShelfSkeleton />}>
        <WeeklyTop10 />
      </Suspense>

      <Suspense fallback={<ShelfSkeleton />}>
        <HomeCommunity />
      </Suspense>

      <Suspense fallback={<ShelfSkeleton />}>
        <RecentlyAdded />
      </Suspense>

      <Suspense
        fallback={
          <>
            <ShelfSkeleton />
            <ShelfSkeleton />
            <ShelfSkeleton />
            <ShelfSkeleton />
          </>
        }
      >
        <CatalogShelves />
      </Suspense>

      <p className="mx-auto max-w-[1680px] px-6 pb-12 text-xs text-ink-faint">
        Catalog information provided by{" "}
        <a
          href="https://www.mangaupdates.com/"
          target="_blank"
          rel="noreferrer"
          className="text-accent-ink hover:underline"
        >
          MangaUpdates
        </a>
        .
      </p>
    </main>
  );
}

async function JoinLink() {
  if (await getCurrentUser()) return null;

  return (
    <Link
      href="/register"
      className="rounded-lg border border-ink/20 px-7 py-3 hover:bg-ink/10"
    >
      Join KakiDoki
    </Link>
  );
}

async function WeeklyTop10() {
  const [supabase, user] = await Promise.all([
    createClient(),
    getCurrentUser(),
  ]);
  const { data, error: weeklyTop10Error } = await supabase.rpc(
    "get_weekly_top_10"
  );
  const weeklyTop10 = (data ?? []) as WeeklyTop10Item[];
  const viewerData = await getHomeShelfData(
    supabase,
    weeklyTop10.map((item) => item.id),
    user?.id ?? null
  );

  return (
    <section className="mx-auto max-w-[1680px] px-6 pb-16">
      <div>
        <p className="text-sm text-accent-ink">COMMUNITY PICKS</p>
        <h2 className="mt-2 text-2xl font-bold">Weekly Top 10</h2>
        <p className="mt-2 text-sm text-ink-muted">
          Highest-rated stories from the past seven days.
        </p>
      </div>

      {weeklyTop10Error ? (
        <p className="mt-6 text-sm text-danger">
          Unable to load this week’s top stories.
        </p>
      ) : weeklyTop10.length > 0 ? (
        <div className="mt-8 flex gap-5 overflow-x-auto pb-4">
          {weeklyTop10.map((item, index) => (
            <article
              key={item.id}
              className="group w-40 shrink-0 sm:w-48"
            >
              <div className="relative aspect-[2/3]">
                <Link
                  href={`/media/${item.slug}`}
                  aria-label={`View ${item.title}`}
                  className="absolute inset-0 overflow-hidden rounded-lg bg-raised"
                >
                  {item.cover_url ? (
                    <img
                      loading="lazy"
                      decoding="async"
                      src={item.cover_url}
                      alt={`${item.title} cover`}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-sm text-ink-faint">
                      No cover
                    </div>
                  )}
                  <span className="absolute bottom-1 left-2 text-5xl font-black text-white drop-shadow-lg">
                    {index + 1}
                  </span>
                </Link>
                <HomeStoryActions
                  story={item}
                  stats={viewerData.stories.get(item.id)?.stats ?? null}
                  data={getShelfStoryData(viewerData.stories, item.id)}
                  lists={viewerData.lists}
                  signedIn={viewerData.signedIn}
                />
              </div>

              <Link
                href={`/media/${item.slug}`}
                className="block"
              >
                <h3 className="mt-3 line-clamp-2 font-semibold group-hover:text-accent-ink">
                {item.title}
                </h3>

                <p className="mt-1 text-xs capitalize text-ink-faint">
                  {item.media_type.replace("_", " ")}
                  {item.release_year ? ` · ${item.release_year}` : ""}
                </p>

                <p className="mt-2 text-sm text-accent-ink">
                  ★ {Number(item.weekly_rating).toFixed(1)}
                  <span className="ml-1 text-xs text-ink-faint">
                    ({item.weekly_rating_count}{" "}
                    {item.weekly_rating_count === 1 ? "rating" : "ratings"})
                  </span>
                </p>
              </Link>
            </article>
          ))}
        </div>
      ) : (
        <p className="mt-6 text-sm text-ink-faint">
          Stories will appear here after they receive ratings this week.
        </p>
      )}
    </section>
  );
}

async function RecentlyAdded() {
  const [supabase, user] = await Promise.all([
    createClient(),
    getCurrentUser(),
  ]);
  const { data: recentMedia, error } = await supabase
    .from("media")
    .select("id, title, slug, media_type, cover_url, release_year")
    .order("created_at", { ascending: false })
    .limit(8);
  if (error) console.error("Could not load recently added stories:", error.message);
  const items = recentMedia ?? [];
  const viewerData = await getHomeShelfData(
    supabase,
    items.map((item) => item.id),
    user?.id ?? null
  );

  return (
    <section className="mx-auto max-w-[1680px] px-6 pb-8">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-accent-ink">DISCOVER</p>
          <h2 className="mt-2 text-2xl font-bold">Recently Added</h2>
        </div>

        <Link href="/explore" className="py-2 text-sm text-ink-muted hover:text-ink">
          View all →
        </Link>
      </div>

      {error ? (
        <p role="alert" className="mt-8 text-sm text-danger">
          Recently added stories could not be loaded.
        </p>
      ) : items.length > 0 ? (
        <div className="mt-8 flex gap-4 overflow-x-auto pb-4">
          {items.map((item) => (
            <article
              key={item.id}
              className="group w-36 shrink-0 sm:w-44"
            >
              <div className="relative aspect-[2/3]">
                <Link
                  href={`/media/${item.slug}`}
                  aria-label={`View ${item.title}`}
                  className="absolute inset-0 overflow-hidden rounded-lg bg-raised"
                >
                  {item.cover_url ? (
                    <img
                      loading="lazy"
                      decoding="async"
                      src={item.cover_url}
                      alt={`${item.title} cover`}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-sm text-ink-faint">
                      No cover
                    </div>
                  )}
                </Link>
                <HomeStoryActions
                  story={item}
                  stats={viewerData.stories.get(item.id)?.stats ?? null}
                  data={getShelfStoryData(viewerData.stories, item.id)}
                  lists={viewerData.lists}
                  signedIn={viewerData.signedIn}
                />
              </div>

              <Link
                href={`/media/${item.slug}`}
                className="block"
              >
                <h3 className="mt-3 line-clamp-2 font-semibold group-hover:text-accent-ink">
                  {item.title}
                </h3>

                <p className="mt-1 text-xs capitalize text-ink-faint">
                  {item.media_type.replace("_", " ")}
                </p>
                {item.release_year && (
                  <p className="mt-1 text-xs text-ink-faint">
                    {item.release_year}
                  </p>
                )}
              </Link>
            </article>
          ))}
        </div>
      ) : (
        <p className="mt-8 text-ink-faint">
          Stories will appear here as the catalog grows.
        </p>
      )}
    </section>
  );
}

// Shared by the spotlight and the shelves, so it only runs once per visit.
const getHomePicks = cache(async () => {
  const [supabase, user] = await Promise.all([
    createClient(),
    getCurrentUser(),
  ]);
  const showAdultContent = user ? await getShowAdultContent(supabase) : false;
  const catalog = await getMangaUpdatesHomeCatalog(showAdultContent);
  const ids = Object.values(catalog)
    .flat()
    .map((item) => item.id);

  // The catalog is cached, so check that each title may still be shown.
  const { data: visibleRows, error } =
    ids.length > 0
      ? await supabase.from("media").select("id").in("id", ids)
      : { data: [], error: null };

  if (error) console.error("Catalog visibility check failed:", error.message);

  const visibleIds = new Set((visibleRows ?? []).map((row) => row.id));
  const pick = async (type: HomeMediaType): Promise<CatalogShelfItem[]> => {
    const catalogItems = (catalog[type] ?? []).filter((item) =>
      visibleIds.has(item.id)
    );
    if (catalogItems.length > 0) return pickRandomItems(catalogItems, 50);

    const { data, error: fallbackError } = await supabase
      .from("media")
      .select(
        "id, title, slug, media_type, cover_url, release_year, content_rating"
      )
      .eq("media_type", type)
      .order("created_at", { ascending: false })
      .limit(8);

    if (fallbackError) {
      console.error(`Home ${type} fallback failed:`, fallbackError.message);
      return [];
    }

    return data ?? [];
  };

  const [manga, manhwa, manhua, lightNovels] = await Promise.all([
    pick("manga"),
    pick("manhwa"),
    pick("manhua"),
    pick("light_novel"),
  ]);

  return { manga, manhwa, manhua, lightNovels, userId: user?.id ?? null };
});

async function HomeSpotlight() {
  const picks = await getHomePicks();
  // Enough of every type to leave something to show after filtering.
  const featured = [
    picks.manga,
    picks.manhwa,
    picks.manhua,
    picks.lightNovels,
  ].flatMap((shelf) =>
    shelf.filter((item) => item.cover_url).slice(0, 40)
  );
  const viewerData = await getHomeShelfData(
    await createClient(),
    featured.map((item) => item.id),
    picks.userId
  );
  const items = featured.map(
    ({ id, title, slug, media_type, cover_url, genres }) => {
      const actionData = getShelfStoryData(viewerData.stories, id);
      return {
        id,
        title,
        slug,
        media_type,
        cover_url,
        genres: genres ?? [],
        stats: actionData.stats,
        actionData,
      };
    });

  return (
    <FeaturedCarousel
      items={pickRandomItems(items, items.length)}
      lists={viewerData.lists}
      signedIn={viewerData.signedIn}
    />
  );
}

async function CatalogShelves() {
  const picks = await getHomePicks();
  const { manga, manhwa, manhua, lightNovels } = picks;
  let comics: CatalogShelfItem[] = [];

  try {
    const result = await getGcdCatalogPage("", 1);
    comics = pickRandomItems(result.items, shelfSize);
  } catch (error) {
    console.warn(
      "Home comics could not be loaded:",
      error instanceof Error ? error.message : String(error)
    );
  }

  const mangaItems = manga.slice(0, shelfSize);
  const manhwaItems = manhwa.slice(0, shelfSize);
  const manhuaItems = manhua.slice(0, shelfSize);
  const lightNovelItems = lightNovels.slice(0, shelfSize);
  const shelfItems = [
    ...mangaItems,
    ...manhwaItems,
    ...manhuaItems,
    ...lightNovelItems,
    ...comics,
  ];
  const viewerData = await getHomeShelfData(
    await createClient(),
    shelfItems.map((item) => item.id),
    picks.userId
  );
  const withViewerData = (items: CatalogShelfItem[]) =>
    items.map((item) => {
      const actionData = getShelfStoryData(viewerData.stories, item.id);
      return {
        ...item,
        stats: actionData.stats,
        actionData,
      };
    });

  return (
    <>
      <MediaShelf
        title="Manga"
        href="/explore?type=manga"
        items={withViewerData(mangaItems)}
        lists={viewerData.lists}
        signedIn={viewerData.signedIn}
      />

      <MediaShelf
        title="Manhwa"
        href="/explore?type=manhwa"
        items={withViewerData(manhwaItems)}
        lists={viewerData.lists}
        signedIn={viewerData.signedIn}
      />

      <MediaShelf
        title="Manhua"
        href="/explore?type=manhua"
        items={withViewerData(manhuaItems)}
        lists={viewerData.lists}
        signedIn={viewerData.signedIn}
      />

      <MediaShelf
        title="Light Novels"
        href="/explore?type=light_novel"
        items={withViewerData(lightNovelItems)}
        lists={viewerData.lists}
        signedIn={viewerData.signedIn}
      />

      <MediaShelf
        title="Comics"
        href="/explore?type=comics"
        items={withViewerData(comics)}
        lists={viewerData.lists}
        signedIn={viewerData.signedIn}
      />
    </>
  );
}
