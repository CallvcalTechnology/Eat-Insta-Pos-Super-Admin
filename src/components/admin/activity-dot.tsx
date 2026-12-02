import { CATEGORIES } from '@/lib/admin-actions';
import type { AuditCategory } from '@/lib/api/types';
import { cn } from '@/lib/utils';

/** A category's colour, as a dot in a soft disc. */
export function ActivityDot({ category, className }: { category: AuditCategory; className?: string }) {
  const meta = CATEGORIES[category] ?? CATEGORIES.SYSTEM;
  return (
    <span aria-hidden className={cn('flex size-5 shrink-0 items-center justify-center rounded-full', meta.tone, className)}>
      <span className={cn('size-2 rounded-full', meta.dot)} />
    </span>
  );
}

export function CategoryChip({ category }: { category: AuditCategory }) {
  const meta = CATEGORIES[category] ?? CATEGORIES.SYSTEM;
  return <span className={cn('inline-block rounded-[8px] px-1.5 py-0.5 text-[10px] font-bold uppercase', meta.tone)}>{meta.label}</span>;
}
