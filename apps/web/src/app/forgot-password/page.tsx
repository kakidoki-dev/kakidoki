import Link from "next/link";
import { requestPasswordReset } from "../auth/actions";

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sent?: string }>;
}) {
  const { error, sent } = await searchParams;

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#141414] px-6 text-white">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <Link href="/" className="text-4xl font-bold tracking-tight">
            kakidoki<span className="text-[#e6a23c]">.</span>
          </Link>
          <h1 className="mt-8 text-2xl font-semibold">Forgot password?</h1>
          <p className="mt-2 text-sm text-gray-400">
            Enter your account email and we’ll send a reset link if it matches
            an account.
          </p>
        </div>

        {error && (
          <p className="rounded-lg bg-red-500/10 p-3 text-sm text-red-400">
            {error}
          </p>
        )}

        {sent === "true" && (
          <p className="rounded-lg bg-green-500/10 p-3 text-sm text-green-300">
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
            className="w-full rounded-lg border border-white/10 bg-[#202020] p-3 outline-none focus:border-[#e6a23c]"
          />

          <button className="w-full rounded-lg bg-[#e6a23c] p-3 font-semibold text-black transition hover:bg-[#f0b650]">
            Send reset link
          </button>
        </form>

        <p className="text-center text-sm text-gray-400">
          <Link href="/login" className="text-[#e6a23c] hover:underline">
            Back to login
          </Link>
        </p>
      </div>
    </main>
  );
}
