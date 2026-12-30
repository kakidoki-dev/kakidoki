
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "../../lib/supabase/server";
import SiteHeader from "../../components/site-header";
import { deleteReview } from "../media/[slug]/actions";
import LibraryBrowser, {
  type LibraryLog,
} from "../../components/library-browser";

const readingStatuses = [
  { value: "reading", label: "Currently Reading" },
  { value: "completed", label: "Completed" },
  { value: "on_hold", label: "On Hold" },
  { value: "dropped", label: "Dropped" },
  { value: "plan_to_read", label: "Plan to Read" },
];

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ reviewError?: string }>;
}) {
  const { reviewError: deleteReviewError } = await searchParams;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const displayName =
    user.user_metadata?.display_name || user.email || "Reader";

  // Fetch the authenticated user's reading logs and related media.
  const { data: logs, error } = await supabase
    .from("reading_logs")
    .select(`
      id,
      status,
      current_chapter,
      total_chapters,
      updated_at,
      media (
        id,
        title,
        slug,
        cover_url,
        media_type
      )
    `)
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false });

  const { data: reviewData, error: reviewQueryError } = await supabase
    .from("reviews")
    .select("id, media_id, rating, review_text, contains_spoilers, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  const userReviews = reviewData ?? [];

  const reviewMediaIds = [
    ...new Set(userReviews.map((review) => review.media_id)),
  ];

  let reviewMediaMap = new Map<
    string,
    {
      title: string;
      slug: string;
      cover_url: string | null;
      media_type: string;
    }
  >();

  if (reviewMediaIds.length > 0) {
    const { data: reviewMedia } = await supabase
      .from("media")
      .select("id, title, slug, cover_url, media_type")
      .in("id", reviewMediaIds);

    reviewMediaMap = new Map(
      (reviewMedia ?? []).map((media) => [
        media.id,
        {
          title: media.title,
          slug: media.slug,
          cover_url: media.cover_url,
          media_type: media.media_type,
        },
      ])
    );
  }

  const reviewError = reviewQueryError || deleteReviewError;
  const readingLogs = logs ?? [];

  const getCount = (status: string) =>
    readingLogs.filter((log) => log.status === status).length;

  const totalStories = readingLogs.length;

  return (
    <main className="min-h-screen bg-[#141414] text-white">
      <SiteHeader />

      <div className="mx-auto max-w-6xl px-6 py-8">
        {/* Welcome */}
        <section className="py-10">
          <p className="text-sm font-semibold tracking-widest text-[#e6a23c]">
            YOUR DASHBOARD
          </p>

          <h1 className="mt-3 text-3xl font-bold sm:text-4xl">
            Welcome, {displayName}!
          </h1>

          <p className="mt-3 text-gray-400">
            Keep track of your favorite stories and reading progress.
          </p>
        </section>

        {/* My Library */}
        <section>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold">My Library</h2>
              <p className="mt-2 text-sm text-gray-400">
                Your personal reading collection.
              </p>
            </div>

            <Link
              href="/explore"
              className="rounded-lg bg-[#e6a23c] px-5 py-2 text-sm font-semibold text-black hover:bg-[#f0b34f]"
            >
              + Add Stories
            </Link>
          </div>

          {/* Error Message */}
          {error ? (
            <div className="mt-6 rounded-xl border border-red-500/30 bg-red-500/10 p-5 text-sm text-red-400">
              Unable to load your library. Please refresh the page.
            </div>
          ) : (
            <>
              {/* Statistics */}
              <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
                {readingStatuses.map((status) => (
                  <div
                    key={status.value}
                    className="rounded-xl border border-white/10 bg-[#1c1c1c] p-4"
                  >
                    <p className="text-2xl font-bold text-[#e6a23c]">
                      {getCount(status.value)}
                    </p>

                    <p className="mt-2 text-sm text-gray-400">
                      {status.label}
                    </p>
                  </div>
                ))}
              </div>

              {/* Total Stories */}
              <div className="mt-6 rounded-xl border border-white/10 bg-[#1c1c1c] p-5">
                <p className="text-sm text-gray-400">
                  Total Stories in Your Library
                </p>

                <p className="mt-2 text-3xl font-bold">
                  {totalStories}
                </p>
              </div>

              {/* Interactive My Library */}
              <LibraryBrowser logs={readingLogs as LibraryLog[]} />
            </>
          )}
        </section>

        <section className="mt-14">
          <div className="mb-5">
            <h2 className="text-2xl font-bold">
              Your Reviews ({userReviews.length})
            </h2>
            <p className="mt-2 text-sm text-gray-400">
              Edit or delete reviews you have written.
            </p>
          </div>

          {reviewError ? (
            <p className="rounded-xl border border-red-500/30 bg-red-500/10 p-5 text-sm text-red-400">
              Unable to load your reviews. Please refresh the page.
            </p>
          ) : userReviews.length === 0 ? (
            <div className="rounded-xl border border-white/10 bg-[#1c1c1c] p-5 text-sm text-gray-400">
              You haven’t written any reviews yet.
            </div>
          ) : (
            <div className="space-y-4">
              {userReviews.map((review) => {
                const media = reviewMediaMap.get(review.media_id);

                return (
                  <article
                    key={review.id}
                    className="rounded-xl border border-white/10 bg-[#1c1c1c] p-5"
                  >
                    <div className="flex gap-4">
                      {media?.cover_url && (
                        <img
                          src={media.cover_url}
                          alt={`${media.title} cover`}
                          className="h-24 w-16 shrink-0 rounded-lg object-cover"
                        />
                      )}

                      <div className="min-w-0 flex-1">
                        {media ? (
                          <Link
                            href={`/media/${media.slug}`}
                            className="font-semibold hover:text-[#e6a23c]"
                          >
                            {media.title}
                          </Link>
                        ) : (
                          <p className="font-semibold">Story unavailable</p>
                        )}

                        {media && (
                          <p className="mt-1 text-xs capitalize text-gray-500">
                            {media.media_type.replaceAll("_", " ")}
                          </p>
                        )}

                        <p className="mt-2 font-semibold text-[#e6a23c]">
                          ★ {Number(review.rating).toFixed(1)} / 5
                        </p>

                        <p className="mt-1 text-xs text-gray-500">
                          {new Date(review.created_at).toLocaleDateString()}
                        </p>

                        {review.contains_spoilers && (
                          <p className="mt-2 text-xs font-semibold text-amber-400">
                            Marked as spoiler
                          </p>
                        )}
                      </div>
                    </div>

                    {review.review_text && (
                      <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-gray-300">
                        {review.review_text}
                      </p>
                    )}

                    {media && (
                      <div className="mt-4 flex gap-3">
                        <Link
                          href={`/media/${media.slug}?editReview=true#edit-review`}
                          className="rounded-lg bg-[#e6a23c] px-4 py-2 text-sm font-semibold text-black hover:bg-[#f0b34f]"
                        >
                          Edit
                        </Link>

                        <form action={deleteReview}>
                          <input
                            type="hidden"
                            name="mediaId"
                            value={review.media_id}
                          />
                          <input
                            type="hidden"
                            name="slug"
                            value={media.slug}
                          />
                          <input
                            type="hidden"
                            name="returnTo"
                            value="dashboard"
                          />

                          <button className="rounded-lg border border-red-500/40 px-4 py-2 text-sm font-semibold text-red-400 hover:bg-red-500/10">
                            Delete
                          </button>
                        </form>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
