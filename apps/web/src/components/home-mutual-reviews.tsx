import Link from "next/link";
import { getCurrentUser } from "../lib/supabase/current-user";
import { createClient } from "../lib/supabase/server";
import { getShowAdultContent } from "../lib/adult-content";
import { getHomeShelfData } from "../lib/home-shelf-data";
import Avatar from "./avatar";
import UserBadges from "./user-badges";
import HomeStoryActions from "./home-story-actions";

type Follow = {
  follower_id: string;
  followed_id: string;
};

type Review = {
  id: string;
  user_id: string;
  media_id: string;
  rating: number;
  created_at: string;
};

type Profile = {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
};

type Media = {
  id: string;
  title: string;
  slug: string;
  cover_url: string | null;
};

export default async function HomeMutualReviews() {
  const user = await getCurrentUser();
  if (!user) return null;

  const supabase = await createClient();
  const { data: followRows, error: followsError } = await supabase
    .from("follows")
    .select("follower_id, followed_id")
    .or(`follower_id.eq.${user.id},followed_id.eq.${user.id}`);

  if (followsError) {
    console.error("Could not load mutual follows:", followsError.message);
    return <FeedMessage message="Unable to load your friends’ recent reviews." />;
  }

  const follows = (followRows ?? []) as Follow[];
  const followingIds = new Set(
    follows
      .filter((follow) => follow.follower_id === user.id)
      .map((follow) => follow.followed_id)
  );
  const mutualIds = [
    ...new Set(
      follows
        .filter(
          (follow) =>
            follow.followed_id === user.id &&
            followingIds.has(follow.follower_id)
        )
        .map((follow) => follow.follower_id)
    ),
  ];

  if (mutualIds.length === 0) {
    return (
      <FeedMessage>
        Follow readers who follow you back to see their recent reviews here.{" "}
        <Link href="/explore" className="text-accent-ink hover:underline">
          Find readers
        </Link>
      </FeedMessage>
    );
  }

  const { data: reviews, error: reviewsError } = await supabase
    .from("reviews")
    .select("id, user_id, media_id, rating, created_at")
    .in("user_id", mutualIds)
    .order("created_at", { ascending: false })
    .limit(300);

  if (reviewsError) {
    console.error("Could not load mutual reviews:", reviewsError.message);
    return <FeedMessage message="Unable to load your friends’ recent reviews." />;
  }

  if (!reviews?.length) {
    return (
      <FeedMessage>
        Your friends haven’t posted any reviews yet. Check back later.
      </FeedMessage>
    );
  }

  const countsByUser = new Map<string, number>();
  const reviewRows = (reviews as Review[]).filter((review) => {
    const count = countsByUser.get(review.user_id) ?? 0;
    if (count >= 3) return false;
    countsByUser.set(review.user_id, count + 1);
    return true;
  });

  if (reviewRows.length === 0) {
    return (
      <FeedMessage>
        Your friends haven’t posted any reviews yet. Check back later.
      </FeedMessage>
    );
  }

  const profileIds = [...new Set(reviewRows.map((review) => review.user_id))];
  const mediaIds = [...new Set(reviewRows.map((review) => review.media_id))];
  const showAdultContent = await getShowAdultContent(supabase);
  let mediaQuery = supabase
    .from("media")
    .select("id, title, slug, cover_url")
    .in("id", mediaIds);

  if (!showAdultContent) {
    mediaQuery = mediaQuery.neq("content_rating", "adult");
  }

  const [profilesResult, mediaResult] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, username, display_name, avatar_url")
      .in("id", profileIds),
    mediaQuery,
  ]);

  if (profilesResult.error || mediaResult.error) {
    const error = profilesResult.error ?? mediaResult.error;
    console.error("Could not load mutual review details:", error?.message);
    return <FeedMessage message="Unable to load your friends’ recent reviews." />;
  }

  const profiles = new Map(
    ((profilesResult.data ?? []) as Profile[]).map((profile) => [
      profile.id,
      profile,
    ])
  );
  const media = new Map(
    ((mediaResult.data ?? []) as Media[]).map((item) => [item.id, item])
  );
  const visibleReviews = reviewRows.filter(
    (review) => profiles.has(review.user_id) && media.has(review.media_id)
  );
  const viewerData = await getHomeShelfData(
    supabase,
    visibleReviews.map((review) => review.media_id),
    user.id
  );

  return (
    <section className="mx-auto -mt-8 max-w-[1680px] px-6 pb-8">
      <div>
        <p className="text-sm text-accent-ink">YOUR COMMUNITY</p>
        <h2 className="mt-2 text-2xl font-bold">New from friends</h2>
        <p className="mt-2 text-sm text-ink-muted">
          See what your friends have been enjoying lately.
        </p>
      </div>

      {visibleReviews.length > 0 ? (
        <ul className="mt-6 flex gap-5 overflow-x-auto pb-4">
          {visibleReviews.map((review) => {
            const profile = profiles.get(review.user_id)!;
            const item = media.get(review.media_id)!;
            const actionData = viewerData.stories.get(item.id);
            if (!actionData) {
              throw new Error(`Missing home shelf data for story ${item.id}.`);
            }
            const name = profile.display_name || profile.username;

            return (
              <li key={review.id} className="w-40 shrink-0 sm:w-48">
                <article className="flex h-full flex-col">
                  <div className="group relative aspect-[2/3]">
                    <Link
                      href={`/media/${item.slug}#review-${review.id}`}
                      aria-label={`View ${item.title} and your friend's review`}
                      className="absolute inset-0 overflow-hidden rounded-lg bg-raised"
                    >
                      {item.cover_url ? (
                        <img
                          src={item.cover_url}
                          alt={`${item.title} cover`}
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center p-3 text-center text-sm text-ink-faint">
                          No cover available
                        </div>
                      )}
                    </Link>
                    <HomeStoryActions
                      story={item}
                      stats={actionData.stats}
                      data={actionData}
                      lists={viewerData.lists}
                      signedIn={viewerData.signedIn}
                    />
                  </div>
                  <Link
                    href={`/media/${item.slug}#review-${review.id}`}
                    className="group"
                  >
                    <h3 className="mt-3 min-h-12 line-clamp-2 font-semibold group-hover:text-accent-ink">
                      {item.title}
                    </h3>
                  </Link>
                  <div className="mt-auto flex h-6 min-w-0 items-center gap-2">
                    <Link
                      href={`/profile/${encodeURIComponent(profile.username)}`}
                      title={name}
                      className="flex min-w-0 flex-1 items-center gap-2 whitespace-nowrap text-xs text-ink-muted hover:text-accent-ink"
                    >
                      <Avatar
                        name={name}
                        url={profile.avatar_url}
                        className="h-6 w-6"
                      />
                      <span className="truncate">{name}</span>
                      <UserBadges username={profile.username} />
                    </Link>
                    <span className="ml-auto shrink-0 text-xs text-accent-ink">
                      ★ {Number(review.rating).toFixed(1)}
                    </span>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-6 text-sm text-ink-muted">
          No recent reviews to show.
        </p>
      )}
    </section>
  );
}

function FeedMessage({
  children,
  message,
}: {
  children?: React.ReactNode;
  message?: string;
}) {
  return (
    <section className="mx-auto -mt-8 max-w-[1680px] px-6 pb-8">
      <div className="rounded-xl border border-ink/10 bg-surface p-5">
        <h2 className="font-semibold">New from friends</h2>
        <p className="mt-2 text-sm text-ink-muted">{message ?? children}</p>
      </div>
    </section>
  );
}
