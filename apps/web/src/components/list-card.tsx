import Link from "next/link";
import type {
  ListDisplayMode,
  ListSortOrder,
  ListVisibility,
} from "../lib/reader-lists";
import Avatar from "./avatar";
import UserBadges from "./user-badges";

export type ListCardData = {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  is_public: boolean;
  visibility: ListVisibility;
  is_ranked: boolean;
  display_mode: ListDisplayMode;
  sort_order: ListSortOrder;
  share_token: string | null;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  stories: number;
  likes: number;
  liked: boolean;
  covers: string[];
};

export default function ListCard({
  list,
  showOwner = true,
}: {
  list: ListCardData;
  showOwner?: boolean;
}) {
  const owner = list.display_name || list.username;

  return (
    <article className="min-w-0">
      <Link href={`/lists/${list.id}`} className="group block">
        <div className="relative aspect-[2/1] overflow-hidden rounded-lg border border-ink/10 bg-raised">
          {list.covers.length > 0 ? (
            list.covers.map((cover, index) => (
              <img
                key={cover}
                loading="lazy"
                decoding="async"
                src={cover}
                alt=""
                className="absolute inset-y-0 h-full w-[34%] object-cover shadow-[2px_0_8px_rgb(0_0_0/0.5)]"
                style={{ left: `${index * 16.5}%`, zIndex: 5 - index }}
              />
            ))
          ) : (
            <span className="flex h-full items-center justify-center text-sm text-ink-muted">
              No stories yet
            </span>
          )}
        </div>
        <h3 className="mt-3 line-clamp-2 break-words text-lg font-semibold group-hover:text-accent-ink">
          {list.title}
        </h3>
      </Link>

      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-muted">
        {showOwner && (
          <Link
            href={`/profile/${list.username}`}
            className="flex min-w-0 items-center gap-2 font-semibold hover:text-ink"
          >
            <Avatar name={owner} url={list.avatar_url} className="h-6 w-6 text-xs" />
            <span className="truncate">{owner}</span>
            <UserBadges username={list.username} />
          </Link>
        )}
        <span>
          {list.stories} {Number(list.stories) === 1 ? "story" : "stories"}
        </span>
        <span aria-label={`${list.likes} likes`}>♥ {list.likes}</span>
        {!list.is_public &&
          list.visibility !== "unlisted" &&
          list.visibility !== "following" && (
          <span className="rounded-full border border-ink/20 px-2 text-xs">
            Private
          </span>
        )}
        {(list.visibility === "unlisted" || list.visibility === "following") && (
          <span className="rounded-full border border-ink/20 px-2 text-xs">
            Link access
          </span>
        )}
      </div>
    </article>
  );
}
