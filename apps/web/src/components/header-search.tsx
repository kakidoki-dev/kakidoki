"use client";

import Form from "next/form";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { FoundStory } from "../lib/search";
import type { Badge } from "../lib/member-badges";
import Avatar from "./avatar";
import Badges from "./badges";

type SearchUser = {
  badges?: Badge[];
  username: string;
  display_name: string | null;
  avatar_url: string | null;
};

export function SearchIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      className={className}
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

// While a page loads, its placeholder has a header of its own. This carries what
// was being typed there over to the header that replaces it.
let unfinished = { text: "", at: 0 };

export default function HeaderSearch() {
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState("");
  const [titles, setTitles] = useState<FoundStory[]>([]);
  const [users, setUsers] = useState<SearchUser[]>([]);
  const [suggestionQuery, setSuggestionQuery] = useState("");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const { text, at } = unfinished;
    unfinished = { text: "", at: 0 };
    if (!text || Date.now() - at > 3000) return;

    const timer = window.setTimeout(() => {
      setValue((current) => current || text);
      inputRef.current?.focus();
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const query = value.trim();
  const showSuggestions =
    open &&
    query.length >= 2 &&
    suggestionQuery === query &&
    (titles.length > 0 || users.length > 0);

  useEffect(() => {
    if (query.length < 2) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const [titleResponse, userResponse] = await Promise.all([
          fetch(`/api/suggest?full=1&q=${encodeURIComponent(query)}`, {
            signal: controller.signal,
          }),
          fetch(`/api/users/search?q=${encodeURIComponent(query)}`, {
            signal: controller.signal,
          }),
        ]);
        const nextTitles: FoundStory[] = titleResponse.ok
          ? await titleResponse.json()
          : [];
        const userData: { users: SearchUser[] } = userResponse.ok
          ? await userResponse.json()
          : { users: [] };
        if (!controller.signal.aborted) {
          setTitles(nextTitles);
          setUsers(userData.users);
          setSuggestionQuery(query);
        }
      } catch {
        if (!controller.signal.aborted) {
          setTitles([]);
          setUsers([]);
          setSuggestionQuery(query);
        }
      }
    }, 250);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  useEffect(() => {
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!formRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    return () => document.removeEventListener("pointerdown", closeOnOutsideClick);
  }, []);

  return (
    <Form
      ref={formRef}
      action="/explore"
      role="search"
      data-navigates="true"
      onSubmit={() => {
        unfinished = { text: "", at: 0 };
        setOpen(false);
      }}
      className="relative w-full md:max-w-md"
    >
      <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
      <input
        ref={inputRef}
        type="search"
        name="q"
        value={value}
        maxLength={100}
        autoComplete="off"
        suppressHydrationWarning
        aria-label="Search Kakidoki"
        placeholder="Search Kakidoki"
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          setValue(event.target.value);
          unfinished = { text: event.target.value, at: Date.now() };
          setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") setOpen(false);
        }}
        className="w-full rounded-full border border-ink/10 bg-surface py-2 pl-9 pr-4 text-sm outline-none focus:border-accent"
      />
      {showSuggestions && (
        <section
          aria-label="Search suggestions"
          className="absolute left-0 right-0 top-full z-50 mt-2 max-h-[60vh] overflow-y-auto rounded-xl border border-ink/10 bg-surface py-2 shadow-xl"
        >
          {titles.length > 0 && (
            <div>
              <h2 className="px-4 py-2 text-xs font-semibold uppercase tracking-wide text-ink-faint">
                Stories
              </h2>
              <ul>
                {titles.map(({ id, title, also_known_as }) => (
                  <li key={id}>
                    <button
                      type="button"
                      onClick={() => {
                        setValue(title);
                        setOpen(false);
                        window.setTimeout(
                          () => formRef.current?.requestSubmit(),
                          0
                        );
                      }}
                      className="w-full px-4 py-2 text-left text-sm hover:bg-ink/5"
                    >
                      {title}
                      {also_known_as && (
                        <span className="block truncate text-xs text-ink-muted">
                          {also_known_as}
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {users.length > 0 && (
            <div className={titles.length > 0 ? "mt-2 border-t border-ink/10 pt-2" : ""}>
              <h2 className="px-4 py-2 text-xs font-semibold uppercase tracking-wide text-ink-faint">
                Readers
              </h2>
              <ul>
                {users.map((user) => (
                  <li key={user.username}>
                    <Link
                      href={`/profile/${encodeURIComponent(user.username)}`}
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-3 px-4 py-2 hover:bg-ink/5"
                    >
                      <Avatar
                        name={user.display_name || user.username}
                        url={user.avatar_url}
                        className="h-8 w-8"
                      />
                      <span className="min-w-0">
                        <span className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-semibold">
                            {user.display_name || user.username}
                          </span>
                          <Badges username={user.username} badges={user.badges} />
                        </span>
                        <span className="block truncate text-xs text-ink-muted">
                          @{user.username}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
      <button type="submit" className="sr-only">
        Search
      </button>
    </Form>
  );
}
