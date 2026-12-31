
import Link from "next/link";
import { Suspense } from "react";
import { getCurrentUser } from "../lib/supabase/current-user";
import { createClient } from "../lib/supabase/server";
import { logout } from "../app/auth/actions";
import FormSubmitButton from "./form-submit-button";
import HeaderSearch from "./header-search";
import ThemeToggle from "./theme-toggle";

export default function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-ink/10 bg-canvas/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-8 gap-y-3 px-6 py-4">
        <Link href="/" className="text-2xl font-bold text-accent-ink">
          KakiDoki
        </Link>

        <div className="order-last w-full md:order-none md:flex md:w-auto md:flex-1 md:justify-center">
          <HeaderSearch />
        </div>

        <nav className="flex items-center gap-6 text-sm">
          <Link href="/" className="hidden hover:text-accent-ink sm:inline">
            Home
          </Link>
          <Link href="/explore" className="hover:text-accent-ink">
            Explore
          </Link>
          <Link href="/lists" className="hidden hover:text-accent-ink sm:inline">
            Lists
          </Link>

          <ThemeToggle />

          <Suspense
            fallback={
              <span
                aria-hidden="true"
                className="h-10 w-10 animate-pulse rounded-full bg-ink/5"
              />
            }
          >
            <AccountMenu />
          </Suspense>
        </nav>
      </div>
    </header>
  );
}

async function AccountMenu() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <>
        <Link href="/login" className="hover:text-accent-ink">
          Log in
        </Link>

        <Link
          href="/register"
          className="rounded-lg bg-accent px-4 py-2 font-semibold text-black hover:bg-accent-hover"
        >
          Register
        </Link>
      </>
    );
  }

  const supabase = await createClient();
  const [{ data: profile }, { data: moderator }] = await Promise.all([
    supabase
      .from("profiles")
      .select("username, display_name, avatar_url")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("review_moderators")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);

  const accountName =
    profile?.display_name?.trim() ||
    profile?.username ||
    user.email ||
    "Account";

  const initial = accountName.charAt(0).toUpperCase() || "K";

  return (
    <details className="relative">
      <summary
        aria-label="Open account menu"
        className="flex h-10 w-10 cursor-pointer list-none items-center justify-center overflow-hidden rounded-full border border-ink/20 bg-raised [&::-webkit-details-marker]:hidden"
      >
        {profile?.avatar_url ? (
          <img
            src={profile.avatar_url}
            alt=""
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="font-semibold text-accent-ink">
            {initial}
          </span>
        )}
      </summary>

      <div className="absolute right-0 mt-3 w-56 overflow-hidden rounded-xl border border-ink/10 bg-surface py-2 shadow-xl">
        <div className="flex items-center justify-between gap-2 px-4 py-2">
          <p className="truncate text-xs text-ink-faint">
            {accountName}
          </p>

          {moderator && (
            <span className="shrink-0 rounded-full bg-accent/15 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-accent-ink">
              Moderator
            </span>
          )}
        </div>

        <Link
          href="/profile"
          className="block px-4 py-2.5 hover:bg-ink/5"
        >
          View profile
        </Link>
        <Link
          href="/dashboard"
          className="block px-4 py-2.5 hover:bg-ink/5"
        >
          View dashboard
        </Link>
        <Link
          href="/account/settings"
          className="block px-4 py-2.5 hover:bg-ink/5"
        >
          Account settings
        </Link>

        {moderator && (
          <Link
            href="/moderation/reports"
            className="block px-4 py-2.5 hover:bg-ink/5"
          >
            Moderation reports
          </Link>
        )}

        <div className="mt-2 border-t border-ink/10 pt-2">
          <form action={logout}>
            <FormSubmitButton
                pendingText="Logging out..."
              className="w-full px-4 py-2.5 text-left text-danger hover:bg-ink/5"
            >
              Log out
            </FormSubmitButton>
          </form>
        </div>
      </div>
    </details>
  );
}
