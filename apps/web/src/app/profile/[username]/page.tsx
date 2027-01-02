import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache, type ReactNode } from "react";
import Avatar from "../../../components/avatar";
import UserBadges from "../../../components/user-badges";
import BlockButton from "../../../components/block-button";
import FollowButton from "../../../components/follow-button";
import FormSubmitButton from "../../../components/form-submit-button";
import ListCard, { type ListCardData } from "../../../components/list-card";
import RatingChart from "../../../components/rating-chart";
import { SpoilerReviewText } from "../../../components/review-spoiler-controls";
import ShowMore from "../../../components/show-more";
import SiteHeader from "../../../components/site-header";
import { deleteReadingLog } from "../../media/[slug]/actions";
import {
  profileBadges,
  ratingBars,
  tasteSummary,
  type ProfileReading,
} from "../../../lib/profile-stats";
import { noReactions, reactionOptions } from "../../../lib/reactions";
import { getCurrentUser } from "../../../lib/supabase/current-user";
import RoleButton from "../../../components/role-button";
import { getMemberBadges } from "../../../lib/member-badges";
import { createClient } from "../../../lib/supabase/server";

type PublicProfilePageProps = {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ updated?: string; error?: string }>;
};

type Media = {
  id: string;
  title: string;
  slug: string;
  cover_url: string | null;
  media_type: string;
};

const getProfile = cache(async (username: string) => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, username, display_name, bio, avatar_url, created_at")
    .eq("username", username)
    .maybeSingle();

  return data;
});

export async function generateMetadata({
  params,
}: PublicProfilePageProps): Promise<Metadata> {
  const profile = await getProfile((await params).username);
  return {
    title: profile
      ? profile.display_name || profile.username
      : "Reader not found",
  };
}

const formatDate = (value: string, options: Intl.DateTimeFormatOptions) =>
  new Date(value).toLocaleDateString("en-US", { timeZone: "UTC", ...options });
const shortDate = (value: string) =>
  formatDate(value, { month: "short", day: "numeric", year: "numeric" });

