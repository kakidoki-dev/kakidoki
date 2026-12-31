import Link from "next/link";
import {
  addChapterComment,
  deleteChapterComment,
} from "../app/media/[slug]/community-actions";
import { getCurrentUser } from "../lib/supabase/current-user";
import { createClient } from "../lib/supabase/server";
import { loadMyReports, loadPostExtras } from "../lib/social";
import { noReactions, summarizeReactions } from "../lib/reactions";
import FormSubmitButton from "./form-submit-button";
import PostReplies from "./post-replies";
import ReportButton from "./report-button";
import ReviewReactionPicker from "./review-reaction-picker";

type Props = { mediaId: string; slug: string };

const plural = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? "" : "s"}`;

export default async function ChapterDiscussion({ mediaId, slug }: Props) {
  const [supabase, user] = await Promise.all([createClient(), getCurrentUser()]);
  const { data, error } = await supabase.rpc("chapter_comment_counts", {
    p_media_id: mediaId,
  });

  if (error) {
    console.error("Could not load the discussion:", error.message);
    return null;
  }

  const chapters = ((data ?? []) as { chapter: number; comments: number }[]).map(
    (row) => ({ chapter: Number(row.chapter), comments: Number(row.comments) })
  );
  const total = chapters.reduce((sum, row) => sum + row.comments, 0);

  return (
    <section
      id="discussion"
      className="mt-10 scroll-mt-24 rounded-xl border border-ink/10 bg-surface p-5"
    >
      <h2 className="text-xl font-bold">Chapter discussion</h2>
      <p className="mt-1 text-sm text-ink-muted">
        You only see comments up to the chapter you’ve read, so nothing gets
        spoiled.
      </p>

      {user ? (
        <ReaderDiscussion
          mediaId={mediaId}
          slug={slug}
          userId={user.id}
          chapters={chapters}
        />
      ) : (
        <p className="mt-4 text-sm text-ink-soft">
          {total > 0 && `${plural(total, "comment")} so far. `}
          <Link
            href={`/login?next=${encodeURIComponent(`/media/${slug}`)}`}
            className="text-accent-ink hover:underline"
          >
            Log in to join in
          </Link>
        </p>
      )}
    </section>
  );
}

async function ReaderDiscussion({
  mediaId,
  slug,
  userId,
  chapters,
}: Props & {
  userId: string;
  chapters: { chapter: number; comments: number }[];
}) {
  const supabase = await createClient();
  const [{ data: log }, { data: comments }, { data: moderator }] =
    await Promise.all([
      supabase
        .from("reading_logs")
        .select("status, current_chapter")
        .eq("user_id", userId)
        .eq("media_id", mediaId)
        .maybeSingle(),
      // Row level security leaves out every chapter past this reader's progress.
      supabase
        .from("chapter_comments")
        .select("id, user_id, chapter, body, created_at")
        .eq("media_id", mediaId)
        .order("chapter", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(100),
      supabase
        .from("review_moderators")
        .select("user_id")
        .eq("user_id", userId)
        .maybeSingle(),
    ]);

  const visible = comments ?? [];
  const authorIds = [...new Set(visible.map((comment) => comment.user_id))];
  const commentIds = visible.map((comment) => comment.id as string);
  const [
    { data: authors },
    { data: reactions, error: reactionsError },
    extras,
    reported,
  ] =
    visible.length > 0
      ? await Promise.all([
          supabase
            .from("profiles")
            .select("id, username, display_name")
            .in("id", authorIds),
          supabase
            .from("chapter_comment_reactions")
            .select("comment_id, user_id, reaction_type")
            .in("comment_id", commentIds),
          loadPostExtras(supabase, "comment", commentIds, userId),
          loadMyReports(supabase, "comment", commentIds),
        ])
      : [{ data: [] }, { data: [], error: null }, null, null];
  const reactionsByComment = summarizeReactions(
    (reactions ?? []).map((row) => ({
      targetId: row.comment_id,
      userId: row.user_id,
      type: row.reaction_type,
    })),
    userId
  );
  const authorById = new Map((authors ?? []).map((row) => [row.id, row]));

  const progress =
    log?.status === "completed" ? Infinity : log ? Number(log.current_chapter) : -1;
  const locked = chapters.filter(({ chapter }) => chapter > progress);
  const lockedTotal = locked.reduce((sum, row) => sum + row.comments, 0);
  const visibleChapters = [
    ...new Set(visible.map((comment) => Number(comment.chapter))),
  ];

  return (
    <>
      {log ? (
        <form action={addChapterComment} className="mt-5 space-y-3">
          <input type="hidden" name="mediaId" value={mediaId} />
          <input type="hidden" name="slug" value={slug} />
          <label className="flex items-center gap-3 text-sm text-ink-soft">
            Chapter
            <input
              type="number"
              name="chapter"
              min="0"
              step="any"
              max={Number.isFinite(progress) ? progress : undefined}
              defaultValue={Number(log.current_chapter)}
              required
              className="w-28 rounded-lg border border-ink/10 bg-raised px-3 py-2 text-ink"
            />
          </label>
          <textarea
            name="body"
            required
            maxLength={2000}
            rows={3}
            aria-label="Your comment"
            placeholder="What did you think of this chapter?"
            className="w-full rounded-lg border border-ink/10 bg-raised p-3 text-ink placeholder:text-ink-faint"
          />
          <FormSubmitButton
            pendingText="Posting..."
            className="rounded-lg bg-accent px-5 py-2 text-sm font-semibold text-black hover:bg-accent-hover"
          >
            Post comment
          </FormSubmitButton>
        </form>
      ) : (
        <p className="mt-4 text-sm text-ink-soft">
          Add this story to your library above to unlock the chapters you’ve
          read.
        </p>
      )}

      {lockedTotal > 0 && (
        <p className="mt-5 rounded-lg border border-dashed border-ink/20 p-3 text-sm text-ink-muted">
          <span aria-hidden="true">🔒 </span>
          {plural(lockedTotal, "comment")} hidden in{" "}
          {plural(locked.length, "chapter")} you haven’t read. The next opens at
          chapter {locked[0].chapter}.
        </p>
      )}

      <div className="mt-6 space-y-6">
        {visibleChapters.map((chapter) => (
          <div key={chapter}>
            <h3 className="text-sm font-semibold text-accent-ink">
              Chapter {chapter}
            </h3>
            <ul className="mt-2 space-y-3">
              {visible
                .filter((comment) => Number(comment.chapter) === chapter)
                .map((comment) => {
                  const author = authorById.get(comment.user_id);
                  const summary = reactionsByComment.get(comment.id);

                  return (
                    <li
                      key={comment.id}
                      id={`comment-${comment.id}`}
                      className="scroll-mt-24 rounded-lg bg-raised p-4"
                    >
                      <div className="flex items-center justify-between gap-3 text-xs text-ink-faint">
                        {author ? (
                          <Link
                            href={`/profile/${author.username}`}
                            className="font-semibold text-ink hover:text-accent-ink"
                          >
                            {author.display_name || author.username}
                          </Link>
                        ) : (
                          <span>KakiDoki reader</span>
                        )}
                        {new Date(comment.created_at).toLocaleDateString()}
                      </div>
                      <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-ink-soft">
                        {comment.body}
                      </p>
                      {!reactionsError && (
                        <ReviewReactionPicker
                          target="comment"
                          mediaId={mediaId}
                          slug={slug}
                          reviewId={comment.id}
                          counts={summary?.counts ?? noReactions}
                          myReaction={summary?.mine ?? null}
                          isOwn={comment.user_id === userId}
                        />
                      )}
                      {extras && (
                        <PostReplies
                          target="comment"
                          postId={comment.id}
                          slug={slug}
                          replies={extras.replies.get(comment.id) ?? []}
                          readerId={userId}
                          isModerator={Boolean(moderator)}
                          isOwn={comment.user_id === userId}
                          isMuted={extras.muted.has(comment.id)}
                          reported={extras.reported}
                        />
                      )}
                      <div className="mt-1 flex flex-wrap items-center gap-x-4">
                        {(comment.user_id === userId || moderator) && (
                          <form action={deleteChapterComment}>
                            <input type="hidden" name="mediaId" value={mediaId} />
                            <input type="hidden" name="slug" value={slug} />
                            <input
                              type="hidden"
                              name="commentId"
                              value={comment.id}
                            />
                            <FormSubmitButton
                              pendingText="Deleting..."
                              confirmMessage="Delete this comment? This can’t be undone."
                              className="py-1.5 text-xs text-danger hover:underline"
                            >
                              Delete
                            </FormSubmitButton>
                          </form>
                        )}
                        {reported && comment.user_id !== userId && (
                          <ReportButton
                            kind="comment"
                            postId={comment.id}
                            slug={slug}
                            isReported={reported.has(comment.id)}
                          />
                        )}
                      </div>
                    </li>
                  );
                })}
            </ul>
          </div>
        ))}
        {visible.length === 0 && lockedTotal === 0 && (
          <p className="text-sm text-ink-faint">
            No comments yet. Start the conversation.
          </p>
        )}
      </div>
    </>
  );
}
