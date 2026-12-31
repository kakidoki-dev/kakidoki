import Link from "next/link";
import FormSubmitButton from "../../components/form-submit-button";
import { requestPasswordReset } from "../auth/actions";

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sent?: string }>;
}) {
  const { error, sent } = await searchParams;

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-6 text-ink">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <Link href="/" className="text-4xl font-bold tracking-tight">
            kakidoki<span className="text-accent-ink">.</span>
          </Link>
          <h1 className="mt-8 text-2xl font-semibold">Forgot password?</h1>
          <p className="mt-2 text-sm text-ink-muted">
            Enter your account email and we’ll send a reset link if it matches
            an account.
          </p>
        </div>

        {error && (
          <p className="rounded-lg bg-red-500/10 p-3 text-sm text-danger">
            {error}
          </p>
        )}

        {sent === "true" && (
          <p className="rounded-lg bg-green-500/10 p-3 text-sm text-success">
            If an account matches that email, a password reset link has been
            sent. Check your inbox and spam folder.
          </p>
        )}

        <form action={requestPasswordReset} className="space-y-4">
          <input
            name="email"
            type="email"
            placeholder="Email address"
            required
            className="w-full rounded-lg border border-ink/10 bg-raised p-3 outline-none focus:border-accent"
          />

          <FormSubmitButton
 pendingText="Sending..." className="w-full rounded-lg bg-accent p-3 font-semibold text-black transition hover:bg-accent-hover">
            Send reset link
          </FormSubmitButton>
        </form>

        <p className="text-center text-sm text-ink-muted">
          <Link href="/login" className="text-accent-ink hover:underline">
            Back to login
          </Link>
        </p>
      </div>
    </main>
  );
}
