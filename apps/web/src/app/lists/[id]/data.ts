import { cache } from "react";
import type { ListCardData } from "../../../components/list-card";
import {
  isStoredListSortOrder,
  sortListStories,
  type SortableListStory,
} from "../../../lib/reader-lists";
import { createClient } from "../../../lib/supabase/server";
import { isUuid } from "../../../lib/uuid";

export type ListStory = SortableListStory & {
  id: string;
  slug: string;
  cover_url: string | null;
  average_rating: number;
  owner_rating: number | null;
  diary_date: string | null;
  story_length: number | null;
};

type LegacyListCardData = Omit<
  ListCardData,
  "visibility" | "is_ranked" | "display_mode" | "sort_order" | "share_token"
>;
type LegacyListStory = Pick<
  ListStory,
  "id" | "title" | "slug" | "cover_url" | "release_year" | "average_rating"
>;

export const getList = cache(async (id: string, share?: string) => {
  if (!isUuid(id)) return null;

  const supabase = await createClient();
  const shareToken = share && isUuid(share) ? share : null;
  const [
    { data: cards, error: cardError },
    { data: items, error: itemsError },
  ] = await Promise.all([
    supabase.rpc("list_cards", {
      p_list_id: id,
      p_share_token: shareToken,
    }),
    supabase
      .rpc("reader_list_stories", {
        p_list_id: id,
        p_share_token: shareToken,
      }),
  ]);
  const migrationMissing =
    !shareToken &&
    cardError?.code === "PGRST202" &&
    /list_cards/i.test(cardError.message) &&
    itemsError?.code === "PGRST202" &&
    /reader_list_stories/i.test(itemsError.message);

  if (migrationMissing) {
    console.warn(
      "Reader list options migration is missing; loading this list with the legacy schema."
    );
    const [
      { data: legacyCards, error: legacyCardError },
      { data: legacyItems, error: legacyItemsError },
    ] = await Promise.all([
      supabase.rpc("list_cards", { p_list_id: id }),
      supabase
        .from("reader_list_items")
        .select(
          "position, media(id, title, slug, cover_url, release_year, average_rating)"
        )
        .eq("list_id", id)
        .order("position", { ascending: true }),
    ]);

    if (legacyCardError || legacyItemsError) {
      const message =
        legacyCardError?.message ?? legacyItemsError?.message ?? "Unknown error";
      throw new Error(`Could not load the legacy list data: ${message}`);
    }

    const legacyList = (legacyCards as LegacyListCardData[] | null)?.[0];
    if (!legacyList) return null;
    const list: ListCardData = {
      ...legacyList,
      visibility: legacyList.is_public ? "public" : "private",
      is_ranked: false,
      display_mode: "grid",
      sort_order: "manual",
      share_token: null,
    };
    const stories = ((legacyItems ?? []) as Array<{
      position: number;
      media: LegacyListStory | LegacyListStory[] | null;
    }>).flatMap(({ position, media: relatedMedia }) => {
      const media = Array.isArray(relatedMedia)
        ? relatedMedia[0]
        : relatedMedia;
      if (!media) return [];
      const story: ListStory = {
        ...media,
        position,
        owner_rating: null,
        diary_date: null,
        story_length: null,
      };
      return [story];
    });

    return { list, stories };
  }

  if (cardError) {
    throw new Error(`Could not load a list: ${cardError.message}`);
  }
  if (itemsError) {
    throw new Error(`Could not load list stories: ${itemsError.message}`);
  }

  const list = (cards as ListCardData[] | null)?.[0];
  if (!list) return null;
  const sortOrder = isStoredListSortOrder(list.sort_order)
    ? list.sort_order
    : "manual";

  return {
    list,
    stories: sortListStories((items ?? []) as ListStory[], sortOrder),
  };
});
