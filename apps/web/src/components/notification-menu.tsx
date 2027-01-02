"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type MouseEvent } from "react";
import { markNotificationsRead } from "../app/social-actions";
import {
  describeNotification,
  type NotificationItem,
} from "../lib/notifications";
import Avatar from "./avatar";
import Badges from "./badges";
import Dropdown from "./dropdown";

export default function NotificationMenu({
  items,
  ownUsername,
  unreadCount,
  loadError,
}: {
  items: NotificationItem[];
  ownUsername: string;
  unreadCount: number;
  loadError: boolean;
}) {
  const router = useRouter();
  const [unread, setUnread] = useState(unreadCount);
  const [readBefore, setReadBefore] = useState<string | null>(null);
  const [markError, setMarkError] = useState(false);
  const visibleUnread = (item: NotificationItem) =>
    item.unread && (!readBefore || item.created_at > readBefore);
  const newestUnread = items.find(visibleUnread)?.created_at;

  async function handleBellClick(event: MouseEvent<HTMLElement>) {
    if (window.matchMedia("(max-width: 1023px), (pointer: coarse)").matches) {
      event.preventDefault();
      router.push("/notifications");
      return;
    }

    await markViewed(event);
  }

  async function markViewed(event: MouseEvent<HTMLElement>) {
    if (event.currentTarget.parentElement?.hasAttribute("open")) return;
    if (!newestUnread) return;

    setMarkError(false);
    try {
      const success = await markNotificationsRead(newestUnread);
      if (success) {
        setReadBefore(newestUnread);
        setUnread(0);
      } else {
        setMarkError(true);
      }
    } catch {
      setMarkError(true);
    }
  }

  return (
    <Dropdown className="relative">
      <summary
        aria-label={unread > 0 ? `Notifications, ${unread} new` : "Notifications"}
        className="relative flex h-10 w-10 cursor-pointer list-none items-center justify-center rounded-full text-ink-soft hover:bg-ink/10 hover:text-ink [&::-webkit-details-marker]:hidden"
        onClick={handleBellClick}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-6 w-6"
        >
          <path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20a2 2 0 0 0 4 0" />
        </svg>
        {unread > 0 && (
          <span
            aria-hidden="true"
            className="absolute right-0 top-0 min-w-5 rounded-full bg-accent px-1 text-center text-xs font-bold leading-5 text-black"
          >
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </summary>

      <section
        aria-label="Recent notifications"
        className="absolute right-0 mt-3 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-ink/10 bg-surface shadow-xl sm:w-96"
      >
        <div className="flex items-center justify-between border-b border-ink/10 px-3 py-2 sm:px-4 sm:py-3">
          <h2 className="text-sm font-semibold sm:text-base">Notifications</h2>
          <Link
            href="/notifications"
            className="text-sm text-accent-ink hover:underline"
          >
            View all
          </Link>
        </div>

        {markError && (
          <p role="status" className="px-3 pt-2 text-xs text-danger sm:px-4 sm:pt-3 sm:text-sm">
            Could not mark notifications as read.
          </p>
        )}

        <div className="max-h-[55vh] overflow-y-auto sm:max-h-[min(70vh,32rem)]">
          {loadError ? (
            <p className="p-3 text-xs text-ink-muted sm:p-4 sm:text-sm">
              Notifications can’t be loaded right now. Please try again later.
            </p>
          ) : items.length > 0 ? (
            <ul className="divide-y divide-ink/10">
              {items.map((item) => {
                const name = item.display_name || item.username;
                const others = Number(item.others);
                const { text, href } = describeNotification(item, ownUsername);
                const isUnread = visibleUnread(item);
                const key =
                  `${item.kind}-` +
                  `${item.review_id ?? item.comment_id ?? item.list_id ?? item.username}-` +
                  item.created_at;

                return (
                  <li key={key}>
                    <Link
                      href={href}
                      className={`flex items-start gap-2 border-l-2 px-3 py-2 hover:bg-ink/5 sm:gap-3 sm:px-4 sm:py-3 ${
                        isUnread
                          ? "border-l-accent bg-accent/5"
                          : "border-l-transparent"
                      }`}
                    >
                      <Avatar
                        name={name}
                        url={item.avatar_url}
                        className="h-8 w-8 sm:h-9 sm:w-9"
                      />
                      <span className="min-w-0 flex-1 text-xs leading-4 sm:text-sm sm:leading-5">
                        {isUnread && <span className="sr-only">New: </span>}
                        <span className="font-semibold">{name}</span>{" "}
                        <Badges username={item.username} badges={item.badges} />
                        {others > 0 &&
                          ` and ${others} ${others === 1 ? "other" : "others"}`}{" "}
                        {text}
                        <span className="mt-1 block text-[10px] text-ink-faint sm:text-xs">
                          {new Date(item.created_at).toLocaleDateString()}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="p-3 text-xs text-ink-muted sm:p-4 sm:text-sm">
              Nothing new yet.
            </p>
          )}
        </div>
      </section>
    </Dropdown>
  );
}
