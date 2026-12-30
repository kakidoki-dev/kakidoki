import Link from "next/link";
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
    <main className="flex min-h-screen items-center justify-center bg-[#141414] px-6 text-white">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <Link href="/" className="text-4xl font-bold tracking-tight">
            kakidoki<span className="text-[#e6a23c]">.</span>
          </Link>
          <h1 className="mt-8 text-2xl font-semibold">
            Choose a new password
          </h1>
        </div>

        {error && (
          <p className="rounded-lg bg-red-500/10 p-3 text-sm text-red-400">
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
            className="w-full rounded-lg border border-white/10 bg-[#202020] p-3 outline-none focus:border-[#e6a23c]"
          />

          <input
            name="confirmPassword"
            type="password"
            placeholder="Confirm new password"
            minLength={8}
            autoComplete="new-password"
            required
            className="w-full rounded-lg border border-white/10 bg-[#202020] p-3 outline-none focus:border-[#e6a23c]"
          />

          <button className="w-full rounded-lg bg-[#e6a23c] p-3 font-semibold text-black transition hover:bg-[#f0b650]">
            Save new password
          </button>
        </form>
      </div>
    </main>
  );
}
