// The sentence to show for a failed request. pos-business keeps its own in
// src/lib/hooks/menu.ts, beside menu-only cases this admin does not have; the
// general rule is the same: the server's own words, else a plain fallback.

import { ApiError } from '@/lib/api/client';

export function describeError(e: unknown): string {
  if (e instanceof ApiError) return e.message;
  return 'Something went wrong. Please try again.';
}

export interface FormErrors {
  /** Field name → the server's own sentence for it. */
  fields: Record<string, string>;
  /** The sentence for the whole form, or null when a field claimed it. */
  message: string | null;
}

/**
 * Split a failed save into "what to put on which field" and "what to say".
 * pos-backend names the field two ways: `details.fields` (zod, 422) and
 * `details.field` with the message (one field, 400 or 409), as the sign-in
 * screen's `apiErrorParts` reads them.
 */
export function formErrors(err: unknown, fallback: string): FormErrors {
  if (!(err instanceof ApiError)) return { fields: {}, message: fallback };
  const fields = err.fieldErrors();
  const named = err.conflictField;
  if (named && !fields[named] && err.serverMessage) fields[named] = err.serverMessage;
  return { fields, message: Object.keys(fields).length > 0 ? null : (err.serverMessage ?? fallback) };
}
