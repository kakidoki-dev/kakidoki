"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import QuickLogControl from "./quick-log-control";

type NavItem =
  | { href: string; label: string; icon: string }
  | { label: string; action: "log" };

const items: NavItem[] = [
  { href: "/", label: "Home", icon: "M4 11 12 4l8 7v9h-5v-6H9v6H4z" },
  {
    href: "/explore",
    label: "Explore",
    icon: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM20 20l-4-4",
  },
  { label: "Log", action: "log" },
  {
    href: "/dashboard",
    label: "Library",
    icon: "M6 4h13v16H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM4 18a2 2 0 0 1 2-2h13",
  },
  {
    href: "/profile",
    label: "Profile",
    icon: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 20a8 8 0 0 1 16 0",
  },
];

// Phones only. Wider screens have the same links in the header.
// signedIn is undefined until the session has been checked, which leaves the
// Log button's place empty. Visitors don't get the button.
export default function MobileNav({ signedIn }: { signedIn?: boolean }) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-ink/10 bg-canvas/95 backdrop-blur md:hidden"
    >
      <ul className={`grid ${signedIn === false ? "grid-cols-4" : "grid-cols-5"}`}>
        {items.map((item) => {
          if ("action" in item) {
            if (signedIn === false) return null;

            return (
              <li
                key={item.action}
                className="flex h-14 items-center justify-center"
              >
                {signedIn && <QuickLogControl variant="mobile" />}
              </li>
            );
          }

          const { href, label, icon } = item;
          const active =
            href === "/" ? pathname === "/" : pathname.startsWith(href);

          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex h-14 flex-col items-center justify-center gap-1 text-xs ${
                  active ? "font-semibold text-accent-ink" : "text-ink-muted"
                }`}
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
                  <path d={icon} />
                </svg>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
