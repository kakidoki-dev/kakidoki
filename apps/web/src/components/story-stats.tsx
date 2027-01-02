import { getMediaStats } from "../lib/media-stats";
import { getCurrentUser } from "../lib/supabase/current-user";
import { createClient } from "../lib/supabase/server";
import LikeButton from "./like-button";
import MarkReadButton from "./mark-read-button";
import { BookOpenIcon } from "./story-icons";

export default async function StoryStats({
  mediaId,
  slug,
}: {
  mediaId: string;
  slug: string;
}) {
  const [supabase, user] = await Promise.all([
    createClient(),
    getCurrentUser(),
  ]);
  const [stats, like, readingLog, review] = await Promise.all([
    getMediaStats(supabase, [mediaId]),
    user
      ? supabase
          .from("media_likes")
          .select("media_id")
          .eq("media_id", mediaId)
          .eq("user_id", user.id)
          .maybeSingle()
      : null,
    user
      ? supabase
          .from("reading_logs")
          .select("status")
          .eq("media_id", mediaId)
          .eq("user_id", user.id)
          .maybeSingle()
      : null,
    user
      ? supabase
          .from("reviews")
          .select("id")
          .eq("media_id", mediaId)
          .eq("user_id", user.id)
          .maybeSingle()
      : null,
  ]);

  if (readingLog?.error) {
    console.error("Loading story read status failed:", readingLog.error.message);
  }
  if (review?.error) {
    console.error("Loading story rating status failed:", review.error.message);
  }
  const mediaStats = stats?.get(mediaId);
  const readers = mediaStats?.readers ?? null;

  return (
    <div className="mt-6 flex flex-wrap items-center gap-4">
      {mediaStats && (
        <LikeButton
          mediaId={mediaId}
          slug={slug}
          liked={Boolean(like?.data)}
          likes={mediaStats.likes}
        />
      )}
      <MarkReadButton
        mediaId={mediaId}
        slug={slug}
        signedIn={Boolean(user)}
        initialStatus={readingLog?.data?.status ?? null}
        hasRating={Boolean(review?.data)}
      />
      {readers !== null && (
        <p className="flex items-center gap-2 text-sm text-ink-muted">
          <BookOpenIcon />
          Read by {readers.toLocaleString("en")}{" "}
          {readers === 1 ? "member" : "members"}
        </p>
      )}
    </div>
  );
}
