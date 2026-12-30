"use client";

import { useFormStatus } from "react-dom";
import type { ReactNode } from "react";

type FormSubmitButtonProps = {
  children: ReactNode;
  pendingText: string;
  className?: string;
};

export default function FormSubmitButton({
  children,
  pendingText,
  className = "",
}: FormSubmitButtonProps) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      aria-live="polite"
      className={`${className} disabled:cursor-wait disabled:opacity-70`}
    >
      <span className="inline-flex items-center justify-center gap-2">
        {pending && (
          <span
            aria-hidden="true"
            className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent"
          />
        )}
        {pending ? pendingText : children}
      </span>
    </button>
  );
}
