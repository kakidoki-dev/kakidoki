"use client";

import { useState } from "react";
import PhoneInput, { type Value } from "react-phone-number-input";
import FormSubmitButton from "./form-submit-button";
import { updateAccountPhone } from "../app/auth/actions";

export default function PhoneNumberField({
  initialValue,
}: {
  initialValue?: string | null;
}) {
  const [value, setValue] = useState<Value | undefined>(
    initialValue ?? undefined
  );

  return (
    <form action={updateAccountPhone} className="mt-5 space-y-4">
      <label
        className="block text-sm text-ink-soft"
        htmlFor="phone-number"
      >
        Phone number
      </label>

      <PhoneInput
        id="phone-number"
        className="phone-input"
        defaultCountry="PH"
        international
        withCountryCallingCode
        value={value}
        onChange={setValue}
      />

      <input type="hidden" name="phoneNumber" value={value ?? ""} />

      <FormSubmitButton
        pendingText="Saving..."
        className="rounded-lg bg-accent px-5 py-2 font-semibold text-black hover:bg-accent-hover">
        Save phone number
      </FormSubmitButton>
    </form>
  );
}
