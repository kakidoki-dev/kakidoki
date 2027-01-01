import type { createClient } from "./supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;

export type FoundStory = {
  id: string;
  title: string;
  cover_url: string | null;
  // The other title that matched, when the main one did not.
  also_known_as: string | null;
};

export type FoundReader = {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
};

// Row level security already hides 18+ titles from readers who opted out.
export async function searchStories(
  supabase: Client,
  query: string,
  limit: number
): Promise<FoundStory[]> {
  const { data, error } = await supabase.rpc("search_media", {
    p_query: query,
    p_limit: limit,
  });

  if (error) throw new Error(`Story search failed: ${error.message}`);
  return (data ?? []) as FoundStory[];
}

export async function searchReaders(
  supabase: Client,
  query: string,
  limit: number
): Promise<FoundReader[]> {
  const { data, error } = await supabase.rpc("search_readers", {
    p_query: query.replace(/^@/, ""),
    p_limit: limit,
  });

  if (error) throw new Error(`Reader search failed: ${error.message}`);
  return (data ?? []) as FoundReader[];
}
