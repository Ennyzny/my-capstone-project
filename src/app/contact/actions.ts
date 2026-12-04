"use server";

export type ContactState = {
  status: "idle" | "success" | "error";
  message?: string;
  errors?: Partial<Record<"name" | "email" | "message", string>>;
  values?: { name: string; email: string; message: string };
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function submitContact(
  _prev: ContactState,
  formData: FormData,
): Promise<ContactState> {
  const values = {
    name: String(formData.get("name") ?? "").trim(),
    email: String(formData.get("email") ?? "").trim(),
    message: String(formData.get("message") ?? "").trim(),
  };
  const errors: NonNullable<ContactState["errors"]> = {};

  if (!values.name) errors.name = "Please enter your name.";
  else if (values.name.length > 100) errors.name = "Name is too long.";
  if (!EMAIL_RE.test(values.email)) errors.email = "Please enter a valid email address.";
  if (values.message.length < 10) errors.message = "Message must be at least 10 characters.";
  else if (values.message.length > 2000) errors.message = "Message is too long.";

  if (Object.keys(errors).length > 0) {
    return { status: "error", errors, values };
  }

  // TODO: deliver the message (email service, database, etc.).
  console.log("Contact form submission:", values);

  return { status: "success", message: "Thank you! Your message has been sent." };
}
