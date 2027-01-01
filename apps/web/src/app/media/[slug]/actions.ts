
"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  blockedLanguageMessage,
  hasBlockedLanguage,
} from "../../../lib/blocked-language";
import { isReactionType } from "../../../lib/reactions";
import { createClient } from "../../../lib/supabase/server";
import { isUuid } from "../../../lib/uuid";

export async function submitReview(formData: FormData) {
  const mediaId = String(formData.get("mediaId") ?? "");
  const slug = String(formData.get("slug") ?? "");
  const rating = Number(formData.get("rating"));
  const reviewText = String(formData.get("reviewText") ?? "").trim();
  const containsSpoilers = formData.get("containsSpoilers") === "on";

  if (!mediaId || !slug || !Number.isFinite(rating)) {
    redirect(`/media/${slug}?error=Invalid%20review%20details`);
  }

  if (
    rating < 0.5 ||
    rating > 5 ||
    rating * 2 !== Math.round(rating * 2)
  ) {
    redirect(`/media/${slug}?error=Rating%20must%20be%20between%200.5%20and%205`);
  }

  if (reviewText.length > 2000) {
    redirect(`/media/${slug}?error=Review%20is%20too%20long`);
  }

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  if (await hasBlockedLanguage(supabase, reviewText)) {
    redirect(
      `/media/${slug}?error=${encodeURIComponent(blockedLanguageMessage)}`
    );
  }

  // Check whether this user already reviewed this media.
  const { data: existingReview, error: lookupError } = await supabase
    .from("reviews")
    .select("id, spoiler_locked, spoiler_pending_review")
    .eq("user_id", user.id)
    .eq("media_id", mediaId)
    .maybeSingle();

  if (lookupError) {
    redirect(`/media/${slug}?error=Unable%20to%20check%20existing%20review`);
  }

  let error;

  if (existingReview) {
    // Update only editable review fields.
    const result = await supabase
      .from("reviews")
      .update({
        rating,
        review_text: reviewText || null,
        contains_spoilers:
          existingReview.spoiler_locked || existingReview.spoiler_pending_review
          ? true
          : containsSpoilers,
        updated_at: new Date().toISOString(),
      })
      .eq("id", existingReview.id)
      .eq("user_id", user.id);

    error = result.error;
  } else {
    // Create a new review owned by the authenticated user.
    const result = await supabase
      .from("reviews")
      .insert({
        user_id: user.id,
        media_id: mediaId,
        rating,
        review_text: reviewText || null,
        contains_spoilers: containsSpoilers,
        updated_at: new Date().toISOString(),
      });

    error = result.error;
  }

  if (error) {
    redirect(`/media/${slug}?error=${encodeURIComponent(error.message)}`);
  }

  revalidatePath(`/media/${slug}`);
  redirect(`/media/${slug}?review=success`);
}



