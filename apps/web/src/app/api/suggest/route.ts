import { NextResponse } from "next/server";
import { createClient } from "../../../lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = (searchParams.get("q") ?? "")
    .trim()
    .slice(0, 100);

  if (query.length < 2) return NextResponse.json([]);

  // Row level security already hides 18+ titles from readers who opted out.
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("media")
    .select("id, title, cover_url")
    .ilike("title", `%${query.replace(/[\\%_]/g, "\\$&")}%`)
    .order("title", { ascending: true })
    .limit(8);

  if (error) {
    console.error("Search suggestions failed:", error.message);
    return NextResponse.json([]);
  }

  // The story picker needs the whole match; the search box only its title.
  if (searchParams.get("full") === "1") return NextResponse.json(data);

  return NextResponse.json([...new Set(data.map((row) => row.title))]);
}
