import type { createClient } from "./supabase/server";

type ServerClient = Awaited<ReturnType<typeof createClient>>;

// The preference is private, so it is read through a function that only ever
// returns the signed-in user's own value. Failures hide adult content.
export async function getShowAdultContent(
  supabase: ServerClient
): Promise<boolean> {
  const { data, error } = await supabase.rpc("adult_content_enabled");

  if (error) {
    console.error("Could not read the 18+ preference:", error.message);
    return false;
  }

  return data === true;
}
