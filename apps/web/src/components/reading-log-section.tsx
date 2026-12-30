
import Link from "next/link";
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

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <section className="mt-10 rounded-xl border border-white/10 bg-[#1c1c1c]">
        <div className="p-5">
          <h2 className="text-xl font-bold">My Library</h2>

          <p className="mt-3 text-sm text-gray-400">
            Log in to add this story to your personal reading list.
          </p>

          <Link
            href={`/login?next=${encodeURIComponent(`/media/${slug}`)}`}
            className="mt-5 inline-block rounded-lg bg-[#e6a23c] px-5 py-2 font-semibold text-black"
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
    <section className="mt-10 rounded-xl border border-white/10 bg-[#1c1c1c]">
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center justify-between p-5">
          <div>
            <h2 className="text-xl font-bold">My Library</h2>

            <p className="mt-1 text-sm text-gray-400">
              {readingLog
                ? "Manage your reading progress and status."
                : "Add this story to your personal reading list."}
            </p>

            {readingLog && (
              <span className="mt-2 inline-block text-sm font-semibold text-[#e6a23c]">
                {statuses.find(
                  (item) => item.value === readingLog.status
                )?.label ?? readingLog.status}
              </span>
            )}
          </div>

          <span className="rounded-lg bg-[#e6a23c] px-5 py-2 text-sm font-semibold text-black transition hover:bg-[#f0b34f]">
            {readingLog ? "Manage Library" : "Add to My Library"}
          </span>
        </summary>

        <div className="border-t border-white/10 p-5">
          {readingLog ? (
            <>
              <form action={saveReadingLog} className="space-y-4">
                <input type="hidden" name="mediaId" value={mediaId} />
                <input type="hidden" name="slug" value={slug} />

                <div>
                  <label className="mb-2 block text-sm text-gray-300">
                    Reading Status
                  </label>

                  <select
                    name="status"
                    defaultValue={readingLog.status}
                    required
                    className="w-full rounded-lg border border-white/10 bg-[#242424] p-3 text-white"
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
                    <label className="mb-2 block text-sm text-gray-300">
                      Current Chapter
                    </label>

                    <input
                      type="number"
                      name="currentChapter"
                      min="0"
                      step="any"
                      required
                      defaultValue={readingLog.current_chapter}
                      className="w-full rounded-lg border border-white/10 bg-[#242424] p-3 text-white"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm text-gray-300">
                      Total Chapters
                    </label>

                    <input
                      type="number"
                      name="totalChapters"
                      min="0"
                      step="any"
                      defaultValue={readingLog.total_chapters ?? ""}
                      placeholder="Unknown"
                      className="w-full rounded-lg border border-white/10 bg-[#242424] p-3 text-white"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full rounded-lg bg-[#e6a23c] px-5 py-3 font-semibold text-black transition hover:bg-[#f0b34f]"
                >
                  Update Reading Progress
                </button>
              </form>

              <form action={deleteReadingLog} className="mt-4">
                <input type="hidden" name="mediaId" value={mediaId} />
                <input type="hidden" name="slug" value={slug} />

                <button
                  type="submit"
                  className="w-full rounded-lg border border-red-500/40 px-5 py-3 text-sm font-semibold text-red-400 hover:bg-red-500/10"
                >
                  Remove from My Library
                </button>
              </form>
            </>
          ) : (
            <form action={saveReadingLog} className="space-y-4">
              <input type="hidden" name="mediaId" value={mediaId} />
              <input type="hidden" name="slug" value={slug} />

              <div>
                <label className="mb-2 block text-sm text-gray-300">
                  Reading Status
                </label>

                <select
                  name="status"
                  defaultValue="reading"
                  className="w-full rounded-lg border border-white/10 bg-[#242424] p-3 text-white"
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
                  <label className="mb-2 block text-sm text-gray-300">
                    Current Chapter
                  </label>

                  <input
                    type="number"
                    name="currentChapter"
                    min="0"
                    step="any"
                    defaultValue="0"
                    required
                    className="w-full rounded-lg border border-white/10 bg-[#242424] p-3 text-white"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm text-gray-300">
                    Total Chapters
                  </label>

                  <input
                    type="number"
                    name="totalChapters"
                    min="0"
                    step="any"
                    placeholder="Unknown"
                    className="w-full rounded-lg border border-white/10 bg-[#242424] p-3 text-white"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full rounded-lg bg-[#e6a23c] px-5 py-3 font-semibold text-black transition hover:bg-[#f0b34f]"
              >
                + Add to My Library
              </button>
            </form>
          )}
        </div>
      </details>
    </section>
  );
}
