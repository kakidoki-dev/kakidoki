
import Link from "next/link";
import { createClient } from "../lib/supabase/server";
import { logout } from "../app/auth/actions";

export default async function SiteHeader() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let profile = null;

  if (user) {
    const { data } = await supabase
      .from("profiles")
      .select("username, display_name, avatar_url")
      .eq("id", user.id)
      .maybeSingle();

    profile = data;
  }

  const { data: moderator } = user
    ? await supabase
        .from("review_moderators")
        .select("user_id")
        .eq("user_id", user.id)
        .maybeSingle()
    : { data: null };

  const accountName =
    profile?.display_name?.trim() ||
    profile?.username ||
    user?.email ||
    "Account";

  const initial = accountName.charAt(0).toUpperCase() || "K";

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-[#141414]/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
        <Link href="/" className="text-2xl font-bold text-[#e6a23c]">
          KakiDoki
        </Link>

        <nav className="flex items-center gap-6 text-sm">
          <Link href="/" className="hover:text-[#e6a23c]">
            Home
          </Link>
          <Link href="/explore" className="hover:text-[#e6a23c]">
            Explore
          </Link>

          {user ? (
            <details className="relative">
              <summary
                aria-label="Open account menu"
                className="flex h-10 w-10 cursor-pointer list-none items-center justify-center overflow-hidden rounded-full border border-white/20 bg-[#292929] [&::-webkit-details-marker]:hidden"
              >
                {profile?.avatar_url ? (
                  <img
                    src={profile.avatar_url}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="font-semibold text-[#e6a23c]">
                    {initial}
                  </span>
                )}
              </summary>

              <div className="absolute right-0 mt-3 w-56 overflow-hidden rounded-xl border border-white/10 bg-[#1c1c1c] py-2 shadow-xl">
                <div className="flex items-center justify-between gap-2 px-4 py-2">
                  <p className="truncate text-xs text-gray-500">
                    {accountName}
                  </p>

                  {moderator && (
                    <span className="shrink-0 rounded-full bg-[#e6a23c]/15 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-[#e6a23c]">
                      Moderator
                    </span>
                  )}
                </div>

                <Link
                  href="/profile"
                  className="block px-4 py-2.5 hover:bg-white/5"
                >
                  View profile
                </Link>
                <Link
                  href="/dashboard"
                  className="block px-4 py-2.5 hover:bg-white/5"
                >
                  View dashboard
                </Link>
                <Link
                  href="/account/settings"
                  className="block px-4 py-2.5 hover:bg-white/5"
                >
                  Account settings
                </Link>

                {moderator && (
                  <Link
                    href="/moderation/reports"
                    className="block px-4 py-2.5 hover:bg-white/5"
                  >
                    Moderation reports
                  </Link>
                )}

                <div className="mt-2 border-t border-white/10 pt-2">
                  <form action={logout}>
                    <button
                      type="submit"
                      className="w-full px-4 py-2.5 text-left text-red-400 hover:bg-white/5"
                    >
                      Log out
                    </button>
                  </form>
                </div>
              </div>
            </details>
          ) : (
            <>
              <Link href="/login" className="hover:text-[#e6a23c]">
                Log in
              </Link>

              <Link
                href="/register"
                className="rounded-lg bg-[#e6a23c] px-4 py-2 font-semibold text-black hover:bg-[#f0b34f]"
              >
                Register
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
