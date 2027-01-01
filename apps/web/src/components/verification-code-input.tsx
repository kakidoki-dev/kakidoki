"use client";

import { useState, type ChangeEvent, type ClipboardEvent } from "react";

const codeLength = 6;

export default function VerificationCodeInput() {
  const [code, setCode] = useState("");
  const [focused, setFocused] = useState(false);

  function updateCode(value: string) {
    setCode(value.replace(/\D/g, "").slice(0, codeLength));
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    updateCode(event.target.value);
  }

  function handlePaste(event: ClipboardEvent<HTMLInputElement>) {
    event.preventDefault();
    updateCode(event.clipboardData.getData("text"));
  }

  const activeIndex = Math.min(code.length, codeLength - 1);

  return (
    <div className="relative mx-auto w-full max-w-[344px]">
      <div aria-hidden="true" className="grid grid-cols-6 gap-2">
        {Array.from({ length: codeLength }, (_, index) => (
          <span
            key={index}
            className={`flex h-12 items-center justify-center rounded-md border bg-canvas text-2xl font-semibold ${
              focused && index === activeIndex
                ? "border-accent ring-1 ring-accent/30"
                : "border-ink/20"
            }`}
          >
            {code[index] ?? ""}
          </span>
        ))}
      </div>

      <input
        name="token"
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]{6}"
        maxLength={codeLength}
        aria-label="Six-digit verification code"
        required
        autoFocus
        value={code}
        onChange={handleChange}
        onPaste={handlePaste}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className="absolute inset-0 h-full w-full cursor-text opacity-0"
      />
    </div>
  );
}