export async function deleteReview(formData: FormData) {
  const mediaId = String(formData.get("mediaId") ?? "");
  const slug = String(formData.get("slug") ?? "");
  const returnToDashboard = formData.get("returnTo") === "dashboard";

  if (!mediaId || !slug) {
    redirect("/dashboard");
  }

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=${encodeURIComponent("/dashboard")}`);
  }

  const { error } = await supabase
    .from("reviews")
    .delete()
    .eq("media_id", mediaId)
    .eq("user_id", user.id);

  if (error) {
    redirect(
      returnToDashboard
        ? `/dashboard?reviewError=${encodeURIComponent(error.message)}`
        : `/media/${slug}?error=${encodeURIComponent(error.message)}`
    );
  }

  revalidatePath(`/media/${slug}`);
  revalidatePath("/dashboard");

  redirect(
    returnToDashboard
      ? "/dashboard"
      : `/media/${slug}?review=deleted`
  );
}

// Stays on the page: the picker already shows the change, and a redirect would
// scroll the reader away from what they clicked.
export async function toggleReaction(
  target: "review" | "comment",
  targetId: string,
  slug: string,
  reactionType: string
): Promise<{ error?: string }> {
  if (
    !["review", "comment"].includes(target) ||
    !isUuid(targetId) ||
    !/^[a-zA-Z0-9-]+$/.test(slug) ||
    !isReactionType(reactionType)
  ) {
    return { error: "That reaction didn’t work. Refresh the page and try again." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/media/${slug}`)}`);
  }

  const [table, column] =
    target === "review"
      ? ["review_reactions", "review_id"]
      : ["chapter_comment_reactions", "comment_id"];

  const { data: existing, error: lookupError } = await supabase
    .from(table)
    .select("reaction_type")
    .eq(column, targetId)
    .eq("user_id", user.id)
    .maybeSingle();

  // The database refuses reactions to your own posts or to hidden ones.
  const { error } = lookupError
    ? { error: lookupError }
    : existing?.reaction_type === reactionType
      ? await supabase
          .from(table)
          .delete()
          .eq(column, targetId)
          .eq("user_id", user.id)
      : await supabase
          .from(table)
          .upsert(
            {
              [column]: targetId,
              user_id: user.id,
              reaction_type: reactionType,
            },
            { onConflict: `${column},user_id` }
          );

  if (error) {
    console.error("Saving a reaction failed:", error.message);
    return { error: "Your reaction wasn’t saved. Please try again." };
  }

  revalidatePath(`/media/${slug}`);
  return {};
}

// Takes the wanted state, so a repeated click can't undo itself.
export async function setMediaLike(
  mediaId: string,
  slug: string,
  liked: boolean
): Promise<{ error?: string }> {
  if (!isUuid(mediaId) || !/^[a-zA-Z0-9-]+$/.test(slug)) {
    return { error: "That didn’t work. Refresh the page and try again." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/media/${slug}`)}`);
  }

  const { error } = liked
    ? await supabase
        .from("media_likes")
        .insert({ media_id: mediaId, user_id: user.id })
    : await supabase
        .from("media_likes")
        .delete()
        .eq("media_id", mediaId)
        .eq("user_id", user.id);

  // 23505: already liked, for example in another tab.
  if (error && error.code !== "23505") {
    console.error("Saving a like failed:", error.message);
    return { error: "Your like wasn’t saved. Please try again." };
  }

  revalidatePath(`/media/${slug}`);
  return {};
}

export async function reportUnmarkedSpoiler(formData: FormData) {
  const mediaId = String(formData.get("mediaId") ?? "");
  const slug = String(formData.get("slug") ?? "");
  const reviewId = String(formData.get("reviewId") ?? "");

  if (!mediaId || !reviewId || !/^[a-zA-Z0-9-]+$/.test(slug)) {
    redirect("/explore");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/media/${slug}`)}`);
  }

  const { data: media } = await supabase
    .from("media")
    .select("id")
    .eq("id", mediaId)
    .eq("slug", slug)
    .maybeSingle();

  const { data: review } = await supabase
    .from("reviews")
    .select("id, user_id, contains_spoilers")
    .eq("id", reviewId)
    .eq("media_id", mediaId)
    .maybeSingle();

  if (
    !media ||
    !review ||
    review.user_id === user.id ||
    review.contains_spoilers
  ) {
    redirect(`/media/${slug}`);
  }

  const { error } = await supabase.from("review_reports").insert({
    review_id: reviewId,
    reporter_id: user.id,
    reason: "unmarked_spoiler",
  });

  if (error && error.code !== "23505") {
    redirect(`/media/${slug}?error=${encodeURIComponent(error.message)}`);
  }

  revalidatePath(`/media/${slug}`);
  redirect(`/media/${slug}#review-${reviewId}`);
}

export async function flagReviewForModeration(formData: FormData) {
  const mediaId = String(formData.get("mediaId") ?? "");
  const slug = String(formData.get("slug") ?? "");
  const reviewId = String(formData.get("reviewId") ?? "");

  if (!mediaId || !reviewId || !/^[a-zA-Z0-9-]+$/.test(slug)) {
    redirect("/explore");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/media/${slug}`)}`);
  }

  const { data: moderator } = await supabase
    .from("review_moderators")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!moderator) {
    redirect("/dashboard");
  }

  const { data: media } = await supabase
    .from("media")
    .select("id")
    .eq("id", mediaId)
    .eq("slug", slug)
    .maybeSingle();

  const { data: review } = await supabase
    .from("reviews")
    .select("id, user_id, contains_spoilers")
    .eq("id", reviewId)
    .eq("media_id", mediaId)
    .maybeSingle();

  if (!media || !review || review.user_id === user.id || review.contains_spoilers) {
    redirect(`/media/${slug}`);
  }

  const { error } = await supabase.rpc("flag_review_for_moderation", {
    p_review_id: reviewId,
  });

  if (error) {
    redirect(`/media/${slug}?error=${encodeURIComponent(error.message)}`);
  }

  revalidatePath(`/media/${slug}`);
  revalidatePath("/moderation/reports");
  redirect(`/media/${slug}#review-${reviewId}`);
}

export async function moderateSpoilerReport(formData: FormData) {
  const reportId = String(formData.get("reportId") ?? "");
  const decision = String(formData.get("decision") ?? "");

  if (!reportId || (decision !== "confirmed" && decision !== "rejected")) {
    redirect("/moderation/reports");
  }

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

  const { error } = await supabase.rpc("moderate_spoiler_report", {
    p_report_id: reportId,
    p_decision: decision,
  });

  if (error) {
    redirect(
      `/moderation/reports?error=${encodeURIComponent(error.message)}`
    );
  }

  revalidatePath("/moderation/reports");
  revalidatePath("/media/[slug]", "page");
  redirect("/moderation/reports?updated=true");
}

