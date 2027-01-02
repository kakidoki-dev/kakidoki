import type { Badge } from "./member-badges";

export type NotificationItem = {
  // Added by the site header for the menu, which runs in the browser.
  badges?: Badge[];
  kind: "reaction" | "reply" | "list_like" | "follow";
  review_id: string | null;
  comment_id: string | null;
  list_id: string | null;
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

export function describeNotification(
  item: NotificationItem,
  ownUsername: string
) {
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
