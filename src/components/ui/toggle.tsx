'use client';

import { cn } from '@/lib/utils';

/** A small on/off switch (Callvcal super admin's Toggle, size "sm"). */
export function Toggle({
  checked,
  onChange,
  disabled = false,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-[18px] w-8 shrink-0 items-center rounded-full transition disabled:cursor-not-allowed disabled:opacity-50',
        checked ? 'bg-primary' : 'bg-fg-subtle',
      )}
    >
      <span
        className={cn(
          'absolute top-0.5 size-3.5 rounded-full bg-white shadow-elev-1 transition-[left] duration-150',
          checked ? 'left-4' : 'left-0.5',
        )}
      />
    </button>
  );
}
