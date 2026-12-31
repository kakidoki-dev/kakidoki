import Link from "next/link";
import { Suspense } from "react";
import { getCurrentUser } from "../lib/supabase/current-user";
import { createClient } from "../lib/supabase/server";
import { logout } from "../app/auth/actions";
import Dropdown from "./dropdown";
import FormSubmitButton from "./form-submit-button";
import HeaderSearch from "./header-search";
import ThemeToggle from "./theme-toggle";

export default function SiteHeader() {
  return (
    <header className="relative z-50 border-b border-ink/10 bg-canvas/95 backdrop-blur md:sticky md:top-0">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-2 gap-y-3 px-4 py-3 sm:px-6 md:gap-x-8 md:py-4">
        <Link href="/" className="text-2xl font-bold text-accent-ink">
          KakiDoki
        </Link>

        <div className="order-last w-full md:order-none md:flex md:w-auto md:flex-1 md:justify-center">
          <HeaderSearch />
        </div>

        <nav className="flex items-center gap-2 text-sm sm:gap-4 md:gap-6">
          <Link href="/" className="hidden hover:text-accent-ink md:inline">
            Home
          </Link>
          <Link
            href="/explore"
            className="hidden hover:text-accent-ink md:inline"
          >
            Explore
          </Link>
          <Link
            href="/lists"
            className="hidden hover:text-accent-ink md:inline"
          >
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
        <Link href="/login" className="px-1 py-2 hover:text-accent-ink">
          Log in
        </Link>

        <Link
          href="/register"
          className="rounded-lg bg-accent px-3 py-2 font-semibold text-black hover:bg-accent-hover"
        >
          Register
        </Link>
      </>
    );
  }

  const supabase = await createClient();
  const [{ data: profile }, { data: moderator }, unreadResult] =
    await Promise.all([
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
      supabase.rpc("unread_notification_count"),
    ]);
  const unread = Number(unreadResult.data ?? 0);

  const accountName =
    profile?.display_name?.trim() ||
    profile?.username ||
    user.email ||
    "Account";

  const initial = accountName.charAt(0).toUpperCase() || "K";

  return (
    <>
      {!unreadResult.error && (
        <Link
          href="/notifications"
          aria-label={
            unread > 0 ? `Notifications, ${unread} new` : "Notifications"
          }
          className="relative flex h-9 w-9 items-center justify-center rounded-full hover:bg-ink/10"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-5 w-5"
          >
            <path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20a2 2 0 0 0 4 0" />
          </svg>
          {unread > 0 && (
            <span
              aria-hidden="true"
              className="absolute -right-1 -top-1 min-w-5 rounded-full bg-accent px-1 text-center text-xs font-bold leading-5 text-black"
            >
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </Link>
      )}
      <Dropdown className="relative">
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
            <span className="font-semibold text-accent-ink">{initial}</span>
          )}
        </summary>

        <div className="absolute right-0 mt-3 w-56 overflow-hidden rounded-xl border border-ink/10 bg-surface py-2 shadow-xl">
          <div className="flex items-center justify-between gap-2 px-4 py-2">
            <p className="truncate text-xs text-ink-faint">{accountName}</p>

            {moderator && (
              <span className="shrink-0 rounded-full bg-accent/15 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-accent-ink">
                Moderator
              </span>
            )}
          </div>

          <Link href="/profile" className="block px-4 py-2.5 hover:bg-ink/5">
            View profile
          </Link>
          <Link href="/dashboard" className="block px-4 py-2.5 hover:bg-ink/5">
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
      </Dropdown>
    </>
  );
}
