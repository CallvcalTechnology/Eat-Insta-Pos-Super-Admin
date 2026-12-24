// An app business's encrypted backup files: when each was made and its size. Never a backup passphrase.
// The daily copy takes their place shop by shop (pos-backend D82); today's apps still send them.

import { SectionCard } from '@/components/frame/detail-page';
import { EmptyState } from '@/components/ui/states';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import type { AppBusinessPart } from '@/lib/api/types';
import { fileSize, formatDateTime } from '@/lib/format';

export function CloudBackupsCard({ app: s }: { app: AppBusinessPart }) {
  return (
    <SectionCard title="Cloud backups" flush>
      {s.backups.length === 0 ? (
        <EmptyState title="No cloud backup" description="These are encrypted files, the app’s older way to save. The daily copy above takes their place." />
      ) : (
        <Table>
          <THead>
            <tr>
              <TH>Made</TH>
              <TH align="right">Size</TH>
              <TH className="hidden md:table-cell" align="right">
                Schema
              </TH>
            </tr>
          </THead>
          <tbody>
            {s.backups.map((b) => (
              <TR key={b.id}>
                <TD className="whitespace-nowrap">{formatDateTime(b.createdAt)}</TD>
                <TD align="right" className="tabular">
                  {fileSize(b.bytes)}
                </TD>
                <TD align="right" className="hidden tabular text-fg-muted md:table-cell">
                  {b.schema}
                </TD>
              </TR>
            ))}
          </tbody>
        </Table>
      )}
    </SectionCard>
  );
}
