"use client";

import { useFormStatus } from "react-dom";
import type { ReactNode } from "react";

type FormSubmitButtonProps = {
  children: ReactNode;
  pendingText: string;
  className?: string;
  disabled?: boolean;
};

export default function FormSubmitButton({
  children,
  pendingText,
  className = "",
  disabled = false,
}: FormSubmitButtonProps) {
  const { pending } = useFormStatus();
  const isDisabled = pending || disabled;

  return (
    <button
      type="submit"
      disabled={isDisabled}
      aria-live="polite"
      className={`${className} disabled:cursor-not-allowed disabled:opacity-50`}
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
