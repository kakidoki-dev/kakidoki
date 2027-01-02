import Link from "next/link";
import { addReply, deleteReply } from "../app/social-actions";
import type { PostTarget, Reply } from "../lib/social";
import FormSubmitButton from "./form-submit-button";
import MuteButton from "./mute-button";
import ReportButton from "./report-button";
import UserBadges from "./user-badges";

// Folded by default: replies to a spoiler review can hold spoilers too.
export default function PostReplies({
  target,
  postId,
  slug,
  replies,
  readerId,
  isModerator,
  isOwn,
  isMuted,
  reported,
}: {
  target: PostTarget;
  postId: string;
  slug: string;
  replies: Reply[];
  readerId: string;
  isModerator: boolean;
  isOwn: boolean;
  isMuted: boolean;
  // Null when reporting isn't available.
  reported: Set<string> | null;
}) {
  const post = (
    <>
      <input type="hidden" name="target" value={target} />
      <input type="hidden" name="postId" value={postId} />
      <input type="hidden" name="slug" value={slug} />
    </>
  );

  return (
    <div className="mt-3 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
      <details className="min-w-0 flex-1">
        <summary className="w-fit cursor-pointer py-1.5 text-sm text-ink-muted hover:text-ink">
          {replies.length === 0
            ? "Reply"
            : `${replies.length} ${replies.length === 1 ? "reply" : "replies"}`}
        </summary>

        <ul className="mt-3 space-y-3 border-l-2 border-ink/10 pl-4">
          {replies.map((reply) => (
            <li key={reply.id} className="text-sm">
              <p className="text-xs text-ink-faint">
                {reply.author ? (
                  <>
                    <Link
                      href={`/profile/${reply.author.username}`}
                      className="font-semibold text-ink hover:text-accent-ink"
                    >
                      {reply.author.display_name || reply.author.username}
                    </Link>{" "}
                    <UserBadges username={reply.author.username} />
                  </>
                ) : (
                  "KakiDoki reader"
                )}{" "}
                · {new Date(reply.createdAt).toLocaleDateString()}
              </p>
              <p className="mt-1 whitespace-pre-wrap break-words leading-6 text-ink-soft">
                {reply.body}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-x-4">
                {(reply.userId === readerId || isModerator) && (
                  <form action={deleteReply}>
                    {post}
                    <input type="hidden" name="replyId" value={reply.id} />
                    <FormSubmitButton
                      pendingText="Deleting..."
                      confirmMessage="Delete this reply? This can’t be undone."
                      className="py-1.5 text-xs text-danger hover:underline"
                    >
                      Delete
                    </FormSubmitButton>
                  </form>
                )}
                {reported && reply.userId !== readerId && (
                  <ReportButton
                    kind="reply"
                    postId={reply.id}
                    slug={slug}
                    isReported={reported.has(reply.id)}
                  />
                )}
              </div>
            </li>
          ))}
        </ul>

        <form action={addReply} className="mt-3 flex flex-wrap items-end gap-3">
          {post}
          <textarea
            name="body"
            required
            maxLength={1000}
            rows={2}
            aria-label="Your reply"
            placeholder="Write a reply..."
            className="min-w-52 flex-1 rounded-lg border border-ink/10 bg-canvas p-3 text-sm text-ink placeholder:text-ink-faint"
          />
          <FormSubmitButton
            pendingText="Posting..."
            className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-black hover:bg-accent-hover"
          >
            Reply
          </FormSubmitButton>
        </form>
      </details>

      {isOwn && (
        <MuteButton
          target={target}
          postId={postId}
          slug={slug}
          isMuted={isMuted}
        />
      )}
    </div>
  );
}