export default async function PublicProfilePage({
  params,
  searchParams,
}: PublicProfilePageProps) {
  const [{ username }, { updated, error: actionError }, supabase, user] = await Promise.all([
    params,
    searchParams,
    createClient(),
    getCurrentUser(),
  ]);
  const profile = await getProfile(username);
  if (!profile) notFound();

  const isOwnProfile = user?.id === profile.id;

  const { data: block, error: blockError } =
    user && !isOwnProfile
      ? await supabase.rpc("block_state", { p_user_id: profile.id })
      : { data: "none", error: null };
  if (block === "blocked_by_me") {
    return (
      <BlockedProfile username={profile.username}>
        <p className="mt-3 text-ink-muted">
          You blocked this reader. You don’t see each other’s reviews,
          comments, replies or lists.
        </p>
        <div className="mt-6 flex justify-center">
          <BlockButton
            profileId={profile.id}
            username={profile.username}
            isBlocked
          />
        </div>
      </BlockedProfile>
    );
  }
  if (block === "blocked_me") {
    // Moderators still need to reach the profile.
    const { data: moderator } = await supabase
      .from("review_moderators")
      .select("user_id")
      .eq("user_id", user!.id)
      .maybeSingle();
    if (!moderator) {
      return (
        <BlockedProfile username={profile.username}>
          <p className="mt-3 text-ink-muted">This profile isn’t available.</p>
        </BlockedProfile>
      );
    }
  }

  // The database returns null for reading the owner hasn't shared.
  const [
    readingResult,
    favoritesResult,
    listsResult,
    reviewsResult,
    reactionsResult,
    followResult,
    viewerModerator,
    memberBadges,
  ] = await Promise.all([
      supabase.rpc("profile_reading", { p_user_id: profile.id }),
      supabase
        .from("profile_favorites")
        .select("position, media(id, title, slug, cover_url, media_type)")
        .eq("user_id", profile.id)
        .order("position", { ascending: true }),
      supabase.rpc("list_cards", { p_user_id: profile.id, p_limit: 6 }),
      // Reviews stay restricted to signed-in readers.
      user
        ? supabase
            .from("reviews")
            .select(
              "id, media_id, rating, review_text, contains_spoilers, spoiler_pending_review, created_at"
            )
            .eq("user_id", profile.id)
            .order("created_at", { ascending: false })
        : { data: null, error: null },
      user
        ? supabase.rpc("profile_reactions", { p_user_id: profile.id })
        : { data: null, error: null },
      supabase.rpc("follow_summary", { p_user_id: profile.id }),
      user && !isOwnProfile
        ? supabase
            .from("review_moderators")
            .select("is_admin")
            .eq("user_id", user.id)
            .maybeSingle()
        : { data: null },
      getMemberBadges(),
    ]);

  for (const { error } of [
    readingResult,
    favoritesResult,
    listsResult,
    reactionsResult,
    followResult,
  ]) {
    if (error) console.error("Profile section failed:", error.message);
  }

  const reading = readingResult.data as ProfileReading | null;
  const favorites = (favoritesResult.data ?? [])
    .map((row) => row.media as unknown as Media | null)
    .filter((media) => media !== null);
  const lists = (listsResult.data ?? []) as ListCardData[];
  const reviews = reviewsResult.data ?? [];
  const received = { ...noReactions };
  for (const row of (reactionsResult.data ?? []) as {
    reaction_type: keyof typeof received;
    total: number;
  }[]) {
    received[row.reaction_type] = Number(row.total);
  }
  const follows = followResult.data as {
    followers: number;
    following: number;
    followed_by_me: boolean;
    follows_me?: boolean;
  } | null;
  const receivedTotal = Object.values(received).reduce((a, b) => a + b, 0);

  const mediaIds = [...new Set(reviews.map((review) => review.media_id))];
  const { data: reviewMedia } =
    mediaIds.length > 0
      ? await supabase
          .from("media")
          .select("id, title, slug, cover_url, media_type")
          .in("id", mediaIds)
      : { data: [] };
  const mediaMap = new Map(
    (reviewMedia ?? []).map((media) => [media.id as string, media as Media])
  );

  const displayName = profile.display_name || profile.username;
  const theirBadges = memberBadges.get(profile.username) ?? [];
  const banner = favorites.find((media) => media.cover_url)?.cover_url;
  const taste = reading && tasteSummary(reading);
  const averageRating =
    reviews.reduce((total, review) => total + Number(review.rating), 0) /
    (reviews.length || 1);
  const badges = profileBadges({
    reading,
    reviews: user
      ? reviews.filter((review) => review.review_text?.trim()).length
      : null,
    lists: lists.filter((list) => list.is_public).length,
  }).filter((badge) => badge.earned || isOwnProfile);

  const stats = [
    ...(reading
      ? [
          ["Chapters read", Math.floor(reading.chapters).toLocaleString("en-US")],
          ["Stories finished", reading.completed.toLocaleString("en-US")],
        ]
      : []),
    ...(user
      ? [
          ["Ratings given", reviews.length.toLocaleString("en-US")],
          ["Average rating", reviews.length ? averageRating.toFixed(2) : "—"],
        ]
      : []),
  ];

  const activity = [
    ...(reading?.finished ?? []).map((story) => ({
      key: `finished-${story.slug}`,
      date: story.completed_at,
      verb: "Finished",
      title: story.title,
      slug: story.slug,
      extra: "",
    })),
    ...reviews.flatMap((review) => {
      const media = mediaMap.get(review.media_id);
      return media
        ? [
            {
              key: review.id as string,
              date: review.created_at as string,
              verb: review.review_text ? "Reviewed" : "Rated",
              title: media.title,
              slug: media.slug,
              extra: ` ★ ${Number(review.rating)}`,
            },
          ]
        : [];
    }),
  ]
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
    .slice(0, 6);

  const goal = reading?.yearly_goal;
  const goalDone = reading?.completed_this_year ?? 0;

  return (
    <main className="min-h-screen bg-canvas text-ink">
      <SiteHeader />

      {/* Banner */}
      <div className="relative h-40 overflow-hidden bg-raised sm:h-56">
        {banner ? (
          <img
            src={banner}
            alt=""
            className="h-full w-full scale-125 object-cover object-[50%_30%] opacity-70 blur-xl"
          />
        ) : (
          <div className="h-full bg-gradient-to-br from-accent/40 via-accent/10 to-transparent" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-canvas to-transparent" />
      </div>

      <div className="relative mx-auto -mt-20 max-w-6xl px-6 pb-16">
        <header className="flex flex-col items-start gap-4 sm:flex-row sm:flex-wrap sm:items-end sm:gap-5">
          <Avatar
            name={displayName}
            url={profile.avatar_url}
            className="h-28 w-28 text-5xl ring-4 sm:h-32 sm:w-32 ring-canvas"
          />
          <div className="min-w-0 max-w-full flex-1 pb-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h1 className="min-w-0 break-words text-3xl font-bold sm:text-4xl">
                {displayName}
              </h1>
              <span className="flex gap-1.5">
                <UserBadges username={profile.username} large />
              </span>
            </div>
            <p className="mt-1 text-sm text-ink-soft">
              @{profile.username} · Member since{" "}
              {formatDate(profile.created_at, { month: "long", year: "numeric" })}
              {follows?.follows_me && " · Follows you"}
            </p>
            {follows && (
              <p className="mt-1 flex gap-5 text-sm text-ink-soft">
                <Link
                  href={`/profile/${profile.username}/follows`}
                  className="py-1.5 hover:text-accent-ink"
                >
                  <span className="font-bold">
                    {follows.followers.toLocaleString("en-US")}
                  </span>{" "}
                  {follows.followers === 1 ? "follower" : "followers"}
                </Link>
                <Link
                  href={`/profile/${profile.username}/follows?show=following`}
                  className="py-1.5 hover:text-accent-ink"
                >
                  <span className="font-bold">
                    {follows.following.toLocaleString("en-US")}
                  </span>{" "}
                  following
                </Link>
              </p>
            )}
          </div>
          {isOwnProfile && (
            <Link
              href="/profile/edit"
              className="rounded-lg bg-accent px-5 py-2 font-semibold text-black hover:bg-accent-hover"
            >
              Edit profile
            </Link>
          )}
          {!isOwnProfile && (
            <div className="flex flex-wrap gap-3">
              {follows && block !== "blocked_me" && (
                <FollowButton
                  profileId={profile.id}
                  username={profile.username}
                  isFollowing={follows.followed_by_me}
                  followsMe={follows.follows_me}
                  isSignedIn={Boolean(user)}
                />
              )}
              {user && !blockError && (
                <BlockButton
                  profileId={profile.id}
                  username={profile.username}
                  isBlocked={false}
                />
              )}
              {viewerModerator.data && (
                <RoleButton
                  role="writer"
                  profileId={profile.id}
                  username={profile.username}
                  hasRole={theirBadges.includes("writer")}
                />
              )}
              {viewerModerator.data?.is_admin &&
                !theirBadges.includes("admin") && (
                  <RoleButton
                    role="mod"
                    profileId={profile.id}
                    username={profile.username}
                    hasRole={theirBadges.includes("mod")}
                  />
                )}
            </div>
          )}
        </header>

        {actionError && (
          <p role="alert" className="mt-6 rounded-lg bg-red-500/10 p-3 text-sm text-danger">
            {actionError}
          </p>
        )}

        {updated === "true" && isOwnProfile && (
          <p role="status" className="mt-6 rounded-lg bg-green-500/10 p-3 text-sm text-success">
            Your profile was updated.
          </p>
        )}

        <p className="mt-6 max-w-3xl whitespace-pre-wrap break-words leading-7 text-ink-soft">
          {profile.bio || "This reader hasn’t written a bio yet."}
        </p>
        {taste && (
          <p className="mt-3 font-semibold text-accent-ink">{taste}</p>
        )}

        {isOwnProfile && reading && !reading.shared && (
          <p className="mt-6 rounded-lg border border-dashed border-ink/20 p-3 text-sm text-ink-muted">
            Only you can see your reading: chapters, finished stories, what
            you’re reading now, your taste and your goal.{" "}
            <Link href="/profile/edit" className="text-accent-ink hover:underline">
              Share it on your profile
            </Link>
          </p>
        )}

        {stats.length > 0 && (
          <dl className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {stats.map(([label, value]) => (
              <div
                key={label}
                className="flex flex-col-reverse justify-end rounded-xl border border-ink/10 bg-surface p-4"
              >
                <dt className="mt-1 text-sm text-ink-muted">{label}</dt>
                <dd className="text-2xl font-bold">{value}</dd>
              </div>
            ))}
          </dl>
        )}

        <div className="mt-12 grid gap-12 lg:grid-cols-[1fr_300px]">
          <div className="min-w-0 space-y-12">
            {(favorites.length > 0 || isOwnProfile) && (
              <Section title="Favorites">
                {favorites.length > 0 ? (
                  <ul className="grid grid-cols-3 gap-4 sm:grid-cols-5">
                    {favorites.map((media) => (
                      <li key={media.id}>
                        <CoverLink {...media} />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-ink-muted">
                    <Link
                      href="/profile/edit#favorites"
                      className="text-accent-ink hover:underline"
                    >
                      Pick up to 5 favorite stories
                    </Link>
                    . The first one becomes your banner.
                  </p>
                )}
              </Section>
            )}

            {reading && reading.current.length > 0 && (
              <Section title="Currently reading">
                <ul className="grid grid-cols-3 gap-4 sm:grid-cols-6">
                  {reading.current.map((story) => (
                    <li key={story.slug}>
                      <CoverLink {...story} />
                      <p className="mt-1 text-sm text-ink-muted">
                        Ch. {Number(story.current_chapter)}
                        {story.total_chapters
                          ? ` of ${Number(story.total_chapters)}`
                          : ""}
                      </p>
                      {story.total_chapters ? (
                        <Meter
                          value={story.current_chapter}
                          max={story.total_chapters}
                          label={`Progress in ${story.title}`}
                        />
                      ) : null}
                      {isOwnProfile && (
                        <form action={deleteReadingLog}>
                          <input type="hidden" name="slug" value={story.slug} />
                          <input
                            type="hidden"
                            name="username"
                            value={profile.username}
                          />
                          <FormSubmitButton
                            pendingText="Removing..."
                            confirmMessage={`Remove ${story.title} from your library? Your progress on it will be deleted.`}
                            className="py-1.5 text-sm text-danger hover:underline"
                          >
                            Remove
                            <span className="sr-only"> {story.title}</span>
                          </FormSubmitButton>
                        </form>
                      )}
                    </li>
                  ))}
                </ul>
              </Section>
            )}

            {(lists.length > 0 || isOwnProfile) && (
              <Section
                title="Lists"
                action={
                  isOwnProfile && (
                    <Link href="/lists/new" className="text-sm text-accent-ink hover:underline">
                      + New list
                    </Link>
                  )
                }
              >
                {lists.length > 0 ? (
                  <ShowMore label="lists" className="grid gap-8 sm:grid-cols-2">
                    {lists.map((list) => (
                      <ListCard key={list.id} list={list} showOwner={false} />
                    ))}
                  </ShowMore>
                ) : (
                  <p className="text-sm text-ink-muted">
                    You haven’t made any lists yet.
                  </p>
                )}
              </Section>
            )}

            <Section title="Reviews">
              {!user ? (
                <div className="rounded-xl border border-ink/10 bg-surface p-6">
                  <p className="text-sm text-ink-muted">
                    Log in to view this reader&apos;s reviews and ratings.
                  </p>
                  <Link
                    href={`/login?next=${encodeURIComponent(`/profile/${profile.username}`)}`}
                    className="mt-4 inline-block rounded-lg bg-accent px-5 py-2 font-semibold text-black"
                  >
                    Log in
                  </Link>
                </div>
              ) : reviews.length > 0 ? (
                <ShowMore label="reviews" className="space-y-4">
                  {reviews.map((review) => {
                    const media = mediaMap.get(review.media_id);

                    return (
                      <article
                        key={review.id}
                        className="flex gap-4 rounded-xl border border-ink/10 bg-surface p-5"
                      >
                        {media?.cover_url && (
                          <img
                            loading="lazy"
                            decoding="async"
                            src={media.cover_url}
                            alt=""
                            className="h-24 w-16 shrink-0 rounded-lg object-cover"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          {media ? (
                            <Link
                              href={`/media/${media.slug}`}
                              className="font-semibold hover:text-accent-ink"
                            >
                              {media.title}
                            </Link>
                          ) : (
                            <p className="font-semibold">Story unavailable</p>
                          )}
                          <p className="mt-1 text-sm">
                            <span className="font-semibold text-accent-ink">
                              ★ {Number(review.rating).toFixed(1)} / 5
                            </span>
                            <span className="ml-3 text-ink-muted">
                              {shortDate(review.created_at)}
                            </span>
                          </p>
                          {review.review_text && (
                            <SpoilerReviewText
                              text={review.review_text}
                              containsSpoilers={review.contains_spoilers}
                              isOwner={isOwnProfile}
                              spoilerPendingReview={review.spoiler_pending_review}
                            />
                          )}
                        </div>
                      </article>
                    );
                  })}
                </ShowMore>
              ) : (
                <p className="text-sm text-ink-muted">
                  {isOwnProfile
                    ? "You haven’t written any reviews yet."
                    : "This reader hasn’t written any reviews yet."}
                </p>
              )}
            </Section>
          </div>

          <aside className="space-y-12">
            {goal ? (
              <Section title={`${new Date().getUTCFullYear()} goal`}>
                <p>
                  <span className="text-2xl font-bold">{goalDone}</span>{" "}
                  <span className="text-ink-muted">
                    of {goal} {goal === 1 ? "story" : "stories"} finished
                  </span>
                </p>
                <Meter value={goalDone} max={goal} label="Yearly goal" />
              </Section>
            ) : isOwnProfile && reading ? (
              <Section title={`${new Date().getUTCFullYear()} goal`}>
                <Link
                  href="/profile/edit#goal"
                  className="text-sm text-accent-ink hover:underline"
                >
                  Set a reading goal for this year
                </Link>
              </Section>
            ) : null}

            {reviews.length > 0 && (
              <Section title="Ratings">
                <RatingChart
                  bars={ratingBars(reviews.map(({ rating }) => Number(rating)))}
                />
              </Section>
            )}

            {user && !reactionsResult.error && (
              <Section title="Reactions received">
                <p>
                  <span className="text-2xl font-bold">
                    {receivedTotal.toLocaleString("en-US")}
                  </span>{" "}
                  <span className="text-ink-muted">
                    on reviews and chapter comments
                  </span>
                </p>
                <ul className="mt-4 grid grid-cols-4 gap-2">
                  {reactionOptions.map(({ type, emoji, label }) => (
                    <li
                      key={type}
                      className="rounded-lg border border-ink/10 bg-surface py-3 text-center"
                    >
                      <span role="img" aria-label={label} className="text-xl">
                        {emoji}
                      </span>
                      <span className="mt-1 block font-semibold">
                        {received[type].toLocaleString("en-US")}
                      </span>
                    </li>
                  ))}
                </ul>
              </Section>
            )}

            {badges.length > 0 && (
              <Section title="Badges">
                <ul className="space-y-3">
                  {badges.map((badge) => (
                    <li key={badge.name} className="flex items-center gap-3">
                      <span
                        aria-hidden="true"
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                          badge.earned
                            ? "bg-accent text-black"
                            : "border border-dashed border-ink/30 text-ink-faint"
                        }`}
                      >
                        ★
                      </span>
                      <span className="text-sm">
                        <span
                          className={`block font-semibold ${badge.earned ? "" : "text-ink-muted"}`}
                        >
                          {badge.name}
                        </span>
                        <span className="text-ink-muted">
                          {badge.hint}
                          {badge.earned ? "" : " (not earned yet)"}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </Section>
            )}

            {activity.length > 0 && (
              <Section title="Recent activity">
                <ShowMore
                  as="ul"
                  label="recent activity"
                  className="space-y-4 text-sm"
                >
                  {activity.map((item) => (
                    <li key={item.key}>
                      <span className="text-ink-muted">{item.verb} </span>
                      <Link
                        href={`/media/${item.slug}`}
                        className="font-semibold hover:text-accent-ink"
                      >
                        {item.title}
                      </Link>
                      <span className="text-accent-ink">{item.extra}</span>
                      <span className="mt-0.5 block text-xs text-ink-faint">
                        {shortDate(item.date)}
                      </span>
                    </li>
                  ))}
                </ShowMore>
              </Section>
            )}
          </aside>
        </div>
      </div>
    </main>
  );
}

function BlockedProfile({
  username,
  children,
}: {
  username: string;
  children: ReactNode;
}) {
  return (
    <main className="min-h-screen bg-canvas text-ink">
      <SiteHeader />
      <div className="mx-auto max-w-lg px-6 py-20 text-center">
        <h1 className="break-words text-2xl font-bold">@{username}</h1>
        {children}
      </div>
    </main>
  );
}

function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section>
      <div className="mb-5 flex items-end justify-between border-b border-ink/15 pb-2">
        <h2 className="text-xl font-bold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function CoverLink({
  title,
  slug,
  cover_url,
}: {
  title: string;
  slug: string;
  cover_url: string | null;
}) {
  return (
    <Link href={`/media/${slug}`} className="group block">
      <span className="block aspect-[2/3] overflow-hidden rounded-lg bg-raised">
        {cover_url && (
          <img
            loading="lazy"
            decoding="async"
            src={cover_url}
            alt=""
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        )}
      </span>
      <span className="mt-2 line-clamp-2 text-sm font-semibold group-hover:text-accent-ink">
        {title}
      </span>
    </Link>
  );
}

function Meter({
  value,
  max,
  label,
}: {
  value: number;
  max: number;
  label: string;
}) {
  const percent = Math.min(100, Math.round((value / max) * 100));

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      className="mt-2 h-2 overflow-hidden rounded-full bg-ink/10"
    >
      <div
        className="h-full rounded-full bg-accent-ink"
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
