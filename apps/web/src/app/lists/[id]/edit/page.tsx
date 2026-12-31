import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import ListForm from "../../../../components/list-form";
import SiteHeader from "../../../../components/site-header";
import { getCurrentUser } from "../../../../lib/supabase/current-user";
import { getList } from "../data";

export const metadata: Metadata = { title: "Edit list" };

export default async function EditListPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const [{ id }, { error }] = await Promise.all([params, searchParams]);
  const [found, user] = await Promise.all([getList(id), getCurrentUser()]);

  if (!found) notFound();
  if (user?.id !== found.list.user_id) redirect(`/lists/${id}`);

  return (
    <main className="min-h-screen bg-canvas text-ink">
      <SiteHeader />
      <div className="mx-auto max-w-2xl px-6 py-12">
        <Link href={`/lists/${id}`} className="text-sm text-accent-ink">
          ← Back to the list
        </Link>
        <h1 className="mt-6 text-3xl font-bold">Edit list</h1>
        <ListForm list={found.list} titles={found.stories} error={error} />
      </div>
    </main>
  );
}
