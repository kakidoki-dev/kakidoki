import Link from "next/link";
import FormSubmitButton from "../../../components/form-submit-button";
import { redirect } from "next/navigation";
import { unstable_cache } from "next/cache";
import { getCurrentUser } from "../../../lib/supabase/current-user";
import { createClient } from "../../../lib/supabase/server";
import { importMangaUpdatesSeries } from "./actions";

type SearchRecord = {
  series_id?: number | string;
  title?: string;
  url?: string;
  hit_title?: string;
};

type SearchRow = SearchRecord & {
  record?: SearchRecord;
};

const cachedSearch = unstable_cache(
  async (query: string) => {
    const response = await fetch(
      "https://api.mangaupdates.com/v1/series/search",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          search: query,
          stype: "title",
          type: ["Manga"],
          page: 1,
          perpage: 10,
        }),
        cache: "no-store",
      }
    );

    if (!response.ok) {
      return { results: [], failed: true };
    }

    const body = await response.json();
    const rows: SearchRow[] = Array.isArray(body.results)
      ? body.results
      : [];

    const results = rows
      .map((row) => row.record ?? row)
      .filter(
        (row) =>
          row.series_id !== undefined &&
          typeof row.title === "string"
      );

    return { results, failed: false };
  },
  ["mangaupdates-manga-search"],
  { revalidate: 300 }
);

export default async function CatalogImportPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; error?: string }>;
}) {
  const { q, error } = await searchParams;
  const query = (q ?? "").trim().slice(0, 100);

  const supabase = await createClient();
  const user = await getCurrentUser();

  if (!user) redirect("/login");

  const { data: moderator } = await supabase
    .from("review_moderators")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!moderator) redirect("/dashboard");

  const search = query
    ? await cachedSearch(query)
    : { results: [], failed: false };

  return (
    <main className="min-h-screen bg-canvas px-6 py-10 text-ink">
      <div className="mx-auto max-w-4xl">
        <Link href="/moderation/reports" className="text-sm text-accent-ink">
          ← Back to moderation
        </Link>

        <h1 className="mt-8 text-3xl font-bold">Add manga to KakiDoki</h1>
        <p className="mt-2 text-sm text-ink-muted">
          Search MangaUpdates, check the match, then add it to the catalog.
          Metadata source:{" "}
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

        {error && (
          <p className="mt-6 rounded-lg bg-red-500/10 p-3 text-sm text-danger">
            {error}
          </p>
        )}

        <form
          action="/moderation/catalog"
          method="GET"
          className="mt-8 flex gap-3"
        >
          <input
            name="q"
            defaultValue={query}
            required
            maxLength={100}
            placeholder="Search manga titles..."
            className="min-w-0 flex-1 rounded-lg border border-ink/10 bg-surface px-4 py-3 outline-none focus:border-accent"
          />
          <button className="rounded-lg bg-accent px-5 py-3 font-semibold text-black hover:bg-accent-hover">
            Search
          </button>
        </form>

        {query && search.failed && (
          <p className="mt-8 text-danger">
            MangaUpdates search failed. Try again in a little while.
          </p>
        )}

        {query && !search.failed && search.results.length === 0 && (
          <p className="mt-8 text-ink-muted">No matching manga found.</p>
        )}

        <div className="mt-8 space-y-3">
          {search.results.map((item) => {
            const id = String(item.series_id);
            const title = String(item.title);

            return (
              <article
                key={id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-ink/10 bg-surface p-4"
              >
                <div className="min-w-0">
                  <p className="font-semibold">{title}</p>
                  <p className="mt-1 text-xs text-ink-faint">
                    MangaUpdates ID: {id}
                    {item.hit_title ? ` · Match: ${item.hit_title}` : ""}
                  </p>
                </div>

                <form action={importMangaUpdatesSeries}>
                  <input type="hidden" name="seriesId" value={id} />
                  <FormSubmitButton
 pendingText="Adding..." className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-black hover:bg-accent-hover">
                    Add to KakiDoki
                  </FormSubmitButton>
                </form>
              </article>
            );
          })}
        </div>
      </div>
    </main>
  );
}
