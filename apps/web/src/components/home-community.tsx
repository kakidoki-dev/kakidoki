import Link from "next/link";
import { getCurrentUser } from "../lib/supabase/current-user";
import { createClient } from "../lib/supabase/server";
import ListCard, { type ListCardData } from "./list-card";
import ReviewerList, { type Reviewer } from "./reviewer-list";

function Heading({ title, href }: { title: string; href: string }) {
  return (
    <div className="mb-5 flex items-end justify-between border-b border-ink/15 pb-3">
      <h2 className="text-2xl font-bold">{title}</h2>
      <Link href={href} className="py-2 text-sm text-ink-muted hover:text-ink">
        More →
      </Link>
    </div>
  );
}

export async function HomeCommunity() {
  const supabase = await createClient();
  const [lists, reviewers] = await Promise.all([
    supabase.rpc("list_cards", { p_limit: 4 }),
    supabase.rpc("top_reviewers", { p_limit: 3 }),
  ]);

  if (lists.error) {
    console.error("Could not load lists:", lists.error.message);
  }

  if (reviewers.error) {
    console.error("Could not load reviewers:", reviewers.error.message);
  }

  const cards = (lists.data ?? []) as ListCardData[];
  const people = (reviewers.data ?? []) as Reviewer[];

  return (
    <section className="mx-auto grid max-w-[1680px] gap-12 px-6 pb-16 lg:grid-cols-[1fr_300px]">
      <div className="min-w-0">
        <Heading title="Popular Lists" href="/lists" />
        {cards.length > 0 ? (
          <div className="grid gap-8 sm:grid-cols-2">
            {cards.map((list) => (
              <ListCard key={list.id} list={list} />
            ))}
          </div>
        ) : (
          <p className="text-sm text-ink-muted">
            No lists yet.{" "}
            <Link href="/lists/new" className="text-accent-ink hover:underline">
              Make the first one
            </Link>
          </p>
        )}
      </div>

      <div>
        <Heading title="Popular Reviewers" href="/reviewers" />
        {people.length > 0 ? (
          <ReviewerList reviewers={people} />
        ) : (
          <p className="text-sm text-ink-muted">
            Readers will appear here once they write reviews.
          </p>
        )}
      </div>
    </section>
  );
}

const features = [
  [
    "M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 21a2 2 0 0 0 2 0h13",
    "Keep track of every chapter you read, across manga, manhwa, manhua and light novels",
  ],
  [
    "m12 3 2.7 5.8 6.3.7-4.7 4.3 1.3 6.2-5.6-3.2L6.4 20l1.3-6.2L3 9.5l6.3-.7z",
    "Rate stories out of five stars, halves included, and write reviews",
  ],
  [
    "M4 5h16v11H9l-5 4z",
    "Talk about each chapter without spoilers from the ones you haven’t read",
  ],
  [
    "M3 12V4h8l10 10-8 8zM7.5 8h.01",
    "Find stories by mood and pace, and skip content you’d rather avoid",
  ],
  [
    "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
    "Make lists on any topic and share them with other readers",
  ],
  [
    "M12 3v12m-5-5 5 5 5-5M4 20h16",
    "Bring your list with you from AniList or MyAnimeList",
  ],
];

export async function HomeFeatures() {
  if (await getCurrentUser()) return null;

  return (
    <section className="mx-auto max-w-[1680px] px-6 pb-16">
      <h2 className="text-2xl font-bold">KakiDoki lets you…</h2>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {features.map(([icon, text]) => (
          <li
            key={text}
            className="flex items-center gap-5 rounded-xl border border-ink/10 bg-surface p-5"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-9 w-9 shrink-0 text-accent-ink"
            >
              <path d={icon} />
            </svg>
            <p className="leading-6 text-ink-soft">{text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
