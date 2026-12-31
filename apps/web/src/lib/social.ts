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

// Replies and the reader's own mutes for the posts on a page. Returns null
// until the matching migration has run, so the page still works without it.
export async function loadPostExtras(
  supabase: ServerClient,
  target: PostTarget,
  postIds: string[],
  readerId: string
) {
  const replies = new Map<string, Reply[]>();
  if (postIds.length === 0) return { replies, muted: new Set<string>() };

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
  const { data: authors } =
    authorIds.length > 0
      ? await supabase
          .from("profiles")
          .select("id, username, display_name")
          .in("id", authorIds)
      : { data: [] };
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
    muted: new Set(muteResult.data!.map((row) => row[column] as string)),
  };
}
