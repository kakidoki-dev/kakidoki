import { cache } from "react";
import { createClient } from "./supabase/server";

export type Badge = "admin" | "mod" | "writer";

// Few people have a badge, so one short list per page covers every name on it.
export const getMemberBadges = cache(async () => {
  const badges = new Map<string, Badge[]>();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("member_badges");

  if (error) {
    // Names still work without their badges.
    console.error("Loading badges failed:", error.message);
    return badges;
  }

  for (const row of (data ?? []) as { username: string; badge: Badge }[]) {
    badges.set(row.username, [...(badges.get(row.username) ?? []), row.badge]);
  }
  return badges;
});
