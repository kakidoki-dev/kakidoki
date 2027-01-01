import { NextResponse } from "next/server";
import { searchStories } from "../../../lib/search";
import { createClient } from "../../../lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = (searchParams.get("q") ?? "").trim().slice(0, 100);

  if (query.length < 2) return NextResponse.json([]);

  try {
    const stories = await searchStories(await createClient(), query, 8);

    // Pages opened before the last release still expect only the titles.
    return NextResponse.json(
      searchParams.get("full") === "1"
        ? stories
        : [...new Set(stories.map((story) => story.title))]
    );
  } catch (error) {
    console.error("Search suggestions failed:", error);
    return NextResponse.json([]);
  }
}
