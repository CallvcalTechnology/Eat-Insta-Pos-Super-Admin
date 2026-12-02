'use client';

import { ActivityDot, CategoryChip } from '@/components/admin/activity-dot';
import { AuditList } from '@/components/admin/audit-list';
import { Avatar } from '@/components/shell/avatar';
import { actionText } from '@/lib/admin-actions';
import { displayText, formatDateTime } from '@/lib/format';

export default function AdminActivityPage() {
  return (
    <AuditList
      bare
      title="Admin Activity"
      subtitle="Recent actions performed by admin console members"
      searchPlaceholder="Search actions, admins…"
      exportName="admin-activity.csv"
    >
      {(rows) => (
        <ol className="relative ml-4 mt-2 border-l-2 border-border pl-6">
          {rows.map((e) => (
            <li key={e.id} className="relative pb-5 last:pb-0">
              <ActivityDot category={e.category} className="absolute -left-[35px] top-1.5 border-2 border-bg" />
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Avatar name={e.actorName} className="size-8 text-[11px]" />
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-semibold text-fg">{actionText(e.action)}</p>
                    <p className="mt-0.5 truncate text-[12px] text-fg-muted">
                      {[displayText(e.actorName), displayText(e.entityLabel), e.ipAddress].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-[11.5px] text-fg-muted">{formatDateTime(e.at)}</p>
                  <span className="mt-1 inline-block">
                    <CategoryChip category={e.category} />
                  </span>
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
    </AuditList>
  );
}
