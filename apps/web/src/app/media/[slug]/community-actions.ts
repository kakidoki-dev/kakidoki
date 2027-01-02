"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  blockedLanguageMessage,
  hasBlockedLanguage,
} from "../../../lib/blocked-language";
import { createClient } from "../../../lib/supabase/server";
import { cleanTags } from "../../../lib/tags";
import { isUuid } from "../../../lib/uuid";

// Set the intended state rather than toggle: retries cannot undo a saved vote.
export async function setCommentUpvote(
  commentId: string,
  mediaId: string,
  slug: string,
  upvoted: boolean
): Promise<{ error?: string }> {
  if (!isUuid(commentId) || !isUuid(mediaId) ||
    !/^[a-zA-Z0-9-]+$/.test(slug) || typeof upvoted !== "boolean") {
    return { error: "Invalid comment. Refresh the page and try again." };
  }
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Please log in again to vote." };

  const [{ data: comment, error: commentError }, { data: media, error: mediaError }] = await Promise.all([
    supabase.from("chapter_comments").select("id, user_id")
      .eq("id", commentId).eq("media_id", mediaId).maybeSingle(),
    supabase.from("media").select("slug").eq("id", mediaId).eq("slug", slug).maybeSingle(),
  ]);
  if (commentError || mediaError || !comment || !media) {
    return { error: "This comment is no longer available to you. Refresh the page." };
  }
  if (comment.user_id === user.id) return { error: "You can’t upvote your own comment." };

  // RLS repeats the visibility and ownership checks, including direct API writes.
  const { error } = upvoted
    ? await supabase.from("chapter_comment_upvotes")
        .upsert({ comment_id: commentId, user_id: user.id }, {
          onConflict: "comment_id,user_id", ignoreDuplicates: true,
        })
    : await supabase.from("chapter_comment_upvotes").delete()
        .eq("comment_id", commentId).eq("user_id", user.id);
  if (error) {
    console.error("Saving a comment upvote failed:", error.code);
    return { error: "Your vote wasn’t saved. Please try again." };
  }
  revalidatePath(`/media/${media.slug}`);
  return {};
}

async function openStory(formData: FormData) {
  const mediaId = String(formData.get("mediaId") ?? "");
  const slug = String(formData.get("slug") ?? "");

  if (!mediaId || !/^[a-zA-Z0-9-]+$/.test(slug)) redirect("/explore");

  const path = `/media/${slug}`;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect(`/login?next=${encodeURIComponent(path)}`);

  const fail = (message: string): never =>
    redirect(`${path}?error=${encodeURIComponent(message)}`);

  return { mediaId, path, supabase, user, fail };
}

export async function addChapterComment(formData: FormData) {
  const { mediaId, path, supabase, user, fail } = await openStory(formData);
  const chapterText = String(formData.get("chapter") ?? "").trim();
  const chapter = Number(chapterText);
  const body = String(formData.get("body") ?? "").trim();

  if (!chapterText || !Number.isFinite(chapter) || chapter < 0) {
    fail("Enter the chapter you want to talk about.");
  }

  if (!body || body.length > 2000) {
    fail("Comments need between 1 and 2,000 characters.");
  }

  if (await hasBlockedLanguage(supabase, body)) fail(blockedLanguageMessage);

  // The database also checks that this reader has reached the chapter.
  const { error } = await supabase
    .from("chapter_comments")
    .insert({ media_id: mediaId, user_id: user.id, chapter, body });

  if (error) {
    fail(
      error.code === "42501"
        ? "You can only comment on chapters you’ve read. Update your progress first."
        : "Unable to post your comment. Please try again."
    );
  }

  revalidatePath(path);
  redirect(`${path}#discussion`);
}

export async function deleteChapterComment(formData: FormData) {
  const { path, supabase, fail } = await openStory(formData);
  const { error } = await supabase
    .from("chapter_comments")
    .delete()
    .eq("id", String(formData.get("commentId") ?? ""));

  if (error) fail("Unable to delete that comment. Please try again.");

  revalidatePath(path);
  redirect(`${path}#discussion`);
}

export async function saveMediaTags(formData: FormData) {
  const { mediaId, path, supabase, fail } = await openStory(formData);
  const { error } = await supabase.rpc("set_media_tags", {
    p_media_id: mediaId,
    p_tags: cleanTags(formData.getAll("tag")),
  });

  if (error) fail("Unable to save your tags. Please try again.");

  revalidatePath(path);
  redirect(`${path}?tags=saved`);
}
