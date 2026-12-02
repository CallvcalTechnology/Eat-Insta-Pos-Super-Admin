'use client';

import * as React from 'react';
import { Download } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import type { Paged } from '@/lib/api/types';
import { downloadCsv } from '@/lib/csv';
import { describeError } from '@/lib/describe-error';

/** Export: the rows the list's search and filters match, in one request, as CSV. */
export function ExportButton<T>({
  name,
  limit,
  load,
  toRow,
}: {
  name: string;
  /** The most rows the server gives in one answer. */
  limit: number;
  load: (limit: number) => Promise<Paged<T>>;
  toRow: (item: T) => Record<string, unknown>;
}) {
  const [busy, setBusy] = React.useState(false);
  const run = async () => {
    setBusy(true);
    try {
      const { items, total } = await load(limit);
      if (items.length === 0) {
        toast.info('Nothing to export');
        return;
      }
      downloadCsv(name, items.map(toRow));
      if (total > items.length) toast.info(`Exported the latest ${items.length} of ${total}`);
    } catch (e) {
      toast.error(describeError(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Button onClick={() => void run()} loading={busy}>
      <Download /> Export
    </Button>
  );
}
