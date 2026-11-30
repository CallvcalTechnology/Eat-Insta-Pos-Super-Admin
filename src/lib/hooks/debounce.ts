'use client';

import * as React from 'react';

/** Debounce a search box so typing does not fire a request per keystroke
 *  (pos-business's Menu page, ee9e134, keeps the same 300 ms one locally). */
export function useDebounced<T>(value: T, ms = 300): T {
  const [v, setV] = React.useState(value);
  React.useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}
