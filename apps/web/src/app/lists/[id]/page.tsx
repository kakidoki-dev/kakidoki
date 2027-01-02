import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Avatar from "../../../components/avatar";
import UserBadges from "../../../components/user-badges";
import CopyListShareLink from "../../../components/copy-list-share-link";
import FormSubmitButton from "../../../components/form-submit-button";
import ReportButton from "../../../components/report-button";
import SiteHeader from "../../../components/site-header";
import { loadMyReports } from "../../../lib/social";
import { getCurrentUser } from "../../../lib/supabase/current-user";
import { createClient } from "../../../lib/supabase/server";
import { deleteList, setListLike } from "../actions";
import { getList } from "./data";

type ListPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; share?: string }>;
};

export async function generateMetadata({
  params,
  searchParams,
}: ListPageProps): Promise<Metadata> {
  const [{ id }, { share }] = await Promise.all([params, searchParams]);
  const found = await getList(id, share);
  return found
    ? {
        title: found.list.title,
        description: found.list.description ?? undefined,
      }
    : { title: "List not found" };
}

const outline =
  "rounded-lg border border-ink/20 px-4 py-2 text-sm font-semibold hover:bg-ink/10";

export default async function ListPage({ params, searchParams }: ListPageProps) {
  const [{ id }, { error, share }] = await Promise.all([params, searchParams]);
  const [found, user, supabase] = await Promise.all([
    getList(id, share),
    getCurrentUser(),
    createClient(),
  ]);
  if (!found) notFound();

  const { list, stories } = found;
  const isOwner = user?.id === list.user_id;
  const [{ data: moderator }, reported] =
    user && !isOwner
      ? await Promise.all([
          supabase
            .from("review_moderators")
            .select("user_id")
            .eq("user_id", user.id)
            .maybeSingle(),
          loadMyReports(supabase, "list", [list.id]),
        ])
      : [{ data: null }, null];
  const owner = list.display_name || list.username;
  const likes = `${list.likes} ${Number(list.likes) === 1 ? "like" : "likes"}`;

  return (
    <main className="min-h-screen bg-canvas text-ink">
      <SiteHeader />
      <div className="mx-auto max-w-6xl px-6 py-10">
        <Link href="/lists" className="text-sm text-accent-ink hover:underline">
          ← All lists
        </Link>

        {error && (
          <p role="alert" className="mt-6 rounded-lg bg-red-500/10 p-3 text-sm text-danger">
            {error}
          </p>
        )}

        <header className="mt-6 border-b border-ink/10 pb-8">
          <h1 className="break-words text-3xl font-bold sm:text-4xl">{list.title}</h1>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-ink-muted">
            <Link
              href={`/profile/${list.username}`}
              className="flex items-center gap-2 font-semibold hover:text-ink"
            >
              <Avatar name={owner} url={list.avatar_url} className="h-8 w-8" />
              {owner}
              <UserBadges username={list.username} />
            </Link>
            <span>
              {list.stories} {Number(list.stories) === 1 ? "story" : "stories"}
            </span>
            {list.visibility === "unlisted" && (
              <span>Anyone with the share link can view</span>
            )}
            {list.visibility === "following" && (
              <span>People you follow can view with the share link</span>
            )}
            {list.visibility === "private" && (
              <span>Private: only you can see this</span>
            )}
          </div>

          {list.description && (
            <p className="mt-5 max-w-3xl whitespace-pre-wrap break-words leading-7 text-ink-soft">
              {list.description}
            </p>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {isOwner ? (
              <>
                <span className="text-sm text-ink-muted">♥ {likes}</span>
                <Link href={`/lists/${list.id}/edit`} className={outline}>
                  Edit list
                </Link>
              </>
            ) : user ? (
              <form action={setListLike}>
                <input type="hidden" name="listId" value={list.id} />
                <input type="hidden" name="like" value={String(!list.liked)} />
                <FormSubmitButton
                  pendingText="Saving..."
                  className={`${outline} ${list.liked ? "border-accent text-accent-ink" : ""}`}
                >
                  {list.liked ? "♥ Liked" : "♡ Like"} · {list.likes}
                </FormSubmitButton>
              </form>
            ) : (
              <>
                <span className="text-sm text-ink-muted">♥ {likes}</span>
                <Link
                  href={`/login?next=${encodeURIComponent(`/lists/${list.id}`)}`}
                  className={outline}
                >
                  Log in to like
                </Link>
              </>
            )}

            {(isOwner || moderator) && (
              <form action={deleteList}>
                <input type="hidden" name="listId" value={list.id} />
                <FormSubmitButton
                  pendingText="Deleting..."
                  confirmMessage="Delete this list? This can’t be undone."
                  className="rounded-lg border border-red-500/40 px-4 py-2 text-sm font-semibold text-danger hover:bg-red-500/10"
                >
                  Delete list
                </FormSubmitButton>
              </form>
            )}
            {isOwner &&
              (list.visibility === "unlisted" ||
                list.visibility === "following") &&
              list.share_token && (
                <CopyListShareLink
                  listId={list.id}
                  shareToken={list.share_token}
                />
              )}
            {reported && (
              <ReportButton
                kind="list"
                postId={list.id}
                isReported={reported.has(list.id)}
              />
            )}
          </div>
        </header>

        {stories.length > 0 && list.display_mode === "rows" ? (
          <ol className="mt-8 space-y-3">
            {stories.map((story) => (
              <li
                key={story.id}
                className="rounded-lg border border-ink/10 bg-surface"
              >
                <Link
                  href={`/media/${story.slug}`}
                  className="group flex items-center gap-4 p-3"
                >
                  {list.is_ranked && (
                    <span
                      aria-label={`Rank ${story.position}`}
                      className="w-8 shrink-0 text-center text-lg font-bold text-accent-ink"
                    >
                      {story.position}
                    </span>
                  )}
                  <div className="h-20 w-14 shrink-0 overflow-hidden rounded bg-raised">
                    {story.cover_url ? (
                      <img
                        loading="lazy"
                        decoding="async"
                        src={story.cover_url}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="flex h-full items-center justify-center text-xs text-ink-faint">
                        No cover
                      </span>
                    )}
                  </div>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold group-hover:text-accent-ink">
                      {story.title}
                    </span>
                    {story.release_year && (
                      <span className="mt-1 block text-sm text-ink-muted">
                        {story.release_year}
                      </span>
                    )}
                  </span>
                  {story.owner_rating !== null && (
                    <span className="shrink-0 text-sm text-ink-muted">
                      ★ {Number(story.owner_rating).toFixed(1)}
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ol>
        ) : stories.length > 0 ? (
          <ol className="mt-8 grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {stories.map((story) => (
              <li key={story.id}>
                <Link href={`/media/${story.slug}`} className="group block">
                  <div className="relative aspect-[2/3] overflow-hidden rounded-lg bg-raised">
                    {story.cover_url ? (
                      <img
                        loading="lazy"
                        decoding="async"
                        src={story.cover_url}
                        alt=""
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <span className="flex h-full items-center justify-center text-sm text-ink-faint">
                        No cover
                      </span>
                    )}
                    {list.is_ranked && (
                      <span className="absolute left-2 top-2 rounded-full bg-black/75 px-2.5 py-1 text-sm font-bold text-white">
                        {story.position}
                      </span>
                    )}
                  </div>
                  <span className="mt-3 line-clamp-2 font-semibold group-hover:text-accent-ink">
                    {story.title}
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-8 text-ink-muted">This list has no stories yet.</p>
        )}
      </div>
    </main>
  );
}
