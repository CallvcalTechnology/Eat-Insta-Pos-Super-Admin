// From eatinsta-insights 830a345 (src/components/analytics/chart-card.tsx); keep in step.
'use client';

/**
 * ChartCard: the one frame every chart sits in, in both sites (M2a-R36). It is
 * the admin's SectionCard (the same card, toolbar and title every other card
 * uses), with the chart's legend in the toolbar's actions slot and an optional
 * footnote under the chart. No page draws its own chart frame.
 */

import * as React from 'react';
import { SectionCard } from '@/components/frame/detail-page';
import { Legend, type LegendItem } from './legend';

export function ChartCard({
  title,
  legend,
  footnote,
  className,
  children,
}: {
  title: string;
  legend?: LegendItem[];
  footnote?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <SectionCard title={title} actions={legend && legend.length > 0 ? <Legend items={legend} /> : undefined} className={className}>
      {children}
      {footnote ? <p className="mt-3 text-xs text-fg-subtle">{footnote}</p> : null}
    </SectionCard>
  );
}
