"use server";

import { type ContactFormState, evaluateSubmission } from "./form-state";

export async function submitContact(
  previous: ContactFormState,
  formData: FormData,
): Promise<ContactFormState> {
  // Server-side validation: never trust the browser.
  const next = evaluateSubmission(previous, formData);

  if (next.status === "success") {
    // TODO: delivery is NOT implemented. This is a stub: the message is validated
    // and then discarded, yet the UI still shows a success confirmation.
    // Send an email or store it in a database here. Do not log submitted values.
  }

  return next;
}
