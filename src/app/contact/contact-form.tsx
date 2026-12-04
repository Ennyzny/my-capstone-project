"use client";

import { useActionState } from "react";
import { submitContact, type ContactState } from "./actions";

const initialState: ContactState = { status: "idle" };

const field =
  "w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-black dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50";

export default function ContactForm() {
  const [state, action, pending] = useActionState(submitContact, initialState);

  if (state.status === "success") {
    return (
      <p role="status" className="rounded-md bg-green-100 p-4 text-green-900">
        {state.message}
      </p>
    );
  }

  return (
    <form action={action} noValidate className="flex w-full flex-col gap-4">
      <label className="flex flex-col gap-1">
        <span className="font-medium">Name</span>
        <input name="name" required autoComplete="name" defaultValue={state.values?.name} className={field} />
        {state.errors?.name && <span role="alert" className="text-sm text-red-600">{state.errors.name}</span>}
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-medium">Email</span>
        <input name="email" type="email" required autoComplete="email" defaultValue={state.values?.email} className={field} />
        {state.errors?.email && <span role="alert" className="text-sm text-red-600">{state.errors.email}</span>}
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-medium">Message</span>
        <textarea name="message" required rows={6} defaultValue={state.values?.message} className={field} />
        {state.errors?.message && <span role="alert" className="text-sm text-red-600">{state.errors.message}</span>}
      </label>
      <button
        type="submit"
        disabled={pending}
        className="h-12 rounded-full bg-foreground px-5 font-medium text-background disabled:opacity-60"
      >
        {pending ? "Sending..." : "Send message"}
      </button>
    </form>
  );
}
