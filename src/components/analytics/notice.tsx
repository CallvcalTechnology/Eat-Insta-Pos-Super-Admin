// From eatinsta-insights 830a345 (src/components/analytics/notice.tsx); keep in step.
// A warning line inside a page, as pos-business draws one (the item editor's
// "advanced setup" band: warning-soft, an AlertTriangle, text-xs in the warning
// ink): icon and words, never colour alone.

import * as React from 'react';
import { AlertTriangle } from 'lucide-react';

export function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div role="status" className="flex gap-3 rounded-card border border-warning-border bg-warning-soft px-4 py-3">
      <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />
      <p className="text-xs text-warning">{children}</p>
    </div>
  );
}
