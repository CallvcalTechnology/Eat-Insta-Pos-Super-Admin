'use client';

// The settings and account pages' frame (Callvcal's AdminSettingsView and AdminAccountView): a tab
// strip under the top bar, then cards in one 760px column.

import * as React from 'react';
import type { LucideIcon } from 'lucide-react';
import { PageShell } from '@/components/shell/page-shell';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export interface PanelTab {
  id: string;
  label: string;
  icon: LucideIcon;
}

export function PanelPage({
  title,
  subtitle,
  tabs,
  tab,
  onTab,
  children,
}: {
  title: string;
  subtitle: string;
  tabs: PanelTab[];
  tab: string;
  onTab: (id: string) => void;
  children: React.ReactNode;
}) {
  return (
    <PageShell
      title={title}
      subtitle={subtitle}
      bar={
        <div role="tablist" aria-label={title} className="flex shrink-0 items-center gap-1 border-b border-border bg-surface px-6 pt-3">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={t.id === tab}
              onClick={() => onTab(t.id)}
              className={cn(
                'relative flex items-center gap-1.5 px-3 py-2.5 text-[13px] font-semibold transition',
                t.id === tab ? 'text-primary' : 'text-fg-muted hover:text-fg',
              )}
            >
              <t.icon size={14} />
              {t.label}
              {t.id === tab ? <span aria-hidden className="absolute inset-x-0 -bottom-px h-0.5 rounded-t-full bg-primary" /> : null}
            </button>
          ))}
        </div>
      }
    >
      <div className="mx-auto w-full max-w-[760px] space-y-5">{children}</div>
    </PageShell>
  );
}

export function Panel({ icon: Icon, title, subtitle, children }: { icon: LucideIcon; title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <Card className="p-5">
      <div className="mb-4 flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-primary-soft text-primary">
          <Icon size={16} />
        </span>
        <div>
          <h2 className="text-[14px] font-extrabold tracking-tight text-fg">{title}</h2>
          <p className="text-[12px] text-fg-muted">{subtitle}</p>
        </div>
      </div>
      {children}
    </Card>
  );
}
