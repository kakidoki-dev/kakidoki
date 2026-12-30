import Link from "next/link";
import FormSubmitButton from "../../components/form-submit-button";
import {
  resendSignupCode,
  verifySignupCode,
} from "../auth/actions";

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
      <section className="w-full max-w-md rounded-2xl border border-white/10 bg-[#1c1c1c] p-8">
        <Link href="/" className="text-3xl font-bold">
          kakidoki<span className="text-[#e6a23c]">.</span>
        </Link>

        <h1 className="mt-8 text-2xl font-semibold">Check your email</h1>
        <p className="mt-3 text-sm leading-6 text-gray-400">
          We sent a six-digit verification code to{" "}
          <span className="font-medium text-white">{email}</span>. Enter it
          below, or use the Verify email link in the message.
        </p>

        {error && (
          <p className="mt-5 rounded-lg bg-red-500/10 p-3 text-sm text-red-300">
            {error}
          </p>
        )}

        {success === "resent" && (
          <p className="mt-5 rounded-lg bg-green-500/10 p-3 text-sm text-green-300">
            A new verification email has been sent.
          </p>
        )}

        <form action={verifySignupCode} className="mt-6 space-y-4">
          <input type="hidden" name="email" value={email} />

          <label htmlFor="token" className="block text-sm text-gray-300">
            Six-digit code
          </label>
          <input
            id="token"
            name="token"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            minLength={6}
            maxLength={6}
            required
            placeholder="123456"
            className="w-full rounded-lg border border-white/10 bg-[#141414] p-4 text-center text-2xl tracking-[0.5em] outline-none focus:border-[#e6a23c]"
          />

          <FormSubmitButton
            pendingText="Verifying..."
            className="w-full rounded-lg bg-[#e6a23c] p-3 font-semibold text-black hover:bg-[#f0b650]"
          >
            Verify email
          </FormSubmitButton>
        </form>

        <form action={resendSignupCode} className="mt-4">
          <input type="hidden" name="email" value={email} />
          <FormSubmitButton
            pendingText="Sending..."
            className="w-full rounded-lg border border-white/15 p-3 text-sm hover:bg-white/5"
          >
            Resend code
          </FormSubmitButton>
        </form>
      </section>
    </main>
  );
}
