"use client";

import { Children, useState } from "react";
import type { ReactNode } from "react";

const shown = 3;

// Long lists are cut to three on phones. Wider screens always show everything.
export default function ShowMore({
  as: List = "div",
  label,
  className = "",
  children,
}: {
  as?: "div" | "ul";
  // What the list holds, for screen readers: "reviews".
  label: string;
  className?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const hidden = Children.count(children) - shown;

  return (
    <>
      <List
        className={`${className} ${
          open ? "" : "max-md:[&>*:nth-child(n+4)]:hidden"
        }`}
      >
        {children}
      </List>
      {hidden > 0 && (
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
          className="mt-5 w-full rounded-lg border border-ink/20 py-2.5 text-sm font-semibold hover:bg-ink/10 md:hidden"
        >
          {open ? "Show less" : `View more (${hidden})`}
          <span className="sr-only"> {label}</span>
        </button>
      )}
    </>
  );
}
