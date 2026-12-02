'use client';

// A link to another record, where this admin's role opens its section; the same words without a link
// where it does not.

import * as React from 'react';
import Link from 'next/link';
import { useShell } from '@/components/shell/shell-context';
import { activeNavItem } from '@/lib/nav';
import { cn } from '@/lib/utils';

export function RecordLink({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  const permissions = useShell()?.me.permissions;
  const section = activeNavItem(href);
  if (permissions && section && !permissions.includes(section.capability)) return <span className={className}>{children}</span>;
  return (
    <Link href={href} className={cn('hover:text-primary hover:underline', className)}>
      {children}
    </Link>
  );
}
