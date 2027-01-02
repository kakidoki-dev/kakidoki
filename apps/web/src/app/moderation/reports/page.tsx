import Link from "next/link";
import FormSubmitButton from "../../../components/form-submit-button";
import { redirect } from "next/navigation";
import SiteHeader from "../../../components/site-header";
import UserBadges from "../../../components/user-badges";
import { getCurrentUser } from "../../../lib/supabase/current-user";
import { createClient } from "../../../lib/supabase/server";
import { reportReasons } from "../../../lib/reports";
import { resolvePostReport } from "../../social-actions";
import { moderateSpoilerReport } from "../../media/[slug]/actions";

type PostReport = {
  kind: "comment" | "reply" | "list";
  post_id: string;
  reports: number;
  reasons: string[];
  first_reported_at: string;
  author_id: string;
  username: string;
  display_name: string | null;
  body: string;
  title: string | null;
  slug: string | null;
  anchor: string | null;
};

const kindLabels = {
  comment: "Chapter comment",
  reply: "Reply",
  list: "List",
};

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

  const [{ data: reports }, postResult] = await Promise.all([
    supabase
      .from("review_reports")
      .select("id, review_id, reporter_id, reason, created_at")
      .eq("status", "pending")
      .order("created_at", { ascending: false }),
    supabase.rpc("open_post_reports"),
  ]);
  if (postResult.error) {
    console.error("Could not load post reports:", postResult.error.message);
  }
  const postReports = (postResult.data ?? []) as PostReport[];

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
        <h1 className="text-3xl font-bold">Reports</h1>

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

        <h2 className="mt-10 text-xl font-bold">
          Comments, replies and lists
        </h2>
        {postReports.length === 0 ? (
          <p className="mt-4 rounded-xl border border-ink/10 bg-surface p-5 text-ink-muted">
            {postResult.error
              ? "These reports can’t be loaded right now."
              : "There are no reported posts."}
          </p>
        ) : (
          <ul className="mt-4 space-y-4">
            {postReports.map((report) => (
              <li
                key={report.post_id}
                className="rounded-xl border border-ink/10 bg-surface p-5"
              >
                <p className="text-sm text-ink-muted">
                  {kindLabels[report.kind]} by{" "}
                  <Link
                    href={`/profile/${report.username}`}
                    className="font-semibold text-ink hover:text-accent-ink"
                  >
                    {report.display_name || report.username}
                  </Link>{" "}
                  <UserBadges username={report.username} />{" "}
                  · {Number(report.reports)}{" "}
                  {Number(report.reports) === 1 ? "report" : "reports"} since{" "}
                  {new Date(report.first_reported_at).toLocaleDateString()}
                </p>
                <p className="mt-2 text-sm font-semibold text-accent-ink">
                  {report.reasons
                    .map((reason) => reportReasons[reason] ?? reason)
                    .join(", ")}
                </p>
                <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-ink-soft">
                  {report.body}
                </p>
                <Link
                  href={
                    report.kind === "list"
                      ? `/lists/${report.post_id}`
                      : `/media/${report.slug}#${report.anchor}`
                  }
                  className="mt-3 inline-block text-sm text-accent-ink hover:underline"
                >
                  {report.title ? `See it on ${report.title}` : "Open the list"}
                </Link>
                <div className="mt-5 flex flex-wrap gap-3">
                  <form action={resolvePostReport}>
                    <input type="hidden" name="kind" value={report.kind} />
                    <input type="hidden" name="postId" value={report.post_id} />
                    <input type="hidden" name="remove" value="true" />
                    <FormSubmitButton
                      pendingText="Removing..."
                      confirmMessage={`Remove this ${report.kind}? This can’t be undone.`}
                      className="rounded-lg border border-red-500/40 px-4 py-2 font-semibold text-danger hover:bg-red-500/10"
                    >
                      Remove {report.kind}
                    </FormSubmitButton>
                  </form>
                  {report.author_id === user.id ? (
                    <p className="self-center text-sm text-ink-faint">
                      This is your own post, so another moderator must decide
                      whether to keep it.
                    </p>
                  ) : (
                    <form action={resolvePostReport}>
                      <input type="hidden" name="kind" value={report.kind} />
                      <input
                        type="hidden"
                        name="postId"
                        value={report.post_id}
                      />
                      <FormSubmitButton
                        pendingText="Saving..."
                        className="rounded-lg border border-ink/20 px-4 py-2 hover:bg-ink/5"
                      >
                        Keep it
                      </FormSubmitButton>
                    </form>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}

        <h2 className="mt-12 text-xl font-bold">Review spoilers</h2>
        <p className="mt-2 text-sm text-ink-muted">
          A different moderator must review moderator flags.
        </p>
        {reportRows.length === 0 ? (
          <p className="mt-4 rounded-xl border border-ink/10 bg-surface p-5 text-ink-muted">
            There are no pending reports.
          </p>
        ) : (
          <div className="mt-4 space-y-4">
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
                    <div className="mt-5 flex flex-wrap gap-3">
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
