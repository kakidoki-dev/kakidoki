"use client";

import { useSyncExternalStore } from "react";

const themeChangeEvent = "kakidoki:theme-change";
const themes = [
  { id: "dark", label: "Dark", accent: "#E6A23C" },
  { id: "light", label: "Light", accent: "#8A5509" },
  { id: "blue", label: "Blue", accent: "#6EA8FF" },
  { id: "purple", label: "Purple", accent: "#B79AFF" },
  { id: "pink", label: "Pink", accent: "#EC4899" },
] as const;

type Theme = (typeof themes)[number]["id"];

function getTheme(): Theme {
  const selected = document.documentElement.dataset.theme;
  return themes.find(({ id }) => id === selected)?.id ?? "dark";
}

function subscribeToTheme(listener: () => void) {
  window.addEventListener(themeChangeEvent, listener);
  return () => window.removeEventListener(themeChangeEvent, listener);
}

function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;

  try {
    localStorage.setItem("kakidoki:theme", theme);
  } catch {
    // The current page still changes theme when storage is unavailable.
  }

  window.dispatchEvent(new Event(themeChangeEvent));
}

export default function ThemePicker() {
  const selected = useSyncExternalStore(subscribeToTheme, getTheme, () => "dark");

  function chooseTheme(theme: Theme) {
    applyTheme(theme);
  }

  return (
    <div role="group" aria-label="Color theme" className="flex flex-wrap items-center gap-2">
      {themes.map(({ id, label, accent }) => (
        <button
          key={id}
          type="button"
          aria-label={`${label} theme`}
          aria-pressed={selected === id}
          title={`${label} theme`}
          onClick={() => chooseTheme(id)}
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition ${
            selected === id
              ? "border-ink"
              : "border-ink/15 hover:border-ink/50"
          }`}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-4 w-4"
            style={{ color: accent }}
          >
            {id === "dark" && (
              <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />
            )}
            {id === "light" && (
              <>
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
              </>
            )}
            {id === "blue" && (
              <path d="M12 3s6 6.4 6 11a6 6 0 1 1-12 0c0-4.6 6-11 6-11Z" />
            )}
            {id === "pink" && (
              <path d="M12 20.5S3 15.3 3 8.9A4.9 4.9 0 0 1 12 6.2a4.9 4.9 0 0 1 9 2.7c0 6.4-9 11.6-9 11.6Z" />
            )}
            {id === "purple" && (
              <>
                <path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" />
                <path d="m19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z" />
              </>
            )}
          </svg>
        </button>
      ))}
    </div>
  );
}
