import Link from "next/link";
import { Suspense } from "react";
import { getCurrentUser } from "../lib/supabase/current-user";
import { createClient } from "../lib/supabase/server";
import { logout } from "../app/auth/actions";
import Dropdown from "./dropdown";
import FormSubmitButton from "./form-submit-button";
import HeaderSearch from "./header-search";
import NotificationMenu from "./notification-menu";
import SiteSidebar from "./site-sidebar";
import ThemePicker from "./theme-picker";
import QuickLogControl from "./quick-log-control";
import { getMemberBadges } from "../lib/member-badges";
import type { NotificationItem } from "../lib/notifications";

export default function SiteHeader() {
  return (
    <header className="relative z-50 border-b border-ink/10 bg-canvas/95 backdrop-blur md:sticky md:top-0">
      <div className="flex w-full flex-wrap items-center justify-between gap-x-2 gap-y-3 px-4 py-3 sm:px-6 md:gap-x-8 md:py-4">
        <div className="flex items-center gap-3">
          <div className="hidden md:block">
            <Suspense
              fallback={
                <span
                  aria-hidden="true"
                  className="h-10 w-10 animate-pulse rounded-lg bg-ink/5"
                />
              }
            >
              <SidebarMenu />
            </Suspense>
          </div>

          <Link href="/" className="text-2xl font-bold text-brand">
            KakiDoki
          </Link>
        </div>

        <div className="order-last w-full md:order-none md:flex md:flex-1 md:justify-center">
          <HeaderSearch />
        </div>

        <div className="flex items-center gap-1">
          <Dropdown className="relative md:hidden">
            <summary
              aria-label="Open theme menu"
              className="flex h-10 w-10 cursor-pointer list-none items-center justify-center rounded-full border border-ink/15 bg-surface text-ink-soft hover:border-ink/30 hover:bg-raised hover:text-ink [&::-webkit-details-marker]:hidden"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-5 w-5"
              >
                <path d="M12 3a9 9 0 1 0 0 18h1.5a1.5 1.5 0 0 0 0-3H12a2 2 0 0 1 0-4h3a6 6 0 0 0 0-12h-3Z" />
                <circle cx="7.5" cy="10.5" r=".75" fill="currentColor" stroke="none" />
                <circle cx="9.5" cy="6.5" r=".75" fill="currentColor" stroke="none" />
                <circle cx="15" cy="6.5" r=".75" fill="currentColor" stroke="none" />
                <circle cx="18" cy="10" r=".75" fill="currentColor" stroke="none" />
              </svg>
            </summary>
            <div className="absolute right-0 mt-3 w-max rounded-xl border border-ink/10 bg-surface p-3 shadow-xl">
              <p className="mb-2 text-sm font-medium text-ink-soft">Theme</p>
              <ThemePicker />
            </div>
          </Dropdown>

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
        </div>
      </div>
    </header>
  );
}

async function SidebarMenu() {
  const user = await getCurrentUser();
  return <SiteSidebar signedIn={Boolean(user)} />;
}

async function AccountMenu() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <nav aria-label="Account" className="flex items-center gap-3 text-sm">
        <Link href="/login" className="px-1 py-2 hover:text-accent-ink">
          Log in
        </Link>
        <Link
          href="/register"
          className="rounded-lg bg-accent px-3 py-2 font-semibold text-black hover:bg-accent-hover"
        >
          Register
        </Link>
      </nav>
    );
  }

  const supabase = await createClient();
  const [
    { data: profile },
    { data: moderator },
    unreadResult,
    notificationsResult,
  ] =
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
      supabase.rpc("my_notifications", { p_limit: 20 }),
    ]);
  if (unreadResult.error) {
    console.error("Could not load unread notification count:", unreadResult.error.message);
  }
  if (notificationsResult.error) {
    console.error("Could not load notifications:", notificationsResult.error.message);
  }

  const accountName =
    profile?.display_name?.trim() ||
    profile?.username ||
    user.email ||
    "Account";
  const notifications = (notificationsResult.data ?? []) as NotificationItem[];

  const badges = await getMemberBadges();

  return (
    <div className="flex items-center gap-2 sm:gap-4">
      <QuickLogControl />
      <NotificationMenu
        items={notifications.map((item) => ({
          ...item,
          badges: badges.get(item.username),
        }))}
        ownUsername={profile?.username ?? ""}
        unreadCount={
          unreadResult.error ? 0 : Number(unreadResult.data ?? 0)
        }
        loadError={Boolean(notificationsResult.error)}
      />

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
            <span className="font-semibold text-accent-ink">
              {accountName.charAt(0).toUpperCase() || "K"}
            </span>
          )}
        </summary>

        <div className="absolute right-0 mt-3 w-64 overflow-hidden rounded-xl border border-ink/10 bg-surface py-2 shadow-xl">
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
          <div className="border-t border-ink/10 px-4 py-3 md:hidden">
            <p className="mb-2 text-sm font-medium text-ink-soft">Theme</p>
            <ThemePicker />
          </div>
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
    </div>
  );
}
