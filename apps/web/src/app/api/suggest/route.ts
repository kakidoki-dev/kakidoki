import { NextResponse } from "next/server";
import { searchStories } from "../../../lib/search";
import { createClient } from "../../../lib/supabase/server";

export const dynamic = "force-dynamic";

type OwnReview = {
  media_id: string;
  rating: number;
  review_text: string | null;
  read_before: boolean;
  read_on: string | null;
  contains_spoilers: boolean;
  spoiler_locked: boolean;
  spoiler_pending_review: boolean;
};

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = (searchParams.get("q") ?? "").trim().slice(0, 100);

  if (query.length < 2) return NextResponse.json([]);

  try {
    const supabase = await createClient();
    const stories = await searchStories(supabase, query, 8);

    if (searchParams.get("full") === "1") {
      if (stories.length === 0) return NextResponse.json([]);

      const storyIds = stories.map((story) => story.id);
      const { data: media, error: mediaError } = await supabase
        .from("media")
        .select("id, release_year, average_rating")
        .in("id", storyIds);

      if (mediaError) {
        throw new Error(`Could not load story sort details: ${mediaError.message}`);
      }

      const { data: userData, error: userError } =
        await supabase.auth.getUser();
      if (userError && userError.name !== "AuthSessionMissingError") {
        throw new Error(`Could not load the current user: ${userError.message}`);
      }
      const user = userError ? null : userData.user;

      const reviewsResult = user
        ? await supabase
            .from("reviews")
            .select("media_id, rating")
            .eq("user_id", user.id)
            .in("media_id", storyIds)
        : { data: [], error: null };
      if (reviewsResult.error) {
        throw new Error(`Could not load story ratings: ${reviewsResult.error.message}`);
      }

      const mediaById = new Map((media ?? []).map((item) => [item.id, item]));
      const ratingById = new Map(
        (reviewsResult.data ?? []).map((review) => [review.media_id, review.rating])
      );

      return NextResponse.json(
        stories.map((story) => {
          const details = mediaById.get(story.id);
          return {
            ...story,
            release_year: details?.release_year ?? null,
            average_rating: Number(details?.average_rating ?? 0),
            owner_rating: ratingById.get(story.id) ?? null,
          };
        }),
        { headers: { "Cache-Control": "private, no-store" } }
      );
    }

    // Pages opened before the last release still expect only the titles.
    if (searchParams.get("full") === "2") {
      if (stories.length === 0) return NextResponse.json([]);

      const { data: media, error } = await supabase
        .from("media")
        .select("id, slug")
        .in(
          "id",
          stories.map((story) => story.id)
        );

      if (error) throw new Error(`Could not load title links: ${error.message}`);

      const { data: userData, error: userError } =
        await supabase.auth.getUser();
      if (
        userError &&
        userError.name !== "AuthSessionMissingError"
      ) {
        throw new Error(`Could not load the current user: ${userError.message}`);
      }
      const user = userError ? null : userData.user;

      const mediaIds = stories.map((story) => story.id);
      const [likesResult, tagsResult] = user
        ? await Promise.all([
            supabase
              .from("media_likes")
              .select("media_id")
              .eq("user_id", user.id)
              .in("media_id", mediaIds),
            supabase
              .from("media_tag_votes")
              .select("media_id, tag")
              .eq("user_id", user.id)
              .in("media_id", mediaIds),
          ])
        : [
            { data: [], error: null },
            { data: [], error: null },
          ];

      if (likesResult.error) {
        throw new Error(`Could not load liked titles: ${likesResult.error.message}`);
      }
      if (tagsResult.error) {
        throw new Error(`Could not load title tags: ${tagsResult.error.message}`);
      }
      let ownReviews: OwnReview[] = [];
      if (user) {
        const reviewsResult = await supabase
          .from("reviews")
          .select(
            "media_id, rating, review_text, read_before, contains_spoilers, read_on, spoiler_locked, spoiler_pending_review"
          )
          .eq("user_id", user.id)
          .in("media_id", mediaIds);

        if (
          reviewsResult.error?.code === "42703" &&
          /\b(read_before|read_on)\b/i.test(reviewsResult.error.message)
        ) {
          const legacyReviews = await supabase
            .from("reviews")
            .select(
              "media_id, rating, review_text, contains_spoilers, spoiler_locked, spoiler_pending_review"
            )
            .eq("user_id", user.id)
            .in("media_id", mediaIds);

          if (legacyReviews.error) {
            throw new Error(
              `Could not load existing ratings: ${legacyReviews.error.message}`
            );
          }

          console.warn(
            "Review date columns are missing; apply the review read dates migration."
          );
          ownReviews = (legacyReviews.data ?? []).map((review) => ({
            ...review,
            read_before: false,
            read_on: null,
          }));
        } else if (reviewsResult.error) {
          throw new Error(
            `Could not load existing ratings: ${reviewsResult.error.message}`
          );
        } else {
          ownReviews = reviewsResult.data ?? [];
        }
      }

      const slugs = new Map((media ?? []).map((item) => [item.id, item.slug]));
      const likedMedia = new Set(
        (likesResult.data ?? []).map((item) => item.media_id)
      );
      const tagsByMedia = new Map<string, string[]>();
      for (const { media_id, tag } of tagsResult.data ?? []) {
        const existingTags = tagsByMedia.get(media_id) ?? [];
        existingTags.push(tag);
        tagsByMedia.set(media_id, existingTags);
      }
      const reviewsByMedia = new Map(
        ownReviews.map((review) => [review.media_id, review])
      );

      return NextResponse.json(
        stories.flatMap((story) => {
          const slug = slugs.get(story.id);
          return slug
            ? [
                {
                  ...story,
                  slug,
                  liked: likedMedia.has(story.id),
                  tags: tagsByMedia.get(story.id) ?? [],
                  review: reviewsByMedia.get(story.id) ?? null,
                },
              ]
            : [];
        }),
        { headers: { "Cache-Control": "private, no-store" } }
      );
    }

    return NextResponse.json(
      searchParams.get("full") === "1"
        ? stories
        : [...new Set(stories.map((story) => story.title))]
    );
  } catch (error) {
    console.error("Search suggestions failed:", error);
    if (["1", "2"].includes(searchParams.get("full") ?? "")) {
      const errorMessage =
        process.env.NODE_ENV === "development" && error instanceof Error
          ? error.message
          : "Could not search titles.";
      return NextResponse.json(
        { error: errorMessage },
        {
          status: 500,
          headers: { "Cache-Control": "private, no-store" },
        }
      );
    }
    return NextResponse.json([]);
  }
}
