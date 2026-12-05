// Pure validation for the contact form. No React/Next imports so it is unit-testable.

export const LIMITS = {
  name: { min: 2, max: 80 },
  email: { max: 254 },
  message: { min: 10, max: 1000 },
} as const;

export type ContactField = "name" | "email" | "message";

export type ContactValues = Record<ContactField, string>;

export type ContactErrors = Partial<Record<ContactField, string>>;

export const FIELD_ORDER: readonly ContactField[] = ["name", "email", "message"];

// Pragmatic format check: non-empty local part, one "@", dotted domain with a
// 2+ letter TLD, no whitespace. Not a full RFC 5322 parser by design.
const EMAIL_PATTERN =
  /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)*\.[A-Za-z]{2,}$/;

export function validateContact(input: ContactValues): ContactErrors {
  const errors: ContactErrors = {};

  const name = input.name.trim();
  if (name.length === 0) {
    errors.name = "Enter your name.";
  } else if (name.length < LIMITS.name.min) {
    errors.name = `Name must be at least ${LIMITS.name.min} characters.`;
  } else if (name.length > LIMITS.name.max) {
    errors.name = `Name must be at most ${LIMITS.name.max} characters.`;
  }

  const email = input.email.trim();
  if (email.length === 0) {
    errors.email = "Enter your email address.";
  } else if (email.length > LIMITS.email.max) {
    errors.email = `Email must be at most ${LIMITS.email.max} characters.`;
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = "Enter a valid email address, for example name@example.com.";
  }

  const message = input.message.trim();
  if (message.length === 0) {
    errors.message = "Enter a message.";
  } else if (message.length < LIMITS.message.min) {
    errors.message = `Message must be at least ${LIMITS.message.min} characters.`;
  } else if (message.length > LIMITS.message.max) {
    errors.message = `Message must be at most ${LIMITS.message.max} characters.`;
  }

  return errors;
}

export function firstInvalidField(errors: ContactErrors): ContactField | null {
  return FIELD_ORDER.find((field) => errors[field] !== undefined) ?? null;
}
