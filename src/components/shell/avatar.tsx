import { cn } from '@/lib/utils';

/** Up to two initials. */
export function initialsOf(name: string): string {
  return (
    name
      .split(/\s+/)
      .map((w) => w.match(/[\p{L}\p{N}]/u)?.[0])
      .filter(Boolean)
      .slice(0, 2)
      .join('')
      .toUpperCase() || 'EA'
  );
}

/** An admin's initials on their role's colour. */
export function Avatar({ name, color, className }: { name: string; color?: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-9 shrink-0 select-none items-center justify-center rounded-full bg-primary text-[12px] font-bold text-white',
        className,
      )}
      style={color ? { background: color } : undefined}
    >
      {initialsOf(name)}
    </span>
  );
}
