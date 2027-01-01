
import Link from "next/link";
import { register } from "@/app/auth/actions";
import FormSubmitButton from "../../components/form-submit-button";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const { error, next = "" } = await searchParams;

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-6 text-ink">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center">
          <Link href="/" className="text-4xl font-bold tracking-tight">
            kakidoki<span className="text-accent-ink">.</span>
          </Link>
          <h1 className="mt-8 text-2xl font-semibold">Create your account</h1>
          <p className="mt-2 text-sm text-ink-muted">
            Start tracking and sharing your reading journey.
          </p>
        </div>

        {error && (
          <p className="rounded-lg bg-red-500/10 p-3 text-sm text-danger">
            {error}
          </p>
        )}

        <form action={register} className="space-y-4">
          <input type="hidden" name="next" value={next} />
          <div>
            <label htmlFor="username" className="mb-2 block text-sm text-ink-soft">
              Username
            </label>
            <input
              id="username"
              name="username"
              type="text"
              autoComplete="username"
              required
              minLength={3}
              maxLength={24}
              pattern="[A-Za-z0-9_]+"
              title="3-24 characters: letters, numbers, and underscores only"
              className="w-full rounded-lg border border-ink/10 bg-raised p-3 outline-none focus:border-accent"
            />
            <p className="mt-2 text-xs text-ink-faint">
              3–24 characters. Letters, numbers, and underscores only.
            </p>
          </div>

          <input
            name="displayName"
            type="text"
            placeholder="Display name"
            required
            className="w-full rounded-lg border border-ink/10 bg-raised p-3 outline-none focus:border-accent"
          />

          <input
            name="email"
            type="email"
            placeholder="Email address"
            required
            className="w-full rounded-lg border border-ink/10 bg-raised p-3 outline-none focus:border-accent"
          />

          <input
            name="password"
            type="password"
            placeholder="Password (at least 8 characters)"
            minLength={8}
            required
            className="w-full rounded-lg border border-ink/10 bg-raised p-3 outline-none focus:border-accent"
          />

          <FormSubmitButton
            pendingText="Creating account..."
            className="w-full rounded-lg bg-accent p-3 font-semibold text-black transition hover:bg-accent-hover"
          >
            Create account
          </FormSubmitButton>

          <p className="text-center text-xs text-ink-muted">
            By creating an account, you agree to the{" "}
            <Link href="/terms" className="text-accent-ink hover:underline">
              Terms and Conditions
            </Link>
            .
          </p>
        </form>

        <p className="text-center text-sm text-ink-muted">
          Already have an account?{" "}
          <Link
            href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"}
            className="text-accent-ink hover:underline">
            Log in
          </Link>
        </p>
      </div>
    </main>
  );
}
