'use client';

// Permission: which role opens what, at a glance. Changed on the Role page.

import Link from 'next/link';
import { Check, Minus } from 'lucide-react';
import { Note } from '@/components/admin/chips';
import { PageShell } from '@/components/shell/page-shell';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import { describeError } from '@/lib/describe-error';
import { displayText } from '@/lib/format';
import { useRoleBoard } from '@/lib/hooks/admin-management';

export default function PermissionsPage() {
  const query = useRoleBoard('roles');
  const board = query.data;
  return (
    <PageShell title="Permissions" subtitle="What each role can open, at a glance">
      <Note className="mb-4">
        Every permission and the roles that have it. Change them on the{' '}
        <Link href="/roles" className="font-semibold underline-offset-2 hover:underline">
          Role
        </Link>{' '}
        page.
      </Note>
      <div className="overflow-hidden rounded-[14px] border border-border bg-surface">
        {query.isLoading ? (
          <LoadingState label="Loading permissions…" />
        ) : query.isError ? (
          <ErrorState description={describeError(query.error)} onRetry={() => void query.refetch()} />
        ) : !board || board.roles.length === 0 ? (
          <EmptyState title="No roles" />
        ) : (
          <Table>
            <THead>
              <tr>
                <TH>Permission</TH>
                {board.roles.map((r) => (
                  <TH key={r.id} align="center">
                    <span style={{ color: `color-mix(in srgb, ${r.color} 80%, var(--fg))` }}>{displayText(r.name)}</span>
                  </TH>
                ))}
              </tr>
            </THead>
            <tbody>
              {board.permissions.map((p) => (
                <TR key={p.key}>
                  <TD>
                    <p className="font-semibold">{p.label}</p>
                    {p.description ? <p className="text-[11.5px] text-fg-muted">{p.description}</p> : null}
                  </TD>
                  {board.roles.map((r) => (
                    <TD key={r.id} align="center">
                      {r.permissions.includes(p.key) ? (
                        <span className="inline-flex size-6 items-center justify-center rounded-full bg-success-soft text-success">
                          <Check size={14} strokeWidth={3} aria-label="Yes" />
                        </span>
                      ) : (
                        <span className="inline-flex size-6 items-center justify-center rounded-full bg-surface-sunken text-fg-subtle">
                          <Minus size={13} aria-label="No" />
                        </span>
                      )}
                    </TD>
                  ))}
                </TR>
              ))}
            </tbody>
          </Table>
        )}
      </div>
    </PageShell>
  );
}
