import type { Metadata } from "next";
import { ContactForm } from "./ContactForm";

export const metadata: Metadata = {
  title: "Contact | EkoTrstika",
  description: "Send a message to EkoTrstika.",
};

export default function ContactPage() {
  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-6 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Contact us</h1>
      <p className="mt-2 text-zinc-600 dark:text-zinc-400">
        All fields are required.
      </p>
      <ContactForm />
    </main>
  );
}
