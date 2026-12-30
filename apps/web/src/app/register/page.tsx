
import Link from "next/link";
import { register } from "@/app/auth/actions";
import FormSubmitButton from "../../components/form-submit-button";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#141414] px-6 text-white">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center">
          <Link href="/" className="text-4xl font-bold tracking-tight">
            kakidoki<span className="text-[#e6a23c]">.</span>
          </Link>
          <h1 className="mt-8 text-2xl font-semibold">Create your account</h1>
          <p className="mt-2 text-sm text-gray-400">
            Start tracking and sharing your reading journey.
          </p>
        </div>

        {error && (
          <p className="rounded-lg bg-red-500/10 p-3 text-sm text-red-400">
            {error}
          </p>
        )}

        <form action={register} className="space-y-4">
          <input
            name="displayName"
            type="text"
            placeholder="Display name"
            required
            className="w-full rounded-lg border border-white/10 bg-[#202020] p-3 outline-none focus:border-[#e6a23c]"
          />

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
            placeholder="Password (at least 8 characters)"
            minLength={8}
            required
            className="w-full rounded-lg border border-white/10 bg-[#202020] p-3 outline-none focus:border-[#e6a23c]"
          />

          <FormSubmitButton
            pendingText="Creating account..."
            className="w-full rounded-lg bg-[#e6a23c] p-3 font-semibold text-black transition hover:bg-[#f0b650]"
          >
            Create account
          </FormSubmitButton>
        </form>

        <p className="text-center text-sm text-gray-400">
          Already have an account?{" "}
          <Link href="/login" className="text-[#e6a23c] hover:underline">
            Log in
          </Link>
        </p>
      </div>
    </main>
  );
}
