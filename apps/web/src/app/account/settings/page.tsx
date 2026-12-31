import Link from "next/link";
import BlockButton from "../../../components/block-button";
import FormSubmitButton from "../../../components/form-submit-button";
import { redirect } from "next/navigation";
import { getShowAdultContent } from "../../../lib/adult-content";
import { getCurrentUser } from "../../../lib/supabase/current-user";
import { createClient } from "../../../lib/supabase/server";
import PhoneNumberField from "../../../components/phone-number-field";
import {
  updateAccountEmail,
  updateAccountPassword,
  updateAdultContentPreference,
} from "../../auth/actions";

export default async function AccountSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const { error, success } = await searchParams;
  const supabase = await createClient();

  const user = await getCurrentUser();

  if (!user) redirect("/login");

  const [showAdultContent, { data: blocks, error: blocksError }] =
    await Promise.all([
      getShowAdultContent(supabase),
      supabase
        .from("user_blocks")
        .select("blocked_id")
        .order("created_at", { ascending: false }),
    ]);
  const blockedIds = (blocks ?? []).map((row) => row.blocked_id);
  const { data: blocked } =
    blockedIds.length > 0
      ? await supabase
          .from("profiles")
          .select("id, username, display_name")
          .in("id", blockedIds)
      : { data: [] };

  const successMessages: Record<string, string> = {
    email: "Check the confirmation email Supabase sent before using your new email.",
    phone: "Phone number saved.",
    password: "Password changed.",
    "adult-content": "18+ story preference saved.",
  };

  return (
    <main className="min-h-screen bg-canvas p-6 text-ink">
      <div className="mx-auto max-w-2xl">
        <Link href="/dashboard" className="text-sm text-accent-ink">
          ← Back to dashboard
        </Link>

        <h1 className="mt-8 text-3xl font-bold">Account Settings</h1>
        <p className="mt-2 text-ink-muted">
          Manage your sign-in details and phone number.
        </p>

        {error && (
          <p className="mt-6 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-danger">
            {error}
          </p>
        )}

        {success && successMessages[success] && (
          <p className="mt-6 rounded-lg border border-green-500/30 bg-green-500/10 p-3 text-sm text-success">
            {successMessages[success]}
          </p>
        )}

        <section className="mt-8 rounded-xl border border-ink/10 bg-surface p-6">
          <h2 className="text-xl font-semibold">Email address</h2>
          <p className="mt-2 text-sm text-ink-muted">
            Supabase will send confirmation email(s) before the new address
            takes effect.
          </p>

          <form action={updateAccountEmail} className="mt-5 space-y-4">
            <label className="block text-sm text-ink-soft" htmlFor="email">
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              defaultValue={user.email ?? ""}
              required
              className="w-full rounded-lg border border-ink/10 bg-canvas p-3 outline-none focus:border-accent"
            />
            <FormSubmitButton
 pendingText="Updating..." className="rounded-lg bg-accent px-5 py-2 font-semibold text-black hover:bg-accent-hover">
              Update email
            </FormSubmitButton>
          </form>
        </section>

        <section className="mt-6 rounded-xl border border-ink/10 bg-surface p-6">
          <h2 className="text-xl font-semibold">Phone number</h2>
          <p className="mt-2 text-sm text-ink-muted">
            Saved to your account. It is not verified for sign-in or recovery.
          </p>

          <PhoneNumberField
            initialValue={user.user_metadata?.phone_number ?? ""}
          />
        </section>

        <section className="mt-6 rounded-xl border border-ink/10 bg-surface p-6">
          <h2 className="text-xl font-semibold">18+ stories</h2>
          <p className="mt-2 text-sm text-ink-muted">
            This is off by default. Turn it on to include adult-rated stories
            in your browsing.
          </p>

          <form action={updateAdultContentPreference} className="mt-5">
            <label className="flex items-center gap-3 text-sm text-ink-soft">
              <input
                type="checkbox"
                name="showAdultContent"
                defaultChecked={showAdultContent}
                className="h-5 w-5 accent-accent"
              />
              Show 18+ stories
            </label>

            <FormSubmitButton
 pendingText="Saving..." className="mt-4 rounded-lg bg-accent px-5 py-2 font-semibold text-black hover:bg-accent-hover">
              Save preference
            </FormSubmitButton>
          </form>
        </section>

        {!blocksError && (
          <section
            id="blocked"
            className="mt-6 rounded-xl border border-ink/10 bg-surface p-6"
          >
            <h2 className="text-xl font-semibold">Blocked readers</h2>
            {blocked && blocked.length > 0 ? (
              <ul className="mt-3 divide-y divide-ink/10">
                {blocked.map((person) => (
                  <li
                    key={person.id}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">
                        {person.display_name || person.username}
                      </span>
                      <span className="block truncate text-sm text-ink-muted">
                        @{person.username}
                      </span>
                    </span>
                    <BlockButton
                      profileId={person.id}
                      username={person.username}
                      isBlocked
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-ink-muted">
                You haven’t blocked anyone. You can block a reader from their
                profile.
              </p>
            )}
          </section>
        )}

        <section className="mt-6 rounded-xl border border-ink/10 bg-surface p-6">
          <h2 className="text-xl font-semibold">Change password</h2>

          <form action={updateAccountPassword} className="mt-5 space-y-4">
            <div>
              <label
                className="mb-2 block text-sm text-ink-soft"
                htmlFor="currentPassword"
              >
                Current password
              </label>
              <input
                id="currentPassword"
                name="currentPassword"
                type="password"
                autoComplete="current-password"
                required
                className="w-full rounded-lg border border-ink/10 bg-canvas p-3 outline-none focus:border-accent"
              />
            </div>

            <div>
              <label
                className="mb-2 block text-sm text-ink-soft"
                htmlFor="newPassword"
              >
                New password
              </label>
              <input
                id="newPassword"
                name="newPassword"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                className="w-full rounded-lg border border-ink/10 bg-canvas p-3 outline-none focus:border-accent"
              />
            </div>

            <div>
              <label
                className="mb-2 block text-sm text-ink-soft"
                htmlFor="confirmPassword"
              >
                Confirm new password
              </label>
              <input
                id="confirmPassword"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                className="w-full rounded-lg border border-ink/10 bg-canvas p-3 outline-none focus:border-accent"
              />
            </div>

            <FormSubmitButton
 pendingText="Changing..." className="rounded-lg bg-accent px-5 py-2 font-semibold text-black hover:bg-accent-hover">
              Change password
            </FormSubmitButton>
          </form>
        </section>
      </div>
    </main>
  );
}
