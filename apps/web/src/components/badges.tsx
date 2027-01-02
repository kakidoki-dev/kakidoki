import type { Badge } from "../lib/member-badges";
import { customBadges } from "./custom-badges";

const styles = {
  admin: {
    label: "Admin",
    title: "KakiDoki admin",
    className: "border-accent bg-accent text-black",
    // A crown.
    path: "M4 18h16M4 14 3 6l5 4 4-6 4 6 5-4-1 8H4Z",
  },
  mod: {
    label: "Mod",
    title: "KakiDoki moderator",
    className: "border-accent/50 bg-accent/10 text-accent-ink",
    // A shield.
    path: "M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6l-7-3Z",
  },
  writer: {
    label: "Writer",
    title: "Verified author",
    className: "border-success/40 bg-success/10 text-success",
    // A pen.
    path: "m4 20 1-4L16 5l3 3L8 19l-4 1Z",
  },
};

export default function Badges({
  username,
  badges,
  large = false,
}: {
  username: string;
  badges?: Badge[];
  large?: boolean;
}) {
  return badges?.map((badge) => {
    const { label, title, className, path } = styles[badge];
    const Custom = customBadges.get(username);

    if (Custom && badge !== "writer") {
      return <Custom key={badge} label={label} title={title} large={large} />;
    }

    return (
      <span
        key={badge}
        title={title}
        className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-1.5 py-0.5 align-middle font-sans text-[11px] font-bold leading-none ${className}`}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-2.5 w-2.5"
        >
          <path d={path} />
        </svg>
        {label}
      </span>
    );
  });
}
