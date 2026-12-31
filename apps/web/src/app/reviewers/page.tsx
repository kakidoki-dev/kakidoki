import type { Metadata } from "next";
import ReviewerList, { type Reviewer } from "../../components/reviewer-list";
import SiteHeader from "../../components/site-header";
import { createClient } from "../../lib/supabase/server";

export const metadata: Metadata = { title: "Popular reviewers" };

export default async function ReviewersPage() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("top_reviewers", { p_limit: 50 });
  if (error) console.error("Could not load reviewers:", error.message);

  const reviewers = (data ?? []) as Reviewer[];

  return (
    <main className="min-h-screen bg-canvas text-ink">
      <SiteHeader />
      <div className="mx-auto max-w-2xl px-6 py-12">
        <h1 className="text-4xl font-bold">Popular reviewers</h1>
        <p className="mb-8 mt-3 text-ink-muted">
          The readers who wrote the most reviews in the past 30 days.
        </p>
        {reviewers.length > 0 ? (
          <ReviewerList reviewers={reviewers} />
        ) : (
          <p className="text-ink-muted">
            {error
              ? "Reviewers can’t be loaded right now. Please try again later."
              : "Nobody has written a review yet."}
          </p>
        )}
      </div>
    </main>
  );
}
