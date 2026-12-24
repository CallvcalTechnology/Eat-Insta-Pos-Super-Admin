'use client';

// All Business: every business, made in the app or on the web, newest first (Callvcal's TenantsView;
// owner, 2026-12-21: one list, no separate stores).

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Ban, ExternalLink, Plus, Power, RotateCcw, Trash2 } from 'lucide-react';
import { ExportButton } from '@/components/admin/export-button';
import { BusinessCell, BusinessStatusBadge, KindBadge, OwnerCell, SavedDataCell, TypeCell } from '@/components/business/cells';
import { CreateBusinessDrawer } from '@/components/business/create-business-drawer';
import { BusinessStatusDialog, type BusinessDialog } from '@/components/business/status-dialogs';
import { ListPage } from '@/components/frame/list-page';
import { useShell } from '@/components/shell/shell-context';
import { Button } from '@/components/ui/button';
import { RowMenu, RowMenuItem, RowMenuSeparator } from '@/components/ui/menu';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import { plural, rupeesWhole } from '@/lib/analytics/format';
import { platformApi } from '@/lib/api/endpoints';
import type { BusinessKind, BusinessStatusFilter, CopyFilter } from '@/lib/api/types';
import { businessName, KIND_LABEL } from '@/lib/business';
import { notSavedText } from '@/lib/daily-copy';
import { formatCount, formatDate, relativeTime } from '@/lib/format';
import { useBusinesses, useBusinessStatus, useBusinessTypes } from '@/lib/hooks/business-management';
import { useListState } from '@/lib/hooks/list-state';

type StatusFilter = 'all' | Exclude<BusinessStatusFilter, 'CLOSED'>;
type YesNo = 'all' | 'yes' | 'no';
const yes = (v: YesNo): boolean | undefined => (v === 'all' ? undefined : v === 'yes');

