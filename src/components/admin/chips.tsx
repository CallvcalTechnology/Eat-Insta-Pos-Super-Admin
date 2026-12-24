// The small coloured labels of Admin Management, written once.

import { Badge } from '@/components/ui/badge';
import { displayText } from '@/lib/format';
import type { AdminRoleRef, AdminStatus } from '@/lib/api/types';
import { cn } from '@/lib/utils';

/** A role's name on a tint of its own colour. */
export function RoleChip({ role }: { role: Pick<AdminRoleRef, 'name' | 'color'> }) {
  return (
    <span
      className="inline-block whitespace-nowrap rounded-[8px] px-2 py-0.5 text-[11px] font-bold uppercase"
      style={{ background: `${role.color}1f`, color: `color-mix(in srgb, ${role.color} 80%, var(--fg))` }}
    >
      {displayText(role.name)}
    </span>
  );
}

export function AdminStatusBadge({ status }: { status: AdminStatus }) {
  if (status === 'ACTIVE') return <Badge tone="success">Active</Badge>;
  if (status === 'INVITED') return <Badge tone="warning">Invited</Badge>;
  if (status === 'SUSPENDED') return <Badge tone="neutral">Suspended</Badge>;
  return <Badge tone="danger">Removed</Badge>;
}

const CHIP = 'inline-block rounded-[8px] px-2 py-0.5 text-[11px] font-bold';

const METHODS: Record<string, string> = {
  GET: 'bg-info-soft text-info',
  POST: 'bg-success-soft text-success',
  PUT: 'bg-warning-soft text-warning',
  PATCH: 'bg-primary-soft text-primary',
  DELETE: 'bg-danger-soft text-danger',
};

export function MethodChip({ method }: { method: string }) {
  return <span className={cn(CHIP, METHODS[method] ?? 'bg-surface-sunken text-fg-muted')}>{method}</span>;
}

export function StatusCodeChip({ status }: { status: number }) {
  const tone =
    status >= 500
      ? 'bg-danger-soft text-danger'
      : status >= 400
        ? 'bg-warning-soft text-warning'
        : status >= 300
          ? 'bg-info-soft text-info'
          : 'bg-success-soft text-success';
  return <span className={cn(CHIP, 'tabular', tone)}>{status}</span>;
}

const NOTE = { info: 'bg-primary-soft text-primary-soft-fg', warning: 'bg-warning-soft text-warning' };

/** A tinted line above a page's or a card's content; `warning` for what someone should look at. */
export function Note({ tone = 'info', children, className }: { tone?: keyof typeof NOTE; children: React.ReactNode; className?: string }) {
  return <div className={cn('rounded-[10px] px-3 py-2 text-[12px]', NOTE[tone], className)}>{children}</div>;
}
