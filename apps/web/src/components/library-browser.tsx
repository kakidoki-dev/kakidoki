
"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { updateReadingLogFromDashboard } from "../app/media/[slug]/actions";

export type LibraryLog = {
  id: string;
  status: string;
  current_chapter: number | string;
  total_chapters: number | string | null;
  updated_at: string;
  media:
    | {
        id: string;
        title: string;
        slug: string;
        cover_url: string | null;
        media_type: string;
      }
    | {
        id: string;
        title: string;
        slug: string;
        cover_url: string | null;
        media_type: string;
      }[]
    | null;
};

const statuses = [
  { value: "all", label: "All Stories" },
  { value: "reading", label: "Currently Reading" },
  { value: "completed", label: "Completed" },
  { value: "on_hold", label: "On Hold" },
  { value: "dropped", label: "Dropped" },
  { value: "plan_to_read", label: "Plan to Read" },
];

type Props = {
  logs: LibraryLog[];
};

export default function LibraryBrowser({ logs }: Props) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("recent");

  const filteredLogs = useMemo(() => {
    return logs
      .filter((log) => {
        const media = Array.isArray(log.media)
          ? log.media[0]
          : log.media;

        if (!media) return false;

        const matchesSearch = media.title
          .toLowerCase()
          .includes(search.toLowerCase());

        const matchesStatus =
          statusFilter === "all" ||
          log.status === statusFilter;

        return matchesSearch && matchesStatus;
      })
      .sort((a, b) => {
        const mediaA = Array.isArray(a.media)
          ? a.media[0]
          : a.media;

        const mediaB = Array.isArray(b.media)
          ? b.media[0]
          : b.media;

        if (!mediaA || !mediaB) return 0;

        if (sortBy === "title_asc") {
          return mediaA.title.localeCompare(mediaB.title);
        }

        if (sortBy === "title_desc") {
          return mediaB.title.localeCompare(mediaA.title);
        }

        return (
          new Date(b.updated_at).getTime() -
          new Date(a.updated_at).getTime()
        );
      });
  }, [logs, search, statusFilter, sortBy]);

  return (
    <div className="mt-8">
      {/* Search and Filters */}
      <div className="grid gap-3 md:grid-cols-[1fr_200px_200px]">
        <input
          type="text"
          placeholder="Search stories by title..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-lg border border-white/10 bg-[#1c1c1c] px-4 py-3 text-sm text-white outline-none focus:border-[#e6a23c]"
        />

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-white/10 bg-[#1c1c1c] px-4 py-3 text-sm text-white outline-none focus:border-[#e6a23c]"
        >
          {statuses.map((status) => (
            <option key={status.value} value={status.value}>
              {status.label}
            </option>
          ))}
        </select>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="rounded-lg border border-white/10 bg-[#1c1c1c] px-4 py-3 text-sm text-white outline-none focus:border-[#e6a23c]"
        >
          <option value="recent">Recently Updated</option>
          <option value="title_asc">Title: A–Z</option>
          <option value="title_desc">Title: Z–A</option>
        </select>
      </div>

      {/* Results Count */}
      <div className="mt-5 flex items-center justify-between">
        <h3 className="text-lg font-semibold">Your Stories</h3>
        <span className="text-sm text-gray-500">
          {filteredLogs.length} stories
        </span>
      </div>

      {/* Story Cards */}
      {filteredLogs.length === 0 ? (
        <div className="mt-5 rounded-xl border border-dashed border-white/10 p-10 text-center">
          <p className="text-gray-400">
            No stories found.
          </p>
          <p className="mt-2 text-sm text-gray-500">
            Try another search or change your filters.
          </p>
        </div>
      ) : (
        <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredLogs.map((log) => {
            const media = Array.isArray(log.media)
              ? log.media[0]
              : log.media;

            if (!media) return null;

            const current = Number(log.current_chapter);

            const total =
              log.total_chapters === null
                ? null
                : Number(log.total_chapters);

            const progress =
              total !== null && total > 0
                ? Math.min(
                    100,
                    Math.max(0, Math.round((current / total) * 100))
                  )
                : null;

            const statusLabel =
              statuses.find((status) => status.value === log.status)
                ?.label ?? log.status;

            return (
              <article
                key={log.id}
                className="overflow-hidden rounded-xl border border-white/10 bg-[#1c1c1c] transition hover:border-[#e6a23c]/50"
              >
                <Link
                  href={`/media/${media.slug}`}
                  className="block"
                >
                  <div className="flex gap-4 p-4">
                    <div className="h-36 w-24 shrink-0 overflow-hidden rounded-lg bg-[#242424]">
                      {media.cover_url ? (
                        <img
                          src={media.cover_url}
                          alt={`${media.title} cover`}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-xs text-gray-500">
                          No Cover
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <h4 className="line-clamp-2 font-semibold hover:text-[#e6a23c]">
                        {media.title}
                      </h4>

                      <p className="mt-2 text-xs capitalize text-gray-500">
                        {media.media_type.replaceAll("_", " ")}
                      </p>

                      <span className="mt-3 inline-block rounded-full bg-white/10 px-2 py-1 text-xs text-gray-300">
                        {statusLabel}
                      </span>

                      <p className="mt-4 text-sm text-gray-400">
                        Chapter {current}
                        {total !== null ? ` / ${total}` : ""}
                      </p>

                      {progress !== null ? (
                        <div className="mt-3">
                          <div className="h-2 overflow-hidden rounded-full bg-white/10">
                            <div
                              className="h-full rounded-full bg-[#e6a23c]"
                              style={{ width: `${progress}%` }}
                            />
                          </div>

                          <p className="mt-2 text-xs text-gray-500">
                            {progress}% completed
                          </p>
                        </div>
                      ) : (
                        <p className="mt-3 text-xs text-gray-500">
                          Total chapters unknown
                        </p>
                      )}
                    </div>
                  </div>
                </Link>

                
<div className="border-t border-white/10 p-4">
  <div className="flex items-center justify-between">
    <Link
      href={`/media/${media.slug}`}
      className="text-sm font-semibold text-[#e6a23c] hover:underline"
    >
      View Story →
    </Link>
  </div>

  <details className="group mt-4">
    <summary className="cursor-pointer list-none rounded-lg border border-white/10 px-4 py-2 text-center text-sm font-semibold text-gray-300 transition hover:bg-white/5">
      Quick Update
      <span className="ml-2 text-[#e6a23c]">
        +
      </span>
    </summary>

    <form
      action={updateReadingLogFromDashboard}
      className="mt-4 space-y-3"
    >
      <input
        type="hidden"
        name="mediaId"
        value={media.id}
      />

      <div>
        <label className="mb-2 block text-xs text-gray-400">
          Reading Status
        </label>

        <select
          name="status"
          defaultValue={log.status}
          className="w-full rounded-lg border border-white/10 bg-[#242424] px-3 py-2 text-sm text-white"
        >
          <option value="reading">Currently Reading</option>
          <option value="completed">Completed</option>
          <option value="on_hold">On Hold</option>
          <option value="dropped">Dropped</option>
          <option value="plan_to_read">Plan to Read</option>
        </select>
      </div>

      <div>
        <label className="mb-2 block text-xs text-gray-400">
          Current Chapter
        </label>

        <input
          type="number"
          name="currentChapter"
          min="0"
          step="1"
          defaultValue={current}
          required
          className="w-full rounded-lg border border-white/10 bg-[#242424] px-3 py-2 text-sm text-white"
        />
      </div>

      <div>
        <label className="mb-2 block text-xs text-gray-400">
          Total Chapters
        </label>

        <input
          type="number"
          name="totalChapters"
          min="0"
          step="1"
          defaultValue={total ?? ""}
          placeholder="Unknown"
          className="w-full rounded-lg border border-white/10 bg-[#242424] px-3 py-2 text-sm text-white"
        />
      </div>

      <button
        type="submit"
        className="w-full rounded-lg bg-[#e6a23c] px-4 py-2 text-sm font-semibold text-black transition hover:bg-[#f0b34f]"
      >
        Save Changes
      </button>
    </form>
  </details>
</div>

              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
