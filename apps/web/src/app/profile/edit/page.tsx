import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "../../../lib/supabase/server";
import { updateProfile, removeProfilePicture } from "../../auth/actions";
import AvatarUpload from "../../../components/avatar-upload";

export default async function EditProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("username, display_name, bio, avatar_url")
    .eq("id", user.id)
    .single();

  if (!profile) {
    return (
      <main className="min-h-screen bg-[#141414] p-8 text-white">
        Profile not found.
      </main>
    );
  }

  const fallbackLetter = (
    profile.display_name || profile.username || "R"
  )[0].toUpperCase();

  return (
    <main className="min-h-screen bg-[#141414] p-8 text-white">
      <div className="mx-auto max-w-xl">
        <Link
          href="/dashboard"
          className="text-sm text-[#e6a23c]"
        >
          ← Back to dashboard
        </Link>

        <h1 className="mt-8 text-3xl font-bold">
          Edit Profile
        </h1>

        <p className="mt-2 text-gray-400">
          Customize how other readers see you on KakiDoki.
        </p>

        {error && (
          <p className="mt-6 rounded-lg bg-red-500/10 p-3 text-sm text-red-400">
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
            <label className="mb-3 block text-sm text-gray-300">
              Profile Picture
              <span className="ml-2 text-xs text-gray-500">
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
                className="mt-4 rounded-lg border border-red-500/40 px-4 py-2 text-sm font-medium text-red-400 transition hover:bg-red-500/10"
              >
                Remove Profile Picture
              </button>
            )}

            <p className="mt-2 text-xs text-gray-500">
              Removing your picture will immediately save the change.
            </p>
          </div>

          <div>
            <label className="mb-2 block text-sm text-gray-300">
              Username
            </label>

            <input
              name="username"
              defaultValue={profile.username}
              required
              minLength={3}
              maxLength={24}
              className="w-full rounded-lg border border-white/10 bg-[#1c1c1c] p-3 outline-none focus:border-[#e6a23c]"
            />

            <p className="mt-2 text-xs text-gray-500">
              3–24 characters. Letters, numbers, and underscores only.
            </p>
          </div>

          <div>
            <label className="mb-2 block text-sm text-gray-300">
              Display Name
            </label>

            <input
              name="displayName"
              defaultValue={profile.display_name ?? ""}
              maxLength={40}
              className="w-full rounded-lg border border-white/10 bg-[#1c1c1c] p-3 outline-none focus:border-[#e6a23c]"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-gray-300">
              Bio
            </label>

            <textarea
              name="bio"
              defaultValue={profile.bio ?? ""}
              maxLength={250}
              rows={4}
              className="w-full resize-none rounded-lg border border-white/10 bg-[#1c1c1c] p-3 outline-none focus:border-[#e6a23c]"
            />

            <p className="mt-2 text-xs text-gray-500">
              Maximum 250 characters.
            </p>
          </div>

          <button
            type="submit"
            className="rounded-lg bg-[#e6a23c] px-6 py-3 font-semibold text-black hover:bg-[#f0b34f]"
          >
            Save Changes
          </button>
        </form>
      </div>
    </main>
  );
}