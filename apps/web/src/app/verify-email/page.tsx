import Link from "next/link";
import {
  resendSignupCode,
  verifySignupCode,
} from "@/app/auth/actions";
import FormSubmitButton from "../../components/form-submit-button";
import ResendCodeTimer from "../../components/resend-code-timer";
import VerificationCodeInput from "../../components/verification-code-input";

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{
    email?: string;
    error?: string;
    success?: string;
    sentAt?: string;
    next?: string;
  }>;
}) {
  const { email = "", error, success, sentAt, next = "" } = await searchParams;

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-6 text-ink">
      <section className="w-full max-w-md space-y-6 rounded-2xl border border-ink/10 bg-surface p-8 shadow-lg">
        <div className="text-center">
          <Link href="/" className="text-4xl font-bold tracking-tight">
            kakidoki<span className="text-accent-ink">.</span>
          </Link>
          <h1 className="mt-8 text-2xl font-semibold">Verify your email</h1>
          <p className="mt-2 text-sm text-ink-muted">
            Enter the six-digit code sent to {email || "your email address"}.
          </p>
        </div>

        {error && (
          <p className="rounded-lg bg-red-500/10 p-3 text-sm text-danger">
            {error}
          </p>
        )}

        {success === "resent" && (
          <p className="rounded-lg bg-green-500/10 p-3 text-sm text-success">
            A new verification email was sent.
          </p>
        )}

        <form action={verifySignupCode} className="space-y-4">
          <input type="hidden" name="email" value={email} />
          <input type="hidden" name="next" value={next} />
          <VerificationCodeInput />

          <FormSubmitButton
            pendingText="Verifying..."
            className="w-full rounded-lg bg-accent p-3 font-semibold text-black transition hover:bg-accent-hover"
          >
            Verify email
          </FormSubmitButton>
        </form>

        <ResendCodeTimer
          action={resendSignupCode}
          email={email}
          next={next}
          resendKey={sentAt}
        />

        <p className="text-center text-sm text-ink-muted">
          Already verified?{" "}
          <Link href="/login" className="text-accent-ink hover:underline">
            Log in
          </Link>
        </p>
      </section>
    </main>
  );
}
