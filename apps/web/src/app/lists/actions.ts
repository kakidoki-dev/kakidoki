"use server";

import { redirect } from "next/navigation";
import {
  blockedLanguageMessage,
  hasBlockedLanguage,
} from "../../lib/blocked-language";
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

  if (!title || title.length > 100) {
    fail("Give your list a name of up to 100 characters.");
  }
  if (description.length > 500) {
    fail("The description can be up to 500 characters.");
  }
  if (mediaIds.length > 200) fail("A list can hold up to 200 stories.");

  if (await hasBlockedLanguage(supabase, title, description)) {
    fail(blockedLanguageMessage);
  }

  // The database only lets readers save lists of their own.
  const { data, error } = await supabase.rpc("save_reader_list", {
    p_list_id: isUuid(listId) ? listId : null,
    p_title: title,
    p_description: description || null,
    p_is_public: formData.get("isPublic") === "on",
    p_media_ids: mediaIds,
  });

  if (error) {
    console.error("Saving a list failed:", error.message);
    fail("Unable to save your list. Please try again.");
  }

  redirect(`/lists/${data}`);
}

export async function createQuickList(
  formData: FormData
): Promise<{ id?: string; error?: string }> {
  const { supabase } = await signedIn("/lists");
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();

  if (!title || title.length > 100) {
    return { error: "Give your list a name of up to 100 characters." };
  }
  if (description.length > 500) {
    return { error: "The description can be up to 500 characters." };
  }
  if (await hasBlockedLanguage(supabase, title, description)) {
    return { error: blockedLanguageMessage };
  }

  const { data, error } = await supabase.rpc("save_reader_list", {
    p_list_id: null,
    p_title: title,
    p_description: description || null,
    p_is_public: formData.get("isPublic") === "on",
    p_media_ids: [],
  });

  if (error) {
    console.error("Creating a list from the quick menu failed:", error.message);
    return { error: "Unable to create your list. Please try again." };
  }
  if (!data) {
    console.error("Creating a list from the quick menu returned no list ID.");
    return { error: "Unable to create your list. Please try again." };
  }

  return { id: data };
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
