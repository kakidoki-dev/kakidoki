import type { createClient } from "./supabase/server";
import { getMediaStats, type MediaStats } from "./media-stats";

type Client = Awaited<ReturnType<typeof createClient>>;

export type HomeShelfList = {
  id: string;
  title: string;
  visibility: string;
};

export type HomeShelfStoryData = {
  stats: MediaStats | null;
  rating: number | null;
  reviewText: string | null;
  libraryStatus: string | null;
  liked: boolean;
  ownListIds: string[];
  includedLists: HomeShelfList[];
  activityError: boolean;
  listsError: boolean;
};

export async function getHomeShelfData(
  supabase: Client,
  mediaIds: string[],
  userId: string | null
) {
  const ids = [...new Set(mediaIds)];
  const statsPromise = getMediaStats(supabase, ids);
  const membershipsPromise =
    ids.length > 0
      ? supabase
          .from("reader_list_items")
          .select("media_id, list_id")
          .in("media_id", ids)
      : Promise.resolve({ data: [], error: null });
  const reviewsPromise =
    userId && ids.length > 0
      ? supabase
          .from("reviews")
          .select("media_id, rating, review_text")
          .eq("user_id", userId)
          .in("media_id", ids)
      : Promise.resolve({ data: [], error: null });
  const logsPromise =
    userId && ids.length > 0
      ? supabase
          .from("reading_logs")
          .select("media_id, status")
          .eq("user_id", userId)
          .in("media_id", ids)
      : Promise.resolve({ data: [], error: null });
  const likesPromise =
    userId && ids.length > 0
      ? supabase
          .from("media_likes")
          .select("media_id")
          .eq("user_id", userId)
          .in("media_id", ids)
      : Promise.resolve({ data: [], error: null });
  const ownListsPromise = userId
    ? supabase
        .from("reader_lists")
        .select("id, title, visibility")
        .eq("user_id", userId)
        .order("updated_at", { ascending: false })
    : Promise.resolve({ data: [], error: null });

  const [
    stats,
    membershipsResult,
    reviewsResult,
    logsResult,
    likesResult,
    ownListsResult,
  ] = await Promise.all([
    statsPromise,
    membershipsPromise,
    reviewsPromise,
    logsPromise,
    likesPromise,
    ownListsPromise,
  ]);

  if (membershipsResult.error) {
    console.error(
      "Loading lists that include home stories failed:",
      membershipsResult.error.message
    );
  }
  if (reviewsResult.error) {
    console.error(
      "Loading home story ratings failed:",
      reviewsResult.error.message
    );
  }
  if (logsResult.error) {
    console.error(
      "Loading home story library status failed:",
      logsResult.error.message
    );
  }
  if (likesResult.error) {
    console.error("Loading home story likes failed:", likesResult.error.message);
  }
  if (ownListsResult.error) {
    console.error("Loading your lists for home stories failed:", ownListsResult.error.message);
  }

  const memberships = membershipsResult.data ?? [];
  const visibleListIds = [
    ...new Set(memberships.map((membership) => membership.list_id)),
  ];
  const visibleListsResult =
    visibleListIds.length > 0
      ? await supabase
          .from("reader_lists")
          .select("id, title, visibility")
          .in("id", visibleListIds)
      : { data: [], error: null };
  if (visibleListsResult.error) {
    console.error(
      "Loading visible lists for home stories failed:",
      visibleListsResult.error.message
    );
  }

  const ownLists: HomeShelfList[] = ownListsResult.data ?? [];
  const ownListIds = new Set(ownLists.map((list) => list.id));
  const listById = new Map(
    (visibleListsResult.data ?? []).map((list) => [list.id, list])
  );
  const reviewsByMedia = new Map(
    (reviewsResult.data ?? []).map((review) => [review.media_id, review])
  );
  const logsByMedia = new Map(
    (logsResult.data ?? []).map((log) => [log.media_id, log.status])
  );
  const likedIds = new Set((likesResult.data ?? []).map((like) => like.media_id));
  const activityError = Boolean(
    reviewsResult.error || logsResult.error || likesResult.error
  );
  const listsError = Boolean(
    membershipsResult.error || ownListsResult.error || visibleListsResult.error
  );
  const data = new Map<string, HomeShelfStoryData>();

  for (const id of ids) {
    const membershipsForStory = memberships.filter(
      (membership) => membership.media_id === id
    );
    const review = reviewsByMedia.get(id);
    data.set(id, {
      stats: stats?.get(id) ?? null,
      rating: review ? Number(review.rating) : null,
      reviewText: review?.review_text ?? null,
      libraryStatus: logsByMedia.get(id) ?? null,
      liked: likedIds.has(id),
      ownListIds: membershipsForStory
        .filter((membership) => ownListIds.has(membership.list_id))
        .map((membership) => membership.list_id),
      includedLists: membershipsForStory.flatMap((membership) => {
        const list = listById.get(membership.list_id);
        return list ? [list] : [];
      }),
      activityError,
      listsError,
    });
  }

  return {
    signedIn: Boolean(userId),
    lists: ownLists,
    stories: data,
  };
}
