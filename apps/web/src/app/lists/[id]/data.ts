import { cache } from "react";
import type { ListCardData } from "../../../components/list-card";
import { createClient } from "../../../lib/supabase/server";
import { isUuid } from "../../../lib/uuid";

export type ListStory = {
  id: string;
  title: string;
  slug: string;
  cover_url: string | null;
  release_year: number | null;
};

export const getList = cache(async (id: string) => {
  if (!isUuid(id)) return null;

  const supabase = await createClient();
  const [{ data: cards, error }, { data: items }] = await Promise.all([
    supabase.rpc("list_cards", { p_list_id: id }),
    supabase
      .from("reader_list_items")
      .select("position, media(id, title, slug, cover_url, release_year)")
      .eq("list_id", id)
      .order("position", { ascending: true }),
  ]);
  if (error) console.error("Could not load a list:", error.message);

  const list = (cards as ListCardData[] | null)?.[0];
  if (!list) return null;

  return {
    list,
    stories: (items ?? [])
      .map((item) => item.media as unknown as ListStory | null)
      .filter((story) => story !== null),
  };
});
