'use client';

// Business Types: what a business picks when it is set up (Callvcal's BusinessTypesView). A type or
// sub-type is switched off, never deleted: the businesses on it keep it.

import * as React from 'react';
import { Building2, ChevronDown, ChevronRight, Layers, Pencil, Plus, Power, Tags } from 'lucide-react';
import { toast } from 'sonner';
import { ListPage } from '@/components/frame/list-page';
import { MetricBand, MetricCard } from '@/components/frame/metric-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { RowMenu, RowMenuItem } from '@/components/ui/menu';
import { Select } from '@/components/ui/select';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import { plural } from '@/lib/analytics/format';
import type { BusinessCategory, BusinessTypeRow } from '@/lib/api/types';
import { describeError, formErrors } from '@/lib/describe-error';
import { displayText, formatCount } from '@/lib/format';
import { useBusinessTypes, useSaveBusinessType } from '@/lib/hooks/business-management';

type Level = 'category' | 'type';
/** A row an admin acts on; a sub-type carries the type it sits under. */
type Target = { kind: 'category'; row: BusinessTypeRow } | { kind: 'type'; row: BusinessTypeRow; categoryId: string };
type Editing = Target | { kind: 'new'; categoryId: string } | { kind: 'new-category' };

const WORD: Record<Level, string> = { category: 'type', type: 'sub-type' };
const TITLE: Record<Editing['kind'], string> = { 'new-category': 'Add type', new: 'Add sub-type', category: 'Edit type', type: 'Edit sub-type' };
const ActiveBadge = ({ active }: { active: boolean }) => <Badge tone={active ? 'success' : 'neutral'}>{active ? 'Active' : 'Inactive'}</Badge>;

