export type CommentSort = "newest" | "top";
export const COMMENTS_PER_PAGE = 100;

export function commentSort(value: unknown): CommentSort {
  return value === "top" ? "top" : "newest";
}

export function commentPage(value: unknown): number {
  if (typeof value !== "string" || !/^\d+$/.test(value)) return 1;
  const page = Number(value);
  return Number.isSafeInteger(page) ? Math.max(1, Math.min(1000, page)) : 1;
}

export function discussionHref(slug: string, sort: CommentSort, page = 1) {
  const params = new URLSearchParams({ commentSort: sort, commentPage: String(page) });
  return `/media/${encodeURIComponent(slug)}?${params}#discussion`;
}

export function optimisticUpvote(
  current: { upvoted: boolean; count: number },
  next: boolean
) {
  return current.upvoted === next
    ? current
    : { upvoted: next, count: Math.max(0, current.count + (next ? 1 : -1)) };
}
