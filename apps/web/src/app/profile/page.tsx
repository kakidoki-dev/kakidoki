import { redirect } from "next/navigation";
import { getCurrentUser } from "../../lib/supabase/current-user";
import { createClient } from "../../lib/supabase/server";

// Your own profile is the page everyone else sees, plus your private details.
export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ updated?: string }>;
}) {
  const [{ updated }, supabase, user] = await Promise.all([
    searchParams,
    createClient(),
    getCurrentUser(),
  ]);

  if (!user) redirect("/login?next=/profile");

  const { data: profile } = await supabase
    .from("profiles")
    .select("username")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) redirect("/dashboard");

  redirect(
    `/profile/${profile.username}${updated === "true" ? "?updated=true" : ""}`
  );
}
