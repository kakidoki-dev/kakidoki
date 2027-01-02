
import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { getCurrentUser } from "../../lib/supabase/current-user";
import { createClient } from "../../lib/supabase/server";
import SiteHeader from "../../components/site-header";
import StarRating from "../../components/star-rating";
import Avatar from "../../components/avatar";
import UserBadges from "../../components/user-badges";
import FormSubmitButton from "../../components/form-submit-button";
import { SearchIcon } from "../../components/header-search";
import { GridSkeleton, LoadingLabel } from "../../components/skeletons";
import InfiniteCatalogGrid from "../../components/infinite-catalog-grid";
import { cleanTags, tagGroups, tagLabel, warningGroup } from "../../lib/tags";
import {
  searchReaders,
  searchStories,
  type FoundReader,
} from "../../lib/search";
import { getShowAdultContent } from "../../lib/adult-content";
import {
  getMangaUpdatesCatalogPage,
  type CatalogPageResult,
} from "../../lib/catalog/mangaupdates";
import { getGcdCatalogPage } from "../../lib/catalog/gcd";

const mediaTypes = [
  { value: "all", label: "All" },
  { value: "manga", label: "Manga" },
  { value: "manhwa", label: "Manhwa" },
  { value: "manhua", label: "Manhua" },
  { value: "light_novel", label: "Light Novels" },
  { value: "comics", label: "Comics" },
];

const statuses = [
  { value: "all", label: "All statuses" },
  { value: "publishing", label: "Publishing" },
  { value: "completed", label: "Completed" },
  { value: "hiatus", label: "Hiatus" },
  { value: "cancelled", label: "Cancelled" },
];

export const metadata: Metadata = { title: "Explore" };

type MediaRow = {
  id: string;
  title: string;
  slug: string;
  media_type: string;
  cover_url: string | null;
  release_year: number | null;
  average_rating?: number | null;
  rating_count?: number | null;
};

const publicMediaColumns =
  "id, title, slug, media_type, cover_url, release_year";

