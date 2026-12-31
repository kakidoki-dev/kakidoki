"use client";

// The current theme lives on <html>, and CSS picks the matching icon. That way
// the server never has to guess which theme this reader uses.
export default function ThemeToggle() {
  function toggle() {
    const root = document.documentElement;
    const theme = root.dataset.theme === "light" ? "dark" : "light";
    root.dataset.theme = theme;

    try {
      localStorage.setItem("kakidoki:theme", theme);
    } catch {
      // Private windows may block storage; the theme still changes for now.
    }
  }

  const icon = {
    "aria-hidden": true,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  } as const;

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Switch between light and dark mode"
      title="Light or dark mode"
      className="rounded-full p-2 text-ink-soft hover:bg-ink/10 hover:text-ink"
    >
      <svg {...icon} className="h-5 w-5 in-data-[theme=light]:hidden">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </svg>
      <svg {...icon} className="hidden h-5 w-5 in-data-[theme=light]:block">
        <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />
      </svg>
    </button>
  );
}
