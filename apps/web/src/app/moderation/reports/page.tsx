import Link from "next/link";
import FormSubmitButton from "../../../components/form-submit-button";
import { redirect } from "next/navigation";
import SiteHeader from "../../../components/site-header";
import { getCurrentUser } from "../../../lib/supabase/current-user";
import { createClient } from "../../../lib/supabase/server";
import { moderateSpoilerReport } from "../../media/[slug]/actions";

export default async function ModerationReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; updated?: string }>;
}) {
  const { error, updated } = await searchParams;
  const supabase = await createClient();
  const user = await getCurrentUser();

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
    <main className="min-h-screen bg-canvas text-ink">
      <SiteHeader />

      <section className="mx-auto max-w-4xl px-6 py-10">
        <h1 className="text-3xl font-bold">Pending spoiler reports</h1>
        <p className="mt-2 text-sm text-ink-muted">
          A different moderator must review moderator flags.
        </p>

        {(error || updated === "true") && (
          <p
            role="status"
            className={`mt-6 rounded-lg p-3 text-sm ${
              error
                ? "bg-red-500/10 text-danger"
                : "bg-green-500/10 text-success"
            }`}
          >
            {error ?? "Your decision was saved."}
          </p>
        )}

        {reportRows.length === 0 ? (
          <p className="mt-8 rounded-xl border border-ink/10 bg-surface p-5 text-ink-muted">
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
                  className="rounded-xl border border-ink/10 bg-surface p-5"
                >
                  <p className="text-sm text-ink-muted">
                    Reported by {reporterName} ·{" "}
                    {new Date(report.created_at).toLocaleDateString()}
                    {report.reason === "moderator_flag" &&
                      " · Moderator flag"}
                  </p>

                  {item && review && (
                    <>
                      <Link
                        href={`/media/${item.slug}#review-${review.id}`}
                        className="mt-3 inline-block font-semibold text-accent-ink hover:underline"
                      >
                        {item.title} — open reported review
                      </Link>

                      <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-ink-soft">
                        {review.review_text || "This review has no text."}
                      </p>
                    </>
                  )}

                  {report.reporter_id === user.id ? (
                    <p className="mt-5 text-sm text-ink-faint">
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
                        <FormSubmitButton
 pendingText="Saving..."
                          className="rounded-lg bg-accent px-4 py-2 font-semibold text-black"
                        >
                          Approve spoiler
                        </FormSubmitButton>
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
                        <FormSubmitButton
 pendingText="Saving..."
                          className="rounded-lg border border-ink/20 px-4 py-2 hover:bg-ink/5"
                        >
                          Reject
                        </FormSubmitButton>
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
