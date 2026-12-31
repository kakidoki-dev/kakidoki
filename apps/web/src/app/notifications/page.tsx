import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import Avatar from "../../components/avatar";
import FollowButton from "../../components/follow-button";
import MarkRead from "../../components/mark-read";
import MuteButton from "../../components/mute-button";
import SiteHeader from "../../components/site-header";
import { getCurrentUser } from "../../lib/supabase/current-user";
import { createClient } from "../../lib/supabase/server";

export const metadata: Metadata = { title: "Notifications" };

type Notification = {
  kind: "reaction" | "reply" | "list_like" | "follow";
  review_id: string | null;
  comment_id: string | null;
  list_id: string | null;
  // Missing until the matching migration has run.
  actor_id?: string;
  following?: boolean;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  others: number;
  title: string | null;
  slug: string | null;
  created_at: string;
  unread: boolean;
  muted: boolean;
};

function describe(item: Notification, ownUsername: string) {
  const post = item.review_id ? "review" : "chapter comment";
  const on = item.title ? ` on ${item.title}` : "";
  const media = item.review_id
    ? `/media/${item.slug}#review-${item.review_id}`
    : `/media/${item.slug}#comment-${item.comment_id}`;

  switch (item.kind) {
    case "reaction":
      return { text: `reacted to your ${post}${on}`, href: media };
    case "reply":
      return { text: `replied to your ${post}${on}`, href: media };
    case "list_like":
      return {
        text: `liked your list ${item.title ?? ""}`,
        href: `/lists/${item.list_id}`,
      };
    case "follow":
      return {
        text: "followed you",
        href:
          Number(item.others) > 0
            ? `/profile/${ownUsername}/follows`
            : `/profile/${item.username}`,
      };
  }
}

export default async function NotificationsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/notifications");

  const supabase = await createClient();
  const [{ data, error }, { data: profile }] = await Promise.all([
    supabase.rpc("my_notifications"),
    supabase.from("profiles").select("username").eq("id", user.id).maybeSingle(),
  ]);
  if (error) console.error("Could not load notifications:", error.message);

  const items = (data ?? []) as Notification[];
  const newest = items.find((item) => item.unread)?.created_at;

  return (
    <main className="min-h-screen bg-canvas text-ink">
      <SiteHeader />
      {newest && <MarkRead before={newest} />}

      <div className="mx-auto max-w-2xl px-6 py-8 sm:py-12">
        <h1 className="text-3xl sm:text-4xl font-bold">Notifications</h1>
        <p className="mt-3 text-ink-muted">
          Reactions, replies, list likes and new followers. Mute a review or
          comment to stop hearing about it.
        </p>

        {items.length > 0 ? (
          <ul className="mt-8 divide-y divide-ink/10 rounded-xl border border-ink/10 bg-surface">
            {items.map((item) => {
              const name = item.display_name || item.username;
              const others = Number(item.others);
              const { text, href } = describe(item, profile?.username ?? "");
              const postId = item.review_id ?? item.comment_id;

              return (
                <li
                  key={`${item.kind}-${postId ?? item.list_id ?? item.username}`}
                  className={`flex items-start gap-4 border-l-4 p-4 ${
                    item.unread ? "border-l-accent" : "border-l-transparent"
                  }`}
                >
                  <Avatar name={name} url={item.avatar_url} />
                  <div className="min-w-0 flex-1">
                    <Link
                      href={href}
                      className="break-words hover:text-accent-ink"
                    >
                      {item.unread && <span className="sr-only">New: </span>}
                      <span className="font-semibold">{name}</span>
                      {others > 0 &&
                        ` and ${others} ${others === 1 ? "other" : "others"}`}{" "}
                      {text}
                    </Link>
                    <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-faint">
                      <span>
                        {new Date(item.created_at).toLocaleDateString()}
                      </span>
                      {postId && item.slug && (
                        <MuteButton
                          target={item.review_id ? "review" : "comment"}
                          postId={postId}
                          slug={item.slug}
                          isMuted={item.muted}
                        />
                      )}
                    </div>
                  </div>
                  {item.kind === "follow" && item.actor_id && (
                    <FollowButton
                      profileId={item.actor_id}
                      username={item.username}
                      isFollowing={Boolean(item.following)}
                      followsMe
                      compact
                    />
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-8 text-ink-muted">
            {error
              ? "Notifications can’t be loaded right now. Please try again later."
              : "Nothing yet. You’ll hear here when someone reacts, replies or follows you."}
          </p>
        )}
      </div>
    </main>
  );
}
