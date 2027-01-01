import { getMediaStats } from "../lib/media-stats";
import { getCurrentUser } from "../lib/supabase/current-user";
import { createClient } from "../lib/supabase/server";
import LikeButton from "./like-button";
import { EyeIcon } from "./story-icons";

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
  const [stats, like] = await Promise.all([
    getMediaStats(supabase, [mediaId]),
    user
      ? supabase
          .from("media_likes")
          .select("media_id")
          .eq("media_id", mediaId)
          .eq("user_id", user.id)
          .maybeSingle()
      : null,
  ]);

  if (!stats) return null;
  const { views, likes } = stats.get(mediaId) ?? { views: 0, likes: 0 };

  return (
    <div className="mt-6 flex flex-wrap items-center gap-4">
      <LikeButton
        mediaId={mediaId}
        slug={slug}
        liked={Boolean(like?.data)}
        likes={likes}
      />
      <p className="flex items-center gap-2 text-sm text-ink-muted">
        <EyeIcon />
        {views.toLocaleString("en")} {views === 1 ? "view" : "views"}
      </p>
    </div>
  );
}
