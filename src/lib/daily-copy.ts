// The words for an app business's daily copy (pos-backend D82, data-copy-admin.ts): what it saves here once a day.
// Written once, so its own page, its row in the list and the CSV say the same.

import type { CopyDetail, CopyStatus } from '@/lib/api/types';

export type CopyState = 'CLOSED' | 'NO' | 'NO_ANSWER' | 'NOT_SAVED' | 'FIRST_COPY' | 'SAVED_SHORT' | 'SAVED';

/** Closed comes first: whatever its owner answered and its phone saved before, nothing is saved now. */
export function copyState(c: Pick<CopyDetail, 'on' | 'answer' | 'held' | 'complete' | 'warning'>): CopyState {
  if (!c.on) return 'CLOSED';
  if (c.answer === 'NO') return 'NO';
  if (c.answer === null) return 'NO_ANSWER';
  if (c.held === null) return 'NOT_SAVED';
  if (!c.complete) return 'FIRST_COPY';
  return c.warning === 'SHORT' || c.held.skipped > 0 ? 'SAVED_SHORT' : 'SAVED';
}

/** Why a business in the list has no saved copy, in a few words. The phone reports a yes or a no, never that it asked. */
export function notSavedText(answer: CopyStatus['answer']): string {
  if (answer === 'NO') return 'Said no';
  return answer === 'YES' ? 'Not yet' : 'No answer yet';
}
