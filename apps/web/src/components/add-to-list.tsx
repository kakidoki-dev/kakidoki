import Link from "next/link";
import { addToList } from "../app/lists/actions";
import { getCurrentUser } from "../lib/supabase/current-user";
import { createClient } from "../lib/supabase/server";
import FormSubmitButton from "./form-submit-button";

export default async function AddToList({
  mediaId,
  slug,
}: {
  mediaId: string;
  slug: string;
}) {
  const [supabase, user] = await Promise.all([createClient(), getCurrentUser()]);
  if (!user) return null;

  const [{ data: lists, error }, { data: items }] = await Promise.all([
    supabase
      .from("reader_lists")
      .select("id, title")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false }),
    supabase
      .from("reader_list_items")
      .select("list_id")
      .eq("media_id", mediaId),
  ]);
  if (error) {
    console.error("Could not load your lists:", error.message);
    return null;
  }

  const added = new Set((items ?? []).map((item) => item.list_id));

  return (
    <section className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-ink/10 bg-surface p-5">
      <div>
        <h2 className="text-xl font-bold">Lists</h2>
        <p className="mt-1 text-sm text-ink-muted">
          Put this story in a collection you can share.
        </p>
      </div>

      <div className="flex min-w-0 flex-wrap items-center gap-3">
        {lists.length > 0 && (
          <form action={addToList} className="flex min-w-0 items-center gap-3">
            <input type="hidden" name="mediaId" value={mediaId} />
            <input type="hidden" name="slug" value={slug} />
            <select
              name="listId"
              required
              defaultValue=""
              aria-label="Choose a list"
              className="min-w-0 max-w-60 rounded-lg border border-ink/10 bg-raised p-2 text-sm"
            >
              <option value="" disabled>
                Choose a list
              </option>
              {lists.map((list) => (
                <option
                  key={list.id}
                  value={list.id}
                  disabled={added.has(list.id)}
                >
                  {list.title}
                  {added.has(list.id) ? " (added)" : ""}
                </option>
              ))}
            </select>
            <FormSubmitButton
              pendingText="Adding..."
              className="rounded-lg bg-accent px-5 py-2 text-sm font-semibold text-black hover:bg-accent-hover"
            >
              Add
            </FormSubmitButton>
          </form>
        )}
        <Link
          href={`/lists/new?add=${mediaId}`}
          className="rounded-lg border border-ink/20 px-5 py-2 text-sm font-semibold hover:bg-ink/10"
        >
          New list
        </Link>
      </div>
    </section>
  );
}
