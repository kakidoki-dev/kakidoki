import Link from "next/link";
import FormSubmitButton from "../../../components/form-submit-button";
import { redirect } from "next/navigation";
import { getCurrentUser } from "../../../lib/supabase/current-user";
import { createClient } from "../../../lib/supabase/server";
import { updateProfile, removeProfilePicture } from "../../auth/actions";
import TitlePicker, {
  type PickedTitle,
} from "../../../components/title-picker";
import AvatarUpload from "../../../components/avatar-upload";

export default async function EditProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const supabase = await createClient();

  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("username, display_name, bio, avatar_url")
    .eq("id", user.id)
    .single();

  // Missing until the matching migration runs; the fields then stay hidden.
  const [
    { data: settings },
    { data: favoriteRows, error: favoritesError },
    { data: libraryRows },
  ] = await Promise.all([
      supabase.rpc("my_reading_settings"),
      supabase
        .from("profile_favorites")
        .select("position, media(id, title, cover_url)")
        .eq("user_id", user.id)
        .order("position", { ascending: true }),
      supabase
        .from("reading_logs")
        .select("media(id, title, cover_url)")
        .eq("user_id", user.id)
        .order("updated_at", { ascending: false })
        .limit(300),
    ]);
  // 18+ stories come back without their details while the setting is off.
  const titles = (rows: { media: unknown }[] | null) =>
    (rows ?? [])
      .map((row) => row.media as PickedTitle | null)
      .filter((media) => media !== null);
  const favorites = titles(favoriteRows);
  const library = titles(libraryRows);

  if (!profile) {
    return (
      <main className="min-h-screen bg-canvas p-8 text-ink">
        Profile not found.
      </main>
    );
  }

  const fallbackLetter = (
    profile.display_name || profile.username || "R"
  )[0].toUpperCase();

  return (
    <main className="min-h-screen bg-canvas p-8 text-ink">
      <div className="mx-auto max-w-xl">
        <Link
          href="/profile"
          className="text-sm text-accent-ink"
        >
          ← Back to your profile
        </Link>

        <h1 className="mt-8 text-3xl font-bold">
          Edit Profile
        </h1>

        <p className="mt-2 text-ink-muted">
          Customize how other readers see you on KakiDoki.
        </p>

        {error && (
          <p className="mt-6 rounded-lg bg-red-500/10 p-3 text-sm text-danger">
            {error}
          </p>
        )}

        {/* Separate form for removing the picture */}
        <form
          id="remove-avatar-form"
          action={removeProfilePicture}
        />

        <form
          action={updateProfile}
          className="mt-8 space-y-6"
        >
          <div>
            <label className="mb-3 block text-sm text-ink-soft">
              Profile Picture
              <span className="ml-2 text-xs text-ink-faint">
                (Optional)
              </span>
            </label>

            <AvatarUpload
              currentAvatarUrl={profile.avatar_url}
              fallbackLetter={fallbackLetter}
            />

            {profile.avatar_url && (
              <button
                type="submit"
                form="remove-avatar-form"
                className="mt-4 rounded-lg border border-red-500/40 px-4 py-2 text-sm font-medium text-danger transition hover:bg-red-500/10"
              >
                Remove Profile Picture
              </button>
            )}

            <p className="mt-2 text-xs text-ink-faint">
              Removing your picture will immediately save the change.
            </p>
          </div>

          <div>
            <label className="mb-2 block text-sm text-ink-soft">
              Username
            </label>

            <input
              name="username"
              defaultValue={profile.username}
              required
              minLength={3}
              maxLength={24}
              className="w-full rounded-lg border border-ink/10 bg-surface p-3 outline-none focus:border-accent"
            />

            <p className="mt-2 text-xs text-ink-faint">
              3–24 characters. Letters, numbers, and underscores only.
            </p>
          </div>

          <div>
            <label className="mb-2 block text-sm text-ink-soft">
              Display Name
            </label>

            <input
              name="displayName"
              defaultValue={profile.display_name ?? ""}
              maxLength={40}
              className="w-full rounded-lg border border-ink/10 bg-surface p-3 outline-none focus:border-accent"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-ink-soft">
              Bio
            </label>

            <textarea
              name="bio"
              defaultValue={profile.bio ?? ""}
              maxLength={250}
              rows={4}
              className="w-full resize-none rounded-lg border border-ink/10 bg-surface p-3 outline-none focus:border-accent"
            />

            <p className="mt-2 text-xs text-ink-faint">
              Maximum 250 characters.
            </p>
          </div>

          {settings && !favoritesError && (
            <>
              <input type="hidden" name="hasReadingSettings" value="1" />

              <div id="favorites">
                <p className="mb-2 text-sm text-ink-soft">
                  Favorite stories
                </p>
                <p className="mb-3 text-xs text-ink-faint">
                  Up to 5, shown to everyone. The first one becomes your
                  banner. Pick from your library, or search for any story.
                </p>
                <TitlePicker
                  initial={favorites}
                  library={library}
                  max={5}
                  label="Search for a favorite story"
                />
              </div>

              <div id="goal">
                <label
                  htmlFor="yearlyGoal"
                  className="mb-2 block text-sm text-ink-soft"
                >
                  Stories to finish this year
                </label>
                <input
                  id="yearlyGoal"
                  name="yearlyGoal"
                  type="number"
                  min={1}
                  max={1000}
                  step={1}
                  defaultValue={settings.yearly_goal ?? ""}
                  placeholder="No goal"
                  className="w-40 rounded-lg border border-ink/10 bg-surface p-3 outline-none focus:border-accent"
                />
              </div>

              <label className="flex items-start gap-3 rounded-lg border border-ink/10 bg-surface p-4 text-sm text-ink-soft">
                <input
                  type="checkbox"
                  name="showReading"
                  defaultChecked={settings.show_reading}
                  className="mt-1 accent-accent"
                />
                <span>
                  <span className="block font-semibold text-ink">
                    Show my reading on my profile
                  </span>
                  Everyone can then see your chapters read, finished stories,
                  what you’re reading now, your taste and your goal. 18+
                  stories and your notes are never shown.
                </span>
              </label>
            </>
          )}

          <FormSubmitButton
 pendingText="Saving..."
            className="rounded-lg bg-accent px-6 py-3 font-semibold text-black hover:bg-accent-hover"
          >
            Save Changes
          </FormSubmitButton>
        </form>
      </div>
    </main>
  );
}