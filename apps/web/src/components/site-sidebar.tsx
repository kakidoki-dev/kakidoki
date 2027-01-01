"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { logout } from "../app/auth/actions";
import FormSubmitButton from "./form-submit-button";
import ThemePicker from "./theme-picker";

const links = [
  {
    href: "/",
    label: "Home",
    icon: "M3 10.5 12 3l9 7.5M5 9v11h14V9M9 20v-6h6v6",
  },
  {
    href: "/explore",
    label: "Explore",
    icon: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM20 20l-4-4",
  },
  {
    href: "/lists",
    label: "Lists",
    icon: "M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01",
  },
];

export default function SiteSidebar({ signedIn }: { signedIn: boolean }) {
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <>
      <button
        type="button"
        aria-label="Open navigation menu"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className="flex h-10 w-10 items-center justify-center rounded-lg border border-ink/15 bg-surface text-ink-soft shadow-sm transition-colors hover:border-ink/30 hover:bg-raised hover:text-ink"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-6 w-6"
        >
          <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>

      <dialog
        ref={dialogRef}
        aria-label="Site navigation"
        onClose={() => setOpen(false)}
        className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none border-0 bg-transparent p-0 text-ink backdrop:bg-black/60 backdrop:backdrop-blur-md"
      >
        <div className="flex h-full">
          <aside className="flex h-full w-80 max-w-[85vw] flex-col overflow-y-auto border-r border-ink/10 bg-canvas shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-ink/10 px-4">
              <Link
                href="/"
                onClick={() => setOpen(false)}
                className="text-xl font-bold text-brand"
              >
                KakiDoki
              </Link>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setOpen(false)}
                className="rounded-full p-2 text-ink-muted hover:bg-ink/10 hover:text-ink"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  className="h-5 w-5"
                >
                  <path d="m18 6-12 12M6 6l12 12" />
                </svg>
              </button>
            </div>

            <nav aria-label="Main" className="space-y-2 p-3">
              {links.map(({ href, label, icon }) => {
                const active =
                  href === "/" ? pathname === "/" : pathname.startsWith(href);

                return (
                  <Link
                    key={href}
                    href={href}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setOpen(false)}
                    className={`flex items-center gap-3 rounded-lg px-4 py-3 font-semibold transition-colors ${
                      active
                        ? "bg-accent/15 text-accent-ink"
                        : "text-ink-soft hover:bg-ink/5 hover:text-ink"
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
                );
              })}
            </nav>

            <div className="mt-auto border-t border-ink/10 p-3">
              <div className="flex items-center justify-between rounded-lg px-4 py-2 text-ink-soft">
                <span>Theme</span>
                <ThemePicker />
              </div>
              {signedIn && (
                <form action={logout} className="mt-2 border-t border-ink/10 pt-2">
                  <FormSubmitButton
                    pendingText="Logging out..."
                    className="w-full rounded-lg px-4 py-3 text-left font-semibold text-danger hover:bg-danger/10"
                  >
                    Log out
                  </FormSubmitButton>
                </form>
              )}
            </div>
          </aside>

          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setOpen(false)}
            className="min-w-0 flex-1 cursor-default"
          />
        </div>
      </dialog>
    </>
  );
}