export default function BusinessesPage() {
  const router = useRouter();
  const list = useListState();
  const [status, setStatus] = React.useState<StatusFilter>('all');
  const [categoryId, setCategoryId] = React.useState('all');
  const [kind, setKind] = React.useState<'all' | BusinessKind>('all');
  const [verified, setVerified] = React.useState<YesNo>('all');
  const [backup, setBackup] = React.useState<YesNo>('all');
  const [copy, setCopy] = React.useState<'all' | CopyFilter>('all');
  const [dialog, setDialog] = React.useState<BusinessDialog | null>(null);
  const [creating, setCreating] = React.useState(false);
  // It makes a key, and finds or adds its owner: the server asks for both.
  const permissions = useShell()?.me.permissions;
  const mayCreate = !permissions || (permissions.includes('keys') && permissions.includes('users'));
  const change = useBusinessStatus();
  const categories = useBusinessTypes().data?.categories ?? [];

  const filters = {
    q: list.q,
    status: status === 'all' ? undefined : status,
    categoryId: categoryId === 'all' ? undefined : categoryId,
    kind: kind === 'all' ? undefined : kind,
    verified: yes(verified),
    backup: yes(backup),
    copy: copy === 'all' ? undefined : copy,
  };
  const narrowed = Object.values(filters).some((v) => v !== undefined && v !== '');
  const query = useBusinesses({ ...filters, page: list.page, limit: list.limit });
  const rows = query.data?.items ?? [];

  return (
    <>
      <ListPage
        title="All Business"
        subtitle="Every business on Eatinsta, made in the app or on the web"
        search={{ value: list.search, onChange: list.setSearch, placeholder: 'Name, owner, phone, GSTIN, key…', label: 'Search businesses' }}
        filters={[
          {
            label: 'Status',
            value: status,
            none: 'all',
            onChange: list.refilter(setStatus),
            options: [
              { value: 'all', label: 'All' },
              { value: 'TRIAL', label: 'Trial' },
              { value: 'ACTIVE', label: 'Active' },
              { value: 'NOT_STARTED', label: 'Not started' },
              { value: 'SUSPENDED', label: 'Suspended' },
            ],
          },
          {
            label: 'Made in',
            value: kind,
            none: 'all',
            onChange: list.refilter(setKind),
            options: [
              { value: 'all', label: 'All' },
              { value: 'APP', label: KIND_LABEL.APP },
              { value: 'WEB', label: KIND_LABEL.WEB },
            ],
          },
          {
            label: 'Owner',
            value: verified,
            none: 'all',
            onChange: list.refilter(setVerified),
            options: [
              { value: 'all', label: 'All' },
              { value: 'yes', label: 'Verified' },
              { value: 'no', label: 'Not verified' },
            ],
          },
          {
            label: 'Cloud backup',
            value: backup,
            none: 'all',
            onChange: list.refilter(setBackup),
            options: [
              { value: 'all', label: 'All' },
              { value: 'yes', label: 'Has a backup' },
              { value: 'no', label: 'No backup' },
            ],
          },
          {
            label: 'Saved data',
            value: copy,
            none: 'all',
            onChange: list.refilter(setCopy),
            options: [
              { value: 'all', label: 'All' },
              { value: 'saved', label: 'Saved' },
              { value: 'notSaved', label: 'Not saved' },
              { value: 'notAnswered', label: 'No answer yet' },
              { value: 'no', label: 'Said no' },
              { value: 'warning', label: 'Warning' },
            ],
          },
          {
            label: 'Type',
            value: categoryId,
            none: 'all',
            onChange: list.refilter(setCategoryId),
            options: [{ value: 'all', label: 'All' }, ...categories.map((c) => ({ value: c.id, label: c.name }))],
          },
        ]}
        actions={
          <>
            {mayCreate ? (
              <Button variant="primary" onClick={() => setCreating(true)}>
                <Plus /> Create business
              </Button>
            ) : null}
            <ExportButton
              name="businesses.csv"
              limit={200}
              load={(limit) => platformApi.businesses.list({ ...filters, limit })}
              toRow={(b) => ({
                Business: businessName(b),
                'Made in': KIND_LABEL[b.kind],
                Status: b.notStarted && b.status === 'ACTIVE' ? 'NOT_STARTED' : b.status,
                'Business Key': b.businessKey,
                'Activation key': b.activationKey?.shortName,
                Owner: b.owner?.name,
                Email: b.owner?.email,
                'Owner verified': b.ownerVerified ? 'Yes' : 'No',
                Phone: b.contactPhone,
                Type: b.type ? `${b.type.category} / ${b.type.type}` : '',
                Place: b.place,
                Devices: b.devices,
                Members: b.members,
                Outlets: b.outlets,
                'Sales upload': b.salesUpload,
                'Bills 30d': b.last30.bills,
                'Net 30d (paise)': b.last30.netMinor,
                'Last backup': b.lastBackupAt,
                'Saved data': b.dataCopy ? (b.dataCopy.savedAt ?? notSavedText(b.dataCopy.answer)) : null,
                'Last active': b.lastActiveAt,
                Created: b.createdAt,
              })}
            />
          </>
        }
        query={query}
        skeleton={{ cols: [5, 4, 3, 2, 2, 2, 3, 2, 2, 1] }}
        isEmpty={rows.length === 0}
        empty={
          narrowed
            ? { title: 'No businesses match', description: 'Search by name, owner, email, phone, city, GSTIN, Business Key, activation key or ID.' }
            : { title: 'No businesses yet', description: 'A business appears here when its phone first checks in, when somebody signs up on the web, or when you create one.' }
        }
        pagination={list.pagination(query.data?.total ?? 0)}
      >
        <Table>
          <THead>
            <tr>
              <TH>Business</TH>
              <TH>Owner</TH>
              <TH className="hidden min-[1450px]:table-cell">Type</TH>
              <TH className="hidden lg:table-cell">Made in</TH>
              <TH>Status</TH>
              <TH align="right" className="hidden min-[1740px]:table-cell">
                Members
              </TH>
              <TH align="right" className="hidden md:table-cell">
                Devices
              </TH>
              <TH align="right" className="hidden xl:table-cell">
                Last 30 days
              </TH>
              <TH className="hidden xl:table-cell">Saved data</TH>
              <TH className="hidden min-[1560px]:table-cell">Last active</TH>
              <TH className="hidden min-[1740px]:table-cell">Created</TH>
              <TH className="w-12" align="right">
                <span className="sr-only">Actions</span>
              </TH>
            </tr>
          </THead>
          <tbody>
            {rows.map((b) => (
              <TR
                key={b.id}
                className="cursor-pointer"
                onClick={(e) => {
                  if ((e.target as HTMLElement).closest('a,button,[role=menuitem]')) return;
                  router.push(`/businesses/${b.id}`);
                }}
              >
                <TD className="max-w-56">
                  <BusinessCell business={b} />
                </TD>
                <TD className="max-w-52">
                  <OwnerCell business={b} />
                </TD>
                <TD className="hidden max-w-40 min-[1450px]:table-cell">
                  <TypeCell type={b.type} />
                </TD>
                <TD className="hidden lg:table-cell">
                  <KindBadge kind={b.kind} />
                </TD>
                <TD>
                  <BusinessStatusBadge status={b.status} notStarted={b.notStarted} />
                </TD>
                <TD align="right" className="tabular hidden font-semibold min-[1740px]:table-cell">
                  {b.members === null ? '—' : formatCount(b.members)}
                </TD>
                <TD align="right" className="tabular hidden font-semibold md:table-cell">
                  {b.devices === null ? '—' : formatCount(b.devices)}
                </TD>
                <TD align="right" className="hidden whitespace-nowrap xl:table-cell">
                  {b.salesUpload === 'NONE' ? (
                    <span className="text-[12px] text-fg-muted">No sales sent</span>
                  ) : (
                    <>
                      <span className="tabular block font-semibold">{rupeesWhole(b.last30.netMinor)}</span>
                      <span className="tabular block text-[10.5px] text-fg-muted">{plural(b.last30.bills, 'bill', 'bills')}</span>
                    </>
                  )}
                </TD>
                <TD className="hidden whitespace-nowrap text-[12px] text-fg-muted xl:table-cell">
                  <SavedDataCell copy={b.dataCopy} />
                </TD>
                <TD className="hidden whitespace-nowrap text-[12px] text-fg-muted min-[1560px]:table-cell">{relativeTime(b.lastActiveAt)}</TD>
                <TD className="hidden whitespace-nowrap text-[12px] text-fg-muted min-[1740px]:table-cell">{formatDate(b.createdAt)}</TD>
                <TD align="right">
                  <RowMenu label={`Actions for ${businessName(b)}`}>
                    <RowMenuItem onSelect={() => router.push(`/businesses/${b.id}`)}>
                      <ExternalLink /> View details
                    </RowMenuItem>
                    <RowMenuSeparator />
                    {b.status === 'TRIAL' ? (
                      <RowMenuItem onSelect={() => change.mutate({ id: b.id, change: 'ACTIVATE' })}>
                        <Power /> Take off trial
                      </RowMenuItem>
                    ) : null}
                    {b.status === 'SUSPENDED' ? (
                      <RowMenuItem onSelect={() => change.mutate({ id: b.id, change: 'REACTIVATE' })}>
                        <RotateCcw /> Reactivate
                      </RowMenuItem>
                    ) : (
                      <RowMenuItem danger onSelect={() => setDialog({ change: 'SUSPEND', business: b })}>
                        <Ban /> Suspend
                      </RowMenuItem>
                    )}
                    <RowMenuItem danger onSelect={() => setDialog({ change: 'CLOSE', business: b })}>
                      <Trash2 /> Close business
                    </RowMenuItem>
                  </RowMenu>
                </TD>
              </TR>
            ))}
          </tbody>
        </Table>
      </ListPage>
      {dialog ? <BusinessStatusDialog dialog={dialog} onClose={() => setDialog(null)} /> : null}
      {creating ? <CreateBusinessDrawer onClose={() => setCreating(false)} onCreated={(id) => router.push(`/businesses/${id}?tab=key`)} /> : null}
    </>
  );
}
