// From eatinsta-insights 830a345 (src/components/analytics/charts/use-width.ts); keep in step.
'use client';

import * as React from 'react';

/**
 * The rendered width of a chart's box, so the SVG's viewBox is drawn in real
 * pixels and its text stays at its real size on a phone. Before the first
 * measurement (and where ResizeObserver does not run, as in tests) it is
 * `fallback`.
 */
export function useWidth<T extends HTMLElement>(fallback: number): [React.RefObject<T | null>, number] {
  const ref = React.useRef<T>(null);
  const [width, setWidth] = React.useState(fallback);
  React.useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const w = Math.round(entries[0]?.contentRect.width ?? 0);
      if (w > 0) setWidth(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}
