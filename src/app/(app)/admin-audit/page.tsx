'use client';

import { ArrowRight } from 'lucide-react';
import { AuditList } from '@/components/admin/audit-list';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import type { AuditEntry } from '@/lib/api/types';
import { displayText, formatDateTime } from '@/lib/format';

export default function AuditLogsPage() {
  return (
    <AuditList
      title="Audit Logs"
      subtitle="Privileged changes made in the console"
      searchPlaceholder="Search audit log…"
      exportName="admin-audit-logs.csv"
    >
      {(rows) => (
        <Table>
          <THead>
            <tr>
              <TH>When</TH>
              <TH>Admin</TH>
              <TH>Action</TH>
              <TH>Entity</TH>
              <TH>Change</TH>
              <TH className="hidden xl:table-cell">IP</TH>
            </tr>
          </THead>
          <tbody>
            {rows.map((e) => (
              <TR key={e.id}>
                <TD className="whitespace-nowrap text-[12px] text-fg-muted">{formatDateTime(e.at)}</TD>
                <TD className="whitespace-nowrap font-semibold">{displayText(e.actorName)}</TD>
                <TD className="whitespace-nowrap font-mono text-[12px] text-primary">{e.action}</TD>
                <TD className="max-w-72 truncate" title={displayText(e.entityLabel)}>
                  {e.entityType}: {displayText(e.entityLabel)}
                </TD>
                <TD>
                  <Changes changes={e.changes} />
                </TD>
                <TD className="hidden whitespace-nowrap font-mono text-[11.5px] text-fg-muted xl:table-cell">{e.ipAddress ?? '—'}</TD>
              </TR>
            ))}
          </tbody>
        </Table>
      )}
    </AuditList>
  );
}

function Changes({ changes }: { changes: AuditEntry['changes'] }) {
  if (changes.length === 0) return <span className="text-fg-muted">—</span>;
  return (
    <ul className="space-y-1">
      {changes.map((c) => (
        <li key={c.field} className="flex flex-wrap items-center gap-1.5 text-[12px]">
          <span className="text-fg-muted">{c.field}:</span>
          <span className="rounded-[6px] bg-danger-soft px-1.5 py-0.5 font-mono text-[11px] text-danger line-through">{displayText(c.before)}</span>
          <ArrowRight size={12} className="text-fg-subtle" />
          <span className="rounded-[6px] bg-success-soft px-1.5 py-0.5 font-mono text-[11px] text-success">{displayText(c.after)}</span>
        </li>
      ))}
    </ul>
  );
}
