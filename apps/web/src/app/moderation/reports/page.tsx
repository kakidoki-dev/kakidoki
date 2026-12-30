import Link from "next/link";
import { redirect } from "next/navigation";
import SiteHeader from "../../../components/site-header";
import { createClient } from "../../../lib/supabase/server";
import { moderateSpoilerReport } from "../../media/[slug]/actions";

export default async function ModerationReportsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: moderator } = await supabase
    .from("review_moderators")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!moderator) {
    redirect("/dashboard");
  }

  const { data: reports } = await supabase
    .from("review_reports")
    .select("id, review_id, reporter_id, reason, created_at")
    .eq("status", "pending")
    .order("created_at", { ascending: false });

  const reportRows = reports ?? [];
  const reviewIds = [...new Set(reportRows.map((report) => report.review_id))];
  const reporterIds = [
    ...new Set(reportRows.map((report) => report.reporter_id)),
  ];

  const { data: reviews } =
    reviewIds.length > 0
      ? await supabase
          .from("reviews")
          .select("id, review_text, media_id")
          .in("id", reviewIds)
      : { data: [] };

  const mediaIds = [...new Set((reviews ?? []).map((review) => review.media_id))];

  const { data: media } =
    mediaIds.length > 0
      ? await supabase
          .from("media")
          .select("id, title, slug")
          .in("id", mediaIds)
      : { data: [] };

  const { data: profiles } =
    reporterIds.length > 0
      ? await supabase
          .from("profiles")
          .select("id, username, display_name")
          .in("id", reporterIds)
      : { data: [] };

  const reviewById = new Map(
    (reviews ?? []).map((review) => [review.id, review])
  );
  const mediaById = new Map((media ?? []).map((item) => [item.id, item]));
  const profileById = new Map(
    (profiles ?? []).map((profile) => [profile.id, profile])
  );

  return (
    <main className="min-h-screen bg-[#141414] text-white">
      <SiteHeader />

      <section className="mx-auto max-w-4xl px-6 py-10">
        <h1 className="text-3xl font-bold">Pending spoiler reports</h1>
        <p className="mt-2 text-sm text-gray-400">
          A different moderator must review moderator flags.
        </p>

        {reportRows.length === 0 ? (
          <p className="mt-8 rounded-xl border border-white/10 bg-[#1c1c1c] p-5 text-gray-400">
            There are no pending reports.
          </p>
        ) : (
          <div className="mt-8 space-y-4">
            {reportRows.map((report) => {
              const review = reviewById.get(report.review_id);
              const item = review ? mediaById.get(review.media_id) : null;
              const reporter = profileById.get(report.reporter_id);
              const reporterName =
                reporter?.display_name ||
                reporter?.username ||
                "KakiDoki reader";

              return (
                <article
                  key={report.id}
                  className="rounded-xl border border-white/10 bg-[#1c1c1c] p-5"
                >
                  <p className="text-sm text-gray-400">
                    Reported by {reporterName} ·{" "}
                    {new Date(report.created_at).toLocaleDateString()}
                    {report.reason === "moderator_flag" &&
                      " · Moderator flag"}
                  </p>

                  {item && review && (
                    <>
                      <Link
                        href={`/media/${item.slug}#review-${review.id}`}
                        className="mt-3 inline-block font-semibold text-[#e6a23c] hover:underline"
                      >
                        {item.title} — open reported review
                      </Link>

                      <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-gray-300">
                        {review.review_text || "This review has no text."}
                      </p>
                    </>
                  )}

                  {report.reporter_id === user.id ? (
                    <p className="mt-5 text-sm text-gray-500">
                      Another moderator must review this report.
                    </p>
                  ) : (
                    <div className="mt-5 flex gap-3">
                      <form action={moderateSpoilerReport}>
                        <input
                          type="hidden"
                          name="reportId"
                          value={report.id}
                        />
                        <input
                          type="hidden"
                          name="decision"
                          value="confirmed"
                        />
                        <button
                          type="submit"
                          className="rounded-lg bg-[#e6a23c] px-4 py-2 font-semibold text-black"
                        >
                          Approve spoiler
                        </button>
                      </form>

                      <form action={moderateSpoilerReport}>
                        <input
                          type="hidden"
                          name="reportId"
                          value={report.id}
                        />
                        <input
                          type="hidden"
                          name="decision"
                          value="rejected"
                        />
                        <button
                          type="submit"
                          className="rounded-lg border border-white/20 px-4 py-2 hover:bg-white/5"
                        >
                          Reject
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
    </main>
  );
}
