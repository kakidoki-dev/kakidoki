
import Link from "next/link";
import { login } from "../auth/actions";
import FormSubmitButton from "../../components/form-submit-button";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string; success?: string }>;
}) {
  const params = await searchParams;
  const { error, next, success } = params;

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#141414] px-6 text-white">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center">
          <Link href="/" className="text-4xl font-bold tracking-tight">
            kakidoki<span className="text-[#e6a23c]">.</span>
          </Link>
          <h1 className="mt-8 text-2xl font-semibold">Welcome back</h1>
          <p className="mt-2 text-sm text-gray-400">
            Log in to continue your reading journey.
          </p>
        </div>

        {error && (
          <p className="rounded-lg bg-red-500/10 p-3 text-sm text-red-400">
            {error}
          </p>
        )}

        {success === "password-reset" && (
          <p className="rounded-lg bg-green-500/10 p-3 text-sm text-green-300">
            Your password has been reset. Log in with your new password.
          </p>
        )}

        <form action={login} className="space-y-4">
          <input type="hidden" name="next" value={next ?? ""} />

          <input
            name="email"
            type="email"
            placeholder="Email address"
            required
            className="w-full rounded-lg border border-white/10 bg-[#202020] p-3 outline-none focus:border-[#e6a23c]"
          />

          <input
            name="password"
            type="password"
            placeholder="Password"
            required
            className="w-full rounded-lg border border-white/10 bg-[#202020] p-3 outline-none focus:border-[#e6a23c]"
          />

          <FormSubmitButton
            pendingText="Logging in..."
            className="w-full rounded-lg bg-[#e6a23c] p-3 font-semibold text-black transition hover:bg-[#f0b650]"
          >
            Log in
          </FormSubmitButton>
        </form>

        <p className="text-right text-sm">
          <Link
            href="/forgot-password"
            className="text-[#e6a23c] hover:underline"
          >
            Forgot password?
          </Link>
        </p>

        <p className="text-center text-sm text-gray-400">
          Don&apos;t have an account?{" "}
          <Link href="/register" className="text-[#e6a23c] hover:underline">
            Create one
          </Link>
        </p>
      </div>
    </main>
  );
}
