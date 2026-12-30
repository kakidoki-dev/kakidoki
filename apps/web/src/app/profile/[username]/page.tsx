
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "../../../lib/supabase/server";

type PublicProfilePageProps = {
  params: Promise<{
    username: string;
  }>;
};

export default async function PublicProfilePage({
  params,
}: PublicProfilePageProps) {
  const { username } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Retrieve only public profile information.
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, username, display_name, bio, avatar_url")
    .eq("username", username)
    .maybeSingle();

  if (!profile) {
    notFound();
  }

  const isOwnProfile = user?.id === profile.id;

  // Individual reviews remain restricted to authenticated users.
  let reviews: {
    id: string;
    media_id: string;
    rating: number;
    review_text: string | null;
    created_at: string;
  }[] = [];

  let mediaMap = new Map<
    string,
    {
      title: string;
      slug: string;
      cover_url: string | null;
      media_type: string;
    }
  >();

  if (user) {
    const { data: reviewData } = await supabase
      .from("reviews")
      .select("id, media_id, rating, review_text, created_at")
      .eq("user_id", profile.id)
      .order("created_at", { ascending: false });

    reviews = reviewData ?? [];

    const mediaIds = [
      ...new Set(reviews.map((review) => review.media_id)),
    ];

    if (mediaIds.length > 0) {
      const { data: mediaData } = await supabase
        .from("media")
        .select("id, title, slug, cover_url, media_type")
        .in("id", mediaIds);

      mediaMap = new Map(
        (mediaData ?? []).map((media) => [
          media.id,
          {
            title: media.title,
            slug: media.slug,
            cover_url: media.cover_url,
            media_type: media.media_type,
          },
        ])
      );
    }
  }

  const displayName = profile.display_name || profile.username;

  const averageRating =
    reviews.length > 0
      ? reviews.reduce(
          (total, review) => total + Number(review.rating),
          0
        ) / reviews.length
      : 0;

  return (
    <main className="min-h-screen bg-[#141414] p-6 text-white sm:p-8">
      <div className="mx-auto max-w-3xl">
        <Link
          href="/explore"
          className="text-[#e6a23c] transition hover:text-[#f0b34f]"
        >
          ← Back to Explore
        </Link>

        {/* Public Profile Information */}
        <section className="mt-10 rounded-xl border border-white/10 bg-[#1c1c1c] p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-5">
            {profile.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={`${displayName}'s profile picture`}
                className="h-24 w-24 rounded-full border border-white/10 object-cover"
              />
            ) : (
              <div className="flex h-24 w-24 items-center justify-center rounded-full bg-[#e6a23c] text-3xl font-bold text-black">
                {displayName[0].toUpperCase()}
              </div>
            )}

            <div className="min-w-0">
              <h1 className="break-words text-3xl font-bold">
                {displayName}
              </h1>

              <p className="mt-1 text-gray-400">
                @{profile.username}
              </p>
            </div>
          </div>

          <div className="mt-8 border-t border-white/10 pt-6">
            <h2 className="font-semibold">About Me</h2>

            <p className="mt-3 whitespace-pre-wrap text-gray-400">
              {profile.bio || "This reader hasn't written a bio yet."}
            </p>
          </div>

          {isOwnProfile && (
            <div className="mt-6">
              <Link
                href="/profile/edit"
                className="inline-block rounded-lg bg-[#e6a23c] px-5 py-2 font-semibold text-black transition hover:bg-[#f0b34f]"
              >
                Edit Profile
              </Link>
            </div>
          )}
        </section>

        {/* Review Statistics and Reviews */}
        <section className="mt-8 space-y-5">
          <h2 className="text-2xl font-bold">Reviews</h2>

          {!user ? (
            <div className="rounded-xl border border-white/10 bg-[#1c1c1c] p-6">
              <p className="text-sm text-gray-400">
                Log in to view this reader's community reviews and ratings.
              </p>

              <Link
                href={`/login?next=${encodeURIComponent(`/profile/${profile.username}`)}`}
                className="mt-4 inline-block rounded-lg bg-[#e6a23c] px-5 py-2 font-semibold text-black"
              >
                Log in
              </Link>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap gap-8 rounded-xl border border-white/10 bg-[#1c1c1c] p-5">
                <div>
                  <p className="text-2xl font-bold text-[#e6a23c]">
                    {reviews.length}
                  </p>
                  <p className="text-sm text-gray-400">
                    Total Reviews
                  </p>
                </div>

                <div>
                  <p className="text-2xl font-bold text-[#e6a23c]">
                    {reviews.length > 0
                      ? averageRating.toFixed(2)
                      : "—"}
                  </p>
                  <p className="text-sm text-gray-400">
                    Average Rating Given
                  </p>
                </div>
              </div>

              {reviews.length > 0 ? (
                reviews.map((review) => {
                  const media = mediaMap.get(review.media_id);

                  return (
                    <article
                      key={review.id}
                      className="rounded-xl border border-white/10 bg-[#1c1c1c] p-5"
                    >
                      <div className="flex gap-4">
                        {media?.cover_url && (
                          <img
                            src={media.cover_url}
                            alt={`${media.title} cover`}
                            className="h-24 w-16 shrink-0 rounded-lg object-cover"
                          />
                        )}

                        <div className="min-w-0 flex-1">
                          {media ? (
                            <Link
                              href={`/media/${media.slug}`}
                              className="font-semibold text-white transition hover:text-[#e6a23c]"
                            >
                              {media.title}
                            </Link>
                          ) : (
                            <p className="font-semibold text-white">
                              Story unavailable
                            </p>
                          )}

                          {media && (
                            <p className="mt-1 text-xs text-gray-500">
                              {media.media_type}
                            </p>
                          )}

                          <p className="mt-2 font-semibold text-[#e6a23c]">
                            ★ {Number(review.rating).toFixed(1)} / 5
                          </p>

                          <p className="mt-1 text-xs text-gray-500">
                            {new Date(
                              review.created_at
                            ).toLocaleDateString()}
                          </p>
                        </div>
                      </div>

                      {review.review_text && (
                        <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-gray-300">
                          {review.review_text}
                        </p>
                      )}
                    </article>
                  );
                })
              ) : (
                <div className="rounded-xl border border-white/10 bg-[#1c1c1c] p-6">
                  <p className="text-sm text-gray-400">
                    This reader hasn't written any reviews yet.
                  </p>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </main>
  );
}
