// The sentence to show for a failed request. pos-business keeps its own in
// src/lib/hooks/menu.ts, beside menu-only cases this admin does not have; the
// general rule is the same: the server's words where they are meant for a
// person, else our own.

import { ApiError } from '@/lib/api/client';

/** Our wording for a failure we cannot put into words of its own. */
export const SOMETHING_WENT_WRONG = 'Something went wrong. Please try again.';

/**
 * What to put in an error card or a toast.
 *
 * A 4xx is the range pos-backend words FOR A PERSON ("This store is not
 * yours", "Too many tries"), and a failure with no answer at all carries this
 * client's own sentence ("Could not reach the server"), so both are shown as
 * they are.
 *
 * A 5xx is not. pos-backend replaces a 5xx message with one of its own ONLY
 * when `NODE_ENV=production` (src/http/middleware.ts), so against a staging or
 * a local server the body can carry the exception's own text — a query, a path,
 * a stack's first line — and that must never land in front of an owner or an
 * admin. Nor must a status neither we nor the server explained. Both get
 * `fallback`, the caller's own wording for what was being done.
 */
export function describeError(e: unknown, fallback = SOMETHING_WENT_WRONG): string {
  if (!(e instanceof ApiError)) return fallback;
  if (e.status === 0) return e.message;
  if (e.status >= 400 && e.status < 500) return e.message;
  return fallback;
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
 *
 * Only a 4xx's sentence is used, on a field or on the form, for the reason
 * `describeError` gives: a 5xx's text is the server's own and not ours to show.
 */
export function formErrors(err: unknown, fallback: string): FormErrors {
  if (!(err instanceof ApiError)) return { fields: {}, message: fallback };
  const worded = err.status >= 400 && err.status < 500;
  const fields = worded ? err.fieldErrors() : {};
  const named = err.conflictField;
  if (worded && named && !fields[named] && err.serverMessage) fields[named] = err.serverMessage;
  return { fields, message: Object.keys(fields).length > 0 ? null : worded ? (err.serverMessage ?? fallback) : fallback };
}
