import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import ListForm from "../../../components/list-form";
import SiteHeader from "../../../components/site-header";
import { getCurrentUser } from "../../../lib/supabase/current-user";
import { createClient } from "../../../lib/supabase/server";
import { isUuid } from "../../../lib/uuid";

export const metadata: Metadata = { title: "Create a list" };

export default async function NewListPage({
  searchParams,
}: {
  searchParams: Promise<{ add?: string; error?: string }>;
}) {
  const { add, error } = await searchParams;
  const mediaId = typeof add === "string" && isUuid(add) ? add : null;

  if (!(await getCurrentUser())) {
    const next = mediaId ? `/lists/new?add=${mediaId}` : "/lists/new";
    redirect(`/login?next=${encodeURIComponent(next)}`);
  }

  const supabase = await createClient();
  const { data: titles } = mediaId
    ? await supabase
        .from("media")
        .select("id, title, cover_url")
        .eq("id", mediaId)
    : { data: [] };

  return (
    <main className="min-h-screen bg-canvas text-ink">
      <SiteHeader />
      <div className="mx-auto max-w-2xl px-6 py-12">
        <Link href="/lists" className="text-sm text-accent-ink">
          ← All lists
        </Link>
        <h1 className="mt-6 text-3xl font-bold">Create a list</h1>
        <ListForm titles={titles ?? []} error={error} />
      </div>
    </main>
  );
}
