"use server";

import { type ContactFormState, evaluateSubmission } from "@/lib/contact/state";

export async function submitContact(
  previous: ContactFormState,
  formData: FormData,
): Promise<ContactFormState> {
  // Server-side validation: never trust the browser.
  const next = evaluateSubmission(previous, formData);

  if (next.status === "success") {
    // TODO: delivery is NOT implemented. This is a stub: the message is validated
    // and then discarded, so the UI says plainly that it was not delivered.
    // Send an email or store it in a database here. Do not log submitted values.
  }

  return next;
}
