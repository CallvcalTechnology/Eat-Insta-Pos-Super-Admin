// What admins did to one record, newest first: the Activity tab of a business and of a user.

import { ActivityDot, CategoryChip } from '@/components/admin/activity-dot';
import { SectionCard } from '@/components/frame/detail-page';
import { EmptyState } from '@/components/ui/states';
import { actionText } from '@/lib/admin-actions';
import type { AuditEntry } from '@/lib/api/types';
import { displayText, formatDateTime } from '@/lib/format';

export function ActivityList({ items, empty }: { items: readonly AuditEntry[]; empty: string }) {
  return (
    <SectionCard title="Activity" flush>
      {items.length === 0 ? (
        <EmptyState title="No activity" description={empty} />
      ) : (
        <ul className="divide-y divide-border">
          {items.map((e) => (
            <li key={e.id} className="flex items-start gap-3 px-5 py-3">
              <ActivityDot category={e.category} className="mt-0.5" />
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold text-fg">{actionText(e.action)}</p>
                <p className="text-[12px] text-fg-muted [overflow-wrap:anywhere]">
                  {displayText(e.actorName)}
                  {e.changes.map((c) => ` · ${c.field}: ${displayText(c.before)} → ${displayText(c.after)}`).join('')}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-[11.5px] text-fg-muted">{formatDateTime(e.at)}</p>
                <CategoryChip category={e.category} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  );
}
