"use client";

import { useActionState, useEffect, useRef } from "react";
import { submitContact } from "./actions";
import { initialContactState } from "@/lib/contact/state";
import { LIMITS, type ContactField, firstInvalidField } from "@/lib/contact/validation";

const inputClass =
  "mt-1 block w-full rounded border border-ink-muted bg-surface px-3 py-2 text-ink aria-[invalid=true]:border-danger";

type FieldElement = HTMLInputElement | HTMLTextAreaElement;

export function ContactForm() {
  const [state, formAction, pending] = useActionState(
    submitContact,
    initialContactState,
  );
  const refs = useRef<Record<ContactField, FieldElement | null>>({
    name: null,
    email: null,
    message: null,
  });

  // Runs after every new result; `state` changes identity on each submission.
  useEffect(() => {
    if (state.status !== "error") return;
    const field = firstInvalidField(state.errors);
    if (field) refs.current[field]?.focus();
  }, [state]);

  const describedBy = (field: ContactField) =>
    state.errors[field] ? `${field}-error` : undefined;

  const errorText = (field: ContactField) =>
    state.errors[field] ? (
      <p
        id={`${field}-error`}
        role="alert"
        className="mt-1 text-sm text-danger"
      >
        {state.errors[field]}
      </p>
    ) : null;

  return (
    <form action={formAction} noValidate className="mt-8 space-y-6">
      {/* Always rendered so assistive tech registers the live region before it changes. */}
      <div role="status" className="text-brand">
        {state.status === "success"
          ? "Your message passed validation, but sending is not set up yet, so it was not delivered."
          : null}
      </div>

      <div>
        <label htmlFor="name" className="block font-medium">
          Name
        </label>
        <input
          ref={(el) => {
            refs.current.name = el;
          }}
          id="name"
          name="name"
          type="text"
          autoComplete="name"
          maxLength={LIMITS.name.max}
          defaultValue={state.values.name}
          aria-invalid={state.errors.name ? true : undefined}
          aria-describedby={describedBy("name")}
          className={inputClass}
        />
        {errorText("name")}
      </div>

      <div>
        <label htmlFor="email" className="block font-medium">
          Email
        </label>
        <input
          ref={(el) => {
            refs.current.email = el;
          }}
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          maxLength={LIMITS.email.max}
          defaultValue={state.values.email}
          aria-invalid={state.errors.email ? true : undefined}
          aria-describedby={describedBy("email")}
          className={inputClass}
        />
        {errorText("email")}
      </div>

      <div>
        <label htmlFor="message" className="block font-medium">
          Message
        </label>
        <textarea
          ref={(el) => {
            refs.current.message = el;
          }}
          id="message"
          name="message"
          rows={6}
          maxLength={LIMITS.message.max}
          defaultValue={state.values.message}
          aria-invalid={state.errors.message ? true : undefined}
          aria-describedby={describedBy("message")}
          className={inputClass}
        />
        {errorText("message")}
      </div>

      <button
        type="submit"
        disabled={pending}
        className="rounded bg-brand px-5 py-2 font-medium text-brand-ink disabled:opacity-50"
      >
        {pending ? "Sending..." : "Send message"}
      </button>
    </form>
  );
}
