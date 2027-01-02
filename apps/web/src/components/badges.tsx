import type { Badge } from "../lib/member-badges";

const styles = {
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
  badges,
  large = false,
}: {
  badges?: Badge[];
  large?: boolean;
}) {
  return badges?.map((badge) => {
    if (badge === "admin") return <AdminBadge key={badge} large={large} />;

    const { label, title, className, path } = styles[badge];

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

// Keeps its own royal colors in every theme (see .admin-badge).
function AdminBadge({ large }: { large: boolean }) {
  return (
    <span
      title="KakiDoki admin"
      className={`admin-badge inline-flex shrink-0 items-center rounded-full align-middle font-display font-bold leading-none ${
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
          d="M3.6 15 1.8 5.600l5.6 3.900L12 2.400l4.6 7.1 5.6-3.900L20.4 15H3.600Z"
        />
        <rect x="3.6" y="16.2" width="16.8" height="2.6" rx="1" fill="#D99A2B" />
        <circle cx="12" cy="2.3" r="1.7" fill="#FFF3CF" />
        <circle cx="1.9" cy="5.2" r="1.5" fill="#FFF3CF" />
        <circle cx="22.1" cy="5.2" r="1.5" fill="#FFF3CF" />
        <path fill="#D6336C" d="m12 9.4 1.7 2.2-1.7 2.2-1.7-2.2 1.7-2.200Z" />
      </svg>
      <span className="admin-badge-text">Admin</span>
    </span>
  );
}
