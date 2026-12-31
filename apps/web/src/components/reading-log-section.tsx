
import Link from "next/link";
import FormSubmitButton from "./form-submit-button";
import { getCurrentUser } from "../lib/supabase/current-user";
import { createClient } from "../lib/supabase/server";
import {
  saveReadingLog,
  deleteReadingLog,
} from "../app/media/[slug]/actions";

type ReadingLogSectionProps = {
  mediaId: string;
  slug: string;
};

export default async function ReadingLogSection({
  mediaId,
  slug,
}: ReadingLogSectionProps) {
  const supabase = await createClient();

  const user = await getCurrentUser();

  if (!user) {
    return (
      <section className="mt-10 rounded-xl border border-ink/10 bg-surface">
        <div className="p-5">
          <h2 className="text-xl font-bold">My Library</h2>

          <p className="mt-3 text-sm text-ink-muted">
            Log in to add this story to your personal reading list.
          </p>

          <Link
            href={`/login?next=${encodeURIComponent(`/media/${slug}`)}`}
            className="mt-5 inline-block rounded-lg bg-accent px-5 py-2 font-semibold text-black"
          >
            Log in to Add to Library
          </Link>
        </div>
      </section>
    );
  }

  const { data: readingLog } = await supabase
    .from("reading_logs")
    .select(
      "id, status, current_chapter, total_chapters, started_at, completed_at"
    )
    .eq("user_id", user.id)
    .eq("media_id", mediaId)
    .maybeSingle();

  const statuses = [
    { value: "reading", label: "Currently Reading" },
    { value: "completed", label: "Completed" },
    { value: "on_hold", label: "On Hold" },
    { value: "dropped", label: "Dropped" },
    { value: "plan_to_read", label: "Plan to Read" },
  ];

  return (
    <section className="mt-10 rounded-xl border border-ink/10 bg-surface">
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center justify-between p-5">
          <div>
            <h2 className="text-xl font-bold">My Library</h2>

            <p className="mt-1 text-sm text-ink-muted">
              {readingLog
                ? "Manage your reading progress and status."
                : "Add this story to your personal reading list."}
            </p>

            {readingLog && (
              <span className="mt-2 inline-block text-sm font-semibold text-accent-ink">
                {statuses.find(
                  (item) => item.value === readingLog.status
                )?.label ?? readingLog.status}
              </span>
            )}
          </div>

          <span className="rounded-lg bg-accent px-5 py-2 text-sm font-semibold text-black transition hover:bg-accent-hover">
            {readingLog ? "Manage Library" : "Add to My Library"}
          </span>
        </summary>

        <div className="border-t border-ink/10 p-5">
          {readingLog ? (
            <>
              <form action={saveReadingLog} className="space-y-4">
                <input type="hidden" name="mediaId" value={mediaId} />
                <input type="hidden" name="slug" value={slug} />

                <div>
                  <label className="mb-2 block text-sm text-ink-soft">
                    Reading Status
                  </label>

                  <select
                    name="status"
                    defaultValue={readingLog.status}
                    required
                    className="w-full rounded-lg border border-ink/10 bg-raised p-3 text-ink"
                  >
                    {statuses.map((status) => (
                      <option key={status.value} value={status.value}>
                        {status.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm text-ink-soft">
                      Current Chapter
                    </label>

                    <input
                      type="number"
                      name="currentChapter"
                      min="0"
                      step="any"
                      required
                      defaultValue={readingLog.current_chapter}
                      className="w-full rounded-lg border border-ink/10 bg-raised p-3 text-ink"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm text-ink-soft">
                      Total Chapters
                    </label>

                    <input
                      type="number"
                      name="totalChapters"
                      min="0"
                      step="any"
                      defaultValue={readingLog.total_chapters ?? ""}
                      placeholder="Unknown"
                      className="w-full rounded-lg border border-ink/10 bg-raised p-3 text-ink"
                    />
                  </div>
                </div>

                <FormSubmitButton
 pendingText="Saving..."
                  className="w-full rounded-lg bg-accent px-5 py-3 font-semibold text-black transition hover:bg-accent-hover"
                >
                  Update Reading Progress
                </FormSubmitButton>
              </form>

              <form action={deleteReadingLog} className="mt-4">
                <input type="hidden" name="mediaId" value={mediaId} />
                <input type="hidden" name="slug" value={slug} />

                <FormSubmitButton
 pendingText="Removing..."
 confirmMessage="Remove this story and your progress from your library?"
                  className="w-full rounded-lg border border-red-500/40 px-5 py-3 text-sm font-semibold text-danger hover:bg-red-500/10"
                >
                  Remove from My Library
                </FormSubmitButton>
              </form>
            </>
          ) : (
            <form action={saveReadingLog} className="space-y-4">
              <input type="hidden" name="mediaId" value={mediaId} />
              <input type="hidden" name="slug" value={slug} />

              <div>
                <label className="mb-2 block text-sm text-ink-soft">
                  Reading Status
                </label>

                <select
                  name="status"
                  defaultValue="reading"
                  className="w-full rounded-lg border border-ink/10 bg-raised p-3 text-ink"
                >
                  {statuses.map((status) => (
                    <option key={status.value} value={status.value}>
                      {status.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm text-ink-soft">
                    Current Chapter
                  </label>

                  <input
                    type="number"
                    name="currentChapter"
                    min="0"
                    step="any"
                    defaultValue="0"
                    required
                    className="w-full rounded-lg border border-ink/10 bg-raised p-3 text-ink"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm text-ink-soft">
                    Total Chapters
                  </label>

                  <input
                    type="number"
                    name="totalChapters"
                    min="0"
                    step="any"
                    placeholder="Unknown"
                    className="w-full rounded-lg border border-ink/10 bg-raised p-3 text-ink"
                  />
                </div>
              </div>

              <FormSubmitButton
 pendingText="Adding..."
                className="w-full rounded-lg bg-accent px-5 py-3 font-semibold text-black transition hover:bg-accent-hover"
              >
                + Add to My Library
              </FormSubmitButton>
            </form>
          )}
        </div>
      </details>
    </section>
  );
}
