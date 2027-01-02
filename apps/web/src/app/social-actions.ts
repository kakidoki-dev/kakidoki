"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  blockedLanguageMessage,
  hasBlockedLanguage,
} from "../lib/blocked-language";
import { reportKinds, reportReasons, type ReportKind } from "../lib/reports";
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

export async function setMemberRole(formData: FormData) {
  const profileId = String(formData.get("profileId") ?? "");
  const username = String(formData.get("username") ?? "");
  if (!isUuid(profileId) || !/^\w{3,24}$/.test(username)) redirect("/");

  const path = `/profile/${username}`;
  const { supabase } = await signedIn(path);
  const give = formData.get("give") === "true";
  // The database checks who may do this: moderators verify writers, and only
  // admins choose moderators.
  const { error } =
    formData.get("role") === "mod"
      ? await supabase.rpc("set_moderator", {
          p_user_id: profileId,
          p_moderator: give,
        })
      : await supabase.rpc("set_writer_badge", {
          p_user_id: profileId,
          p_writer: give,
        });

  if (error) {
    console.error("Changing a role failed:", error.message);
    fail(path, "Unable to change that role. Please try again.");
  }

  revalidatePath(path);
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
  revalidatePath("/notifications");
  revalidatePath("/profile/[username]/follows", "page");
}

export async function setBlock(formData: FormData) {
  const profileId = String(formData.get("profileId") ?? "");
  const username = String(formData.get("username") ?? "");
  if (!isUuid(profileId) || !/^\w{3,24}$/.test(username)) redirect("/");

  const path = `/profile/${username}`;
  const { supabase, user } = await signedIn(path);
  const { error } =
    formData.get("block") === "true"
      ? await supabase
          .from("user_blocks")
          .insert({ blocker_id: user.id, blocked_id: profileId })
      : await supabase
          .from("user_blocks")
          .delete()
          .eq("blocker_id", user.id)
          .eq("blocked_id", profileId);

  if (error && error.code !== "23505") {
    console.error("Blocking failed:", error.message);
    fail(path, "Unable to change this block. Please try again.");
  }

  // Their posts can be on any page.
  revalidatePath("/", "layout");
}

export async function reportPost(formData: FormData) {
  const kind = String(formData.get("kind") ?? "") as ReportKind;
  const postId = String(formData.get("postId") ?? "");
  const slug = String(formData.get("slug") ?? "");
  const reason = String(formData.get("reason") ?? "");

  if (
    !reportKinds.includes(kind) ||
    !isUuid(postId) ||
    (kind !== "list" && !/^[a-zA-Z0-9-]+$/.test(slug))
  ) {
    redirect("/");
  }

  const path = kind === "list" ? `/lists/${postId}` : `/media/${slug}`;
  const { supabase, user } = await signedIn(path);
  if (!Object.hasOwn(reportReasons, reason)) {
    fail(path, "Choose what’s wrong with the post first.");
  }

  const { error } = await supabase
    .from("post_reports")
    .insert({ [`${kind}_id`]: postId, reporter_id: user.id, reason });

  if (error && error.code !== "23505") {
    console.error("Reporting failed:", error.message);
    fail(path, "Unable to send your report. Please try again.");
  }

  revalidatePath(path);
}

export async function resolvePostReport(formData: FormData) {
  const path = "/moderation/reports";
  const { supabase } = await signedIn(path);

  // The database checks that the caller is a moderator.
  const { error } = await supabase.rpc("resolve_post_report", {
    p_kind: String(formData.get("kind") ?? ""),
    p_post_id: String(formData.get("postId") ?? ""),
    p_remove: formData.get("remove") === "true",
  });
  if (error) fail(path, error.message);

  revalidatePath("/", "layout");
  redirect(`${path}?updated=true`);
}

export async function markNotificationsRead(before: string): Promise<boolean> {
  if (Number.isNaN(Date.parse(before))) return false;

  const { supabase } = await signedIn("/notifications");
  const { error } = await supabase.rpc("mark_notifications_read", {
    p_before: before,
  });
  if (error) {
    console.error("Marking as read failed:", error.message);
    return false;
  }

  return true;
}
