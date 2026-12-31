import { saveMediaTags } from "../app/media/[slug]/community-actions";
import { getCurrentUser } from "../lib/supabase/current-user";
import { createClient } from "../lib/supabase/server";
import { tagGroups, tagLabel } from "../lib/tags";
import FormSubmitButton from "./form-submit-button";

const chip = "rounded-full border border-ink/15 px-3 py-1 text-sm text-ink-soft";

export default async function MediaTags({
  mediaId,
  slug,
}: {
  mediaId: string;
  slug: string;
}) {
  const [supabase, user] = await Promise.all([createClient(), getCurrentUser()]);
  const [{ data, error }, { data: own }] = await Promise.all([
    supabase.rpc("media_tag_counts", { p_media_id: mediaId }),
    user
      ? supabase
          .from("media_tag_votes")
          .select("tag")
          .eq("media_id", mediaId)
          .eq("user_id", user.id)
      : { data: [] },
  ]);

  if (error) {
    console.error("Could not load tags:", error.message);
    return null;
  }

  const counts = (data ?? []) as { tag: string; votes: number }[];
  const isWarning = (tag: string) => tag.startsWith("warning:");
  const feel = counts.filter(({ tag }) => !isWarning(tag));
  const warnings = counts.filter(({ tag }) => isWarning(tag));
  const mine = new Set((own ?? []).map((row) => row.tag));

  return (
    <section className="mt-10 rounded-xl border border-ink/10 bg-surface p-5">
      <h2 className="text-xl font-bold">What it feels like</h2>

      {feel.length > 0 ? (
        <ul className="mt-4 flex flex-wrap gap-2">
          {feel.map(({ tag, votes }) => (
            <li key={tag} className={chip}>
              {tagLabel(tag)} <span className="text-ink-faint">{votes}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-ink-muted">
          No reader has tagged the mood or pace yet.
        </p>
      )}

      {warnings.length > 0 && (
        <details className="mt-4">
          <summary className="w-fit cursor-pointer py-1.5 text-sm text-ink-muted hover:text-ink">
            Content warnings ({warnings.length}), may hint at the plot
          </summary>
          <ul className="mt-3 flex flex-wrap gap-2">
            {warnings.map(({ tag, votes }) => (
              <li key={tag} className={chip}>
                {tagLabel(tag)} <span className="text-ink-faint">{votes}</span>
              </li>
            ))}
          </ul>
        </details>
      )}

      {user && (
        <details className="mt-4">
          <summary className="w-fit cursor-pointer py-1.5 text-sm font-semibold text-accent-ink">
            {mine.size > 0 ? "Change your tags" : "Add your tags"}
          </summary>
          <form action={saveMediaTags} className="mt-4 space-y-5">
            <input type="hidden" name="mediaId" value={mediaId} />
            <input type="hidden" name="slug" value={slug} />
            {tagGroups.map((group) => (
              <fieldset key={group.title}>
                <legend className="text-sm font-semibold">{group.title}</legend>
                <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
                  {group.tags.map(([tag, label]) => (
                    <label
                      key={tag}
                      className="flex items-center gap-2 text-sm text-ink-soft"
                    >
                      <input
                        type="checkbox"
                        name="tag"
                        value={tag}
                        defaultChecked={mine.has(tag)}
                        className="accent-accent"
                      />
                      {label}
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
            <FormSubmitButton
              pendingText="Saving..."
              className="rounded-lg bg-accent px-5 py-2 text-sm font-semibold text-black hover:bg-accent-hover"
            >
              Save tags
            </FormSubmitButton>
          </form>
        </details>
      )}
    </section>
  );
}
