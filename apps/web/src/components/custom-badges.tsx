import type { ComponentType } from "react";

export type CustomBadgeProps = {
  // "Admin" or "Mod", whichever this person is.
  label: string;
  title: string;
  // True beside the big name on a profile.
  large: boolean;
};

// Keeps its own royal colors in every theme (see .royal-badge).
function RoyalBadge({ label, title, large }: CustomBadgeProps) {
  return (
    <span
      title={title}
      className={`royal-badge inline-flex shrink-0 items-center rounded-full align-middle font-display font-bold leading-none ${
        large ? "gap-1.5 px-3 py-1.5 text-sm" : "gap-1 px-2 py-[3px] text-[11px]"
      }`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 20"
        className={large ? "h-4 w-5" : "h-3 w-3.5"}
      >
        <path
          fill="#F7D57E"
          d="M3.6 15 1.8 5.6l5.6 3.9L12 2.4l4.6 7.1 5.6-3.9L20.4 15H3.6Z"
        />
        <rect x="3.6" y="16.2" width="16.8" height="2.6" rx="1" fill="#D99A2B" />
        <circle cx="12" cy="2.3" r="1.7" fill="#FFF3CF" />
        <circle cx="1.9" cy="5.2" r="1.5" fill="#FFF3CF" />
        <circle cx="22.1" cy="5.2" r="1.5" fill="#FFF3CF" />
        <path fill="#D6336C" d="m12 9.4 1.7 2.2-1.7 2.2-1.7-2.2 1.7-2.2Z" />
      </svg>
      <span className="royal-badge-text">{label}</span>
    </span>
  );
}

// Team members can have a badge design of their own. To add one, write a
// component like the one above and list it here under your username (and change
// it here if you change your username). It only replaces an Admin or Mod badge:
// being listed here doesn't give anyone a role.
export const customBadges = new Map<string, ComponentType<CustomBadgeProps>>([
  ["jobannn", RoyalBadge],
]);
