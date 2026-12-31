"use client";

import Form from "next/form";
import { useEffect, useId, useRef, useState } from "react";

export function SearchIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      className={className}
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

export default function HeaderSearch() {
  const listId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [value, setValue] = useState("");
  const [titles, setTitles] = useState<string[]>([]);

  useEffect(() => {
    const query = value.trim();
    if (query.length < 2) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/suggest?q=${encodeURIComponent(query)}`,
          { signal: controller.signal }
        );
        if (response.ok) setTitles(await response.json());
      } catch {
        // Suggestions are optional; the search itself still works.
      }
    }, 250);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [value]);

  return (
    <Form
      ref={formRef}
      action="/explore"
      role="search"
      data-navigates="true"
      className="relative w-full md:max-w-md"
    >
      <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
      <input
        type="search"
        name="q"
        value={value}
        list={listId}
        maxLength={100}
        autoComplete="off"
        aria-label="Search titles"
        placeholder="Search titles..."
        onChange={(event) => {
          setValue(event.target.value);

          // Picking a suggestion replaces the text without typing.
          const { inputType } = event.nativeEvent as InputEvent;
          const picked = !inputType || inputType === "insertReplacementText";
          if (picked && titles.includes(event.target.value)) {
            window.setTimeout(() => formRef.current?.requestSubmit(), 0);
          }
        }}
        className="w-full rounded-full border border-ink/10 bg-surface py-2 pl-9 pr-4 text-sm outline-none focus:border-accent"
      />
      <datalist id={listId}>
        {titles.map((title) => (
          <option key={title} value={title} />
        ))}
      </datalist>
      <button type="submit" className="sr-only">
        Search
      </button>
    </Form>
  );
}
