"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  blockedLanguageMessage,
  hasBlockedLanguage,
} from "../lib/blocked-language";
import { postColumn, type PostTarget } from "../lib/social";
import { createClient } from "../lib/supabase/server";
import { isUuid } from "../lib/uuid";

async function signedIn(next: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return { supabase, user };
}

function readPost(formData: FormData) {
  const target: PostTarget =
    formData.get("target") === "comment" ? "comment" : "review";
  const postId = String(formData.get("postId") ?? "");
  const slug = String(formData.get("slug") ?? "");

  if (!isUuid(postId) || !/^[a-zA-Z0-9-]+$/.test(slug)) redirect("/explore");
  return { column: postColumn(target), postId, path: `/media/${slug}` };
}

const fail = (path: string, message: string): never =>
  redirect(`${path}?error=${encodeURIComponent(message)}`);

export async function addReply(formData: FormData) {
  const { column, postId, path } = readPost(formData);
  const { supabase, user } = await signedIn(path);
  const body = String(formData.get("body") ?? "").trim();

  if (!body || body.length > 1000) {
    fail(path, "Replies need between 1 and 1,000 characters.");
  }
  if (await hasBlockedLanguage(supabase, body)) {
    fail(path, blockedLanguageMessage);
  }

  const { error } = await supabase
    .from("post_replies")
    .insert({ [column]: postId, user_id: user.id, body });

  if (error) {
    console.error("Saving a reply failed:", error.message);
    fail(path, "Unable to post your reply. Please try again.");
  }

  revalidatePath(path);
}

export async function deleteReply(formData: FormData) {
  const { path } = readPost(formData);
  const { supabase } = await signedIn(path);
  const { error } = await supabase
    .from("post_replies")
    .delete()
    .eq("id", String(formData.get("replyId") ?? ""));

  if (error) fail(path, "Unable to delete that reply. Please try again.");
  revalidatePath(path);
}

export async function setPostMute(formData: FormData) {
  const { column, postId, path } = readPost(formData);
  const { supabase, user } = await signedIn(path);
  const { error } =
    formData.get("mute") === "true"
      ? await supabase
          .from("notification_mutes")
          .insert({ [column]: postId, user_id: user.id })
      : await supabase
          .from("notification_mutes")
          .delete()
          .eq(column, postId)
          .eq("user_id", user.id);

  // Muting twice is already what the reader asked for.
  if (error && error.code !== "23505") {
    fail(path, "Unable to change notifications for that post.");
  }

  revalidatePath(path);
  revalidatePath("/notifications");
}

export async function setFollow(formData: FormData) {
  const profileId = String(formData.get("profileId") ?? "");
  const username = String(formData.get("username") ?? "");
  if (!isUuid(profileId) || !/^\w{3,24}$/.test(username)) redirect("/");

  const path = `/profile/${username}`;
  const { supabase, user } = await signedIn(path);
  const { error } =
    formData.get("follow") === "true"
      ? await supabase
          .from("follows")
          .insert({ follower_id: user.id, followed_id: profileId })
      : await supabase
          .from("follows")
          .delete()
          .eq("follower_id", user.id)
          .eq("followed_id", profileId);

  if (error && error.code !== "23505") {
    console.error("Following failed:", error.message);
  }

  revalidatePath(path);
}

export async function markNotificationsRead(before: string) {
  if (Number.isNaN(Date.parse(before))) return;

  const { supabase } = await signedIn("/notifications");
  const { error } = await supabase.rpc("mark_notifications_read", {
    p_before: before,
  });
  if (error) console.error("Marking as read failed:", error.message);
}
