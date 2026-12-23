// The words for a business wherever one is named (pos-backend business-scope.ts).

import type { BusinessKind, BusinessStatus } from '@/lib/api/types';
import { displayText } from '@/lib/format';

export const KIND_LABEL: Record<BusinessKind, string> = { APP: 'App', WEB: 'Web' };

/** Suspended or closed: an app business's activation key is deactivated until it is open again. */
export const isHeld = (b: { status: BusinessStatus }): boolean => b.status === 'SUSPENDED' || b.status === 'CLOSED';

/** Its name, or what it goes by once its details were erased: its Business Key, else the start of its ID. */
export function businessName(b: { id: string; name: string | null; businessKey?: string | null }): string {
  return b.name?.trim() ? displayText(b.name) : `Business ${b.businessKey ?? b.id.slice(0, 8)}`;
}