type ExplorePageProps = {
  searchParams: Promise<{
    q?: string;
    type?: string;
    status?: string;
    tag?: string | string[];
    avoid?: string | string[];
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

  const wantedTags = cleanTags(params.tag);
  const avoidedTags = cleanTags(params.avoid, "warning:");

  const optionLabel = (
    options: { value: string; label: string }[],
    value: string
  ) => options.find((item) => item.value === value)?.label ?? value;

  const chips = [
    { name: "q", value: query, label: `“${query}”` },
    {
      name: "type",
      value: selectedType,
      label: optionLabel(mediaTypes, selectedType),
    },
    {
      name: "status",
      value: selectedStatus,
      label: optionLabel(statuses, selectedStatus),
    },
    ...wantedTags.map((tag) => ({
      name: "tag",
      value: tag,
      label: tagLabel(tag),
    })),
    ...avoidedTags.map((tag) => ({
      name: "avoid",
      value: tag,
      label: `No ${tagLabel(tag).toLowerCase()}`,
    })),
  ].filter((chip) => chip.value && chip.value !== "all");
  const searchKey = JSON.stringify(chips);

  const urlWithout = (removed: { name: string; value: string }) => {
    const rest = new URLSearchParams(
      chips
        .filter((chip) => chip !== removed)
        .map(({ name, value }) => [name, value])
    ).toString();

    return rest ? `/explore?${rest}` : "/explore";
  };

  return (
    <main className="min-h-screen bg-canvas text-ink">
      <SiteHeader />

      <section className="mx-auto max-w-7xl px-6 py-12">
        <div>
          <p className="text-sm font-semibold uppercase tracking-widest text-accent-ink">
            Discover something new
          </p>
          <h1 className="mt-3 text-4xl font-bold">Explore</h1>
          <p className="mt-3 text-ink-muted">
            Discover manga, manhwa, manhua, and light novels.
          </p>
        </div>

        <Form
          key={`form:${searchKey}`}
          action="/explore"
          data-navigates="true"
          className="mt-10 grid gap-3 md:grid-cols-[1fr_200px_200px_auto]"
        >
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              name="q"
              defaultValue={query}
              maxLength={100}
              aria-label="Search titles or readers"
              placeholder="Search titles or readers..."
              className="w-full rounded-lg border border-ink/10 bg-surface py-3 pl-12 pr-4 outline-none focus:border-accent"
            />
          </div>

          <select
            name="type"
            aria-label="Type"
            defaultValue={selectedType}
            className="rounded-lg border border-ink/10 bg-surface px-4 py-3"
          >
            {mediaTypes.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </select>

          <select
            name="status"
            aria-label="Status"
            defaultValue={selectedStatus}
            className="rounded-lg border border-ink/10 bg-surface px-4 py-3"
          >
            {statuses.map((status) => (
              <option key={status.value} value={status.value}>
                {status.label}
              </option>
            ))}
          </select>

          <FormSubmitButton
            pendingText="Searching..."
            className="rounded-lg bg-accent px-6 py-3 font-semibold text-black hover:bg-accent-hover"
          >
            Search
          </FormSubmitButton>

          <details
            open={wantedTags.length + avoidedTags.length > 0}
            className="md:col-span-full"
          >
            <summary className="w-fit cursor-pointer py-2 text-sm text-ink-muted hover:text-ink">
              Mood, pace and content filters
            </summary>
            <div className="mt-4 grid gap-6 rounded-xl border border-ink/10 bg-surface p-5 md:grid-cols-3">
              {tagGroups
                .filter((group) => group !== warningGroup)
                .map((group) => (
                  <TagChoices
                    key={group.title}
                    title={group.title}
                    name="tag"
                    tags={group.tags}
                    selected={wantedTags}
                  />
                ))}
              <TagChoices
                title="Leave out stories with"
                name="avoid"
                tags={warningGroup.tags}
                selected={avoidedTags}
              />
              <p className="text-xs text-ink-faint md:col-span-3">
                These filters only find stories that readers have tagged.
              </p>
            </div>
          </details>
        </Form>

        {chips.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
            {chips.map((chip) => (
              <Link
                key={`${chip.name}:${chip.value}`}
                href={urlWithout(chip)}
                aria-label={`Remove filter ${chip.label}`}
                className="rounded-full border border-accent/40 bg-accent/10 px-3 py-1 text-accent-ink hover:bg-accent/20"
              >
                {chip.label} <span aria-hidden="true">×</span>
              </Link>
            ))}
            <Link href="/explore" className="px-2 text-ink-muted hover:text-ink">
              Clear all
            </Link>
          </div>
        )}

        {/* A new key shows the placeholders again for every new search. */}
        <Suspense
          key={`results:${searchKey}`}
          fallback={
            <>
              <LoadingLabel>Loading stories</LoadingLabel>
              <div className="mt-10 h-7" />
              <GridSkeleton />
            </>
          }
        >
          <ExploreResults
            query={query}
            selectedType={selectedType}
            selectedStatus={selectedStatus}
            wantedTags={wantedTags}
            avoidedTags={avoidedTags}
          />
        </Suspense>
      </section>
    </main>
  );
}

function TagChoices({
  title,
  name,
  tags,
  selected,
}: {
  title: string;
  name: string;
  tags: readonly (readonly [string, string])[];
  selected: string[];
}) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold">{title}</legend>
      <div className="mt-3 flex flex-wrap gap-2">
        {tags.map(([tag, label]) => (
          <label
            key={tag}
            className="cursor-pointer rounded-full border border-ink/15 px-3 py-1 text-sm text-ink-soft hover:border-ink/40 has-checked:border-accent has-checked:bg-accent/15 has-checked:text-accent-ink has-focus-visible:outline-2 has-focus-visible:outline-accent"
          >
            <input
              type="checkbox"
              name={name}
              value={tag}
              defaultChecked={selected.includes(tag)}
              className="sr-only"
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

async function ExploreResults({
  query,
  selectedType,
  selectedStatus,
  wantedTags,
  avoidedTags,
}: {
  query: string;
  selectedType: string;
  selectedStatus: string;
  wantedTags: string[];
  avoidedTags: string[];
}) {
  const supabase = await createClient();
  const user = await getCurrentUser();

  const showAdultContent = user ? await getShowAdultContent(supabase) : false;
  let people: FoundReader[] = [];
  let peopleSearchError = false;

  if (query.replace(/^@/, "").length >= 2) {
    try {
      people = await searchReaders(supabase, query, 8);
    } catch (error) {
      console.error(error);
      peopleSearchError = true;
    }
  }

  const usesTags = wantedTags.length + avoidedTags.length > 0;
  const usesMangaUpdates =
    !usesTags &&
    selectedStatus === "all" &&
    (selectedType === "all" ||
      ["manga", "manhwa", "manhua", "light_novel"].includes(selectedType));

  let catalogPage: CatalogPageResult | null = null;

  if (selectedType === "comics" && !usesTags && selectedStatus === "all") {
    try {
      catalogPage = await getGcdCatalogPage(query, 1);
    } catch (error) {
      console.error("Comics could not be loaded:", error);
      catalogPage = null;
    }
  } else if (usesMangaUpdates) {
    try {
      catalogPage = await getMangaUpdatesCatalogPage(
        selectedType,
        1,
        query,
        showAdultContent
      );
    } catch (error) {
      // Fall back to the titles already stored in our own catalog.
      console.error("MangaUpdates explore load failed:", error);
    }

    if (catalogPage && catalogPage.items.length > 0) {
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

  // Signed-out visitors have no database permission to read rating columns.
  let mediaQuery = supabase
    .from("media")
    .select(
      user
        ? `${publicMediaColumns}, average_rating, rating_count`
        : publicMediaColumns
    )
    .order("title", { ascending: true });

  let matchIds: string[] | null = null;
  let storySearchError = false;

  if (query && !catalogPage) {
    try {
      matchIds = (await searchStories(supabase, query, 200)).map(
        (story) => story.id
      );
    } catch (error) {
      console.error(error);
      storySearchError = true;
    }
  }

  if (selectedType !== "all") {
    mediaQuery = mediaQuery.eq(
      "media_type",
      selectedType as
        | "manga"
        | "manhwa"
        | "manhua"
        | "light_novel"
        | "comics"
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

  if (usesTags) {
    const { data: tagged, error: tagError } = await supabase.rpc(
      "media_ids_by_tags",
      { p_include: wantedTags, p_exclude: avoidedTags }
    );

    if (tagError) console.error("Tag search failed:", tagError.message);

    const taggedIds = ((tagged ?? []) as { media_id: string }[]).map(
      (row) => row.media_id
    );
    matchIds = matchIds
      ? matchIds.filter((id) => taggedIds.includes(id))
      : taggedIds;
  }

  // A search needs every match, to keep the closest ones below.
  mediaQuery = matchIds
    ? mediaQuery.in("id", matchIds)
    : mediaQuery.limit(24);

  const { data, error } = catalogPage
    ? { data: null, error: null }
    : await mediaQuery;
  const places = new Map(matchIds?.map((id, index) => [id, index]));
  // Closest matches first, as the search ranked them. A tag search on its own
  // stays in title order.
  const media = query
    ? ((data ?? []) as unknown as MediaRow[])
        .sort((a, b) => places.get(a.id)! - places.get(b.id)!)
        .slice(0, 24)
    : ((data as unknown as MediaRow[] | null)?.slice(0, 24) ?? null);

  return (
    <>
      {(people.length > 0 || peopleSearchError) && (
        <section className="mt-10">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold">People</h2>
            {people.length > 0 && (
              <p className="text-sm text-ink-faint">
                Matching names
              </p>
            )}
          </div>
          {peopleSearchError ? (
            <p role="status" className="mt-4 text-danger">
              Unable to search people right now. Please try again.
            </p>
          ) : (
            <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {people.map((person) => (
                <li key={person.username}>
                  <Link
                    href={`/profile/${encodeURIComponent(person.username)}`}
                    className="flex items-center gap-3 rounded-xl border border-ink/10 bg-surface p-4 transition hover:border-accent/50 hover:bg-raised"
                  >
                    <Avatar
                      name={person.display_name || person.username}
                      url={person.avatar_url}
                      className="h-11 w-11"
                    />
                    <span className="min-w-0">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate font-semibold">
                          {person.display_name || person.username}
                        </span>
                        <UserBadges username={person.username} />
                      </span>
                      <span className="block truncate text-sm text-ink-muted">
                        @{person.username}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <div className="mt-10 flex items-center justify-between">
        <h2 className="text-xl font-semibold">Browse titles</h2>
        <p className="text-sm text-ink-faint">
          {catalogPage
            ? query
              ? "Best matches first"
              : "Catalog results"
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
      ) : error || storySearchError ? (
        <p className="mt-8 text-danger">
          Unable to load the media catalog. Please try again.
        </p>
      ) : media && media.length > 0 ? (
        <div className="mt-6 grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {media.map((item) => (
            <article key={item.id} className="min-w-0">
              <Link href={`/media/${item.slug}`} className="group">
                <div className="aspect-[2/3] overflow-hidden rounded-lg bg-raised">
                  {item.cover_url ? (
                    <img
                      loading="lazy"
                      decoding="async"
                      src={item.cover_url}
                      alt={`${item.title} cover`}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center p-4 text-center text-sm text-ink-faint">
                      No cover available
                    </div>
                  )}
                </div>

                <h3 className="mt-3 line-clamp-2 font-semibold group-hover:text-accent-ink">
                  {item.title}
                </h3>

                <p className="mt-1 text-xs capitalize text-ink-faint">
                  {item.media_type.replace("_", " ")}
                  {item.release_year ? ` · ${item.release_year}` : ""}
                </p>

                {user && (
                  <StarRating
                    rating={item.average_rating ?? null}
                    ratingCount={item.rating_count ?? null}
                  />
                )}
              </Link>
            </article>
          ))}
        </div>
      ) : (
        <div className="mt-8 rounded-xl border border-ink/10 bg-surface px-6 py-16 text-center">
          <h3 className="text-xl font-semibold">No titles found</h3>
          <p className="mt-2 text-sm text-ink-muted">
            {usesTags
                ? "Few stories are tagged so far. Try fewer filters, or tag the ones you’ve read."
                : "Try another search or category."}
          </p>
        </div>
      )}
    </>
  );
}
