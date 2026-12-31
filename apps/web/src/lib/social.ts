import type { ReportKind } from "./reports";
import type { createClient } from "./supabase/server";

type ServerClient = Awaited<ReturnType<typeof createClient>>;

export type PostTarget = "review" | "comment";

export const postColumn = (target: PostTarget) =>
  target === "review" ? "review_id" : "comment_id";

export type Reply = {
  id: string;
  userId: string;
  body: string;
  createdAt: string;
  author: { username: string; display_name: string | null } | null;
};

// Which of these posts the reader has already reported. Returns null when
// reports aren't available, so the button can be left out.
export async function loadMyReports(
  supabase: ServerClient,
  kind: ReportKind,
  postIds: string[]
) {
  if (postIds.length === 0) return new Set<string>();

  const column = `${kind}_id` as const;
  const { data, error } = await supabase
    .from("post_reports")
    .select("comment_id, reply_id, list_id")
    .in(column, postIds);

  if (error) {
    console.error("Could not load reports:", error.message);
    return null;
  }
  return new Set(data.map((row) => row[column] as string));
}

// Replies and the reader's own mutes for the posts on a page. Returns null
// until the matching migration has run, so the page still works without it.
export async function loadPostExtras(
  supabase: ServerClient,
  target: PostTarget,
  postIds: string[],
  readerId: string
) {
  const replies = new Map<string, Reply[]>();
  if (postIds.length === 0) {
    return {
      replies,
      muted: new Set<string>(),
      reported: new Set<string>() as Set<string> | null,
    };
  }

  const column = postColumn(target);
  const [replyResult, muteResult] = await Promise.all([
    supabase
      .from("post_replies")
      .select("id, review_id, comment_id, user_id, body, created_at")
      .in(column, postIds)
      .order("created_at", { ascending: true }),
    supabase
      .from("notification_mutes")
      .select("review_id, comment_id")
      .eq("user_id", readerId)
      .in(column, postIds),
  ]);

  const error = replyResult.error ?? muteResult.error;
  if (error) {
    console.error("Could not load replies:", error.message);
    return null;
  }

  const authorIds = [...new Set(replyResult.data!.map((row) => row.user_id))];
  const [{ data: authors }, reported] = await Promise.all([
    authorIds.length > 0
      ? supabase
          .from("profiles")
          .select("id, username, display_name")
          .in("id", authorIds)
      : { data: [] },
    loadMyReports(
      supabase,
      "reply",
      replyResult.data!.map((row) => row.id)
    ),
  ]);
  const authorById = new Map((authors ?? []).map((row) => [row.id, row]));

  for (const row of replyResult.data!) {
    const postId = row[column] as string;
    replies.set(postId, [
      ...(replies.get(postId) ?? []),
      {
        id: row.id,
        userId: row.user_id,
        body: row.body,
        createdAt: row.created_at,
        author: authorById.get(row.user_id) ?? null,
      },
    ]);
  }

  return {
    replies,
    reported,
    muted: new Set(muteResult.data!.map((row) => row[column] as string)),
  };
}
