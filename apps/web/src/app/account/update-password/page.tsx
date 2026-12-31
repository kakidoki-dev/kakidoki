import Link from "next/link";
import FormSubmitButton from "../../../components/form-submit-button";
import { redirect } from "next/navigation";
import { createClient } from "../../../lib/supabase/server";
import { setPasswordFromReset } from "../../auth/actions";

export default async function UpdatePasswordPage({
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
    redirect(
      "/login?error=Open%20the%20password%20reset%20link%20from%20your%20email%20first"
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-6 text-ink">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <Link href="/" className="text-4xl font-bold tracking-tight">
            kakidoki<span className="text-accent-ink">.</span>
          </Link>
          <h1 className="mt-8 text-2xl font-semibold">
            Choose a new password
          </h1>
        </div>

        {error && (
          <p className="rounded-lg bg-red-500/10 p-3 text-sm text-danger">
            {error}
          </p>
        )}

        <form action={setPasswordFromReset} className="space-y-4">
          <input
            name="password"
            type="password"
            placeholder="New password"
            minLength={8}
            autoComplete="new-password"
            required
            className="w-full rounded-lg border border-ink/10 bg-raised p-3 outline-none focus:border-accent"
          />

          <input
            name="confirmPassword"
            type="password"
            placeholder="Confirm new password"
            minLength={8}
            autoComplete="new-password"
            required
            className="w-full rounded-lg border border-ink/10 bg-raised p-3 outline-none focus:border-accent"
          />

          <FormSubmitButton
 pendingText="Saving..." className="w-full rounded-lg bg-accent p-3 font-semibold text-black transition hover:bg-accent-hover">
            Save new password
          </FormSubmitButton>
        </form>
      </div>
    </main>
  );
}
