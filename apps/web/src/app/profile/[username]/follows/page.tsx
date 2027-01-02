import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Avatar from "../../../../components/avatar";
import UserBadges from "../../../../components/user-badges";
import FollowButton from "../../../../components/follow-button";
import SiteHeader from "../../../../components/site-header";
import { getCurrentUser } from "../../../../lib/supabase/current-user";
import { createClient } from "../../../../lib/supabase/server";

export const metadata: Metadata = { title: "Followers" };

const limit = 200;

export default async function FollowsPage({
  params,
  searchParams,
}: {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ show?: string }>;
}) {
  const [{ username }, { show }, supabase, user] = await Promise.all([
    params,
    searchParams,
    createClient(),
    getCurrentUser(),
  ]);
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, username, display_name")
    .eq("username", username)
    .maybeSingle();
  if (!profile) notFound();

  const showFollowing = show === "following";
  const { data: rows, error } = await supabase
    .from("follows")
    .select("follower_id, followed_id")
    .eq(showFollowing ? "follower_id" : "followed_id", profile.id)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) console.error("Could not load followers:", error.message);

  const ids = (rows ?? []).map((row) =>
    showFollowing ? row.followed_id : row.follower_id
  );
  const none = { data: [] };
  const [{ data: people }, { data: mine }, { data: mutual }] =
    await Promise.all([
      ids.length > 0
        ? supabase
            .from("profiles")
            .select("id, username, display_name, avatar_url")
            .in("id", ids)
        : none,
      user && ids.length > 0
        ? supabase
            .from("follows")
            .select("followed_id")
            .eq("follower_id", user.id)
            .in("followed_id", ids)
        : none,
      user && ids.length > 0
        ? supabase
            .from("follows")
            .select("follower_id")
            .eq("followed_id", user.id)
            .in("follower_id", ids)
        : none,
    ]);
  const following = new Set((mine ?? []).map((row) => row.followed_id));
  const followers = new Set((mutual ?? []).map((row) => row.follower_id));
  const byId = new Map((people ?? []).map((person) => [person.id, person]));
  const readers = ids
    .map((id) => byId.get(id))
    .filter((person) => person !== undefined);

  const path = `/profile/${profile.username}`;
  const tab = (active: boolean) =>
    `border-b-2 pb-2 font-semibold ${
      active ? "border-accent" : "border-transparent text-ink-muted hover:text-ink"
    }`;

  return (
    <main className="min-h-screen bg-canvas text-ink">
      <SiteHeader />
      <div className="mx-auto max-w-2xl px-6 py-8 sm:py-12">
        <Link href={path} className="text-sm text-accent-ink">
          ← Back to profile
        </Link>
        <h1 className="mt-6 break-words text-3xl font-bold">
          {profile.display_name || profile.username}{" "}
          <UserBadges username={profile.username} />
        </h1>
        <nav className="mt-6 flex gap-6 border-b border-ink/10">
          <Link
            href={`${path}/follows`}
            aria-current={showFollowing ? undefined : "page"}
            className={tab(!showFollowing)}
          >
            Followers
          </Link>
          <Link
            href={`${path}/follows?show=following`}
            aria-current={showFollowing ? "page" : undefined}
            className={tab(showFollowing)}
          >
            Following
          </Link>
        </nav>

        {readers.length > 0 ? (
          <ul className="mt-4 divide-y divide-ink/10">
            {readers.map((person) => {
              const name = person.display_name || person.username;

              return (
                <li key={person.id} className="flex items-center gap-3">
                  <Link
                    href={`/profile/${person.username}`}
                    className="group flex min-w-0 flex-1 items-center gap-3 py-3"
                  >
                    <Avatar name={name} url={person.avatar_url} />
                    <span className="min-w-0">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate font-semibold group-hover:text-accent-ink">
                          {name}
                        </span>
                        <UserBadges username={person.username} />
                      </span>
                      <span className="block text-sm text-ink-muted">
                        @{person.username}
                      </span>
                    </span>
                  </Link>
                  {user && user.id !== person.id && (
                    <FollowButton
                      profileId={person.id}
                      username={person.username}
                      isFollowing={following.has(person.id)}
                      followsMe={followers.has(person.id)}
                      compact
                    />
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-6 text-ink-muted">
            {showFollowing ? "Not following anyone yet." : "No followers yet."}
          </p>
        )}
      </div>
    </main>
  );
}
