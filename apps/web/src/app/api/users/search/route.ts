import { NextResponse } from "next/server";
import { createClient } from "../../../../lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawQuery = (searchParams.get("q") ?? "").trim();
  const query = rawQuery.startsWith("@") ? rawQuery.slice(1) : rawQuery;

  if (query.length < 2) return NextResponse.json({ users: [] });
  if (query.length > 24 || !/^[a-zA-Z0-9_]+$/.test(query)) {
    return NextResponse.json(
      { error: "Search with letters, numbers, and underscores only." },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Sign in to search users." }, { status: 401 });
  }

  const escapedQuery = query.replace(/[\\%_]/g, "\\$&");
  const { data, error } = await supabase
    .from("profiles")
    .select("username, display_name, avatar_url")
    .neq("id", user.id)
    .ilike("username", `%${escapedQuery}%`)
    .order("username", { ascending: true })
    .limit(10);

  if (error) {
    console.error("User search failed:", error.message);
    return NextResponse.json(
      { error: "Unable to search users right now." },
      { status: 500 }
    );
  }

  return NextResponse.json({ users: data ?? [] });
}
