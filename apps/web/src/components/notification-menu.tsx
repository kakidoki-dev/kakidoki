"use client";

import Link from "next/link";
import { useState, type MouseEvent } from "react";
import { markNotificationsRead } from "../app/social-actions";
import {
  describeNotification,
  type NotificationItem,
} from "../lib/notifications";
import Avatar from "./avatar";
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
  const [unread, setUnread] = useState(unreadCount);
  const [readBefore, setReadBefore] = useState<string | null>(null);
  const [markError, setMarkError] = useState(false);
  const visibleUnread = (item: NotificationItem) =>
    item.unread && (!readBefore || item.created_at > readBefore);
  const newestUnread = items.find(visibleUnread)?.created_at;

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
        onClick={markViewed}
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
        className="absolute right-0 mt-3 w-96 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-ink/10 bg-surface shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-ink/10 px-4 py-3">
          <h2 className="font-semibold">Notifications</h2>
          <Link
            href="/notifications"
            className="text-sm text-accent-ink hover:underline"
          >
            View all
          </Link>
        </div>

        {markError && (
          <p role="status" className="px-4 pt-3 text-sm text-danger">
            Could not mark notifications as read.
          </p>
        )}

        <div className="max-h-[min(70vh,32rem)] overflow-y-auto">
          {loadError ? (
            <p className="p-4 text-sm text-ink-muted">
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
                      className={`flex items-start gap-3 border-l-2 px-4 py-3 hover:bg-ink/5 ${
                        isUnread
                          ? "border-l-accent bg-accent/5"
                          : "border-l-transparent"
                      }`}
                    >
                      <Avatar
                        name={name}
                        url={item.avatar_url}
                        className="h-9 w-9"
                      />
                      <span className="min-w-0 flex-1 text-sm leading-5">
                        {isUnread && <span className="sr-only">New: </span>}
                        <span className="font-semibold">{name}</span>
                        {others > 0 &&
                          ` and ${others} ${others === 1 ? "other" : "others"}`}{" "}
                        {text}
                        <span className="mt-1 block text-xs text-ink-faint">
                          {new Date(item.created_at).toLocaleDateString()}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="p-4 text-sm text-ink-muted">Nothing new yet.</p>
          )}
        </div>
      </section>
    </Dropdown>
  );
}
