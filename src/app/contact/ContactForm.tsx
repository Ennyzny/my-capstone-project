"use client";

import { useActionState, useEffect, useRef } from "react";
import { submitContact } from "./actions";
import { initialContactState } from "./form-state";
import { type ContactField, firstInvalidField } from "./validation";

const inputClass =
  "mt-1 block w-full rounded border border-zinc-400 bg-white px-3 py-2 text-black aria-[invalid=true]:border-red-700 dark:bg-zinc-900 dark:text-white";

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
        className="mt-1 text-sm text-red-700 dark:text-red-400"
      >
        {state.errors[field]}
      </p>
    ) : null;

  return (
    <form action={formAction} noValidate className="mt-8 space-y-6">
      {/* Always rendered so assistive tech registers the live region before it changes. */}
      <div role="status" className="text-green-800 dark:text-green-400">
        {state.status === "success"
          ? "Thank you. Your message has been received."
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
        className="rounded bg-black px-5 py-2 font-medium text-white disabled:opacity-50 dark:bg-white dark:text-black"
      >
        {pending ? "Sending..." : "Send message"}
      </button>
    </form>
  );
}
