import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export type Tone = 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';

export const TONES: Record<Tone, string> = {
  primary: 'bg-primary-soft text-primary',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-danger',
  info: 'bg-info-soft text-info',
  neutral: 'bg-surface-sunken text-fg-muted',
};

/** A short figure tile (Callvcal super admin's compact MetricCard). */
export function MetricCard({ icon: Icon, label, value, hint, tone = 'primary' }: { icon: LucideIcon; label: string; value: string; hint?: string; tone?: Tone }) {
  return (
    <div data-metric={label} className="flex items-center gap-3 rounded-[14px] border border-border bg-surface px-3.5 py-2.5">
      <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-[10px]', TONES[tone])}>
        <Icon size={18} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[19px] font-extrabold leading-none tracking-tight text-fg">{value}</p>
        <p className="mt-1 truncate text-[12px] font-medium text-fg-muted">{label}</p>
        {hint ? <p className="truncate text-[11px] leading-tight text-fg-subtle">{hint}</p> : null}
      </div>
    </div>
  );
}

const COLUMNS = { 2: 'lg:grid-cols-2', 3: 'lg:grid-cols-3', 4: 'lg:grid-cols-4', 5: 'lg:grid-cols-5' } as const;

/** The row of tiles a list or record page opens with (Callvcal's ListHeaderBand). */
export function MetricBand({ columns = 4, className, children }: { columns?: keyof typeof COLUMNS; className?: string; children: React.ReactNode }) {
  return <div className={cn('grid grid-cols-2 gap-2.5', COLUMNS[columns], className)}>{children}</div>;
}
