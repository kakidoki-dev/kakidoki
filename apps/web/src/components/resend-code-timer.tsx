"use client";

import { useEffect, useState } from "react";
import FormSubmitButton from "./form-submit-button";

const COOLDOWN_MS = 300_000;

export default function ResendCodeTimer({
  action,
  email,
  next,
  resendKey,
}: {
  action: (formData: FormData) => void | Promise<void>;
  email: string;
  next: string;
  resendKey?: string;
}) {
  const storageKey = `kakidoki:otp-resend:${email.toLowerCase()}`;
  const [deadline, setDeadline] = useState<number | null>(null);
  const [now, setNow] = useState(0);

  useEffect(() => {
    if (!email) return;

    let savedDeadline = Number(window.localStorage.getItem(storageKey));
    const consumedKey = window.localStorage.getItem(`${storageKey}:resend-key`);

    if (resendKey && resendKey !== consumedKey) {
      savedDeadline = Date.now() + COOLDOWN_MS;
      window.localStorage.setItem(storageKey, String(savedDeadline));
      window.localStorage.setItem(`${storageKey}:resend-key`, resendKey);
    } else if (!savedDeadline || savedDeadline <= Date.now()) {
      savedDeadline = Date.now() + COOLDOWN_MS;
      window.localStorage.setItem(storageKey, String(savedDeadline));
    }

    const initialize = window.setTimeout(() => {
      setDeadline(savedDeadline);
      setNow(Date.now());
    }, 0);

    return () => window.clearTimeout(initialize);
  }, [email, resendKey, storageKey]);

  useEffect(() => {
    if (deadline === null) return;

    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [deadline]);

  const secondsLeft =
    deadline === null ? 300 : Math.max(0, Math.ceil((deadline - now) / 1000));
  const resendEnabled = secondsLeft === 0;
  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;

  if (!email) {
    return (
      <p className="text-center text-sm text-ink-muted">
        Return to signup and enter your email to request another code.
      </p>
    );
  }

  return (
    <div className="space-y-3 text-center">
      {!resendEnabled && (
        <p className="text-sm text-ink-muted" aria-live="polite">
          Resend code in {minutes}:{String(seconds).padStart(2, "0")}
        </p>
      )}

      <form action={action}>
        <input type="hidden" name="email" value={email} />
        <input type="hidden" name="next" value={next} />
        <FormSubmitButton
          pendingText="Sending..."
          disabled={!resendEnabled}
          className="w-full rounded-lg border border-ink/15 p-3 font-semibold transition hover:bg-ink/5 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Resend code
        </FormSubmitButton>
      </form>
    </div>
  );
}
