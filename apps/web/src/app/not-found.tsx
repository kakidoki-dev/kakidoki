import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-6 text-center text-ink">
      <div className="max-w-md">
        <h1 className="text-3xl font-bold">We couldn’t find that page</h1>
        <p className="mt-3 text-ink-muted">
          It may have moved, or it may be an 18+ story. You can turn those on in
          your account settings.
        </p>
        <Link
          href="/explore"
          className="mt-8 inline-block rounded-lg bg-accent px-5 py-2 font-semibold text-black hover:bg-accent-hover"
        >
          Explore stories
        </Link>
      </div>
    </main>
  );
}
