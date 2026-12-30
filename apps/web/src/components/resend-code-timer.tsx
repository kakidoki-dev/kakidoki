"use client";

import { useEffect, useState } from "react";
import FormSubmitButton from "./form-submit-button";

export default function ResendCodeTimer({
  action,
  email,
}: {
  action: (formData: FormData) => void | Promise<void>;
  email: string;
}) {
  const [secondsLeft, setSecondsLeft] = useState(300);
  const resendEnabled = secondsLeft <= 0;

  useEffect(() => {
    if (resendEnabled) return;

    const timer = window.setTimeout(() => {
      setSecondsLeft((seconds) => seconds - 1);
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [resendEnabled, secondsLeft]);

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;

  return (
    <div className="space-y-3 text-center">
      {!resendEnabled && (
        <p className="text-sm text-gray-400" aria-live="polite">
          Resend code in {minutes}:{String(seconds).padStart(2, "0")}
        </p>
      )}

      <form action={action}>
        <input type="hidden" name="email" value={email} />
        <FormSubmitButton
          pendingText="Sending..."
          disabled={!resendEnabled}
          className="w-full rounded-lg border border-white/15 p-3 font-semibold transition hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Resend code
        </FormSubmitButton>
      </form>
    </div>
  );
}
