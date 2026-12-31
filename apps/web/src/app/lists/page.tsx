import type { Metadata } from "next";
import Link from "next/link";
import ListCard, { type ListCardData } from "../../components/list-card";
import SiteHeader from "../../components/site-header";
import { createClient } from "../../lib/supabase/server";

export const metadata: Metadata = { title: "Lists" };

const pageSize = 24;

export default async function ListsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const page = Math.min(
    1000,
    Math.max(1, Math.floor(Number((await searchParams).page)) || 1)
  );
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_cards", {
    p_limit: pageSize + 1,
    p_offset: (page - 1) * pageSize,
  });
  if (error) console.error("Could not load lists:", error.message);

  const lists = (data ?? []) as ListCardData[];

  return (
    <main className="min-h-screen bg-canvas text-ink">
      <SiteHeader />
      <div className="mx-auto max-w-7xl px-6 py-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-4xl font-bold">Lists</h1>
            <p className="mt-3 text-ink-muted">
              Collections made by readers, most liked first.
            </p>
          </div>
          <Link
            href="/lists/new"
            className="rounded-lg bg-accent px-5 py-2 font-semibold text-black hover:bg-accent-hover"
          >
            + Create a list
          </Link>
        </div>

        {lists.length > 0 ? (
          <div className="mt-10 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {lists.slice(0, pageSize).map((list) => (
              <ListCard key={list.id} list={list} />
            ))}
          </div>
        ) : (
          <p className="mt-10 text-ink-muted">
            {error
              ? "Lists can’t be loaded right now. Please try again later."
              : "No lists here yet. Be the first to make one!"}
          </p>
        )}

        <nav aria-label="Pages" className="mt-12 flex justify-between text-sm">
          {page > 1 ? (
            <Link href={`/lists?page=${page - 1}`} className="text-accent-ink">
              ← Previous
            </Link>
          ) : (
            <span />
          )}
          {lists.length > pageSize && (
            <Link href={`/lists?page=${page + 1}`} className="text-accent-ink">
              Next →
            </Link>
          )}
        </nav>
      </div>
    </main>
  );
}
