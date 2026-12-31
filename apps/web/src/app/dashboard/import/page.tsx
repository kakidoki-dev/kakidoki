import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import ListImporter from "../../../components/list-importer";
import SiteHeader from "../../../components/site-header";
import { getCurrentUser } from "../../../lib/supabase/current-user";

export const metadata: Metadata = { title: "Import a list" };

export default async function ImportPage() {
  if (!(await getCurrentUser())) redirect("/login?next=/dashboard/import");

  return (
    <main className="min-h-screen bg-canvas text-ink">
      <SiteHeader />
      <div className="mx-auto max-w-3xl px-6 py-10">
        <Link href="/dashboard" className="text-sm text-accent-ink hover:underline">
          ← Back to dashboard
        </Link>
        <h1 className="mt-8 text-3xl font-bold">Import your reading list</h1>
        <p className="mt-2 text-ink-muted">
          Bring your titles, status and chapters with you. Stories already in
          your KakiDoki library are left as they are.
        </p>
        <ListImporter />
      </div>
    </main>
  );
}
