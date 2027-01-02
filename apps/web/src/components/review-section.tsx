
import Link from "next/link";
import FormSubmitButton from "./form-submit-button";
import { getCurrentUser } from "../lib/supabase/current-user";
import { createClient } from "../lib/supabase/server";
import {
  deleteReview,
  flagReviewForModeration,
  submitReview,
} from "../app/media/[slug]/actions";
import { loadPostExtras } from "../lib/social";
import { noReactions, summarizeReactions } from "../lib/reactions";
import PostReplies from "./post-replies";
import UserBadges from "./user-badges";
import ReviewReactionPicker from "./review-reaction-picker";
import {
  ReviewSpoilerProvider,
  SpoilerReviewText,
} from "./review-spoiler-controls";

type ReviewSectionProps = {
  mediaId: string;
  slug: string;
  openEdit?: boolean;
};

export default async function ReviewSection({
  mediaId,
  slug,
  openEdit = false,
}: ReviewSectionProps) {
  const supabase = await createClient();

  const user = await getCurrentUser();

  // Keep individual reviews restricted to logged-in users.
  if (!user) {
    // Visitors see the average only; the reviews themselves need an account.
    const { data: rating } = await supabase
      .from("media")
      .select("average_rating, rating_count")
      .eq("id", mediaId)
      .maybeSingle();

    return (
      <section className="mt-12 rounded-xl border border-ink/10 bg-surface p-6">
        <h2 className="text-xl font-bold">Community Reviews</h2>

        {rating && rating.rating_count > 0 && (
          <p className="mt-3 text-accent-ink">
            <span className="text-2xl font-bold">
              ★ {Number(rating.average_rating).toFixed(2)}
            </span>
            <span className="ml-2 text-sm text-ink-muted">
              {rating.rating_count}{" "}
              {rating.rating_count === 1 ? "rating" : "ratings"}
            </span>
          </p>
        )}

        <p className="mt-3 text-sm text-ink-muted">
          Log in to read and write reviews.
        </p>

        <div className="mt-5 flex gap-3">
          <Link
            href={`/login?next=${encodeURIComponent(`/media/${slug}`)}`}
            className="rounded-lg bg-accent px-5 py-2 font-semibold text-black"
          >
            Log in
          </Link>

          <Link
            href={`/register?next=${encodeURIComponent(`/media/${slug}`)}`}
            className="rounded-lg border border-ink/20 px-5 py-2"
          >
            Register
          </Link>
        </div>
      </section>
    );
  }

  const [
    { data: reviews },
    { data: media },
    { data: ownReview },
    { data: moderator },
  ] = await Promise.all([
    supabase
      .from("reviews")
      .select(
        "id, user_id, rating, review_text, contains_spoilers, spoiler_pending_review, created_at"
      )
      .eq("media_id", mediaId)
      .order("created_at", { ascending: false }),

    supabase
      .from("media")
      .select("average_rating, rating_count")
      .eq("id", mediaId)
      .single(),

    supabase
      .from("reviews")
      .select(
        "rating, review_text, contains_spoilers, spoiler_locked, spoiler_pending_review"
      )
      .eq("media_id", mediaId)
      .eq("user_id", user.id)
      .maybeSingle(),

    supabase
      .from("review_moderators")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);

  const reviewIds = (reviews ?? []).map((review) => review.id);

  const extras = await loadPostExtras(supabase, "review", reviewIds, user.id);

  const { data: reactions } =
    reviewIds.length > 0
      ? await supabase
          .from("review_reactions")
          .select("review_id, user_id, reaction_type")
          .in("review_id", reviewIds)
      : { data: [] };

  const { data: myReports } =
    reviewIds.length > 0
      ? await supabase
          .from("review_reports")
          .select("review_id, status")
          .eq("reporter_id", user.id)
          .in("review_id", reviewIds)
      : { data: [] };

  const reportStatusByReview = new Map(
    (myReports ?? []).map((report) => [report.review_id, report.status])
  );

  const reactionsByReview = summarizeReactions(
    (reactions ?? []).map((row) => ({
      targetId: row.review_id,
      userId: row.user_id,
      type: row.reaction_type,
    })),
    user.id
  );

  // Retrieve the public profile information of each reviewer.
  const reviewerIds = [
    ...new Set((reviews ?? []).map((review) => review.user_id)),
  ];

  const { data: profiles } =
    reviewerIds.length > 0
      ? await supabase
          .from("profiles")
          .select("id, username, display_name, avatar_url")
          .in("id", reviewerIds)
      : { data: [] };

  const profileMap = new Map(
    (profiles ?? []).map((profile) => [profile.id, profile])
  );

  return (
    <section className="mt-12 space-y-8">
      {/* Community Rating Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Community Reviews</h2>

          <div className="mt-3 flex items-center gap-3">
            <span className="text-3xl font-bold text-accent-ink">
              {media?.rating_count
                ? Number(media.average_rating).toFixed(2)
                : "—"}
            </span>

            <div>
              <p className="text-sm text-ink-soft">Average rating</p>
              <p className="text-xs text-ink-faint">
                {media?.rating_count ?? 0} ratings
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Write or Update Review */}
      <details
        id="edit-review"
        open={openEdit}
        className="group rounded-xl border border-ink/10 bg-surface"
      >
        <summary className="flex cursor-pointer list-none items-center justify-between p-5">
          <div>
            <h3 className="font-semibold text-ink">
              {ownReview ? "Update Your Review" : "Write a Review"}
            </h3>

            <p className="mt-1 text-sm text-ink-muted">
              Share your thoughts about this story.
            </p>
          </div>

          <span className="rounded-lg bg-accent px-5 py-2 text-sm font-semibold text-black transition hover:bg-accent-hover">
            {ownReview ? "Edit Review" : "Write a Review"}
          </span>
        </summary>

        <div className="border-t border-ink/10 p-5">
          <form action={submitReview} className="space-y-4">
            <input type="hidden" name="mediaId" value={mediaId} />
            <input type="hidden" name="slug" value={slug} />

            <div>
              <label
                htmlFor="rating"
                className="mb-2 block text-sm text-ink-soft"
              >
                Your Rating
              </label>

              <select
                id="rating"
                name="rating"
                defaultValue={ownReview?.rating ?? "5"}
                required
                className="w-full rounded-lg border border-ink/10 bg-raised p-3 text-ink"
              >
                <option value="5">5 - Excellent</option>
                <option value="4.5">4.5 - Great</option>
                <option value="4">4 - Very Good</option>
                <option value="3.5">3.5 - Good</option>
                <option value="3">3 - Average</option>
                <option value="2.5">2.5 - Below Average</option>
                <option value="2">2 - Poor</option>
                <option value="1.5">1.5 - Bad</option>
                <option value="1">1 - Very Bad</option>
                <option value="0.5">0.5 - Terrible</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="reviewText"
                className="mb-2 block text-sm text-ink-soft"
              >
                Your Review
              </label>

              <textarea
                id="reviewText"
                name="reviewText"
                defaultValue={ownReview?.review_text ?? ""}
                maxLength={2000}
                rows={5}
                placeholder="Share your thoughts about this story..."
                className="w-full rounded-lg border border-ink/10 bg-raised p-3 text-ink placeholder:text-ink-faint"
              />
            </div>

            <label className="flex items-center gap-2 text-sm text-ink-soft">
              <input
                type="checkbox"
                name="containsSpoilers"
                defaultChecked={ownReview?.contains_spoilers ?? false}
                disabled={
                  ownReview?.spoiler_locked ||
                  ownReview?.spoiler_pending_review
                }
                className="accent-accent"
              />
              This review contains spoilers
              {(ownReview?.spoiler_locked ||
                ownReview?.spoiler_pending_review) && (
                <span className="text-xs text-ink-faint">
                  {ownReview.spoiler_pending_review
                    ? "A moderator flagged this review for a second review. You can edit or delete the review, but can’t remove this label."
                    : "A moderator marked this review as a spoiler. You can edit or delete the review, but can’t remove this label."}
                </span>
              )}
            </label>

            <FormSubmitButton
 pendingText="Saving..."
              className="rounded-lg bg-accent px-6 py-3 font-semibold text-black hover:bg-accent-hover"
            >
              {ownReview ? "Update Review" : "Submit Review"}
            </FormSubmitButton>
          </form>

          {ownReview && (
            <form action={deleteReview} className="mt-4">
              <input type="hidden" name="mediaId" value={mediaId} />
              <input type="hidden" name="slug" value={slug} />

              <FormSubmitButton
 pendingText="Deleting..."
 confirmMessage="Delete this review? This can’t be undone."
                className="rounded-lg border border-red-500/40 px-6 py-3 font-semibold text-danger transition hover:bg-red-500/10"
              >
                Delete Review
              </FormSubmitButton>
            </form>
          )}
        </div>
      </details>

      {/* Reader Reviews */}
      <ReviewSpoilerProvider
        title={`Reader Reviews (${reviews?.length ?? 0})`}
      >
        <div className="space-y-4">
        {reviews && reviews.length > 0 ? (
          reviews.map((review) => {
            const reviewer = profileMap.get(review.user_id);

            const reviewerName =
              reviewer?.display_name || reviewer?.username || "KakiDoki Reader";
            const summary = reactionsByReview.get(review.id);

            return (
              <article
                key={review.id}
                id={`review-${review.id}`}
                className="scroll-mt-24 rounded-xl border border-ink/10 bg-surface p-5"
              >
                {/* Reviewer Identity */}
<div className="flex items-center justify-between gap-3">
  {reviewer?.username ? (
    <Link
      href={`/profile/${encodeURIComponent(reviewer.username)}`}
      className="group flex min-w-0 items-center gap-3"
    >
      {reviewer.avatar_url ? (
        <img
          src={reviewer.avatar_url}
          alt={`${reviewerName}'s profile picture`}
          className="h-11 w-11 shrink-0 rounded-full border border-ink/10 object-cover"
        />
      ) : (
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent font-bold text-black">
          {reviewerName[0].toUpperCase()}
        </div>
      )}

      <div className="min-w-0">
        <p className="flex items-center gap-1.5">
          <span className="truncate font-semibold text-ink transition group-hover:text-accent-ink">
            {reviewerName}
          </span>
          <UserBadges username={reviewer.username} />
        </p>

        <p className="truncate text-xs text-ink-faint">
          @{reviewer.username}
        </p>
      </div>
    </Link>
  ) : (
    <div className="flex min-w-0 items-center gap-3">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent font-bold text-black">
        {reviewerName[0].toUpperCase()}
      </div>

      <div className="min-w-0">
        <p className="truncate font-semibold text-ink">
          {reviewerName}
        </p>
        <p className="truncate text-xs text-ink-faint">Reader</p>
      </div>
    </div>
  )}

  <span className="shrink-0 text-xs text-ink-faint">
    {new Date(review.created_at).toLocaleDateString()}
  </span>
</div>

                {/* Review Rating */}
                <div className="mt-4">
                  <span className="font-semibold text-accent-ink">
                    ★ {Number(review.rating).toFixed(1)} / 5
                  </span>
                </div>

                {/* Review Text */}
                {review.review_text && (
                  <SpoilerReviewText
                    text={review.review_text}
                    containsSpoilers={review.contains_spoilers}
                    isOwner={review.user_id === user.id}
                    spoilerPendingReview={review.spoiler_pending_review}
                  />
                )}

                {moderator &&
                  review.user_id !== user.id &&
                  !review.contains_spoilers && (
                    <form
                      action={flagReviewForModeration}
                      className="mt-4"
                    >
                      <input type="hidden" name="mediaId" value={mediaId} />
                      <input type="hidden" name="slug" value={slug} />
                      <input type="hidden" name="reviewId" value={review.id} />
                      <FormSubmitButton
 pendingText="Flagging..."
                        className="rounded-lg border border-ink/10 px-3 py-1.5 text-sm text-ink-muted hover:border-ink/30 hover:text-ink"
                      >
                        Flag for second review
                      </FormSubmitButton>
                    </form>
                  )}

                <ReviewReactionPicker
                  mediaId={mediaId}
                  slug={slug}
                  reviewId={review.id}
                  counts={summary?.counts ?? noReactions}
                  myReaction={summary?.mine ?? null}
                  isOwn={review.user_id === user.id}
                  canReport={
                    review.user_id !== user.id && !review.contains_spoilers
                  }
                  reportStatus={reportStatusByReview.get(review.id) ?? null}
                />

                {extras && (
                  <PostReplies
                    target="review"
                    postId={review.id}
                    slug={slug}
                    replies={extras.replies.get(review.id) ?? []}
                    readerId={user.id}
                    isModerator={Boolean(moderator)}
                    isOwn={review.user_id === user.id}
                    isMuted={extras.muted.has(review.id)}
                    reported={extras.reported}
                  />
                )}
              </article>
            );
          })
        ) : (
          <p className="text-sm text-ink-faint">
            No reviews yet. Be the first to share your thoughts!
          </p>
        )}
        </div>
      </ReviewSpoilerProvider>
    </section>
  );
}
