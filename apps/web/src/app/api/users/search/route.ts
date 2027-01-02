import { NextResponse } from "next/server";
import { getMemberBadges } from "../../../../lib/member-badges";
import { searchReaders } from "../../../../lib/search";
import { createClient } from "../../../../lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = (searchParams.get("q") ?? "").trim().slice(0, 100);

  if (query.replace(/^@/, "").length < 2) {
    return NextResponse.json({ users: [] });
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Sign in to search users." }, { status: 401 });
  }

  try {
    const [readers, badges] = await Promise.all([
      searchReaders(supabase, query, 11),
      getMemberBadges(),
    ]);

    return NextResponse.json({
      users: readers
        .filter((reader) => reader.id !== user.id)
        .slice(0, 10)
        .map(({ username, display_name, avatar_url }) => ({
          username,
          display_name,
          avatar_url,
          badges: badges.get(username),
        })),
    });
  } catch (error) {
    console.error("User search failed:", error);
    return NextResponse.json(
      { error: "Unable to search users right now." },
      { status: 500 }
    );
  }
}
