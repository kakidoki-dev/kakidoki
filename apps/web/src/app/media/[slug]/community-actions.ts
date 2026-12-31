"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  blockedLanguageMessage,
  hasBlockedLanguage,
} from "../../../lib/blocked-language";
import { createClient } from "../../../lib/supabase/server";
import { cleanTags } from "../../../lib/tags";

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
