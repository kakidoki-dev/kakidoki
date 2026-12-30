import Link from "next/link";
import {
  resendSignupCode,
  verifySignupCode,
} from "@/app/auth/actions";
import FormSubmitButton from "../../components/form-submit-button";

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{
    email?: string;
    error?: string;
    success?: string;
  }>;
}) {
  const { email = "", error, success } = await searchParams;

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#141414] px-6 text-white">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <Link href="/" className="text-4xl font-bold tracking-tight">
            kakidoki<span className="text-[#e6a23c]">.</span>
          </Link>
          <h1 className="mt-8 text-2xl font-semibold">Verify your email</h1>
          <p className="mt-2 text-sm text-gray-400">
            Enter the eight-digit code sent to {email || "your email address"}.
          </p>
        </div>

        {error && (
          <p className="rounded-lg bg-red-500/10 p-3 text-sm text-red-400">
            {error}
          </p>
        )}

        {success === "resent" && (
          <p className="rounded-lg bg-green-500/10 p-3 text-sm text-green-400">
            A new verification email was sent.
          </p>
        )}

        <form action={verifySignupCode} className="space-y-4">
          <input type="hidden" name="email" value={email} />
          <input
            name="token"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{8}"
            maxLength={8}
            placeholder="00000000"
            aria-label="Eight-digit verification code"
            required
            className="w-full rounded-lg border border-white/10 bg-[#141414] p-4 text-center text-2xl tracking-[0.5em] outline-none focus:border-[#e6a23c]"
          />

          <FormSubmitButton
            pendingText="Verifying..."
            className="w-full rounded-lg bg-[#e6a23c] p-3 font-semibold text-black transition hover:bg-[#f0b650]"
          >
            Verify email
          </FormSubmitButton>
        </form>

        <form action={resendSignupCode}>
          <input type="hidden" name="email" value={email} />
          <FormSubmitButton
            pendingText="Sending..."
            className="w-full rounded-lg border border-white/15 p-3 font-semibold transition hover:bg-white/5"
          >
            Resend verification email
          </FormSubmitButton>
        </form>

        <p className="text-center text-sm text-gray-400">
          Already verified?{" "}
          <Link href="/login" className="text-[#e6a23c] hover:underline">
            Log in
          </Link>
        </p>
      </div>
    </main>
  );
}
