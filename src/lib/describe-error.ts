// The sentence to show for a failed request. pos-business keeps its own in
// src/lib/hooks/menu.ts, beside menu-only cases this admin does not have; the
// general rule is the same: the server's own words, else a plain fallback.

import { ApiError } from '@/lib/api/client';

export function describeError(e: unknown): string {
  if (e instanceof ApiError) return e.message;
  return 'Something went wrong. Please try again.';
}
