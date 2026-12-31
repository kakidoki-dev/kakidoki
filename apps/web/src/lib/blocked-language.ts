import type { createClient } from "./supabase/server";

type ServerClient = Awaited<ReturnType<typeof createClient>>;

export const blockedLanguageMessage =
  "Slurs aren’t allowed on KakiDoki. Please change the wording and try again.";

// The word list lives in the database, which also refuses anything that gets
// past this check. This one only exists to show a clear message first.
export async function hasBlockedLanguage(
  supabase: ServerClient,
  ...texts: string[]
): Promise<boolean> {
  const results = await Promise.all(
    texts
      .filter((text) => text.trim())
      .map((text) => supabase.rpc("is_language_allowed", { p_text: text }))
  );

  return results.some(({ data, error }) => {
    if (error) console.error("Language check failed:", error.message);
    return data === false;
  });
}
