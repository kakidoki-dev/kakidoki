"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type {
  CatalogPageResult,
  CatalogShelfItem,
} from "../lib/catalog/mangaupdates";

type Props = {
  type: string;
  query: string;
  initialItems: CatalogShelfItem[];
  initialHasMore: boolean;
};

export default function InfiniteCatalogGrid({
  type,
  query,
  initialItems,
  initialHasMore,
}: Props) {
  const [items, setItems] = useState(initialItems);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [nextPage, setNextPage] = useState(2);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const loadingRef = useRef(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const loadMore = useCallback(async () => {
    if (loadingRef.current || !hasMore) return;

    loadingRef.current = true;
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        type,
        page: String(nextPage),
      });

      if (query) params.set("q", query);

      const response = await fetch(`/api/catalog?${params.toString()}`);
      const result = (await response.json()) as CatalogPageResult & {
        error?: string;
      };

      if (!response.ok) {
        throw new Error(result.error ?? "Could not load more stories.");
      }

      if (!Array.isArray(result.items) || typeof result.hasMore !== "boolean") {
        throw new Error("The catalog response was invalid.");
      }

      setItems((current) => {
        const existingIds = new Set(current.map((item) => item.id));
        const newItems = result.items.filter((item) => {
          if (existingIds.has(item.id)) return false;
          existingIds.add(item.id);
          return true;
        });

        return [...current, ...newItems];
      });

      setHasMore(result.hasMore);
      setNextPage((page) => page + 1);
    } catch {
      setError("Could not load more stories. Try again.");
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  }, [hasMore, nextPage, query, type]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !hasMore || error) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          void loadMore();
        }
      },
      { rootMargin: "500px" }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [error, hasMore, loadMore]);

  return (
    <>
      {items.length > 0 ? (
        <div className="mt-6 grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {items.map((item) => (
            <Link
              key={item.id}
              href={`/media/${item.slug}`}
              className="group min-w-0"
            >
              <div className="relative aspect-[2/3] overflow-hidden rounded-lg bg-[#242424]">
                {item.cover_url ? (
                  <img
                    src={item.cover_url}
                    alt={`${item.title} cover`}
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center p-4 text-center text-sm text-gray-500">
                    No cover available
                  </div>
                )}
                {item.content_rating === "adult" && (
                  <span className="absolute right-2 top-2 rounded bg-red-700 px-2 py-1 text-xs font-bold text-white">
                    18+
                  </span>
                )}
              </div>

              <h3 className="mt-3 line-clamp-2 font-semibold group-hover:text-[#e6a23c]">
                {item.title}
              </h3>

              <p className="mt-1 text-xs capitalize text-gray-500">
                {item.media_type.replace("_", " ")}
                {item.release_year ? ` · ${item.release_year}` : ""}
              </p>
            </Link>
          ))}
        </div>
      ) : (
        <p className="mt-8 text-gray-500">No stories found.</p>
      )}

      {hasMore && (
        <div ref={sentinelRef} className="flex min-h-20 justify-center py-6">
          {loading && (
            <p className="text-sm text-gray-400">Loading more stories…</p>
          )}
        </div>
      )}

      {error && (
        <div className="mt-4 flex flex-col items-center gap-3">
          <p className="text-sm text-red-400">{error}</p>
          <button
            type="button"
            onClick={() => void loadMore()}
            className="rounded-lg border border-white/20 px-5 py-2 text-sm hover:bg-white/10"
          >
            Try again
          </button>
        </div>
      )}

      {!hasMore && items.length > 0 && (
        <p className="py-8 text-center text-sm text-gray-500">
          You’ve reached the end of this category.
        </p>
      )}
    </>
  );
}
