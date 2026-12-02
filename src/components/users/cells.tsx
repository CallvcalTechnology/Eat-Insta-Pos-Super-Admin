// How an account looks in every list and page. Written once (All, Blocked and Deleted Users, a
// business's members, a user's page).

import { Avatar } from '@/components/shell/avatar';
import { RecordLink } from '@/components/shell/record-link';
import { Badge } from '@/components/ui/badge';
import type { AccountStatus, SignInProvider, UserSummary } from '@/lib/api/types';
import { displayText, formatPhone } from '@/lib/format';

export function AccountStatusBadge({ status }: { status: AccountStatus }) {
  if (status === 'ACTIVE') return <Badge tone="success">Active</Badge>;
  if (status === 'BLOCKED') return <Badge tone="danger">Blocked</Badge>;
  return <Badge tone="neutral">Deleted</Badge>;
}

const PROVIDERS: Record<SignInProvider, string> = { PHONE_OTP: 'Mobile', PASSWORD: 'Email', GOOGLE: 'Google', APPLE: 'Apple' };
export const signInText = (providers: readonly SignInProvider[]): string => providers.map((p) => PROVIDERS[p]).join(', ') || '—';

export const loginText = (u: Pick<UserSummary, 'email' | 'phone'>): string => (u.email ? displayText(u.email) : formatPhone(u.phone));

export function UserCell({ user: u }: { user: Pick<UserSummary, 'id' | 'name' | 'email' | 'phone' | 'isAdmin'> }) {
  return (
    <div className="flex items-center gap-2.5">
      <Avatar name={u.name} />
      <div className="min-w-0">
        <p className="flex items-center gap-1.5">
          <RecordLink href={`/users/${u.id}`} className="truncate font-bold">
            {displayText(u.name)}
          </RecordLink>
          {u.isAdmin ? (
            <span className="shrink-0 rounded-[6px] bg-primary-soft px-1 py-px text-[9.5px] font-bold uppercase text-primary-soft-fg" title="Managed in Admin Management">
              Admin
            </span>
          ) : null}
        </p>
        <p className="truncate text-[11.5px] text-fg-muted">{loginText(u)}</p>
      </div>
    </div>
  );
}

export function BusinessesCell({ businesses }: { businesses: UserSummary['businesses'] }) {
  const [first, ...rest] = businesses;
  if (!first) return <span className="text-fg-muted">None</span>;
  return (
    <div className="min-w-0">
      <RecordLink href={`/businesses/${first.id}`} className="block truncate font-semibold">
        {displayText(first.name)}
      </RecordLink>
      <p className="truncate text-[10.5px] text-fg-muted">{[first.role ? displayText(first.role) : null, rest.length > 0 ? `+${rest.length} more` : null].filter(Boolean).join(' · ')}</p>
    </div>
  );
}
