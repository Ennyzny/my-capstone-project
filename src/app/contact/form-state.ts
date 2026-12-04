import {
  type ContactErrors,
  type ContactValues,
  validateContact,
} from "./validation";

export type ContactFormState = {
  status: "idle" | "error" | "success";
  values: ContactValues;
  errors: ContactErrors;
  // Increments on every submission so the client can re-focus after repeated failures.
  attempt: number;
};

export const initialContactState: ContactFormState = {
  status: "idle",
  values: { name: "", email: "", message: "" },
  errors: {},
  attempt: 0,
};

function readString(data: FormData, key: string): string {
  const value = data.get(key);
  return typeof value === "string" ? value : "";
}

export function evaluateSubmission(
  previous: ContactFormState,
  data: FormData,
): ContactFormState {
  const values: ContactValues = {
    name: readString(data, "name"),
    email: readString(data, "email"),
    message: readString(data, "message"),
  };
  const errors = validateContact(values);
  const attempt = previous.attempt + 1;

  if (Object.keys(errors).length > 0) {
    return { status: "error", values, errors, attempt };
  }
  return {
    status: "success",
    values: { name: "", email: "", message: "" },
    errors: {},
    attempt,
  };
}
