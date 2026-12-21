'use client';

// A web business's brands, whose type our admin may correct, and its outlets.

import * as React from 'react';
import { Tags } from 'lucide-react';
import { BrandTypeDialog } from '@/components/business/brand-type-dialog';
import { SectionCard } from '@/components/frame/detail-page';
import { Badge } from '@/components/ui/badge';
import { RowMenu, RowMenuItem } from '@/components/ui/menu';
import { EmptyState } from '@/components/ui/states';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import type { BusinessDetail, WebBusinessPart } from '@/lib/api/types';
import { displayText, formatDate } from '@/lib/format';

const OUTLET_STATUS: Record<string, { label: string; tone: 'success' | 'warning' | 'neutral' }> = {
  ACTIVE: { label: 'Open', tone: 'success' },
  TEMPORARILY_CLOSED: { label: 'Closed for now', tone: 'warning' },
  CLOSED: { label: 'Closed', tone: 'neutral' },
};

export function OutletsTab({ business: b, web }: { business: BusinessDetail; web: WebBusinessPart }) {
  const [retyping, setRetyping] = React.useState<WebBusinessPart['brandList'][number] | null>(null);
  // A closed business is left as it was, like its people.
  const closed = b.status === 'CLOSED';
  return (
    <>
      {retyping ? <BrandTypeDialog businessId={b.id} brand={retyping} onClose={() => setRetyping(null)} /> : null}
      <SectionCard title="Brands" flush>
        {web.brandList.length === 0 ? (
          <EmptyState title="No brands" description="A brand appears here once the owner sets up a business on the web." />
        ) : (
          <Table>
            <THead>
              <tr>
                <TH>Brand</TH>
                <TH>Type</TH>
                <TH>Since</TH>
                <TH className="w-12" align="right">
                  <span className="sr-only">Actions</span>
                </TH>
              </tr>
            </THead>
            <tbody>
              {web.brandList.map((x) => (
                <TR key={x.id}>
                  <TD className="font-semibold">{displayText(x.name)}</TD>
                  <TD>{x.type ? `${x.category} · ${x.type}` : <span className="text-fg-muted">Not chosen</span>}</TD>
                  <TD className="whitespace-nowrap text-[12px] text-fg-muted">{formatDate(x.createdAt)}</TD>
                  <TD align="right">
                    {closed ? null : (
                      <RowMenu label={`Actions for ${displayText(x.name)}`}>
                        <RowMenuItem onSelect={() => setRetyping(x)}>
                          <Tags /> Change type
                        </RowMenuItem>
                      </RowMenu>
                    )}
                  </TD>
                </TR>
              ))}
            </tbody>
          </Table>
        )}
      </SectionCard>
      <SectionCard title="Outlets" flush>
        {web.outletList.length === 0 ? (
          <EmptyState title="No outlets" />
        ) : (
          <Table>
            <THead>
              <tr>
                <TH>Outlet</TH>
                <TH>Address</TH>
                <TH>GSTIN</TH>
                <TH>Licences</TH>
                <TH>Status</TH>
              </tr>
            </THead>
            <tbody>
              {web.outletList.map((o) => {
                const status = OUTLET_STATUS[o.status] ?? { label: o.status, tone: 'neutral' as const };
                return (
                  <TR key={o.id}>
                    <TD>
                      <p className="font-semibold">{displayText(o.name)}</p>
                      <p className="font-mono text-[11px] text-fg-muted">{displayText(o.code)}</p>
                    </TD>
                    <TD className="max-w-80 text-fg-muted">{displayText(o.address)}</TD>
                    <TD className="font-mono text-xs">{displayText(o.gstin)}</TD>
                    <TD className="text-[12px]">{o.licences.length > 0 ? o.licences.map((l) => `${l.type} ${displayText(l.number)}`).join(', ') : '—'}</TD>
                    <TD>
                      <Badge tone={status.tone}>{status.label}</Badge>
                    </TD>
                  </TR>
                );
              })}
            </tbody>
          </Table>
        )}
      </SectionCard>
    </>
  );
}