export async function saveReadingLog(formData: FormData) {
  const mediaId = String(formData.get("mediaId") ?? "");
  const slug = String(formData.get("slug") ?? "");
  const status = String(formData.get("status") ?? "");
  const currentChapter = Number(formData.get("currentChapter") ?? 0);

  const totalChapterInput = String(
    formData.get("totalChapters") ?? ""
  ).trim();

  const totalChapters =
    totalChapterInput === "" ? null : Number(totalChapterInput);

  const allowedStatuses = [
    "reading",
    "completed",
    "on_hold",
    "dropped",
    "plan_to_read",
  ];

  if (
    !mediaId ||
    !slug ||
    !allowedStatuses.includes(status) ||
    !Number.isFinite(currentChapter) ||
    currentChapter < 0 ||
    (totalChapters !== null &&
      (!Number.isFinite(totalChapters) || totalChapters < 0)) ||
    (totalChapters !== null && currentChapter > totalChapters)
  ) {
    redirect(`/media/${slug}?library=invalid`);
  }

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/media/${slug}`)}`);
  }

  // Verify that the media ID actually belongs to this slug.
  const { data: media } = await supabase
    .from("media")
    .select("id")
    .eq("id", mediaId)
    .eq("slug", slug)
    .maybeSingle();

  if (!media) {
    redirect("/explore");
  }

  // Preserve the original started date when updating an entry.
  const { data: existingLog } = await supabase
    .from("reading_logs")
    .select("started_at, completed_at")
    .eq("user_id", user.id)
    .eq("media_id", mediaId)
    .maybeSingle();

  const today = new Date().toISOString().split("T")[0];

  const startedAt =
    existingLog?.started_at ??
    (status !== "plan_to_read" ? today : null);

  const { error } = await supabase
    .from("reading_logs")
    .upsert(
      {
        user_id: user.id,
        media_id: mediaId,
        status,
        current_chapter: currentChapter,
        total_chapters: totalChapters,
        started_at: startedAt,
        completed_at:
          status === "completed" ? (existingLog?.completed_at ?? today) : null,
        updated_at: new Date().toISOString(),
      },
      {
        onConflict: "user_id,media_id",
      }
    );

  if (error) {
    redirect(`/media/${slug}?library=error`);
  }

  revalidatePath(`/media/${slug}`);
  revalidatePath("/dashboard");

  redirect(`/media/${slug}?library=saved`);
}

export async function deleteReadingLog(formData: FormData) {
  const slug = String(formData.get("slug") ?? "");
  // Set when removing from the reader's own profile, to stay on that page.
  const username = String(formData.get("username") ?? "");
  const profilePath = /^\w{3,24}$/.test(username)
    ? `/profile/${username}`
    : null;

  if (!/^[a-zA-Z0-9-]+$/.test(slug)) {
    redirect("/explore");
  }

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(
      `/login?next=${encodeURIComponent(profilePath ?? `/media/${slug}`)}`
    );
  }

  const { data: media } = await supabase
    .from("media")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();

  if (!media) {
    redirect("/explore");
  }

  const { error } = await supabase
    .from("reading_logs")
    .delete()
    .eq("user_id", user.id)
    .eq("media_id", media.id);

  if (error) {
    redirect(
      profilePath
        ? `${profilePath}?error=${encodeURIComponent("Unable to remove that story. Please try again.")}`
        : `/media/${slug}?library=error`
    );
  }

  revalidatePath(`/media/${slug}`);
  revalidatePath("/dashboard");

  if (profilePath) {
    revalidatePath(profilePath);
    return;
  }

  redirect(`/media/${slug}?library=removed`);
}



export async function updateReadingLogFromDashboard(
  formData: FormData
) {
  const mediaId = String(formData.get("mediaId") ?? "");
  const status = String(formData.get("status") ?? "");
  const currentChapter = Number(
    formData.get("currentChapter") ?? 0
  );

  const totalInput = String(
    formData.get("totalChapters") ?? ""
  ).trim();

  const totalChapters =
    totalInput === "" ? null : Number(totalInput);

  const allowedStatuses = [
    "reading",
    "completed",
    "on_hold",
    "dropped",
    "plan_to_read",
  ];

  if (
    !mediaId ||
    !allowedStatuses.includes(status) ||
    !Number.isFinite(currentChapter) ||
    currentChapter < 0 ||
    (totalChapters !== null &&
      (!Number.isFinite(totalChapters) || totalChapters < 0)) ||
    (totalChapters !== null &&
      currentChapter > totalChapters)
  ) {
    redirect("/dashboard?library=invalid");
  }

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // Find the user's existing reading log.
  const { data: existingLog } = await supabase
    .from("reading_logs")
    .select("id, started_at, completed_at")
    .eq("user_id", user.id)
    .eq("media_id", mediaId)
    .maybeSingle();

  if (!existingLog) {
    redirect("/dashboard?library=not-found");
  }

  const today = new Date().toISOString().split("T")[0];

  const startedAt =
    existingLog.started_at ??
    (status !== "plan_to_read" ? today : null);

  const { error } = await supabase
    .from("reading_logs")
    .update({
      status,
      current_chapter: currentChapter,
      total_chapters: totalChapters,
      started_at: startedAt,
      completed_at:
        status === "completed" ? (existingLog.completed_at ?? today) : null,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", user.id)
    .eq("media_id", mediaId);

  if (error) {
    redirect("/dashboard?library=error");
  }

  revalidatePath("/dashboard");
  revalidatePath("/media/[slug]", "page");

  redirect("/dashboard?library=updated");
}
