"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function ErrorPage({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-6 text-center text-ink">
      <div className="max-w-md">
        <h1 className="text-3xl font-bold">This page didn’t load</h1>
        <p className="mt-3 text-ink-muted">
          Something went wrong on our side. Trying again often fixes it.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => retry()}
            className="rounded-lg bg-accent px-5 py-2 font-semibold text-black hover:bg-accent-hover"
          >
            Try again
          </button>
          <Link
            href="/"
            className="rounded-lg border border-ink/20 px-5 py-2 hover:bg-ink/10"
          >
            Go home
          </Link>
        </div>
      </div>
    </main>
  );
}
