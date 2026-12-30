import ReviewSection from "../../../components/review-section";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "../../../lib/supabase/server";
import SiteHeader from "../../../components/site-header";
import ReadingLogSection from "../../../components/reading-log-section";


type MediaPageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ editReview?: string }>;
};

function cleanSynopsis(value: string | null) {
  if (!value) return "";

  let text = value
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<br\s*\/?>|<\/p>|<\/div>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/\[([^\]]+)\]\((?:https?:\/\/|www\.)[^)]+\)/gi, "$1")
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

export default async function MediaPage({
  params,
  searchParams,
}: MediaPageProps) {
  const { slug } = await params;
  const { editReview } = await searchParams;
  const supabase = await createClient();

  const { data: media, error } = await supabase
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
      external_id
    `)
    .eq("slug", slug)
    .maybeSingle();

  if (error || !media) {
    notFound();
  }

  const mediaType = media.media_type.replace("_", " ");

  return (
    <main className="min-h-screen bg-[#141414] text-white">
      <SiteHeader />

      <div className="mx-auto max-w-6xl px-6 py-10">
        <Link
          href="/explore"
          className="text-sm text-[#e6a23c] hover:underline"
        >
          ← Back to Explore
        </Link>

        <section className="mt-8 grid gap-10 md:grid-cols-[280px_1fr]">
          <div className="overflow-hidden rounded-xl bg-[#242424]">
            {media.cover_url ? (
              <img
                src={media.cover_url}
                alt={`${media.title} cover`}
                className="w-full object-cover"
              />
            ) : (
              <div className="flex aspect-[2/3] items-center justify-center text-gray-500">
                No cover available
              </div>
            )}
          </div>

          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-[#e6a23c]">
              {mediaType}
            </p>

            <h1 className="mt-3 text-4xl font-bold">{media.title}</h1>

            {media.alternative_titles.length > 0 && (
              <p className="mt-3 text-sm text-gray-500">
                Also known as: {media.alternative_titles.join(", ")}
              </p>
            )}

            <div className="mt-6 flex flex-wrap gap-2">
              {media.status && (
                <span className="rounded-full bg-white/10 px-3 py-1 text-sm capitalize">
                  {media.status}
                </span>
              )}

              {media.release_year && (
                <span className="rounded-full bg-white/10 px-3 py-1 text-sm">
                  {media.release_year}
                </span>
              )}

              <span className="rounded-full bg-white/10 px-3 py-1 text-sm capitalize">
                {media.content_rating === "adult"
                  ? "18+"
                  : media.content_rating}
              </span>
            </div>

            <div className="mt-10 border-t border-white/10 pt-6">
              <h2 className="text-xl font-semibold">Synopsis</h2>

              <p className="mt-4 whitespace-pre-line leading-7 text-gray-400">
                {cleanSynopsis(media.description) ||
                  "No clean synopsis is available yet."}
              </p>
            </div>

            {media.external_source === "mangaupdates" && media.external_id && (
              <p className="mt-4 text-xs text-gray-500">
                Catalog details from{" "}
                <a
                  href={`https://www.mangaupdates.com/series/${media.external_id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#e6a23c] hover:underline"
                >
                  MangaUpdates
                </a>
                .
              </p>
            )}

          </div>
        </section>
        <ReadingLogSection mediaId={media.id} slug={media.slug} />
      </div>
      <ReviewSection
        mediaId={media.id}
        slug={media.slug}
        openEdit={editReview === "true"}
      />
    </main>
  );
}
