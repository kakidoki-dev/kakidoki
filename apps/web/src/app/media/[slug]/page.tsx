import ReviewSection from "../../../components/review-section";
import type { Metadata } from "next";
import { cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { needsDetails, scheduleDetails } from "../../../lib/catalog/mangaupdates";
import { createClient } from "../../../lib/supabase/server";
import SiteHeader from "../../../components/site-header";
import ReadingLogSection from "../../../components/reading-log-section";
import AddToList from "../../../components/add-to-list";
import CountView from "../../../components/count-view";
import StoryStats from "../../../components/story-stats";
import MediaTags from "../../../components/media-tags";
import ChapterDiscussion from "../../../components/chapter-discussion";
import { commentPage, commentSort } from "../../../lib/comment-upvotes";


type MediaPageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{
    editReview?: string;
    error?: string;
    library?: string;
    review?: string;
    tags?: string;
    commentSort?: string;
    commentPage?: string;
  }>;
};

type Message = { ok: boolean; text: string };

const reviewMessages: Record<string, Message> = {
  success: { ok: true, text: "Your review was saved." },
  deleted: { ok: true, text: "Your review was deleted." },
};

const libraryMessages: Record<string, Message> = {
  saved: { ok: true, text: "Your library was updated." },
  removed: { ok: true, text: "Removed from your library." },
  listed: { ok: true, text: "Added to your list." },
  invalid: {
    ok: false,
    text: "Check your reading progress. The current chapter can’t be higher than the total.",
  },
  error: { ok: false, text: "Unable to update your library. Please try again." },
};

function cleanSynopsis(value: string | null) {
  if (!value) return "";

  let text = value
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<br\s*\/?>|<\/p>|<\/div>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/\[([^\]]+)\]\((?:https?:\/\/|www\.|\/)[^)]+\)/gi, "$1")
    .replace(/https?:\/\/\S+|www\.\S+/gi, "")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">");

  // Remove source formatting while keeping the words inside it.
  text = text
    .replace(/\*\*|__|~~|`/g, "")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/_([^_]+)_/g, "$1");

  // These labels usually start catalog notes rather than the story synopsis.
  text = text.replace(
    /(?:^|\s)(?:original webtoon|official translations|physical editions|warning|nominated for|won the award|won the prize|awards?|the scanlated episode|vol(?:ume)?\s+\d+\s+includes)\s*:[\s\S]*$/i,
    ""
  );

  return text
    .replace(/[ \t]+/g, " ")
    .replace(/[ \t]*\n[ \t]*/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// Shared by the page and its metadata, so the title is only loaded once.
const getMedia = cache(async (slug: string) => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("media")
    .select(`
      id,
      title,
      alternative_titles,
      slug,
      description,
      media_type,
      status,
      content_rating,
      cover_url,
      release_year,
      external_source,
      external_id,
      created_at,
      updated_at
    `)
    .eq("slug", slug)
    .maybeSingle();

  return data;
});

export async function generateMetadata({
  params,
}: MediaPageProps): Promise<Metadata> {
  const media = await getMedia((await params).slug);
  if (!media) return { title: "Story not found" };

  const description =
    cleanSynopsis(media.description).slice(0, 160) ||
    `Track and review ${media.title} on KakiDoki.`;

  return {
    title: media.title,
    description,
    openGraph: {
      title: media.title,
      description,
      images: media.cover_url ? [media.cover_url] : [],
    },
  };
}

export default async function MediaPage({
  params,
  searchParams,
}: MediaPageProps) {
  const { slug } = await params;
  const { editReview, error: actionError, library, review, tags, commentSort: sort, commentPage: page } =
    await searchParams;
  const message: Message | undefined = actionError
    ? { ok: false, text: actionError }
    : tags === "saved"
      ? { ok: true, text: "Your tags were saved." }
      : (reviewMessages[review ?? ""] ?? libraryMessages[library ?? ""]);
  const media = await getMedia(slug);

  if (!media) {
    notFound();
  }

  if (media.external_source === "mangaupdates" && needsDetails(media)) {
    scheduleDetails([media.external_id]);
  }

  const mediaType = media.media_type.replace("_", " ");

  return (
    <main className="min-h-screen bg-canvas text-ink">
      <SiteHeader />
      <CountView mediaId={media.id} />

      <div className="mx-auto max-w-6xl px-6 py-10">
        <Link
          href="/explore"
          className="text-sm text-accent-ink hover:underline"
        >
          ← Back to Explore
        </Link>

        {message && (
          <p
            role="status"
            className={`mt-6 rounded-lg p-3 text-sm ${
              message.ok
                ? "bg-green-500/10 text-success"
                : "bg-red-500/10 text-danger"
            }`}
          >
            {message.text}
          </p>
        )}

        <section className="mt-8 grid gap-6 md:grid-cols-[280px_1fr] md:gap-10">
          <div className="mx-auto w-48 self-start overflow-hidden rounded-xl bg-raised md:w-auto">
            {media.cover_url ? (
              <img
                src={media.cover_url}
                alt={`${media.title} cover`}
                className="w-full object-cover"
              />
            ) : (
              <div className="flex aspect-[2/3] items-center justify-center text-ink-faint">
                No cover available
              </div>
            )}
          </div>

          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-accent-ink">
              {mediaType}
            </p>

            <h1 className="mt-3 break-words text-3xl font-bold sm:text-4xl">{media.title}</h1>

            {media.alternative_titles.length > 0 && (
              <p className="mt-3 line-clamp-3 text-sm text-ink-faint md:line-clamp-none">
                Also known as: {media.alternative_titles.join(", ")}
              </p>
            )}

            <div className="mt-6 flex flex-wrap gap-2">
              {media.status && (
                <span className="rounded-full bg-ink/10 px-3 py-1 text-sm capitalize">
                  {media.status}
                </span>
              )}

              {media.release_year && (
                <span className="rounded-full bg-ink/10 px-3 py-1 text-sm">
                  {media.release_year}
                </span>
              )}

              <span className="rounded-full bg-ink/10 px-3 py-1 text-sm capitalize">
                {media.content_rating === "adult"
                  ? "18+"
                  : media.content_rating}
              </span>
            </div>

            <StoryStats mediaId={media.id} slug={media.slug} />

            <div className="mt-10 border-t border-ink/10 pt-6">
              <h2 className="text-xl font-semibold">Synopsis</h2>

              <p className="mt-4 whitespace-pre-line leading-7 text-ink-muted">
                {cleanSynopsis(media.description) ||
                  "No clean synopsis is available yet."}
              </p>
            </div>

            {media.external_source === "mangaupdates" && media.external_id && (
              <p className="mt-4 text-xs text-ink-faint">
                Catalog details from{" "}
                <a
                  href={`https://www.mangaupdates.com/series/${media.external_id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-accent-ink hover:underline"
                >
                  MangaUpdates
                </a>
                .
              </p>
            )}

          </div>
        </section>
        <MediaTags mediaId={media.id} slug={media.slug} />
        <ReadingLogSection mediaId={media.id} slug={media.slug} />
        <AddToList mediaId={media.id} slug={media.slug} />
        <ChapterDiscussion mediaId={media.id} slug={media.slug} sort={commentSort(sort)} page={commentPage(page)} />
        <ReviewSection
          mediaId={media.id}
          slug={media.slug}
          openEdit={editReview === "true"}
        />
      </div>
    </main>
  );
}
