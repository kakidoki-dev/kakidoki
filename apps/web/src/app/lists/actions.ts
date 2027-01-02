"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  blockedLanguageMessage,
  hasBlockedLanguage,
} from "../../lib/blocked-language";
import {
  isLegacyCompatibleListOptions,
  isListDisplayMode,
  isListSortOrder,
  isListVisibility,
} from "../../lib/reader-lists";
import { createClient } from "../../lib/supabase/server";
import { isUuid } from "../../lib/uuid";

async function signedIn(next: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return { supabase, user };
}

export async function saveList(formData: FormData) {
  const listId = String(formData.get("listId") ?? "");
  const formPath = isUuid(listId) ? `/lists/${listId}/edit` : "/lists/new";
  const { supabase } = await signedIn(formPath);
  const fail = (message: string): never =>
    redirect(`${formPath}?error=${encodeURIComponent(message)}`);

  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const mediaIds = formData.getAll("mediaId").map(String).filter(isUuid);
  const visibility = String(formData.get("visibility") ?? "");
  const displayMode = String(formData.get("displayMode") ?? "");
  const sortOrder = String(formData.get("sortOrder") ?? "");

  if (!title || title.length > 100) {
    fail("Give your list a name of up to 100 characters.");
  }
  if (description.length > 500) {
    fail("The description can be up to 500 characters.");
  }
  if (mediaIds.length > 200) fail("A list can hold up to 200 stories.");
  if (!isListVisibility(visibility)) {
    fail("Choose who can view your list.");
  }
  if (!isListDisplayMode(displayMode)) {
    fail("Choose how stories should be displayed.");
  }
  if (!isListSortOrder(sortOrder)) {
    fail("Choose how stories should be sorted.");
  }

  if (await hasBlockedLanguage(supabase, title, description)) {
    fail(blockedLanguageMessage);
  }

  // The database only lets readers save lists of their own.
  const { data, error } = await supabase.rpc("save_reader_list", {
    p_list_id: isUuid(listId) ? listId : null,
    p_title: title,
    p_description: description || null,
    p_visibility: visibility,
    p_is_ranked: formData.get("isRanked") === "on",
    p_display_mode: displayMode,
    p_sort_order: sortOrder,
    p_media_ids: mediaIds,
  });

  if (error) {
    console.error("Saving a list failed:", error.message);
    if (
      ["PGRST202", "42883"].includes(error.code ?? "") &&
      /save_reader_list/i.test(error.message)
    ) {
      const isRanked = formData.get("isRanked") === "on";
      if (
        isListVisibility(visibility) &&
        isListDisplayMode(displayMode) &&
        isListSortOrder(sortOrder) &&
        isLegacyCompatibleListOptions(
          visibility,
          isRanked,
          displayMode,
          sortOrder
        )
      ) {
        const { data: legacyId, error: legacyError } = await supabase.rpc(
          "save_reader_list",
          {
            p_list_id: isUuid(listId) ? listId : null,
            p_title: title,
            p_description: description || null,
            p_is_public: visibility === "public",
            p_media_ids: mediaIds,
          }
        );

        if (legacyError) {
          console.error(
            "Saving a list with the legacy schema failed:",
            legacyError.message
          );
          fail("Unable to save your list. Please try again.");
        }
        if (legacyId) redirect(`/lists/${legacyId}`);

        console.error("Legacy list save returned no list ID.");
        fail("Unable to save your list. Please try again.");
      }

      fail("Apply the reader list options migration before saving this list.");
    }
    fail("Unable to save your list. Please try again.");
  }

  redirect(`/lists/${data}`);
}

export async function deleteList(formData: FormData) {
  const listId = String(formData.get("listId") ?? "");
  if (!isUuid(listId)) redirect("/lists");

  const { supabase } = await signedIn(`/lists/${listId}`);
  const { data, error } = await supabase
    .from("reader_lists")
    .delete()
    .eq("id", listId)
    .select("id");

  if (error || data.length === 0) {
    redirect(
      `/lists/${listId}?error=${encodeURIComponent("Unable to delete this list.")}`
    );
  }

  redirect("/lists");
}

export async function setListLike(formData: FormData) {
  const listId = String(formData.get("listId") ?? "");
  if (!isUuid(listId)) redirect("/lists");

  const path = `/lists/${listId}`;
  const { supabase, user } = await signedIn(path);
  const { error } =
    formData.get("like") === "true"
      ? await supabase
          .from("reader_list_likes")
          .insert({ list_id: listId, user_id: user.id })
      : await supabase
          .from("reader_list_likes")
          .delete()
          .eq("list_id", listId)
          .eq("user_id", user.id);

  // A repeat click is already what the reader asked for.
  if (error && error.code !== "23505") {
    redirect(`${path}?error=${encodeURIComponent("Unable to save your like.")}`);
  }

  redirect(path);
}

export async function addToList(formData: FormData) {
  const listId = String(formData.get("listId") ?? "");
  const mediaId = String(formData.get("mediaId") ?? "");
  const slug = String(formData.get("slug") ?? "");
  if (!isUuid(mediaId) || !/^[a-zA-Z0-9-]+$/.test(slug)) redirect("/explore");

  const path = `/media/${slug}`;
  if (!isUuid(listId)) redirect(`/lists/new?add=${mediaId}`);

  const { supabase } = await signedIn(path);
  const { error } = await supabase.rpc("add_to_reader_list", {
    p_list_id: listId,
    p_media_id: mediaId,
  });

  if (error) {
    redirect(
      `${path}?error=${encodeURIComponent(
        error.code === "23514"
          ? "That list is full."
          : "Unable to add this story to your list."
      )}`
    );
  }

  redirect(`${path}?library=listed`);
}

export async function addToReaderListFromHome(
  mediaId: string,
  listId: string,
  slug: string
): Promise<{ error?: string }> {
  if (
    !isUuid(mediaId) ||
    !isUuid(listId) ||
    !/^[a-zA-Z0-9-]+$/.test(slug)
  ) {
    return { error: "That list or story could not be found." };
  }

  const path = `/media/${slug}`;
  const { supabase } = await signedIn(path);
  const { data: media, error: mediaError } = await supabase
    .from("media")
    .select("id")
    .eq("id", mediaId)
    .eq("slug", slug)
    .maybeSingle();

  if (mediaError || !media) {
    console.error("Could not verify story for home list action:", mediaError?.message);
    return { error: "That story could not be found. Please try again." };
  }

  const { error } = await supabase.rpc("add_to_reader_list", {
    p_list_id: listId,
    p_media_id: mediaId,
  });

  if (error) {
    console.error("Adding a home story to a list failed:", error.message);
    return {
      error:
        error.code === "23514"
          ? "That list is full."
          : "Unable to add this story to your list. Please try again.",
    };
  }

  revalidatePath(path);
  revalidatePath("/dashboard");
  return {};
}
