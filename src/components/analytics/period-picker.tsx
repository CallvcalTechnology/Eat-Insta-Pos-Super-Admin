// From eatinsta-insights 830a345 (src/components/analytics/period-picker.tsx); keep in step.
'use client';

// The period picker: pos-business's Segmented, reading "Today", "7 days",
// "30 days". Controlled, so each site keeps the period where it keeps it
// (Insights: the URL and `ein.period`; the admin: the URL). The admin copies
// this file verbatim (M2a-R36).

import * as React from 'react';
import { Segmented } from '@/components/ui/segmented';
import { PERIODS, PERIOD_LABELS, type Period } from '@/lib/analytics/period';

const OPTIONS = PERIODS.map((value) => ({ value, label: PERIOD_LABELS[value] }));

export function PeriodPicker({ value, onChange }: { value: Period; onChange: (period: Period) => void }) {
  // One line, never squeezed: in a narrow top bar the title gives way, not the labels.
  return (
    <Segmented
      aria-label="Period"
      value={value}
      onChange={onChange}
      options={OPTIONS}
      className="shrink-0 whitespace-nowrap"
    />
  );
}