export default function BusinessTypesPage() {
  const query = useBusinessTypes();
  const save = useSaveBusinessType();
  const [search, setSearch] = React.useState('');
  const [status, setStatus] = React.useState('all');
  const [open, setOpen] = React.useState<Record<string, boolean>>({});
  const [editing, setEditing] = React.useState<Editing | null>(null);
  const [switchingOff, setSwitchingOff] = React.useState<Target | null>(null);

  const categories = query.data?.categories ?? [];
  const allTypes = categories.flatMap((c) => c.types);
  // One short list, all of it here already: found on screen, not asked for again.
  const needle = search.trim().toLowerCase();
  const hit = (r: BusinessTypeRow) => `${r.name} ${r.code}`.toLowerCase().includes(needle);
  const fits = (r: BusinessTypeRow) => status === 'all' || (status === 'active') === r.isActive;
  const narrowed = needle !== '' || status !== 'all';
  const shown = categories
    .map((c) => ({ category: c, types: c.types.filter((t) => (needle === '' || hit(c) || hit(t)) && fits(t)) }))
    .filter(({ category, types }) => !narrowed || types.length > 0 || (hit(category) && fits(category)));

  const setActive = ({ kind, row }: Target, isActive: boolean) =>
    save.mutate({ kind, id: row.id, isActive }, { onError: (e) => toast.error(describeError(e)), onSettled: () => setSwitchingOff(null) });

  const menu = (target: Target) => (
    <RowMenu label={`Actions for ${displayText(target.row.name)}`}>
      <RowMenuItem onSelect={() => setEditing(target)}>
        <Pencil /> Edit {WORD[target.kind]}
      </RowMenuItem>
      {target.row.isActive ? (
        <RowMenuItem danger onSelect={() => setSwitchingOff(target)}>
          <Power /> Switch off
        </RowMenuItem>
      ) : (
        <RowMenuItem onSelect={() => setActive(target, true)}>
          <Power /> Switch on
        </RowMenuItem>
      )}
    </RowMenu>
  );

  return (
    <>
      <ListPage
        title="Business Types"
        subtitle="What a business picks when it is set up"
        band={
          <MetricBand columns={3}>
            <MetricCard icon={Tags} label="Business types" value={query.data ? formatCount(categories.length) : '—'} hint={`${formatCount(categories.filter((c) => c.isActive).length)} active`} />
            <MetricCard icon={Layers} tone="success" label="Sub-types" value={query.data ? formatCount(allTypes.length) : '—'} hint={`${formatCount(allTypes.filter((t) => t.isActive).length)} active`} />
            <MetricCard icon={Building2} tone="info" label="Brands with a type" value={query.data ? formatCount(categories.reduce((n, c) => n + c.brands, 0)) : '—'} />
          </MetricBand>
        }
        search={{ value: search, onChange: setSearch, placeholder: 'Search types or sub-types…', label: 'Search business types' }}
        filters={[
          {
            label: 'Sub-types',
            value: status,
            none: 'all',
            onChange: setStatus,
            options: [
              { value: 'all', label: 'All' },
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' },
            ],
          },
        ]}
        actions={
          <>
            <Button disabled={!query.data} onClick={() => setEditing({ kind: 'new-category' })}>
              <Plus /> Add type
            </Button>
            <Button variant="primary" disabled={categories.length === 0} onClick={() => setEditing({ kind: 'new', categoryId: categories[0]!.id })}>
              <Plus /> Add sub-type
            </Button>
          </>
        }
        query={query}
        isEmpty={shown.length === 0}
        empty={narrowed ? { title: 'No types match', description: 'Try a different search or filter.' } : { title: 'No business types' }}
      >
        <Table>
          <THead>
            <tr>
              <TH className="w-10">
                <span className="sr-only">Open</span>
              </TH>
              <TH>Business type</TH>
              <TH align="right">Sub-types</TH>
              <TH align="right">Brands</TH>
              <TH align="right">Order</TH>
              <TH>Status</TH>
              <TH className="w-12" align="right">
                <span className="sr-only">Actions</span>
              </TH>
            </tr>
          </THead>
          <tbody>
            {shown.map(({ category: c, types }) => {
              const isOpen = narrowed || Boolean(open[c.id]);
              return (
                <React.Fragment key={c.id}>
                  <TR>
                    <TD>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-label={`${isOpen ? 'Hide' : 'Show'} ${displayText(c.name)} sub-types`}
                        onClick={() => setOpen((o) => ({ ...o, [c.id]: !o[c.id] }))}
                        className="flex size-6 items-center justify-center rounded-[8px] text-fg-muted hover:bg-surface-sunken"
                      >
                        {isOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                      </button>
                    </TD>
                    <TD>
                      <p className="font-bold">{displayText(c.name)}</p>
                      <p className="font-mono text-[10.5px] text-fg-subtle">{c.code}</p>
                    </TD>
                    <TD align="right" className="tabular">
                      <span className="font-bold">{formatCount(c.types.filter((t) => t.isActive).length)}</span>
                      <span className="text-fg-muted"> of {formatCount(c.types.length)}</span>
                    </TD>
                    <TD align="right" className="tabular font-bold">
                      {formatCount(c.brands)}
                    </TD>
                    <TD align="right" className="tabular text-fg-muted">
                      {c.sortOrder}
                    </TD>
                    <TD>
                      <ActiveBadge active={c.isActive} />
                    </TD>
                    <TD align="right">{menu({ kind: 'category', row: c })}</TD>
                  </TR>
                  {isOpen ? <SubTypes category={c} types={types} menu={menu} onAdd={() => setEditing({ kind: 'new', categoryId: c.id })} /> : null}
                </React.Fragment>
              );
            })}
          </tbody>
        </Table>
      </ListPage>

      {editing ? <TypeDialog editing={editing} categories={categories} onClose={() => setEditing(null)} /> : null}
      <ConfirmDialog
        open={switchingOff !== null}
        onOpenChange={(o) => !o && setSwitchingOff(null)}
        title={`Switch off ${switchingOff ? displayText(switchingOff.row.name) : ''}?`}
        description={
          switchingOff?.kind === 'category'
            ? 'New businesses can no longer pick it or its sub-types. Businesses already on them keep them.'
            : 'New businesses can no longer pick it. Businesses already on it keep it.'
        }
        confirmLabel="Switch off"
        tone="danger"
        loading={save.isPending}
        onConfirm={() => switchingOff && setActive(switchingOff, false)}
      />
    </>
  );
}

function SubTypes({
  category,
  types,
  menu,
  onAdd,
}: {
  category: BusinessCategory;
  types: BusinessTypeRow[];
  menu: (target: Target) => React.ReactNode;
  onAdd: () => void;
}) {
  return (
    <tr data-subtypes={category.code}>
      <td colSpan={7} className="border-b border-border bg-surface-muted py-3 pl-14 pr-4">
        <div className="overflow-hidden rounded-[10px] border border-border bg-surface">
          {types.length === 0 ? <p className="px-4 py-4 text-center text-[12.5px] text-fg-muted">No sub-types here.</p> : null}
          <ul className="divide-y divide-border">
            {types.map((t) => (
              <li key={t.id} className="flex items-center gap-4 px-4 py-2 text-[13px]">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{displayText(t.name)}</span>
                  <span className="block truncate font-mono text-[10.5px] text-fg-subtle">{t.code}</span>
                </span>
                <span className="tabular w-24 text-right text-[12px] text-fg-muted">{plural(t.brands, 'brand', 'brands')}</span>
                <span className="tabular w-16 text-right text-[12px] text-fg-muted">#{t.sortOrder}</span>
                <span className="w-20">
                  <ActiveBadge active={t.isActive} />
                </span>
                {menu({ kind: 'type', row: t, categoryId: category.id })}
              </li>
            ))}
          </ul>
        </div>
        <div className="mt-2.5 flex justify-end">
          <Button size="sm" onClick={onAdd}>
            <Plus /> Add sub-type
          </Button>
        </div>
      </td>
    </tr>
  );
}

function TypeDialog({ editing, categories, onClose }: { editing: Editing; categories: BusinessCategory[]; onClose: () => void }) {
  const save = useSaveBusinessType();
  const row = 'row' in editing ? editing.row : null;
  // Where a sub-type sits now (or is being added); a type has nowhere to sit.
  const home = editing.kind === 'new' || editing.kind === 'type' ? editing.categoryId : '';
  const [name, setName] = React.useState(row?.name ?? '');
  const [order, setOrder] = React.useState(row ? String(row.sortOrder) : '');
  const [categoryId, setCategoryId] = React.useState(home);
  const [fields, setFields] = React.useState<Record<string, string>>({});
  const moved = editing.kind === 'type' && categoryId !== home;
  const ready = name.trim().length >= 2 && (home === '' || categoryId !== '') && (row === null || /^\d{1,4}$/.test(order));

  function body() {
    const clean = name.trim();
    switch (editing.kind) {
      case 'new-category':
        return { kind: editing.kind, name: clean };
      case 'new':
        return { kind: editing.kind, categoryId, name: clean };
      case 'category':
        return { kind: editing.kind, id: editing.row.id, name: clean, sortOrder: Number(order) };
      case 'type':
        // Moved with its order untouched, it goes last in its new type (the server's rule).
        if (moved && order === String(editing.row.sortOrder)) return { kind: editing.kind, id: editing.row.id, name: clean, categoryId };
        return { kind: editing.kind, id: editing.row.id, name: clean, sortOrder: Number(order), ...(moved ? { categoryId } : {}) };
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || save.isPending) return;
    setFields({});
    save.mutate(body(), {
      onSuccess: onClose,
      onError: (err) => {
        const parts = formErrors(err, 'Could not save. Please try again.');
        setFields(parts.fields);
        if (parts.message) toast.error(parts.message);
      },
    });
  }

  // A sub-type never moves into a switched-off type, where sign-up would stop offering it unnoticed.
  const typeOptions = categories.map((c) => ({
    value: c.id,
    label: c.isActive ? c.name : `${c.name} (switched off)`,
    disabled: editing.kind === 'type' && !c.isActive && c.id !== home,
  }));

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm" eyebrow="Business types" title={TITLE[editing.kind]}>
        <form onSubmit={submit} className="space-y-3">
          {home !== '' ? (
            <Field label="Business type" htmlFor="type-category" error={fields.categoryId} hint={moved ? 'Businesses on this sub-type move with it.' : undefined}>
              <Select id="type-category" value={categoryId} onValueChange={setCategoryId} options={typeOptions} />
            </Field>
          ) : null}
          <Field label="Name" htmlFor="type-name" required error={fields.name}>
            <Input id="type-name" autoFocus value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
          </Field>
          {row === null ? null : (
            <Field label="Order" htmlFor="type-order" error={fields.sortOrder} hint={moved ? 'Leave it as it is to put it last in its new type.' : 'Lower comes first.'}>
              <Input id="type-order" inputMode="numeric" value={order} maxLength={4} onChange={(e) => setOrder(e.target.value.replace(/\D/g, ''))} />
            </Field>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" onClick={onClose} disabled={save.isPending}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={!ready} loading={save.isPending}>
              {row === null ? TITLE[editing.kind] : 'Save'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
