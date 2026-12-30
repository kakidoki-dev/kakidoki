
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "../../lib/supabase/server";
import SiteHeader from "../../components/site-header";

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ updated?: string }>;
}) {
  const { updated } = await searchParams;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (!profile) {
    return (
      <main className="min-h-screen bg-[#141414] text-white">
        <SiteHeader />
        <p className="p-8">Profile not found.</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#141414] text-white">
      <SiteHeader />
      <div className="mx-auto max-w-3xl p-8">
        <Link href="/dashboard" className="text-[#e6a23c]">
          ← Dashboard
        </Link>

        <section className="mt-10 rounded-xl border border-white/10 bg-[#1c1c1c] p-8">
          <div className="flex flex-wrap items-center gap-5">
            {profile.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={`${profile.display_name || profile.username}'s profile picture`}
                className="h-24 w-24 rounded-full border border-white/10 object-cover"
              />
            ) : (
              <div className="flex h-24 w-24 items-center justify-center rounded-full bg-[#e6a23c] text-3xl font-bold text-black">
                {(profile.display_name || profile.username)[0].toUpperCase()}
              </div>
            )}

            <div>
              <h1 className="text-3xl font-bold">
                {profile.display_name || profile.username}
              </h1>

              <p className="text-gray-400">@{profile.username}</p>
            </div>
          </div>

          {updated === "true" && (
            <p className="mt-6 text-sm text-green-400">
              Profile updated successfully!
            </p>
          )}

          <div className="mt-8 border-t border-white/10 pt-6">
            <h2 className="font-semibold">About Me</h2>

            <p className="mt-3 whitespace-pre-wrap text-gray-400">
              {profile.bio || "This reader hasn't written a bio yet."}
            </p>
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/profile/edit"
              className="rounded-lg bg-[#e6a23c] px-5 py-2 font-semibold text-black"
            >
              Edit Profile
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
