import Link from "next/link";
import type {
  HomeShelfList,
  HomeShelfStoryData,
} from "../lib/home-shelf-data";
import type { MediaStats } from "../lib/media-stats";
import HomeStoryActions from "./home-story-actions";

export type ShelfItem = {
  id: string;
  title: string;
  slug: string;
  media_type: string;
  cover_url: string | null;
  release_year: number | null;
  content_rating?: string;
  stats: MediaStats | null;
  actionData: HomeShelfStoryData;
};

export default function MediaShelf({
  title,
  href,
  items,
  lists,
  signedIn,
}: {
  title: string;
  href: string;
  items: ShelfItem[];
  lists: HomeShelfList[];
  signedIn: boolean;
}) {
  return (
    <section className="mx-auto max-w-[1680px] px-6 pb-8">
      <div className="mb-5 flex items-center justify-between">
        <h2 className="text-2xl font-bold">{title}</h2>
        <Link href={href} className="py-2 text-sm text-ink-muted hover:text-ink">
          View all →
        </Link>
      </div>

      {items.length > 0 ? (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {items.map((item) => (
            <article
              key={item.id}
              className="group relative w-36 shrink-0 sm:w-44"
            >
              <div className="relative aspect-[2/3]">
                <Link
                  href={`/media/${item.slug}`}
                  aria-label={`View ${item.title}`}
                  className="absolute inset-0 overflow-hidden rounded-lg bg-raised"
                >
                  {item.cover_url ? (
                    <img
                      loading="lazy"
                      decoding="async"
                      src={item.cover_url}
                      alt={`${item.title} cover`}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-sm text-ink-faint">
                      No cover
                    </div>
                  )}
                  {item.content_rating === "adult" && (
                    <span className="absolute right-2 top-2 rounded bg-red-700 px-2 py-1 text-xs font-bold text-white">
                      18+
                    </span>
                  )}
                  <span className="sr-only">{item.title} cover</span>
                </Link>
                <HomeStoryActions
                  story={item}
                  stats={item.stats}
                  data={item.actionData}
                  lists={lists}
                  signedIn={signedIn}
                />
              </div>

              <Link
                href={`/media/${item.slug}`}
                className="block"
              >
                <h3 className="mt-3 line-clamp-2 font-semibold group-hover:text-accent-ink">
                  {item.title}
                </h3>
                {item.release_year && (
                  <p className="mt-1 text-xs text-ink-faint">
                    {item.release_year}
                  </p>
                )}
              </Link>
            </article>
          ))}
        </div>
      ) : (
        <p className="text-sm text-ink-faint">
          Stories will appear here as the catalog fills.
        </p>
      )}
    </section>
  );
}
